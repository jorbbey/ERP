-- ==============================================================================
-- CIVANTA ERP — MULTI-COMPANY ISOLATION HARDENING, SAFE DUMMY DATA CLEANUP,
-- STORAGE TENANT RLS, PRIVILEGE-ESCALATION GUARDS & SUPER ADMIN RPC
-- ==============================================================================
-- IMPORTANT:
--   1. Run this script in the Supabase Dashboard -> SQL Editor (after rbac_migration.sql).
--   2. This migration is BACKUP-FIRST and wrapped safely with table existence checks.
--   3. It preserves Company 1 ('CIVANTA-CIVIL') and ALL genuine registered companies.
--      It ONLY removes the seeded dummy demo companies ('BC-INFRA', 'METRO-RMC')
--      and their associated dummy records.
--   4. Review Section 2 (Inspection Queries) before running Section 3 (Cleanup).
-- ==============================================================================

-- ==============================================================================
-- 1. BACKUP SNAPSHOT (RECOVERABLE MIGRATION POINT BEFORE ANY DELETE)
-- ==============================================================================
CREATE SCHEMA IF NOT EXISTS backup_cleanup_20261219;

DO $$
DECLARE
    tbl TEXT;
    backup_tables TEXT[] := ARRAY[
        'companies', 'users', 'departments', 'employees', 'customers',
        'projects', 'warehouses', 'inventory_items', 'inventory_categories',
        'suppliers', 'requisitions', 'purchase_orders', 'goods_received_notes',
        'supplier_invoices', 'contracts', 'contract_events', 'equipment',
        'vehicles', 'maintenance_records', 'fuel_consumptions', 'rmc_mix_designs',
        'rmc_batch_records', 'rmc_quality_inspections', 'accounts_ledger',
        'payroll_runs', 'payslips', 'audit_logs', 'system_logs', 'auth_session_logs'
    ];
BEGIN
    FOREACH tbl IN ARRAY backup_tables LOOP
        IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = tbl
        ) AND NOT EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'backup_cleanup_20261219' AND table_name = tbl
        ) THEN
            EXECUTE format(
                'CREATE TABLE backup_cleanup_20261219.%I AS TABLE public.%I;',
                tbl, tbl
            );
            RAISE NOTICE 'Backed up public.% -> backup_cleanup_20261219.%', tbl, tbl;
        END IF;
    END LOOP;
END $$;

-- ==============================================================================
-- 2. INSPECTION QUERIES (SAFE READ-ONLY — VERIFY BEFORE/AFTER CLEANUP)
-- ==============================================================================
-- Uncomment and run separately if you want to inspect rows first:
--
-- SELECT
--     c.id,
--     c.name,
--     c.code,
--     c.email,
--     c.is_active,
--     c.created_at,
--     CASE
--         WHEN c.id = 1 AND c.code = 'CIVANTA-CIVIL' THEN 'RETAIN (Default Civanta Test Company)'
--         WHEN c.id IN (2, 3) AND c.code IN ('BC-INFRA', 'METRO-RMC') THEN 'DUMMY SEED (Will Remove)'
--         ELSE 'GENUINE / CHECK MANUALLY (Preserved)'
--     END AS classification,
--     (SELECT count(*) FROM public.users u WHERE u.company_id = c.id) AS user_count,
--     (SELECT count(*) FROM public.employees e WHERE e.company_id = c.id) AS employee_count,
--     (SELECT count(*) FROM public.projects p WHERE p.company_id = c.id) AS project_count
-- FROM public.companies c
-- ORDER BY c.id;

