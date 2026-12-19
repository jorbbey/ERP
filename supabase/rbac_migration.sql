-- ==============================================================================
-- CONSTRUCTION ERP - DATABASE-BACKED AUTHENTICATION, RBAC & MULTI-TENANT RLS MIGRATION
-- Safe, non-destructive additive migration for existing Supabase PostgreSQL databases.
-- Run this in Supabase Dashboard -> SQL Editor.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 1. ADDITIVE SCHEMA EXTENSIONS (NON-DESTRUCTIVE)
-- ==============================================================================

ALTER TABLE IF EXISTS public.roles
    ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{}'::jsonb;

ALTER TABLE IF EXISTS public.users
    ADD COLUMN IF NOT EXISTS auth_user_id UUID,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_auth_user_id_unique
    ON public.users(auth_user_id)
    WHERE auth_user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower_unique
    ON public.users(lower(email));

ALTER TABLE IF EXISTS public.module_permissions
    ADD COLUMN IF NOT EXISTS can_view BOOLEAN DEFAULT true,
    ADD COLUMN IF NOT EXISTS can_create BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS can_edit BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS can_delete BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS can_approve BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS can_export BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS can_manage BOOLEAN DEFAULT false;

ALTER TABLE IF EXISTS public.payslips
    ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS sent_by VARCHAR(150),
    ADD COLUMN IF NOT EXISTS delivery_email VARCHAR(150);

ALTER TABLE IF EXISTS public.chat_messages
    ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- Ensure all tenant-scoped tables carry company_id
DO $$
DECLARE
    tbl text;
    tenant_tables text[] := ARRAY[
        'project_resource_transfers', 'project_documents',
        'inventory_categories', 'suppliers', 'inventory_items', 'inventory_item_changes',
        'stock_movements', 'waybills', 'purchase_orders', 'goods_received_notes', 'supplier_invoices',
        'equipment', 'vehicles', 'maintenance_records', 'fuel_consumptions',
        'rmc_mix_designs', 'rmc_batch_records', 'rmc_quality_inspections',
        'contracts', 'contract_events', 'accounts_ledger',
        'attendance_records', 'leaves', 'leave_balances',
        'job_vacancies', 'recruitment_applications',
        'salary_advances', 'employee_loans', 'loan_payments', 'payroll_runs', 'payslips',
        'chat_messages', 'audit_logs', 'system_logs', 'auth_session_logs'
    ];
BEGIN
    FOREACH tbl IN ARRAY tenant_tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS company_id BIGINT REFERENCES public.companies(id) ON DELETE CASCADE;', tbl);
            EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%I_company_id ON public.%I(company_id);', tbl, tbl);
        END IF;
    END LOOP;
END $$;

-- Backfill company_id safely from parent relationships where missing
DO $$
DECLARE
    default_cid BIGINT;
    tbl text;
    all_tenant_tables text[] := ARRAY[
        'departments', 'employees', 'customers', 'projects', 'warehouses', 'requisitions',
        'requisition_dispatch_requests', 'project_resource_transfers', 'project_documents',
        'inventory_categories', 'suppliers', 'inventory_items', 'inventory_item_changes',
        'stock_movements', 'waybills', 'purchase_orders', 'goods_received_notes', 'supplier_invoices',
        'equipment', 'vehicles', 'maintenance_records', 'fuel_consumptions',
        'rmc_mix_designs', 'rmc_batch_records', 'rmc_quality_inspections',
        'contracts', 'contract_events', 'accounts_ledger',
        'attendance_records', 'leaves', 'leave_balances',
        'job_vacancies', 'recruitment_applications',
        'salary_advances', 'employee_loans', 'loan_payments', 'payroll_runs', 'payslips',
        'chat_messages', 'audit_logs', 'system_logs', 'auth_session_logs'
    ];
BEGIN
    SELECT id INTO default_cid FROM public.companies ORDER BY id LIMIT 1;
    IF default_cid IS NULL THEN
        INSERT INTO public.companies (id, name, code, currency, address, is_active)
        VALUES (1, 'Civanta Construction & Civil Works Ltd', 'CIVANTA-CIVIL', '₦', 'Victoria Island, Lagos, Nigeria', true)
        ON CONFLICT (id) DO NOTHING;
        default_cid := 1;
    END IF;

    UPDATE public.project_documents d SET company_id = p.company_id
    FROM public.projects p WHERE d.project_id = p.id AND d.company_id IS NULL AND p.company_id IS NOT NULL;

    UPDATE public.project_resource_transfers rt SET company_id = p.company_id
    FROM public.projects p WHERE rt.from_project_id = p.id AND rt.company_id IS NULL AND p.company_id IS NOT NULL;

    UPDATE public.waybills w SET company_id = p.company_id
    FROM public.projects p WHERE w.project_id = p.id AND w.company_id IS NULL AND p.company_id IS NOT NULL;

    UPDATE public.purchase_orders po SET company_id = p.company_id
    FROM public.projects p WHERE po.project_id = p.id AND po.company_id IS NULL AND p.company_id IS NOT NULL;

    UPDATE public.equipment eq SET company_id = p.company_id
    FROM public.projects p WHERE eq.project_id = p.id AND eq.company_id IS NULL AND p.company_id IS NOT NULL;

    UPDATE public.fuel_consumptions fc SET company_id = p.company_id
    FROM public.projects p WHERE fc.project_id = p.id AND fc.company_id IS NULL AND p.company_id IS NOT NULL;

    UPDATE public.attendance_records ar SET company_id = e.company_id
    FROM public.employees e WHERE ar.employee_id = e.id AND ar.company_id IS NULL AND e.company_id IS NOT NULL;

    UPDATE public.leaves l SET company_id = e.company_id
    FROM public.employees e WHERE l.employee_id = e.id AND l.company_id IS NULL AND e.company_id IS NOT NULL;

    UPDATE public.leave_balances lb SET company_id = e.company_id
    FROM public.employees e WHERE lb.employee_id = e.id AND lb.company_id IS NULL AND e.company_id IS NOT NULL;

    UPDATE public.salary_advances sa SET company_id = e.company_id
    FROM public.employees e WHERE sa.employee_id = e.id AND sa.company_id IS NULL AND e.company_id IS NOT NULL;

    UPDATE public.employee_loans el SET company_id = e.company_id
    FROM public.employees e WHERE el.employee_id = e.id AND el.company_id IS NULL AND e.company_id IS NOT NULL;

    UPDATE public.loan_payments lp SET company_id = e.company_id
    FROM public.employees e WHERE lp.employee_id = e.id AND lp.company_id IS NULL AND e.company_id IS NOT NULL;

    UPDATE public.payslips ps SET company_id = e.company_id
    FROM public.employees e WHERE ps.employee_id = e.id AND ps.company_id IS NULL AND e.company_id IS NOT NULL;

    UPDATE public.contract_events ce SET company_id = c.company_id
    FROM public.contracts c WHERE ce.contract_id = c.id AND ce.company_id IS NULL AND c.company_id IS NOT NULL;

    FOREACH tbl IN ARRAY all_tenant_tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
            EXECUTE format('UPDATE public.%I SET company_id = $1 WHERE company_id IS NULL;', tbl) USING default_cid;
        END IF;
    END LOOP;
END $$;

-- ==============================================================================
-- 2. SEED CANONICAL ROLE DEFINITIONS (ONLY SUPER ADMIN HAS ALL MODULES + PORTALS/ROLES)
-- ==============================================================================

