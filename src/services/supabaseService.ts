import { getSupabase, getSupabaseConfig } from './supabaseClient';
import { erpStorage, normalizeBrandCompany } from './erpStorage';
import { canPerformAction, normalizeRoleName } from './rbacService';
import type { ModuleActionPermissions, ModuleKey } from '../types';

export interface SupabaseAuthContext {
  userId?: number;
  companyId?: number;
  role?: string;
  permissions?: Record<string, ModuleActionPermissions>;
  hasRealSession?: boolean;
}

let activeAuthContext: SupabaseAuthContext | null = null;

function snakeToCamelKey(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

export function mapRowFromDb<T = any>(row: Record<string, any>): T {
  const mapped: Record<string, any> = {};
  for (const [k, v] of Object.entries(row)) {
    const camelKey = snakeToCamelKey(k);
    mapped[camelKey] = v;
  }
  return mapped as T;
}

export function camelToSnakeKey(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

const cleanDate = (v: any): string | null => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (!s) return null;
  return s.length > 10 && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : s;
};

const cleanTimestamp = (v: any): string | null => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s || null;
};

const cleanFk = (v: any): number | null => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const cleanNum = (v: any, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const cleanStr = (v: any, fallback = ''): string => {
  if (v === undefined || v === null) return fallback;
  return String(v);
};

const cleanOptStr = (v: any): string | null => {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s ? s : null;
};

const TODAY = () => new Date().toISOString().split('T')[0];

interface TableMapper {
  tableName: string;
  pkField?: string;
  onConflict?: string;
  hasCompanyId?: boolean;
  moduleKey?: ModuleKey;
  allowAuditAppend?: boolean;
  mapRows: (rows: any[]) => Record<string, any>[];
}

const STORAGE_KEY_TO_MODULE: Record<string, ModuleKey> = {
  companies: 'settings',
  departments: 'hr',
  roles: 'roles',
  users: 'users',
  module_permissions: 'users',
  employees: 'hr',
  customers: 'projects',
  projects: 'projects',
  project_schedules: 'projects',
  project_milestones: 'projects',
  project_tasks: 'projects',
  project_budgets: 'projects',
  project_labour_budgets: 'projects',
  project_material_budgets: 'projects',
  project_staff: 'projects',
  project_staff_history: 'projects',
  resource_transfers: 'projects',
  rfis: 'projects',
  change_orders: 'projects',
  daily_logs: 'projects',
  daily_site_reports: 'projects',
  delay_logs: 'projects',
  project_delay_notes: 'projects',
  safety_incidents: 'projects',
  quality_assurance: 'projects',
  project_invoices: 'projects',
  documents: 'documents',
  project_activities: 'projects',
  inventory_categories: 'inventory',
  warehouses: 'inventory',
  suppliers: 'procurement',
  inventory: 'inventory',
  inventory_item_changes: 'inventory',
  stock_movements: 'inventory',
  requisitions: 'requisitions',
  dispatch_requests: 'inventory',
  waybills: 'inventory',
  purchase_orders: 'procurement',
  goods_received_notes: 'procurement',
  supplier_invoices: 'procurement',
  equipment: 'equipment',
  vehicles: 'equipment',
  maintenance_records: 'equipment',
  fuel_consumptions: 'equipment',
  mix_designs: 'rmc',
  batch_records: 'rmc',
  quality_inspections: 'rmc',
  contracts: 'contracts',
  contract_events: 'contracts',
  accounts_ledger: 'accounting',
  attendance: 'hr',
  leaves: 'hr',
  leave_balances: 'hr',
  job_vacancies: 'hr',
  recruitment_applications: 'hr',
  salary_advances: 'hr',
  employee_loans: 'hr',
  loan_payments: 'hr',
  loan_approval_stages: 'settings',
  staff_loan_applications: 'hr',
  payment_vouchers: 'accounting',
  payroll_runs: 'payroll',
  payslips: 'payroll',
  chat_messages: 'chat',
  audit_logs: 'audit_logs',
  system_logs: 'settings',
  auth_audit_logs: 'settings'
};

const TABLE_MAPPERS: Record<string, TableMapper> = {
  roles: {
    tableName: 'roles',
    onConflict: 'name',
    moduleKey: 'roles',
    mapRows: (rows) => rows.map((r) => ({
      id: r.id,
      name: cleanStr(r.name, 'Staff'),
      description: cleanOptStr(r.description),
      department: cleanOptStr(r.department),
      privilege_level: cleanStr(r.privilegeLevel, 'Standard'),
      module_keys: Array.isArray(r.moduleKeys) ? r.moduleKeys : [],
      permissions: r.permissions && typeof r.permissions === 'object' ? r.permissions : {}
    }))
  },
  users: {
    tableName: 'users',
    onConflict: 'email',
    hasCompanyId: true,
    moduleKey: 'users',
    mapRows: (rows) => rows.map((u) => ({
      id: u.id,
      company_id: cleanFk(u.companyId ?? activeAuthContext?.companyId),
      employee_id: cleanFk(u.employeeId),
      auth_user_id: cleanOptStr(u.authUserId),
      name: cleanStr(u.name, 'User'),
      email: cleanStr(u.email, `user-${u.id}@company.internal`).toLowerCase(),
      phone: cleanOptStr(u.phone),
      role: cleanStr(u.role, 'Staff'),
      status: cleanStr(u.status, 'active'),
      avatar: cleanOptStr(u.avatar),
      last_login: cleanTimestamp(u.lastLogin),
      updated_at: cleanTimestamp(u.updatedAt) || new Date().toISOString()
    }))
  },
  module_permissions: {
    tableName: 'module_permissions',
    onConflict: 'company_id,user_id,module_key',
    hasCompanyId: true,
    moduleKey: 'users',
    mapRows: (rows) => rows.map((mp) => ({
      id: mp.id,
      company_id: cleanFk(mp.companyId ?? activeAuthContext?.companyId),
      user_id: mp.userId,
      module_key: cleanStr(mp.moduleKey, 'dashboard'),
      has_access: Boolean(mp.hasAccess),
      can_view: mp.canView ?? Boolean(mp.hasAccess),
      can_create: Boolean(mp.canCreate),
      can_edit: Boolean(mp.canEdit),
      can_delete: Boolean(mp.canDelete),
      can_approve: Boolean(mp.canApprove),
      can_export: Boolean(mp.canExport),
      can_manage: Boolean(mp.canManage)
    }))
  },
  companies: {
    tableName: 'companies',
    mapRows: (rows) => rows.map((c) => ({
      id: c.id,
      name: cleanStr(c.name, 'Company'),
      code: cleanStr(c.code, `CMP-${c.id}`),
      currency: cleanStr(c.currency, '₦'),
      theme_color: cleanStr(c.themeColor, '#2563eb'),
      logo_path: cleanOptStr(c.logoPath),
      address: cleanStr(c.address, 'Lagos, Nigeria'),
      tax_number: cleanOptStr(c.taxNumber),
      phone: cleanOptStr(c.phone),
      email: cleanOptStr(c.email),
      website: cleanOptStr(c.website),
      is_active: c.isActive ?? true,
      trial_status: cleanStr(c.trialStatus, 'active'),
      trial_start_date: cleanDate(c.trialStartDate),
      trial_end_date: cleanDate(c.trialEndDate),
      subscription_plan: cleanOptStr(c.subscriptionPlan),
      contact_person: cleanOptStr(c.contactPerson),
      country: cleanStr(c.country, 'Nigeria'),
      industry: cleanStr(c.industry, 'Construction & Civil Engineering')
    }))
  },
  departments: {
    tableName: 'departments',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((d) => ({
      id: d.id,
      company_id: cleanFk(d.companyId ?? activeAuthContext?.companyId),
      name: cleanStr(d.name, 'Department'),
      head_employee_id: cleanFk(d.headEmployeeId),
      head_name: cleanOptStr(d.headName),
      head_title: cleanOptStr(d.headTitle),
      roles: Array.isArray(d.roles) ? d.roles : [],
      description: cleanOptStr(d.description)
    }))
  },
  employees: {
    tableName: 'employees',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((e) => ({
      id: e.id,
      company_id: cleanFk(e.companyId ?? activeAuthContext?.companyId),
      code: cleanStr(e.code, `EMP-${e.id}`),
      first_name: cleanStr(e.firstName, (e.name || 'Staff').split(' ')[0] || 'Staff'),
      last_name: cleanStr(e.lastName, (e.name || '').split(' ').slice(1).join(' ') || 'Member'),
      name: cleanStr(e.name, 'Employee'),
      email: cleanStr(e.email, `emp-${e.id}@company.internal`),
      phone: cleanStr(e.phone, 'N/A'),
      department: cleanStr(e.department, 'Operations'),
      position: cleanStr(e.position, 'Staff'),
      designation: cleanOptStr(e.designation),
      role: cleanStr(e.role, 'Staff'),
      salary: cleanNum(e.salary, 0),
      hire_date: cleanDate(e.hireDate) || TODAY(),
      status: cleanStr(e.status, 'Active'),
      profile_picture: cleanOptStr(e.profilePicture),
      nin: cleanOptStr(e.nin),
      tin: cleanOptStr(e.tin),
      bank_name: cleanOptStr(e.bankName),
      account_name: cleanOptStr(e.accountName),
      account_number: cleanOptStr(e.accountNumber),
      pfa: cleanOptStr(e.pfa),
      emergency_contact_name: cleanOptStr(e.emergencyContactName),
      emergency_contact_phone: cleanOptStr(e.emergencyContactPhone),
      qualifications: Array.isArray(e.qualifications) ? e.qualifications : [],
      certifications: Array.isArray(e.certifications) ? e.certifications : [],
      custom_field_values: e.customFieldValues || {},
      has_login_account: Boolean(e.hasLoginAccount),
      login_status: cleanStr(e.loginStatus, 'Pending Activation'),
      login_username: cleanOptStr(e.loginUsername),
      login_email: cleanOptStr(e.loginEmail),
      login_role: cleanOptStr(e.loginRole),
      last_login_at: cleanTimestamp(e.lastLoginAt),
      account_created_at: cleanTimestamp(e.accountCreatedAt)
    }))
  },
  customers: {
    tableName: 'customers',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((cu) => ({
      id: cu.id,
      company_id: cleanFk(cu.companyId ?? activeAuthContext?.companyId),
      customer_code: cleanStr(cu.customerCode, `CUST-${cu.id}`),
      company_name: cleanStr(cu.companyName, 'Client'),
      contact_person: cleanOptStr(cu.contactPerson),
      email: cleanOptStr(cu.email),
      phone: cleanOptStr(cu.phone),
      address: cleanOptStr(cu.address),
      balance: cleanNum(cu.balance, 0),
      status: cleanStr(cu.status, 'active')
    }))
  },
  projects: {
    tableName: 'projects',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((p) => ({
      id: p.id,
      company_id: cleanFk(p.companyId ?? activeAuthContext?.companyId),
      project_number: cleanStr(p.projectNumber, `PRJ-${p.id}`),
      name: cleanStr(p.name, 'Construction Project'),
      client_id: cleanFk(p.clientId),
      client_name: cleanStr(p.clientName, 'Client'),
      client_contact_person: cleanOptStr(p.clientContactPerson),
      client_email: cleanOptStr(p.clientEmail),
      client_phone: cleanOptStr(p.clientPhone),
      client_address: cleanOptStr(p.clientAddress),
      consultant: cleanOptStr(p.consultant),
      project_type: cleanOptStr(p.projectType),
      description: cleanOptStr(p.description),
      contract_value: cleanNum(p.contractValue, 0),
      budget: cleanNum(p.budget, 0),
      spent: cleanNum(p.spent, 0),
      contract_date: cleanDate(p.contractDate),
      start_date: cleanDate(p.startDate) || TODAY(),
      end_date: cleanDate(p.endDate) || TODAY(),
      expected_completion_date: cleanDate(p.expectedCompletionDate),
      actual_completion_date: cleanDate(p.actualCompletionDate),
      site_location: cleanStr(p.siteLocation, 'Project Site'),
      location: cleanOptStr(p.location),
      progress_percent: Math.round(cleanNum(p.progressPercent, 0)),
      status: cleanStr(p.status, 'planned'),
      manager: cleanStr(p.manager, 'Project Manager'),
      assigned_engineers: Array.isArray(p.assignedEngineers) ? p.assignedEngineers : []
    }))
  },
  project_schedules: {
    tableName: 'project_schedule_tasks',
    mapRows: (rows) => rows.map((s) => ({
      id: s.id,
      project_id: s.projectId,
      task_name: cleanStr(s.taskName, 'Schedule Task'),
      start_date: cleanDate(s.startDate) || TODAY(),
      end_date: cleanDate(s.endDate) || TODAY(),
      status: cleanStr(s.status, 'planned'),
      progress_percent: Math.round(cleanNum(s.progressPercent, 0)),
      assigned_to: cleanOptStr(s.assignedTo),
      notes: cleanOptStr(s.notes)
    }))
  },
  project_milestones: {
    tableName: 'project_milestones',
    mapRows: (rows) => rows.map((m) => ({
      id: m.id,
      project_id: m.projectId,
      name: cleanStr(m.name, 'Milestone'),
      due_date: cleanDate(m.dueDate) || TODAY(),
      status: cleanStr(m.status, 'pending'),
      progress_percent: Math.round(cleanNum(m.progressPercent, 0)),
      notes: cleanOptStr(m.notes)
    }))
  },
  project_tasks: {
    tableName: 'project_tasks',
    mapRows: (rows) => rows.map((t) => ({
      id: t.id,
      project_id: t.projectId,
      title: cleanStr(t.title, 'Task'),
      description: cleanOptStr(t.description),
      assigned_to: cleanStr(t.assignedTo, 'Unassigned'),
      assigned_to_id: cleanFk(t.assignedToId),
      start_date: cleanDate(t.startDate),
      due_date: cleanDate(t.dueDate) || TODAY(),
      status: cleanStr(t.status, 'pending'),
      priority: cleanStr(t.priority, 'Medium'),
      progress_percent: Math.round(cleanNum(t.progressPercent, 0))
    }))
  },
  project_budgets: {
    tableName: 'project_budgets',
    mapRows: (rows) => rows.map((b) => ({
      id: b.id,
      project_id: b.projectId,
      budget_name: cleanStr(b.budgetName, 'BOQ Line Item'),
      category: cleanStr(b.category, 'Materials'),
      unit_of_measure: cleanStr(b.unitOfMeasure, 'Units'),
      quantity: cleanNum(b.quantity, 0),
      unit_cost: cleanNum(b.unitCost, 0),
      total_cost: cleanNum(b.totalCost, 0),
      supplier: cleanOptStr(b.supplier),
      notes: cleanOptStr(b.notes),
      status: cleanStr(b.status, 'approved'),
      schedule_task_id: cleanFk(b.scheduleTaskId),
      schedule_task_name: cleanOptStr(b.scheduleTaskName),
      linked_task_id: cleanFk(b.linkedTaskId),
      linked_task_title: cleanOptStr(b.linkedTaskTitle)
    }))
  },
  project_labour_budgets: {
    tableName: 'project_labour_budgets',
    mapRows: (rows) => rows.map((l) => ({
      id: l.id,
      project_id: l.projectId,
      task_name: cleanStr(l.taskName, 'Labour Task'),
      labour_type: cleanStr(l.labourType, 'General Labour'),
      quantity: cleanNum(l.quantity, 0),
      unit_rate: cleanNum(l.unitRate, 0),
      total_cost: cleanNum(l.totalCost, 0),
      notes: cleanOptStr(l.notes)
    }))
  },
  project_material_budgets: {
    tableName: 'project_material_budgets',
    mapRows: (rows) => rows.map((m) => ({
      id: m.id,
      project_id: m.projectId,
      material_name: cleanStr(m.materialName, 'Material'),
      category: cleanStr(m.category, 'Civil Materials'),
      unit: cleanStr(m.unit, 'Units'),
      quantity: cleanNum(m.quantity, 0),
      unit_cost: cleanNum(m.unitCost, 0),
      total_cost: cleanNum(m.totalCost, 0),
      supplier: cleanOptStr(m.supplier)
    }))
  },
  project_staff: {
    tableName: 'project_staff_assignments',
    mapRows: (rows) => rows.map((s) => ({
      id: s.id,
      project_id: s.projectId,
      employee_id: s.employeeId,
      employee_name: cleanStr(s.employeeName, 'Staff Member'),
      role: cleanStr(s.role, 'Site Staff'),
      assigned_date: cleanDate(s.assignedDate) || TODAY(),
      status: cleanStr(s.status, 'Active')
    }))
  },
  project_staff_history: {
    tableName: 'project_staff_history',
    mapRows: (rows) => rows.map((h) => ({
      id: h.id,
      project_id: h.projectId,
      employee_id: cleanFk(h.employeeId),
      employee_name: cleanStr(h.employeeName, 'Staff Member'),
      action: cleanStr(h.action, 'Assigned'),
      role: cleanStr(h.role, 'Site Staff'),
      changed_at: cleanTimestamp(h.changedAt) || new Date().toISOString()
    }))
  },
  resource_transfers: {
    tableName: 'project_resource_transfers',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((tr) => ({
      id: tr.id,
      company_id: cleanFk(tr.companyId ?? activeAuthContext?.companyId),
      transfer_no: cleanStr(tr.transferNo, `TRF-${tr.id}`),
      resource_category: cleanStr(tr.resourceCategory, 'Staff'),
      resource_id: cleanFk(tr.resourceId),
      resource_name: cleanStr(tr.resourceName, 'Resource'),
      resource_identifier: cleanOptStr(tr.resourceIdentifier),
      consultant_company: cleanOptStr(tr.consultantCompany),
      consultant_specialty: cleanOptStr(tr.consultantSpecialty),
      property_condition: cleanOptStr(tr.propertyCondition),
      from_project_id: tr.fromProjectId,
      from_project_name: cleanStr(tr.fromProjectName, 'Origin Site'),
      from_location: cleanOptStr(tr.fromLocation),
      to_project_id: cleanFk(tr.toProjectId),
      to_project_name: cleanStr(tr.toProjectName, 'Destination Site'),
      to_location: cleanOptStr(tr.toLocation),
      transfer_type: cleanStr(tr.transferType, 'Permanent'),
      effective_date: cleanDate(tr.effectiveDate) || TODAY(),
      expected_return_date: cleanDate(tr.expectedReturnDate),
      justification: cleanStr(tr.justification, 'Project allocation requirement'),
      priority: cleanStr(tr.priority, 'Normal'),
      requested_by: cleanStr(tr.requestedBy, 'Project Manager'),
      requested_date: cleanDate(tr.requestedDate) || TODAY(),
      status: cleanStr(tr.status, 'Pending Approval'),
      approved_by: cleanOptStr(tr.approvedBy),
      approval_date: cleanDate(tr.approvalDate),
      rejection_reason: cleanOptStr(tr.rejectionReason),
      handover_notes: cleanOptStr(tr.handoverNotes),
      approval_history: Array.isArray(tr.approvalHistory) ? tr.approvalHistory : []
    }))
  },
  rfis: {
    tableName: 'project_rfis',
    mapRows: (rows) => rows.map((r) => ({
      id: r.id,
      project_id: r.projectId,
      rfi_number: cleanStr(r.rfiNumber, `RFI-${r.id}`),
      subject: cleanStr(r.subject, 'RFI Inquiry'),
      submitted_by: cleanStr(r.submittedBy, 'Site Engineer'),
      from_email: cleanOptStr(r.fromEmail),
      assigned_to: cleanStr(r.assignedTo, 'Consultant'),
      to_email: cleanOptStr(r.toEmail),
      cc_emails: Array.isArray(r.ccEmails) ? r.ccEmails : [],
      drawing_ref: cleanOptStr(r.drawingRef),
      priority: cleanStr(r.priority, 'Normal'),
      due_date: cleanDate(r.dueDate),
      body: cleanOptStr(r.body),
      status: cleanStr(r.status, 'Open'),
      date: cleanDate(r.date) || TODAY(),
      resolution: cleanOptStr(r.resolution),
      replies: Array.isArray(r.replies) ? r.replies : []
    }))
  },
  change_orders: {
    tableName: 'project_change_orders',
    mapRows: (rows) => rows.map((c) => ({
      id: c.id,
      project_id: c.projectId,
      title: cleanStr(c.title, 'Change Order'),
      description: cleanStr(c.description, ''),
      amount: cleanNum(c.amount, 0),
      status: cleanStr(c.status, 'Proposed'),
      requested_date: cleanDate(c.requestedDate) || TODAY()
    }))
  },
  daily_logs: {
    tableName: 'project_daily_logs',
    mapRows: (rows) => rows.map((l) => ({
      id: l.id,
      project_id: l.projectId,
      log_date: cleanDate(l.logDate) || TODAY(),
      weather: cleanStr(l.weather, 'Clear'),
      completed_work: cleanStr(l.completedWork, ''),
      manpower: cleanStr(l.manpower, '0'),
      equipment: cleanStr(l.equipment, 'None'),
      safety_note: cleanOptStr(l.safetyNote),
      workers_on_site: Math.round(cleanNum(l.workersOnSite, 0)),
      safety_incident: Boolean(l.safetyIncident),
      logged_by: cleanStr(l.loggedBy, 'Site Engineer')
    }))
  },
  daily_site_reports: {
    tableName: 'daily_site_reports',
    mapRows: (rows) => rows.map((r) => ({
      id: r.id,
      project_id: r.projectId,
      report_date: cleanDate(r.reportDate) || TODAY(),
      summary: cleanStr(r.summary, ''),
      engineer: cleanStr(r.engineer, 'Site Engineer')
    }))
  },
  delay_logs: {
    tableName: 'project_delay_logs',
    mapRows: (rows) => rows.map((d) => ({
      id: d.id,
      project_id: d.projectId,
      schedule_id: cleanFk(d.scheduleId),
      delay_date: cleanDate(d.delayDate) || TODAY(),
      delay_days: Math.round(cleanNum(d.delayDays, 1)),
      reason: cleanStr(d.reason, 'Site Delay'),
      details: cleanOptStr(d.details)
    }))
  },
  project_delay_notes: {
    tableName: 'project_delay_notes',
    mapRows: (rows) => rows.map((n) => ({
      id: n.id,
      project_id: n.projectId,
      log_date: cleanDate(n.logDate) || TODAY(),
      issue_summary: cleanStr(n.issueSummary, 'Delay Issue'),
      impact: cleanOptStr(n.impact),
      action_taken: cleanOptStr(n.actionTaken),
      status: cleanStr(n.status, 'open')
    }))
  },
  safety_incidents: {
    tableName: 'project_safety_incidents',
    mapRows: (rows) => rows.map((s) => ({
      id: s.id,
      project_id: s.projectId,
      incident_date: cleanDate(s.incidentDate) || TODAY(),
      severity: cleanStr(s.severity, 'Low'),
      description: cleanStr(s.description, ''),
      action_taken: cleanStr(s.actionTaken, ''),
      status: cleanStr(s.status, 'Open')
    }))
  },
  quality_assurance: {
    tableName: 'project_quality_assurance',
    mapRows: (rows) => rows.map((q) => ({
      id: q.id,
      project_id: q.projectId,
      inspection_date: cleanDate(q.inspectionDate) || TODAY(),
      inspector: cleanStr(q.inspector, 'QA Inspector'),
      inspection_scope: cleanStr(q.inspectionScope, 'Structural Inspection'),
      result: cleanStr(q.result, 'Passed'),
      defects_found: cleanOptStr(q.defectsFound),
      corrective_action: cleanOptStr(q.correctiveAction),
      remarks: cleanOptStr(q.remarks)
    }))
  },
  project_invoices: {
    tableName: 'project_invoices',
    mapRows: (rows) => rows.map((i) => ({
      id: i.id,
      project_id: i.projectId,
      invoice_number: cleanStr(i.invoiceNumber, `INV-${i.id}`),
      invoice_date: cleanDate(i.invoiceDate) || TODAY(),
      due_date: cleanDate(i.dueDate) || TODAY(),
      total_amount: cleanNum(i.totalAmount, 0),
      paid_amount: cleanNum(i.paidAmount, 0),
      status: cleanStr(i.status, 'draft'),
      description: cleanOptStr(i.description)
    }))
  },
  documents: {
    tableName: 'project_documents',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((d) => ({
      id: d.id,
      company_id: cleanFk(d.companyId ?? activeAuthContext?.companyId),
      project_id: cleanFk(d.projectId),
      project_name: cleanOptStr(d.projectName),
      title: cleanStr(d.title, 'Document'),
      file_name: cleanStr(d.fileName, 'document.pdf'),
      category: cleanStr(d.category, 'General'),
      upload_date: cleanDate(d.uploadDate) || TODAY(),
      size: cleanStr(d.size, '1 MB'),
      file_type: cleanOptStr(d.fileType),
      file_data: cleanOptStr(d.fileData),
      uploaded_by: cleanOptStr(d.uploadedBy),
      related_type: cleanOptStr(d.relatedType),
      related_id: cleanFk(d.relatedId),
      related_name: cleanOptStr(d.relatedName),
      source_module: cleanOptStr(d.sourceModule),
      reference_number: cleanOptStr(d.referenceNumber),
      confidentiality: cleanStr(d.confidentiality, 'Standard'),
      version: cleanOptStr(d.version),
      status: cleanStr(d.status, 'Approved'),
      description: cleanOptStr(d.description),
      contract_stage: cleanOptStr(d.contractStage)
    }))
  },
  project_activities: {
    tableName: 'project_activities',
    mapRows: (rows) => rows.map((a) => ({
      id: a.id,
      project_id: a.projectId,
      timestamp: cleanStr(a.timestamp, new Date().toISOString()),
      user: cleanStr(a.user, 'System'),
      role: cleanStr(a.role, 'Staff'),
      activity_type: cleanStr(a.activityType, 'Progress Update'),
      description: cleanStr(a.description, '')
    }))
  },
  inventory_categories: {
    tableName: 'inventory_categories',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((cat) => ({
      id: cat.id,
      company_id: cleanFk(cat.companyId ?? activeAuthContext?.companyId),
      name: cleanStr(cat.name, `Category ${cat.id}`),
      description: cleanOptStr(cat.description),
      item_count: Math.round(cleanNum(cat.itemCount, 0))
    }))
  },
  warehouses: {
    tableName: 'warehouses',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((w) => ({
      id: w.id,
      company_id: cleanFk(w.companyId ?? activeAuthContext?.companyId),
      code: cleanStr(w.code, `WH-${w.id}`),
      name: cleanStr(w.name, 'Warehouse'),
      location: cleanStr(w.location, 'Main Yard'),
      store_keeper_id: cleanFk(w.storeKeeperId),
      store_keeper_name: cleanStr(w.storeKeeperName, 'Store Keeper'),
      phone: cleanOptStr(w.phone),
      capacity: cleanOptStr(w.capacity),
      status: cleanStr(w.status, 'active')
    }))
  },
  suppliers: {
    tableName: 'suppliers',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((s) => ({
      id: s.id,
      company_id: cleanFk(s.companyId ?? activeAuthContext?.companyId),
      supplier_code: cleanStr(s.supplierCode, `SUP-${s.id}`),
      company_name: cleanStr(s.companyName, 'Supplier'),
      contact_person: cleanStr(s.contactPerson, 'Representative'),
      email: cleanStr(s.email, `vendor-${s.id}@supplier.internal`),
      phone: cleanStr(s.phone, 'N/A'),
      address: cleanStr(s.address, 'Vendor Address'),
      category: cleanStr(s.category, 'Civil Materials'),
      balance: cleanNum(s.balance, 0),
      tax_id: cleanOptStr(s.taxId),
      bank_details: cleanOptStr(s.bankDetails),
      payment_terms: cleanStr(s.paymentTerms, 'Net 30 Days'),
      status: cleanStr(s.status, 'active')
    }))
  },
  inventory: {
    tableName: 'inventory_items',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((item) => ({
      id: item.id,
      company_id: cleanFk(item.companyId ?? activeAuthContext?.companyId),
      item_code: cleanStr(item.itemCode, `ITEM-${item.id}`),
      name: cleanStr(item.name, 'Inventory Item'),
      category_id: cleanFk(item.categoryId),
      category_name: cleanStr(item.categoryName, 'General'),
      unit: cleanStr(item.unit, 'Units'),
      opening_stock: cleanNum(item.openingStock, 0),
      current_stock: cleanNum(item.currentStock, 0),
      allocated_stock: cleanNum(item.allocatedStock, 0),
      free_stock: cleanNum(item.freeStock ?? item.currentStock, 0),
      min_level: cleanNum(item.minLevel, 10),
      reorder_level: cleanNum(item.reorderLevel ?? item.minLevel, 10),
      cost_price: cleanNum(item.costPrice, 0),
      selling_price: cleanNum(item.sellingPrice, 0),
      warehouse_id: cleanFk(item.warehouseId),
      warehouse_location: cleanStr(item.warehouseLocation, 'Central Warehouse'),
      supplier_id: cleanFk(item.supplierId),
      supplier_name: cleanOptStr(item.supplierName),
      supplier_contact: cleanOptStr(item.supplierContact),
      supplier_phone: cleanOptStr(item.supplierPhone),
      supplier_email: cleanOptStr(item.supplierEmail),
      supplier_address: cleanOptStr(item.supplierAddress),
      status: cleanStr(item.status, 'active'),
      description: cleanOptStr(item.description)
    }))
  },
  inventory_item_changes: {
    tableName: 'inventory_item_changes',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((c) => ({
      id: c.id,
      company_id: cleanFk(c.companyId ?? activeAuthContext?.companyId),
      item_id: cleanFk(c.itemId),
      item_code: cleanStr(c.itemCode, 'ITEM'),
      item_name: cleanStr(c.itemName, 'Item'),
      change_reason: cleanStr(c.changeReason, 'Adjustment'),
      before_data: cleanStr(c.beforeData, '{}'),
      after_data: cleanStr(c.afterData, '{}'),
      changed_by: cleanOptStr(c.changedBy),
      changed_at: cleanStr(c.changedAt, new Date().toISOString())
    }))
  },
  stock_movements: {
    tableName: 'stock_movements',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((m) => ({
      id: m.id,
      company_id: cleanFk(m.companyId ?? activeAuthContext?.companyId),
      reference_number: cleanStr(m.referenceNumber, `MOV-${m.id}`),
      movement_type: cleanStr(m.movementType, 'adjustment'),
      item_id: m.itemId,
      item_code: cleanStr(m.itemCode, 'ITEM'),
      item_name: cleanStr(m.itemName, 'Material'),
      quantity: cleanNum(m.quantity, 0),
      unit: cleanStr(m.unit, 'Units'),
      source: cleanStr(m.source, 'Warehouse'),
      destination: cleanStr(m.destination, 'Site'),
      destination_type: cleanOptStr(m.destinationType),
      recipient_name: cleanOptStr(m.recipientName),
      employee_id: cleanFk(m.employeeId),
      department: cleanOptStr(m.department),
      warehouse_id: cleanFk(m.warehouseId),
      warehouse_name: cleanOptStr(m.warehouseName),
      target_warehouse_id: cleanFk(m.targetWarehouseId),
      target_warehouse_name: cleanOptStr(m.targetWarehouseName),
      project_id: cleanFk(m.projectId),
      project_name: cleanOptStr(m.projectName),
      performed_by: cleanStr(m.performedBy, 'Store Keeper'),
      movement_date: cleanStr(m.movementDate, TODAY()),
      reason: cleanStr(m.reason, 'Inventory Movement'),
      related_document_type: cleanOptStr(m.relatedDocumentType),
      related_document_ref: cleanOptStr(m.relatedDocumentRef),
      status: cleanStr(m.status, 'completed'),
      notes: cleanOptStr(m.notes)
    }))
  },
  dispatch_requests: {
    tableName: 'requisition_dispatch_requests',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((d) => ({
      id: d.id,
      requisition_id: d.requisitionId,
      requisition_no: cleanStr(d.requisitionNo, `REQ-${d.requisitionId}`),
      requisition_item_id: cleanFk(d.requisitionItemId),
      company_id: cleanFk(d.companyId ?? activeAuthContext?.companyId),
      inventory_item_id: cleanFk(d.inventoryItemId),
      item_code: cleanStr(d.itemCode, 'ITEM'),
      item_name: cleanStr(d.itemName, 'Material'),
      quantity: cleanNum(d.quantity, 0),
      unit: cleanStr(d.unit, 'Units'),
      source_warehouse_id: cleanFk(d.sourceWarehouseId),
      source_warehouse_name: cleanStr(d.sourceWarehouseName, 'Central Warehouse'),
      destination_project_id: cleanFk(d.destinationProjectId),
      destination_project_name: cleanStr(d.destinationProjectName, 'Site'),
      status: cleanStr(d.status, 'pending'),
      requested_at: cleanStr(d.requestedAt, TODAY()),
      requested_by: cleanStr(d.requestedBy, 'Requester'),
      decided_at: cleanOptStr(d.decidedAt),
      decided_by: cleanOptStr(d.decidedBy),
      dispatch_notes: cleanOptStr(d.dispatchNotes)
    }))
  },
  waybills: {
    tableName: 'waybills',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((w) => ({
      id: w.id,
      company_id: cleanFk(w.companyId ?? activeAuthContext?.companyId),
      waybill_number: cleanStr(w.waybillNumber, `WB-${w.id}`),
      waybill_no: cleanOptStr(w.waybillNo || w.waybillNumber),
      gate_pass_no: cleanOptStr(w.gatePassNo),
      requisition_id: cleanFk(w.requisitionId),
      requisition_no: cleanOptStr(w.requisitionNo),
      dispatch_request_id: cleanFk(w.dispatchRequestId),
      project_id: w.projectId,
      project_name: cleanStr(w.projectName, 'Site'),
      source_warehouse_id: cleanFk(w.sourceWarehouseId),
      source_warehouse_name: cleanStr(w.sourceWarehouseName, 'Central Warehouse'),
      destination_site: cleanStr(w.destinationSite, 'Project Site'),
      carrier_name: cleanStr(w.carrierName, 'Fleet Carrier'),
      vehicle_number: cleanStr(w.vehicleNumber, 'N/A'),
      driver_phone: cleanOptStr(w.driverPhone),
      dispatched_by: cleanStr(w.dispatchedBy, 'Store Keeper'),
      dispatch_date: cleanDate(w.dispatchDate) || TODAY(),
      received_by: cleanOptStr(w.receivedBy),
      received_date: cleanDate(w.receivedDate),
      status: cleanStr(w.status, 'Prepared'),
      items: Array.isArray(w.items) ? w.items : [],
      notes: cleanOptStr(w.notes)
    }))
  },
  purchase_orders: {
    tableName: 'purchase_orders',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((po) => ({
      id: po.id,
      company_id: cleanFk(po.companyId ?? activeAuthContext?.companyId),
      po_number: cleanStr(po.poNumber, `PO-${po.id}`),
      supplier_id: po.supplierId,
      supplier_name: cleanStr(po.supplierName, 'Supplier'),
      supplier_address: cleanOptStr(po.supplierAddress),
      supplier_phone: cleanOptStr(po.supplierPhone),
      project_id: cleanFk(po.projectId),
      project_name: cleanOptStr(po.projectName),
      warehouse_id: cleanFk(po.warehouseId),
      warehouse_name: cleanOptStr(po.warehouseName),
      order_date: cleanDate(po.orderDate) || TODAY(),
      expected_delivery: cleanDate(po.expectedDelivery) || TODAY(),
      status: cleanStr(po.status, 'draft'),
      subtotal: cleanNum(po.subtotal, 0),
      discount_total: cleanNum(po.discountTotal, 0),
      discount_amount: cleanNum(po.discountAmount, 0),
      tax_total: cleanNum(po.taxTotal, 0),
      tax_amount: cleanNum(po.taxAmount, 0),
      total_amount: cleanNum(po.totalAmount, 0),
      payment_terms: cleanStr(po.paymentTerms, 'Net 30 Days'),
      delivery_address: cleanOptStr(po.deliveryAddress),
      approved_by: cleanOptStr(po.approvedBy),
      approval_date: cleanDate(po.approvalDate),
      rejection_reason: cleanOptStr(po.rejectionReason),
      notes: cleanOptStr(po.notes),
      requisition_id: cleanFk(po.requisitionId),
      requisition_no: cleanOptStr(po.requisitionNo),
      approval_history: Array.isArray(po.approvalHistory) ? po.approvalHistory : [],
      messages: Array.isArray(po.messages) ? po.messages : [],
      items: Array.isArray(po.items) ? po.items : [],
      purchase_type: cleanStr(po.purchaseType, 'procurement'),
      service_category: cleanOptStr(po.serviceCategory),
      accounts_status: cleanStr(po.accountsStatus, 'not_submitted'),
      accounts_submitted_by: cleanOptStr(po.accountsSubmittedBy),
      accounts_submitted_at: cleanTimestamp(po.accountsSubmittedAt),
      accounts_reviewed_by: cleanOptStr(po.accountsReviewedBy),
      accounts_reviewed_at: cleanTimestamp(po.accountsReviewedAt),
      accounts_review_notes: cleanOptStr(po.accountsReviewNotes),
      accounts_authorized_by: cleanOptStr(po.accountsAuthorizedBy),
      accounts_authorized_at: cleanTimestamp(po.accountsAuthorizedAt),
      payment_status: cleanStr(po.paymentStatus, 'unpaid'),
      total_paid_amount: cleanNum(po.totalPaidAmount, 0)
    }))
  },
  goods_received_notes: {
    tableName: 'goods_received_notes',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((g) => ({
      id: g.id,
      company_id: cleanFk(g.companyId ?? activeAuthContext?.companyId),
      grn_number: cleanStr(g.grnNumber, `GRN-${g.id}`),
      purchase_order_id: cleanFk(g.purchaseOrderId),
      po_number: cleanStr(g.poNumber, 'N/A'),
      supplier_id: cleanFk(g.supplierId),
      supplier_name: cleanStr(g.supplierName, 'Supplier'),
      warehouse_id: cleanFk(g.warehouseId),
      warehouse_name: cleanStr(g.warehouseName, 'Central Warehouse'),
      received_date: cleanDate(g.receivedDate) || TODAY(),
      received_by: cleanStr(g.receivedBy, 'Store Keeper'),
      inspected_by: cleanOptStr(g.inspectedBy),
      vendor_delivery_note: cleanOptStr(g.vendorDeliveryNote),
      waybill_ref: cleanOptStr(g.waybillRef),
      vehicle_number: cleanOptStr(g.vehicleNumber),
      status: cleanStr(g.status, 'inspected_received'),
      qc_inspection_status: cleanStr(g.qcInspectionStatus, 'Passed'),
      remarks: cleanOptStr(g.remarks),
      items: Array.isArray(g.items) ? g.items : [],
      total_received_value: cleanNum(g.totalReceivedValue ?? g.totalValueReceived, 0)
    }))
  },
  supplier_invoices: {
    tableName: 'supplier_invoices',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((inv) => ({
      id: inv.id,
      company_id: cleanFk(inv.companyId ?? activeAuthContext?.companyId),
      invoice_number: cleanStr(inv.invoiceNumber, `SINV-${inv.id}`),
      supplier_id: cleanFk(inv.supplierId),
      supplier_name: cleanStr(inv.supplierName, 'Supplier'),
      invoice_date: cleanDate(inv.invoiceDate) || TODAY(),
      due_date: cleanDate(inv.dueDate),
      amount: cleanNum(inv.amount, 0),
      currency: cleanStr(inv.currency, '₦'),
      purchase_order_id: cleanFk(inv.purchaseOrderId),
      po_number: cleanOptStr(inv.poNumber),
      goods_received_note_id: cleanFk(inv.goodsReceivedNoteId),
      grn_number: cleanOptStr(inv.grnNumber),
      status: cleanStr(inv.status, 'Pending Verification'),
      uploaded_by: cleanStr(inv.uploadedBy, 'Procurement'),
      upload_date: cleanDate(inv.uploadDate) || TODAY(),
      file_name: cleanOptStr(inv.fileName),
      notes: cleanOptStr(inv.notes),
      verified_match: Boolean(inv.verifiedMatch)
    }))
  },
  equipment: {
    tableName: 'equipment',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((eq) => ({
      id: eq.id,
      company_id: cleanFk(eq.companyId ?? activeAuthContext?.companyId),
      equipment_code: cleanStr(eq.equipmentCode, `EQP-${eq.id}`),
      name: cleanStr(eq.name, 'Plant Equipment'),
      type: cleanStr(eq.type, 'General Plant'),
      status: cleanStr(eq.status, 'available'),
      project_id: cleanFk(eq.projectId),
      project_name: cleanOptStr(eq.projectName),
      operator_name: cleanOptStr(eq.operatorName),
      hourly_rate: cleanNum(eq.hourlyRate, 0),
      serial_number: cleanOptStr(eq.serialNumber),
      purchase_date: cleanDate(eq.purchaseDate)
    }))
  },
  vehicles: {
    tableName: 'vehicles',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((v) => ({
      id: v.id,
      company_id: cleanFk(v.companyId ?? activeAuthContext?.companyId),
      vehicle_code: cleanStr(v.vehicleCode, `VEH-${v.id}`),
      plate_number: cleanStr(v.plateNumber, `PLT-${v.id}`),
      model: cleanStr(v.model, 'Commercial Vehicle'),
      type: cleanStr(v.type, 'Site Pickup 4x4'),
      status: cleanStr(v.status, 'active'),
      driver_name: cleanOptStr(v.driverName),
      current_odometer: cleanNum(v.currentOdometer, 0),
      fuel_capacity_liters: cleanNum(v.fuelCapacityLiters, 0),
      last_service_date: cleanDate(v.lastServiceDate)
    }))
  },
  maintenance_records: {
    tableName: 'maintenance_records',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((m) => ({
      id: m.id,
      company_id: cleanFk(m.companyId ?? activeAuthContext?.companyId),
      asset_type: cleanStr(m.assetType, 'Equipment'),
      asset_id: m.assetId,
      asset_name: cleanStr(m.assetName, 'Asset'),
      asset_code: cleanStr(m.assetCode, 'AST'),
      maintenance_date: cleanDate(m.maintenanceDate) || TODAY(),
      description: cleanStr(m.description, 'Scheduled Maintenance'),
      cost: cleanNum(m.cost, 0),
      performed_by: cleanStr(m.performedBy, 'Workshop Technician'),
      parts_replaced: cleanOptStr(m.partsReplaced),
      next_service_date: cleanDate(m.nextServiceDate),
      status: cleanStr(m.status, 'completed'),
      supplier_id: cleanFk(m.supplierId),
      vendor_name: cleanOptStr(m.vendorName),
      invoice_reference: cleanOptStr(m.invoiceReference),
      payment_status: cleanStr(m.paymentStatus, 'unpaid'),
      total_paid_amount: cleanNum(m.totalPaidAmount, 0)
    }))
  },
  fuel_consumptions: {
    tableName: 'fuel_consumptions',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((f) => ({
      id: f.id,
      company_id: cleanFk(f.companyId ?? activeAuthContext?.companyId),
      asset_type: cleanOptStr(f.assetType),
      asset_id: cleanFk(f.assetId),
      asset_code: cleanOptStr(f.assetCode),
      asset_name: cleanOptStr(f.assetName),
      equipment_category: cleanOptStr(f.equipmentCategory),
      vehicle_id: cleanFk(f.vehicleId),
      vehicle_code: cleanOptStr(f.vehicleCode),
      plate_number: cleanOptStr(f.plateNumber),
      fuel_date: cleanDate(f.fuelDate) || TODAY(),
      fuel_time: cleanOptStr(f.fuelTime),
      fuel_type: cleanOptStr(f.fuelType),
      liters: cleanNum(f.liters, 0),
      unit: cleanStr(f.unit, 'Litres'),
      cost: cleanNum(f.cost, 0),
      currency: cleanStr(f.currency, '₦'),
      odometer_km: f.odometerKm !== undefined && f.odometerKm !== null ? cleanNum(f.odometerKm, 0) : null,
      meter_type: cleanOptStr(f.meterType),
      meter_reading: f.meterReading !== undefined && f.meterReading !== null ? cleanNum(f.meterReading, 0) : null,
      driver_name: cleanOptStr(f.driverName),
      recorded_by: cleanOptStr(f.recordedBy),
      fuel_station: cleanOptStr(f.fuelStation),
      supplier_or_source: cleanOptStr(f.supplierOrSource),
      project_id: cleanFk(f.projectId),
      project_name: cleanOptStr(f.projectName),
      receipt_number: cleanOptStr(f.receiptNumber),
      notes: cleanOptStr(f.notes)
    }))
  },
  mix_designs: {
    tableName: 'rmc_mix_designs',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((m) => ({
      id: m.id,
      company_id: cleanFk(m.companyId ?? activeAuthContext?.companyId),
      code: cleanStr(m.code, `MIX-${m.id}`),
      grade: cleanStr(m.grade, 'C25'),
      slump_target: cleanStr(m.slumpTarget, '100mm'),
      cement_kg: cleanNum(m.cementKg, 0),
      water_litres: cleanNum(m.waterLitres, 0),
      fine_aggregate_kg: cleanNum(m.fineAggregateKg, 0),
      coarse_aggregate_kg: cleanNum(m.coarseAggregateKg, 0),
      admixture_litres: cleanNum(m.admixtureLitres, 0),
      target_28_day_strength: cleanStr(m.target28DayStrength, '25 MPa')
    }))
  },
  batch_records: {
    tableName: 'rmc_batch_records',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((b) => ({
      id: b.id,
      company_id: cleanFk(b.companyId ?? activeAuthContext?.companyId),
      ticket_no: cleanStr(b.ticketNo, `TKT-${b.id}`),
      mix_design_code: cleanStr(b.mixDesignCode, 'C25'),
      truck_no: cleanStr(b.truckNo, 'TRK-01'),
      volume_cu_m: cleanNum(b.volumeCuM, 0),
      client_project: cleanStr(b.clientProject, 'Project Site'),
      batch_time: cleanStr(b.batchTime, new Date().toISOString()),
      slump_measured: cleanStr(b.slumpMeasured, '100mm'),
      status: cleanStr(b.status, 'Dispatched')
    }))
  },
  quality_inspections: {
    tableName: 'rmc_quality_inspections',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((q) => ({
      id: q.id,
      company_id: cleanFk(q.companyId ?? activeAuthContext?.companyId),
      batch_ticket_no: cleanStr(q.batchTicketNo, 'TKT-01'),
      inspection_date: cleanDate(q.inspectionDate) || TODAY(),
      slump_mm: Math.round(cleanNum(q.slumpMm, 100)),
      cylinder_7_day_strength: cleanStr(q.cylinder7DayStrength, '18 MPa'),
      cylinder_28_day_strength: cleanStr(q.cylinder28DayStrength, '26 MPa'),
      passed: Boolean(q.passed),
      notes: cleanOptStr(q.notes)
    }))
  },
  contracts: {
    tableName: 'contracts',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((c) => ({
      id: c.id,
      company_id: cleanFk(c.companyId ?? activeAuthContext?.companyId),
      contract_number: cleanStr(c.contractNumber, `CON-${c.id}`),
      title: cleanStr(c.title, 'Contract Agreement'),
      client_name: cleanStr(c.clientName, 'Client'),
      contractor_name: cleanOptStr(c.contractorName),
      procurement_route: cleanStr(c.procurementRoute, 'Competitive Tendering'),
      status: cleanStr(c.status, 'tendering'),
      current_stage: cleanOptStr(c.currentStage),
      estimated_value: cleanNum(c.estimatedValue, 0),
      awarded_value: cleanNum(c.awardedValue, 0),
      bid_deadline: cleanDate(c.bidDeadline),
      award_date: cleanDate(c.awardDate),
      commencement_date: cleanDate(c.commencementDate),
      completion_date: cleanDate(c.completionDate),
      description: cleanOptStr(c.description)
    }))
  },
  contract_events: {
    tableName: 'contract_events',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((ev) => ({
      id: ev.id,
      company_id: cleanFk(ev.companyId ?? activeAuthContext?.companyId),
      contract_id: ev.contractId,
      event_type: cleanStr(ev.eventType, 'Instruction'),
      stage: cleanOptStr(ev.stage),
      event_date: cleanDate(ev.eventDate) || TODAY(),
      notes: cleanStr(ev.notes, ''),
      supporting_document_id: cleanFk(ev.supportingDocumentId),
      supporting_document_name: cleanOptStr(ev.supportingDocumentName)
    }))
  },
  accounts_ledger: {
    tableName: 'accounts_ledger',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((a) => ({
      id: a.id,
      company_id: cleanFk(a.companyId ?? activeAuthContext?.companyId),
      account_code: cleanStr(a.accountCode, `ACC-${a.id}`),
      name: cleanStr(a.name, 'Account'),
      type: cleanStr(a.type, 'Asset'),
      balance: cleanNum(a.balance, 0)
    }))
  },
  attendance: {
    tableName: 'attendance_records',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((a) => ({
      id: a.id,
      company_id: cleanFk(a.companyId ?? activeAuthContext?.companyId),
      employee_id: a.employeeId,
      employee_name: cleanStr(a.employeeName, 'Staff'),
      employee_code: cleanStr(a.employeeCode, 'EMP'),
      department: cleanStr(a.department, 'Operations'),
      attendance_date: cleanDate(a.attendanceDate) || TODAY(),
      check_in: cleanOptStr(a.checkIn),
      check_out: cleanOptStr(a.checkOut),
      status: cleanStr(a.status, 'present'),
      hours_worked: cleanNum(a.hoursWorked, 0),
      correction_requested: Boolean(a.correctionRequested),
      correction_reason: cleanOptStr(a.correctionReason),
      correction_status: cleanOptStr(a.correctionStatus),
      notes: cleanOptStr(a.notes)
    }))
  },
  leaves: {
    tableName: 'leaves',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((l) => ({
      id: l.id,
      company_id: cleanFk(l.companyId ?? activeAuthContext?.companyId),
      employee_id: l.employeeId,
      employee_name: cleanStr(l.employeeName, 'Staff'),
      employee_code: cleanStr(l.employeeCode, 'EMP'),
      department: cleanStr(l.department, 'Operations'),
      leave_type: cleanStr(l.leaveType, 'Annual Leave'),
      start_date: cleanDate(l.startDate) || TODAY(),
      end_date: cleanDate(l.endDate) || TODAY(),
      days_count: Math.round(cleanNum(l.daysCount, 1)),
      paid_days: Math.round(cleanNum(l.paidDays, 0)),
      unpaid_days: Math.round(cleanNum(l.unpaidDays, 0)),
      leave_year: Math.round(cleanNum(l.leaveYear, new Date().getFullYear())),
      reason: cleanStr(l.reason, 'Leave request'),
      status: cleanStr(l.status, 'Pending'),
      approved_by: cleanOptStr(l.approvedBy),
      approval_date: cleanDate(l.approvalDate),
      rejection_reason: cleanOptStr(l.rejectionReason),
      comments: cleanOptStr(l.comments)
    }))
  },
  leave_balances: {
    tableName: 'leave_balances',
    pkField: 'employee_id',
    onConflict: 'employee_id',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((b) => ({
      company_id: cleanFk(b.companyId ?? activeAuthContext?.companyId),
      employee_id: b.employeeId,
      leave_year: Math.round(cleanNum(b.leaveYear, new Date().getFullYear())),
      leave_unit: cleanStr(b.leaveUnit, 'working_days'),
      annual_allocated: Math.round(cleanNum(b.annualAllocated, 20)),
      annual_used: Math.round(cleanNum(b.annualUsed, 0)),
      annual_remaining: Math.round(cleanNum(b.annualRemaining, 20)),
      sick_allocated: Math.round(cleanNum(b.sickAllocated, 10)),
      sick_used: Math.round(cleanNum(b.sickUsed, 0)),
      sick_remaining: Math.round(cleanNum(b.sickRemaining, 10)),
      casual_allocated: Math.round(cleanNum(b.casualAllocated, 5)),
      casual_used: Math.round(cleanNum(b.casualUsed, 0)),
      casual_remaining: Math.round(cleanNum(b.casualRemaining, 5))
    }))
  },
  job_vacancies: {
    tableName: 'job_vacancies',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((v) => ({
      id: v.id,
      company_id: cleanFk(v.companyId ?? activeAuthContext?.companyId),
      title: cleanStr(v.title, 'Position'),
      department: cleanStr(v.department, 'Engineering'),
      openings: Math.round(cleanNum(v.openings, 1)),
      experience_level: cleanOptStr(v.experienceLevel),
      employment_type: cleanStr(v.employmentType, 'Full-Time'),
      location: cleanOptStr(v.location),
      salary_range: cleanOptStr(v.salaryRange),
      status: cleanStr(v.status, 'Active'),
      posted_date: cleanDate(v.postedDate) || TODAY(),
      closing_date: cleanDate(v.closingDate) || TODAY(),
      description: cleanOptStr(v.description)
    }))
  },
  recruitment_applications: {
    tableName: 'recruitment_applications',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((r) => ({
      id: r.id,
      company_id: cleanFk(r.companyId ?? activeAuthContext?.companyId),
      applicant_name: cleanStr(r.applicantName, 'Applicant'),
      email: cleanStr(r.email, 'applicant@example.com'),
      phone: cleanStr(r.phone, 'N/A'),
      position: cleanStr(r.position, 'Applicant'),
      department: cleanStr(r.department, 'Engineering'),
      experience_years: Math.round(cleanNum(r.experienceYears, 0)),
      status: cleanStr(r.status, 'applied'),
      applied_date: cleanDate(r.appliedDate) || TODAY(),
      resume_file_name: cleanOptStr(r.resumeFileName),
      interview_date: cleanDate(r.interviewDate),
      interviewer: cleanOptStr(r.interviewer),
      rating: r.rating !== undefined && r.rating !== null ? Math.round(cleanNum(r.rating, 0)) : null,
      notes: cleanOptStr(r.notes),
      rejection_reason: cleanOptStr(r.rejectionReason)
    }))
  },
  salary_advances: {
    tableName: 'salary_advances',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((a) => ({
      id: a.id,
      company_id: cleanFk(a.companyId ?? activeAuthContext?.companyId),
      employee_id: a.employeeId,
      employee_name: cleanStr(a.employeeName, 'Staff'),
      amount: cleanNum(a.amount, 0),
      reason: cleanStr(a.reason, 'Salary advance'),
      request_date: cleanDate(a.requestDate) || TODAY(),
      status: cleanStr(a.status, 'Pending'),
      deduction_month: cleanStr(a.deductionMonth, TODAY().slice(0, 7))
    }))
  },
  employee_loans: {
    tableName: 'employee_loans',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((l) => ({
      id: l.id,
      company_id: cleanFk(l.companyId ?? activeAuthContext?.companyId),
      employee_id: l.employeeId,
      employee_name: cleanStr(l.employeeName, 'Staff'),
      total_amount: cleanNum(l.totalAmount, 0),
      monthly_deduction: cleanNum(l.monthlyDeduction, 0),
      repaid_amount: cleanNum(l.repaidAmount, 0),
      status: cleanStr(l.status, 'Active'),
      start_date: cleanDate(l.startDate) || TODAY(),
      loan_application_id: cleanFk(l.loanApplicationId),
      application_no: cleanOptStr(l.applicationNo),
      purpose: cleanOptStr(l.purpose),
      repayment_months: l.repaymentMonths !== undefined ? Math.round(cleanNum(l.repaymentMonths, 0)) : null,
      approved_by: cleanOptStr(l.approvedBy),
      approved_at: cleanTimestamp(l.approvedAt)
    }))
  },
  loan_approval_stages: {
    tableName: 'loan_approval_stages',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((s) => ({
      id: s.id,
      company_id: cleanFk(s.companyId ?? activeAuthContext?.companyId),
      stage_order: Math.max(1, Math.round(cleanNum(s.stageOrder, 1))),
      stage_name: cleanStr(s.stageName, 'Approval Stage'),
      approver_role: cleanStr(s.approverRole, 'HR Manager'),
      approver_user_id: cleanFk(s.approverUserId),
      approver_name: cleanOptStr(s.approverName),
      min_amount: cleanNum(s.minAmount, 0),
      max_amount: s.maxAmount !== undefined && s.maxAmount !== null ? cleanNum(s.maxAmount, 0) : null,
      is_active: s.isActive !== false,
      requires_comment: Boolean(s.requiresComment),
      description: cleanOptStr(s.description)
    }))
  },
  staff_loan_applications: {
    tableName: 'staff_loan_applications',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((a) => ({
      id: a.id,
      company_id: cleanFk(a.companyId ?? activeAuthContext?.companyId),
      application_no: cleanStr(a.applicationNo, `LN-${a.id}`),
      employee_id: a.employeeId,
      employee_code: cleanOptStr(a.employeeCode),
      employee_name: cleanStr(a.employeeName, 'Staff'),
      department: cleanOptStr(a.department),
      applicant_user_id: cleanFk(a.applicantUserId),
      requested_amount: cleanNum(a.requestedAmount, 0),
      purpose: cleanStr(a.purpose, 'Staff Loan'),
      repayment_months: Math.max(1, Math.round(cleanNum(a.repaymentMonths, 1))),
      monthly_installment: cleanNum(a.monthlyInstallment, 0),
      proposed_start_date: cleanDate(a.proposedStartDate) || TODAY(),
      status: cleanStr(a.status, 'Submitted'),
      current_stage_order: a.currentStageOrder !== undefined && a.currentStageOrder !== null ? Math.round(cleanNum(a.currentStageOrder, 1)) : null,
      current_stage_name: cleanOptStr(a.currentStageName),
      current_approver_role: cleanOptStr(a.currentApproverRole),
      current_approver_user_id: cleanFk(a.currentApproverUserId),
      total_stages: Math.max(1, Math.round(cleanNum(a.totalStages, 1))),
      attachments: Array.isArray(a.attachments) ? a.attachments : [],
      approval_history: Array.isArray(a.approvalHistory) ? a.approvalHistory : [],
      info_request_note: cleanOptStr(a.infoRequestNote),
      info_response_note: cleanOptStr(a.infoResponseNote),
      linked_loan_id: cleanFk(a.linkedLoanId),
      final_approved_by: cleanOptStr(a.finalApprovedBy),
      final_approved_at: cleanTimestamp(a.finalApprovedAt),
      rejection_reason: cleanOptStr(a.rejectionReason)
    }))
  },
  payment_vouchers: {
    tableName: 'payment_vouchers',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((v) => ({
      id: v.id,
      company_id: cleanFk(v.companyId ?? activeAuthContext?.companyId),
      voucher_number: cleanStr(v.voucherNumber, `PV-${v.id}`),
      voucher_type: cleanStr(v.voucherType, 'procurement'),
      supplier_id: cleanFk(v.supplierId),
      vendor_name: cleanStr(v.vendorName, 'Vendor'),
      vendor_contact: cleanOptStr(v.vendorContact),
      vendor_bank_details: cleanOptStr(v.vendorBankDetails),
      purchase_order_id: cleanFk(v.purchaseOrderId),
      po_number: cleanOptStr(v.poNumber),
      goods_received_note_id: cleanFk(v.goodsReceivedNoteId),
      grn_number: cleanOptStr(v.grnNumber),
      supplier_invoice_id: cleanFk(v.supplierInvoiceId),
      invoice_number: cleanOptStr(v.invoiceNumber),
      maintenance_record_id: cleanFk(v.maintenanceRecordId),
      service_reference: cleanOptStr(v.serviceReference),
      service_category: cleanOptStr(v.serviceCategory),
      project_id: cleanFk(v.projectId),
      project_name: cleanOptStr(v.projectName),
      payment_purpose: cleanStr(v.paymentPurpose, 'Vendor Payment'),
      amount: cleanNum(v.amount, 0),
      currency: cleanStr(v.currency, '₦'),
      voucher_date: cleanDate(v.voucherDate) || TODAY(),
      payment_date: cleanDate(v.paymentDate),
      payment_method: cleanStr(v.paymentMethod, 'Bank Transfer'),
      reference_number: cleanOptStr(v.referenceNumber),
      status: cleanStr(v.status, 'Prepared'),
      prepared_by: cleanStr(v.preparedBy, 'Accounts'),
      prepared_by_role: cleanOptStr(v.preparedByRole),
      prepared_at: cleanTimestamp(v.preparedAt),
      reviewed_by: cleanOptStr(v.reviewedBy),
      reviewed_by_role: cleanOptStr(v.reviewedByRole),
      reviewed_at: cleanTimestamp(v.reviewedAt),
      review_notes: cleanOptStr(v.reviewNotes),
      approved_by: cleanOptStr(v.approvedBy),
      approved_by_role: cleanOptStr(v.approvedByRole),
      approved_at: cleanTimestamp(v.approvedAt),
      approval_notes: cleanOptStr(v.approvalNotes),
      paid_by: cleanOptStr(v.paidBy),
      paid_by_role: cleanOptStr(v.paidByRole),
      paid_at: cleanTimestamp(v.paidAt),
      payment_notes: cleanOptStr(v.paymentNotes),
      rejection_reason: cleanOptStr(v.rejectionReason),
      attachments: Array.isArray(v.attachments) ? v.attachments : [],
      audit_trail: Array.isArray(v.auditTrail) ? v.auditTrail : []
    }))
  },
  loan_payments: {
    tableName: 'loan_payments',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((p) => ({
      id: String(p.id),
      company_id: cleanFk(p.companyId ?? activeAuthContext?.companyId),
      loan_id: cleanFk(p.loanId),
      advance_id: cleanFk(p.advanceId),
      type: cleanStr(p.type, 'loan_repayment'),
      employee_id: p.employeeId,
      employee_name: cleanStr(p.employeeName, 'Staff'),
      payment_date: cleanDate(p.paymentDate) || TODAY(),
      amount: cleanNum(p.amount, 0),
      payment_method: cleanStr(p.paymentMethod, 'Payroll Deduction'),
      reference_number: cleanStr(p.referenceNumber, `PAY-${p.id}`),
      remaining_balance_after: cleanNum(p.remainingBalanceAfter, 0),
      recorded_by: cleanStr(p.recordedBy, 'Finance'),
      notes: cleanOptStr(p.notes)
    }))
  },
  payroll_runs: {
    tableName: 'payroll_runs',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((r) => ({
      id: r.id,
      company_id: cleanFk(r.companyId ?? activeAuthContext?.companyId),
      month_year: cleanStr(r.monthYear, TODAY().slice(0, 7)),
      total_gross: cleanNum(r.totalGross, 0),
      total_deductions: cleanNum(r.totalDeductions, 0),
      total_net: cleanNum(r.totalNet, 0),
      employee_count: Math.round(cleanNum(r.employeeCount, 0)),
      processed_date: cleanDate(r.processedDate) || TODAY(),
      status: cleanStr(r.status, 'Draft')
    }))
  },
  payslips: {
    tableName: 'payslips',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((p) => ({
      id: p.id,
      company_id: cleanFk(p.companyId ?? activeAuthContext?.companyId),
      payroll_run_id: p.payrollRunId,
      employee_id: p.employeeId,
      employee_name: cleanStr(p.employeeName, 'Staff'),
      employee_code: cleanStr(p.employeeCode, 'EMP'),
      department: cleanStr(p.department, 'Operations'),
      basic_salary: cleanNum(p.basicSalary, 0),
      allowances: cleanNum(p.allowances, 0),
      gross_pay: cleanNum(p.grossPay, 0),
      tax: cleanNum(p.tax, 0),
      pension: cleanNum(p.pension, 0),
      loan_deduction: cleanNum(p.loanDeduction, 0),
      total_deductions: cleanNum(p.totalDeductions, 0),
      net_pay: cleanNum(p.netPay, 0),
      sent_to_portal: Boolean(p.sentToPortal),
      item_breakdown: Array.isArray(p.itemBreakdown) ? p.itemBreakdown : []
    }))
  },
  chat_messages: {
    tableName: 'chat_messages',
    hasCompanyId: true,
    mapRows: (rows) => rows.map((m) => ({
      id: m.id,
      company_id: cleanFk(m.companyId ?? activeAuthContext?.companyId),
      channel_id: cleanStr(m.channelId, 'general'),
      sender: cleanStr(m.sender, 'User'),
      role: cleanStr(m.role, 'Staff'),
      message: cleanStr(m.message, ''),
      timestamp: cleanStr(m.timestamp, new Date().toISOString()),
      attachment_name: cleanOptStr(m.attachmentName),
      attachment_type: cleanOptStr(m.attachmentType),
      attachment_size: cleanOptStr(m.attachmentSize)
    }))
  },
  audit_logs: {
    tableName: 'audit_logs',
    hasCompanyId: true,
    allowAuditAppend: true,
    mapRows: (rows) => rows.map((l) => ({
      id: l.id,
      company_id: cleanFk(l.companyId ?? activeAuthContext?.companyId),
      user_id: cleanFk(l.userId),
      user_name: cleanStr(l.userName, 'System'),
      user_role: cleanStr(l.userRole, 'Staff'),
      action: cleanStr(l.action, 'Action'),
      module: cleanStr(l.module, 'ERP'),
      details: cleanStr(l.details, ''),
      ip_address: cleanOptStr(l.ipAddress),
      created_at: cleanStr(l.createdAt, new Date().toISOString())
    }))
  },
  system_logs: {
    tableName: 'system_logs',
    hasCompanyId: true,
    allowAuditAppend: true,
    mapRows: (rows) => rows.map((s) => ({
      id: s.id,
      company_id: cleanFk(s.companyId ?? activeAuthContext?.companyId),
      log_type: cleanStr(s.logType, 'info'),
      module: cleanStr(s.module, 'System'),
      message: cleanStr(s.message, s.description || s.action || 'Event'),
      action: cleanOptStr(s.action),
      description: cleanOptStr(s.description),
      severity: cleanOptStr(s.severity),
      user: cleanOptStr(s.user),
      created_at: cleanStr(s.createdAt, new Date().toISOString())
    }))
  },
  auth_audit_logs: {
    tableName: 'auth_session_logs',
    hasCompanyId: true,
    allowAuditAppend: true,
    mapRows: (rows) => rows.map((l) => ({
      id: l.id,
      company_id: cleanFk(l.companyId ?? activeAuthContext?.companyId),
      user_id: cleanFk(l.userId),
      user_email: cleanOptStr(l.userEmail),
      user_name: cleanOptStr(l.userName),
      user_role: cleanOptStr(l.userRole),
      event_type: cleanStr(l.eventType, 'successful_login'),
      timestamp: cleanStr(l.timestamp, new Date().toISOString()),
      session_id: cleanStr(l.sessionId, `sess-${l.id}`),
      ip_address: cleanOptStr(l.ipAddress),
      device_info: cleanOptStr(l.deviceInfo),
      failure_reason: cleanOptStr(l.failureReason),
      status: cleanStr(l.status, 'Success'),
      notes: cleanOptStr(l.notes)
    }))
  }
};

function mapRequisitionRows(requisitions: any[]) {
  const reqPayload = requisitions.map((r) => ({
    id: r.id,
    requisition_no: cleanStr(r.requisitionNo, `REQ-${r.id}`),
    company_id: cleanFk(r.companyId ?? activeAuthContext?.companyId),
    project_id: r.projectId,
    project_name: cleanStr(r.projectName, 'Project'),
    requested_by: cleanStr(r.requestedBy, 'Requester'),
    department: cleanStr(r.department, 'Operations'),
    requisition_date: cleanDate(r.requisitionDate) || TODAY(),
    priority: cleanStr(r.priority, 'Normal'),
    status: cleanStr(r.status, 'Pending Review'),
    title: cleanStr(r.title, 'Site Requisition'),
    trade: cleanOptStr(r.trade),
    supplier: cleanOptStr(r.supplier),
    supplier_address: cleanOptStr(r.supplierAddress),
    supplier_contact: cleanOptStr(r.supplierContact),
    supplier_phone: cleanOptStr(r.supplierPhone),
    description: cleanOptStr(r.description),
    total_estimated_amount: r.totalEstimatedAmount !== undefined ? cleanNum(r.totalEstimatedAmount, 0) : null,
    approved_by: cleanOptStr(r.approvedBy),
    approval_date: cleanDate(r.approvalDate),
    rejection_reason: cleanOptStr(r.rejectionReason),
    flag_reason: cleanOptStr(r.flagReason),
    flagged_by: cleanOptStr(r.flaggedBy),
    flagged_date: cleanTimestamp(r.flaggedDate),
    approver_ids: Array.isArray(r.approverIds) ? r.approverIds : [],
    approvers: Array.isArray(r.approvers) ? r.approvers : [],
    chat_channel_id: cleanOptStr(r.chatChannelId),
    attachments: Array.isArray(r.attachments) ? r.attachments : [],
    dispatch_note: cleanOptStr(r.dispatchNote),
    doc_reference: cleanOptStr(r.docReference),
    revision_number: cleanOptStr(r.revisionNumber),
    required_by_date: cleanDate(r.requiredByDate),
    justification: cleanOptStr(r.justification),
    approval_stage: cleanOptStr(r.approvalStage),
    stage_signatures: Array.isArray(r.stageSignatures) ? r.stageSignatures : [],
    purchase_order_id: cleanFk(r.purchaseOrderId),
    purchase_order_no: cleanOptStr(r.purchaseOrderNo),
    remarks: cleanOptStr(r.remarks)
  }));

  const itemPayload = requisitions.flatMap((r) =>
    (r.items || []).map((it: any, idx: number) => ({
      id: Number.isFinite(Number(it.id)) && Number(it.id) > 0 ? Number(it.id) : r.id * 1000 + idx + 1,
      requisition_id: r.id,
      inventory_item_id: cleanFk(it.inventoryItemId),
      item_code: cleanOptStr(it.itemCode),
      item_name: cleanStr(it.itemName, 'Item'),
      item_type: cleanStr(it.itemType, 'material'),
      description: cleanOptStr(it.description),
      unit: cleanStr(it.unit, 'Units'),
      quantity_required: cleanNum(it.quantityRequired, 0),
      quantity_in_stock: cleanNum(it.quantityInStock, 0),
      quantity_to_purchase: cleanNum(it.quantityToPurchase, 0),
      quantity_approved: cleanNum(it.quantityApproved, 0),
      quantity_dispatched: cleanNum(it.quantityDispatched, 0),
      price: it.price !== undefined && it.price !== null ? cleanNum(it.price, 0) : null,
      value: it.value !== undefined && it.value !== null ? cleanNum(it.value, 0) : null,
      is_custom_item: Boolean(it.isCustomItem),
      status: cleanStr(it.status, 'pending')
    }))
  );

  const historyPayload = requisitions.flatMap((r) =>
    (r.approvalHistory || []).map((h: any, idx: number) => ({
      id: Number.isFinite(Number(h.id)) && Number(h.id) > 0 ? Number(h.id) : r.id * 10000 + idx + 1,
      requisition_id: r.id,
      level: cleanStr(h.level, 'Review'),
      action: cleanStr(h.action, 'Submitted'),
      actor_name: cleanStr(h.actorName, 'System'),
      actor_role: cleanStr(h.actorRole, 'Staff'),
      comments: cleanOptStr(h.comments),
      timestamp: cleanTimestamp(h.timestamp) || new Date().toISOString()
    }))
  );

  const messagePayload = requisitions.flatMap((r) =>
    (r.messages || []).map((m: any, idx: number) => ({
      id: Number.isFinite(Number(m.id)) && Number(m.id) > 0 ? Number(m.id) : r.id * 10000 + idx + 1,
      requisition_id: r.id,
      user_name: cleanStr(m.userName, 'User'),
      role: cleanStr(m.role, 'Staff'),
      message: cleanStr(m.message, ''),
      is_system_event: Boolean(m.isSystemEvent),
      created_at: cleanTimestamp(m.createdAt) || new Date().toISOString()
    }))
  );

  return { reqPayload, itemPayload, historyPayload, messagePayload };
}

export interface SyncStatusState {
  state: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt?: string;
  lastError?: string;
  pendingCount: number;
}

const syncTimers = new Map<string, ReturnType<typeof setTimeout>>();
const syncedIdsByTable = new Map<string, Set<string | number>>();
let hydratingFlag = false;
let syncStatus: SyncStatusState = { state: 'idle', pendingCount: 0 };
const syncListeners = new Set<(s: SyncStatusState) => void>();

function notifySyncListeners() {
  const snapshot = { ...syncStatus };
  syncListeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // ignore listener errors
    }
  });
}

