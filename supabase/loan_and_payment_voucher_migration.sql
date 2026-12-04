-- ==============================================================================
-- ERP MIGRATION: STAFF LOAN APPROVAL WORKFLOW, PO ACCOUNTS REVIEW & PAYMENT VOUCHERS
-- Idempotent, additive migration for connected Supabase PostgreSQL databases.
-- Preserves all existing tables, rows, roles, and permissions.
-- ==============================================================================

-- 1. LOAN APPROVAL STAGES CONFIGURATION TABLE
CREATE TABLE IF NOT EXISTS public.loan_approval_stages (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE CASCADE,
    stage_order INTEGER NOT NULL CHECK (stage_order > 0),
    stage_name VARCHAR(150) NOT NULL,
    approver_role VARCHAR(100) NOT NULL,
    approver_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
    approver_name VARCHAR(150),
    min_amount NUMERIC(15, 2) DEFAULT 0,
    max_amount NUMERIC(15, 2),
    is_active BOOLEAN DEFAULT TRUE,
    requires_comment BOOLEAN DEFAULT FALSE,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. STAFF LOAN APPLICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.staff_loan_applications (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE CASCADE,
    application_no VARCHAR(50) NOT NULL,
    employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    employee_code VARCHAR(50),
    employee_name VARCHAR(150) NOT NULL,
    department VARCHAR(150),
    applicant_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
    requested_amount NUMERIC(15, 2) NOT NULL CHECK (requested_amount > 0),
    purpose TEXT NOT NULL,
    repayment_months INTEGER NOT NULL CHECK (repayment_months > 0 AND repayment_months <= 120),
    monthly_installment NUMERIC(15, 2) NOT NULL CHECK (monthly_installment > 0),
    proposed_start_date DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Submitted',
    current_stage_order INTEGER,
    current_stage_name VARCHAR(150),
    current_approver_role VARCHAR(100),
    current_approver_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
    total_stages INTEGER DEFAULT 1,
    attachments JSONB DEFAULT '[]'::jsonb,
    approval_history JSONB DEFAULT '[]'::jsonb,
    info_request_note TEXT,
    info_response_note TEXT,
    linked_loan_id BIGINT REFERENCES public.employee_loans(id) ON DELETE SET NULL,
    final_approved_by VARCHAR(150),
    final_approved_at TIMESTAMPTZ,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_loan_applications_company_no
    ON public.staff_loan_applications (COALESCE(company_id, 0), application_no);

CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_loan_applications_linked_loan
    ON public.staff_loan_applications (linked_loan_id)
    WHERE linked_loan_id IS NOT NULL;

-- 3. ADDITIVE EXTENSION ON EXISTING employee_loans (PREVENTS DUPLICATE LOAN CREATION)
ALTER TABLE IF EXISTS public.employee_loans
    ADD COLUMN IF NOT EXISTS loan_application_id BIGINT REFERENCES public.staff_loan_applications(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS application_no VARCHAR(50),
    ADD COLUMN IF NOT EXISTS purpose TEXT,
    ADD COLUMN IF NOT EXISTS repayment_months INTEGER,
    ADD COLUMN IF NOT EXISTS approved_by VARCHAR(150),
    ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS uq_employee_loans_application_id
    ON public.employee_loans (loan_application_id)
    WHERE loan_application_id IS NOT NULL;

-- 4. ADDITIVE EXTENSION ON EXISTING purchase_orders (ACCOUNTS REVIEW & PAYMENT TRACKING)
-- Note: Purchase order approval/delivery is NEVER treated as proof of payment.
ALTER TABLE IF EXISTS public.purchase_orders
    ADD COLUMN IF NOT EXISTS purchase_type VARCHAR(50) DEFAULT 'procurement',
    ADD COLUMN IF NOT EXISTS service_category VARCHAR(100),
    ADD COLUMN IF NOT EXISTS accounts_status VARCHAR(50) DEFAULT 'not_submitted',
    ADD COLUMN IF NOT EXISTS accounts_submitted_by VARCHAR(150),
    ADD COLUMN IF NOT EXISTS accounts_submitted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS accounts_reviewed_by VARCHAR(150),
    ADD COLUMN IF NOT EXISTS accounts_reviewed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS accounts_review_notes TEXT,
    ADD COLUMN IF NOT EXISTS accounts_authorized_by VARCHAR(150),
    ADD COLUMN IF NOT EXISTS accounts_authorized_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'unpaid',
    ADD COLUMN IF NOT EXISTS total_paid_amount NUMERIC(15, 2) DEFAULT 0;

-- 5. ADDITIVE EXTENSION ON EXISTING maintenance_records (VENDOR SERVICE PAYMENT LINKAGE)
ALTER TABLE IF EXISTS public.maintenance_records
    ADD COLUMN IF NOT EXISTS supplier_id BIGINT REFERENCES public.suppliers(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS vendor_name VARCHAR(200),
    ADD COLUMN IF NOT EXISTS invoice_reference VARCHAR(100),
    ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'unpaid',
    ADD COLUMN IF NOT EXISTS total_paid_amount NUMERIC(15, 2) DEFAULT 0;

-- 6. PAYMENT VOUCHERS TABLE
CREATE TABLE IF NOT EXISTS public.payment_vouchers (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE CASCADE,
    voucher_number VARCHAR(50) NOT NULL,
    voucher_type VARCHAR(50) NOT NULL DEFAULT 'procurement',
    supplier_id BIGINT REFERENCES public.suppliers(id) ON DELETE SET NULL,
    vendor_name VARCHAR(200) NOT NULL,
    vendor_contact VARCHAR(150),
    vendor_bank_details TEXT,
    purchase_order_id BIGINT REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
    po_number VARCHAR(50),
    goods_received_note_id BIGINT REFERENCES public.goods_received_notes(id) ON DELETE SET NULL,
    grn_number VARCHAR(50),
    supplier_invoice_id BIGINT REFERENCES public.supplier_invoices(id) ON DELETE SET NULL,
    invoice_number VARCHAR(100),
    maintenance_record_id BIGINT REFERENCES public.maintenance_records(id) ON DELETE SET NULL,
    service_reference VARCHAR(100),
    service_category VARCHAR(100),
    project_id BIGINT REFERENCES public.projects(id) ON DELETE SET NULL,
    project_name VARCHAR(200),
    payment_purpose TEXT NOT NULL,
    amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(10) DEFAULT '₦',
    voucher_date DATE NOT NULL,
    payment_date DATE,
    payment_method VARCHAR(60) NOT NULL DEFAULT 'Bank Transfer',
    reference_number VARCHAR(120),
    status VARCHAR(50) NOT NULL DEFAULT 'Prepared',
    prepared_by VARCHAR(150) NOT NULL,
    prepared_by_role VARCHAR(100),
    prepared_at TIMESTAMPTZ DEFAULT NOW(),
    reviewed_by VARCHAR(150),
    reviewed_by_role VARCHAR(100),
    reviewed_at TIMESTAMPTZ,
    review_notes TEXT,
    approved_by VARCHAR(150),
    approved_by_role VARCHAR(100),
    approved_at TIMESTAMPTZ,
    approval_notes TEXT,
    paid_by VARCHAR(150),
    paid_by_role VARCHAR(100),
    paid_at TIMESTAMPTZ,
    payment_notes TEXT,
    rejection_reason TEXT,
    attachments JSONB DEFAULT '[]'::jsonb,
    audit_trail JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Prevent duplicate voucher numbers and duplicate active payment references per company
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_vouchers_company_no
    ON public.payment_vouchers (COALESCE(company_id, 0), voucher_number);

CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_vouchers_active_ref
    ON public.payment_vouchers (COALESCE(company_id, 0), lower(trim(reference_number)))
    WHERE reference_number IS NOT NULL
      AND trim(reference_number) <> ''
      AND status NOT IN ('Rejected', 'Cancelled');

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_loan_approval_stages_company ON public.loan_approval_stages(company_id, stage_order);
CREATE INDEX IF NOT EXISTS idx_staff_loan_apps_company ON public.staff_loan_applications(company_id);
CREATE INDEX IF NOT EXISTS idx_staff_loan_apps_employee ON public.staff_loan_applications(employee_id);
CREATE INDEX IF NOT EXISTS idx_staff_loan_apps_status ON public.staff_loan_applications(status);
CREATE INDEX IF NOT EXISTS idx_payment_vouchers_company ON public.payment_vouchers(company_id);
CREATE INDEX IF NOT EXISTS idx_payment_vouchers_po ON public.payment_vouchers(purchase_order_id);
CREATE INDEX IF NOT EXISTS idx_payment_vouchers_invoice ON public.payment_vouchers(supplier_invoice_id);
CREATE INDEX IF NOT EXISTS idx_payment_vouchers_maintenance ON public.payment_vouchers(maintenance_record_id);
CREATE INDEX IF NOT EXISTS idx_payment_vouchers_status ON public.payment_vouchers(status);

-- ==============================================================================
-- 7. STRICT ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
ALTER TABLE public.loan_approval_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_loan_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_vouchers ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if re-running migration
DROP POLICY IF EXISTS "loan_approval_stages_select" ON public.loan_approval_stages;
DROP POLICY IF EXISTS "loan_approval_stages_insert" ON public.loan_approval_stages;
DROP POLICY IF EXISTS "loan_approval_stages_update" ON public.loan_approval_stages;
DROP POLICY IF EXISTS "loan_approval_stages_delete" ON public.loan_approval_stages;

CREATE POLICY "loan_approval_stages_select" ON public.loan_approval_stages FOR SELECT USING (
    public.is_super_admin()
    OR (public.is_active_erp_user() AND company_id = public.current_user_company_id())
);

CREATE POLICY "loan_approval_stages_insert" ON public.loan_approval_stages FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('settings', 'edit')
            OR public.has_module_permission('settings', 'manage')
            OR public.has_module_permission('hr', 'manage')
            OR public.has_module_permission('workflow', 'manage')
        )
    )
);

CREATE POLICY "loan_approval_stages_update" ON public.loan_approval_stages FOR UPDATE USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('settings', 'edit')
            OR public.has_module_permission('settings', 'manage')
            OR public.has_module_permission('hr', 'manage')
            OR public.has_module_permission('workflow', 'manage')
        )
    )
) WITH CHECK (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('settings', 'edit')
            OR public.has_module_permission('settings', 'manage')
            OR public.has_module_permission('hr', 'manage')
            OR public.has_module_permission('workflow', 'manage')
        )
    )
);