INSERT INTO public.roles (name, description, department, privilege_level, module_keys, permissions)
VALUES
(
    'Super Admin',
    'Unrestricted platform-wide access across all companies, portals, role governance, and system architecture.',
    'System Architecture',
    'Full System',
    ARRAY['dashboard','projects','inventory','requisitions','procurement','fleet','rmc','contracts','accounting','hr','payroll','documents','chat','reports','audit_logs','assistant','settings','users','roles','portals'],
    '{
        "dashboard": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "projects": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "inventory": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "requisitions": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "procurement": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "fleet": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "rmc": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "contracts": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "accounting": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "hr": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "payroll": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "documents": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "chat": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "reports": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "audit_logs": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "assistant": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "settings": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "users": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "roles": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "portals": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true}
    }'::jsonb
),
(
    'Managing Director',
    'Company-wide executive authority, final financial & project approvals, and tenant user administration (cannot access platform Portals or Super Admin controls).',
    'Executive',
    'Executive',
    ARRAY['dashboard','projects','inventory','requisitions','procurement','fleet','rmc','contracts','accounting','hr','payroll','documents','chat','reports','audit_logs','assistant','settings','users'],
    '{
        "dashboard": {"view":true,"export":true},
        "projects": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "inventory": {"view":true,"create":true,"edit":true,"approve":true,"export":true},
        "requisitions": {"view":true,"create":true,"edit":true,"approve":true,"export":true,"manage":true},
        "procurement": {"view":true,"create":true,"edit":true,"approve":true,"export":true,"manage":true},
        "fleet": {"view":true,"create":true,"edit":true,"approve":true,"export":true},
        "rmc": {"view":true,"create":true,"edit":true,"approve":true,"export":true},
        "contracts": {"view":true,"create":true,"edit":true,"approve":true,"export":true,"manage":true},
        "accounting": {"view":true,"create":true,"edit":true,"approve":true,"export":true},
        "hr": {"view":true,"create":true,"edit":true,"approve":true,"export":true},
        "payroll": {"view":true,"create":true,"edit":true,"approve":true,"export":true,"manage":true},
        "documents": {"view":true,"create":true,"edit":true,"delete":true,"export":true,"manage":true},
        "chat": {"view":true,"create":true},
        "reports": {"view":true,"export":true},
        "audit_logs": {"view":true,"export":true},
        "assistant": {"view":true,"create":true},
        "settings": {"view":true,"edit":true,"manage":true},
        "users": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"manage":true}
    }'::jsonb
),
(
    'Project Manager',
    'Manages project execution, schedules, BOQs, daily site reports, resource transfers, and field requisitions.',
    'Engineering & Projects',
    'Departmental',
    ARRAY['dashboard','projects','inventory','requisitions','fleet','contracts','documents','chat','reports','assistant'],
    '{
        "dashboard": {"view":true,"export":true},
        "projects": {"view":true,"create":true,"edit":true,"approve":true,"export":true,"manage":true},
        "inventory": {"view":true},
        "requisitions": {"view":true,"create":true,"edit":true,"approve":true,"export":true},
        "fleet": {"view":true,"create":true,"edit":true},
        "contracts": {"view":true,"create":true,"edit":true,"export":true},
        "documents": {"view":true,"create":true,"edit":true,"export":true},
        "chat": {"view":true,"create":true},
        "reports": {"view":true,"export":true},
        "assistant": {"view":true,"create":true}
    }'::jsonb
),
(
    'Site Engineer',
    'Executes site schedules, daily progress logs, RFIs, QA/safety records, and field material requisitions.',
    'Civil Engineering',
    'Standard',
    ARRAY['dashboard','projects','requisitions','inventory','fleet','documents','chat','assistant'],
    '{
        "dashboard": {"view":true},
        "projects": {"view":true,"create":true,"edit":true,"export":true},
        "requisitions": {"view":true,"create":true,"edit":true},
        "inventory": {"view":true},
        "fleet": {"view":true,"create":true},
        "documents": {"view":true,"create":true},
        "chat": {"view":true,"create":true},
        "assistant": {"view":true,"create":true}
    }'::jsonb
),
(
    'Site Quantity Surveyor',
    'Manages BOQ budgets, cost control, valuations, requisition cost vetting, and QS measurements.',
    'Commercial & QS',
    'Departmental',
    ARRAY['dashboard','projects','requisitions','contracts','documents','reports','chat','assistant'],
    '{
        "dashboard": {"view":true,"export":true},
        "projects": {"view":true,"create":true,"edit":true,"approve":true,"export":true},
        "requisitions": {"view":true,"create":true,"edit":true,"approve":true,"export":true},
        "contracts": {"view":true,"create":true,"edit":true,"export":true},
        "documents": {"view":true,"create":true,"export":true},
        "reports": {"view":true,"export":true},
        "chat": {"view":true,"create":true},
        "assistant": {"view":true,"create":true}
    }'::jsonb
),
(
    'Procurement Officer',
    'Manages vendor directory, RFQs, Purchase Orders, requisition sourcing, and GRN verification.',
    'Procurement',
    'Departmental',
    ARRAY['dashboard','requisitions','procurement','inventory','contracts','documents','reports','chat','assistant'],
    '{
        "dashboard": {"view":true,"export":true},
        "requisitions": {"view":true,"edit":true,"approve":true,"export":true},
        "procurement": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "inventory": {"view":true,"create":true,"edit":true,"export":true},
        "contracts": {"view":true,"export":true},
        "documents": {"view":true,"create":true,"export":true},
        "reports": {"view":true,"export":true},
        "chat": {"view":true,"create":true},
        "assistant": {"view":true,"create":true}
    }'::jsonb
),
(
    'Storekeeper',
    'Manages warehouse inventory, GRN stock-in, requisition dispatch requests, waybills, and bin cards.',
    'Warehouse & Stores',
    'Standard',
    ARRAY['dashboard','inventory','requisitions','procurement','fleet','documents','chat'],
    '{
        "dashboard": {"view":true},
        "inventory": {"view":true,"create":true,"edit":true,"approve":true,"export":true,"manage":true},
        "requisitions": {"view":true,"edit":true,"approve":true},
        "procurement": {"view":true,"create":true,"edit":true},
        "fleet": {"view":true,"create":true},
        "documents": {"view":true,"create":true},
        "chat": {"view":true,"create":true}
    }'::jsonb
),
(
    'Finance Manager',
    'Approves requisitions, purchase orders, supplier invoices, general ledger postings, and payroll disbursements.',
    'Finance & Accounts',
    'Executive',
    ARRAY['dashboard','accounting','payroll','procurement','requisitions','contracts','reports','documents','chat','audit_logs','assistant'],
    '{
        "dashboard": {"view":true,"export":true},
        "accounting": {"view":true,"create":true,"edit":true,"approve":true,"export":true,"manage":true},
        "payroll": {"view":true,"edit":true,"approve":true,"export":true,"manage":true},
        "procurement": {"view":true,"approve":true,"export":true},
        "requisitions": {"view":true,"approve":true,"export":true},
        "contracts": {"view":true,"approve":true,"export":true},
        "reports": {"view":true,"export":true},
        "documents": {"view":true,"create":true,"export":true},
        "chat": {"view":true,"create":true},
        "audit_logs": {"view":true,"export":true},
        "assistant": {"view":true,"create":true}
    }'::jsonb
),
(
    'Accountant',
    'Maintains accounts ledger, client project invoices, supplier invoice verification, and financial reporting.',
    'Finance & Accounts',
    'Departmental',
    ARRAY['dashboard','accounting','payroll','procurement','requisitions','reports','documents','chat'],
    '{
        "dashboard": {"view":true,"export":true},
        "accounting": {"view":true,"create":true,"edit":true,"export":true},
        "payroll": {"view":true,"create":true,"edit":true,"export":true},
        "procurement": {"view":true,"create":true,"edit":true,"export":true},
        "requisitions": {"view":true,"export":true},
        "reports": {"view":true,"export":true},
        "documents": {"view":true,"create":true,"export":true},
        "chat": {"view":true,"create":true}
    }'::jsonb
),
(
    'HR Manager',
    'Manages employee directory, onboarding, attendance, leave approvals, recruitment, loans, and payroll processing.',
    'Human Resources',
    'Departmental',
    ARRAY['dashboard','hr','payroll','documents','reports','chat','assistant','users'],
    '{
        "dashboard": {"view":true,"export":true},
        "hr": {"view":true,"create":true,"edit":true,"delete":true,"approve":true,"export":true,"manage":true},
        "payroll": {"view":true,"create":true,"edit":true,"export":true},
        "documents": {"view":true,"create":true,"edit":true,"export":true},
        "reports": {"view":true,"export":true},
        "chat": {"view":true,"create":true},
        "assistant": {"view":true,"create":true},
        "users": {"view":true,"create":true,"edit":true}
    }'::jsonb
),
(
    'Department Head',
    'Oversees departmental project activities, team leave endorsements, and requisitions.',
    'Operations',
    'Departmental',
    ARRAY['dashboard','projects','requisitions','inventory','hr','documents','reports','chat'],
    '{
        "dashboard": {"view":true},
        "projects": {"view":true,"create":true,"edit":true,"approve":true},
        "requisitions": {"view":true,"create":true,"approve":true},
        "inventory": {"view":true},
        "hr": {"view":true,"approve":true},
        "documents": {"view":true,"create":true},
        "reports": {"view":true,"export":true},
        "chat": {"view":true,"create":true}
    }'::jsonb
),
(
    'Staff',
    'Standard self-service access to dashboard, team chat, assigned documents, and own requisitions/HR self-service.',
    'General',
    'Standard',
    ARRAY['dashboard','chat','documents'],
    '{
        "dashboard": {"view":true},
        "chat": {"view":true,"create":true},
        "documents": {"view":true}
    }'::jsonb
)
ON CONFLICT (name) DO UPDATE SET
    description = EXCLUDED.description,
    department = EXCLUDED.department,
    privilege_level = EXCLUDED.privilege_level,
    module_keys = EXCLUDED.module_keys,
    permissions = EXCLUDED.permissions;

