-- ==============================================================================
-- CONSTRUCTION ERP SYSTEM - COMPLETE SUPABASE POSTGRESQL SCHEMA
-- Ready for execution in the Supabase Dashboard SQL Editor
-- Covers All Modules: Multi-Company, Projects, BOQ <-> Schedule/Task Links,
-- Email RFIs, Resource Transfers (Staff/Consultants/Properties), Inventory,
-- Requisitions, Procurement, Fleet & Plant, RMC, Contracts, HR, Payroll, Accounting
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 2. CORE MASTER DATA & GOVERNANCE TABLES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.companies (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    currency VARCHAR(10) DEFAULT '₦',
    theme_color VARCHAR(20) DEFAULT '#0284c7',
    logo_path TEXT,
    address TEXT NOT NULL,
    tax_number VARCHAR(100),
    phone VARCHAR(50),
    email VARCHAR(100),
    website TEXT,
    is_active BOOLEAN DEFAULT true,
    trial_status VARCHAR(50) DEFAULT 'active',
    trial_start_date DATE,
    trial_end_date DATE,
    subscription_plan VARCHAR(100),
    contact_person VARCHAR(150),
    country VARCHAR(100) DEFAULT 'Nigeria',
    industry VARCHAR(150) DEFAULT 'Construction & Civil Engineering',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.departments (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    head_employee_id BIGINT,
    head_name VARCHAR(150),
    head_title VARCHAR(150),
    roles TEXT[] DEFAULT '{}',
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roles (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    department VARCHAR(150),
    privilege_level VARCHAR(50) DEFAULT 'Standard',
    module_keys TEXT[] DEFAULT '{}',
    permissions JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.employees (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE SET NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    name VARCHAR(200) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    department VARCHAR(150) NOT NULL,
    position VARCHAR(150) NOT NULL,
    designation VARCHAR(150),
    role VARCHAR(100) NOT NULL,
    salary NUMERIC(15, 2) DEFAULT 0,
    hire_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'Active',
    profile_picture TEXT,
    nin VARCHAR(50),
    tin VARCHAR(50),
    bank_name VARCHAR(150),
    account_name VARCHAR(150),
    account_number VARCHAR(50),
    pfa VARCHAR(150),
    emergency_contact_name VARCHAR(150),
    emergency_contact_phone VARCHAR(50),
    qualifications TEXT[] DEFAULT '{}',
    certifications TEXT[] DEFAULT '{}',
    custom_field_values JSONB DEFAULT '{}'::jsonb,
    has_login_account BOOLEAN DEFAULT false,
    login_status VARCHAR(50) DEFAULT 'Pending Activation',
    login_username VARCHAR(150),
    login_email VARCHAR(150),
    login_role VARCHAR(100),
    last_login_at TIMESTAMPTZ,
    account_created_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.users (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE SET NULL,
    employee_id BIGINT REFERENCES public.employees(id) ON DELETE SET NULL,
    auth_user_id UUID UNIQUE,
    name VARCHAR(200) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(50),
    role VARCHAR(100) NOT NULL,
    status VARCHAR(50) DEFAULT 'active',
    avatar TEXT,
    last_login TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.module_permissions (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE CASCADE,
    user_id BIGINT REFERENCES public.users(id) ON DELETE CASCADE,
    module_key VARCHAR(100) NOT NULL,
    has_access BOOLEAN DEFAULT true,
    can_view BOOLEAN DEFAULT true,
    can_create BOOLEAN DEFAULT false,
    can_edit BOOLEAN DEFAULT false,
    can_delete BOOLEAN DEFAULT false,
    can_approve BOOLEAN DEFAULT false,
    can_export BOOLEAN DEFAULT false,
    can_manage BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(company_id, user_id, module_key)
);

CREATE TABLE IF NOT EXISTS public.customers (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE SET NULL,
    customer_code VARCHAR(50) NOT NULL UNIQUE,
    company_name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(150),
    email VARCHAR(150),
    phone VARCHAR(50),
    address TEXT,
    balance NUMERIC(15, 2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 3. PROJECTS, SCHEDULE, BOQ, RFIs (EMAIL FORMAT) & RESOURCE TRANSFERS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.projects (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE SET NULL,
    project_number VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    client_id BIGINT REFERENCES public.customers(id) ON DELETE SET NULL,
    client_name VARCHAR(255) NOT NULL,
    client_contact_person VARCHAR(150),
    client_email VARCHAR(150),
    client_phone VARCHAR(50),
    client_address TEXT,
    consultant VARCHAR(255),
    project_type VARCHAR(100),
    description TEXT,
    contract_value NUMERIC(15, 2) NOT NULL DEFAULT 0,
    budget NUMERIC(15, 2) NOT NULL DEFAULT 0,
    spent NUMERIC(15, 2) NOT NULL DEFAULT 0,
    contract_date DATE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    expected_completion_date DATE,
    actual_completion_date DATE,
    site_location TEXT NOT NULL,
    location TEXT,
    progress_percent INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'planned',
    manager VARCHAR(150) NOT NULL,
    assigned_engineers TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_schedule_tasks (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    task_name VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'planned',
    progress_percent INTEGER DEFAULT 0,
    assigned_to VARCHAR(150),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_milestones (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    due_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    progress_percent INTEGER DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_tasks (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    assigned_to VARCHAR(150) NOT NULL,
    assigned_to_id BIGINT REFERENCES public.employees(id) ON DELETE SET NULL,
    start_date DATE,
    due_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    priority VARCHAR(50) DEFAULT 'Medium',
    progress_percent INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- BOQ Budgets tied directly to Schedule Tasks & Field Tasks
CREATE TABLE IF NOT EXISTS public.project_budgets (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    budget_name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    unit_of_measure VARCHAR(50) NOT NULL,
    quantity NUMERIC(15, 2) NOT NULL,
    unit_cost NUMERIC(15, 2) NOT NULL,
    total_cost NUMERIC(15, 2) NOT NULL,
    supplier VARCHAR(255),
    notes TEXT,
    status VARCHAR(50) DEFAULT 'approved',
    schedule_task_id BIGINT REFERENCES public.project_schedule_tasks(id) ON DELETE SET NULL,
    schedule_task_name VARCHAR(255),
    linked_task_id BIGINT REFERENCES public.project_tasks(id) ON DELETE SET NULL,
    linked_task_title VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_labour_budgets (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    task_name VARCHAR(255) NOT NULL,
    labour_type VARCHAR(150) NOT NULL,
    quantity NUMERIC(15, 2) NOT NULL,
    unit_rate NUMERIC(15, 2) NOT NULL,
    total_cost NUMERIC(15, 2) NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_material_budgets (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    material_name VARCHAR(255) NOT NULL,
    category VARCHAR(150) NOT NULL,
    unit VARCHAR(50) NOT NULL,
    quantity NUMERIC(15, 2) NOT NULL,
    unit_cost NUMERIC(15, 2) NOT NULL,
    total_cost NUMERIC(15, 2) NOT NULL,
    supplier VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_staff_assignments (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    employee_name VARCHAR(200) NOT NULL,
    role VARCHAR(150) NOT NULL,
    assigned_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'Active',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_staff_history (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    employee_id BIGINT REFERENCES public.employees(id) ON DELETE SET NULL,
    employee_name VARCHAR(200) NOT NULL,
    action VARCHAR(50) NOT NULL,
    role VARCHAR(150) NOT NULL,
    changed_at TIMESTAMPTZ DEFAULT NOW()
);

-- Resource Transfer Requisitions (Staff, Consultants & Site Properties/Equipment)
CREATE TABLE IF NOT EXISTS public.project_resource_transfers (
    id BIGSERIAL PRIMARY KEY,
    transfer_no VARCHAR(50) NOT NULL UNIQUE,
    resource_category VARCHAR(50) NOT NULL, -- 'Staff' | 'Consultant' | 'Property'
    resource_id BIGINT,
    resource_name VARCHAR(255) NOT NULL,
    resource_identifier VARCHAR(255),
    consultant_company VARCHAR(255),
    consultant_specialty VARCHAR(255),
    property_condition VARCHAR(50),
    from_project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    from_project_name VARCHAR(255) NOT NULL,
    from_location TEXT,
    to_project_id BIGINT REFERENCES public.projects(id) ON DELETE SET NULL,
    to_project_name VARCHAR(255) NOT NULL,
    to_location TEXT,
    transfer_type VARCHAR(50) NOT NULL DEFAULT 'Permanent', -- 'Permanent' | 'Temporary'
    effective_date DATE NOT NULL,
    expected_return_date DATE,
    justification TEXT NOT NULL,
    priority VARCHAR(50) DEFAULT 'Normal',
    requested_by VARCHAR(150) NOT NULL,
    requested_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'Pending Approval',
    approved_by VARCHAR(150),
    approval_date DATE,
    rejection_reason TEXT,
    handover_notes TEXT,
    approval_history JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Email-Format RFIs (with Full Email Threading)
CREATE TABLE IF NOT EXISTS public.project_rfis (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    rfi_number VARCHAR(50),
    subject VARCHAR(255) NOT NULL,
    submitted_by VARCHAR(150) NOT NULL,
    from_email VARCHAR(150),
    assigned_to VARCHAR(150) NOT NULL,
    to_email VARCHAR(150),
    cc_emails TEXT[] DEFAULT '{}',
    drawing_ref VARCHAR(150),
    priority VARCHAR(50) DEFAULT 'Normal',
    due_date DATE,
    body TEXT,
    status VARCHAR(50) DEFAULT 'Open',
    date DATE NOT NULL,
    resolution TEXT,
    replies JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_change_orders (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    status VARCHAR(50) DEFAULT 'Proposed',
    requested_date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_daily_logs (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    weather VARCHAR(100) NOT NULL,
    completed_work TEXT NOT NULL,
    manpower TEXT NOT NULL,
    equipment TEXT NOT NULL,
    safety_note TEXT,
    workers_on_site INTEGER DEFAULT 0,
    safety_incident BOOLEAN DEFAULT false,
    logged_by VARCHAR(150) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.daily_site_reports (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    report_date DATE NOT NULL,
    summary TEXT NOT NULL,
    engineer VARCHAR(150) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_delay_logs (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    schedule_id BIGINT REFERENCES public.project_schedule_tasks(id) ON DELETE SET NULL,
    delay_date DATE NOT NULL,
    delay_days INTEGER NOT NULL DEFAULT 1,
    reason VARCHAR(255) NOT NULL,
    details TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_delay_notes (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    issue_summary VARCHAR(255) NOT NULL,
    impact TEXT,
    action_taken TEXT,
    status VARCHAR(50) DEFAULT 'open',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_safety_incidents (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    incident_date DATE NOT NULL,
    severity VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    action_taken TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'Open',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_quality_assurance (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    inspection_date DATE NOT NULL,
    inspector VARCHAR(150) NOT NULL,
    inspection_scope VARCHAR(255) NOT NULL,
    result VARCHAR(50) NOT NULL,
    defects_found TEXT,
    corrective_action TEXT,
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_invoices (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    invoice_number VARCHAR(100) NOT NULL UNIQUE,
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    total_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    paid_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    status VARCHAR(50) DEFAULT 'draft',
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_documents (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT REFERENCES public.projects(id) ON DELETE SET NULL,
    project_name VARCHAR(255),
    title VARCHAR(255) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    category VARCHAR(150) NOT NULL,
    upload_date DATE NOT NULL,
    size VARCHAR(50) NOT NULL,
    file_type VARCHAR(150),
    file_data TEXT,
    uploaded_by VARCHAR(150),
    related_type VARCHAR(100),
    related_id BIGINT,
    related_name VARCHAR(255),
    source_module VARCHAR(100),
    reference_number VARCHAR(100),
    confidentiality VARCHAR(50) DEFAULT 'Standard',
    version VARCHAR(50),
    status VARCHAR(50) DEFAULT 'Approved',
    description TEXT,
    contract_stage VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_activities (
    id BIGSERIAL PRIMARY KEY,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    timestamp VARCHAR(100) NOT NULL,
    "user" VARCHAR(150) NOT NULL,
    role VARCHAR(150) NOT NULL,
    activity_type VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 4. INVENTORY, WAREHOUSES, REQUISITIONS & PROCUREMENT
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.inventory_categories (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    description TEXT,
    item_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.warehouses (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE SET NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    location TEXT NOT NULL,
    store_keeper_id BIGINT REFERENCES public.employees(id) ON DELETE SET NULL,
    store_keeper_name VARCHAR(150) NOT NULL,
    phone VARCHAR(50),
    capacity VARCHAR(100),
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.suppliers (
    id BIGSERIAL PRIMARY KEY,
    supplier_code VARCHAR(50) NOT NULL UNIQUE,
    company_name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    address TEXT NOT NULL,
    category VARCHAR(150) NOT NULL,
    balance NUMERIC(15, 2) DEFAULT 0,
    tax_id VARCHAR(100),
    bank_details TEXT,
    payment_terms VARCHAR(100) DEFAULT 'Net 30 Days',
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.inventory_items (
    id BIGSERIAL PRIMARY KEY,
    item_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category_id BIGINT REFERENCES public.inventory_categories(id) ON DELETE SET NULL,
    category_name VARCHAR(150) NOT NULL,
    unit VARCHAR(50) NOT NULL,
    opening_stock NUMERIC(15, 2) DEFAULT 0,
    current_stock NUMERIC(15, 2) NOT NULL DEFAULT 0,
    allocated_stock NUMERIC(15, 2) DEFAULT 0,
    free_stock NUMERIC(15, 2) DEFAULT 0,
    min_level NUMERIC(15, 2) NOT NULL DEFAULT 10,
    reorder_level NUMERIC(15, 2) DEFAULT 10,
    cost_price NUMERIC(15, 2) NOT NULL DEFAULT 0,
    selling_price NUMERIC(15, 2) DEFAULT 0,
    warehouse_id BIGINT REFERENCES public.warehouses(id) ON DELETE SET NULL,
    warehouse_location VARCHAR(255) NOT NULL,
    supplier_id BIGINT REFERENCES public.suppliers(id) ON DELETE SET NULL,
    supplier_name VARCHAR(255),
    supplier_contact VARCHAR(150),
    supplier_phone VARCHAR(50),
    supplier_email VARCHAR(150),
    supplier_address TEXT,
    status VARCHAR(50) DEFAULT 'active',
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.inventory_item_changes (
    id BIGSERIAL PRIMARY KEY,
    item_id BIGINT REFERENCES public.inventory_items(id) ON DELETE CASCADE,
    item_code VARCHAR(50) NOT NULL,
    item_name VARCHAR(255) NOT NULL,
    change_reason TEXT NOT NULL,
    before_data TEXT NOT NULL,
    after_data TEXT NOT NULL,
    changed_by VARCHAR(150),
    changed_at VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.stock_movements (
    id BIGSERIAL PRIMARY KEY,
    reference_number VARCHAR(100) NOT NULL,
    movement_type VARCHAR(50) NOT NULL,
    item_id BIGINT NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
    item_code VARCHAR(50) NOT NULL,
    item_name VARCHAR(255) NOT NULL,
    quantity NUMERIC(15, 2) NOT NULL,
    unit VARCHAR(50) NOT NULL,
    source TEXT NOT NULL,
    destination TEXT NOT NULL,
    destination_type VARCHAR(50),
    recipient_name VARCHAR(150),
    employee_id BIGINT REFERENCES public.employees(id) ON DELETE SET NULL,
    department VARCHAR(150),
    warehouse_id BIGINT REFERENCES public.warehouses(id) ON DELETE SET NULL,
    warehouse_name VARCHAR(255),
    target_warehouse_id BIGINT REFERENCES public.warehouses(id) ON DELETE SET NULL,
    target_warehouse_name VARCHAR(255),
    project_id BIGINT REFERENCES public.projects(id) ON DELETE SET NULL,
    project_name VARCHAR(255),
    performed_by VARCHAR(150) NOT NULL,
    movement_date VARCHAR(100) NOT NULL,
    reason TEXT NOT NULL,
    related_document_type VARCHAR(50),
    related_document_ref VARCHAR(100),
    status VARCHAR(50) DEFAULT 'completed',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.requisitions (
    id BIGSERIAL PRIMARY KEY,
    requisition_no VARCHAR(50) NOT NULL UNIQUE,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE SET NULL,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    project_name VARCHAR(255) NOT NULL,
    requested_by VARCHAR(150) NOT NULL,
    department VARCHAR(150) NOT NULL,
    requisition_date DATE NOT NULL,
    priority VARCHAR(50) DEFAULT 'Normal',
    status VARCHAR(50) DEFAULT 'Pending Review',
    title VARCHAR(255) NOT NULL,
    trade VARCHAR(150),
    supplier VARCHAR(255),
    supplier_address TEXT,
    supplier_contact VARCHAR(150),
    supplier_phone VARCHAR(50),
    description TEXT,
    total_estimated_amount NUMERIC(15, 2),
    approved_by VARCHAR(150),
    approval_date DATE,
    rejection_reason TEXT,
    flag_reason TEXT,
    flagged_by VARCHAR(150),
    flagged_date TIMESTAMPTZ,
    approver_ids BIGINT[] DEFAULT '{}',
    approvers JSONB DEFAULT '[]'::jsonb,
    chat_channel_id VARCHAR(100),
    attachments JSONB DEFAULT '[]'::jsonb,
    dispatch_note TEXT,
    doc_reference VARCHAR(100),
    revision_number VARCHAR(50),
    required_by_date DATE,
    justification TEXT,
    approval_stage VARCHAR(100),
    stage_signatures JSONB DEFAULT '[]'::jsonb,
    purchase_order_id BIGINT,
    purchase_order_no VARCHAR(50),
    remarks TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.requisition_items (
    id BIGSERIAL PRIMARY KEY,
    requisition_id BIGINT NOT NULL REFERENCES public.requisitions(id) ON DELETE CASCADE,
    inventory_item_id BIGINT REFERENCES public.inventory_items(id) ON DELETE SET NULL,
    item_code VARCHAR(50),
    item_name VARCHAR(255) NOT NULL,
    item_type VARCHAR(50) DEFAULT 'material',
    description TEXT,
    unit VARCHAR(50) NOT NULL,
    quantity_required NUMERIC(15, 2) NOT NULL,
    quantity_in_stock NUMERIC(15, 2) DEFAULT 0,
    quantity_to_purchase NUMERIC(15, 2) DEFAULT 0,
    quantity_approved NUMERIC(15, 2) DEFAULT 0,
    quantity_dispatched NUMERIC(15, 2) DEFAULT 0,
    price NUMERIC(15, 2),
    value NUMERIC(15, 2),
    is_custom_item BOOLEAN DEFAULT false,
    status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.requisition_approval_history (
    id BIGSERIAL PRIMARY KEY,
    requisition_id BIGINT NOT NULL REFERENCES public.requisitions(id) ON DELETE CASCADE,
    level VARCHAR(100) NOT NULL,
    action VARCHAR(100) NOT NULL,
    actor_name VARCHAR(150) NOT NULL,
    actor_role VARCHAR(150) NOT NULL,
    comments TEXT,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.requisition_messages (
    id BIGSERIAL PRIMARY KEY,
    requisition_id BIGINT NOT NULL REFERENCES public.requisitions(id) ON DELETE CASCADE,
    user_name VARCHAR(150) NOT NULL,
    role VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    is_system_event BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.requisition_dispatch_requests (
    id BIGSERIAL PRIMARY KEY,
    requisition_id BIGINT NOT NULL REFERENCES public.requisitions(id) ON DELETE CASCADE,
    requisition_no VARCHAR(50) NOT NULL,
    requisition_item_id BIGINT,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE SET NULL,
    inventory_item_id BIGINT REFERENCES public.inventory_items(id) ON DELETE SET NULL,
    item_code VARCHAR(50) NOT NULL,
    item_name VARCHAR(255) NOT NULL,
    quantity NUMERIC(15, 2) NOT NULL,
    unit VARCHAR(50) NOT NULL,
    source_warehouse_id BIGINT REFERENCES public.warehouses(id) ON DELETE SET NULL,
    source_warehouse_name VARCHAR(255) NOT NULL,
    destination_project_id BIGINT REFERENCES public.projects(id) ON DELETE SET NULL,
    destination_project_name VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    requested_at VARCHAR(100) NOT NULL,
    requested_by VARCHAR(150) NOT NULL,
    decided_at VARCHAR(100),
    decided_by VARCHAR(150),
    dispatch_notes TEXT
);

CREATE TABLE IF NOT EXISTS public.waybills (
    id BIGSERIAL PRIMARY KEY,
    waybill_number VARCHAR(50) NOT NULL UNIQUE,
    waybill_no VARCHAR(50),
    gate_pass_no VARCHAR(50),
    requisition_id BIGINT REFERENCES public.requisitions(id) ON DELETE SET NULL,
    requisition_no VARCHAR(50),
    dispatch_request_id BIGINT,
    project_id BIGINT NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    project_name VARCHAR(255) NOT NULL,
    source_warehouse_id BIGINT REFERENCES public.warehouses(id) ON DELETE SET NULL,
    source_warehouse_name VARCHAR(255) NOT NULL,
    destination_site TEXT NOT NULL,
    carrier_name VARCHAR(150) NOT NULL,
    vehicle_number VARCHAR(50) NOT NULL,
    driver_phone VARCHAR(50),
    dispatched_by VARCHAR(150) NOT NULL,
    dispatch_date DATE NOT NULL,
    received_by VARCHAR(150),
    received_date DATE,
    status VARCHAR(50) DEFAULT 'Prepared',
    items JSONB DEFAULT '[]'::jsonb,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.purchase_orders (
    id BIGSERIAL PRIMARY KEY,
    po_number VARCHAR(50) NOT NULL UNIQUE,
    supplier_id BIGINT NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
    supplier_name VARCHAR(255) NOT NULL,
    supplier_address TEXT,
    supplier_phone VARCHAR(50),
    project_id BIGINT REFERENCES public.projects(id) ON DELETE SET NULL,
    project_name VARCHAR(255),
    warehouse_id BIGINT REFERENCES public.warehouses(id) ON DELETE SET NULL,
    warehouse_name VARCHAR(255),
    order_date DATE NOT NULL,
    expected_delivery DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'draft',
    subtotal NUMERIC(15, 2) DEFAULT 0,
    discount_total NUMERIC(15, 2) DEFAULT 0,
    discount_amount NUMERIC(15, 2) DEFAULT 0,
    tax_total NUMERIC(15, 2) DEFAULT 0,
    tax_amount NUMERIC(15, 2) DEFAULT 0,
    total_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    payment_terms VARCHAR(100) DEFAULT 'Net 30 Days',
    delivery_address TEXT,
    approved_by VARCHAR(150),
    approval_date DATE,
    rejection_reason TEXT,
    notes TEXT,
    requisition_id BIGINT REFERENCES public.requisitions(id) ON DELETE SET NULL,
    requisition_no VARCHAR(50),
    approval_history JSONB DEFAULT '[]'::jsonb,
    messages JSONB DEFAULT '[]'::jsonb,
    items JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.goods_received_notes (
    id BIGSERIAL PRIMARY KEY,
    grn_number VARCHAR(50) NOT NULL UNIQUE,
    purchase_order_id BIGINT REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
    po_number VARCHAR(50) NOT NULL,
    supplier_id BIGINT REFERENCES public.suppliers(id) ON DELETE SET NULL,
    supplier_name VARCHAR(255) NOT NULL,
    warehouse_id BIGINT REFERENCES public.warehouses(id) ON DELETE SET NULL,
    warehouse_name VARCHAR(255) NOT NULL,
    received_date DATE NOT NULL,
    received_by VARCHAR(150) NOT NULL,
    inspected_by VARCHAR(150),
    vendor_delivery_note VARCHAR(100),
    waybill_ref VARCHAR(100),
    vehicle_number VARCHAR(50),
    status VARCHAR(50) DEFAULT 'inspected_received',
    qc_inspection_status VARCHAR(50) DEFAULT 'Passed',
    remarks TEXT,
    items JSONB DEFAULT '[]'::jsonb,
    total_received_value NUMERIC(15, 2) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.supplier_invoices (
    id BIGSERIAL PRIMARY KEY,
    invoice_number VARCHAR(100) NOT NULL UNIQUE,
    supplier_id BIGINT REFERENCES public.suppliers(id) ON DELETE SET NULL,
    supplier_name VARCHAR(255) NOT NULL,
    invoice_date DATE NOT NULL,
    due_date DATE,
    amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    currency VARCHAR(10) DEFAULT '₦',
    purchase_order_id BIGINT REFERENCES public.purchase_orders(id) ON DELETE SET NULL,
    po_number VARCHAR(50),
    goods_received_note_id BIGINT REFERENCES public.goods_received_notes(id) ON DELETE SET NULL,
    grn_number VARCHAR(50),
    status VARCHAR(50) DEFAULT 'Pending Verification',
    uploaded_by VARCHAR(150) NOT NULL,
    upload_date DATE NOT NULL,
    file_name VARCHAR(255),
    notes TEXT,
    verified_match BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 5. MACHINERY, FLEET & READY-MIX CONCRETE (RMC)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.equipment (
    id BIGSERIAL PRIMARY KEY,
    equipment_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(100) NOT NULL,
    status VARCHAR(50) DEFAULT 'available',
    project_id BIGINT REFERENCES public.projects(id) ON DELETE SET NULL,
    project_name VARCHAR(255),
    operator_name VARCHAR(150),
    hourly_rate NUMERIC(15, 2) DEFAULT 0,
    serial_number VARCHAR(100),
    purchase_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.vehicles (
    id BIGSERIAL PRIMARY KEY,
    vehicle_code VARCHAR(50) NOT NULL UNIQUE,
    plate_number VARCHAR(50) NOT NULL UNIQUE,
    model VARCHAR(150) NOT NULL,
    type VARCHAR(100) NOT NULL,
    status VARCHAR(50) DEFAULT 'active',
    driver_name VARCHAR(150),
    current_odometer NUMERIC(15, 2) DEFAULT 0,
    fuel_capacity_liters NUMERIC(10, 2) DEFAULT 0,
    last_service_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.maintenance_records (
    id BIGSERIAL PRIMARY KEY,
    asset_type VARCHAR(50) NOT NULL,
    asset_id BIGINT NOT NULL,
    asset_name VARCHAR(255) NOT NULL,
    asset_code VARCHAR(50) NOT NULL,
    maintenance_date DATE NOT NULL,
    description TEXT NOT NULL,
    cost NUMERIC(15, 2) NOT NULL DEFAULT 0,
    performed_by VARCHAR(150) NOT NULL,
    parts_replaced TEXT,
    next_service_date DATE,
    status VARCHAR(50) DEFAULT 'completed',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.fuel_consumptions (
    id BIGSERIAL PRIMARY KEY,
    asset_type VARCHAR(50),
    asset_id BIGINT,
    asset_code VARCHAR(50),
    asset_name VARCHAR(255),
    equipment_category VARCHAR(100),
    vehicle_id BIGINT,
    vehicle_code VARCHAR(50),
    plate_number VARCHAR(50),
    fuel_date DATE NOT NULL,
    fuel_time VARCHAR(20),
    fuel_type VARCHAR(100),
    liters NUMERIC(15, 2) NOT NULL DEFAULT 0,
    unit VARCHAR(50) DEFAULT 'Litres',
    cost NUMERIC(15, 2) NOT NULL DEFAULT 0,
    currency VARCHAR(10) DEFAULT '₦',
    odometer_km NUMERIC(15, 2),
    meter_type VARCHAR(50),
    meter_reading NUMERIC(15, 2),
    driver_name VARCHAR(150),
    recorded_by VARCHAR(150),
    fuel_station VARCHAR(150),
    supplier_or_source VARCHAR(150),
    project_id BIGINT REFERENCES public.projects(id) ON DELETE SET NULL,
    project_name VARCHAR(255),
    receipt_number VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rmc_mix_designs (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    grade VARCHAR(50) NOT NULL,
    slump_target VARCHAR(50) NOT NULL,
    cement_kg NUMERIC(10, 2) NOT NULL,
    water_litres NUMERIC(10, 2) NOT NULL,
    fine_aggregate_kg NUMERIC(10, 2) NOT NULL,
    coarse_aggregate_kg NUMERIC(10, 2) NOT NULL,
    admixture_litres NUMERIC(10, 2) DEFAULT 0,
    target_28_day_strength VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rmc_batch_records (
    id BIGSERIAL PRIMARY KEY,
    ticket_no VARCHAR(50) NOT NULL UNIQUE,
    mix_design_code VARCHAR(50) NOT NULL,
    truck_no VARCHAR(50) NOT NULL,
    volume_cu_m NUMERIC(10, 2) NOT NULL,
    client_project VARCHAR(255) NOT NULL,
    batch_time VARCHAR(100) NOT NULL,
    slump_measured VARCHAR(50) NOT NULL,
    status VARCHAR(50) DEFAULT 'Dispatched',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rmc_quality_inspections (
    id BIGSERIAL PRIMARY KEY,
    batch_ticket_no VARCHAR(50) NOT NULL,
    inspection_date DATE NOT NULL,
    slump_mm INTEGER NOT NULL,
    cylinder_7_day_strength VARCHAR(50) NOT NULL,
    cylinder_28_day_strength VARCHAR(50) NOT NULL,
    passed BOOLEAN DEFAULT true,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 6. CONTRACTS, ACCOUNTING, HR & PAYROLL
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.contracts (
    id BIGSERIAL PRIMARY KEY,
    contract_number VARCHAR(50) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    client_name VARCHAR(255) NOT NULL,
    contractor_name VARCHAR(255),
    procurement_route VARCHAR(150) NOT NULL,
    status VARCHAR(50) DEFAULT 'tendering',
    current_stage VARCHAR(100),
    estimated_value NUMERIC(15, 2) NOT NULL DEFAULT 0,
    awarded_value NUMERIC(15, 2) DEFAULT 0,
    bid_deadline DATE,
    award_date DATE,
    commencement_date DATE,
    completion_date DATE,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.contract_events (
    id BIGSERIAL PRIMARY KEY,
    contract_id BIGINT NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    stage VARCHAR(100),
    event_date DATE NOT NULL,
    notes TEXT NOT NULL,
    supporting_document_id BIGINT,
    supporting_document_name VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.accounts_ledger (
    id BIGSERIAL PRIMARY KEY,
    account_code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,
    balance NUMERIC(15, 2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.attendance_records (
    id BIGSERIAL PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    employee_name VARCHAR(200) NOT NULL,
    employee_code VARCHAR(50) NOT NULL,
    department VARCHAR(150) NOT NULL,
    attendance_date DATE NOT NULL,
    check_in VARCHAR(20),
    check_out VARCHAR(20),
    status VARCHAR(50) DEFAULT 'present',
    hours_worked NUMERIC(6, 2) DEFAULT 0,
    correction_requested BOOLEAN DEFAULT false,
    correction_reason TEXT,
    correction_status VARCHAR(50),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.leaves (
    id BIGSERIAL PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    employee_name VARCHAR(200) NOT NULL,
    employee_code VARCHAR(50) NOT NULL,
    department VARCHAR(150) NOT NULL,
    leave_type VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    days_count INTEGER NOT NULL,
    paid_days INTEGER DEFAULT 0,
    unpaid_days INTEGER DEFAULT 0,
    leave_year INTEGER,
    reason TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'Pending',
    approved_by VARCHAR(150),
    approval_date DATE,
    rejection_reason TEXT,
    comments TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.leave_balances (
    employee_id BIGINT PRIMARY KEY REFERENCES public.employees(id) ON DELETE CASCADE,
    leave_year INTEGER DEFAULT 2026,
    leave_unit VARCHAR(50) DEFAULT 'working_days',
    annual_allocated INTEGER DEFAULT 20,
    annual_used INTEGER DEFAULT 0,
    annual_remaining INTEGER DEFAULT 20,
    sick_allocated INTEGER DEFAULT 10,
    sick_used INTEGER DEFAULT 0,
    sick_remaining INTEGER DEFAULT 10,
    casual_allocated INTEGER DEFAULT 5,
    casual_used INTEGER DEFAULT 0,
    casual_remaining INTEGER DEFAULT 5
);

CREATE TABLE IF NOT EXISTS public.job_vacancies (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    department VARCHAR(150) NOT NULL,
    openings INTEGER DEFAULT 1,
    experience_level VARCHAR(100),
    employment_type VARCHAR(50) DEFAULT 'Full-Time',
    location VARCHAR(150),
    salary_range VARCHAR(100),
    status VARCHAR(50) DEFAULT 'Active',
    posted_date DATE NOT NULL,
    closing_date DATE NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS public.recruitment_applications (
    id BIGSERIAL PRIMARY KEY,
    applicant_name VARCHAR(200) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    position VARCHAR(150) NOT NULL,
    department VARCHAR(150) NOT NULL,
    experience_years INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'applied',
    applied_date DATE NOT NULL,
    resume_file_name VARCHAR(255),
    interview_date DATE,
    interviewer VARCHAR(150),
    rating INTEGER,
    notes TEXT,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.salary_advances (
    id BIGSERIAL PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    employee_name VARCHAR(200) NOT NULL,
    amount NUMERIC(15, 2) NOT NULL,
    reason TEXT NOT NULL,
    request_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'Pending',
    deduction_month VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.employee_loans (
    id BIGSERIAL PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    employee_name VARCHAR(200) NOT NULL,
    total_amount NUMERIC(15, 2) NOT NULL,
    monthly_deduction NUMERIC(15, 2) NOT NULL,
    repaid_amount NUMERIC(15, 2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'Active',
    start_date DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS public.loan_payments (
    id VARCHAR(100) PRIMARY KEY,
    loan_id BIGINT REFERENCES public.employee_loans(id) ON DELETE CASCADE,
    advance_id BIGINT REFERENCES public.salary_advances(id) ON DELETE SET NULL,
    type VARCHAR(50) NOT NULL,
    employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    employee_name VARCHAR(200) NOT NULL,
    payment_date DATE NOT NULL,
    amount NUMERIC(15, 2) NOT NULL,
    payment_method VARCHAR(100) NOT NULL,
    reference_number VARCHAR(100) NOT NULL,
    remaining_balance_after NUMERIC(15, 2) NOT NULL,
    recorded_by VARCHAR(150) NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payroll_runs (
    id BIGSERIAL PRIMARY KEY,
    month_year VARCHAR(50) NOT NULL,
    total_gross NUMERIC(15, 2) NOT NULL DEFAULT 0,
    total_deductions NUMERIC(15, 2) NOT NULL DEFAULT 0,
    total_net NUMERIC(15, 2) NOT NULL DEFAULT 0,
    employee_count INTEGER NOT NULL DEFAULT 0,
    processed_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'Draft'
);

CREATE TABLE IF NOT EXISTS public.payslips (
    id BIGSERIAL PRIMARY KEY,
    payroll_run_id BIGINT NOT NULL REFERENCES public.payroll_runs(id) ON DELETE CASCADE,
    employee_id BIGINT NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
    employee_name VARCHAR(200) NOT NULL,
    employee_code VARCHAR(50) NOT NULL,
    department VARCHAR(150) NOT NULL,
    basic_salary NUMERIC(15, 2) NOT NULL DEFAULT 0,
    allowances NUMERIC(15, 2) NOT NULL DEFAULT 0,
    gross_pay NUMERIC(15, 2) NOT NULL DEFAULT 0,
    tax NUMERIC(15, 2) NOT NULL DEFAULT 0,
    pension NUMERIC(15, 2) NOT NULL DEFAULT 0,
    loan_deduction NUMERIC(15, 2) NOT NULL DEFAULT 0,
    total_deductions NUMERIC(15, 2) NOT NULL DEFAULT 0,
    net_pay NUMERIC(15, 2) NOT NULL DEFAULT 0,
    sent_to_portal BOOLEAN DEFAULT false,
    sent_at TIMESTAMPTZ,
    sent_by VARCHAR(150),
    delivery_email VARCHAR(150),
    item_breakdown JSONB DEFAULT '[]'::jsonb
);

-- ==============================================================================
-- 7. COMMUNICATIONS & SYSTEM AUDIT TRAIL
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.chat_messages (
    id BIGSERIAL PRIMARY KEY,
    channel_id VARCHAR(100) DEFAULT 'general',
    sender VARCHAR(150) NOT NULL,
    role VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    timestamp VARCHAR(100) NOT NULL,
    attachment_name VARCHAR(255),
    attachment_type VARCHAR(100),
    attachment_size VARCHAR(50),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT,
    user_name VARCHAR(150) NOT NULL,
    user_role VARCHAR(150) NOT NULL,
    action VARCHAR(150) NOT NULL,
    module VARCHAR(100) NOT NULL,
    details TEXT NOT NULL,
    ip_address VARCHAR(100),
    created_at VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.system_logs (
    id BIGSERIAL PRIMARY KEY,
    log_type VARCHAR(50) DEFAULT 'info',
    module VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    action VARCHAR(150),
    description TEXT,
    severity VARCHAR(50),
    "user" VARCHAR(150),
    created_at VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.auth_session_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT,
    user_email VARCHAR(150),
    user_name VARCHAR(150),
    user_role VARCHAR(100),
    event_type VARCHAR(50) NOT NULL,
    timestamp VARCHAR(100) NOT NULL,
    session_id VARCHAR(150) NOT NULL,
    ip_address VARCHAR(100),
    device_info TEXT,
    failure_reason TEXT,
    status VARCHAR(50) DEFAULT 'Success',
    notes TEXT
);

-- ==============================================================================
-- 8. SAFE SCHEMA MIGRATIONS & TENANT COLUMN ENFORCEMENT
-- ==============================================================================

ALTER TABLE IF EXISTS public.project_budgets
    ADD COLUMN IF NOT EXISTS schedule_task_id BIGINT REFERENCES public.project_schedule_tasks(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS schedule_task_name VARCHAR(255),
    ADD COLUMN IF NOT EXISTS linked_task_id BIGINT REFERENCES public.project_tasks(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS linked_task_title VARCHAR(255);

ALTER TABLE IF EXISTS public.purchase_orders
    ADD COLUMN IF NOT EXISTS requisition_id BIGINT REFERENCES public.requisitions(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS requisition_no VARCHAR(50),
    ADD COLUMN IF NOT EXISTS discount_total NUMERIC(15, 2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS approval_history JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS messages JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS items JSONB DEFAULT '[]'::jsonb,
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

ALTER TABLE IF EXISTS public.employee_loans
    ADD COLUMN IF NOT EXISTS loan_application_id BIGINT REFERENCES public.staff_loan_applications(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS application_no VARCHAR(50),
    ADD COLUMN IF NOT EXISTS purpose TEXT,
    ADD COLUMN IF NOT EXISTS repayment_months INTEGER,
    ADD COLUMN IF NOT EXISTS approved_by VARCHAR(150),
    ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

ALTER TABLE IF EXISTS public.maintenance_records
    ADD COLUMN IF NOT EXISTS supplier_id BIGINT REFERENCES public.suppliers(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS vendor_name VARCHAR(200),
    ADD COLUMN IF NOT EXISTS invoice_reference VARCHAR(100),
    ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'unpaid',
    ADD COLUMN IF NOT EXISTS total_paid_amount NUMERIC(15, 2) DEFAULT 0;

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

CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_loan_applications_company_no ON public.staff_loan_applications (COALESCE(company_id, 0), application_no);
CREATE UNIQUE INDEX IF NOT EXISTS uq_staff_loan_applications_linked_loan ON public.staff_loan_applications (linked_loan_id) WHERE linked_loan_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_employee_loans_application_id ON public.employee_loans (loan_application_id) WHERE loan_application_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_vouchers_company_no ON public.payment_vouchers (COALESCE(company_id, 0), voucher_number);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payment_vouchers_active_ref ON public.payment_vouchers (COALESCE(company_id, 0), lower(trim(reference_number))) WHERE reference_number IS NOT NULL AND trim(reference_number) <> '' AND status NOT IN ('Rejected', 'Cancelled');

ALTER TABLE IF EXISTS public.roles
    ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{}'::jsonb;

ALTER TABLE IF EXISTS public.users
    ADD COLUMN IF NOT EXISTS auth_user_id UUID,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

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
        'salary_advances', 'employee_loans', 'loan_payments',
        'loan_approval_stages', 'staff_loan_applications', 'payment_vouchers',
        'payroll_runs', 'payslips',
        'chat_messages', 'audit_logs', 'system_logs', 'auth_session_logs'
    ];
BEGIN
    FOREACH tbl IN ARRAY tenant_tables LOOP
        EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS company_id BIGINT REFERENCES public.companies(id) ON DELETE CASCADE;', tbl);
        EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%I_company_id ON public.%I(company_id);', tbl, tbl);
    END LOOP;
END $$;

-- ==============================================================================
-- 9. RBAC HELPER FUNCTIONS, AUTH RPCs & STRICT ROW LEVEL SECURITY (RLS)
-- ==============================================================================
-- NOTE: For pre-existing databases, run supabase/rbac_migration.sql (which includes
-- idempotent backfills, helper functions, RPCs, and strict RLS policies).

CREATE OR REPLACE FUNCTION public.current_user_id()
RETURNS BIGINT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT u.id FROM public.users u WHERE u.auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_employee_id()
RETURNS BIGINT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT u.employee_id FROM public.users u WHERE u.auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_company_id()
RETURNS BIGINT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT u.company_id FROM public.users u WHERE u.auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT u.role::text FROM public.users u WHERE u.auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_erp_user()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT auth.uid() IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.users u
        LEFT JOIN public.employees e ON e.id = u.employee_id
        LEFT JOIN public.companies c ON c.id = u.company_id
        WHERE u.auth_user_id = auth.uid()
          AND lower(COALESCE(u.status, '')) = 'active'
          AND (u.employee_id IS NULL OR (lower(COALESCE(e.status, 'active')) NOT IN ('archived','terminated','suspended','deactivated') AND lower(COALESCE(e.login_status, 'active')) NOT IN ('suspended','deactivated')))
          AND (u.role = 'Super Admin' OR u.company_id IS NULL OR COALESCE(c.is_active, true) = true)
    );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT public.is_active_erp_user() AND lower(COALESCE(public.current_user_role(), '')) = 'super admin';
$$;

DO $$
DECLARE
    t text;
    tables text[] := ARRAY[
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
        'employee_loans', 'loan_payments', 'loan_approval_stages', 'staff_loan_applications',
        'payment_vouchers', 'payroll_runs', 'payslips',
        'chat_messages', 'audit_logs', 'system_logs', 'auth_session_logs'
    ];
BEGIN
    FOREACH t IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
        EXECUTE format('DROP POLICY IF EXISTS "Allow full access to anon and authenticated" ON public.%I;', t);
    END LOOP;
END $$;

-- ==============================================================================
-- 10. PERFORMANCE INDEXES
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status);
CREATE INDEX IF NOT EXISTS idx_project_budgets_project ON public.project_budgets(project_id);
CREATE INDEX IF NOT EXISTS idx_project_budgets_schedule ON public.project_budgets(schedule_task_id);
CREATE INDEX IF NOT EXISTS idx_project_budgets_task ON public.project_budgets(linked_task_id);
CREATE INDEX IF NOT EXISTS idx_project_schedules_project ON public.project_schedule_tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_project_rfis_project ON public.project_rfis(project_id);
CREATE INDEX IF NOT EXISTS idx_resource_transfers_from ON public.project_resource_transfers(from_project_id);
CREATE INDEX IF NOT EXISTS idx_resource_transfers_to ON public.project_resource_transfers(to_project_id);
CREATE INDEX IF NOT EXISTS idx_inventory_items_warehouse ON public.inventory_items(warehouse_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_item ON public.stock_movements(item_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_project ON public.stock_movements(project_id);
CREATE INDEX IF NOT EXISTS idx_requisitions_project ON public.requisitions(project_id);
CREATE INDEX IF NOT EXISTS idx_requisitions_status ON public.requisitions(status);
CREATE INDEX IF NOT EXISTS idx_requisition_items_req ON public.requisition_items(requisition_id);
CREATE INDEX IF NOT EXISTS idx_requisition_messages_req ON public.requisition_messages(requisition_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_req ON public.purchase_orders(requisition_id);
CREATE INDEX IF NOT EXISTS idx_staff_assignments_project ON public.project_staff_assignments(project_id);
CREATE INDEX IF NOT EXISTS idx_fuel_consumptions_project ON public.fuel_consumptions(project_id);

-- ==============================================================================
-- 11. INITIAL NIGERIAN SEED DATA
-- ==============================================================================

INSERT INTO public.companies (id, name, code, currency, theme_color, address, tax_number, phone, email, is_active)
VALUES 
(1, 'Civanta Construction & Civil Works Ltd', 'CIVANTA-CIVIL', '₦', '#0284c7', 'Plot 14 Victoria Island Commercial Corridor, Lagos, Nigeria', 'TIN-8849201-NG', '+234 803 234 8900', 'info@civantaconstruction.ng', true),
(2, 'BuildCraft Infrastructure Nigeria Ltd', 'BC-INFRA', '₦', '#059669', 'Plot 12 Central Business District, Abuja, Nigeria', 'TIN-9920144-NG', '+234 802 794 6091', 'contact@buildcraft-infra.ng', true),
(3, 'Metro Ready-Mix Concrete & Materials Ltd', 'METRO-RMC', '₦', '#d97706', 'Batching Plant Yard 7, Ibeju-Lekki Expressway, Lagos, Nigeria', 'TIN-3301982-NG', '+234 805 891 4455', 'dispatch@metrormc.ng', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.employees (id, company_id, code, first_name, last_name, name, email, phone, department, position, role, salary, hire_date, status, bank_name, account_number)
VALUES
(1, 1, 'EMP-001', 'John', 'Adebayo', 'John Adebayo', 'j.adebayo@civantaconstruction.ng', '+234 803 291 2831', 'Executive Directorate', 'Managing Director', 'Managing Director', 1250000.00, '2021-03-15', 'Active', 'First Bank of Nigeria', '1098234812'),
(2, 1, 'EMP-002', 'Chioma', 'Okon', 'Chioma Okon', 'c.okon@civantaconstruction.ng', '+234 802 419 8821', 'Civil Engineering & Construction', 'Senior Site Engineer', 'Site Engineer', 680000.00, '2022-06-01', 'Active', 'Zenith Bank PLC', '4481920381'),
(3, 1, 'EMP-003', 'Babajide', 'Sanusi', 'Babajide Sanusi', 'b.sanusi@civantaconstruction.ng', '+234 812 619 4412', 'Commercial & Cost Management', 'Lead Quantity Surveyor', 'Site Quantity Surveyor', 620000.00, '2022-09-12', 'Active', 'Guaranty Trust Bank (GTBank)', '5581920391'),
(4, 1, 'EMP-004', 'Ibrahim', 'Musa', 'Ibrahim Musa', 'i.musa@civantaconstruction.ng', '+234 814 319 9134', 'Procurement & Stores', 'Chief Procurement Officer', 'Procurement Officer', 540000.00, '2023-01-10', 'Active', 'Access Bank PLC', '3391820394'),
(5, 1, 'EMP-005', 'Zainab', 'Abubakar', 'Zainab Abubakar', 'z.abubakar@civantaconstruction.ng', '+234 809 819 3382', 'Finance & Accounts', 'Head of Finance & Accounts', 'Finance Manager', 890000.00, '2021-08-20', 'Active', 'Standard Chartered Nigeria', '9981293810'),
(6, 1, 'EMP-006', 'Amara', 'Okafor', 'Amara Okafor', 'a.okafor@civantaconstruction.ng', '+234 818 519 7711', 'Human Resources & Admin', 'HR & Personnel Manager', 'HR Manager', 710000.00, '2022-02-14', 'Active', 'United Bank for Africa (UBA)', '8819203912'),
(7, 1, 'EMP-007', 'Farouk', 'Umar', 'Farouk Umar', 'f.umar@civantaconstruction.ng', '+234 807 419 5567', 'Finance & Accounts', 'Senior Project Accountant', 'Accountant', 580000.00, '2023-04-18', 'Active', 'Fidelity Bank Nigeria', '1192837465'),
(8, 1, 'EMP-008', 'Femi', 'Oladipo', 'Femi Oladipo', 'f.oladipo@civantaconstruction.ng', '+234 813 919 6632', 'Civil Engineering & Construction', 'Field Works Coordinator', 'Staff', 380000.00, '2023-08-01', 'Active', 'First Bank of Nigeria', '7781920381')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.customers (id, customer_code, company_name, contact_person, email, phone, address, balance, status)
VALUES
(1, 'CUST-001', 'Federal Ministry of Works & Housing', 'Engr. Bello Danjuma', 'info@works.gov.ng', '+234 803 400 9922', 'Mabushi Headquarters, Abuja, Nigeria', 0, 'active'),
(2, 'CUST-002', 'Lekki Free Zone Development Co', 'Mr. Kunle Adekunle', 'procurement@lekkifz.com', '+234 802 888 7711', 'Lekki Coastal Corridor, Lagos, Nigeria', 15000000, 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.projects (id, company_id, project_number, name, client_id, client_name, site_location, manager, contract_value, budget, spent, start_date, end_date, progress_percent, status)
VALUES
(1, 1, 'PRJ-2026-001', 'Bridge Extension & Dual Carriageway', 1, 'Federal Ministry of Works & Housing', 'Lagos-Ibadan Expressway Km 32', 'Chioma Okon', 1450000000.00, 1200000000.00, 680000000.00, '2025-01-10', '2026-12-20', 58, 'in_progress'),
(2, 1, 'PRJ-2026-002', 'Skyline Commercial Center & Plaza Phase 1', 2, 'Lekki Free Zone Development Co', 'Plot 4 Victoria Island, Lagos', 'Chioma Okon', 890000000.00, 750000000.00, 310000000.00, '2025-06-01', '2027-02-28', 35, 'in_progress')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.inventory_categories (id, name, description, item_count)
VALUES
(1, 'Structural Steel & Rebar', 'High tensile rebar, structural I-beams, BRC wire mesh', 12),
(2, 'Civil Aggregates & Cement', 'Ordinary Portland Cement, granite, sharp sand, stone base', 18),
(3, 'Heavy Plant & Machinery Spares', 'Hydraulic hoses, track rollers, filters, lubricants', 24),
(4, 'Safety & Site PPE', 'Hard hats, high-vis vests, steel toe boots, fall arrest harnesses', 15)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.warehouses (id, company_id, code, name, location, store_keeper_name, phone, capacity, status)
VALUES
(1, 1, 'WH-MAIN-01', 'Main Yard Central Warehouse - Civil Stores', 'Plot 10 Industrial Layout, Ikeja, Lagos', 'Olumide Bakare', '+234 803 234 8901', '50,000 MT', 'active'),
(2, 1, 'WH-STEEL-02', 'Central Structural Steel Depot & Yard', 'Ibafo Storage Staging Depot, Ogun/Lagos border', 'Olumide Bakare', '+234 803 234 8902', '20,000 MT', 'active'),
(3, 1, 'WH-RMC-03', 'Batching Plant Aggregates Bunkers', 'Batching Plant Yard 7, Ibeju-Lekki, Lagos', 'Chukwuma Obi', '+234 803 234 8903', '80,000 MT', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.suppliers (id, supplier_code, company_name, contact_person, email, phone, address, category, balance, status)
VALUES
(1, 'SUP-STEEL-001', 'Continental Steel Mills Corp', 'Alhaji Mansur Ibrahim', 'sales@continentalsteel.ng', '+234 803 111 8822', 'Plot 12 Steel Industrial Layout, Ikeja', 'Structural Steel & Rebar', 4500000.00, 'active'),
(2, 'SUP-CEM-002', 'Lafarge & Holcim Cement Dist', 'Mrs. Folashade Adeyemi', 'commercial@lafarge-dist.ng', '+234 802 444 9911', 'Depot 5, Bulk Terminal Expressway, Ewekoro', 'Civil Aggregates & Cement', 1820000.00, 'active'),
(3, 'SUP-AGGR-003', 'Metro Quarry & Aggregates Ltd', 'Engr. Patrick Chukwu', 'orders@metroquarry.ng', '+234 818 777 3300', 'Km 24 Quarry Road, Mpape Hills, Abuja', 'Civil Aggregates & Cement', 950000.00, 'active'),
(4, 'SUP-SAFE-004', 'Safety First Industrial Supplies Ltd', 'Nkechi Ekwueme', 'orders@safetyfirst.ng', '+234 803 555 9812', 'Plot 88 Industrial Avenue, Ilupeju, Lagos', 'Safety & PPE', 0.00, 'active'),
(5, 'SUP-EQP-005', 'Putzmeister OEM Machinery Parts West Africa', 'Engr. Chidubem Okafor', 'service@putzmeister-parts.ng', '+234 802 712 5990', 'Trans-Amadi Industrial Layout, Port Harcourt', 'Heavy Equipment & Spares', 1240000.00, 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.inventory_items (id, item_code, name, category_id, category_name, unit, current_stock, opening_stock, min_level, cost_price, selling_price, warehouse_id, warehouse_location, supplier_id, supplier_name)
VALUES
(1, 'CEM-OPC-50', 'Ordinary Portland Cement (Grade 42.5N - 50kg bag)', 2, 'Civil Aggregates & Cement', 'Bags', 840, 500, 200, 8500.00, 9200.00, 1, 'Main Yard Central Warehouse - Civil Stores', 2, 'Lafarge & Holcim Cement Dist'),
(2, 'STEEL-TMT-16MM', 'High-Tensile TMT Deformed Rebar 16mm (12m Length)', 1, 'Structural Steel & Rebar', 'Tons', 145, 100, 30, 980000.00, 1080000.00, 2, 'Central Structural Steel Depot & Yard', 1, 'Continental Steel Mills Corp'),
(3, 'STEEL-TMT-20MM', 'High-Tensile TMT Deformed Rebar 20mm (12m Length)', 1, 'Structural Steel & Rebar', 'Tons', 92, 60, 25, 995000.00, 1100000.00, 2, 'Central Structural Steel Depot & Yard', 1, 'Continental Steel Mills Corp'),
(4, 'AGG-GRAVEL-20MM', 'Crushed Granite Coarse Aggregate 20mm', 2, 'Civil Aggregates & Cement', 'Tons', 320, 200, 100, 14500.00, 18000.00, 3, 'Batching Plant Aggregates Bunkers', 3, 'Metro Quarry & Aggregates Ltd')
ON CONFLICT (id) DO NOTHING;

-- Synchronize autoincrement sequences
SELECT setval('public.companies_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.companies));
SELECT setval('public.departments_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.departments));
SELECT setval('public.employees_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.employees));
SELECT setval('public.customers_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.customers));
SELECT setval('public.projects_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.projects));
SELECT setval('public.inventory_categories_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.inventory_categories));
SELECT setval('public.warehouses_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.warehouses));
SELECT setval('public.suppliers_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.suppliers));
SELECT setval('public.inventory_items_id_seq', (SELECT COALESCE(MAX(id), 1) FROM public.inventory_items));