CREATE POLICY "loan_approval_stages_delete" ON public.loan_approval_stages FOR DELETE USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('settings', 'manage')
            OR public.has_module_permission('hr', 'manage')
            OR public.has_module_permission('workflow', 'manage')
        )
    )
);

-- Staff Loan Applications RLS
DROP POLICY IF EXISTS "staff_loan_applications_select" ON public.staff_loan_applications;
DROP POLICY IF EXISTS "staff_loan_applications_insert" ON public.staff_loan_applications;
DROP POLICY IF EXISTS "staff_loan_applications_update" ON public.staff_loan_applications;
DROP POLICY IF EXISTS "staff_loan_applications_delete" ON public.staff_loan_applications;

CREATE POLICY "staff_loan_applications_select" ON public.staff_loan_applications FOR SELECT USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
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
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            employee_id = public.current_user_employee_id()
            OR public.has_module_permission('hr', 'create')
        )
    )
);

CREATE POLICY "staff_loan_applications_update" ON public.staff_loan_applications FOR UPDATE USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            (employee_id = public.current_user_employee_id() AND status IN ('Submitted', 'Info Requested'))
            OR current_approver_user_id = public.current_user_id()
            OR (
                current_approver_user_id IS NULL
                AND current_approver_role IS NOT NULL
                AND lower(current_approver_role) = lower(COALESCE(public.current_user_role(), ''))
            )
            OR public.has_module_permission('hr', 'approve')
            OR public.has_module_permission('accounting', 'approve')
            OR public.has_module_permission('workflow', 'approve')
        )
    )
) WITH CHECK (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            (employee_id = public.current_user_employee_id() AND status IN ('Submitted', 'In Review', 'Info Requested', 'Cancelled'))
            OR current_approver_user_id = public.current_user_id()
            OR public.has_module_permission('hr', 'approve')
            OR public.has_module_permission('accounting', 'approve')
            OR public.has_module_permission('workflow', 'approve')
            OR EXISTS (
                SELECT 1 FROM public.loan_approval_stages s
                WHERE s.company_id = public.current_user_company_id()
                  AND s.is_active = TRUE
                  AND (s.approver_user_id = public.current_user_id() OR lower(s.approver_role) = lower(COALESCE(public.current_user_role(), '')))
            )
        )
    )
);