-- Seed initial ERP user profiles for seeded companies (if not already present)
INSERT INTO public.users (company_id, employee_id, name, email, phone, role, status)
SELECT 1, NULL, 'System Super Admin', 'admin@civantaconstruction.ng', '+234 800 000 0001', 'Super Admin', 'active'
WHERE NOT EXISTS (SELECT 1 FROM public.users WHERE lower(email) = 'admin@civantaconstruction.ng');

INSERT INTO public.users (company_id, employee_id, name, email, phone, role, status)
SELECT e.company_id, e.id, e.name, lower(e.email), e.phone, e.role, 'active'
FROM public.employees e
WHERE e.company_id = 1
  AND lower(e.email) IN (
    'j.adebayo@civantaconstruction.ng',
    'c.okon@civantaconstruction.ng',
    'b.sanusi@civantaconstruction.ng',
    'i.musa@civantaconstruction.ng',
    'z.abubakar@civantaconstruction.ng',
    'a.okafor@civantaconstruction.ng',
    'f.umar@civantaconstruction.ng',
    'f.oladipo@civantaconstruction.ng'
  )
  AND NOT EXISTS (SELECT 1 FROM public.users u WHERE lower(u.email) = lower(e.email));

SELECT setval('public.roles_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.roles));
SELECT setval('public.users_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.users));

-- ==============================================================================
-- 3. RBAC & TENANT ISOLATION SECURITY DEFINER FUNCTIONS
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT u.id
    FROM public.users u
    WHERE u.auth_user_id = auth.uid()
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_employee_id()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT u.employee_id
    FROM public.users u
    WHERE u.auth_user_id = auth.uid()
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_company_id()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT u.company_id
    FROM public.users u
    WHERE u.auth_user_id = auth.uid()
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT u.role::text
    FROM public.users u
    WHERE u.auth_user_id = auth.uid()
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_erp_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT auth.uid() IS NOT NULL AND EXISTS (
        SELECT 1
        FROM public.users u
        LEFT JOIN public.employees e ON e.id = u.employee_id
        LEFT JOIN public.companies c ON c.id = u.company_id
        WHERE u.auth_user_id = auth.uid()
          AND lower(COALESCE(u.status, '')) = 'active'
          AND (
              u.employee_id IS NULL
              OR (
                  lower(COALESCE(e.status, 'active')) NOT IN ('archived', 'terminated', 'suspended', 'deactivated')
                  AND lower(COALESCE(e.login_status, 'active')) NOT IN ('suspended', 'deactivated')
              )
          )
          AND (
              u.role = 'Super Admin'
              OR u.company_id IS NULL
              OR COALESCE(c.is_active, true) = true
          )
    );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT public.is_active_erp_user()
       AND lower(COALESCE(public.current_user_role(), '')) = 'super admin';
$$;

CREATE OR REPLACE FUNCTION public.has_module_permission(p_module TEXT, p_action TEXT DEFAULT 'view')
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user public.users%ROWTYPE;
    v_role public.roles%ROWTYPE;
    v_override public.module_permissions%ROWTYPE;
    v_action TEXT := lower(COALESCE(p_action, 'view'));
    v_perm JSONB;
BEGIN
    IF NOT public.is_active_erp_user() THEN
        RETURN false;
    END IF;

    SELECT *
    INTO v_user
    FROM public.users
    WHERE auth_user_id = auth.uid()
    LIMIT 1;

    IF v_user.id IS NULL THEN
        RETURN false;
    END IF;

    -- Super Admin is the ONLY role with unrestricted platform-wide access to all modules
    IF lower(COALESCE(v_user.role, '')) = 'super admin' THEN
        RETURN true;
    END IF;

    -- No non-Super-Admin role may ever access portals or platform role administration
    IF p_module IN ('portals', 'roles') THEN
        RETURN false;
    END IF;

    -- Check per-user explicit override in module_permissions
    SELECT *
    INTO v_override
    FROM public.module_permissions mp
    WHERE mp.user_id = v_user.id
      AND mp.module_key = p_module
      AND (mp.company_id IS NULL OR mp.company_id = v_user.company_id)
    LIMIT 1;

    IF FOUND THEN
        IF NOT COALESCE(v_override.has_access, false) THEN
            RETURN false;
        END IF;
        IF COALESCE(v_override.can_manage, false) THEN
            RETURN true;
        END IF;
        IF v_action = 'view' THEN RETURN COALESCE(v_override.can_view, v_override.has_access);
        ELSIF v_action = 'create' THEN RETURN COALESCE(v_override.can_create, false);
        ELSIF v_action = 'edit' THEN RETURN COALESCE(v_override.can_edit, false);
        ELSIF v_action = 'delete' THEN RETURN COALESCE(v_override.can_delete, false);
        ELSIF v_action = 'approve' THEN RETURN COALESCE(v_override.can_approve, false);
        ELSIF v_action = 'export' THEN RETURN COALESCE(v_override.can_export, false);
        ELSIF v_action = 'manage' THEN RETURN COALESCE(v_override.can_manage, false);
        END IF;
        RETURN COALESCE(v_override.can_view, false);
    END IF;

    -- Fall back to canonical role permissions
    SELECT *
    INTO v_role
    FROM public.roles r
    WHERE lower(r.name) = lower(v_user.role)
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    v_perm := v_role.permissions -> p_module;
    IF v_perm IS NOT NULL THEN
        IF COALESCE((v_perm ->> 'manage')::boolean, false) THEN
            RETURN true;
        END IF;
        IF v_action = 'view' THEN
            RETURN COALESCE((v_perm ->> 'view')::boolean, p_module = ANY(v_role.module_keys));
        END IF;
        RETURN COALESCE((v_perm ->> v_action)::boolean, false);
    END IF;

    IF p_module = ANY(v_role.module_keys) THEN
        RETURN v_action = 'view';
    END IF;

    RETURN false;
END;
$$;

-- ==============================================================================
-- 4. AUTH SESSION SYNC, PUBLIC COMPANY SIGNUP & USER PROVISIONING RPCS
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.sync_current_auth_user()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_email TEXT := lower(trim(COALESCE(auth.jwt() ->> 'email', '')));
    v_user public.users%ROWTYPE;
    v_emp public.employees%ROWTYPE;
    v_comp public.companies%ROWTYPE;
    v_role public.roles%ROWTYPE;
    v_emp_json JSONB := NULL;
    v_comp_json JSONB := NULL;
    v_role_json JSONB := NULL;
    v_perms JSONB := '[]'::jsonb;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('active', false, 'reason', 'No authenticated session.');
    END IF;

    -- Prefer existing bound auth_user_id first
    SELECT * INTO v_user FROM public.users WHERE auth_user_id = v_uid LIMIT 1;

    -- Fallback: bind pre-created user account on first login using verified email (only when unbound)
    IF v_user.id IS NULL AND v_email <> '' THEN
        SELECT * INTO v_user
        FROM public.users
        WHERE lower(email) = v_email
          AND auth_user_id IS NULL
        LIMIT 1;

        IF v_user.id IS NOT NULL THEN
            UPDATE public.users
            SET auth_user_id = v_uid,
                updated_at = NOW()
            WHERE id = v_user.id
            RETURNING * INTO v_user;
        END IF;
    END IF;

    IF v_user.id IS NULL THEN
        RETURN jsonb_build_object(
            'active', false,
            'needs_company_onboarding', true,
            'reason', 'No ERP user account is linked to your email. Please contact your company administrator or register a new company workspace.'
        );
    END IF;

    IF lower(COALESCE(v_user.status, '')) <> 'active' THEN
        RETURN jsonb_build_object(
            'active', false,
            'reason', format('Your ERP account is currently %s. Contact your administrator.', v_user.status)
        );
    END IF;

    IF v_user.employee_id IS NOT NULL THEN
        SELECT * INTO v_emp FROM public.employees WHERE id = v_user.employee_id LIMIT 1;
        IF v_emp.id IS NOT NULL THEN
            IF lower(COALESCE(v_emp.status, '')) IN ('archived', 'terminated') THEN
                RETURN jsonb_build_object('active', false, 'reason', 'Your employee profile has been archived or terminated.');
            END IF;
            IF lower(COALESCE(v_emp.login_status, '')) IN ('suspended', 'deactivated') THEN
                RETURN jsonb_build_object('active', false, 'reason', format('Your login access is %s.', v_emp.login_status));
            END IF;
            UPDATE public.employees
            SET last_login_at = NOW(),
                login_status = CASE WHEN login_status = 'Pending Activation' THEN 'Active' ELSE login_status END,
                has_login_account = true
            WHERE id = v_emp.id
            RETURNING * INTO v_emp;
            v_emp_json := to_jsonb(v_emp);
        END IF;
    END IF;

    IF v_user.company_id IS NOT NULL THEN
        SELECT * INTO v_comp FROM public.companies WHERE id = v_user.company_id LIMIT 1;
        IF v_comp.id IS NOT NULL THEN
            IF lower(COALESCE(v_user.role, '')) <> 'super admin' THEN
                IF COALESCE(v_comp.is_active, true) = false THEN
                    RETURN jsonb_build_object('active', false, 'reason', 'Your company workspace has been suspended.');
                END IF;
                IF v_comp.trial_status = 'expired' THEN
                    RETURN jsonb_build_object('active', false, 'reason', 'Your company workspace subscription/trial has expired.');
                END IF;
            END IF;
            v_comp_json := to_jsonb(v_comp);
        END IF;
    END IF;

    UPDATE public.users
    SET last_login = NOW(),
        updated_at = NOW()
    WHERE id = v_user.id
    RETURNING * INTO v_user;

    SELECT * INTO v_role FROM public.roles WHERE lower(name) = lower(v_user.role) LIMIT 1;
    IF FOUND THEN
        v_role_json := to_jsonb(v_role);
    END IF;

    SELECT COALESCE(jsonb_agg(to_jsonb(mp)), '[]'::jsonb)
    INTO v_perms
    FROM public.module_permissions mp
    WHERE mp.user_id = v_user.id;

    RETURN jsonb_build_object(
        'active', true,
        'user', to_jsonb(v_user),
        'employee', v_emp_json,
        'company', v_comp_json,
        'role_definition', v_role_json,
        'module_permissions', v_perms
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.register_company_workspace(
    p_company_name TEXT,
    p_company_email TEXT,
    p_contact_person TEXT,
    p_contact_phone TEXT,
    p_country TEXT DEFAULT 'Nigeria',
    p_address TEXT DEFAULT 'Headquarters',
    p_industry TEXT DEFAULT 'Construction & Civil Engineering',
    p_currency TEXT DEFAULT '₦',
    p_trial_days INTEGER DEFAULT 14
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_jwt_email TEXT := lower(trim(COALESCE(auth.jwt() ->> 'email', '')));
    v_email TEXT := lower(trim(p_company_email));
    v_code TEXT;
    v_first TEXT;
    v_last TEXT;
    v_company public.companies%ROWTYPE;
    v_emp public.employees%ROWTYPE;
    v_user public.users%ROWTYPE;
BEGIN
    IF v_uid IS NULL OR v_jwt_email = '' OR v_jwt_email <> v_email THEN
        RETURN jsonb_build_object('success', false, 'error', 'Authenticated email verification required to register a company workspace.');
    END IF;

    IF EXISTS (SELECT 1 FROM public.companies WHERE lower(name) = lower(trim(p_company_name))) THEN
        RETURN jsonb_build_object('success', false, 'error', 'A company with this Company Name is already registered.');
    END IF;

    IF EXISTS (SELECT 1 FROM public.companies WHERE lower(email) = v_email)
       OR EXISTS (SELECT 1 FROM public.users WHERE lower(email) = v_email) THEN
        RETURN jsonb_build_object('success', false, 'error', 'This email address is already linked to an existing account or company.');
    END IF;

    v_code := COALESCE(NULLIF(upper(regexp_replace(p_company_name, '[^A-Za-z0-9]', '', 'g')), ''), 'CORP');
    v_code := substr(v_code, 1, 6) || '-' || to_char(NOW(), 'SSMS');

    v_first := COALESCE(NULLIF(split_part(trim(p_contact_person), ' ', 1), ''), 'Admin');
    v_last := COALESCE(NULLIF(trim(substr(trim(p_contact_person), length(v_first) + 1)), ''), 'Director');

    INSERT INTO public.companies (
        name, code, currency, theme_color, address, phone, email,
        is_active, trial_status, trial_start_date, trial_end_date,
        subscription_plan, contact_person, country, industry
    ) VALUES (
        trim(p_company_name), v_code, COALESCE(NULLIF(p_currency, ''), '₦'), '#0284c7',
        COALESCE(NULLIF(trim(p_address), ''), COALESCE(p_country, 'Nigeria') || ' Headquarters'),
        trim(p_contact_phone), v_email, true, 'active', CURRENT_DATE,
        CURRENT_DATE + COALESCE(p_trial_days, 14),
        format('%s-Day Enterprise Trial', COALESCE(p_trial_days, 14)),
        trim(p_contact_person), COALESCE(NULLIF(p_country, ''), 'Nigeria'),
        COALESCE(NULLIF(p_industry, ''), 'Construction & Civil Engineering')
    )
    RETURNING * INTO v_company;

    INSERT INTO public.employees (
        company_id, code, first_name, last_name, name, email, phone,
        department, position, role, salary, hire_date, status,
        has_login_account, login_status, login_email, login_role, account_created_at
    ) VALUES (
        v_company.id, 'EMP-' || substr(v_code, 1, 6) || '-001', v_first, v_last,
        trim(p_contact_person), v_email, trim(p_contact_phone),
        'Executive Management', 'Managing Director', 'Managing Director',
        0, CURRENT_DATE, 'Active', true, 'Active', v_email, 'Managing Director', NOW()
    )
    RETURNING * INTO v_emp;

    -- Always enforce role = 'Managing Director' for self-registered company creators (never Super Admin)
    PERFORM set_config('civanta.trusted_registration_rpc', '1', true);
    INSERT INTO public.users (
        company_id, employee_id, name, email, phone, role, status, auth_user_id, last_login
    ) VALUES (
        v_company.id, v_emp.id, trim(p_contact_person), v_email, trim(p_contact_phone),
        'Managing Director', 'active', v_uid, NOW()
    )
    RETURNING * INTO v_user;

    RETURN jsonb_build_object(
        'success', true,
        'company', to_jsonb(v_company),
        'employee', to_jsonb(v_emp),
        'user', to_jsonb(v_user)
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.provision_employee_user_account(
    p_company_id BIGINT,
    p_employee_id BIGINT,
    p_email TEXT,
    p_name TEXT,
    p_phone TEXT DEFAULT NULL,
    p_role TEXT DEFAULT 'Staff',
    p_status TEXT DEFAULT 'active',
    p_auth_user_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_email TEXT := lower(trim(p_email));
    v_caller_cid BIGINT := public.current_user_company_id();
    v_is_sa BOOLEAN := public.is_super_admin();
    v_target_cid BIGINT;
    v_user public.users%ROWTYPE;
BEGIN
    IF NOT public.is_active_erp_user() THEN
        RETURN jsonb_build_object('success', false, 'error', 'Authentication required.');
    END IF;

    v_target_cid := CASE WHEN v_is_sa THEN COALESCE(p_company_id, v_caller_cid) ELSE v_caller_cid END;

    IF NOT v_is_sa THEN
        IF NOT public.has_module_permission('users', 'create') AND NOT public.has_module_permission('users', 'edit') THEN
            RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Missing user account provisioning permission.');
        END IF;
        IF lower(trim(p_role)) = 'super admin' THEN
            RETURN jsonb_build_object('success', false, 'error', 'Unauthorized: Only Super Admin can assign the Super Admin role.');
        END IF;
        IF p_company_id IS NOT NULL AND p_company_id <> v_caller_cid THEN
            RETURN jsonb_build_object('success', false, 'error', 'Tenant isolation violation: Cannot provision user for another company.');
        END IF;
    END IF;

    IF p_employee_id IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM public.employees WHERE id = p_employee_id AND (v_is_sa OR company_id = v_target_cid)) THEN
            RETURN jsonb_build_object('success', false, 'error', 'Employee record not found within company.');
        END IF;
    END IF;

    SELECT * INTO v_user FROM public.users WHERE lower(email) = v_email LIMIT 1;

    IF v_user.id IS NOT NULL THEN
        IF NOT v_is_sa AND v_user.company_id <> v_target_cid THEN
            RETURN jsonb_build_object('success', false, 'error', 'This email is already registered under another company.');
        END IF;
        UPDATE public.users
        SET employee_id = COALESCE(p_employee_id, employee_id),
            name = COALESCE(NULLIF(trim(p_name), ''), name),
            phone = COALESCE(p_phone, phone),
            role = p_role,
            status = COALESCE(p_status, status),
            auth_user_id = COALESCE(p_auth_user_id, auth_user_id),
            updated_at = NOW()
        WHERE id = v_user.id
        RETURNING * INTO v_user;
    ELSE
        INSERT INTO public.users (company_id, employee_id, name, email, phone, role, status, auth_user_id)
        VALUES (v_target_cid, p_employee_id, trim(p_name), v_email, p_phone, p_role, COALESCE(p_status, 'active'), p_auth_user_id)
        RETURNING * INTO v_user;
    END IF;

    IF p_employee_id IS NOT NULL THEN
        UPDATE public.employees
        SET has_login_account = true,
            login_email = v_email,
            login_role = p_role,
            login_status = CASE
                WHEN lower(COALESCE(p_status, 'active')) = 'active' THEN 'Active'
                WHEN lower(COALESCE(p_status, '')) = 'locked' THEN 'Suspended'
                ELSE 'Deactivated'
            END,
            account_created_at = COALESCE(account_created_at, NOW())
        WHERE id = p_employee_id;
    END IF;

    RETURN jsonb_build_object('success', true, 'user', to_jsonb(v_user));
END;
$$;

GRANT EXECUTE ON FUNCTION public.sync_current_auth_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_company_workspace(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.provision_employee_user_account(BIGINT, BIGINT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID) TO authenticated;

-- ==============================================================================
-- 5. DROP PERMISSIVE POLICIES & ENFORCE STRICT MULTI-TENANT + RBAC RLS POLICIES
-- ==============================================================================

DO $$
DECLARE
    rec record;
    t text;
    all_tables text[] := ARRAY[
        'companies', 'departments', 'roles', 'employees', 'users', 'module_permissions', 'customers',
        'projects', 'project_schedule_tasks', 'project_milestones', 'project_tasks', 'project_budgets',
        'project_labour_budgets', 'project_material_budgets', 'project_staff_assignments',
        'project_staff_history', 'project_resource_transfers', 'project_rfis', 'project_change_orders',
        'project_daily_logs', 'daily_site_reports', 'project_delay_logs', 'project_delay_notes',
        'project_safety_incidents', 'project_quality_assurance', 'project_invoices', 'project_documents',
        'project_activities', 'inventory_categories', 'warehouses', 'suppliers', 'inventory_items',
        'inventory_item_changes', 'stock_movements', 'requisitions', 'requisition_items',
        'requisition_approval_history', 'requisition_messages', 'requisition_dispatch_requests',
        'waybills', 'purchase_orders', 'goods_received_notes', 'supplier_invoices',
        'equipment', 'vehicles', 'maintenance_records', 'fuel_consumptions',
        'rmc_mix_designs', 'rmc_batch_records', 'rmc_quality_inspections',
        'contracts', 'contract_events', 'accounts_ledger', 'attendance_records', 'leaves',
        'leave_balances', 'job_vacancies', 'recruitment_applications', 'salary_advances',
        'employee_loans', 'loan_payments', 'payroll_runs', 'payslips',
        'chat_messages', 'audit_logs', 'system_logs', 'auth_session_logs'
    ];
BEGIN
    FOREACH t IN ARRAY all_tables LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = t) THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
            FOR rec IN
                SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t
            LOOP
                EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', rec.policyname, t);
            END LOOP;
        END IF;
    END LOOP;
END $$;

-- 5A. Core Governance & Identity Policies
CREATE POLICY "companies_select" ON public.companies FOR SELECT
    USING (public.is_super_admin() OR (public.is_active_erp_user() AND id = public.current_user_company_id()));
CREATE POLICY "companies_insert" ON public.companies FOR INSERT
    WITH CHECK (public.is_super_admin());
CREATE POLICY "companies_update" ON public.companies FOR UPDATE
    USING (public.is_super_admin() OR (id = public.current_user_company_id() AND public.has_module_permission('settings', 'edit')))
    WITH CHECK (public.is_super_admin() OR (id = public.current_user_company_id() AND public.has_module_permission('settings', 'edit')));
CREATE POLICY "companies_delete" ON public.companies FOR DELETE
    USING (public.is_super_admin());

CREATE POLICY "roles_select" ON public.roles FOR SELECT
    USING (public.is_active_erp_user());
CREATE POLICY "roles_write" ON public.roles FOR ALL
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

CREATE POLICY "users_select" ON public.users FOR SELECT
    USING (
        public.is_super_admin()
        OR auth_user_id = auth.uid()
        OR (
            public.is_active_erp_user()
            AND company_id = public.current_user_company_id()
            AND (public.has_module_permission('users', 'view') OR public.has_module_permission('hr', 'view'))
        )
    );
CREATE POLICY "users_insert" ON public.users FOR INSERT
    WITH CHECK (
        public.is_super_admin()
        OR (
            public.has_module_permission('users', 'create')
            AND company_id = public.current_user_company_id()
            AND lower(COALESCE(role, '')) <> 'super admin'
        )
    );
CREATE POLICY "users_update" ON public.users FOR UPDATE
    USING (
        public.is_super_admin()
        OR (
            public.has_module_permission('users', 'edit')
            AND company_id = public.current_user_company_id()
            AND lower(COALESCE(role, '')) <> 'super admin'
            AND id <> COALESCE(public.current_user_id(), -1)
        )
    )
    WITH CHECK (
        public.is_super_admin()
        OR (
            public.has_module_permission('users', 'edit')
            AND company_id = public.current_user_company_id()
            AND lower(COALESCE(role, '')) <> 'super admin'
            AND id <> COALESCE(public.current_user_id(), -1)
        )
    );
CREATE POLICY "users_delete" ON public.users FOR DELETE
    USING (
        public.is_super_admin()
        OR (
            public.has_module_permission('users', 'delete')
            AND company_id = public.current_user_company_id()
            AND lower(COALESCE(role, '')) <> 'super admin'
            AND id <> COALESCE(public.current_user_id(), -1)
        )
    );

CREATE POLICY "module_permissions_select" ON public.module_permissions FOR SELECT
    USING (
        public.is_super_admin()
        OR (
            public.is_active_erp_user()
            AND (
                user_id = COALESCE(public.current_user_id(), -1)
                OR (company_id = public.current_user_company_id() AND public.has_module_permission('users', 'view'))
            )
        )
    );
CREATE POLICY "module_permissions_write" ON public.module_permissions FOR ALL
    USING (
        public.is_super_admin()
        OR (
            public.has_module_permission('users', 'manage')
            AND company_id = public.current_user_company_id()
            AND module_key NOT IN ('portals', 'roles')
            AND user_id <> COALESCE(public.current_user_id(), -1)
        )
    )
    WITH CHECK (
        public.is_super_admin()
        OR (
            public.has_module_permission('users', 'manage')
            AND company_id = public.current_user_company_id()
            AND module_key NOT IN ('portals', 'roles')
            AND user_id <> COALESCE(public.current_user_id(), -1)
        )
    );

-- 5B. Standard Tenant-Scoped Module Tables Generator
DO $$
DECLARE
    tbl text;
    mod_name text;
    read_extra text;
    write_extra text;
    mapping text[][] := ARRAY[
        ARRAY['departments', 'hr', 'OR public.has_module_permission(''users'',''view'') OR public.has_module_permission(''projects'',''view'') OR public.has_module_permission(''requisitions'',''view'')', ''],
        ARRAY['employees', 'hr', 'OR id = public.current_user_employee_id() OR public.has_module_permission(''users'',''view'') OR public.has_module_permission(''payroll'',''view'') OR public.has_module_permission(''projects'',''view'') OR public.has_module_permission(''requisitions'',''view'')', ''],
        ARRAY['customers', 'projects', 'OR public.has_module_permission(''accounting'',''view'') OR public.has_module_permission(''contracts'',''view'')', ''],
        ARRAY['projects', 'projects', 'OR public.has_module_permission(''requisitions'',''view'') OR public.has_module_permission(''procurement'',''view'') OR public.has_module_permission(''accounting'',''view'') OR public.has_module_permission(''fleet'',''view'') OR public.has_module_permission(''reports'',''view'')', ''],
        ARRAY['project_resource_transfers', 'projects', '', ''],
        ARRAY['project_documents', 'documents', 'OR public.has_module_permission(''projects'',''view'') OR public.has_module_permission(''contracts'',''view'') OR public.has_module_permission(''procurement'',''view'') OR public.has_module_permission(''accounting'',''view'') OR public.has_module_permission(''hr'',''view'')', 'OR public.has_module_permission(''projects'',''create'') OR public.has_module_permission(''contracts'',''create'') OR public.has_module_permission(''procurement'',''create'') OR public.has_module_permission(''accounting'',''create'') OR public.has_module_permission(''hr'',''create'')'],
        ARRAY['inventory_categories', 'inventory', 'OR public.has_module_permission(''requisitions'',''view'') OR public.has_module_permission(''procurement'',''view'')', ''],
        ARRAY['warehouses', 'inventory', 'OR public.has_module_permission(''requisitions'',''view'') OR public.has_module_permission(''procurement'',''view'')', ''],
        ARRAY['suppliers', 'procurement', 'OR public.has_module_permission(''inventory'',''view'') OR public.has_module_permission(''accounting'',''view'') OR public.has_module_permission(''fleet'',''view'')', 'OR public.has_module_permission(''inventory'',''edit'')'],
        ARRAY['inventory_items', 'inventory', 'OR public.has_module_permission(''requisitions'',''view'') OR public.has_module_permission(''procurement'',''view'') OR public.has_module_permission(''projects'',''view'')', 'OR public.has_module_permission(''procurement'',''edit'')'],
        ARRAY['inventory_item_changes', 'inventory', '', ''],
        ARRAY['stock_movements', 'inventory', 'OR public.has_module_permission(''requisitions'',''view'') OR public.has_module_permission(''procurement'',''view'')', 'OR public.has_module_permission(''procurement'',''edit'')'],
        ARRAY['requisitions', 'requisitions', 'OR public.has_module_permission(''procurement'',''view'') OR public.has_module_permission(''inventory'',''view'') OR public.has_module_permission(''projects'',''view'')', 'OR public.has_module_permission(''inventory'',''edit'') OR public.has_module_permission(''procurement'',''edit'')'],
        ARRAY['requisition_dispatch_requests', 'inventory', 'OR public.has_module_permission(''requisitions'',''view'')', 'OR public.has_module_permission(''requisitions'',''create'') OR public.has_module_permission(''requisitions'',''approve'')'],
        ARRAY['waybills', 'inventory', 'OR public.has_module_permission(''requisitions'',''view'') OR public.has_module_permission(''projects'',''view'')', 'OR public.has_module_permission(''requisitions'',''edit'')'],
        ARRAY['purchase_orders', 'procurement', 'OR public.has_module_permission(''requisitions'',''view'') OR public.has_module_permission(''inventory'',''view'') OR public.has_module_permission(''accounting'',''view'')', 'OR public.has_module_permission(''inventory'',''edit'') OR public.has_module_permission(''accounting'',''edit'') OR public.has_module_permission(''accounting'',''approve'')'],
        ARRAY['goods_received_notes', 'procurement', 'OR public.has_module_permission(''inventory'',''view'') OR public.has_module_permission(''accounting'',''view'')', 'OR public.has_module_permission(''inventory'',''create'') OR public.has_module_permission(''inventory'',''edit'')'],
        ARRAY['supplier_invoices', 'procurement', 'OR public.has_module_permission(''accounting'',''view'')', 'OR public.has_module_permission(''accounting'',''edit'') OR public.has_module_permission(''accounting'',''approve'')'],
        ARRAY['equipment', 'fleet', 'OR public.has_module_permission(''projects'',''view'') OR public.has_module_permission(''accounting'',''view'')', 'OR public.has_module_permission(''projects'',''edit'')'],
        ARRAY['vehicles', 'fleet', 'OR public.has_module_permission(''projects'',''view'') OR public.has_module_permission(''accounting'',''view'')', ''],
        ARRAY['maintenance_records', 'fleet', 'OR public.has_module_permission(''accounting'',''view'') OR public.has_module_permission(''procurement'',''view'')', 'OR public.has_module_permission(''accounting'',''edit'') OR public.has_module_permission(''accounting'',''approve'')'],
        ARRAY['fuel_consumptions', 'fleet', '', ''],
        ARRAY['rmc_mix_designs', 'rmc', '', ''],
        ARRAY['rmc_batch_records', 'rmc', '', ''],
        ARRAY['rmc_quality_inspections', 'rmc', '', ''],
        ARRAY['contracts', 'contracts', 'OR public.has_module_permission(''projects'',''view'') OR public.has_module_permission(''accounting'',''view'')', ''],
        ARRAY['contract_events', 'contracts', 'OR public.has_module_permission(''projects'',''view'')', ''],
        ARRAY['accounts_ledger', 'accounting', 'OR public.has_module_permission(''reports'',''view'')', 'OR public.has_module_permission(''payroll'',''approve'') OR public.has_module_permission(''accounting'',''approve'')'],
        ARRAY['job_vacancies', 'hr', '', ''],
        ARRAY['recruitment_applications', 'hr', '', ''],
        ARRAY['payroll_runs', 'payroll', 'OR public.has_module_permission(''accounting'',''view'')', ''],
        ARRAY['payslips', 'payroll', 'OR employee_id = public.current_user_employee_id()', ''],
        ARRAY['attendance_records', 'hr', 'OR employee_id = public.current_user_employee_id()', 'OR employee_id = public.current_user_employee_id()'],
        ARRAY['leaves', 'hr', 'OR employee_id = public.current_user_employee_id()', 'OR employee_id = public.current_user_employee_id()'],
        ARRAY['leave_balances', 'hr', 'OR employee_id = public.current_user_employee_id()', ''],
        ARRAY['salary_advances', 'hr', 'OR public.has_module_permission(''payroll'',''view'') OR employee_id = public.current_user_employee_id()', 'OR employee_id = public.current_user_employee_id()'],
        ARRAY['employee_loans', 'hr', 'OR public.has_module_permission(''payroll'',''view'') OR public.has_module_permission(''accounting'',''view'') OR employee_id = public.current_user_employee_id()', 'OR public.has_module_permission(''payroll'',''edit'') OR public.has_module_permission(''hr'',''approve'') OR public.has_module_permission(''accounting'',''approve'') OR public.has_module_permission(''workflow'',''approve'')'],
        ARRAY['loan_payments', 'hr', 'OR public.has_module_permission(''payroll'',''view'') OR employee_id = public.current_user_employee_id()', 'OR public.has_module_permission(''payroll'',''edit'')'],
        ARRAY['chat_messages', 'chat', 'OR public.has_module_permission(''requisitions'',''view'')', 'OR public.has_module_permission(''requisitions'',''create'')']
    ];
    i int;
BEGIN
    FOR i IN 1 .. array_length(mapping, 1) LOOP
        tbl := mapping[i][1];
        mod_name := mapping[i][2];
        read_extra := mapping[i][3];
        write_extra := mapping[i][4];

        EXECUTE format(
            'CREATE POLICY "%s_tenant_select" ON public.%I FOR SELECT USING (public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (public.has_module_permission(%L, ''view'') %s)));',
            tbl, tbl, mod_name, read_extra
        );
        EXECUTE format(
            'CREATE POLICY "%s_tenant_insert" ON public.%I FOR INSERT WITH CHECK (public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (public.has_module_permission(%L, ''create'') %s)));',
            tbl, tbl, mod_name, write_extra
        );
        EXECUTE format(
            'CREATE POLICY "%s_tenant_update" ON public.%I FOR UPDATE USING (public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (public.has_module_permission(%L, ''edit'') %s))) WITH CHECK (public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (public.has_module_permission(%L, ''edit'') %s)));',
            tbl, tbl, mod_name, write_extra, mod_name, write_extra
        );
        EXECUTE format(
            'CREATE POLICY "%s_tenant_delete" ON public.%I FOR DELETE USING (public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id() AND public.has_module_permission(%L, ''delete'')));',
            tbl, tbl, mod_name
        );
    END LOOP;
END $$;

-- 5B-2. Loan Approval Workflow & Payment Vouchers Strict RLS Policies
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'loan_approval_stages') THEN
        ALTER TABLE public.loan_approval_stages ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "loan_approval_stages_select" ON public.loan_approval_stages;
        DROP POLICY IF EXISTS "loan_approval_stages_insert" ON public.loan_approval_stages;
        DROP POLICY IF EXISTS "loan_approval_stages_update" ON public.loan_approval_stages;
        DROP POLICY IF EXISTS "loan_approval_stages_delete" ON public.loan_approval_stages;

        CREATE POLICY "loan_approval_stages_select" ON public.loan_approval_stages FOR SELECT USING (
            public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id())
        );
        CREATE POLICY "loan_approval_stages_insert" ON public.loan_approval_stages FOR INSERT WITH CHECK (
            public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (public.has_module_permission('settings', 'edit') OR public.has_module_permission('settings', 'manage') OR public.has_module_permission('hr', 'manage') OR public.has_module_permission('workflow', 'manage')))
        );
        CREATE POLICY "loan_approval_stages_update" ON public.loan_approval_stages FOR UPDATE USING (
            public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (public.has_module_permission('settings', 'edit') OR public.has_module_permission('settings', 'manage') OR public.has_module_permission('hr', 'manage') OR public.has_module_permission('workflow', 'manage')))
        );
        CREATE POLICY "loan_approval_stages_delete" ON public.loan_approval_stages FOR DELETE USING (
            public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (public.has_module_permission('settings', 'manage') OR public.has_module_permission('hr', 'manage') OR public.has_module_permission('workflow', 'manage')))
        );
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'staff_loan_applications') THEN
        ALTER TABLE public.staff_loan_applications ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "staff_loan_applications_select" ON public.staff_loan_applications;
        DROP POLICY IF EXISTS "staff_loan_applications_insert" ON public.staff_loan_applications;
        DROP POLICY IF EXISTS "staff_loan_applications_update" ON public.staff_loan_applications;
        DROP POLICY IF EXISTS "staff_loan_applications_delete" ON public.staff_loan_applications;

        CREATE POLICY "staff_loan_applications_select" ON public.staff_loan_applications FOR SELECT USING (
            public.is_super_admin() OR (
                public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (
                    employee_id = public.current_user_employee_id()
                    OR applicant_user_id = public.current_user_id()
                    OR current_approver_user_id = public.current_user_id()
                    OR (current_approver_role IS NOT NULL AND lower(current_approver_role) = lower(COALESCE(public.current_user_role(), '')))
                    OR public.has_module_permission('hr', 'view')
                    OR public.has_module_permission('payroll', 'view')
                    OR public.has_module_permission('accounting', 'view')
                    OR public.has_module_permission('workflow', 'view')
                )
            )
        );
        CREATE POLICY "staff_loan_applications_insert" ON public.staff_loan_applications FOR INSERT WITH CHECK (
            public.is_super_admin() OR (
                public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (
                    employee_id = public.current_user_employee_id()
                    OR public.has_module_permission('hr', 'create')
                )
            )
        );
        CREATE POLICY "staff_loan_applications_update" ON public.staff_loan_applications FOR UPDATE USING (
            public.is_super_admin() OR (
                public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (
                    (employee_id = public.current_user_employee_id() AND status IN ('Submitted', 'Info Requested'))
                    OR current_approver_user_id = public.current_user_id()
                    OR (current_approver_user_id IS NULL AND current_approver_role IS NOT NULL AND lower(current_approver_role) = lower(COALESCE(public.current_user_role(), '')))
                    OR public.has_module_permission('hr', 'approve')
                    OR public.has_module_permission('accounting', 'approve')
                    OR public.has_module_permission('workflow', 'approve')
                )
            )
        );
        CREATE POLICY "staff_loan_applications_delete" ON public.staff_loan_applications FOR DELETE USING (
            public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id() AND public.has_module_permission('hr', 'delete'))
        );
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'payment_vouchers') THEN
        ALTER TABLE public.payment_vouchers ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "payment_vouchers_select" ON public.payment_vouchers;
        DROP POLICY IF EXISTS "payment_vouchers_insert" ON public.payment_vouchers;
        DROP POLICY IF EXISTS "payment_vouchers_update" ON public.payment_vouchers;
        DROP POLICY IF EXISTS "payment_vouchers_delete" ON public.payment_vouchers;

        CREATE POLICY "payment_vouchers_select" ON public.payment_vouchers FOR SELECT USING (
            public.is_super_admin() OR (
                public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (
                    public.has_module_permission('accounting', 'view')
                    OR public.has_module_permission('procurement', 'view')
                    OR public.has_module_permission('fleet', 'view')
                    OR public.has_module_permission('workflow', 'view')
                )
            )
        );
        CREATE POLICY "payment_vouchers_insert" ON public.payment_vouchers FOR INSERT WITH CHECK (
            public.is_super_admin() OR (
                public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (
                    public.has_module_permission('accounting', 'create')
                    OR public.has_module_permission('procurement', 'create')
                )
            )
        );
        CREATE POLICY "payment_vouchers_update" ON public.payment_vouchers FOR UPDATE USING (
            public.is_super_admin() OR (
                public.is_active_erp_user() AND company_id = public.current_user_company_id() AND (
                    public.has_module_permission('accounting', 'edit')
                    OR public.has_module_permission('accounting', 'approve')
                    OR public.has_module_permission('procurement', 'approve')
                    OR public.has_module_permission('workflow', 'approve')
                )
            )
        );
        CREATE POLICY "payment_vouchers_delete" ON public.payment_vouchers FOR DELETE USING (
            public.is_super_admin() OR (public.is_active_erp_user() AND company_id = public.current_user_company_id() AND public.has_module_permission('accounting', 'delete'))
        );
    END IF;