function setSyncStatus(patch: Partial<SyncStatusState>) {
  syncStatus = { ...syncStatus, ...patch };
  notifySyncListeners();
}

async function syncMappedTable(
  mapper: TableMapper,
  rawRows: any[]
): Promise<{ count: number; error?: string }> {
  const supabase = getSupabase();
  if (!supabase || !Array.isArray(rawRows)) {
    return { count: 0 };
  }

  const pk = mapper.pkField || 'id';
  let payload = mapper.mapRows(rawRows);

  // Enforce strict tenant scoping before upsert/delete reconciliation for non-Super-Admin users
  const isSA = normalizeRoleName(activeAuthContext?.role) === 'Super Admin';
  if (!isSA && mapper.hasCompanyId) {
    const ctxCompanyId = activeAuthContext?.companyId;
    if (!ctxCompanyId) {
      return { count: 0, error: 'Missing active company context for tenant-scoped sync.' };
    }
    payload = payload.filter((r) => r.company_id !== undefined && r.company_id !== null && Number(r.company_id) === Number(ctxCompanyId));
  }

  const currentIds = new Set<string | number>(
    payload.map((r) => r[pk]).filter((id) => id !== undefined && id !== null)
  );

  // Skip delete reconciliation for append-only audit/session logs
  if (!mapper.allowAuditAppend) {
    const knownIds = syncedIdsByTable.get(mapper.tableName);
    if (knownIds && knownIds.size > 0) {
      const removedIds = Array.from(knownIds).filter((id) => !currentIds.has(id));
      if (removedIds.length > 0) {
        const { error: delErr } = await supabase
          .from(mapper.tableName)
          .delete()
          .in(pk, removedIds as any[]);
        if (delErr) {
          console.warn(`Supabase delete reconciliation failed for "${mapper.tableName}":`, delErr.message);
        }
      }
    }
  }

  if (payload.length === 0) {
    syncedIdsByTable.set(mapper.tableName, new Set());
    return { count: 0 };
  }

  const { error } = mapper.onConflict
    ? await supabase.from(mapper.tableName).upsert(payload, { onConflict: mapper.onConflict })
    : await supabase.from(mapper.tableName).upsert(payload);

  if (error) {
    console.warn(`Supabase sync failed for "${mapper.tableName}":`, error.message);
    return { count: 0, error: error.message };
  }

  syncedIdsByTable.set(mapper.tableName, currentIds);
  return { count: payload.length };
}