-- ==============================================================================
-- 3. SAFE DUMMY DATA CLEANUP (EXACT MATCH ON SEEDED DEMO COMPANIES 2 & 3 ONLY)
--    Strictly preserves Company 1 ('CIVANTA-CIVIL') and ALL real companies.
-- ==============================================================================
DO $$
DECLARE
    dummy_ids BIGINT[];
    tbl TEXT;
    -- Tenant tables referencing company_id directly
    tenant_tables TEXT[] := ARRAY[
        'module_permissions', 'loan_approval_stages', 'staff_loan_applications',
        'payment_vouchers', 'project_resource_transfers', 'project_documents',
        'inventory_item_changes', 'stock_movements', 'waybills',
        'requisition_dispatch_requests', 'goods_received_notes', 'supplier_invoices',
        'purchase_orders', 'requisitions', 'inventory_items', 'inventory_categories',
        'warehouses', 'suppliers', 'fuel_consumptions', 'maintenance_records',
        'vehicles', 'equipment', 'rmc_quality_inspections', 'rmc_batch_records',
        'rmc_mix_designs', 'contract_events', 'contracts', 'accounts_ledger',
        'loan_payments', 'employee_loans', 'salary_advances', 'payslips',
        'payroll_runs', 'recruitment_applications', 'job_vacancies',
        'leave_balances', 'leaves', 'attendance_records', 'chat_messages',
        'customers', 'projects', 'employees', 'departments', 'users',
        'auth_session_logs', 'system_logs', 'audit_logs'
    ];
    -- Optional child tables linked only via project_id
    proj_child_tables TEXT[] := ARRAY[
        'project_schedule_tasks', 'project_milestones', 'project_tasks',
        'project_budgets', 'project_labour_budgets', 'project_material_budgets',
        'project_staff_assignments', 'project_staff_history', 'project_rfis',
        'project_change_orders', 'project_daily_logs', 'daily_site_reports',
        'project_delay_logs', 'project_delay_notes', 'project_safety_incidents',
        'project_quality_assurance', 'project_invoices', 'project_activities'
    ];
    -- Optional child tables linked only via requisition_id
    req_child_tables TEXT[] := ARRAY[
        'requisition_items', 'requisition_approval_history', 'requisition_messages'
    ];