END $$;

-- 5C. Project Child Tables (Enforce Isolation via Parent Project)
DO $$
DECLARE
    tbl text;
    child_tables text[] := ARRAY[
        'project_schedule_tasks', 'project_milestones', 'project_tasks', 'project_budgets',
        'project_labour_budgets', 'project_material_budgets', 'project_staff_assignments',
        'project_staff_history', 'project_rfis', 'project_change_orders',
        'project_daily_logs', 'daily_site_reports', 'project_delay_logs', 'project_delay_notes',
        'project_safety_incidents', 'project_quality_assurance', 'project_invoices', 'project_activities'
    ];
BEGIN
    FOREACH tbl IN ARRAY child_tables LOOP
        EXECUTE format(
            'CREATE POLICY "%s_select" ON public.%I FOR SELECT USING (public.is_super_admin() OR (public.is_active_erp_user() AND (public.has_module_permission(''projects'', ''view'') OR public.has_module_permission(''requisitions'', ''view'')) AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.company_id = public.current_user_company_id())));',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY "%s_insert" ON public.%I FOR INSERT WITH CHECK (public.is_super_admin() OR (public.is_active_erp_user() AND public.has_module_permission(''projects'', ''create'') AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.company_id = public.current_user_company_id())));',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY "%s_update" ON public.%I FOR UPDATE USING (public.is_super_admin() OR (public.is_active_erp_user() AND public.has_module_permission(''projects'', ''edit'') AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.company_id = public.current_user_company_id()))) WITH CHECK (public.is_super_admin() OR (public.is_active_erp_user() AND public.has_module_permission(''projects'', ''edit'') AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.company_id = public.current_user_company_id())));',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY "%s_delete" ON public.%I FOR DELETE USING (public.is_super_admin() OR (public.is_active_erp_user() AND public.has_module_permission(''projects'', ''delete'') AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.company_id = public.current_user_company_id())));',
            tbl, tbl
        );
    END LOOP;
