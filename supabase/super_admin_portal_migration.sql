-- ==============================================================================
-- CIVANTA SUPER ADMIN PORTAL — DATABASE MIGRATION
-- Creates platform_announcements, support_requests, super_admin_create_company RPC,
-- and upgrades super_admin_update_company RPC to support profile editing +
-- platform-level system_logs auditing (without exposing business audit trails).
-- ==============================================================================

-- 1. PLATFORM ANNOUNCEMENTS (published by Super Admin to company administrators)
CREATE TABLE IF NOT EXISTS public.platform_announcements (
    id BIGSERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'maintenance', 'warning', 'critical')),
    target_audience TEXT NOT NULL DEFAULT 'all_companies' CHECK (target_audience IN ('all_companies', 'active_only', 'trial_only')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    created_by TEXT NOT NULL DEFAULT 'Super Admin'
);

ALTER TABLE public.platform_announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_announcements_select" ON public.platform_announcements;
DROP POLICY IF EXISTS "platform_announcements_write_sa" ON public.platform_announcements;

CREATE POLICY "platform_announcements_select" ON public.platform_announcements
    FOR SELECT
    USING (
        public.is_super_admin()
        OR (public.is_active_erp_user() AND is_active = true)
    );

CREATE POLICY "platform_announcements_write_sa" ON public.platform_announcements
    FOR ALL
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- 2. SUPPORT REQUESTS (submitted by companies, managed by Super Admin)
CREATE TABLE IF NOT EXISTS public.support_requests (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    submitted_by_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
    submitted_by_name TEXT NOT NULL,
    submitted_by_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('technical', 'billing', 'onboarding', 'security', 'general')),
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    message TEXT NOT NULL,
    admin_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_requests_company_id ON public.support_requests(company_id);
CREATE INDEX IF NOT EXISTS idx_support_requests_status ON public.support_requests(status);

ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "support_requests_select" ON public.support_requests;
DROP POLICY IF EXISTS "support_requests_insert" ON public.support_requests;
DROP POLICY IF EXISTS "support_requests_update_sa" ON public.support_requests;
DROP POLICY IF EXISTS "support_requests_delete_sa" ON public.support_requests;

CREATE POLICY "support_requests_select" ON public.support_requests
    FOR SELECT
    USING (
        public.is_super_admin()
        OR (public.is_active_erp_user() AND company_id = public.current_user_company_id())
    );

CREATE POLICY "support_requests_insert" ON public.support_requests
    FOR INSERT
    WITH CHECK (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
    );

CREATE POLICY "support_requests_update_sa" ON public.support_requests
    FOR UPDATE
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

CREATE POLICY "support_requests_delete_sa" ON public.support_requests
    FOR DELETE
    USING (public.is_super_admin());

