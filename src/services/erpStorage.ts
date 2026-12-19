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
  LoanApprovalStage,
  LoanRoleAssignment,
  StaffLoanApplication,
  PaymentVoucher,
  PayrollRun,
  Payslip,
  PayrollCalculationStructure,
  RmcMixDesign,
  RmcBatchRecord,
  RmcQualityInspection,
  ContractAdminContract,
  ContractAdminEvent,
  ChatMessage,
  ChatGroup,
  ChatUserPrefs,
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
  ModuleAccessPermission,
  PlatformAnnouncement,
  SupportRequest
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

const STORAGE_VERSION = 'v6_strict_tenant_isolation';

export function stampSeedCompanyId<T extends Record<string, any>>(rows: T[], companyId: number = 1): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.map(r => (r && r.companyId == null ? { ...r, companyId } : r));
}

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

export function normalizeBrandCompany<T extends Partial<Company>>(company: T): T {
  if (!company || typeof company !== 'object') return company;
  const next = { ...company };
  if (typeof next.name === 'string' && /\bapex\b/i.test(next.name)) {
    next.name = next.name.replace(/\bapex\b/gi, 'Civanta');
  }
  if (typeof next.code === 'string' && next.code.toUpperCase() === 'APEX-CIVIL') {
    next.code = 'CIVANTA-CIVIL';
  }
  if (typeof next.email === 'string' && /apexconstruction\.ng/i.test(next.email)) {
    next.email = next.email.replace(/apexconstruction\.ng/gi, 'civantaconstruction.ng');
  }
  if (typeof next.website === 'string' && /apexconstruction\.ng/i.test(next.website)) {
    next.website = next.website.replace(/apexconstruction\.ng/gi, 'civantaconstruction.ng');
  }
  return next;
}