END $$;

-- 5D. Requisition Child Tables (Enforce Isolation via Parent Requisition)
DO $$
DECLARE
    tbl text;
    req_tables text[] := ARRAY['requisition_items', 'requisition_approval_history', 'requisition_messages'];
BEGIN
    FOREACH tbl IN ARRAY req_tables LOOP
        EXECUTE format(
            'CREATE POLICY "%s_select" ON public.%I FOR SELECT USING (public.is_super_admin() OR (public.is_active_erp_user() AND (public.has_module_permission(''requisitions'', ''view'') OR public.has_module_permission(''procurement'', ''view'') OR public.has_module_permission(''inventory'', ''view'')) AND EXISTS (SELECT 1 FROM public.requisitions r WHERE r.id = requisition_id AND r.company_id = public.current_user_company_id())));',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY "%s_insert" ON public.%I FOR INSERT WITH CHECK (public.is_super_admin() OR (public.is_active_erp_user() AND (public.has_module_permission(''requisitions'', ''create'') OR public.has_module_permission(''requisitions'', ''edit'') OR public.has_module_permission(''requisitions'', ''approve'')) AND EXISTS (SELECT 1 FROM public.requisitions r WHERE r.id = requisition_id AND r.company_id = public.current_user_company_id())));',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY "%s_update" ON public.%I FOR UPDATE USING (public.is_super_admin() OR (public.is_active_erp_user() AND (public.has_module_permission(''requisitions'', ''edit'') OR public.has_module_permission(''requisitions'', ''approve'')) AND EXISTS (SELECT 1 FROM public.requisitions r WHERE r.id = requisition_id AND r.company_id = public.current_user_company_id())));',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY "%s_delete" ON public.%I FOR DELETE USING (public.is_super_admin() OR (public.is_active_erp_user() AND public.has_module_permission(''requisitions'', ''delete'') AND EXISTS (SELECT 1 FROM public.requisitions r WHERE r.id = requisition_id AND r.company_id = public.current_user_company_id())));',
            tbl, tbl
        );
    END LOOP;