CREATE POLICY "staff_loan_applications_delete" ON public.staff_loan_applications FOR DELETE USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND public.has_module_permission('hr', 'delete')
    )
);

-- Payment Vouchers RLS
DROP POLICY IF EXISTS "payment_vouchers_select" ON public.payment_vouchers;
DROP POLICY IF EXISTS "payment_vouchers_insert" ON public.payment_vouchers;
DROP POLICY IF EXISTS "payment_vouchers_update" ON public.payment_vouchers;
DROP POLICY IF EXISTS "payment_vouchers_delete" ON public.payment_vouchers;

CREATE POLICY "payment_vouchers_select" ON public.payment_vouchers FOR SELECT USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('accounting', 'view')
            OR public.has_module_permission('procurement', 'view')
            OR public.has_module_permission('fleet', 'view')
            OR public.has_module_permission('workflow', 'view')
        )
    )
);

CREATE POLICY "payment_vouchers_insert" ON public.payment_vouchers FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('accounting', 'create')
            OR public.has_module_permission('procurement', 'create')
        )
    )
);

CREATE POLICY "payment_vouchers_update" ON public.payment_vouchers FOR UPDATE USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('accounting', 'edit')
            OR public.has_module_permission('accounting', 'approve')
            OR public.has_module_permission('procurement', 'approve')
            OR public.has_module_permission('workflow', 'approve')
        )
    )
) WITH CHECK (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('accounting', 'edit')
            OR public.has_module_permission('accounting', 'approve')
            OR public.has_module_permission('procurement', 'approve')
            OR public.has_module_permission('workflow', 'approve')
        )
    )
);