async function syncRequisitionsTree(requisitions: any[]): Promise<{ counts: Record<string, number>; errors: Record<string, string> }> {
  const supabase = getSupabase();
  const counts: Record<string, number> = {};
  const errors: Record<string, string> = {};
  if (!supabase || !Array.isArray(requisitions)) return { counts, errors };

  const isSA = normalizeRoleName(activeAuthContext?.role) === 'Super Admin';
  const scopedReqs = !isSA
    ? (activeAuthContext?.companyId
        ? requisitions.filter((r) => r.companyId !== undefined && r.companyId !== null && Number(r.companyId) === Number(activeAuthContext!.companyId))
        : [])
    : requisitions;

  const { reqPayload, itemPayload, historyPayload, messagePayload } = mapRequisitionRows(scopedReqs);

  // Reconcile deleted requisitions first
  const currentReqIds = new Set<string | number>(reqPayload.map((r) => r.id));
  const knownReqIds = syncedIdsByTable.get('requisitions');
  if (knownReqIds && knownReqIds.size > 0) {
    const removed = Array.from(knownReqIds).filter((id) => !currentReqIds.has(id));
    if (removed.length > 0) {
      await supabase.from('requisitions').delete().in('id', removed as any[]);
    }
  }

  if (reqPayload.length > 0) {
    const { error } = await supabase.from('requisitions').upsert(reqPayload);
    if (error) {
      errors['requisitions'] = error.message;
      return { counts, errors };
    }
    counts['requisitions'] = reqPayload.length;
    syncedIdsByTable.set('requisitions', currentReqIds);

    // Sync child tables
    if (itemPayload.length > 0) {
      const { error: itemErr } = await supabase.from('requisition_items').upsert(itemPayload);
      if (itemErr) errors['requisition_items'] = itemErr.message;
      else counts['requisition_items'] = itemPayload.length;
    }

    if (historyPayload.length > 0) {
      const { error: histErr } = await supabase.from('requisition_approval_history').upsert(historyPayload);
      if (histErr) errors['requisition_approval_history'] = histErr.message;
      else counts['requisition_approval_history'] = historyPayload.length;
    }

    if (messagePayload.length > 0) {
      const { error: msgErr } = await supabase.from('requisition_messages').upsert(messagePayload);
      if (msgErr) errors['requisition_messages'] = msgErr.message;
      else counts['requisition_messages'] = messagePayload.length;
    }
  }

  return { counts, errors };
}