END $$;

-- 5E. Separated Audit Logs, System Integrity Logs & Login Activity Logs
-- Business Audit Logs: company-scoped for authorized users (audit_logs or settings view) and Super Admin
CREATE POLICY "audit_logs_select" ON public.audit_logs FOR SELECT USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('audit_logs', 'view')
            OR public.has_module_permission('settings', 'view')
        )
    )
);
CREATE POLICY "audit_logs_insert" ON public.audit_logs FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (public.is_active_erp_user() AND company_id = public.current_user_company_id())
);
CREATE POLICY "audit_logs_admin_delete" ON public.audit_logs FOR DELETE USING (public.is_super_admin());

-- System Integrity Logs: platform-level operational/diagnostic events restricted to Super Admin
CREATE POLICY "system_logs_select" ON public.system_logs FOR SELECT USING (public.is_super_admin());
CREATE POLICY "system_logs_insert" ON public.system_logs FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (public.is_active_erp_user() AND company_id = public.current_user_company_id())
);
CREATE POLICY "system_logs_admin_delete" ON public.system_logs FOR DELETE USING (public.is_super_admin());

-- Login Activity Logs: Super Admin views all staff login activity (never storing passwords/credentials);
-- standard users may only view their own session records.
CREATE POLICY "auth_session_logs_select" ON public.auth_session_logs FOR SELECT USING (
    public.is_super_admin()
    OR (public.is_active_erp_user() AND user_id = public.current_user_id())
);
CREATE POLICY "auth_session_logs_insert" ON public.auth_session_logs FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
);
CREATE POLICY "auth_session_logs_admin_delete" ON public.auth_session_logs FOR DELETE USING (public.is_super_admin());

