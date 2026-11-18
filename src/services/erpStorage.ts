import {
  Company,
  Employee,
  Department,
  Project,
  ProjectBudget,
  ProjectScheduleTask,
  ProjectDelayLog,
  ProjectDailyLog,
  ProjectSafetyIncident,
  ProjectRFI,
  ResourceTransferRequisition,
  ProjectChangeOrder,
  ProjectDocument,
  ProjectActivity,
  InventoryItem,
  Requisition,
  PurchaseOrder,
  SalaryAdvance,
  EmployeeLoan,
  LoanPaymentRecord,
  PayrollRun,
  Payslip,
  PayrollCalculationStructure,
  RmcMixDesign,
  RmcBatchRecord,
  RmcQualityInspection,
  ContractAdminContract,
  ContractAdminEvent,
  ChatMessage,
  AccountLedgerEntry,
  Customer,
  InventoryCategory,
  Warehouse,
  InventoryItemChange,
  StockMovement,
  RequisitionDispatchRequest,
  Waybill,
  Supplier,
  GoodsReceivedNote,
  ProjectLabourBudget,
  ProjectMaterialBudget,
  ProjectMilestone,
  ProjectTask,
  ProjectStaffAssignment,
  ProjectStaffHistory,
  ProjectDelayNote,
  ProjectQualityAssurance,
  ProjectInvoice,
  DailySiteReport,
  AttendanceRecord,
  LeaveRequest,
  LeaveBalance,
  RecruitmentApplication,
  JobVacancy,
  EmployeeArchiveRecord,
  EmployeeCustomField,
  Equipment,
  Vehicle,
  MaintenanceRecord,
  FuelConsumption,
  AuditLog,
  SystemLog,
  SupplierInvoice,
  AuthSessionLog,
  CompanyLeavePolicy,
  User,
  RoleDefinition,
  ModuleAccessPermission
} from '../types';
import { initialAuthLogs } from './authAuditService';
import { initialSupplierInvoices } from './supplierInvoiceService';
import { defaultCompanyLeavePolicy } from './leaveService';

import {
  initialCompanies,
  initialEmployees,
  initialDepartments,
  initialProjects,
  initialProjectBudgets,
  initialCustomers,
  initialProjectLabourBudgets,
  initialProjectMaterialBudgets,
  initialProjectMilestones,
  initialProjectTasks,
  initialProjectStaff,
  initialProjectStaffHistory,
  initialProjectDelayNotes,
  initialQualityAssurance,
  initialProjectInvoices,
  initialDailySiteReports,
  initialProjectSchedules,
  initialDelayLogs,
  initialDailyLogs,
  initialSafetyIncidents,
  initialRFIs,
  initialResourceTransfers,
  initialChangeOrders,
  initialDocuments,
  initialProjectActivities,
  initialInventory,
  initialInventoryCategories,
  initialWarehouses,
  initialSuppliers,
  initialStockMovements,
  initialInventoryItemChanges,
  initialDispatchRequests,
  initialWaybills,
  initialGoodsReceivedNotes,
  initialRequisitions,
  initialPurchaseOrders,
  initialSalaryAdvances,
  initialEmployeeLoans,
  initialLoanPayments,
  initialPayrollRuns,
  initialPayslips,
  initialPayrollStructure,
  initialMixDesigns,
  initialBatchRecords,
  initialQualityInspections,
  initialContracts,
  initialContractEvents,
  initialChatMessages,
  initialAccountsLedger,
  initialAttendance,
  initialLeaves,
  initialLeaveBalances,
  initialJobVacancies,
  initialRecruitmentApplications,
  initialEmployeeArchives,
  initialEmployeeCustomFields,
  initialEquipment,
  initialVehicles,
  initialMaintenanceRecords,
  initialFuelConsumptions,
  initialAuditLogs,
  initialSystemLogs,
  initialUsers,
  initialRoles,
  initialModulePermissions
} from '../mock/initialData';

const STORAGE_VERSION = 'v4_safe_sync';