function isWritePermittedForStorageKey(storageKey: string): boolean {
  if (!activeAuthContext?.hasRealSession || !activeAuthContext?.userId) return false;
  const normRole = normalizeRoleName(activeAuthContext.role);
  if (normRole === 'Super Admin') return true;
  if (
    storageKey === 'audit_logs' ||
    storageKey === 'system_logs' ||
    storageKey === 'auth_audit_logs' ||
    storageKey === 'staff_loan_applications'
  ) {
    return true;
  }
  const perms = activeAuthContext.permissions || {};
  if (storageKey === 'purchase_orders' || storageKey === 'maintenance_records') {
    if (
      canPerformAction(normRole, perms, 'accounting', 'edit') ||
      canPerformAction(normRole, perms, 'accounting', 'approve')
    ) {
      return true;
    }
  }
  if (storageKey === 'payment_vouchers') {
    return (
      canPerformAction(normRole, perms, 'accounting', 'create') ||
      canPerformAction(normRole, perms, 'accounting', 'edit') ||
      canPerformAction(normRole, perms, 'accounting', 'approve') ||
      canPerformAction(normRole, perms, 'procurement', 'create') ||
      canPerformAction(normRole, perms, 'procurement', 'approve')
    );
  }
  if (storageKey === 'employee_loans') {
    if (
      canPerformAction(normRole, perms, 'hr', 'approve') ||
      canPerformAction(normRole, perms, 'accounting', 'approve') ||
      canPerformAction(normRole, perms, 'workflow', 'approve') ||
      canPerformAction(normRole, perms, 'payroll', 'edit')
    ) {
      return true;
    }
  }
  const mod = STORAGE_KEY_TO_MODULE[storageKey];
  if (!mod) return true;
  return (
    canPerformAction(normRole, perms, mod, 'create') ||
    canPerformAction(normRole, perms, mod, 'edit') ||
    canPerformAction(normRole, perms, mod, 'approve') ||
    canPerformAction(normRole, perms, mod, 'delete') ||
    canPerformAction(normRole, perms, mod, 'manage')
  );
}