export const erpStorage = {
  getCompanies: () => getStored<Company[]>('companies', initialCompanies).map(normalizeBrandCompany),
  saveCompanies: (c: Company[]) => setStored('companies', c.map(normalizeBrandCompany)),

  getActiveCompanyId: () => getStored<number>('active_company_id', initialCompanies[0].id),
  saveActiveCompanyId: (id: number) => setStored('active_company_id', id),

  getUsers: () => getStored<User[]>('users', initialUsers),
  saveUsers: (u: User[]) => setStored('users', u),

  getRoles: () => getStored<RoleDefinition[]>('roles', initialRoles),
  saveRoles: (r: RoleDefinition[]) => setStored('roles', r),

  getModulePermissions: () => getStored<ModuleAccessPermission[]>('module_permissions', initialModulePermissions),
  saveModulePermissions: (p: ModuleAccessPermission[]) => setStored('module_permissions', p),

  getEmployees: () => getStored<Employee[]>('employees', stampSeedCompanyId(initialEmployees)),
  saveEmployees: (e: Employee[]) => setStored('employees', e),

  getDepartments: () => getStored<Department[]>('departments', stampSeedCompanyId(initialDepartments)),
  saveDepartments: (d: Department[]) => setStored('departments', d),

  getProjects: () => getStored<Project[]>('projects', stampSeedCompanyId(initialProjects)),
  saveProjects: (p: Project[]) => setStored('projects', p),

  getProjectBudgets: () => getStored<ProjectBudget[]>('project_budgets', stampSeedCompanyId(initialProjectBudgets)),
  saveProjectBudgets: (b: ProjectBudget[]) => setStored('project_budgets', b),

  getCustomers: () => getStored<Customer[]>('customers', stampSeedCompanyId(initialCustomers)),
  saveCustomers: (c: Customer[]) => setStored('customers', c),

  getProjectLabourBudgets: () => getStored<ProjectLabourBudget[]>('project_labour_budgets', stampSeedCompanyId(initialProjectLabourBudgets)),
  saveProjectLabourBudgets: (b: ProjectLabourBudget[]) => setStored('project_labour_budgets', b),

  getProjectMaterialBudgets: () => getStored<ProjectMaterialBudget[]>('project_material_budgets', stampSeedCompanyId(initialProjectMaterialBudgets)),
  saveProjectMaterialBudgets: (b: ProjectMaterialBudget[]) => setStored('project_material_budgets', b),

  getProjectMilestones: () => getStored<ProjectMilestone[]>('project_milestones', stampSeedCompanyId(initialProjectMilestones)),
  saveProjectMilestones: (m: ProjectMilestone[]) => setStored('project_milestones', m),

  getProjectTasks: () => getStored<ProjectTask[]>('project_tasks', stampSeedCompanyId(initialProjectTasks)),
  saveProjectTasks: (t: ProjectTask[]) => setStored('project_tasks', t),

  getProjectStaff: () => getStored<ProjectStaffAssignment[]>('project_staff', stampSeedCompanyId(initialProjectStaff)),
  saveProjectStaff: (s: ProjectStaffAssignment[]) => setStored('project_staff', s),

  getProjectStaffHistory: () => getStored<ProjectStaffHistory[]>('project_staff_history', stampSeedCompanyId(initialProjectStaffHistory)),
  saveProjectStaffHistory: (h: ProjectStaffHistory[]) => setStored('project_staff_history', h),

  getProjectDelayNotes: () => getStored<ProjectDelayNote[]>('project_delay_notes', stampSeedCompanyId(initialProjectDelayNotes)),
  saveProjectDelayNotes: (n: ProjectDelayNote[]) => setStored('project_delay_notes', n),

  getQualityAssurance: () => getStored<ProjectQualityAssurance[]>('quality_assurance', stampSeedCompanyId(initialQualityAssurance)),
  saveQualityAssurance: (q: ProjectQualityAssurance[]) => setStored('quality_assurance', q),

  getProjectInvoices: () => getStored<ProjectInvoice[]>('project_invoices', stampSeedCompanyId(initialProjectInvoices)),
  saveProjectInvoices: (i: ProjectInvoice[]) => setStored('project_invoices', i),

  getDailySiteReports: () => getStored<DailySiteReport[]>('daily_site_reports', stampSeedCompanyId(initialDailySiteReports)),
  saveDailySiteReports: (r: DailySiteReport[]) => setStored('daily_site_reports', r),

  getProjectSchedules: () => getStored<ProjectScheduleTask[]>('project_schedules', stampSeedCompanyId(initialProjectSchedules)),
  saveProjectSchedules: (s: ProjectScheduleTask[]) => setStored('project_schedules', s),

  getDelayLogs: () => getStored<ProjectDelayLog[]>('delay_logs', stampSeedCompanyId(initialDelayLogs)),
  saveDelayLogs: (d: ProjectDelayLog[]) => setStored('delay_logs', d),

  getDailyLogs: () => getStored<ProjectDailyLog[]>('daily_logs', stampSeedCompanyId(initialDailyLogs)),
  saveDailyLogs: (l: ProjectDailyLog[]) => setStored('daily_logs', l),

  getSafetyIncidents: () => getStored<ProjectSafetyIncident[]>('safety_incidents', stampSeedCompanyId(initialSafetyIncidents)),
  saveSafetyIncidents: (s: ProjectSafetyIncident[]) => setStored('safety_incidents', s),

  getRFIs: (): ProjectRFI[] =>
    getStored<ProjectRFI[]>('rfis', stampSeedCompanyId(initialRFIs)).map(r => ({
      ...r,
      ccEmails: Array.isArray(r.ccEmails) ? r.ccEmails : [],
      replies: Array.isArray(r.replies) ? r.replies : []
    })),
  saveRFIs: (r: ProjectRFI[]) => setStored('rfis', r),

  getResourceTransfers: (): ResourceTransferRequisition[] =>
    getStored<ResourceTransferRequisition[]>('resource_transfers', stampSeedCompanyId(initialResourceTransfers)).map(t => ({
      ...t,
      approvalHistory: Array.isArray(t.approvalHistory) ? t.approvalHistory : []
    })),
  saveResourceTransfers: (t: ResourceTransferRequisition[]) => setStored('resource_transfers', t),

  getChangeOrders: () => getStored<ProjectChangeOrder[]>('change_orders', stampSeedCompanyId(initialChangeOrders)),
  saveChangeOrders: (c: ProjectChangeOrder[]) => setStored('change_orders', c),

  getDocuments: () => getStored<ProjectDocument[]>('documents', stampSeedCompanyId(initialDocuments)),
  saveDocuments: (d: ProjectDocument[]) => setStored('documents', d),

  getProjectActivities: () => getStored<ProjectActivity[]>('project_activities', stampSeedCompanyId(initialProjectActivities)),
  saveProjectActivities: (a: ProjectActivity[]) => setStored('project_activities', a),

  getInventory: (): InventoryItem[] => {
    const items = getStored<InventoryItem[]>('inventory', stampSeedCompanyId(initialInventory));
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

  getInventoryCategories: () => getStored<InventoryCategory[]>('inventory_categories', stampSeedCompanyId(initialInventoryCategories)),
  saveInventoryCategories: (c: InventoryCategory[]) => setStored('inventory_categories', c),

  getWarehouses: () => getStored<Warehouse[]>('warehouses', stampSeedCompanyId(initialWarehouses)),
  saveWarehouses: (w: Warehouse[]) => setStored('warehouses', w),

  getSuppliers: () => getStored<Supplier[]>('suppliers', stampSeedCompanyId(initialSuppliers)),
  saveSuppliers: (s: Supplier[]) => setStored('suppliers', s),

  getStockMovements: () => getStored<StockMovement[]>('stock_movements', stampSeedCompanyId(initialStockMovements)),
  saveStockMovements: (m: StockMovement[]) => setStored('stock_movements', m),

  getInventoryItemChanges: () => getStored<InventoryItemChange[]>('inventory_item_changes', stampSeedCompanyId(initialInventoryItemChanges)),
  saveInventoryItemChanges: (c: InventoryItemChange[]) => setStored('inventory_item_changes', c),

  getDispatchRequests: () => getStored<RequisitionDispatchRequest[]>('dispatch_requests', stampSeedCompanyId(initialDispatchRequests)),
  saveDispatchRequests: (d: RequisitionDispatchRequest[]) => setStored('dispatch_requests', d),

  getWaybills: (): Waybill[] =>
    getStored<Waybill[]>('waybills', stampSeedCompanyId(initialWaybills)).map(w => ({
      ...w,
      items: Array.isArray(w.items) ? w.items : []
    })),
  saveWaybills: (w: Waybill[]) => setStored('waybills', w),

  getGoodsReceivedNotes: () => getStored<GoodsReceivedNote[]>('goods_received_notes', stampSeedCompanyId(initialGoodsReceivedNotes)),
  saveGoodsReceivedNotes: (g: GoodsReceivedNote[]) => setStored('goods_received_notes', g),

  getRequisitions: (): Requisition[] =>
    getStored<Requisition[]>('requisitions', stampSeedCompanyId(initialRequisitions)).map(r => ({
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

  getMandatoryLoanOffices: () => getStored<string[]>('mandatory_loan_offices', ['HR Manager', 'Finance Manager']),
  saveMandatoryLoanOffices: (offices: string[]) => setStored('mandatory_loan_offices', offices),

  getPurchaseOrders: (): PurchaseOrder[] =>
    getStored<PurchaseOrder[]>('purchase_orders', stampSeedCompanyId(initialPurchaseOrders)).map(po => ({
      ...po,
      items: Array.isArray(po.items) ? po.items : [],
      approvalHistory: Array.isArray(po.approvalHistory) ? po.approvalHistory : [],
      messages: Array.isArray(po.messages) ? po.messages : []
    })),
  savePurchaseOrders: (p: PurchaseOrder[]) => setStored('purchase_orders', p),

  getSalaryAdvances: () => getStored<SalaryAdvance[]>('salary_advances', stampSeedCompanyId(initialSalaryAdvances)),
  saveSalaryAdvances: (a: SalaryAdvance[]) => setStored('salary_advances', a),

  getEmployeeLoans: () => getStored<EmployeeLoan[]>('employee_loans', stampSeedCompanyId(initialEmployeeLoans)),
  saveEmployeeLoans: (l: EmployeeLoan[]) => setStored('employee_loans', l),

  getLoanPayments: () => getStored<LoanPaymentRecord[]>('loan_payments', stampSeedCompanyId(initialLoanPayments)),
  saveLoanPayments: (p: LoanPaymentRecord[]) => setStored('loan_payments', p),

  getPayrollRuns: () => getStored<PayrollRun[]>('payroll_runs', stampSeedCompanyId(initialPayrollRuns)),
  savePayrollRuns: (r: PayrollRun[]) => setStored('payroll_runs', r),

  getPayrollStructure: () => getStored<PayrollCalculationStructure>('payroll_structure', initialPayrollStructure),
  savePayrollStructure: (s: PayrollCalculationStructure) => setStored('payroll_structure', s),

  getPayslips: () => getStored<Payslip[]>('payslips', stampSeedCompanyId(initialPayslips)),
  savePayslips: (p: Payslip[]) => setStored('payslips', p),

  getMixDesigns: () => getStored<RmcMixDesign[]>('mix_designs', stampSeedCompanyId(initialMixDesigns)),
  saveMixDesigns: (m: RmcMixDesign[]) => setStored('mix_designs', m),

  getBatchRecords: () => getStored<RmcBatchRecord[]>('batch_records', stampSeedCompanyId(initialBatchRecords)),
  saveBatchRecords: (b: RmcBatchRecord[]) => setStored('batch_records', b),

  getQualityInspections: () => getStored<RmcQualityInspection[]>('quality_inspections', stampSeedCompanyId(initialQualityInspections)),
  saveQualityInspections: (q: RmcQualityInspection[]) => setStored('quality_inspections', q),

  getContracts: () => getStored<ContractAdminContract[]>('contracts', stampSeedCompanyId(initialContracts)),
  saveContracts: (c: ContractAdminContract[]) => setStored('contracts', c),

  getContractEvents: () => getStored<ContractAdminEvent[]>('contract_events', stampSeedCompanyId(initialContractEvents)),
  saveContractEvents: (e: ContractAdminEvent[]) => setStored('contract_events', e),

  getChatMessages: () => {
    const base = getStored<ChatMessage[]>('chat_messages', stampSeedCompanyId(initialChatMessages));
    const metaMap = getStored<Record<string, Partial<ChatMessage>>>('chat_messages_meta', {});
    return base.map(msg => {
      const overlay = metaMap[String(msg.id)];
      return overlay ? { ...msg, ...overlay, id: msg.id } : msg;
    });
  },
  saveChatMessages: (m: ChatMessage[]) => {
    // Persist rich WhatsApp metadata overlay so Supabase base-column hydration never strips reactions/polls/replies/voice notes
    const metaMap: Record<string, Partial<ChatMessage>> = {};
    m.forEach(msg => {
      const rich: Partial<ChatMessage> = {};
      if (msg.createdAtIso) rich.createdAtIso = msg.createdAtIso;
      if (msg.senderId !== undefined) rich.senderId = msg.senderId;
      if (msg.messageType) rich.messageType = msg.messageType;
      if (msg.attachmentData) rich.attachmentData = msg.attachmentData;
      if (msg.voiceDuration !== undefined) rich.voiceDuration = msg.voiceDuration;
      if (msg.voiceWaveform) rich.voiceWaveform = msg.voiceWaveform;
      if (msg.replyTo) rich.replyTo = msg.replyTo;
      if (msg.reactions && Object.keys(msg.reactions).length > 0) rich.reactions = msg.reactions;
      if (msg.isEdited) rich.isEdited = msg.isEdited;
      if (msg.editedAt) rich.editedAt = msg.editedAt;
      if (msg.deletedForEveryone) rich.deletedForEveryone = msg.deletedForEveryone;
      if (msg.deletedFor && msg.deletedFor.length > 0) rich.deletedFor = msg.deletedFor;
      if (msg.isForwarded) rich.isForwarded = msg.isForwarded;
      if (msg.forwardedFrom) rich.forwardedFrom = msg.forwardedFrom;
      if (msg.starredBy && msg.starredBy.length > 0) rich.starredBy = msg.starredBy;
      if (msg.isPinned) rich.isPinned = msg.isPinned;
      if (msg.pinnedBy) rich.pinnedBy = msg.pinnedBy;
      if (msg.pinnedAt) rich.pinnedAt = msg.pinnedAt;
      if (msg.status) rich.status = msg.status;
      if (msg.deliveredTo && msg.deliveredTo.length > 0) rich.deliveredTo = msg.deliveredTo;
      if (msg.readBy && msg.readBy.length > 0) rich.readBy = msg.readBy;
      if (msg.poll) rich.poll = msg.poll;
      if (msg.mentions && msg.mentions.length > 0) rich.mentions = msg.mentions;
      if (Object.keys(rich).length > 0) {
        metaMap[String(msg.id)] = rich;
      }
    });
    try {
      localStorage.setItem('erp_chat_messages_meta', JSON.stringify(metaMap));
    } catch {
      // Ignore quota overflow for large attachments
    }
    setStored('chat_messages', m);
  },

  getChatGroups: (): ChatGroup[] => {
    const defaultGroups: ChatGroup[] = [
      {
        id: 'general-operations',
        name: 'General Operations',
        description: 'Cross-functional site, yard & procurement coordination',
        type: 'channel',
        members: [],
        admins: ['Super Admin', 'Managing Director'],
        avatarColor: '#2563eb',
        createdBy: 'System',
        createdAt: '2026-01-01',
        isSystem: true
      },
      {
        id: 'site-engineers',
        name: 'Site Engineers',
        description: 'Concrete pours, daily site logs, weather conditions & QA',
        type: 'channel',
        members: [],
        admins: ['Super Admin', 'Project Manager'],
        avatarColor: '#2563eb',
        createdBy: 'System',
        createdAt: '2026-01-01',
        isSystem: true
      },
      {
        id: 'procurement-vendors',
        name: 'Procurement & Vendors',
        description: 'Requisition reviews, supplier quotes, waybills & delivery tracking',
        type: 'channel',
        members: [],
        admins: ['Super Admin', 'Procurement Officer'],
        avatarColor: '#2563eb',
        createdBy: 'System',
        createdAt: '2026-01-01',
        isSystem: true
      },
      {
        id: 'executive-briefing',
        name: 'Executive Briefing',
        description: 'Contract variations, tender awards, finance IPC approvals & payroll',
        type: 'channel',
        members: [],
        admins: ['Super Admin', 'Managing Director'],
        avatarColor: '#2563eb',
        createdBy: 'System',
        createdAt: '2026-01-01',
        isSystem: true
      },
      {
        id: 'safety-compliance',
        name: 'Safety & HSE Compliance',
        description: 'Toolbox talks, HSE incidents, PPE compliance & safety audits',
        type: 'channel',
        members: [],
        admins: ['Super Admin', 'Project Manager'],
        avatarColor: '#dc2626',
        createdBy: 'System',
        createdAt: '2026-01-01',
        isSystem: true
      }
    ];
    return getStored<ChatGroup[]>('chat_groups', defaultGroups);
  },
  saveChatGroups: (groups: ChatGroup[]) => {
    try {
      localStorage.setItem('erp_chat_groups', JSON.stringify(groups));
    } catch {
      // Ignore storage error
    }
  },

  getChatUserPrefs: (userKey: string): ChatUserPrefs => {
    const empty: ChatUserPrefs = {
      pinnedChats: ['general-operations'],
      mutedChats: [],
      archivedChats: [],
      manualUnread: [],
      lastReadByChannel: {},
      draftsByChannel: {}
    };
    try {
      const raw = localStorage.getItem(`erp_chat_prefs_${userKey.toLowerCase().replace(/[^a-z0-9]/g, '_')}`);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      return {
        pinnedChats: Array.isArray(parsed.pinnedChats) ? parsed.pinnedChats : empty.pinnedChats,
        mutedChats: Array.isArray(parsed.mutedChats) ? parsed.mutedChats : [],
        archivedChats: Array.isArray(parsed.archivedChats) ? parsed.archivedChats : [],
        manualUnread: Array.isArray(parsed.manualUnread) ? parsed.manualUnread : [],
        lastReadByChannel: parsed.lastReadByChannel && typeof parsed.lastReadByChannel === 'object' ? parsed.lastReadByChannel : {},
        draftsByChannel: parsed.draftsByChannel && typeof parsed.draftsByChannel === 'object' ? parsed.draftsByChannel : {}
      };
    } catch {
      return empty;
    }
  },
  saveChatUserPrefs: (userKey: string, prefs: ChatUserPrefs) => {
    try {
      localStorage.setItem(
        `erp_chat_prefs_${userKey.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        JSON.stringify(prefs)
      );
    } catch {
      // Ignore storage error
    }
  },

  getAccountsLedger: () => getStored<AccountLedgerEntry[]>('accounts_ledger', stampSeedCompanyId(initialAccountsLedger)),
  saveAccountsLedger: (a: AccountLedgerEntry[]) => setStored('accounts_ledger', a),

  getAttendance: () => getStored<AttendanceRecord[]>('attendance', stampSeedCompanyId(initialAttendance)),
  saveAttendance: (a: AttendanceRecord[]) => setStored('attendance', a),

  getLeaves: () => getStored<LeaveRequest[]>('leaves', stampSeedCompanyId(initialLeaves)),
  saveLeaves: (l: LeaveRequest[]) => setStored('leaves', l),

  getLeaveBalances: () => getStored<LeaveBalance[]>('leave_balances', stampSeedCompanyId(initialLeaveBalances)),
  saveLeaveBalances: (b: LeaveBalance[]) => setStored('leave_balances', b),

  getJobVacancies: () => getStored<JobVacancy[]>('job_vacancies', stampSeedCompanyId(initialJobVacancies)),
  saveJobVacancies: (v: JobVacancy[]) => setStored('job_vacancies', v),

  getRecruitmentApplications: () => getStored<RecruitmentApplication[]>('recruitment_applications', stampSeedCompanyId(initialRecruitmentApplications)),
  saveRecruitmentApplications: (r: RecruitmentApplication[]) => setStored('recruitment_applications', r),

  getEmployeeArchives: () => getStored<EmployeeArchiveRecord[]>('employee_archives', stampSeedCompanyId(initialEmployeeArchives)),
  saveEmployeeArchives: (a: EmployeeArchiveRecord[]) => setStored('employee_archives', a),

  getEmployeeCustomFields: () => getStored<EmployeeCustomField[]>('employee_custom_fields', stampSeedCompanyId(initialEmployeeCustomFields)),
  saveEmployeeCustomFields: (f: EmployeeCustomField[]) => setStored('employee_custom_fields', f),

  getEmployeeDisabledColumns: () => getStored<string[]>('employee_disabled_columns', []),
  saveEmployeeDisabledColumns: (cols: string[]) => setStored('employee_disabled_columns', cols),

  getEquipment: () => getStored<Equipment[]>('equipment', stampSeedCompanyId(initialEquipment)),
  saveEquipment: (e: Equipment[]) => setStored('equipment', e),

  getVehicles: () => getStored<Vehicle[]>('vehicles', stampSeedCompanyId(initialVehicles)),
  saveVehicles: (v: Vehicle[]) => setStored('vehicles', v),

  getMaintenanceRecords: () => getStored<MaintenanceRecord[]>('maintenance_records', stampSeedCompanyId(initialMaintenanceRecords)),
  saveMaintenanceRecords: (m: MaintenanceRecord[]) => setStored('maintenance_records', m),

  getFuelConsumptions: () => getStored<FuelConsumption[]>('fuel_consumptions', stampSeedCompanyId(initialFuelConsumptions)),
  saveFuelConsumptions: (f: FuelConsumption[]) => setStored('fuel_consumptions', f),

  getAuditLogs: () => getStored<AuditLog[]>('audit_logs', stampSeedCompanyId(initialAuditLogs)),
  saveAuditLogs: (a: AuditLog[]) => setStored('audit_logs', a),

  getSystemLogs: () => getStored<SystemLog[]>('system_logs', stampSeedCompanyId(initialSystemLogs)),
  saveSystemLogs: (s: SystemLog[]) => setStored('system_logs', s),

  getAuthSessionLogs: () => getStored<AuthSessionLog[]>('auth_audit_logs', stampSeedCompanyId(initialAuthLogs)),
  saveAuthSessionLogs: (l: AuthSessionLog[]) => setStored('auth_audit_logs', l),

  getSupplierInvoices: () => getStored<SupplierInvoice[]>('supplier_invoices', stampSeedCompanyId(initialSupplierInvoices)),
  saveSupplierInvoices: (i: SupplierInvoice[]) => setStored('supplier_invoices', i),

  getCompanyLeavePolicy: () => getStored<CompanyLeavePolicy>('company_leave_policy', defaultCompanyLeavePolicy),
  saveCompanyLeavePolicy: (p: CompanyLeavePolicy) => setStored('company_leave_policy', p),

  getLoanApprovalStages: () => {
    const offices = getStored<string[]>('mandatory_loan_offices', ['HR Manager', 'Finance Manager']);
    const effectiveOffices = offices.length > 0 ? offices : ['HR Manager', 'Finance Manager'];
    const defaults: LoanApprovalStage[] = effectiveOffices.map((office, idx) => ({
      id: idx + 1,
      companyId: 1,
      stageOrder: idx + 1,
      stageName: `${office} Review`,
      approverRole: office,
      minAmount: 0,
      isActive: true,
      requiresComment: false,
      description: `Compulsory loan & advance sign-off from ${office}.`
    }));
    return getStored<LoanApprovalStage[]>('loan_approval_stages', defaults);
  },
  saveLoanApprovalStages: (stages: LoanApprovalStage[]) => setStored('loan_approval_stages', stages),

  getLoanRoleAssignments: () => getStored<LoanRoleAssignment[]>('loan_role_assignments', []),
  saveLoanRoleAssignments: (assignments: LoanRoleAssignment[]) => setStored('loan_role_assignments', assignments),

  getStaffLoanApplications: () => getStored<StaffLoanApplication[]>('staff_loan_applications', []),
  saveStaffLoanApplications: (apps: StaffLoanApplication[]) => setStored('staff_loan_applications', apps),

  getPaymentVouchers: () => getStored<PaymentVoucher[]>('payment_vouchers', []),
  savePaymentVouchers: (vouchers: PaymentVoucher[]) => setStored('payment_vouchers', vouchers),

  getPlatformAnnouncements: () => getStored<PlatformAnnouncement[]>('platform_announcements', []),
  savePlatformAnnouncements: (items: PlatformAnnouncement[]) => setStored('platform_announcements', items),

  getSupportRequests: () => getStored<SupportRequest[]>('support_requests', []),
  saveSupportRequests: (items: SupportRequest[]) => setStored('support_requests', items),
};