-- 3. SUPER ADMIN COMPANY CREATION RPC (ZERO COPIED BUSINESS DATA)
CREATE OR REPLACE FUNCTION public.super_admin_create_company(
    p_name TEXT,
    p_code TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL,
    p_phone TEXT DEFAULT NULL,
    p_address TEXT DEFAULT NULL,
    p_country TEXT DEFAULT 'Nigeria',
    p_industry TEXT DEFAULT 'Construction & Civil Engineering',
    p_currency TEXT DEFAULT '₦',
    p_tax_number TEXT DEFAULT NULL,
    p_contact_person TEXT DEFAULT NULL,
    p_admin_name TEXT DEFAULT NULL,
    p_admin_email TEXT DEFAULT NULL,
    p_admin_auth_user_id UUID DEFAULT NULL,
    p_is_active BOOLEAN DEFAULT true,
    p_trial_status TEXT DEFAULT 'active',
    p_subscription_plan TEXT DEFAULT '14-Day Enterprise Trial',
    p_trial_end_date DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor public.users%ROWTYPE;
    v_company public.companies%ROWTYPE;
    v_emp public.employees%ROWTYPE;
    v_user public.users%ROWTYPE;
    v_code TEXT;
    v_admin_email TEXT := lower(trim(COALESCE(p_admin_email, p_email, '')));
    v_admin_name TEXT := trim(COALESCE(NULLIF(p_admin_name, ''), NULLIF(p_contact_person, ''), 'Company Admin'));
    v_first TEXT;
    v_last TEXT;
BEGIN
    IF NOT public.is_super_admin() THEN
        RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Only an authorized Super Admin may create companies.');
    END IF;

    -- Authorize the subsequent cross-company INSERT INTO public.users inside this verified Super Admin transaction
    PERFORM set_config('civanta.trusted_sa_rpc', '1', true);

    IF COALESCE(trim(p_name), '') = '' OR v_admin_email = '' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Company name and administrator email are required.');
    END IF;

    IF p_trial_status NOT IN ('active', 'expired', 'converted') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid trial status.');
    END IF;

    IF EXISTS (SELECT 1 FROM public.companies WHERE lower(name) = lower(trim(p_name))) THEN
        RETURN jsonb_build_object('success', false, 'error', 'A company with this name already exists.');
    END IF;

    IF EXISTS (SELECT 1 FROM public.users WHERE lower(email) = v_admin_email) THEN
        RETURN jsonb_build_object('success', false, 'error', 'An account with this administrator email already exists.');
    END IF;

    SELECT * INTO v_actor FROM public.users WHERE auth_user_id = auth.uid() LIMIT 1;

    v_code := COALESCE(
        NULLIF(upper(trim(p_code)), ''),
        substr(COALESCE(NULLIF(upper(regexp_replace(p_name, '[^A-Za-z0-9]', '', 'g')), ''), 'CORP'), 1, 6) || '-' || to_char(NOW(), 'SSMS')
    );

    v_first := COALESCE(NULLIF(split_part(v_admin_name, ' ', 1), ''), 'Admin');
    v_last := COALESCE(NULLIF(trim(substr(v_admin_name, length(v_first) + 1)), ''), 'Director');

    INSERT INTO public.companies (
        name, code, currency, theme_color, address, tax_number, phone, email,
        is_active, trial_status, trial_start_date, trial_end_date,
        subscription_plan, contact_person, country, industry
    ) VALUES (
        trim(p_name),
        v_code,
        COALESCE(NULLIF(trim(p_currency), ''), '₦'),
        '#2563eb',
        COALESCE(NULLIF(trim(p_address), ''), COALESCE(NULLIF(trim(p_country), ''), 'Nigeria') || ' Headquarters'),
        NULLIF(trim(COALESCE(p_tax_number, '')), ''),
        NULLIF(trim(COALESCE(p_phone, '')), ''),
        lower(trim(COALESCE(p_email, v_admin_email))),
        COALESCE(p_is_active, true),
        COALESCE(p_trial_status, 'active'),
        CURRENT_DATE,
        COALESCE(p_trial_end_date, CURRENT_DATE + 14),
        COALESCE(NULLIF(trim(p_subscription_plan), ''), '14-Day Enterprise Trial'),
        COALESCE(NULLIF(trim(p_contact_person), ''), v_admin_name),
        COALESCE(NULLIF(trim(p_country), ''), 'Nigeria'),
        COALESCE(NULLIF(trim(p_industry), ''), 'Construction & Civil Engineering')
    )
    RETURNING * INTO v_company;

    INSERT INTO public.employees (
        company_id, code, first_name, last_name, name, email, phone,
        department, position, role, salary, hire_date, status,
        has_login_account, login_status, login_email, login_role, account_created_at
    ) VALUES (
        v_company.id,
        'EMP-' || substr(v_code, 1, 6) || '-001',
        v_first,
        v_last,
        v_admin_name,
        v_admin_email,
        NULLIF(trim(COALESCE(p_phone, '')), ''),
        'Executive Management',
        'Managing Director',
        'Managing Director',
        0,
        CURRENT_DATE,
        'Active',
        true,
        CASE WHEN p_admin_auth_user_id IS NOT NULL THEN 'Active' ELSE 'Pending Activation' END,
        v_admin_email,
        'Managing Director',
        NOW()
    )
    RETURNING * INTO v_emp;

    -- Always assign Managing Director (never Super Admin) to created company administrator
    INSERT INTO public.users (
        company_id, employee_id, name, email, phone, role, status, auth_user_id
    ) VALUES (
        v_company.id,
        v_emp.id,
        v_admin_name,
        v_admin_email,
        NULLIF(trim(COALESCE(p_phone, '')), ''),
        'Managing Director',
        'active',
        p_admin_auth_user_id
    )
    RETURNING * INTO v_user;

    -- Log platform-level Super Admin action in system_logs
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'system_logs') THEN
        INSERT INTO public.system_logs (company_id, log_type, module, message, created_at)
        VALUES (
            v_company.id,
            'info',
            'Super Admin Portal',
            format('Created isolated company workspace "%s" (ID %s, alias %s) with Managing Director admin %s by %s.', v_company.name, v_company.id, v_company.code, v_admin_email, COALESCE(v_actor.name, 'Super Admin')),
            NOW()
        );
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'company', to_jsonb(v_company),
        'employee', to_jsonb(v_emp),
        'user', to_jsonb(v_user)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_create_company(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, BOOLEAN, TEXT, TEXT, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.super_admin_create_company(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, BOOLEAN, TEXT, TEXT, DATE) TO authenticated;

-- 4. UPGRADED SUPER ADMIN COMPANY UPDATE RPC (PROFILE + SUBSCRIPTION + STATUS)
CREATE OR REPLACE FUNCTION public.super_admin_update_company(
    p_company_id BIGINT,
    p_is_active BOOLEAN DEFAULT NULL,
    p_trial_status TEXT DEFAULT NULL,
    p_subscription_plan TEXT DEFAULT NULL,
    p_trial_end_date DATE DEFAULT NULL,
    p_reason TEXT DEFAULT 'Platform administration update',
    p_name TEXT DEFAULT NULL,
    p_code TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL,
    p_phone TEXT DEFAULT NULL,
    p_address TEXT DEFAULT NULL,
    p_country TEXT DEFAULT NULL,
    p_industry TEXT DEFAULT NULL,
    p_contact_person TEXT DEFAULT NULL,
    p_currency TEXT DEFAULT NULL,
    p_tax_number TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor public.users%ROWTYPE;
    v_before public.companies%ROWTYPE;
    v_after public.companies%ROWTYPE;
BEGIN
    IF NOT public.is_super_admin() THEN
        RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Only an authorized Super Admin may update company records.');
    END IF;

    PERFORM set_config('civanta.trusted_sa_rpc', '1', true);

    IF p_trial_status IS NOT NULL AND p_trial_status NOT IN ('active', 'expired', 'converted') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid trial status.');
    END IF;

    SELECT * INTO v_actor FROM public.users WHERE auth_user_id = auth.uid() LIMIT 1;
    SELECT * INTO v_before FROM public.companies WHERE id = p_company_id FOR UPDATE;
    IF v_before.id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Company not found.');
    END IF;

    UPDATE public.companies
    SET is_active = COALESCE(p_is_active, is_active),
        trial_status = COALESCE(p_trial_status, trial_status),
        subscription_plan = COALESCE(NULLIF(trim(p_subscription_plan), ''), subscription_plan),
        trial_end_date = COALESCE(p_trial_end_date, trial_end_date),
        name = COALESCE(NULLIF(trim(p_name), ''), name),
        code = COALESCE(NULLIF(upper(trim(p_code)), ''), code),
        email = COALESCE(NULLIF(lower(trim(p_email)), ''), email),
        phone = COALESCE(p_phone, phone),
        address = COALESCE(p_address, address),
        country = COALESCE(NULLIF(trim(p_country), ''), country),
        industry = COALESCE(NULLIF(trim(p_industry), ''), industry),
        contact_person = COALESCE(NULLIF(trim(p_contact_person), ''), contact_person),
        currency = COALESCE(NULLIF(trim(p_currency), ''), currency),
        tax_number = COALESCE(p_tax_number, tax_number)
    WHERE id = p_company_id
    RETURNING * INTO v_after;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'system_logs') THEN
        INSERT INTO public.system_logs (company_id, log_type, module, message, created_at)
        VALUES (
            v_after.id,
            'info',
            'Super Admin Portal',
            format('Super Admin %s updated company "%s" (ID %s). is_active: %s -> %s | trial: %s -> %s | plan: %s -> %s | reason: %s',
                COALESCE(v_actor.name, 'Super Admin'),
                v_after.name,
                v_after.id,
                COALESCE(v_before.is_active::text, 'null'),
                COALESCE(v_after.is_active::text, 'null'),
                COALESCE(v_before.trial_status, 'null'),
                COALESCE(v_after.trial_status, 'null'),
                COALESCE(v_before.subscription_plan, 'null'),
                COALESCE(v_after.subscription_plan, 'null'),
                COALESCE(NULLIF(trim(p_reason), ''), 'Platform administration update')
            ),
            NOW()
        );
    END IF;

    RETURN jsonb_build_object('success', true, 'company', to_jsonb(v_after));
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_update_company(BIGINT, BOOLEAN, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.super_admin_update_company(BIGINT, BOOLEAN, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- 5. HARDEN USER TENANT/ROLE TRIGGER SO VERIFIED SUPER ADMIN OPERATIONS SUCCEED
CREATE OR REPLACE FUNCTION public.enforce_users_tenant_and_role_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_is_service_role BOOLEAN := COALESCE(current_setting('request.jwt.claim.role', true), '') = 'service_role';
    v_is_trusted_rpc BOOLEAN := COALESCE(current_setting('civanta.trusted_sa_rpc', true), '') = '1';
    v_is_trusted_reg BOOLEAN := COALESCE(current_setting('civanta.trusted_registration_rpc', true), '') = '1';
    v_is_sa BOOLEAN;
    v_caller_cid BIGINT := public.current_user_company_id();
BEGIN
    IF v_is_service_role OR auth.uid() IS NULL OR v_is_trusted_rpc THEN
        RETURN NEW;
    END IF;

    -- Least-privilege bypass for public self-registration RPC (only INSERT own Managing Director row)
    IF v_is_trusted_reg
       AND TG_OP = 'INSERT'
       AND NEW.auth_user_id = auth.uid()
       AND lower(trim(COALESCE(NEW.role, ''))) = 'managing director' THEN
        RETURN NEW;
    END IF;

    v_is_sa := public.is_super_admin() OR EXISTS (
        SELECT 1
        FROM public.users u
        WHERE u.auth_user_id = auth.uid()
          AND lower(trim(COALESCE(u.role::text, ''))) IN ('super admin', 'super_admin', 'superadmin')
          AND lower(trim(COALESCE(u.status, ''))) = 'active'
    );

    IF v_is_sa THEN
        RETURN NEW;
    END IF;

    IF lower(trim(COALESCE(NEW.role, ''))) = 'super admin' THEN
        RAISE EXCEPTION 'Forbidden: Only an authorized Super Admin may assign the Super Admin role.';
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.company_id IS DISTINCT FROM NEW.company_id THEN
            RAISE EXCEPTION 'Forbidden: Users cannot be moved between companies.';
        END IF;
        IF lower(trim(COALESCE(OLD.role, ''))) = 'super admin' THEN
            RAISE EXCEPTION 'Forbidden: Non-Super-Admin accounts cannot modify a Super Admin user.';
        END IF;
        IF v_caller_cid IS NOT NULL AND OLD.company_id <> v_caller_cid THEN
            RAISE EXCEPTION 'Tenant isolation violation: Cannot modify users in another company.';
        END IF;
        IF OLD.auth_user_id = auth.uid() AND OLD.role IS DISTINCT FROM NEW.role THEN
            RAISE EXCEPTION 'Forbidden: You cannot modify your own role.';
        END IF;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF v_caller_cid IS NULL OR NEW.company_id IS DISTINCT FROM v_caller_cid THEN
            RAISE EXCEPTION 'Tenant isolation violation: Cannot create a user outside your own company.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_tenant_role_guard ON public.users;
CREATE TRIGGER trg_users_tenant_role_guard
    BEFORE INSERT OR UPDATE ON public.users
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_users_tenant_and_role_guard();