export const supabaseService = {
  isConfigured: () => getSupabaseConfig().isConfigured,

  setAuthContext: (ctx: SupabaseAuthContext | null) => {
    activeAuthContext = ctx ? { ...ctx } : null;
  },

  getAuthContext: () => activeAuthContext,

  setHydrating: (flag: boolean) => {
    hydratingFlag = flag;
  },

  isHydrating: () => hydratingFlag,

  getSyncStatus: (): SyncStatusState => ({ ...syncStatus }),

  subscribeSyncStatus: (listener: (s: SyncStatusState) => void): (() => void) => {
    syncListeners.add(listener);
    listener({ ...syncStatus });
    return () => {
      syncListeners.delete(listener);
    };
  },

  // Bind verified Supabase Auth user to public.users & fetch active status + permissions
  async syncCurrentAuthUser(): Promise<{
    active: boolean;
    reason?: string;
    needsCompanyOnboarding?: boolean;
    user?: any;
    employee?: any;
    company?: any;
    roleDefinition?: any;
    modulePermissions?: any[];
    permissions?: any[];
    rpcMissing?: boolean;
  }> {
    const supabase = getSupabase();
    if (!supabase) return { active: false, reason: 'Supabase client is not configured.' };
    try {
      const { data, error } = await supabase.rpc('sync_current_auth_user');
      if (error) {
        const msg = (error.message || '').toLowerCase();
        const rpcMissing =
          msg.includes('function') && (msg.includes('does not exist') || msg.includes('schema cache'));
        const reason = msg.includes('is not assigned yet')
          ? 'Database RPC sync_current_auth_user needs updating: please run the updated supabase/rbac_migration.sql (or sync_current_auth_user function patch) in your Supabase SQL Editor to replace unassigned RECORD variables.'
          : error.message;
        return { active: false, reason, rpcMissing };
      }
      if (!data) return { active: false, reason: 'Empty user sync response.' };
      const mappedPerms = Array.isArray(data.module_permissions)
        ? data.module_permissions.map((mp: any) => mapRowFromDb(mp))
        : [];
      return {
        active: Boolean(data.active),
        reason: data.reason,
        needsCompanyOnboarding: Boolean(data.needs_company_onboarding),
        user: data.user ? mapRowFromDb(data.user) : undefined,
        employee: data.employee ? mapRowFromDb(data.employee) : undefined,
        company: data.company ? normalizeBrandCompany(mapRowFromDb(data.company)) : undefined,
        roleDefinition: data.role_definition ? mapRowFromDb(data.role_definition) : undefined,
        modulePermissions: mappedPerms,
        permissions: mappedPerms
      };
    } catch (err: any) {
      return { active: false, reason: err?.message || 'Unable to verify ERP user record.' };
    }
  },

  async registerCompanyWorkspaceRpc(params: {
    companyName: string;
    companyEmail: string;
    contactPerson: string;
    contactPhone: string;
    country?: string;
    address?: string;
    industry?: string;
    currency?: string;
    trialDays?: number;
  }): Promise<{ success: boolean; company?: any; employee?: any; user?: any; error?: string; rpcMissing?: boolean }> {
    const supabase = getSupabase();
    if (!supabase) return { success: false, error: 'Supabase is not configured.' };
    try {
      const { data, error } = await supabase.rpc('register_company_workspace', {
        p_company_name: params.companyName,
        p_company_email: params.companyEmail,
        p_contact_person: params.contactPerson,
        p_contact_phone: params.contactPhone,
        p_country: params.country || 'Nigeria',
        p_address: params.address || 'Headquarters',
        p_industry: params.industry || 'Construction & Civil Engineering',
        p_currency: params.currency || '₦',
        p_trial_days: params.trialDays || 14
      });
      if (error) {
        const msg = (error.message || '').toLowerCase();
        const rpcMissing =
          msg.includes('function') && (msg.includes('does not exist') || msg.includes('schema cache'));
        return { success: false, error: error.message, rpcMissing };
      }
      if (!data?.success) {
        return { success: false, error: data?.error || 'Workspace registration rejected by database.' };
      }
      return {
        success: true,
        company: data.company ? mapRowFromDb(data.company) : undefined,
        employee: data.employee ? mapRowFromDb(data.employee) : undefined,
        user: data.user ? mapRowFromDb(data.user) : undefined
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Workspace registration RPC failed.' };
    }
  },

  async provisionEmployeeAccountRpc(params: {
    companyId: number;
    employeeId?: number;
    email: string;
    name: string;
    phone?: string;
    role: string;
    status?: string;
    authUserId?: string;
  }): Promise<{ success: boolean; user?: any; employee?: any; error?: string; rpcMissing?: boolean }> {
    const supabase = getSupabase();
    if (!supabase) return { success: false, error: 'Supabase is not configured.' };
    try {
      const { data, error } = await supabase.rpc('provision_employee_user_account', {
        p_company_id: params.companyId,
        p_employee_id: params.employeeId ?? null,
        p_email: params.email,
        p_name: params.name,
        p_phone: params.phone ?? null,
        p_role: params.role,
        p_status: params.status || 'active',
        p_auth_user_id: params.authUserId ?? null
      });
      if (error) {
        const msg = (error.message || '').toLowerCase();
        const rpcMissing =
          msg.includes('function') && (msg.includes('does not exist') || msg.includes('schema cache'));
        return { success: false, error: error.message, rpcMissing };
      }
      if (!data?.success) {
        return { success: false, error: data?.error || 'User account provisioning rejected by database.' };
      }
      return {
        success: true,
        user: data.user ? mapRowFromDb(data.user) : undefined,
        employee: data.employee ? mapRowFromDb(data.employee) : undefined
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Account provisioning RPC failed.' };
    }
  },

  // Build strictly tenant-scoped storage object key (company_<id>/<folder>/<filename>)
  buildCompanyStoragePath(companyId: number, folder: 'logos' | 'documents' | 'attachments', fileName: string): string {
    const safeCompanyId = Math.max(0, Math.floor(Number(companyId) || 0));
    const baseName = String(fileName || 'file').split(/[/\\]/).pop() || 'file';
    const safeName = baseName
      .replace(/\.{2,}/g, '_')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/^[._-]+/, '')
      .slice(0, 120) || 'file';
    const stamp = Date.now();
    return `company_${safeCompanyId}/${folder}/${stamp}_${safeName}`;
  },

  // Super Admin server-side RPC for company creation (clean workspace + MD admin account, zero data copy)
  async superAdminCreateCompanyRpc(payload: {
    name: string;
    code?: string;
    email: string;
    phone?: string;
    address?: string;
    country?: string;
    industry?: string;
    currency?: string;
    taxNumber?: string;
    contactPerson: string;
    adminName: string;
    adminEmail: string;
    adminAuthUserId?: string;
    isActive?: boolean;
    trialStatus?: 'active' | 'expired' | 'converted';
    subscriptionPlan?: string;
    trialEndDate?: string;
  }): Promise<{ success: boolean; rpcMissing?: boolean; company?: any; employee?: any; user?: any; error?: string }> {
    const isSA = normalizeRoleName(activeAuthContext?.role) === 'Super Admin';
    if (!isSA) {
      return { success: false, error: 'Unauthorized: Super Admin privilege required.' };
    }
    const supabase = getSupabase();
    if (!supabase) return { success: false, rpcMissing: true, error: 'Supabase not configured.' };
    try {
      const { data, error } = await supabase.rpc('super_admin_create_company', {
        p_name: payload.name.trim(),
        p_code: payload.code?.trim() || null,
        p_email: payload.email.trim().toLowerCase(),
        p_phone: payload.phone?.trim() || null,
        p_address: payload.address?.trim() || null,
        p_country: payload.country?.trim() || 'Nigeria',
        p_industry: payload.industry?.trim() || 'Construction & Civil Engineering',
        p_currency: payload.currency?.trim() || '₦',
        p_tax_number: payload.taxNumber?.trim() || null,
        p_contact_person: payload.contactPerson.trim(),
        p_admin_name: payload.adminName.trim(),
        p_admin_email: payload.adminEmail.trim().toLowerCase(),
        p_admin_auth_user_id: payload.adminAuthUserId || null,
        p_is_active: payload.isActive ?? true,
        p_trial_status: payload.trialStatus || 'active',
        p_subscription_plan: payload.subscriptionPlan?.trim() || '14-Day Enterprise Trial',
        p_trial_end_date: payload.trialEndDate || null
      });
      if (error) {
        const msg = String(error.message || '');
        if (error.code === 'PGRST202' || msg.includes('Could not find the function') || msg.includes('does not exist')) {
          return { success: false, rpcMissing: true, error: msg };
        }
        return { success: false, error: msg };
      }
      if (!data?.success) {
        return { success: false, error: data?.error || 'Company creation rejected by database policy.' };
      }
      return {
        success: true,
        company: data.company ? mapRowFromDb(data.company) : undefined,
        employee: data.employee ? mapRowFromDb(data.employee) : undefined,
        user: data.user ? mapRowFromDb(data.user) : undefined
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Super Admin create company RPC failed.' };
    }
  },

  // Super Admin server-side RPC for company status, subscription, and profile updates with immutable platform log
  async superAdminUpdateCompanyRpc(
    companyId: number,
    patch: {
      isActive?: boolean;
      trialStatus?: string;
      subscriptionPlan?: string;
      trialEndDate?: string;
      name?: string;
      code?: string;
      email?: string;
      phone?: string;
      address?: string;
      country?: string;
      industry?: string;
      contactPerson?: string;
      currency?: string;
      taxNumber?: string;
    },
    reason?: string
  ): Promise<{ success: boolean; rpcMissing?: boolean; company?: any; error?: string }> {
    const isSA = normalizeRoleName(activeAuthContext?.role) === 'Super Admin';
    if (!isSA) {
      return { success: false, error: 'Unauthorized: Super Admin privilege required.' };
    }
    const supabase = getSupabase();
    if (!supabase) return { success: false, rpcMissing: true, error: 'Supabase not configured.' };
    try {
      const { data, error } = await supabase.rpc('super_admin_update_company', {
        p_company_id: companyId,
        p_is_active: patch.isActive ?? null,
        p_trial_status: patch.trialStatus ?? null,
        p_subscription_plan: patch.subscriptionPlan ?? null,
        p_trial_end_date: patch.trialEndDate ?? null,
        p_reason: reason || 'Platform administration update',
        p_name: patch.name?.trim() || null,
        p_code: patch.code?.trim() || null,
        p_email: patch.email?.trim().toLowerCase() || null,
        p_phone: patch.phone?.trim() || null,
        p_address: patch.address?.trim() || null,
        p_country: patch.country?.trim() || null,
        p_industry: patch.industry?.trim() || null,
        p_contact_person: patch.contactPerson?.trim() || null,
        p_currency: patch.currency?.trim() || null,
        p_tax_number: patch.taxNumber?.trim() || null
      });
      if (error) {
        const msg = String(error.message || '');
        if (error.code === 'PGRST202' || msg.includes('Could not find the function') || msg.includes('does not exist')) {
          // Fallback to legacy 6-arg RPC signature if upgraded migration not yet executed
          const legacy = await supabase.rpc('super_admin_update_company', {
            p_company_id: companyId,
            p_is_active: patch.isActive ?? null,
            p_trial_status: patch.trialStatus ?? null,
            p_subscription_plan: patch.subscriptionPlan ?? null,
            p_trial_end_date: patch.trialEndDate ?? null,
            p_reason: reason || 'Platform administration update'
          });
          if (legacy.error) {
            const lmsg = String(legacy.error.message || '');
            if (legacy.error.code === 'PGRST202' || lmsg.includes('Could not find the function') || lmsg.includes('does not exist')) {
              return { success: false, rpcMissing: true, error: lmsg };
            }
            return { success: false, error: lmsg };
          }
          if (!legacy.data?.success) {
            return { success: false, error: legacy.data?.error || 'Update rejected by database policy.' };
          }
          return { success: true, company: legacy.data.company ? mapRowFromDb(legacy.data.company) : undefined };
        }
        return { success: false, error: msg };
      }
      if (!data?.success) {
        return { success: false, error: data?.error || 'Update rejected by database policy.' };
      }
      return { success: true, company: data.company ? mapRowFromDb(data.company) : undefined };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Super Admin RPC failed.' };
    }
  },

  // Lightweight live database connectivity & latency check (no private records fetched)
  async checkDatabaseHealth(): Promise<{ connected: boolean; configured: boolean; latencyMs?: number; error?: string; companyCount?: number }> {
    const supabase = getSupabase();
    if (!supabase) {
      return { connected: false, configured: false, error: 'Supabase credentials are not configured in this environment.' };
    }
    const started = performance.now();
    try {
      const { count, error } = await supabase
        .from('companies')
        .select('id', { count: 'exact', head: true });
      const latencyMs = Math.round(performance.now() - started);
      if (error) {
        return { connected: false, configured: true, latencyMs, error: error.message };
      }
      return { connected: true, configured: true, latencyMs, companyCount: count ?? undefined };
    } catch (err: any) {
      return { connected: false, configured: true, error: err?.message || 'Database health probe failed.' };
    }
  },

  // Platform Announcements (live DB when migration applied, graceful fallback otherwise)
  async fetchPlatformAnnouncements(): Promise<{ data: any[] | null; tableMissing?: boolean }> {
    const supabase = getSupabase();
    if (!supabase) return { data: null, tableMissing: true };
    try {
      const { data, error } = await supabase
        .from('platform_announcements')
        .select('*')
        .order('published_at', { ascending: false });
      if (error) {
        if (error.code === '42P01' || String(error.message || '').includes('does not exist')) {
          return { data: null, tableMissing: true };
        }
        return { data: null };
      }
      return { data: (data || []).map(mapRowFromDb) };
    } catch {
      return { data: null };
    }
  },

  async savePlatformAnnouncement(item: {
    id?: number;
    title: string;
    message: string;
    severity: string;
    targetAudience: string;
    isActive: boolean;
    publishedAt: string;
    expiresAt?: string;
    createdBy: string;
  }): Promise<{ success: boolean; tableMissing?: boolean; row?: any; error?: string }> {
    const supabase = getSupabase();
    if (!supabase) return { success: false, tableMissing: true };
    try {
      const dbRow: Record<string, any> = {
        title: item.title,
        message: item.message,
        severity: item.severity,
        target_audience: item.targetAudience,
        is_active: item.isActive,
        published_at: item.publishedAt,
        expires_at: item.expiresAt || null,
        created_by: item.createdBy
      };
      const res = item.id && item.id < 1_000_000_000
        ? await supabase.from('platform_announcements').update(dbRow).eq('id', item.id).select().single()
        : await supabase.from('platform_announcements').insert(dbRow).select().single();
      if (res.error) {
        if (res.error.code === '42P01' || String(res.error.message || '').includes('does not exist')) {
          return { success: false, tableMissing: true };
        }
        return { success: false, error: res.error.message };
      }
      return { success: true, row: mapRowFromDb(res.data) };
    } catch (err: any) {
      return { success: false, error: err?.message };
    }
  },

  async deletePlatformAnnouncement(id: number): Promise<{ success: boolean; tableMissing?: boolean; error?: string }> {
    const supabase = getSupabase();
    if (!supabase) return { success: false, tableMissing: true };
    try {
      const { error } = await supabase.from('platform_announcements').delete().eq('id', id);
      if (error) {
        if (error.code === '42P01' || String(error.message || '').includes('does not exist')) {
          return { success: false, tableMissing: true };
        }
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message };
    }
  },

  // Support Requests (tenant-isolated for companies, platform-wide for Super Admin)
  async fetchSupportRequests(): Promise<{ data: any[] | null; tableMissing?: boolean }> {
    const supabase = getSupabase();
    if (!supabase) return { data: null, tableMissing: true };
    try {
      const isSA = normalizeRoleName(activeAuthContext?.role) === 'Super Admin';
      let query = supabase.from('support_requests').select('*').order('created_at', { ascending: false });
      if (!isSA && activeAuthContext?.companyId) {
        query = query.eq('company_id', Number(activeAuthContext.companyId));
      }
      const { data, error } = await query;
      if (error) {
        if (error.code === '42P01' || String(error.message || '').includes('does not exist')) {
          return { data: null, tableMissing: true };
        }
        return { data: null };
      }
      return { data: (data || []).map(mapRowFromDb) };
    } catch {
      return { data: null };
    }
  },

  async createSupportRequest(item: {
    companyId: number;
    companyName: string;
    submittedByUserId?: number;
    submittedByName: string;
    submittedByEmail: string;
    subject: string;
    category: string;
    priority: string;
    message: string;
  }): Promise<{ success: boolean; tableMissing?: boolean; row?: any; error?: string }> {
    const supabase = getSupabase();
    if (!supabase) return { success: false, tableMissing: true };
    try {
      const { data, error } = await supabase
        .from('support_requests')
        .insert({
          company_id: item.companyId,
          company_name: item.companyName,
          submitted_by_user_id: item.submittedByUserId || null,
          submitted_by_name: item.submittedByName,
          submitted_by_email: item.submittedByEmail,
          subject: item.subject,
          category: item.category,
          priority: item.priority,
          status: 'open',
          message: item.message
        })
        .select()
        .single();
      if (error) {
        if (error.code === '42P01' || String(error.message || '').includes('does not exist')) {
          return { success: false, tableMissing: true };
        }
        return { success: false, error: error.message };
      }
      return { success: true, row: mapRowFromDb(data) };
    } catch (err: any) {
      return { success: false, error: err?.message };
    }
  },

  async updateSupportRequest(
    id: number,
    patch: { status?: string; priority?: string; adminNotes?: string }
  ): Promise<{ success: boolean; tableMissing?: boolean; row?: any; error?: string }> {
    const supabase = getSupabase();
    if (!supabase) return { success: false, tableMissing: true };
    try {
      const dbPatch: Record<string, any> = { updated_at: new Date().toISOString() };
      if (patch.status !== undefined) dbPatch.status = patch.status;
      if (patch.priority !== undefined) dbPatch.priority = patch.priority;
      if (patch.adminNotes !== undefined) dbPatch.admin_notes = patch.adminNotes;
      const { data, error } = await supabase
        .from('support_requests')
        .update(dbPatch)
        .eq('id', id)
        .select()
        .single();
      if (error) {
        if (error.code === '42P01' || String(error.message || '').includes('does not exist')) {
          return { success: false, tableMissing: true };
        }
        return { success: false, error: error.message };
      }
      return { success: true, row: mapRowFromDb(data) };
    } catch (err: any) {
      return { success: false, error: err?.message };
    }
  },

  // Fetch all rows from a Supabase table and convert snake_case keys to camelCase
  async fetchTable<T = any>(tableName: string, pkField = 'id'): Promise<T[] | null> {
    const supabase = getSupabase();
    if (!supabase) return null;

    try {
      const mapperEntry = Object.values(TABLE_MAPPERS).find((m) => m.tableName === tableName);
      const isSA = normalizeRoleName(activeAuthContext?.role) === 'Super Admin';
      let query = supabase.from(tableName).select('*');
      if (!isSA && mapperEntry?.hasCompanyId && activeAuthContext?.companyId) {
        query = query.eq('company_id', Number(activeAuthContext.companyId));
      } else if (!isSA && tableName === 'companies' && activeAuthContext?.companyId) {
        query = query.eq('id', Number(activeAuthContext.companyId));
      }
      const { data, error } = await query;
      if (error) {
        console.warn(`Supabase fetch failed for "${tableName}":`, error.message);
        return null;
      }
      const mappedRows = ((data || []) as Record<string, any>[]).map((row) => mapRowFromDb<T>(row));
      const rows = tableName === 'companies'
        ? mappedRows.map((row: any) => {
            const normalized = normalizeBrandCompany(row);
            if (
              activeAuthContext?.hasRealSession &&
              isWritePermittedForStorageKey('companies') &&
              (normalized.name !== row.name || normalized.code !== row.code)
            ) {
              void supabase
                .from('companies')
                .update({
                  name: normalized.name,
                  code: normalized.code,
                  email: normalized.email,
                  website: normalized.website
                })
                .eq('id', row.id);
            }
            return normalized as T;
          })
        : mappedRows;
      const ids = new Set<string | number>(
        (data || []).map((row: any) => row[pkField]).filter((id: any) => id !== undefined && id !== null)
      );
      syncedIdsByTable.set(tableName, ids);
      return rows;
    } catch (err) {
      console.warn(`Supabase exception fetching "${tableName}":`, err);
      return null;
    }
  },

  // Debounced background sync triggered automatically whenever erpStorage persists a module collection
  queueSync(storageKey: string, data: any): void {
    if (hydratingFlag) return;
    if (!getSupabaseConfig().isConfigured) return;
    if (!isWritePermittedForStorageKey(storageKey)) return;
    if (storageKey !== 'requisitions' && !TABLE_MAPPERS[storageKey]) return;
    if (!Array.isArray(data)) return;

    const existingTimer = syncTimers.get(storageKey);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    setSyncStatus({ state: 'syncing', pendingCount: syncTimers.size + (existingTimer ? 0 : 1) });

    const timer = setTimeout(async () => {
      syncTimers.delete(storageKey);
      try {
        if (storageKey === 'requisitions') {
          const { errors } = await syncRequisitionsTree(data);
          const firstErr = Object.values(errors)[0];
          if (firstErr) {
            setSyncStatus({ state: 'error', lastError: firstErr, pendingCount: syncTimers.size });
          } else {
            setSyncStatus({
              state: syncTimers.size > 0 ? 'syncing' : 'synced',
              lastSyncedAt: new Date().toISOString(),
              lastError: undefined,
              pendingCount: syncTimers.size
            });
          }
          return;
        }

        const mapper = TABLE_MAPPERS[storageKey];
        if (!mapper) return;
        const { error } = await syncMappedTable(mapper, data);
        if (error) {
          setSyncStatus({ state: 'error', lastError: error, pendingCount: syncTimers.size });
        } else {
          setSyncStatus({
            state: syncTimers.size > 0 ? 'syncing' : 'synced',
            lastSyncedAt: new Date().toISOString(),
            lastError: undefined,
            pendingCount: syncTimers.size
          });
        }
      } catch (err: any) {
        setSyncStatus({
          state: 'error',
          lastError: err?.message || 'Background sync failed',
          pendingCount: syncTimers.size
        });
      }
    }, 450);

    syncTimers.set(storageKey, timer);
  },

  // Insert a single record
  async insertRecord(tableName: string, record: Record<string, any>): Promise<boolean> {
    const supabase = getSupabase();
    if (!supabase) return false;

    try {
      const { error } = await supabase.from(tableName).insert(record);
      if (error) {
        console.warn(`Supabase insert failed for "${tableName}":`, error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.warn(`Supabase exception inserting into "${tableName}":`, err);
      return false;
    }
  },

  // Upsert one or more records
  async upsertRecords(tableName: string, records: Record<string, any> | Record<string, any>[]): Promise<boolean> {
    const supabase = getSupabase();
    if (!supabase) return false;

    try {
      const { error } = await supabase.from(tableName).upsert(records);
      if (error) {
        console.warn(`Supabase upsert failed for "${tableName}":`, error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.warn(`Supabase exception upserting into "${tableName}":`, err);
      return false;
    }
  },

  // Update a record
  async updateRecord(tableName: string, id: number | string, updates: Record<string, any>): Promise<boolean> {
    const supabase = getSupabase();
    if (!supabase) return false;

    try {
      const { error } = await supabase.from(tableName).update(updates).eq('id', id);
      if (error) {
        console.warn(`Supabase update failed for "${tableName}" [id=${id}]:`, error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.warn(`Supabase exception updating "${tableName}":`, err);
      return false;
    }
  },

  // Delete a record
  async deleteRecord(tableName: string, id: number | string): Promise<boolean> {
    const supabase = getSupabase();
    if (!supabase) return false;

    try {
      const { error } = await supabase.from(tableName).delete().eq('id', id);
      if (error) {
        console.warn(`Supabase delete failed for "${tableName}" [id=${id}]:`, error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.warn(`Supabase exception deleting from "${tableName}":`, err);
      return false;
    }
  },

  // Bulk Seed / Push All Local ERP Data to Supabase in Topological Order
  async seedFromLocal(): Promise<{
    success: boolean;
    message: string;
    counts?: Record<string, number>;
    errors?: Record<string, string>;
  }> {
    const supabase = getSupabase();
    if (!supabase) {
      return {
        success: false,
        message: 'Supabase client is not configured. Add credentials in Environment Secrets or Project Settings.'
      };
    }

    if (!activeAuthContext?.hasRealSession) {
      return {
        success: false,
        message: 'Authentication required. Sign in with an authorized account before syncing to Supabase.'
      };
    }

    const isSuperAdmin = normalizeRoleName(activeAuthContext.role) === 'Super Admin';
    if (!isSuperAdmin && !activeAuthContext.companyId) {
      return {
        success: false,
        message: 'No verified company context assigned to the authenticated user.'
      };
    }

    try {
      setSyncStatus({ state: 'syncing', pendingCount: 0 });
      const counts: Record<string, number> = {};
      const errors: Record<string, string> = {};

      // Parent-before-child topological sync order
      const orderedEntries: Array<[string, () => any[]]> = [
        // Master governance & org
        ...(isSuperAdmin
          ? ([
              ['roles', () => erpStorage.getRoles()],
              ['companies', () => erpStorage.getCompanies()],
            ] as Array<[string, () => any[]]>)
          : []),
        ['departments', () => erpStorage.getDepartments()],
        ['employees', () => erpStorage.getEmployees()],
        ...(isSuperAdmin
          ? ([
              ['users', () => erpStorage.getUsers()],
              ['module_permissions', () => erpStorage.getModulePermissions()],
            ] as Array<[string, () => any[]]>)
          : []),
        ['customers', () => erpStorage.getCustomers()],
        // Inventory master dependencies
        ['inventory_categories', () => erpStorage.getInventoryCategories()],
        ['warehouses', () => erpStorage.getWarehouses()],
        ['suppliers', () => erpStorage.getSuppliers()],
        ['inventory', () => erpStorage.getInventory()],
        ['inventory_item_changes', () => erpStorage.getInventoryItemChanges()],
        // Projects hierarchy
        ['projects', () => erpStorage.getProjects()],
        ['project_schedules', () => erpStorage.getProjectSchedules()],
        ['project_milestones', () => erpStorage.getProjectMilestones()],
        ['project_tasks', () => erpStorage.getProjectTasks()],
        ['project_budgets', () => erpStorage.getProjectBudgets()],
        ['project_labour_budgets', () => erpStorage.getProjectLabourBudgets()],
        ['project_material_budgets', () => erpStorage.getProjectMaterialBudgets()],
        ['project_staff', () => erpStorage.getProjectStaff()],
        ['project_staff_history', () => erpStorage.getProjectStaffHistory()],
        ['resource_transfers', () => erpStorage.getResourceTransfers()],
        ['rfis', () => erpStorage.getRFIs()],
        ['change_orders', () => erpStorage.getChangeOrders()],
        ['daily_logs', () => erpStorage.getDailyLogs()],
        ['daily_site_reports', () => erpStorage.getDailySiteReports()],
        ['delay_logs', () => erpStorage.getDelayLogs()],
        ['project_delay_notes', () => erpStorage.getProjectDelayNotes()],
        ['safety_incidents', () => erpStorage.getSafetyIncidents()],
        ['quality_assurance', () => erpStorage.getQualityAssurance()],
        ['project_invoices', () => erpStorage.getProjectInvoices()],
        ['documents', () => erpStorage.getDocuments()],
        ['project_activities', () => erpStorage.getProjectActivities()],
        // Stock movements (after projects & inventory)
        ['stock_movements', () => erpStorage.getStockMovements()]
      ];

      const ctxCompanyId = activeAuthContext?.companyId;

      for (const [key, getter] of orderedEntries) {
        const mapper = TABLE_MAPPERS[key];
        let rows = getter();
        if (!isSuperAdmin && Array.isArray(rows) && mapper?.hasCompanyId) {
          rows = ctxCompanyId
            ? rows.filter((r: any) => r.companyId !== undefined && r.companyId !== null && Number(r.companyId) === Number(ctxCompanyId))
            : [];
        }
        if (mapper && Array.isArray(rows) && rows.length > 0) {
          const res = await syncMappedTable(mapper, rows);
          if (res.error) errors[mapper.tableName] = res.error;
          else if (res.count > 0) counts[mapper.tableName] = res.count;
        }
      }

      // Requisitions tree (parent + items + history + messages)
      let requisitions = erpStorage.getRequisitions();
      if (!isSuperAdmin) {
        requisitions = ctxCompanyId
          ? requisitions.filter((r: any) => r.companyId !== undefined && r.companyId !== null && Number(r.companyId) === Number(ctxCompanyId))
          : [];
      }
      if (requisitions.length > 0) {
        const reqRes = await syncRequisitionsTree(requisitions);
        Object.assign(counts, reqRes.counts);
        Object.assign(errors, reqRes.errors);
      }

      // Downstream requisition, dispatch, procurement, fleet, RMC, contracts, HR & payroll
      const downstreamEntries: Array<[string, () => any[]]> = [
        ['dispatch_requests', () => erpStorage.getDispatchRequests()],
        ['waybills', () => erpStorage.getWaybills()],
        ['purchase_orders', () => erpStorage.getPurchaseOrders()],
        ['goods_received_notes', () => erpStorage.getGoodsReceivedNotes()],
        ['supplier_invoices', () => erpStorage.getSupplierInvoices()],
        ['equipment', () => erpStorage.getEquipment()],
        ['vehicles', () => erpStorage.getVehicles()],
        ['maintenance_records', () => erpStorage.getMaintenanceRecords()],
        ['fuel_consumptions', () => erpStorage.getFuelConsumptions()],
        ['mix_designs', () => erpStorage.getMixDesigns()],
        ['batch_records', () => erpStorage.getBatchRecords()],
        ['quality_inspections', () => erpStorage.getQualityInspections()],
        ['contracts', () => erpStorage.getContracts()],
        ['contract_events', () => erpStorage.getContractEvents()],
        ['accounts_ledger', () => erpStorage.getAccountsLedger()],
        ['attendance', () => erpStorage.getAttendance()],
        ['leaves', () => erpStorage.getLeaves()],
        ['leave_balances', () => erpStorage.getLeaveBalances()],
        ['job_vacancies', () => erpStorage.getJobVacancies()],
        ['recruitment_applications', () => erpStorage.getRecruitmentApplications()],
        ['salary_advances', () => erpStorage.getSalaryAdvances()],
        ['loan_approval_stages', () => erpStorage.getLoanApprovalStages()],
        ['staff_loan_applications', () => erpStorage.getStaffLoanApplications()],
        ['employee_loans', () => erpStorage.getEmployeeLoans()],
        ['loan_payments', () => erpStorage.getLoanPayments()],
        ['payment_vouchers', () => erpStorage.getPaymentVouchers()],
        ['payroll_runs', () => erpStorage.getPayrollRuns()],
        ['payslips', () => erpStorage.getPayslips()],
        ['chat_messages', () => erpStorage.getChatMessages()],
        ['audit_logs', () => erpStorage.getAuditLogs()],
        ['system_logs', () => erpStorage.getSystemLogs()],
        ['auth_audit_logs', () => erpStorage.getAuthSessionLogs()]
      ];

      for (const [key, getter] of downstreamEntries) {
        const mapper = TABLE_MAPPERS[key];
        let rows = getter();
        if (!isSuperAdmin && Array.isArray(rows) && mapper?.hasCompanyId) {
          rows = ctxCompanyId
            ? rows.filter((r: any) => r.companyId !== undefined && r.companyId !== null && Number(r.companyId) === Number(ctxCompanyId))
            : [];
        }
        if (mapper && Array.isArray(rows) && rows.length > 0) {
          const res = await syncMappedTable(mapper, rows);
          if (res.error) errors[mapper.tableName] = res.error;
          else if (res.count > 0) counts[mapper.tableName] = res.count;
        }
      }

      const errorCount = Object.keys(errors).length;
      const syncedTableCount = Object.keys(counts).length;

      if (syncedTableCount === 0 && errorCount > 0) {
        const firstErr = Object.entries(errors)[0];
        setSyncStatus({ state: 'error', lastError: `${firstErr[0]}: ${firstErr[1]}`, pendingCount: 0 });
        return {
          success: false,
          message: `Sync failed across tables. First error (${firstErr[0]}): ${firstErr[1]}`,
          counts,
          errors
        };
      }

      if (errorCount > 0) {
        const firstErr = Object.entries(errors)[0];
        setSyncStatus({
          state: 'error',
          lastSyncedAt: new Date().toISOString(),
          lastError: `${firstErr[0]}: ${firstErr[1]}`,
          pendingCount: 0
        });
        return {
          success: true,
          message: `Synchronized ${syncedTableCount} tables to Supabase (${errorCount} tables had notices: ${firstErr[0]} — ${firstErr[1]}).`,
          counts,
          errors
        };
      }

      setSyncStatus({ state: 'synced', lastSyncedAt: new Date().toISOString(), lastError: undefined, pendingCount: 0 });
      return {
        success: true,
        message: `Successfully synchronized ${syncedTableCount} ERP module tables to your Supabase PostgreSQL database!`,
        counts
      };
    } catch (err: any) {
      setSyncStatus({ state: 'error', lastError: err?.message || 'Sync error', pendingCount: 0 });
      return { success: false, message: `Sync error: ${err?.message || 'Unknown error'}` };
    }
  }
};