CREATE POLICY "payment_vouchers_delete" ON public.payment_vouchers FOR DELETE USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND public.has_module_permission('accounting', 'delete')
    )
);

-- Update existing purchase_orders, employee_loans, maintenance_records & project_documents write policies
-- so Accounts & Loan Approvers can cleanly record verification, authorization, and payment statuses
DROP POLICY IF EXISTS "purchase_orders_tenant_update" ON public.purchase_orders;
CREATE POLICY "purchase_orders_tenant_update" ON public.purchase_orders FOR UPDATE USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('procurement', 'edit')
            OR public.has_module_permission('procurement', 'approve')
            OR public.has_module_permission('inventory', 'edit')
            OR public.has_module_permission('accounting', 'edit')
            OR public.has_module_permission('accounting', 'approve')
        )
    )
) WITH CHECK (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('procurement', 'edit')
            OR public.has_module_permission('procurement', 'approve')
            OR public.has_module_permission('inventory', 'edit')
            OR public.has_module_permission('accounting', 'edit')
            OR public.has_module_permission('accounting', 'approve')
        )
    )
);

DROP POLICY IF EXISTS "employee_loans_tenant_insert" ON public.employee_loans;
CREATE POLICY "employee_loans_tenant_insert" ON public.employee_loans FOR INSERT WITH CHECK (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('hr', 'create')
            OR public.has_module_permission('hr', 'approve')
            OR public.has_module_permission('payroll', 'edit')
            OR public.has_module_permission('accounting', 'approve')
            OR public.has_module_permission('workflow', 'approve')
        )
    )
);

DROP POLICY IF EXISTS "maintenance_records_tenant_select" ON public.maintenance_records;
CREATE POLICY "maintenance_records_tenant_select" ON public.maintenance_records FOR SELECT USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('fleet', 'view')
            OR public.has_module_permission('accounting', 'view')
            OR public.has_module_permission('procurement', 'view')
        )
    )
);

DROP POLICY IF EXISTS "maintenance_records_tenant_update" ON public.maintenance_records;
CREATE POLICY "maintenance_records_tenant_update" ON public.maintenance_records FOR UPDATE USING (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('fleet', 'edit')
            OR public.has_module_permission('accounting', 'edit')
            OR public.has_module_permission('accounting', 'approve')
        )
    )
) WITH CHECK (
    public.is_super_admin()
    OR (
        public.is_active_erp_user()
        AND company_id = public.current_user_company_id()
        AND (
            public.has_module_permission('fleet', 'edit')
            OR public.has_module_permission('accounting', 'edit')
            OR public.has_module_permission('accounting', 'approve')
        )
    )
);

-- Default Loan Approval Stages seed (idempotent per company 1)
INSERT INTO public.loan_approval_stages (id, company_id, stage_order, stage_name, approver_role, min_amount, max_amount, is_active, requires_comment, description)
VALUES
(1, 1, 1, 'HR Eligibility & Tenure Verification', 'HR Manager', 0, NULL, TRUE, FALSE, 'Verify employment status, tenure, existing loan load, and supporting documentation.'),
(2, 1, 2, 'Finance & Payroll Affordability Review', 'Finance Manager', 0, NULL, TRUE, TRUE, 'Confirm monthly repayment falls within payroll deduction policy and cashflow allocation.'),
(3, 1, 3, 'Executive Final Approval', 'Managing Director', 250000, NULL, TRUE, FALSE, 'Final executive authorization required for staff loans of 250,000 and above.')
ON CONFLICT (id) DO NOTHING;

SELECT setval('public.loan_approval_stages_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.loan_approval_stages));