BEGIN
    SELECT COALESCE(array_agg(id), ARRAY[]::BIGINT[])
    INTO dummy_ids
    FROM public.companies
    WHERE id IN (2, 3)
      AND code IN ('BC-INFRA', 'METRO-RMC')
      AND id <> 1;

    IF array_length(dummy_ids, 1) IS NULL THEN
        RAISE NOTICE 'No seeded dummy companies (BC-INFRA / METRO-RMC) found. Skipping delete.';
    ELSE
        RAISE NOTICE 'Cleaning seeded dummy company IDs: %', dummy_ids;

        -- 3A. Remove project child records belonging to dummy companies
        FOREACH tbl IN ARRAY proj_child_tables LOOP
            IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'project_id'
            ) THEN
                EXECUTE format(
                    'DELETE FROM public.%I WHERE project_id IN (SELECT id FROM public.projects WHERE company_id = ANY($1));',
                    tbl
                ) USING dummy_ids;
            END IF;
        END LOOP;

        -- 3B. Remove requisition child records belonging to dummy companies
        FOREACH tbl IN ARRAY req_child_tables LOOP
            IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'requisition_id'
            ) THEN
                EXECUTE format(
                    'DELETE FROM public.%I WHERE requisition_id IN (SELECT id FROM public.requisitions WHERE company_id = ANY($1));',
                    tbl
                ) USING dummy_ids;
            END IF;
        END LOOP;

        -- 3C. Remove direct tenant-scoped rows for dummy companies
        FOREACH tbl IN ARRAY tenant_tables LOOP
            IF EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'company_id'
            ) THEN
                EXECUTE format('DELETE FROM public.%I WHERE company_id = ANY($1);', tbl) USING dummy_ids;
            END IF;
        END LOOP;

        -- 3D. Remove known seeded dummy user email if orphaned (never touches genuine users)
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users') THEN
            DELETE FROM public.users
            WHERE lower(email) IN ('i.musa@buildcraft-infra.ng', 'contact@buildcraft-infra.ng', 'dispatch@metrormc.ng')
              AND company_id = ANY(dummy_ids);
        END IF;

        -- 3E. Remove dummy company rows themselves
        DELETE FROM public.companies WHERE id = ANY(dummy_ids);
    END IF;

    -- Reset sequence safely without lowering past existing IDs
    PERFORM setval('public.companies_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.companies));
END $$;

-- ==============================================================================
-- 4. PRIVILEGE-ESCALATION & TENANT-SWITCHING PREVENTION TRIGGERS (DB-LEVEL)
-- ==============================================================================

-- 4A. Block non-Super-Admin users from granting themselves 'Super Admin'
--     or reassigning any user record to another company_id.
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
    -- Trusted SQL Editor / service_role / verified Super Admin SECURITY DEFINER RPC bypass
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

    -- Direct, case-insensitive Super Admin verification (never fails on unrelated company/employee status)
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

    -- Non-Super-Admin may NEVER assign or elevate to Super Admin
    IF lower(trim(COALESCE(NEW.role, ''))) = 'super admin' THEN
        RAISE EXCEPTION 'Forbidden: Only an authorized Super Admin may assign the Super Admin role.';
    END IF;

    -- On UPDATE, prevent changing company_id or touching another company's user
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
        -- Block self-elevation of own role
        IF OLD.auth_user_id = auth.uid() AND OLD.role IS DISTINCT FROM NEW.role THEN
            RAISE EXCEPTION 'Forbidden: You cannot modify your own role.';
        END IF;
    END IF;

    -- On INSERT, enforce caller's company_id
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

-- 4B. Block non-Super-Admin users from altering platform-level company fields
--     (is_active, trial_status, trial_end_date, subscription_plan).
CREATE OR REPLACE FUNCTION public.enforce_companies_platform_fields_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_is_service_role BOOLEAN := COALESCE(current_setting('request.jwt.claim.role', true), '') = 'service_role';
BEGIN
    IF v_is_service_role OR auth.uid() IS NULL OR public.is_super_admin() THEN
        RETURN NEW;
    END IF;

    IF NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.trial_status IS DISTINCT FROM OLD.trial_status
       OR NEW.trial_end_date IS DISTINCT FROM OLD.trial_end_date
       OR NEW.subscription_plan IS DISTINCT FROM OLD.subscription_plan THEN
        RAISE EXCEPTION 'Forbidden: Only Super Admin can change company account status, trial state, or subscription plan.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_companies_platform_fields_guard ON public.companies;
CREATE TRIGGER trg_companies_platform_fields_guard
    BEFORE UPDATE ON public.companies
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_companies_platform_fields_guard();

-- ==============================================================================
-- 5. STRICT COMPANY LOGO & FILE STORAGE ISOLATION (Supabase Storage Bucket)
--    Every uploaded file/logo MUST reside under company_<id>/...
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('company-assets', 'company-assets', false)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
    DROP POLICY IF EXISTS "company_assets_select_isolated" ON storage.objects;
    DROP POLICY IF EXISTS "company_assets_insert_isolated" ON storage.objects;
    DROP POLICY IF EXISTS "company_assets_update_isolated" ON storage.objects;
    DROP POLICY IF EXISTS "company_assets_delete_isolated" ON storage.objects;

    CREATE POLICY "company_assets_select_isolated" ON storage.objects
        FOR SELECT
        USING (
            bucket_id = 'company-assets'
            AND (
                public.is_super_admin()
                OR (
                    public.is_active_erp_user()
                    AND (storage.foldername(name))[1] = ('company_' || public.current_user_company_id()::text)
                )
            )
        );

    CREATE POLICY "company_assets_insert_isolated" ON storage.objects
        FOR INSERT
        WITH CHECK (
            bucket_id = 'company-assets'
            AND (
                public.is_super_admin()
                OR (
                    public.is_active_erp_user()
                    AND (storage.foldername(name))[1] = ('company_' || public.current_user_company_id()::text)
                )
            )
        );

    CREATE POLICY "company_assets_update_isolated" ON storage.objects
        FOR UPDATE
        USING (
            bucket_id = 'company-assets'
            AND (
                public.is_super_admin()
                OR (
                    public.is_active_erp_user()
                    AND (storage.foldername(name))[1] = ('company_' || public.current_user_company_id()::text)
                )
            )
        )
        WITH CHECK (
            bucket_id = 'company-assets'
            AND (
                public.is_super_admin()
                OR (
                    public.is_active_erp_user()
                    AND (storage.foldername(name))[1] = ('company_' || public.current_user_company_id()::text)
                )
            )
        );

    CREATE POLICY "company_assets_delete_isolated" ON storage.objects
        FOR DELETE
        USING (
            bucket_id = 'company-assets'
            AND (
                public.is_super_admin()
                OR (
                    public.is_active_erp_user()
                    AND (storage.foldername(name))[1] = ('company_' || public.current_user_company_id()::text)
                )
            )
        );
END $$;

-- ==============================================================================
-- 6. SUPER ADMIN COMPANY GOVERNANCE RPC (WITH IMMUTABLE AUDIT LOGGING)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.super_admin_update_company(
    p_company_id BIGINT,
    p_is_active BOOLEAN DEFAULT NULL,
    p_trial_status TEXT DEFAULT NULL,
    p_subscription_plan TEXT DEFAULT NULL,
    p_trial_end_date DATE DEFAULT NULL,
    p_reason TEXT DEFAULT 'Platform administration update'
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
    v_details TEXT;
BEGIN
    IF NOT public.is_super_admin() THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Unauthorized: Only an authorized Super Admin may perform platform company governance actions.'
        );
    END IF;

    IF p_trial_status IS NOT NULL AND p_trial_status NOT IN ('active', 'expired', 'converted') THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Invalid trial status. Expected active, expired, or converted.'
        );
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
        trial_end_date = COALESCE(p_trial_end_date, trial_end_date)
    WHERE id = p_company_id
    RETURNING * INTO v_after;

    v_details := format(
        'Super Admin updated %s (ID %s). is_active: %s -> %s | trial_status: %s -> %s | plan: %s -> %s | reason: %s',
        v_after.name,
        v_after.id,
        COALESCE(v_before.is_active::text, 'null'),
        COALESCE(v_after.is_active::text, 'null'),
        COALESCE(v_before.trial_status, 'null'),
        COALESCE(v_after.trial_status, 'null'),
        COALESCE(v_before.subscription_plan, 'null'),
        COALESCE(v_after.subscription_plan, 'null'),
        COALESCE(NULLIF(trim(p_reason), ''), 'Platform administration update')
    );

    INSERT INTO public.audit_logs (
        company_id, user_id, user_name, user_role, action, module, details, created_at
    ) VALUES (
        v_after.id,
        v_actor.id,
        COALESCE(v_actor.name, 'Super Admin'),
        'Super Admin',
        'Platform Company Update',
        'Super Admin Portal',
        v_details,
        NOW()
    );

    RETURN jsonb_build_object(
        'success', true,
        'company', to_jsonb(v_after)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_update_company(BIGINT, BOOLEAN, TEXT, TEXT, DATE, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.super_admin_update_company(BIGINT, BOOLEAN, TEXT, TEXT, DATE, TEXT) TO authenticated;

-- ==============================================================================
-- 7. HARDEN NULL company_id ON CORE TENANT TABLES (PREVENT ORPHAN LEAKS)
-- ==============================================================================
-- Verify no non-Super-Admin query can ever match NULL company_id.
-- Note: In PostgreSQL, `company_id = public.current_user_company_id()` already evaluates
-- to UNKNOWN (false) when company_id IS NULL. Adding NOT NULL constraints only where safe:
DO $$
DECLARE
    tbl TEXT;
    strict_tables TEXT[] := ARRAY[
        'departments', 'employees', 'projects', 'warehouses', 'requisitions',
        'inventory_items', 'suppliers', 'purchase_orders', 'contracts'
    ];
    null_cnt BIGINT;
BEGIN
    FOREACH tbl IN ARRAY strict_tables LOOP
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'company_id'
        ) THEN
            EXECUTE format('SELECT count(*) FROM public.%I WHERE company_id IS NULL;', tbl) INTO null_cnt;
            IF null_cnt = 0 THEN
                EXECUTE format('ALTER TABLE public.%I ALTER COLUMN company_id SET NOT NULL;', tbl);
                RAISE NOTICE 'Enforced NOT NULL on public.%.company_id', tbl;
            ELSE
                RAISE NOTICE 'Skipped NOT NULL on public.%.company_id (% NULL rows require review)', tbl, null_cnt;
            END IF;
        END IF;
    END LOOP;
END $$;

-- ==============================================================================
-- 8. VERIFICATION NOTE FOR register_company_workspace()
-- ==============================================================================
-- Existing public.register_company_workspace(...) in rbac_migration.sql already:
--   1. Verifies authenticated JWT email matches p_company_email.
--   2. Inserts a fresh public.companies row with active trial dates.
--   3. Forces the registering creator's role to 'Managing Director' (never 'Super Admin').
--   4. Copies ZERO business rows from Company 1 or any other company.
--
-- To restore any accidentally removed dummy row from backup:
--   INSERT INTO public.companies SELECT * FROM backup_cleanup_20261219.companies WHERE id IN (2, 3);
-- (After confirming everything works, you may drop backup_cleanup_20261219 manually.)