-- ==============================================================================
-- 6. SAFE, NON-DESTRUCTIVE SUPER ADMIN DATABASE CLEANUP
-- Consolidates legacy Super Admin role aliases and drops genuinely obsolete empty
-- legacy tables without ever deleting active roles, permissions, user accounts, or data.
-- ==============================================================================
DO $$
DECLARE
    legacy_tbl TEXT;
    legacy_tables TEXT[] := ARRAY[
        'super_admins',
        'super_admin_users',
        'super_admin_settings',
        'employee_module_access'
    ];
    row_cnt BIGINT;
    canonical_sa_exists BOOLEAN;
BEGIN
    -- 1. Normalize legacy Super Admin role aliases on existing user records to canonical 'Super Admin'
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users') THEN
        UPDATE public.users
        SET role = 'Super Admin', updated_at = NOW()
        WHERE lower(trim(COALESCE(role, ''))) IN ('super administrator', 'super_admin', 'superadmin')
          AND role <> 'Super Admin';
    END IF;

    -- 2. Remove duplicate obsolete Super Admin alias rows in public.roles ONLY if canonical 'Super Admin' exists
    --    and zero users reference the duplicate alias name.
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'roles') THEN
        SELECT EXISTS (SELECT 1 FROM public.roles WHERE name = 'Super Admin') INTO canonical_sa_exists;
        IF canonical_sa_exists THEN
            DELETE FROM public.roles r
            WHERE lower(trim(r.name)) IN ('super administrator', 'super_admin', 'superadmin')
              AND r.name <> 'Super Admin'
              AND NOT EXISTS (
                  SELECT 1 FROM public.users u WHERE u.role = r.name
              );
        END IF;
    END IF;

    -- 3. Drop obsolete legacy Super Admin / duplicate permission tables ONLY if they exist AND contain 0 rows
    FOREACH legacy_tbl IN ARRAY legacy_tables LOOP
        IF EXISTS (
            SELECT 1
            FROM information_schema.tables
            WHERE table_schema = 'public'
              AND table_name = legacy_tbl
              AND table_type = 'BASE TABLE'
        ) THEN
            EXECUTE format('SELECT count(*) FROM public.%I', legacy_tbl) INTO row_cnt;
            IF row_cnt = 0 THEN
                EXECUTE format('DROP TABLE public.%I;', legacy_tbl);
                RAISE NOTICE 'Dropped obsolete empty legacy table: public.%', legacy_tbl;
            ELSE
                RAISE NOTICE 'Preserved non-empty table public.% (% rows)', legacy_tbl, row_cnt;
            END IF;
        END IF;
    END LOOP;
END $$;