function getStored<T>(key: string, defaultVal: T): T {
  try {
    const currentVer = localStorage.getItem('erp_schema_version');
    if (currentVer !== STORAGE_VERSION) {
      // Clear out outdated mock state in localStorage while preserving Supabase credentials
      const preservedKeys = new Set(['erp_supabase_url', 'erp_supabase_anon_key']);
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('erp_') && !preservedKeys.has(k)) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
      localStorage.setItem('erp_schema_version', STORAGE_VERSION);
      return defaultVal;
    }

    const item = localStorage.getItem(`erp_${key}`);
    return item ? JSON.parse(item) : defaultVal;
  } catch {
    return defaultVal;
  }
}

type StorageSyncHook = (key: string, val: any) => void;
let activeStorageSyncHook: StorageSyncHook | null = null;

export function registerStorageSyncHook(hook: StorageSyncHook | null): void {
  activeStorageSyncHook = hook;
}

function setStored<T>(key: string, val: T): void {
  try {
    localStorage.setItem(`erp_${key}`, JSON.stringify(val));
    if (activeStorageSyncHook) {
      activeStorageSyncHook(key, val);
    }
  } catch (err) {
    console.error('Failed to write to localStorage', err);
  }
}

export const erpStorage = {
  getCompanies: () => getStored<Company[]>('companies', initialCompanies),
  saveCompanies: (c: Company[]) => setStored('companies', c),

  getActiveCompanyId: () => getStored<number>('active_company_id', initialCompanies[0].id),
  saveActiveCompanyId: (id: number) => setStored('active_company_id', id),

  getUsers: () => getStored<User[]>('users', initialUsers),
  saveUsers: (u: User[]) => setStored('users', u),

  getRoles: () => getStored<RoleDefinition[]>('roles', initialRoles),
  saveRoles: (r: RoleDefinition[]) => setStored('roles', r),

  getModulePermissions: () => getStored<ModuleAccessPermission[]>('module_permissions', initialModulePermissions),
  saveModulePermissions: (p: ModuleAccessPermission[]) => setStored('module_permissions', p),

  getEmployees: () => getStored<Employee[]>('employees', initialEmployees),
  saveEmployees: (e: Employee[]) => setStored('employees', e),

  getDepartments: () => getStored<Department[]>('departments', initialDepartments),
  saveDepartments: (d: Department[]) => setStored('departments', d),

  getProjects: () => getStored<Project[]>('projects', initialProjects),
  saveProjects: (p: Project[]) => setStored('projects', p),

  getProjectBudgets: () => getStored<ProjectBudget[]>('project_budgets', initialProjectBudgets),
  saveProjectBudgets: (b: ProjectBudget[]) => setStored('project_budgets', b),

  getCustomers: () => getStored<Customer[]>('customers', initialCustomers),
  saveCustomers: (c: Customer[]) => setStored('customers', c),

  getProjectLabourBudgets: () => getStored<ProjectLabourBudget[]>('project_labour_budgets', initialProjectLabourBudgets),
  saveProjectLabourBudgets: (b: ProjectLabourBudget[]) => setStored('project_labour_budgets', b),

  getProjectMaterialBudgets: () => getStored<ProjectMaterialBudget[]>('project_material_budgets', initialProjectMaterialBudgets),
  saveProjectMaterialBudgets: (b: ProjectMaterialBudget[]) => setStored('project_material_budgets', b),

  getProjectMilestones: () => getStored<ProjectMilestone[]>('project_milestones', initialProjectMilestones),
  saveProjectMilestones: (m: ProjectMilestone[]) => setStored('project_milestones', m),

  getProjectTasks: () => getStored<ProjectTask[]>('project_tasks', initialProjectTasks),
  saveProjectTasks: (t: ProjectTask[]) => setStored('project_tasks', t),

  getProjectStaff: () => getStored<ProjectStaffAssignment[]>('project_staff', initialProjectStaff),
  saveProjectStaff: (s: ProjectStaffAssignment[]) => setStored('project_staff', s),

  getProjectStaffHistory: () => getStored<ProjectStaffHistory[]>('project_staff_history', initialProjectStaffHistory),
  saveProjectStaffHistory: (h: ProjectStaffHistory[]) => setStored('project_staff_history', h),

  getProjectDelayNotes: () => getStored<ProjectDelayNote[]>('project_delay_notes', initialProjectDelayNotes),
  saveProjectDelayNotes: (n: ProjectDelayNote[]) => setStored('project_delay_notes', n),

  getQualityAssurance: () => getStored<ProjectQualityAssurance[]>('quality_assurance', initialQualityAssurance),
  saveQualityAssurance: (q: ProjectQualityAssurance[]) => setStored('quality_assurance', q),

  getProjectInvoices: () => getStored<ProjectInvoice[]>('project_invoices', initialProjectInvoices),
  saveProjectInvoices: (i: ProjectInvoice[]) => setStored('project_invoices', i),

  getDailySiteReports: () => getStored<DailySiteReport[]>('daily_site_reports', initialDailySiteReports),
  saveDailySiteReports: (r: DailySiteReport[]) => setStored('daily_site_reports', r),

  getProjectSchedules: () => getStored<ProjectScheduleTask[]>('project_schedules', initialProjectSchedules),
  saveProjectSchedules: (s: ProjectScheduleTask[]) => setStored('project_schedules', s),

  getDelayLogs: () => getStored<ProjectDelayLog[]>('delay_logs', initialDelayLogs),
  saveDelayLogs: (d: ProjectDelayLog[]) => setStored('delay_logs', d),

  getDailyLogs: () => getStored<ProjectDailyLog[]>('daily_logs', initialDailyLogs),
  saveDailyLogs: (l: ProjectDailyLog[]) => setStored('daily_logs', l),

  getSafetyIncidents: () => getStored<ProjectSafetyIncident[]>('safety_incidents', initialSafetyIncidents),
  saveSafetyIncidents: (s: ProjectSafetyIncident[]) => setStored('safety_incidents', s),

  getRFIs: (): ProjectRFI[] =>
    getStored<ProjectRFI[]>('rfis', initialRFIs).map(r => ({
      ...r,
      ccEmails: Array.isArray(r.ccEmails) ? r.ccEmails : [],
      replies: Array.isArray(r.replies) ? r.replies : []
    })),
  saveRFIs: (r: ProjectRFI[]) => setStored('rfis', r),

  getResourceTransfers: (): ResourceTransferRequisition[] =>
    getStored<ResourceTransferRequisition[]>('resource_transfers', initialResourceTransfers).map(t => ({
      ...t,
      approvalHistory: Array.isArray(t.approvalHistory) ? t.approvalHistory : []
    })),
  saveResourceTransfers: (t: ResourceTransferRequisition[]) => setStored('resource_transfers', t),

  getChangeOrders: () => getStored<ProjectChangeOrder[]>('change_orders', initialChangeOrders),
  saveChangeOrders: (c: ProjectChangeOrder[]) => setStored('change_orders', c),

  getDocuments: () => getStored<ProjectDocument[]>('documents', initialDocuments),
  saveDocuments: (d: ProjectDocument[]) => setStored('documents', d),

  getProjectActivities: () => getStored<ProjectActivity[]>('project_activities', initialProjectActivities),
  saveProjectActivities: (a: ProjectActivity[]) => setStored('project_activities', a),

  getInventory: (): InventoryItem[] => {
    const items = getStored<InventoryItem[]>('inventory', initialInventory);
    return items.map(i => {
      const allocated = i.allocatedStock !== undefined ? Number(i.allocatedStock) : 0;
      const current = Number(i.currentStock) || 0;
      return {
        ...i,
        currentStock: current,
        allocatedStock: allocated,
        freeStock: Math.max(0, current - allocated)
      };
    });
  },
  saveInventory: (i: InventoryItem[]) => setStored('inventory', i),

  getInventoryCategories: () => getStored<InventoryCategory[]>('inventory_categories', initialInventoryCategories),
  saveInventoryCategories: (c: InventoryCategory[]) => setStored('inventory_categories', c),

  getWarehouses: () => getStored<Warehouse[]>('warehouses', initialWarehouses),
  saveWarehouses: (w: Warehouse[]) => setStored('warehouses', w),

  getSuppliers: () => getStored<Supplier[]>('suppliers', initialSuppliers),
  saveSuppliers: (s: Supplier[]) => setStored('suppliers', s),

  getStockMovements: () => getStored<StockMovement[]>('stock_movements', initialStockMovements),
  saveStockMovements: (m: StockMovement[]) => setStored('stock_movements', m),

  getInventoryItemChanges: () => getStored<InventoryItemChange[]>('inventory_item_changes', initialInventoryItemChanges),
  saveInventoryItemChanges: (c: InventoryItemChange[]) => setStored('inventory_item_changes', c),

  getDispatchRequests: () => getStored<RequisitionDispatchRequest[]>('dispatch_requests', initialDispatchRequests),
  saveDispatchRequests: (d: RequisitionDispatchRequest[]) => setStored('dispatch_requests', d),

  getWaybills: (): Waybill[] =>
    getStored<Waybill[]>('waybills', initialWaybills).map(w => ({
      ...w,
      items: Array.isArray(w.items) ? w.items : []
    })),
  saveWaybills: (w: Waybill[]) => setStored('waybills', w),

  getGoodsReceivedNotes: () => getStored<GoodsReceivedNote[]>('goods_received_notes', initialGoodsReceivedNotes),
  saveGoodsReceivedNotes: (g: GoodsReceivedNote[]) => setStored('goods_received_notes', g),

  getRequisitions: (): Requisition[] =>
    getStored<Requisition[]>('requisitions', initialRequisitions).map(r => ({
      ...r,
      items: Array.isArray(r.items) ? r.items : [],
      messages: Array.isArray(r.messages) ? r.messages : [],
      approvalHistory: Array.isArray(r.approvalHistory) ? r.approvalHistory : [],
      approvers: Array.isArray(r.approvers) ? r.approvers : [],
      approverIds: Array.isArray(r.approverIds) ? r.approverIds : [],
      attachments: Array.isArray(r.attachments) ? r.attachments : []
    })),
  saveRequisitions: (r: Requisition[]) => setStored('requisitions', r),

  getMandatoryRequisitionOffices: () => getStored<string[]>('mandatory_requisition_offices', ['Finance Manager', 'Project Manager']),
  saveMandatoryRequisitionOffices: (offices: string[]) => setStored('mandatory_requisition_offices', offices),

  getPurchaseOrders: (): PurchaseOrder[] =>
    getStored<PurchaseOrder[]>('purchase_orders', initialPurchaseOrders).map(po => ({
      ...po,
      items: Array.isArray(po.items) ? po.items : [],
      approvalHistory: Array.isArray(po.approvalHistory) ? po.approvalHistory : [],
      messages: Array.isArray(po.messages) ? po.messages : []
    })),
  savePurchaseOrders: (p: PurchaseOrder[]) => setStored('purchase_orders', p),

  getSalaryAdvances: () => getStored<SalaryAdvance[]>('salary_advances', initialSalaryAdvances),
  saveSalaryAdvances: (a: SalaryAdvance[]) => setStored('salary_advances', a),

  getEmployeeLoans: () => getStored<EmployeeLoan[]>('employee_loans', initialEmployeeLoans),
  saveEmployeeLoans: (l: EmployeeLoan[]) => setStored('employee_loans', l),

  getLoanPayments: () => getStored<LoanPaymentRecord[]>('loan_payments', initialLoanPayments),
  saveLoanPayments: (p: LoanPaymentRecord[]) => setStored('loan_payments', p),

  getPayrollRuns: () => getStored<PayrollRun[]>('payroll_runs', initialPayrollRuns),
  savePayrollRuns: (r: PayrollRun[]) => setStored('payroll_runs', r),

  getPayrollStructure: () => getStored<PayrollCalculationStructure>('payroll_structure', initialPayrollStructure),
  savePayrollStructure: (s: PayrollCalculationStructure) => setStored('payroll_structure', s),

  getPayslips: () => getStored<Payslip[]>('payslips', initialPayslips),
  savePayslips: (p: Payslip[]) => setStored('payslips', p),

  getMixDesigns: () => getStored<RmcMixDesign[]>('mix_designs', initialMixDesigns),
  saveMixDesigns: (m: RmcMixDesign[]) => setStored('mix_designs', m),

  getBatchRecords: () => getStored<RmcBatchRecord[]>('batch_records', initialBatchRecords),
  saveBatchRecords: (b: RmcBatchRecord[]) => setStored('batch_records', b),

  getQualityInspections: () => getStored<RmcQualityInspection[]>('quality_inspections', initialQualityInspections),
  saveQualityInspections: (q: RmcQualityInspection[]) => setStored('quality_inspections', q),

  getContracts: () => getStored<ContractAdminContract[]>('contracts', initialContracts),
  saveContracts: (c: ContractAdminContract[]) => setStored('contracts', c),

  getContractEvents: () => getStored<ContractAdminEvent[]>('contract_events', initialContractEvents),
  saveContractEvents: (e: ContractAdminEvent[]) => setStored('contract_events', e),

  getChatMessages: () => getStored<ChatMessage[]>('chat_messages', initialChatMessages),
  saveChatMessages: (m: ChatMessage[]) => setStored('chat_messages', m),

  getAccountsLedger: () => getStored<AccountLedgerEntry[]>('accounts_ledger', initialAccountsLedger),
  saveAccountsLedger: (a: AccountLedgerEntry[]) => setStored('accounts_ledger', a),

  getAttendance: () => getStored<AttendanceRecord[]>('attendance', initialAttendance),
  saveAttendance: (a: AttendanceRecord[]) => setStored('attendance', a),

  getLeaves: () => getStored<LeaveRequest[]>('leaves', initialLeaves),
  saveLeaves: (l: LeaveRequest[]) => setStored('leaves', l),

  getLeaveBalances: () => getStored<LeaveBalance[]>('leave_balances', initialLeaveBalances),
  saveLeaveBalances: (b: LeaveBalance[]) => setStored('leave_balances', b),

  getJobVacancies: () => getStored<JobVacancy[]>('job_vacancies', initialJobVacancies),
  saveJobVacancies: (v: JobVacancy[]) => setStored('job_vacancies', v),

  getRecruitmentApplications: () => getStored<RecruitmentApplication[]>('recruitment_applications', initialRecruitmentApplications),
  saveRecruitmentApplications: (r: RecruitmentApplication[]) => setStored('recruitment_applications', r),

  getEmployeeArchives: () => getStored<EmployeeArchiveRecord[]>('employee_archives', initialEmployeeArchives),
  saveEmployeeArchives: (a: EmployeeArchiveRecord[]) => setStored('employee_archives', a),

  getEmployeeCustomFields: () => getStored<EmployeeCustomField[]>('employee_custom_fields', initialEmployeeCustomFields),
  saveEmployeeCustomFields: (f: EmployeeCustomField[]) => setStored('employee_custom_fields', f),

  getEmployeeDisabledColumns: () => getStored<string[]>('employee_disabled_columns', []),
  saveEmployeeDisabledColumns: (cols: string[]) => setStored('employee_disabled_columns', cols),

  getEquipment: () => getStored<Equipment[]>('equipment', initialEquipment),
  saveEquipment: (e: Equipment[]) => setStored('equipment', e),

  getVehicles: () => getStored<Vehicle[]>('vehicles', initialVehicles),
  saveVehicles: (v: Vehicle[]) => setStored('vehicles', v),

  getMaintenanceRecords: () => getStored<MaintenanceRecord[]>('maintenance_records', initialMaintenanceRecords),
  saveMaintenanceRecords: (m: MaintenanceRecord[]) => setStored('maintenance_records', m),

  getFuelConsumptions: () => getStored<FuelConsumption[]>('fuel_consumptions', initialFuelConsumptions),
  saveFuelConsumptions: (f: FuelConsumption[]) => setStored('fuel_consumptions', f),

  getAuditLogs: () => getStored<AuditLog[]>('audit_logs', initialAuditLogs),
  saveAuditLogs: (a: AuditLog[]) => setStored('audit_logs', a),

  getSystemLogs: () => getStored<SystemLog[]>('system_logs', initialSystemLogs),
  saveSystemLogs: (s: SystemLog[]) => setStored('system_logs', s),

  getAuthSessionLogs: () => getStored<AuthSessionLog[]>('auth_audit_logs', initialAuthLogs),
  saveAuthSessionLogs: (l: AuthSessionLog[]) => setStored('auth_audit_logs', l),

  getSupplierInvoices: () => getStored<SupplierInvoice[]>('supplier_invoices', initialSupplierInvoices),
  saveSupplierInvoices: (i: SupplierInvoice[]) => setStored('supplier_invoices', i),

  getCompanyLeavePolicy: () => getStored<CompanyLeavePolicy>('company_leave_policy', defaultCompanyLeavePolicy),
  saveCompanyLeavePolicy: (p: CompanyLeavePolicy) => setStored('company_leave_policy', p),
};
