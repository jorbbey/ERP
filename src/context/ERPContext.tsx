import React, { createContext, useContext, useState, useEffect } from 'react';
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
  ProjectRFIReply,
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
  DedicatedLoanApprovalRole,
  LoanApprovalStage,
  LoanRoleAssignment,
  StaffLoanApplication,
  LoanSupportingDocument,
  PaymentVoucher,
  PaymentVoucherAttachment,
  PaymentVoucherMethod,
  PaymentVoucherType,
  PayrollRun,
  Payslip,
  PayslipItemBreakdown,
  RmcMixDesign,
  RmcBatchRecord,
  RmcQualityInspection,
  ContractAdminContract,
  ContractAdminEvent,
  ChatMessage,
  ChatGroup,
  ChatPoll,
  ChatReplyRef,
  ChatPresenceUser,
  AccountLedgerEntry,
  Customer,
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
  InventoryCategory,
  Warehouse,
  InventoryItemChange,
  StockMovement,
  RequisitionDispatchRequest,
  Waybill,
  Supplier,
  GoodsReceivedNote,
  AttendanceRecord,
  LeaveRequest,
  LeaveBalance,
  RecruitmentApplication,
  JobVacancy,
  EmployeeArchiveRecord,
  EmployeeCustomField,
  UserRole,
  User,
  RoleDefinition,
  ModuleAccessPermission,
  ModuleKey,
  PermissionAction,
  ModuleActionPermissions,
  Equipment,
  Vehicle,
  MaintenanceRecord,
  FuelConsumption,
  AuditLog,
  SystemLog,
  SupplierInvoice,
  AuthSessionLog,
  CompanyLeavePolicy,
  PayrollCalculationStructure,
  PayrollCalculationItem,
  PlatformAnnouncement,
  SupportRequest
} from '../types';
import { erpStorage, normalizeBrandCompany, registerStorageSyncHook } from '../services/erpStorage';
import { inventoryService } from '../services/inventoryService';
import { warehouseService } from '../services/warehouseService';
import { stockMovementService } from '../services/stockMovementService';
import { requisitionService } from '../services/requisitionService';
import { dispatchService } from '../services/dispatchService';
import { waybillService } from '../services/waybillService';
import { supplierService } from '../services/supplierService';
import { purchaseOrderService } from '../services/purchaseOrderService';
import { grnService } from '../services/grnService';
import { loanWorkflowService } from '../services/loanWorkflowService';
import { paymentVoucherService } from '../services/paymentVoucherService';
import { employeeService } from '../services/employeeService';
import { departmentService } from '../services/departmentService';
import { attendanceService } from '../services/attendanceService';
import { leaveService } from '../services/leaveService';
import { recruitmentService } from '../services/recruitmentService';
import { payrollService, BulkPayslipUpdateOperation } from '../services/payrollService';
import { supabaseService } from '../services/supabaseService';
import { supabaseAuth } from '../services/supabaseAuth';
import { authAuditService } from '../services/authAuditService';
import { supplierInvoiceService } from '../services/supplierInvoiceService';
import { companyService, CompanyRegistrationData, ProvisionAccountData } from '../services/companyService';
import { sessionManager } from '../services/sessionManager';
import { chatRealtimeService, ChatRealtimeStatus } from '../services/chatRealtimeService';
import {
  DEFAULT_ROLE_DEFINITIONS,
  normalizeRoleName,
  isUserAccountActive,
  resolveEffectivePermissions,
  hasModuleAccess,
  canPerformAction,
  canEditRoleMatrix,
  canAssignRole,
  canManageUserRecord,
  filterRecordsByCompany,
  filterChildRecordsByParentIds
} from '../services/rbacService';

interface ERPContextType {
  // Multi-Company & Platform Oversight
  companies: Company[];
  activeCompany: Company;
  isRealSuperAdmin: boolean;
  setActiveCompanyId: (id: number) => void;
  updateCompany: (id: number, data: Partial<Company>) => void;
  superAdminUpdateCompany: (
    companyId: number,
    patch: {
      isActive?: boolean;
      trialStatus?: 'active' | 'expired' | 'converted';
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
  ) => Promise<{ success: boolean; error?: string }>;
  superAdminCreateCompany: (payload: {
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
    adminPassword?: string;
    isActive?: boolean;
    trialStatus?: 'active' | 'expired' | 'converted';
    subscriptionPlan?: string;
    trialEndDate?: string;
  }) => Promise<{ success: boolean; company?: Company; authProvisioned?: boolean; emailConfirmationRequired?: boolean; error?: string }>;
  platformCompanies: Company[];
  platformUsers: User[];
  platformEmployees: Employee[];
  platformProjects: Project[];
  platformAuditLogs: AuditLog[];
  platformSystemLogs: SystemLog[];
  platformAuthLogs: AuthSessionLog[];
  platformUsageByCompany: Array<{
    companyId: number;
    userCount: number;
    employeeCount: number;
    projectCount: number;
    documentCount: number;
    recordCount: number;
    estimatedStorageBytes: number;
    hasAdminAccount: boolean;
    hasLogo: boolean;
  }>;
  platformAnnouncements: PlatformAnnouncement[];
  activeCompanyAnnouncements: PlatformAnnouncement[];
  createPlatformAnnouncement: (data: Omit<PlatformAnnouncement, 'id' | 'publishedAt' | 'createdBy'>) => Promise<{ success: boolean; error?: string }>;
  togglePlatformAnnouncement: (id: number, isActive: boolean) => Promise<{ success: boolean; error?: string }>;
  deletePlatformAnnouncement: (id: number) => Promise<{ success: boolean; error?: string }>;
  supportRequests: SupportRequest[];
  platformSupportRequests: SupportRequest[];
  submitSupportRequest: (data: { subject: string; category: SupportRequest['category']; priority: SupportRequest['priority']; message: string }) => Promise<{ success: boolean; error?: string }>;
  updateSupportRequest: (id: number, patch: { status?: SupportRequest['status']; priority?: SupportRequest['priority']; adminNotes?: string }) => Promise<{ success: boolean; error?: string }>;
  refreshPlatformData: () => Promise<void>;

  // Auth, Users & RBAC Roles
  users: User[];
  roles: RoleDefinition[];
  modulePermissions: ModuleAccessPermission[];
  currentUser: User | null;
  effectivePermissions: Record<string, ModuleActionPermissions>;
  isPasswordRecoveryMode: boolean;
  canAccessModule: (moduleKey: ModuleKey | string) => boolean;
  canPerform: (moduleKey: ModuleKey | string, action: PermissionAction) => boolean;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  currentUserName: string;
  isImpersonating: boolean;
  loginAsEmployee: (emp: Employee) => void;
  stopImpersonation: () => void;

  // Supabase Authentication
  supabaseUser: any;
  supabaseSession: any;
  authLoading: boolean;
  signInWithSupabase: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signUpWithSupabase: (email: string, password: string, fullName?: string) => Promise<{ success: boolean; error?: string; session?: any }>;
  signOutWithSupabase: (reason?: string) => Promise<void>;
  sendPasswordResetEmail: (email: string) => Promise<{ success: boolean; error?: string }>;
  completePasswordReset: (newPassword: string) => Promise<{ success: boolean; error?: string }>;
  createOrLinkUserAccount: (params: {
    employeeId?: number;
    companyId: number;
    name: string;
    email: string;
    role: UserRole;
    password?: string;
    status?: User['status'];
  }) => Promise<{ success: boolean; user?: User; employee?: Employee; error?: string }>;
  updateUserRoleAndStatus: (
    userId: number,
    updates: { role?: UserRole; status?: User['status']; employeeId?: number | null }
  ) => { success: boolean; error?: string };
  saveUserModulePermissions: (
    userId: number,
    entries: Array<{ moduleKey: ModuleKey; hasAccess: boolean; actions: ModuleActionPermissions }>
  ) => { success: boolean; error?: string };
  resetUserModulePermissions: (userId: number) => { success: boolean; error?: string };
  updateRoleDefinition: (
    roleId: number,
    updates: { permissions?: Record<string, ModuleActionPermissions>; moduleKeys?: string[]; description?: string }
  ) => { success: boolean; error?: string };

  // Projects
  projects: Project[];
  projectBudgets: ProjectBudget[];
  projectSchedules: ProjectScheduleTask[];
  delayLogs: ProjectDelayLog[];
  dailyLogs: ProjectDailyLog[];
  safetyIncidents: ProjectSafetyIncident[];
  rfis: ProjectRFI[];
  changeOrders: ProjectChangeOrder[];
  documents: ProjectDocument[];
  projectActivities: ProjectActivity[];
  addProject: (p: Omit<Project, 'id' | 'spent' | 'progressPercent'>) => void;
  updateProject: (id: number, data: Partial<Project>) => void;
  deleteProject: (id: number) => void;
  updateProjectProgress: (id: number, percent: number) => void;
  addBudget: (b: Omit<ProjectBudget, 'id'>) => void;
  updateBudget: (id: number, data: Partial<ProjectBudget>) => void;
  deleteBudget: (id: number) => void;
  addScheduleTask: (s: Omit<ProjectScheduleTask, 'id'>) => void;
  updateScheduleTask: (id: number, progress: number, status: ProjectScheduleTask['status']) => void;
  updateScheduleTaskFull: (id: number, data: Partial<ProjectScheduleTask>) => void;
  deleteScheduleTask: (id: number) => void;
  addDelayLog: (d: Omit<ProjectDelayLog, 'id'>) => void;
  addDailyLog: (l: Omit<ProjectDailyLog, 'id'>) => void;
  addSafetyIncident: (s: Omit<ProjectSafetyIncident, 'id'>) => void;
  addRFI: (r: Omit<ProjectRFI, 'id'>) => void;
  replyToRFI: (id: number, message: string, markResolved?: boolean) => void;
  resolveRFI: (id: number, resolution: string) => void;
  resourceTransfers: ResourceTransferRequisition[];
  createResourceTransfer: (t: Omit<ResourceTransferRequisition, 'id' | 'transferNo' | 'status' | 'requestedDate' | 'requestedBy' | 'approvalHistory'>) => ResourceTransferRequisition;
  updateResourceTransferStatus: (id: number, status: ResourceTransferRequisition['status'], comments?: string) => void;
  addChangeOrder: (c: Omit<ProjectChangeOrder, 'id'>) => void;
  addDocument: (d: Omit<ProjectDocument, 'id'>) => void;
  updateDocument: (id: number, data: Partial<ProjectDocument>) => void;
  deleteDocument: (id: number) => void;
  addProjectActivity: (a: Omit<ProjectActivity, 'id' | 'timestamp'>) => void;

  // Project Submodules
  customers: Customer[];
  addCustomer: (c: Omit<Customer, 'id'>) => void;
  labourBudgets: ProjectLabourBudget[];
  addLabourBudget: (l: Omit<ProjectLabourBudget, 'id'>) => void;
  updateLabourBudget: (id: number, data: Partial<ProjectLabourBudget>) => void;
  deleteLabourBudget: (id: number) => void;
  materialBudgets: ProjectMaterialBudget[];
  addMaterialBudget: (m: Omit<ProjectMaterialBudget, 'id'>) => void;
  updateMaterialBudget: (id: number, data: Partial<ProjectMaterialBudget>) => void;
  deleteMaterialBudget: (id: number) => void;
  milestones: ProjectMilestone[];
  addMilestone: (m: Omit<ProjectMilestone, 'id'>) => void;
  updateMilestone: (id: number, data: Partial<ProjectMilestone>) => void;
  deleteMilestone: (id: number) => void;
  projectTasks: ProjectTask[];
  addProjectTask: (t: Omit<ProjectTask, 'id'>) => void;
  updateProjectTask: (id: number, data: Partial<ProjectTask>) => void;
  deleteProjectTask: (id: number) => void;
  projectStaff: ProjectStaffAssignment[];
  assignProjectStaff: (s: Omit<ProjectStaffAssignment, 'id'>) => void;
  removeProjectStaff: (id: number) => void;
  projectStaffHistory: ProjectStaffHistory[];
  delayNotes: ProjectDelayNote[];
  addDelayNote: (n: Omit<ProjectDelayNote, 'id'>) => void;
  updateDelayNote: (id: number, data: Partial<ProjectDelayNote>) => void;
  deleteDelayNote: (id: number) => void;
  qualityAssurance: ProjectQualityAssurance[];
  addQualityAssurance: (q: Omit<ProjectQualityAssurance, 'id'>) => void;
  updateQualityAssurance: (id: number, data: Partial<ProjectQualityAssurance>) => void;
  deleteQualityAssurance: (id: number) => void;
  projectInvoices: ProjectInvoice[];
  addProjectInvoice: (i: Omit<ProjectInvoice, 'id'>) => void;
  updateProjectInvoice: (id: number, data: Partial<ProjectInvoice>) => void;
  dailySiteReports: DailySiteReport[];
  addDailySiteReport: (r: Omit<DailySiteReport, 'id'>) => void;

  // Inventory
  inventory: InventoryItem[];
  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => void;
  updateInventoryItem: (id: number, data: Partial<InventoryItem>) => void;
  deleteInventoryItem: (id: number) => void;
  adjustStock: (id: number, delta: number, reason?: string, warehouseName?: string) => void;
  inventoryCategories: InventoryCategory[];
  addInventoryCategory: (cat: Omit<InventoryCategory, 'id'>) => void;
  updateInventoryCategory: (id: number, data: Partial<InventoryCategory>) => void;
  deleteInventoryCategory: (id: number) => void;
  inventoryItemChanges: InventoryItemChange[];

  // Warehouses
  warehouses: Warehouse[];
  addWarehouse: (wh: Omit<Warehouse, 'id'>) => void;
  updateWarehouse: (id: number, data: Partial<Warehouse>) => void;
  deleteWarehouse: (id: number) => void;

  // Stock Movement & Operations
  stockMovements: StockMovement[];
  recordStockMovement: (data: Omit<StockMovement, 'id' | 'createdAt'>) => void;
  transferStock: (params: {
    itemId: number;
    quantity: number;
    sourceWarehouseId: number;
    sourceWarehouseName: string;
    targetWarehouseId: number;
    targetWarehouseName: string;
    reason: string;
    projectId?: number;
    projectName?: string;
  }) => { success: boolean; error?: string };
  receiveStock: (params: {
    itemId: number;
    quantity: number;
    date?: string;
    supplierMode?: 'existing' | 'new' | 'none';
    supplierId?: number;
    supplierName?: string;
    newSupplier?: {
      companyName: string;
      contactPerson?: string;
      phone?: string;
      email?: string;
      address?: string;
      category?: string;
    };
    warehouseId?: number;
    warehouseName: string;
    referenceNumber?: string;
    notes?: string;
  }) => { success: boolean; error?: string; updatedItem?: InventoryItem; movement?: StockMovement };
  issueStock: (params: {
    itemId: number;
    quantity: number;
    destinationType: 'project' | 'site' | 'warehouse' | 'department' | 'employee';
    projectId?: number;
    projectName?: string;
    targetWarehouseId?: number;
    targetWarehouseName?: string;
    department?: string;
    employeeId?: number;
    employeeName?: string;
    destinationDetails?: string;
    recipientName: string;
    date?: string;
    purpose: string;
    referenceNumber?: string;
    notes?: string;
    requisitionId?: number;
    requisitionNo?: string;
  }) => { success: boolean; error?: string; updatedItem?: InventoryItem; movement?: StockMovement };
  allocateStock: (itemId: number, quantity: number, notes?: string) => { success: boolean; error?: string };
  deallocateStock: (itemId: number, quantity: number) => { success: boolean; error?: string };
  dispatchAllocatedStock: (params: {
    itemId: number;
    quantity: number;
    projectId: number;
    projectName?: string;
    carrierName: string;
    vehicleNumber: string;
    driverPhone?: string;
    recipientName?: string;
    requisitionNo?: string;
    notes?: string;
    gatePassNo?: string;
  }) => { success: boolean; waybill?: Waybill; error?: string };

  // Requisitions & Dispatches
  requisitions: Requisition[];
  createRequisition: (r: Omit<Requisition, 'id' | 'requisitionNo' | 'status' | 'requisitionDate'>) => void;
  updateRequisitionStatus: (id: number, status: Requisition['status'], comments?: string) => void;
  flagRequisitionForClarification: (id: number, reason: string) => void;
  provideRequisitionClarification: (id: number, response: string) => void;
  addRequisitionMessage: (requisitionId: number, message: string) => void;
  mandatoryRequisitionOffices: string[];
  updateMandatoryRequisitionOffices: (offices: string[]) => void;
  mandatoryLoanOffices: string[];
  updateMandatoryLoanOffices: (offices: string[]) => void;
  dispatchRequests: RequisitionDispatchRequest[];
  createDispatchRequest: (data: Omit<RequisitionDispatchRequest, 'id' | 'requestedAt' | 'status'>) => void;
  executeDispatch: (params: {
    dispatchRequestId?: number;
    requisitionId: number;
    requisitionNo: string;
    inventoryItemId: number;
    quantity: number;
    sourceWarehouseId: number;
    sourceWarehouseName: string;
    destinationProjectId: number;
    destinationProjectName: string;
    carrierName: string;
    vehicleNumber: string;
    driverPhone?: string;
    notes?: string;
  }) => { success: boolean; error?: string };

  // Waybills
  waybills: Waybill[];
  createWaybill: (data: Omit<Waybill, 'id' | 'createdAt' | 'status'>) => void;
  markWaybillDelivered: (id: number, receivedBy: string, notes?: string) => void;

  // Procurement & Suppliers
  suppliers: Supplier[];
  addSupplier: (data: Omit<Supplier, 'id' | 'createdAt'>) => Supplier;
  updateSupplier: (id: number, data: Partial<Supplier>) => void;
  deleteSupplier: (id: number) => void;
  purchaseOrders: PurchaseOrder[];
  createPurchaseOrder: (p: Omit<PurchaseOrder, 'id' | 'poNumber' | 'status' | 'orderDate'>) => void;
  updatePOStatus: (id: number, status: PurchaseOrder['status'], rejectionReason?: string) => void;
  addPOMessage: (id: number, message: string) => void;
  submitPOToAccounts: (id: number, notes?: string) => { success: boolean; po?: PurchaseOrder; error?: string };
  reviewPOByAccounts: (
    id: number,
    decision: 'verify' | 'authorize' | 'info_requested' | 'reject',
    notes?: string
  ) => { success: boolean; po?: PurchaseOrder; error?: string };
  goodsReceivedNotes: GoodsReceivedNote[];
  createGRN: (data: Parameters<typeof grnService.createGRN>[0]) => { success: boolean; error?: string };

  // HR & Employees
  employees: Employee[];
  departments: Department[];
  attendance: AttendanceRecord[];
  leaves: LeaveRequest[];
  leaveBalances: LeaveBalance[];
  jobVacancies: JobVacancy[];
  recruitmentApplications: RecruitmentApplication[];
  employeeArchives: EmployeeArchiveRecord[];
  employeeCustomFields: EmployeeCustomField[];
  disabledColumns: string[];
  salaryAdvances: SalaryAdvance[];
  employeeLoans: EmployeeLoan[];

  addEmployee: (e: Omit<Employee, 'id' | 'code'> & { code?: string }) => Employee;
  updateEmployee: (id: number, data: Partial<Employee>) => void;
  archiveEmployee: (id: number, reason: string) => boolean;
  restoreEmployee: (id: number) => boolean;
  deleteEmployeePermanently: (id: number) => boolean;
  toggleDisabledColumn: (columnKey: string) => void;
  addCustomField: (field: Omit<EmployeeCustomField, 'id'>) => void;

  addDepartment: (d: Omit<Department, 'id'>) => Department;
  updateDepartment: (id: number, data: Partial<Department>) => void;
  deleteDepartment: (id: number) => void;
  assignDepartmentHead: (deptId: number, empId: number, headName: string, title?: string) => void;

  clockIn: (employeeId?: number) => { success: boolean; record?: AttendanceRecord; error?: string };
  clockOut: (employeeId?: number) => { success: boolean; record?: AttendanceRecord; error?: string };
  recordManualAttendance: (data: { employeeId: number; attendanceDate: string; checkIn?: string; checkOut?: string; status: AttendanceRecord['status']; notes?: string }) => void;
  requestAttendanceCorrection: (id: number, reason: string) => boolean;
  decideAttendanceCorrection: (id: number, status: 'Approved' | 'Rejected', notes?: string) => boolean;

  createLeaveRequest: (data: { employeeId: number; leaveType: LeaveRequest['leaveType']; startDate: string; endDate: string; reason: string }) => LeaveRequest;
  decideLeaveRequest: (id: number, status: 'Approved' | 'Rejected', comments?: string, rejectionReason?: string) => void;
  cancelLeaveRequest: (id: number) => void;

  createJobVacancy: (data: Omit<JobVacancy, 'id' | 'postedDate'>) => JobVacancy;
  updateJobVacancy: (id: number, data: Partial<JobVacancy>) => void;
  createRecruitmentApplication: (data: Omit<RecruitmentApplication, 'id' | 'appliedDate' | 'status'>) => RecruitmentApplication;
  updateApplicationStage: (id: number, status: RecruitmentApplication['status'], details?: { interviewDate?: string; interviewer?: string; rating?: number; notes?: string; rejectionReason?: string }) => void;
  hireCandidate: (params: { applicationId: number; salary: number; hireDate?: string; role?: UserRole }) => { success: boolean; employee?: Employee; error?: string };

  requestSalaryAdvance: (a: Omit<SalaryAdvance, 'id' | 'requestDate' | 'status'>) => { success: boolean; advance?: SalaryAdvance; error?: string };
  decideSalaryAdvance: (id: number, status: 'Approved' | 'Rejected', comments?: string) => { success: boolean; advance?: SalaryAdvance; error?: string };
  approveSalaryAdvanceStage: (advanceId: number, comments?: string) => {
    success: boolean;
    advance?: SalaryAdvance;
    isFinalApproval?: boolean;
    error?: string;
  };
  requestSalaryAdvanceInfo: (advanceId: number, requestNote: string) => {
    success: boolean;
    advance?: SalaryAdvance;
    error?: string;
  };
  submitSalaryAdvanceInfoResponse: (advanceId: number, responseNote: string) => {
    success: boolean;
    advance?: SalaryAdvance;
    error?: string;
  };
  rejectSalaryAdvance: (advanceId: number, reason: string) => {
    success: boolean;
    advance?: SalaryAdvance;
    error?: string;
  };
  createEmployeeLoan: (l: Omit<EmployeeLoan, 'id' | 'repaidAmount' | 'status'>) => void;
  markLoanInstallmentPaid: (loanId: number, amount: number, options?: { paymentMethod?: string; referenceNumber?: string; notes?: string }) => void;
  loanPayments: LoanPaymentRecord[];
  recordLoanPayment: (payment: Omit<LoanPaymentRecord, 'id' | 'createdAt'>) => LoanPaymentRecord;

  // Staff Loan & Advance Dedicated Roles + Configurable Approval Workflow
  loanApprovalStages: LoanApprovalStage[];
  loanRoleAssignments: LoanRoleAssignment[];
  staffLoanApplications: StaffLoanApplication[];
  assignLoanApprovalRole: (params: { userId: number; loanRole: DedicatedLoanApprovalRole }) => {
    success: boolean;
    assignment?: LoanRoleAssignment;
    error?: string;
  };
  revokeLoanApprovalRole: (assignmentId: number) => {
    success: boolean;
    error?: string;
  };
  saveLoanApprovalStages: (stages: LoanApprovalStage[]) => { success: boolean; stages?: LoanApprovalStage[]; error?: string };
  submitStaffLoanApplication: (params: {
    employeeId?: number;
    requestedAmount: number;
    purpose: string;
    repaymentMonths: number;
    proposedStartDate: string;
    attachments?: LoanSupportingDocument[];
  }) => { success: boolean; application?: StaffLoanApplication; error?: string };
  approveStaffLoanStage: (applicationId: number, comments?: string) => {
    success: boolean;
    application?: StaffLoanApplication;
    createdLoan?: EmployeeLoan;
    isFinalApproval?: boolean;
    error?: string;
  };
  requestStaffLoanInfo: (applicationId: number, requestNote: string) => {
    success: boolean;
    application?: StaffLoanApplication;
    error?: string;
  };
  submitStaffLoanInfoResponse: (
    applicationId: number,
    responseNote: string,
    newAttachments?: LoanSupportingDocument[]
  ) => { success: boolean; application?: StaffLoanApplication; error?: string };
  rejectStaffLoanApplication: (applicationId: number, reason: string) => {
    success: boolean;
    application?: StaffLoanApplication;
    error?: string;
  };
  cancelStaffLoanApplication: (applicationId: number, reason?: string) => {
    success: boolean;
    application?: StaffLoanApplication;
    error?: string;
  };

  // Payroll
  payrollRuns: PayrollRun[];
  payslips: Payslip[];
  payrollStructure: PayrollCalculationStructure;
  updatePayrollStructure: (structure: PayrollCalculationStructure) => void;
  processPayrollMonth: (monthYear: string, customItems?: PayrollCalculationItem[]) => void;
  finalizePayrollRun: (runId: number) => void;
  reopenPayrollRun: (runId: number) => void;
  markPayrollPaid: (runId: number) => void;
  importPayrollCSV: (csvContent: string) => { success: boolean; run?: PayrollRun; error?: string };
  updatePayslipComponents: (
    payslipId: number,
    updates: {
      basicSalary: number;
      itemBreakdown: PayslipItemBreakdown[];
      loanDeduction: number;
      recomputePercentageItems?: boolean;
      notes?: string;
    }
  ) => { success: boolean; payslip?: Payslip; run?: PayrollRun; error?: string };
  bulkUpdatePayslipComponents: (
    payslipIds: number[],
    operation: BulkPayslipUpdateOperation
  ) => { success: boolean; updatedCount: number; updatedPayslips?: Payslip[]; error?: string };
  sendPayslipToEmployee: (
    payslipId: number,
    deliveryEmail?: string
  ) => { success: boolean; payslip?: Payslip; error?: string };
  bulkSendPayslips: (payrollRunId: number) => { success: boolean; sentCount: number; error?: string };

  // RMC Operations
  mixDesigns: RmcMixDesign[];
  batchRecords: RmcBatchRecord[];
  qualityInspections: RmcQualityInspection[];
  addMixDesign: (m: Omit<RmcMixDesign, 'id'>) => void;
  dispatchBatchTicket: (b: Omit<RmcBatchRecord, 'id' | 'ticketNo' | 'batchTime' | 'status'>) => void;
  recordQualityInspection: (q: Omit<RmcQualityInspection, 'id'>) => void;

  // Contracts
  contracts: ContractAdminContract[];
  contractEvents: ContractAdminEvent[];
  addContract: (c: Omit<ContractAdminContract, 'id'>) => void;
  addContractEvent: (e: Omit<ContractAdminEvent, 'id'>) => void;

  // Chat (Full WhatsApp-Grade Real-Time Team Chat)
  chatMessages: ChatMessage[];
  chatGroups: ChatGroup[];
  onlineChatUsers: ChatPresenceUser[];
  typingByChannel: Record<string, string[]>;
  chatRealtimeStatus: ChatRealtimeStatus;
  sendMessage: (
    text: string,
    channelId?: string,
    attachment?: { name: string; type: string; size: string; data?: string },
    options?: {
      replyTo?: ChatReplyRef | null;
      messageType?: ChatMessage['messageType'];
      voiceDuration?: number;
      voiceWaveform?: number[];
      poll?: ChatPoll | null;
      mentions?: string[];
      isForwarded?: boolean;
      forwardedFrom?: string;
    }
  ) => ChatMessage | null;
  editChatMessage: (messageId: number, newText: string) => void;
  deleteChatMessage: (messageId: number, forEveryone: boolean) => void;
  toggleChatReaction: (messageId: number, emoji: string) => void;
  toggleStarChatMessage: (messageId: number) => void;
  togglePinChatMessage: (messageId: number) => void;
  forwardChatMessages: (messageIds: number[], targetChannelIds: string[]) => void;
  voteChatPoll: (messageId: number, optionId: string) => void;
  clearChannelMessages: (channelId: string) => void;
  markChannelMessagesRead: (channelId: string) => void;
  createChatGroup: (data: { name: string; description: string; members: string[]; avatarColor?: string }) => ChatGroup;
  updateChatGroup: (groupId: string, updates: Partial<Pick<ChatGroup, 'name' | 'description' | 'members' | 'admins' | 'avatarColor'>>) => void;
  leaveChatGroup: (groupId: string) => void;
  broadcastTyping: (channelId: string, isTyping: boolean) => void;
  setChatPresenceChannel: (channelId: string) => void;

  // Accounting & Payment Vouchers
  accountsLedger: AccountLedgerEntry[];
  paymentVouchers: PaymentVoucher[];
  createPaymentVoucher: (params: {
    voucherType: PaymentVoucherType;
    supplierId?: number;
    vendorName: string;
    vendorContact?: string;
    vendorBankDetails?: string;
    purchaseOrderId?: number;
    poNumber?: string;
    goodsReceivedNoteId?: number;
    grnNumber?: string;
    supplierInvoiceId?: number;
    invoiceNumber?: string;
    maintenanceRecordId?: number;
    serviceReference?: string;
    serviceCategory?: string;
    projectId?: number;
    projectName?: string;
    paymentPurpose: string;
    amount: number;
    voucherDate?: string;
    paymentMethod: PaymentVoucherMethod | string;
    referenceNumber?: string;
    attachments?: PaymentVoucherAttachment[];
  }) => { success: boolean; voucher?: PaymentVoucher; error?: string };
  reviewPaymentVoucher: (voucherId: number, reviewNotes?: string) => { success: boolean; voucher?: PaymentVoucher; error?: string };
  approvePaymentVoucher: (voucherId: number, approvalNotes?: string) => { success: boolean; voucher?: PaymentVoucher; error?: string };
  recordPaymentVoucherDisbursement: (params: {
    voucherId: number;
    paymentDate: string;
    paymentMethod: PaymentVoucherMethod | string;
    referenceNumber: string;
    paymentNotes?: string;
    receiptAttachment?: PaymentVoucherAttachment;
  }) => { success: boolean; voucher?: PaymentVoucher; error?: string };
  rejectPaymentVoucher: (voucherId: number, reason: string) => { success: boolean; voucher?: PaymentVoucher; error?: string };
  cancelPaymentVoucher: (voucherId: number, reason?: string) => { success: boolean; voucher?: PaymentVoucher; error?: string };
  attachPaymentVoucherDocument: (
    voucherId: number,
    attachment: PaymentVoucherAttachment
  ) => { success: boolean; voucher?: PaymentVoucher; error?: string };

  // Fleet & Equipment (Plant & Machinery)
  equipment: Equipment[];
  vehicles: Vehicle[];
  maintenanceRecords: MaintenanceRecord[];
  fuelConsumptions: FuelConsumption[];
  addEquipment: (e: Omit<Equipment, 'id'>) => void;
  updateEquipment: (id: number, data: Partial<Equipment>) => void;
  deleteEquipment: (id: number) => void;
  addVehicle: (v: Omit<Vehicle, 'id'>) => void;
  updateVehicle: (id: number, data: Partial<Vehicle>) => void;
  deleteVehicle: (id: number) => void;
  addMaintenanceRecord: (m: Omit<MaintenanceRecord, 'id'>) => void;
  updateMaintenanceRecord: (id: number, data: Partial<MaintenanceRecord>) => void;
  addFuelConsumption: (f: Omit<FuelConsumption, 'id'>) => void;

  // Audit Trail & System Integrity Logs
  auditLogs: AuditLog[];
  systemLogs: SystemLog[];
  addAuditLog: (l: Omit<AuditLog, 'id' | 'createdAt'>) => void;
  addSystemLog: (s: { module: string; message?: string; logType?: 'info' | 'warning' | 'error' | 'security'; action?: string; description?: string; severity?: 'info' | 'warning' | 'error' | 'security'; user?: string }) => void;
  refreshAuditLogs: () => Promise<void>;

  // Supplier Invoices
  supplierInvoices: SupplierInvoice[];
  addSupplierInvoice: (data: Omit<SupplierInvoice, 'id' | 'createdAt'>) => { invoice: SupplierInvoice; isDuplicate: boolean };
  updateSupplierInvoice: (id: number, data: Partial<SupplierInvoice>) => void;

  // Individual Payroll Entry
  createIndividualPayrollEntry: (params: Parameters<typeof payrollService.createIndividualPayrollEntry>[0]) => ReturnType<typeof payrollService.createIndividualPayrollEntry>;

  // Company Leave Policy & Custom Entitlement
  companyLeavePolicy: CompanyLeavePolicy;
  updateCompanyLeavePolicy: (policy: Partial<CompanyLeavePolicy>) => void;
  setEmployeeCustomEntitlement: (employeeId: number, customDays: number, notes?: string) => void;

  // Authentication & Session Integrity Logs
  authLogs: AuthSessionLog[];
  recordAuthEvent: (event: Parameters<typeof authAuditService.recordAuthEvent>[0]) => AuthSessionLog;
  refreshAuthLogs: () => Promise<void>;

  // Company Onboarding & Workspace Registration (Async DB-backed)
  registerCompanyWorkspace: (data: CompanyRegistrationData) => Promise<{
    success: boolean;
    company?: Company;
    emailConfirmationRequired?: boolean;
    error?: string;
  }>;

  // Employee Login Account Provisioning (Admin-controlled)
  provisionEmployeeAccount: (data: ProvisionAccountData) => Promise<{
    success: boolean;
    employee?: Employee;
    user?: User;
    error?: string;
  }>;
  updateEmployeeLoginStatus: (employeeId: number, status: 'Active' | 'Suspended' | 'Deactivated') => boolean;
  revokeEmployeeLoginAccess: (employeeId: number) => boolean;

  // Bulk Excel Imports
  bulkImportInventory: (items: any[]) => { successCount: number; failedCount: number; errors?: string[] };
  bulkImportEmployees: (emps: any[]) => { successCount: number; failedCount: number; errors?: string[] };
  bulkImportSuppliers: (sups: any[]) => { successCount: number; failedCount: number; errors?: string[] };
  bulkImportProjects: (prjs: any[]) => { successCount: number; failedCount: number; errors?: string[] };
}

const ERPContext = createContext<ERPContextType | undefined>(undefined);

export const ERPProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Multi-Company & Auth/RBAC Identity
  const [companies, setCompanies] = useState<Company[]>(() => erpStorage.getCompanies());
  const [activeCompanyId, setActiveCompanyIdState] = useState<number>(() => erpStorage.getActiveCompanyId());
  const [users, setUsers] = useState<User[]>(() => erpStorage.getUsers());
  const [roles, setRoles] = useState<RoleDefinition[]>(() => {
    const stored = erpStorage.getRoles();
    return stored && stored.length > 0 ? stored : DEFAULT_ROLE_DEFINITIONS;
  });
  const [modulePermissions, setModulePermissions] = useState<ModuleAccessPermission[]>(() => erpStorage.getModulePermissions());
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const sess = sessionManager.getActiveSession();
    if (!sess) return null;
    const allUsers = erpStorage.getUsers();
    const matched = allUsers.find(
      u => (sess.userId && u.id === sess.userId) || (sess.user?.email && u.email.toLowerCase() === sess.user.email.toLowerCase())
    );
    return matched || null;
  });

  // Role & Impersonation (defaults least-privileged until verified DB session loads)
  const [activeRole, setActiveRoleState] = useState<UserRole>(() => {
    const sess = sessionManager.getActiveSession();
    return sess?.userRole ? normalizeRoleName(sess.userRole) : 'Staff';
  });
  const [currentUserName, setCurrentUserName] = useState<string>(() => {
    const sess = sessionManager.getActiveSession();
    return sess?.userName || '';
  });
  const [isImpersonating, setIsImpersonating] = useState<boolean>(false);
  const [isPasswordRecoveryMode, setIsPasswordRecoveryMode] = useState<boolean>(false);

  // Entities
  const [employees, setEmployees] = useState<Employee[]>(() => erpStorage.getEmployees());
  const [departments, setDepartments] = useState<Department[]>(() => erpStorage.getDepartments());
  const [projects, setProjects] = useState<Project[]>(() => {
    const loaded = erpStorage.getProjects() || [];
    return loaded.map(p => ({
      ...p,
      assignedEngineers: (p.assignedEngineers && p.assignedEngineers.length > 0) ? p.assignedEngineers : [p.manager || 'Resident Engineer']
    }));
  });
  const [projectBudgets, setProjectBudgets] = useState<ProjectBudget[]>(() => erpStorage.getProjectBudgets());
  const [projectSchedules, setProjectSchedules] = useState<ProjectScheduleTask[]>(() => erpStorage.getProjectSchedules());
  const [delayLogs, setDelayLogs] = useState<ProjectDelayLog[]>(() => erpStorage.getDelayLogs());
  const [dailyLogs, setDailyLogs] = useState<ProjectDailyLog[]>(() => erpStorage.getDailyLogs());
  const [safetyIncidents, setSafetyIncidents] = useState<ProjectSafetyIncident[]>(() => erpStorage.getSafetyIncidents());
  const [rfis, setRfis] = useState<ProjectRFI[]>(() => erpStorage.getRFIs());
  const [resourceTransfers, setResourceTransfers] = useState<ResourceTransferRequisition[]>(() => erpStorage.getResourceTransfers());
  const [changeOrders, setChangeOrders] = useState<ProjectChangeOrder[]>(() => erpStorage.getChangeOrders());
  const [documents, setDocuments] = useState<ProjectDocument[]>(() => erpStorage.getDocuments());
  const [projectActivities, setProjectActivities] = useState<ProjectActivity[]>(() => erpStorage.getProjectActivities());

  // Project Submodules State
  const [customers, setCustomers] = useState<Customer[]>(() => erpStorage.getCustomers());
  const [labourBudgets, setLabourBudgets] = useState<ProjectLabourBudget[]>(() => erpStorage.getProjectLabourBudgets());
  const [materialBudgets, setMaterialBudgets] = useState<ProjectMaterialBudget[]>(() => erpStorage.getProjectMaterialBudgets());
  const [milestones, setMilestones] = useState<ProjectMilestone[]>(() => erpStorage.getProjectMilestones());
  const [projectTasks, setProjectTasks] = useState<ProjectTask[]>(() => erpStorage.getProjectTasks());
  const [projectStaff, setProjectStaff] = useState<ProjectStaffAssignment[]>(() => erpStorage.getProjectStaff());
  const [projectStaffHistory, setProjectStaffHistory] = useState<ProjectStaffHistory[]>(() => erpStorage.getProjectStaffHistory());
  const [delayNotes, setDelayNotes] = useState<ProjectDelayNote[]>(() => erpStorage.getProjectDelayNotes());
  const [qualityAssurance, setQualityAssurance] = useState<ProjectQualityAssurance[]>(() => erpStorage.getQualityAssurance());
  const [projectInvoices, setProjectInvoices] = useState<ProjectInvoice[]>(() => erpStorage.getProjectInvoices());
  const [dailySiteReports, setDailySiteReports] = useState<DailySiteReport[]>(() => erpStorage.getDailySiteReports());

  const [inventory, setInventory] = useState<InventoryItem[]>(() => erpStorage.getInventory());
  const [inventoryCategories, setInventoryCategories] = useState<InventoryCategory[]>(() => erpStorage.getInventoryCategories());
  const [warehouses, setWarehouses] = useState<Warehouse[]>(() => warehouseService.getWarehouses());
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => erpStorage.getSuppliers());
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(() => erpStorage.getStockMovements());
  const [inventoryItemChanges, setInventoryItemChanges] = useState<InventoryItemChange[]>(() => erpStorage.getInventoryItemChanges());
  const [dispatchRequests, setDispatchRequests] = useState<RequisitionDispatchRequest[]>(() => erpStorage.getDispatchRequests());
  const [waybills, setWaybills] = useState<Waybill[]>(() => erpStorage.getWaybills());
  const [goodsReceivedNotes, setGoodsReceivedNotes] = useState<GoodsReceivedNote[]>(() => erpStorage.getGoodsReceivedNotes());
  const [requisitions, setRequisitions] = useState<Requisition[]>(() => erpStorage.getRequisitions());
  const [mandatoryRequisitionOffices, setMandatoryRequisitionOfficesState] = useState<string[]>(() => erpStorage.getMandatoryRequisitionOffices());
  const [mandatoryLoanOffices, setMandatoryLoanOfficesState] = useState<string[]>(() => erpStorage.getMandatoryLoanOffices());
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() => erpStorage.getPurchaseOrders());

  const [salaryAdvances, setSalaryAdvances] = useState<SalaryAdvance[]>(() => erpStorage.getSalaryAdvances());
  const [employeeLoans, setEmployeeLoans] = useState<EmployeeLoan[]>(() => erpStorage.getEmployeeLoans());
  const [loanPayments, setLoanPayments] = useState<LoanPaymentRecord[]>(() => erpStorage.getLoanPayments());
  const [loanApprovalStages, setLoanApprovalStages] = useState<LoanApprovalStage[]>(() => erpStorage.getLoanApprovalStages());
  const [loanRoleAssignments, setLoanRoleAssignments] = useState<LoanRoleAssignment[]>(() => erpStorage.getLoanRoleAssignments());
  const [staffLoanApplications, setStaffLoanApplications] = useState<StaffLoanApplication[]>(() => erpStorage.getStaffLoanApplications());
  const [paymentVouchers, setPaymentVouchers] = useState<PaymentVoucher[]>(() => erpStorage.getPaymentVouchers());
  const [payrollRuns, setPayrollRuns] = useState<PayrollRun[]>(() => erpStorage.getPayrollRuns());
  const [payslips, setPayslips] = useState<Payslip[]>(() => erpStorage.getPayslips());
  const [payrollStructure, setPayrollStructureState] = useState<PayrollCalculationStructure>(() => erpStorage.getPayrollStructure());

  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() => erpStorage.getAttendance());
  const [leaves, setLeaves] = useState<LeaveRequest[]>(() => erpStorage.getLeaves());
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>(() => erpStorage.getLeaveBalances());
  const [jobVacancies, setJobVacancies] = useState<JobVacancy[]>(() => erpStorage.getJobVacancies());
  const [recruitmentApplications, setRecruitmentApplications] = useState<RecruitmentApplication[]>(() => erpStorage.getRecruitmentApplications());
  const [employeeArchives, setEmployeeArchives] = useState<EmployeeArchiveRecord[]>(() => erpStorage.getEmployeeArchives());
  const [employeeCustomFields, setEmployeeCustomFields] = useState<EmployeeCustomField[]>(() => erpStorage.getEmployeeCustomFields());
  const [disabledColumns, setDisabledColumns] = useState<string[]>(() => erpStorage.getEmployeeDisabledColumns());

  const [mixDesigns, setMixDesigns] = useState<RmcMixDesign[]>(() => erpStorage.getMixDesigns());
  const [batchRecords, setBatchRecords] = useState<RmcBatchRecord[]>(() => erpStorage.getBatchRecords());
  const [qualityInspections, setQualityInspections] = useState<RmcQualityInspection[]>(() => erpStorage.getQualityInspections());

  const [contracts, setContracts] = useState<ContractAdminContract[]>(() => erpStorage.getContracts());
  const [contractEvents, setContractEvents] = useState<ContractAdminEvent[]>(() => erpStorage.getContractEvents());

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => erpStorage.getChatMessages());
  const [chatGroups, setChatGroups] = useState<ChatGroup[]>(() => erpStorage.getChatGroups());
  const [onlineChatUsers, setOnlineChatUsers] = useState<ChatPresenceUser[]>([]);
  const [typingByChannel, setTypingByChannel] = useState<Record<string, string[]>>({});
  const [chatRealtimeStatus, setChatRealtimeStatus] = useState<ChatRealtimeStatus>('disconnected');
  const [accountsLedger, setAccountsLedger] = useState<AccountLedgerEntry[]>(() => erpStorage.getAccountsLedger());

  // Equipment & Fleet State
  const [equipment, setEquipment] = useState<Equipment[]>(() => erpStorage.getEquipment());
  const [vehicles, setVehicles] = useState<Vehicle[]>(() => erpStorage.getVehicles());
  const [maintenanceRecords, setMaintenanceRecords] = useState<MaintenanceRecord[]>(() => erpStorage.getMaintenanceRecords());
  const [fuelConsumptions, setFuelConsumptions] = useState<FuelConsumption[]>(() => erpStorage.getFuelConsumptions());

  // Audit Trail & System Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => erpStorage.getAuditLogs());
  const [systemLogs, setSystemLogs] = useState<SystemLog[]>(() => erpStorage.getSystemLogs());
  const [authLogs, setAuthLogs] = useState<AuthSessionLog[]>(() => {
    const stored = erpStorage.getAuthSessionLogs();
    const localAudit = authAuditService.getAuthLogs();
    const byId = new Map<number, AuthSessionLog>();
    [...localAudit, ...stored].forEach(item => {
      if (item && item.id) byId.set(item.id, item);
    });
    return Array.from(byId.values()).sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
  });

  // Supplier Invoices & Leave Policy
  const [supplierInvoices, setSupplierInvoices] = useState<SupplierInvoice[]>(() => supplierInvoiceService.getInvoices());
  const [companyLeavePolicy, setCompanyLeavePolicyState] = useState<CompanyLeavePolicy>(() => leaveService.getCompanyLeavePolicy(activeCompanyId));

  // Platform Announcements & Support Requests (empty by default — zero mock data)
  const [platformAnnouncements, setPlatformAnnouncements] = useState<PlatformAnnouncement[]>(() => erpStorage.getPlatformAnnouncements());
  const [supportRequests, setSupportRequests] = useState<SupportRequest[]>(() => erpStorage.getSupportRequests());

  const fallbackCompany: Company = {
    id: 1,
    name: 'Civanta Construction & Civil Works Ltd',
    code: 'CIVANTA-CIVIL',
    currency: '₦',
    themeColor: '#2563eb',
    address: 'Plot 14 Victoria Island Commercial Corridor, Lagos, Nigeria',
    taxNumber: 'TIN-8849201-NG',
    phone: '+234 803 234 8900',
    email: 'info@civantaconstruction.ng',
    website: 'https://civantaconstruction.ng',
    isActive: true,
    createdAt: '2024-01-15'
  };

  // Supabase Auth State
  const [supabaseUser, setSupabaseUser] = useState<any>(null);
  const [supabaseSession, setSupabaseSession] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const realUserRole: UserRole = currentUser
    ? normalizeRoleName(currentUser.role)
    : supabaseUser
    ? normalizeRoleName(activeRole)
    : 'Staff';
  const isRealSuperAdmin = Boolean(supabaseSession && currentUser && realUserRole === 'Super Admin');

  const scopedCompanies = React.useMemo(() => {
    const normalizedList = companies.map(normalizeBrandCompany);
    if (isRealSuperAdmin) return normalizedList;
    if (currentUser?.companyId) {
      return normalizedList.filter(c => Number(c.id) === Number(currentUser.companyId));
    }
    return normalizedList;
  }, [companies, currentUser?.companyId, isRealSuperAdmin]);

  const activeCompany =
    (scopedCompanies && scopedCompanies.length > 0
      ? scopedCompanies.find(c => Number(c.id) === Number(activeCompanyId)) || scopedCompanies[0]
      : fallbackCompany) || fallbackCompany;

  const effectivePermissions = React.useMemo(() => {
    if (!supabaseSession || !currentUser) return {};
    const linkedEmp = currentUser.employeeId ? employees.find(e => e.id === currentUser.employeeId) : undefined;
    const comp = companies.find(c => Number(c.id) === Number(currentUser.companyId));
    if (!isUserAccountActive(currentUser, linkedEmp, comp)) {
      return {};
    }
    const targetIdentity = isImpersonating && isRealSuperAdmin
      ? { role: activeRole, id: undefined }
      : { id: currentUser.id, role: currentUser.role };
    return resolveEffectivePermissions(targetIdentity, roles, modulePermissions);
  }, [supabaseSession, currentUser, employees, companies, isImpersonating, isRealSuperAdmin, activeRole, roles, modulePermissions]);

  const canAccessModule = React.useCallback(
    (moduleKey: ModuleKey | string): boolean => {
      if (!supabaseSession || !currentUser) return false;
      const linkedEmp = currentUser.employeeId ? employees.find(e => e.id === currentUser.employeeId) : undefined;
      const comp = companies.find(c => Number(c.id) === Number(currentUser.companyId));
      if (!isUserAccountActive(currentUser, linkedEmp, comp)) return false;
      return hasModuleAccess(activeRole, effectivePermissions, moduleKey);
    },
    [supabaseSession, currentUser, employees, companies, activeRole, effectivePermissions]
  );

  const canPerform = React.useCallback(
    (moduleKey: ModuleKey | string, action: PermissionAction): boolean => {
      if (!supabaseSession || !currentUser) return false;
      const linkedEmp = currentUser.employeeId ? employees.find(e => e.id === currentUser.employeeId) : undefined;
      const comp = companies.find(c => Number(c.id) === Number(currentUser.companyId));
      if (!isUserAccountActive(currentUser, linkedEmp, comp)) return false;
      return canPerformAction(activeRole, effectivePermissions, moduleKey, action);
    },
    [supabaseSession, currentUser, employees, companies, activeRole, effectivePermissions]
  );

  // Sync verified auth context to Supabase transport layer
  useEffect(() => {
    const hasRealSession = Boolean(
      supabaseSession &&
      supabaseSession.access_token &&
      !sessionManager.isMockToken(supabaseSession.access_token) &&
      currentUser
    );
    supabaseService.setAuthContext({
      userId: currentUser?.id,
      companyId: isRealSuperAdmin ? activeCompanyId : currentUser?.companyId || activeCompanyId,
      role: activeRole,
      permissions: effectivePermissions,
      hasRealSession
    });
  }, [supabaseSession, currentUser, isRealSuperAdmin, activeCompanyId, activeRole, effectivePermissions]);

  const setActiveCompanyId = (id: number) => {
    if (!isRealSuperAdmin) {
      addSystemLog({
        module: 'Access Control',
        action: 'Blocked Company Switch',
        description: `User ${currentUserName || currentUser?.email} attempted unauthorized company workspace switch.`,
        severity: 'security',
        user: currentUserName
      });
      return;
    }
    setActiveCompanyIdState(id);
    erpStorage.saveActiveCompanyId(id);
  };

  const updateCompany = (id: number, data: Partial<Company>) => {
    if (!isRealSuperAdmin && (Number(id) !== Number(currentUser?.companyId) || !canPerform('settings', 'edit'))) {
      return;
    }
    const existing = companies.find(c => c.id === id);
    const updated = companies.map(c => c.id === id ? { ...c, ...data } : c);
    setCompanies(updated);
    erpStorage.saveCompanies(updated);
    const changedKeys = Object.keys(data).join(', ');
    addAuditLog({
      companyId: id,
      userId: currentUser?.id,
      userName: currentUserName || currentUser?.name || 'Administrator',
      userRole: activeRole,
      module: isRealSuperAdmin && Number(id) !== Number(currentUser?.companyId) ? 'Platform Administration' : 'Settings',
      action: isRealSuperAdmin && 'isActive' in data
        ? (data.isActive === false ? 'Company Suspended by Super Admin' : 'Company Activated by Super Admin')
        : 'Company Settings Updated',
      details: `Updated company profile for ${existing?.name || `Company #${id}`} (fields: ${changedKeys || 'general'}).`
    });
  };

  const superAdminUpdateCompany = async (
    companyId: number,
    patch: {
      isActive?: boolean;
      trialStatus?: 'active' | 'expired' | 'converted';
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
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isRealSuperAdmin) {
      addSystemLog({
        module: 'Platform Security',
        action: 'Blocked Super Admin Action',
        description: `Non-Super Admin user ${currentUserName || currentUser?.email} attempted platform company management.`,
        severity: 'security',
        user: currentUserName
      });
      return { success: false, error: 'Unauthorized: Super Admin privilege required.' };
    }
    const existing = companies.find(c => Number(c.id) === Number(companyId));
    if (!existing) {
      return { success: false, error: 'Company record not found.' };
    }
    const rpcRes = await supabaseService.superAdminUpdateCompanyRpc(companyId, patch, reason);
    if (!rpcRes.success && !rpcRes.rpcMissing) {
      return { success: false, error: rpcRes.error || 'Failed to update company in database.' };
    }
    const updatedPatch: Partial<Company> = {};
    if (patch.isActive !== undefined) updatedPatch.isActive = patch.isActive;
    if (patch.trialStatus !== undefined) updatedPatch.trialStatus = patch.trialStatus;
    if (patch.subscriptionPlan !== undefined) updatedPatch.subscriptionPlan = patch.subscriptionPlan;
    if (patch.trialEndDate !== undefined) updatedPatch.trialEndDate = patch.trialEndDate;
    if (patch.name !== undefined && patch.name.trim()) updatedPatch.name = patch.name.trim();
    if (patch.code !== undefined && patch.code.trim()) updatedPatch.code = patch.code.trim().toUpperCase();
    if (patch.email !== undefined && patch.email.trim()) updatedPatch.email = patch.email.trim().toLowerCase();
    if (patch.phone !== undefined) updatedPatch.phone = patch.phone.trim();
    if (patch.address !== undefined) updatedPatch.address = patch.address.trim();
    if (patch.country !== undefined) updatedPatch.country = patch.country.trim();
    if (patch.industry !== undefined) updatedPatch.industry = patch.industry.trim();
    if (patch.contactPerson !== undefined) updatedPatch.contactPerson = patch.contactPerson.trim();
    if (patch.currency !== undefined && patch.currency.trim()) updatedPatch.currency = patch.currency.trim();
    if (patch.taxNumber !== undefined) updatedPatch.taxNumber = patch.taxNumber.trim();

    const updatedList = companies.map(c =>
      Number(c.id) === Number(companyId) ? { ...c, ...updatedPatch } : c
    );
    setCompanies(updatedList);
    erpStorage.saveCompanies(updatedList);

    const actionLabel =
      patch.isActive === false
        ? 'Company Suspended'
        : patch.isActive === true
        ? 'Company Activated'
        : patch.name !== undefined || patch.email !== undefined
        ? 'Company Profile Updated'
        : 'Company Subscription Updated';
    addSystemLog({
      module: 'Super Admin Portal',
      action: actionLabel,
      description: `${actionLabel} for ${existing.name} (#${companyId}) by ${currentUserName || currentUser?.email}. Reason: ${reason || 'Platform oversight'}. Fields: ${Object.keys(updatedPatch).join(', ')}`,
      severity: 'info',
      user: currentUserName || currentUser?.name || 'Super Admin'
    });
    return { success: true };
  };

  const superAdminCreateCompany = async (payload: {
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
    adminPassword?: string;
    isActive?: boolean;
    trialStatus?: 'active' | 'expired' | 'converted';
    subscriptionPlan?: string;
    trialEndDate?: string;
  }): Promise<{ success: boolean; company?: Company; authProvisioned?: boolean; emailConfirmationRequired?: boolean; error?: string }> => {
    if (!isRealSuperAdmin) {
      addSystemLog({
        module: 'Platform Security',
        action: 'Blocked Company Creation',
        description: `Non-Super Admin user ${currentUserName || currentUser?.email} attempted to create a company workspace.`,
        severity: 'security',
        user: currentUserName
      });
      return { success: false, error: 'Unauthorized: Super Admin privilege required.' };
    }

    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim().toLowerCase();
    const cleanAdminEmail = payload.adminEmail.trim().toLowerCase();
    const cleanAdminName = payload.adminName.trim() || payload.contactPerson.trim();
    if (!cleanName || !cleanEmail || !cleanAdminEmail || !cleanAdminName) {
      return { success: false, error: 'Company name, company email, admin name, and admin email are required.' };
    }

    const dupName = companies.some(c => c.name.trim().toLowerCase() === cleanName.toLowerCase());
    if (dupName) return { success: false, error: 'A company with this name already exists.' };
    const dupUser = users.some(u => u.email.trim().toLowerCase() === cleanAdminEmail);
    if (dupUser) return { success: false, error: 'An account with this administrator email already exists.' };

    const cleanCode = (
      payload.code?.trim() ||
      cleanName.replace(/[^A-Za-z0-9]/g, '').slice(0, 6) + '-' + String(Date.now()).slice(-4)
    ).toUpperCase();

    const today = new Date().toISOString().split('T')[0];
    const defaultTrialEnd = new Date();
    defaultTrialEnd.setDate(defaultTrialEnd.getDate() + 14);
    const trialEndDate = payload.trialEndDate || defaultTrialEnd.toISOString().split('T')[0];

    let authUserId: string | undefined;
    let authProvisioned = false;
    let emailConfirmationRequired = false;

    // Optional real Supabase Auth provisioning (isolated ephemeral client — Super Admin stays signed in)
    if (payload.adminPassword && supabaseService.isConfigured()) {
      if (payload.adminPassword.length < 8) {
        return { success: false, error: 'Initial administrator password must be at least 8 characters.' };
      }
      const authRes = await supabaseAuth.provisionAuthUser(cleanAdminEmail, payload.adminPassword, {
        fullName: cleanAdminName,
        role: 'Managing Director',
        companyId: 0
      });
      if (!authRes.success) {
        return { success: false, error: authRes.error || 'Could not create administrator authentication account.' };
      }
      authUserId = authRes.user?.id;
      authProvisioned = true;
      emailConfirmationRequired = Boolean(authRes.emailConfirmationRequired);
    }

    const rpcRes = await supabaseService.superAdminCreateCompanyRpc({
      ...payload,
      name: cleanName,
      code: cleanCode,
      email: cleanEmail,
      contactPerson: payload.contactPerson.trim() || cleanAdminName,
      adminName: cleanAdminName,
      adminEmail: cleanAdminEmail,
      adminAuthUserId: authUserId,
      trialEndDate
    });

    if (!rpcRes.success && !rpcRes.rpcMissing) {
      return { success: false, error: rpcRes.error || 'Failed to create company workspace in database.' };
    }

    const newCompany: Company = rpcRes.company
      ? {
          id: Number(rpcRes.company.id),
          name: rpcRes.company.name || cleanName,
          code: rpcRes.company.code || cleanCode,
          currency: rpcRes.company.currency || payload.currency || '₦',
          themeColor: rpcRes.company.themeColor || '#2563eb',
          address: rpcRes.company.address || payload.address?.trim() || '',
          taxNumber: rpcRes.company.taxNumber || payload.taxNumber?.trim() || '',
          phone: rpcRes.company.phone || payload.phone?.trim() || '',
          email: rpcRes.company.email || cleanEmail,
          isActive: rpcRes.company.isActive ?? (payload.isActive ?? true),
          createdAt: rpcRes.company.createdAt || today,
          trialStatus: rpcRes.company.trialStatus || payload.trialStatus || 'active',
          trialStartDate: rpcRes.company.trialStartDate || today,
          trialEndDate: rpcRes.company.trialEndDate || trialEndDate,
          subscriptionPlan: rpcRes.company.subscriptionPlan || payload.subscriptionPlan || '14-Day Enterprise Trial',
          contactPerson: rpcRes.company.contactPerson || payload.contactPerson.trim() || cleanAdminName,
          country: rpcRes.company.country || payload.country || 'Nigeria',
          industry: rpcRes.company.industry || payload.industry || 'Construction & Civil Engineering'
        }
      : {
          id: Math.max(0, ...companies.map(c => Number(c.id) || 0)) + 1,
          name: cleanName,
          code: cleanCode,
          currency: payload.currency || '₦',
          themeColor: '#2563eb',
          address: payload.address?.trim() || '',
          taxNumber: payload.taxNumber?.trim() || '',
          phone: payload.phone?.trim() || '',
          email: cleanEmail,
          isActive: payload.isActive ?? true,
          createdAt: today,
          trialStatus: payload.trialStatus || 'active',
          trialStartDate: today,
          trialEndDate,
          subscriptionPlan: payload.subscriptionPlan || '14-Day Enterprise Trial',
          contactPerson: payload.contactPerson.trim() || cleanAdminName,
          country: payload.country || 'Nigeria',
          industry: payload.industry || 'Construction & Civil Engineering'
        };

    const nameParts = cleanAdminName.split(/\s+/);
    const firstName = nameParts[0] || 'Admin';
    const lastName = nameParts.slice(1).join(' ') || 'Director';

    const newEmployee: Employee = rpcRes.employee
      ? {
          id: Number(rpcRes.employee.id),
          companyId: newCompany.id,
          code: rpcRes.employee.code || `EMP-${cleanCode.slice(0, 6)}-001`,
          firstName: rpcRes.employee.firstName || firstName,
          lastName: rpcRes.employee.lastName || lastName,
          name: rpcRes.employee.name || cleanAdminName,
          email: cleanAdminEmail,
          phone: payload.phone?.trim() || '',
          department: 'Executive Management',
          position: 'Managing Director',
          role: 'Managing Director',
          salary: 0,
          hireDate: today,
          status: 'Active',
          hasLoginAccount: true,
          loginStatus: authProvisioned ? 'Active' : 'Pending Activation',
          loginEmail: cleanAdminEmail,
          loginRole: 'Managing Director'
        }
      : {
          id: Date.now() + 1,
          companyId: newCompany.id,
          code: `EMP-${cleanCode.slice(0, 6)}-001`,
          firstName,
          lastName,
          name: cleanAdminName,
          email: cleanAdminEmail,
          phone: payload.phone?.trim() || '',
          department: 'Executive Management',
          position: 'Managing Director',
          role: 'Managing Director',
          salary: 0,
          hireDate: today,
          status: 'Active',
          hasLoginAccount: true,
          loginStatus: authProvisioned ? 'Active' : 'Pending Activation',
          loginEmail: cleanAdminEmail,
          loginRole: 'Managing Director'
        };

    const newUser: User = rpcRes.user
      ? {
          id: Number(rpcRes.user.id),
          companyId: newCompany.id,
          authUserId: rpcRes.user.authUserId || authUserId,
          employeeId: newEmployee.id,
          name: rpcRes.user.name || cleanAdminName,
          email: cleanAdminEmail,
          phone: payload.phone?.trim() || '',
          role: 'Managing Director',
          status: 'active',
          createdAt: rpcRes.user.createdAt || new Date().toISOString()
        }
      : {
          id: Date.now() + 2,
          companyId: newCompany.id,
          authUserId,
          employeeId: newEmployee.id,
          name: cleanAdminName,
          email: cleanAdminEmail,
          phone: payload.phone?.trim() || '',
          role: 'Managing Director',
          status: 'active',
          createdAt: new Date().toISOString()
        };

    const nextCompanies = [...companies, newCompany];
    const nextEmployees = [newEmployee, ...employees];
    const nextUsers = [...users, newUser];
    setCompanies(nextCompanies);
    setEmployees(nextEmployees);
    setUsers(nextUsers);

    const committedViaRpc = Boolean(rpcRes.success && rpcRes.company);
    if (committedViaRpc) supabaseService.setHydrating(true);
    try {
      erpStorage.saveCompanies(nextCompanies);
      erpStorage.saveEmployees(nextEmployees);
      erpStorage.saveUsers(nextUsers);
    } finally {
      if (committedViaRpc) supabaseService.setHydrating(false);
    }

    addSystemLog({
      module: 'Super Admin Portal',
      action: 'Company Workspace Created',
      description: `Created isolated company workspace "${newCompany.name}" (#${newCompany.id}, alias: ${newCompany.code}) with initial Managing Director admin ${cleanAdminEmail} (zero copied records).`,
      severity: 'info',
      user: currentUserName || currentUser?.name || 'Super Admin'
    });

    return { success: true, company: newCompany, authProvisioned, emailConfirmationRequired };
  };

  const createPlatformAnnouncement = async (
    data: Omit<PlatformAnnouncement, 'id' | 'publishedAt' | 'createdBy'>
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isRealSuperAdmin) return { success: false, error: 'Unauthorized: Super Admin privilege required.' };
    if (!data.title.trim() || !data.message.trim()) {
      return { success: false, error: 'Announcement title and message are required.' };
    }
    const publishedAt = new Date().toISOString();
    const createdBy = currentUserName || currentUser?.name || 'Super Admin';
    const remote = await supabaseService.savePlatformAnnouncement({ ...data, publishedAt, createdBy });
    if (!remote.success && !remote.tableMissing) {
      return { success: false, error: remote.error || 'Failed to publish announcement.' };
    }
    const item: PlatformAnnouncement = remote.row
      ? {
          id: Number(remote.row.id),
          title: remote.row.title,
          message: remote.row.message,
          severity: remote.row.severity,
          targetAudience: remote.row.targetAudience,
          isActive: Boolean(remote.row.isActive),
          publishedAt: remote.row.publishedAt || publishedAt,
          expiresAt: remote.row.expiresAt || undefined,
          createdBy: remote.row.createdBy || createdBy
        }
      : {
          id: Date.now(),
          ...data,
          title: data.title.trim(),
          message: data.message.trim(),
          publishedAt,
          createdBy
        };
    const next = [item, ...platformAnnouncements];
    setPlatformAnnouncements(next);
    erpStorage.savePlatformAnnouncements(next);
    addSystemLog({
      module: 'Super Admin Portal',
      action: 'Platform Announcement Published',
      description: `Published "${item.title}" (${item.severity}, audience: ${item.targetAudience}).`,
      severity: 'info',
      user: createdBy
    });
    return { success: true };
  };

  const togglePlatformAnnouncement = async (id: number, isActive: boolean): Promise<{ success: boolean; error?: string }> => {
    if (!isRealSuperAdmin) return { success: false, error: 'Unauthorized: Super Admin privilege required.' };
    const existing = platformAnnouncements.find(a => a.id === id);
    if (!existing) return { success: false, error: 'Announcement not found.' };
    const remote = await supabaseService.savePlatformAnnouncement({ ...existing, isActive });
    if (!remote.success && !remote.tableMissing) {
      return { success: false, error: remote.error || 'Failed to update announcement.' };
    }
    const next = platformAnnouncements.map(a => (a.id === id ? { ...a, isActive } : a));
    setPlatformAnnouncements(next);
    erpStorage.savePlatformAnnouncements(next);
    return { success: true };
  };

  const deletePlatformAnnouncement = async (id: number): Promise<{ success: boolean; error?: string }> => {
    if (!isRealSuperAdmin) return { success: false, error: 'Unauthorized: Super Admin privilege required.' };
    const remote = await supabaseService.deletePlatformAnnouncement(id);
    if (!remote.success && !remote.tableMissing) {
      return { success: false, error: remote.error || 'Failed to delete announcement.' };
    }
    const next = platformAnnouncements.filter(a => a.id !== id);
    setPlatformAnnouncements(next);
    erpStorage.savePlatformAnnouncements(next);
    return { success: true };
  };

  const submitSupportRequest = async (data: {
    subject: string;
    category: SupportRequest['category'];
    priority: SupportRequest['priority'];
    message: string;
  }): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) return { success: false, error: 'Authentication required.' };
    if (!data.subject.trim() || !data.message.trim()) {
      return { success: false, error: 'Subject and message are required.' };
    }
    const now = new Date().toISOString();
    const remote = await supabaseService.createSupportRequest({
      companyId: activeCompany.id,
      companyName: activeCompany.name,
      submittedByUserId: currentUser.id,
      submittedByName: currentUser.name,
      submittedByEmail: currentUser.email,
      subject: data.subject.trim(),
      category: data.category,
      priority: data.priority,
      message: data.message.trim()
    });
    if (!remote.success && !remote.tableMissing) {
      return { success: false, error: remote.error || 'Could not submit support request.' };
    }
    const item: SupportRequest = remote.row
      ? {
          id: Number(remote.row.id),
          companyId: Number(remote.row.companyId),
          companyName: remote.row.companyName || activeCompany.name,
          submittedByUserId: remote.row.submittedByUserId,
          submittedByName: remote.row.submittedByName,
          submittedByEmail: remote.row.submittedByEmail,
          subject: remote.row.subject,
          category: remote.row.category,
          priority: remote.row.priority,
          status: remote.row.status,
          message: remote.row.message,
          adminNotes: remote.row.adminNotes,
          createdAt: remote.row.createdAt || now,
          updatedAt: remote.row.updatedAt || now
        }
      : {
          id: Date.now(),
          companyId: activeCompany.id,
          companyName: activeCompany.name,
          submittedByUserId: currentUser.id,
          submittedByName: currentUser.name,
          submittedByEmail: currentUser.email,
          subject: data.subject.trim(),
          category: data.category,
          priority: data.priority,
          status: 'open',
          message: data.message.trim(),
          createdAt: now,
          updatedAt: now
        };
    const next = [item, ...supportRequests];
    setSupportRequests(next);
    erpStorage.saveSupportRequests(next);
    return { success: true };
  };

  const updateSupportRequest = async (
    id: number,
    patch: { status?: SupportRequest['status']; priority?: SupportRequest['priority']; adminNotes?: string }
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isRealSuperAdmin) return { success: false, error: 'Unauthorized: Super Admin privilege required.' };
    const remote = await supabaseService.updateSupportRequest(id, patch);
    if (!remote.success && !remote.tableMissing) {
      return { success: false, error: remote.error || 'Could not update support request.' };
    }
    const now = new Date().toISOString();
    const next = supportRequests.map(r => (r.id === id ? { ...r, ...patch, updatedAt: now } : r));
    setSupportRequests(next);
    erpStorage.saveSupportRequests(next);
    addSystemLog({
      module: 'Super Admin Portal',
      action: 'Support Request Updated',
      description: `Updated support ticket #${id} (status: ${patch.status || 'unchanged'}).`,
      severity: 'info',
      user: currentUserName || currentUser?.name || 'Super Admin'
    });
    return { success: true };
  };

  const setActiveRole = (role: UserRole) => {
    if (!isRealSuperAdmin) {
      addSystemLog({
        module: 'Access Control',
        action: 'Blocked Role Escalation',
        description: `Non-Super Admin user ${currentUserName} attempted to switch role to ${role}.`,
        severity: 'security',
        user: currentUserName
      });
      return;
    }
    const normalized = normalizeRoleName(role);
    setActiveRoleState(normalized);
    if (currentUser && normalized === normalizeRoleName(currentUser.role)) {
      setIsImpersonating(false);
      setCurrentUserName(currentUser.name);
      return;
    }
    setIsImpersonating(true);
    const matched = employees.find(e => normalizeRoleName(e.role) === normalized && Number(e.companyId || activeCompanyId) === Number(activeCompanyId));
    setCurrentUserName(matched ? matched.name : `${normalized} (Preview)`);
  };

  const loginAsEmployee = (emp: Employee) => {
    if (!isRealSuperAdmin) {
      addSystemLog({
        module: 'Access Control',
        action: 'Blocked Impersonation',
        description: `Unauthorized impersonation attempt by ${currentUserName} targeting ${emp.name}.`,
        severity: 'security',
        user: currentUserName
      });
      return;
    }
    setIsImpersonating(true);
    setActiveRoleState(normalizeRoleName(emp.loginRole || emp.role));
    setCurrentUserName(emp.name);
    if (emp.companyId) {
      setActiveCompanyIdState(emp.companyId);
      erpStorage.saveActiveCompanyId(emp.companyId);
    }
  };

  const stopImpersonation = () => {
    setIsImpersonating(false);
    if (currentUser) {
      setActiveRoleState(normalizeRoleName(currentUser.role));
      setCurrentUserName(currentUser.name);
      if (currentUser.companyId) {
        setActiveCompanyIdState(currentUser.companyId);
        erpStorage.saveActiveCompanyId(currentUser.companyId);
      }
    }
  };

  const resolveAndBindIdentity = async (authUser: any, session: any): Promise<{
    ok: boolean;
    user?: User;
    employee?: Employee;
    company?: Company;
    error?: string;
  }> => {
    const email = (authUser?.email || '').trim().toLowerCase();
    const authUid = authUser?.id;

    // 1. Try canonical DB RPC sync_current_auth_user()
    const syncRes = await supabaseService.syncCurrentAuthUser();

    if (syncRes.needsCompanyOnboarding && authUser?.user_metadata?.pending_company_registration) {
      const pending = authUser.user_metadata.pending_company_registration;
      const rpcCreate = await supabaseService.registerCompanyWorkspaceRpc({
        companyName: pending.companyName,
        companyEmail: pending.companyEmail || email,
        industry: pending.industry,
        contactPerson: pending.contactPerson,
        contactPhone: pending.contactPhone || pending.phone || '',
        address: pending.address || pending.businessAddress || '',
        currency: pending.currency || '₦'
      });
      if (rpcCreate.success && rpcCreate.user) {
        const syncedCompany = rpcCreate.company;
        const syncedEmp = rpcCreate.employee;
        const syncedUser: User = {
          ...rpcCreate.user,
          role: normalizeRoleName(rpcCreate.user.role)
        };
        if (syncedCompany) {
          setCompanies(prev => {
            const exists = prev.some(c => c.id === syncedCompany.id);
            const next = exists ? prev.map(c => c.id === syncedCompany.id ? syncedCompany : c) : [syncedCompany, ...prev];
            erpStorage.saveCompanies(next);
            return next;
          });
        }
        if (syncedEmp) {
          setEmployees(prev => {
            const exists = prev.some(e => e.id === syncedEmp.id);
            const next = exists ? prev.map(e => e.id === syncedEmp.id ? syncedEmp : e) : [syncedEmp, ...prev];
            erpStorage.saveEmployees(next);
            return next;
          });
        }
        setUsers(prev => {
          const exists = prev.some(u => u.id === syncedUser.id);
          const next = exists ? prev.map(u => u.id === syncedUser.id ? syncedUser : u) : [syncedUser, ...prev];
          erpStorage.saveUsers(next);
          return next;
        });
        return { ok: true, user: syncedUser, employee: syncedEmp, company: syncedCompany };
      }
    }

    if (!syncRes.rpcMissing) {
      if (!syncRes.active || !syncRes.user) {
        return {
          ok: false,
          error: syncRes.reason || 'Your ERP user profile is not active or has not been provisioned by your company administrator.'
        };
      }
      const dbUser: User = {
        ...syncRes.user,
        role: normalizeRoleName(syncRes.user.role)
      };
      if (syncRes.permissions && syncRes.permissions.length > 0) {
        const mappedPerms: ModuleAccessPermission[] = syncRes.permissions.map((p: any) => ({
          id: p.id,
          userId: p.userId ?? dbUser.id,
          companyId: p.companyId ?? dbUser.companyId,
          moduleKey: p.moduleKey,
          hasAccess: Boolean(p.hasAccess),
          canView: p.canView,
          canCreate: p.canCreate,
          canEdit: p.canEdit,
          canDelete: p.canDelete,
          canApprove: p.canApprove,
          canExport: p.canExport,
          canManage: p.canManage,
        }));
        setModulePermissions(prev => {
          const others = prev.filter(m => m.userId !== dbUser.id);
          const next = [...others, ...mappedPerms];
          erpStorage.saveModulePermissions(next);
          return next;
        });
      }
      if (syncRes.company) {
        const c = syncRes.company;
        setCompanies(prev => {
          const exists = prev.some(item => item.id === c.id);
          const next = exists ? prev.map(item => item.id === c.id ? c : item) : [c, ...prev];
          erpStorage.saveCompanies(next);
          return next;
        });
      }
      if (syncRes.employee) {
        const emp = syncRes.employee;
        setEmployees(prev => {
          const exists = prev.some(item => item.id === emp.id);
          const next = exists ? prev.map(item => item.id === emp.id ? emp : item) : [emp, ...prev];
          erpStorage.saveEmployees(next);
          return next;
        });
      }
      setUsers(prev => {
        const exists = prev.some(u => u.id === dbUser.id);
        const next = exists ? prev.map(u => u.id === dbUser.id ? dbUser : u) : [dbUser, ...prev];
        erpStorage.saveUsers(next);
        return next;
      });
      return { ok: true, user: dbUser, employee: syncRes.employee, company: syncRes.company };
    }

    // 2. Graceful pre-migration fallback ONLY AFTER cryptographic Supabase Auth succeeded:
    const [dbUsers, dbCompanies, dbEmployees] = await Promise.all([
      supabaseService.fetchTable<User>('users'),
      supabaseService.fetchTable<Company>('companies'),
      supabaseService.fetchTable<Employee>('employees')
    ]);
    const candidateUsers = dbUsers && dbUsers.length > 0 ? dbUsers : erpStorage.getUsers();
    const candidateCompanies = dbCompanies && dbCompanies.length > 0 ? dbCompanies : erpStorage.getCompanies();
    const candidateEmployees = dbEmployees && dbEmployees.length > 0 ? dbEmployees : erpStorage.getEmployees();

    const matchedUser = candidateUsers.find(
      u => (authUid && u.authUserId === authUid) || (u.email || '').toLowerCase() === email
    );

    if (!matchedUser) {
      return {
        ok: false,
        error: 'No ERP user account is linked to this login. Contact your company administrator to provision your ERP user account and run the RBAC database migration.'
      };
    }

    const normalizedUser: User = { ...matchedUser, role: normalizeRoleName(matchedUser.role), authUserId: matchedUser.authUserId || authUid };
    const matchedEmp = normalizedUser.employeeId
      ? candidateEmployees.find(e => e.id === normalizedUser.employeeId)
      : candidateEmployees.find(e => (e.loginEmail || e.email || '').toLowerCase() === email && Number(e.companyId) === Number(normalizedUser.companyId));
    const matchedCompany = candidateCompanies.find(c => Number(c.id) === Number(normalizedUser.companyId));

    if (!isUserAccountActive(normalizedUser, matchedEmp, matchedCompany)) {
      return {
        ok: false,
        error: 'Your account or company workspace is currently inactive, suspended, or deactivated.'
      };
    }

    if (session?.access_token) {
      setUsers(candidateUsers.map(u => u.id === normalizedUser.id ? normalizedUser : u));
      erpStorage.saveUsers(candidateUsers.map(u => u.id === normalizedUser.id ? normalizedUser : u));
    }

    return { ok: true, user: normalizedUser, employee: matchedEmp, company: matchedCompany };
  };

  useEffect(() => {
    let mounted = true;
    sessionManager.cleanupLegacyLocalStorage();

    if (sessionManager.isExpired()) {
      sessionManager.clearSession();
      supabaseAuth.signOut();
      setSupabaseSession(null);
      setSupabaseUser(null);
      setCurrentUser(null);
      setAuthLoading(false);
      return;
    }

    const initSession = async () => {
      try {
        const realSession = await supabaseAuth.getSession();
        if (!mounted) return;

        if (!realSession || !realSession.user || sessionManager.isMockToken(realSession.access_token)) {
          sessionManager.clearSession();
          setSupabaseSession(null);
          setSupabaseUser(null);
          setCurrentUser(null);
          setActiveRoleState('Staff');
          setCurrentUserName('');
          setAuthLoading(false);
          return;
        }

        const identity = await resolveAndBindIdentity(realSession.user, realSession);
        if (!mounted) return;

        if (!identity.ok || !identity.user) {
          await supabaseAuth.signOut();
          sessionManager.clearSession();
          setSupabaseSession(null);
          setSupabaseUser(null);
          setCurrentUser(null);
          setAuthLoading(false);
          return;
        }

        const boundUser = identity.user;
        const boundRole = normalizeRoleName(boundUser.role);
        setSupabaseSession(realSession);
        setSupabaseUser(realSession.user);
        setCurrentUser(boundUser);
        setCurrentUserName(boundUser.name);
        setActiveRoleState(boundRole);
        // Always lock workspace context to the authenticated user's own company.
        // Super Admin uses the dedicated /super-admin portal for platform-wide oversight.
        const targetCompanyId = boundUser.companyId;
        setActiveCompanyIdState(targetCompanyId);
        erpStorage.saveActiveCompanyId(targetCompanyId);

        sessionManager.saveSession({
          user: realSession.user,
          session: realSession,
          userId: boundUser.id,
          authUserId: realSession.user.id,
          userName: boundUser.name,
          userRole: boundRole,
          companyId: targetCompanyId,
          loginAt: Date.now(),
          lastActivity: Date.now()
        });
      } finally {
        if (mounted) setAuthLoading(false);
      }
    };

    initSession();

    const subscription = supabaseAuth.onAuthStateChange((event: string, session: any) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecoveryMode(true);
      }
      if (event === 'SIGNED_OUT' || !session || sessionManager.isMockToken(session.access_token)) {
        sessionManager.clearSession();
        setSupabaseSession(null);
        setSupabaseUser(null);
        setCurrentUser(null);
        setActiveRoleState('Staff');
        setCurrentUserName('');
        setAuthLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // User activity tracker & periodic deactivation/permission re-verification
  useEffect(() => {
    if (!supabaseUser || !supabaseSession) return;

    let lastThrottledTime = Date.now();
    const handleUserActivity = () => {
      const now = Date.now();
      if (now - lastThrottledTime > 15000) {
        lastThrottledTime = now;
        sessionManager.recordActivity();
      }
    };

    const activityEvents = ['mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    activityEvents.forEach(evt => window.addEventListener(evt, handleUserActivity, { passive: true }));

    const forceSignOut = async (reasonNote: string, reasonQuery: string) => {
      recordAuthEvent({
        userId: currentUser?.id,
        userEmail: supabaseUser?.email,
        userName: currentUserName,
        userRole: activeRole,
        eventType: 'logout',
        notes: reasonNote
      });
      sessionManager.clearSession();
      await supabaseAuth.signOut();
      setSupabaseSession(null);
      setSupabaseUser(null);
      setCurrentUser(null);
      window.location.href = `/login?mode=signin&reason=${encodeURIComponent(reasonQuery)}`;
    };

    const checkSessionAndAccountIntegrity = async () => {
      if (sessionManager.isExpired()) {
        await forceSignOut('Session automatically expired after 24 hours of inactivity', 'inactivity_timeout');
        return;
      }
      if (!supabaseService.isConfigured() || isPasswordRecoveryMode) return;
      const syncRes = await supabaseService.syncCurrentAuthUser();
      if (!syncRes.rpcMissing) {
        if (!syncRes.active || !syncRes.user) {
          await forceSignOut(syncRes.reason || 'Account deactivated or suspended by administrator', 'account_inactive');
          return;
        }
        const refreshedRole = normalizeRoleName(syncRes.user.role);
        setCurrentUser(prev => {
          const changed =
            !prev ||
            prev.role !== refreshedRole ||
            prev.status !== syncRes.user.status ||
            prev.companyId !== syncRes.user.companyId;
          return changed ? { ...syncRes.user, role: refreshedRole } : prev;
        });
        if (!isImpersonating && refreshedRole !== activeRole) {
          setActiveRoleState(refreshedRole);
        }
        if (syncRes.permissions) {
          const mappedPerms: ModuleAccessPermission[] = syncRes.permissions.map((p: any) => ({
            id: p.id,
            userId: p.userId ?? syncRes.user.id,
            companyId: p.companyId ?? syncRes.user.companyId,
            moduleKey: p.moduleKey,
            hasAccess: Boolean(p.hasAccess),
            canView: p.canView,
            canCreate: p.canCreate,
            canEdit: p.canEdit,
            canDelete: p.canDelete,
            canApprove: p.canApprove,
            canExport: p.canExport,
            canManage: p.canManage,
          }));
          setModulePermissions(prev => {
            const others = prev.filter(m => m.userId !== syncRes.user.id);
            return [...others, ...mappedPerms];
          });
        }
      }
    };

    const intervalId = setInterval(checkSessionAndAccountIntegrity, 45000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkSessionAndAccountIntegrity();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      activityEvents.forEach(evt => window.removeEventListener(evt, handleUserActivity));
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, [supabaseUser, supabaseSession, currentUser?.id, currentUserName, activeRole, isImpersonating, isPasswordRecoveryMode]);

  const recordAuthEvent = (event: Parameters<typeof authAuditService.recordAuthEvent>[0]) => {
    const newLog = authAuditService.recordAuthEvent({
      ...event,
      companyId: event.companyId ?? activeCompanyId
    });
    setAuthLogs(prev => {
      const next = [newLog, ...prev.filter(l => l.id !== newLog.id)].slice(0, 500);
      erpStorage.saveAuthSessionLogs(next);
      return next;
    });
    return newLog;
  };

  const refreshAuthLogs = async () => {
    if (!supabaseService.isConfigured() || !supabaseSession || sessionManager.isMockToken(supabaseSession.access_token)) {
      return;
    }
    const remoteAuthLogs = await supabaseService.fetchTable<AuthSessionLog>('auth_session_logs', 'timestamp');
    if (remoteAuthLogs && remoteAuthLogs.length > 0) {
      const sorted = [...remoteAuthLogs].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
      setAuthLogs(sorted);
      erpStorage.saveAuthSessionLogs(sorted);
    }
  };

  const refreshAuditLogs = async () => {
    if (!supabaseService.isConfigured() || !supabaseSession || sessionManager.isMockToken(supabaseSession.access_token)) {
      return;
    }
    const [remoteAudits, remoteSys] = await Promise.all([
      supabaseService.fetchTable<AuditLog>('audit_logs', 'created_at'),
      supabaseService.fetchTable<SystemLog>('system_logs', 'created_at')
    ]);
    if (remoteAudits && remoteAudits.length > 0) {
      const sorted = [...remoteAudits].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      setAuditLogs(sorted);
      erpStorage.saveAuditLogs(sorted);
    }
    if (remoteSys && remoteSys.length > 0) {
      const sortedSys = [...remoteSys].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      setSystemLogs(sortedSys);
      erpStorage.saveSystemLogs(sortedSys);
    }
  };

  const refreshPlatformData = async () => {
    await Promise.all([refreshAuditLogs(), refreshAuthLogs()]);
    if (!supabaseService.isConfigured() || !supabaseSession || sessionManager.isMockToken(supabaseSession.access_token)) {
      return;
    }
    const [annRes, supRes] = await Promise.all([
      supabaseService.fetchPlatformAnnouncements(),
      supabaseService.fetchSupportRequests()
    ]);
    if (annRes.data) {
      setPlatformAnnouncements(annRes.data);
      erpStorage.savePlatformAnnouncements(annRes.data);
    }
    if (supRes.data) {
      setSupportRequests(supRes.data);
      erpStorage.saveSupportRequests(supRes.data);
    }
  };

  const signInWithSupabase = async (email: string, password: string) => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      return { success: false, error: 'Corporate email and password are required.' };
    }

    const res = await supabaseAuth.signIn(trimmedEmail, password);
    if (!res.success || !res.session || !res.user) {
      recordAuthEvent({
        userEmail: trimmedEmail,
        userRole: 'Staff',
        eventType: 'failed_login',
        failureReason: res.error || 'Authentication rejected by Supabase',
        notes: 'Failed login attempt'
      });
      return {
        success: false,
        error: res.error || 'Invalid email or password.'
      };
    }

    const identity = await resolveAndBindIdentity(res.user, res.session);
    if (!identity.ok || !identity.user) {
      await supabaseAuth.signOut();
      sessionManager.clearSession();
      recordAuthEvent({
        userEmail: trimmedEmail,
        userRole: 'Staff',
        eventType: 'failed_login',
        failureReason: identity.error || 'Account inactive or not provisioned',
        notes: 'Rejected login for inactive/unprovisioned account'
      });
      return {
        success: false,
        error: identity.error || 'Account is inactive, suspended, or not provisioned.'
      };
    }

    const nowIso = new Date().toISOString();
    const dbUser: User = { ...identity.user, lastLogin: nowIso };
    const boundRole = normalizeRoleName(dbUser.role);
    const boundCompanyId = dbUser.companyId || 1;

    setIsImpersonating(false);
    setSupabaseSession(res.session);
    setSupabaseUser(res.user);
    setCurrentUser(dbUser);
    setCurrentUserName(dbUser.name);
    setActiveRoleState(boundRole);
    setActiveCompanyIdState(boundCompanyId);
    erpStorage.saveActiveCompanyId(boundCompanyId);

    // Update lastLogin timestamp on user and linked employee records
    setUsers(prev => {
      const exists = prev.some(u => u.id === dbUser.id);
      const next = exists
        ? prev.map(u => (u.id === dbUser.id ? { ...u, lastLogin: nowIso } : u))
        : [dbUser, ...prev];
      erpStorage.saveUsers(next);
      return next;
    });
    if (dbUser.employeeId) {
      setEmployees(prev => {
        const next = prev.map(e => (e.id === dbUser.employeeId ? { ...e, lastLoginAt: nowIso } : e));
        erpStorage.saveEmployees(next);
        return next;
      });
    }

    sessionManager.saveSession({
      user: res.user,
      session: res.session,
      userId: dbUser.id,
      authUserId: res.user.id,
      userName: dbUser.name,
      userRole: boundRole,
      companyId: boundCompanyId,
      loginAt: Date.now(),
      lastActivity: Date.now()
    });

    recordAuthEvent({
      userId: dbUser.id,
      companyId: boundCompanyId,
      userEmail: trimmedEmail,
      userName: dbUser.name,
      userRole: boundRole,
      eventType: 'successful_login',
      notes: `Authenticated user ${dbUser.email} (${boundRole}) to company #${boundCompanyId}`
    });

    return { success: true, user: res.user, session: res.session };
  };

  const signUpWithSupabase = async (email: string, password: string, fullName?: string) => {
    const res = await supabaseAuth.signUp(email, password, fullName, { role: 'Managing Director' });
    return res;
  };

  const signOutWithSupabase = async (reason?: string) => {
    recordAuthEvent({
      userId: currentUser?.id,
      userEmail: supabaseUser?.email || currentUser?.email,
      userName: currentUserName,
      userRole: activeRole,
      eventType: 'logout',
      notes: reason || 'Explicit user-initiated sign out'
    });
    sessionManager.clearSession();
    await supabaseAuth.signOut();
    setIsImpersonating(false);
    setIsPasswordRecoveryMode(false);
    setSupabaseSession(null);
    setSupabaseUser(null);
    setCurrentUser(null);
    setActiveRoleState('Staff');
    setCurrentUserName('');
  };

  const sendPasswordResetEmail = async (email: string) => {
    const res = await supabaseAuth.sendPasswordReset(email);
    if (res.success) {
      addSystemLog({
        module: 'Access Control',
        action: 'Password Reset Dispatched',
        description: `Password reset email triggered for ${email.trim().toLowerCase()}.`,
        severity: 'info',
        user: currentUserName || email.trim().toLowerCase()
      });
    }
    return res;
  };

  const completePasswordReset = async (newPassword: string) => {
    const res = await supabaseAuth.updatePassword(newPassword);
    if (res.success) {
      setIsPasswordRecoveryMode(false);
      addSystemLog({
        module: 'Access Control',
        action: 'Password Updated',
        description: `User ${supabaseUser?.email || currentUser?.email || ''} completed password recovery update.`,
        severity: 'info',
        user: currentUserName || supabaseUser?.email || 'Authenticated User'
      });
    }
    return res;
  };

  // Company Onboarding & Trial Registration (Public signup exclusively for Companies -> Managing Director)
  const registerCompanyWorkspace = async (data: CompanyRegistrationData) => {
    const trimmedEmail = (data.companyEmail || '').trim().toLowerCase();
    if (!data.password || data.password.length < 8) {
      return { success: false, error: 'Administrator password must be at least 8 characters.' };
    }

    const authRes = await supabaseAuth.signUp(trimmedEmail, data.password, data.contactPerson, {
      role: 'Managing Director',
      pending_company_registration: {
        companyName: data.companyName,
        industry: data.industry,
        contactPerson: data.contactPerson,
        companyEmail: trimmedEmail,
        contactPhone: data.contactPhone,
        businessAddress: data.businessAddress,
        currency: data.currency || '₦'
      }
    });

    if (!authRes.success) {
      return { success: false, error: authRes.error || 'Could not register company administrator credentials.' };
    }

    if (authRes.emailConfirmationRequired || !authRes.session) {
      return {
        success: true,
        emailConfirmationRequired: true
      };
    }

    // Active session available immediately -> call DB RPC to atomically create Company + Managing Director Employee + User
    const rpcRes = await supabaseService.registerCompanyWorkspaceRpc({
      companyName: data.companyName,
      companyEmail: trimmedEmail,
      industry: data.industry,
      contactPerson: data.contactPerson,
      contactPhone: data.contactPhone,
      address: data.businessAddress,
      currency: data.currency || '₦'
    });

    if (rpcRes.success && rpcRes.company && rpcRes.user) {
      const createdCompany = rpcRes.company;
      const createdEmp = rpcRes.employee;
      const createdUser: User = { ...rpcRes.user, role: normalizeRoleName(rpcRes.user.role) };

      const nextCompanies = [createdCompany, ...companies.filter(c => c.id !== createdCompany.id)];
      const nextEmployees = createdEmp
        ? [createdEmp, ...employees.filter(e => e.id !== createdEmp.id)]
        : employees;
      const nextUsers = [createdUser, ...users.filter(u => u.id !== createdUser.id)];

      setCompanies(nextCompanies);
      if (createdEmp) setEmployees(nextEmployees);
      setUsers(nextUsers);

      supabaseService.setHydrating(true);
      try {
        erpStorage.saveCompanies(nextCompanies);
        if (createdEmp) erpStorage.saveEmployees(nextEmployees);
        erpStorage.saveUsers(nextUsers);
      } finally {
        supabaseService.setHydrating(false);
      }

      setSupabaseSession(authRes.session);
      setSupabaseUser(authRes.user);
      setCurrentUser(createdUser);
      setActiveCompanyIdState(createdCompany.id);
      erpStorage.saveActiveCompanyId(createdCompany.id);
      setCurrentUserName(createdUser.name);
      setActiveRoleState('Managing Director');

      sessionManager.saveSession({
        user: authRes.user,
        session: authRes.session,
        userId: createdUser.id,
        authUserId: authRes.user?.id,
        userName: createdUser.name,
        userRole: 'Managing Director',
        companyId: createdCompany.id,
        loginAt: Date.now(),
        lastActivity: Date.now()
      });

      recordAuthEvent({
        userId: createdUser.id,
        userEmail: trimmedEmail,
        userName: createdUser.name,
        userRole: 'Managing Director',
        eventType: 'successful_login',
        notes: `New company workspace created: ${createdCompany.name}`
      });

      return { success: true, company: createdCompany };
    }

    // Fallback if RPC migration hasn't been executed in Supabase yet
    if (rpcRes.rpcMissing) {
      const localRes = companyService.registerCompanyLocalRecords(data);
      if (localRes.success && localRes.company && localRes.employee) {
        const nextUser: User = {
          id: Date.now() + 2,
          companyId: localRes.company.id,
          employeeId: localRes.employee.id,
          authUserId: authRes.user?.id,
          name: localRes.employee.name,
          email: trimmedEmail,
          role: 'Managing Director',
          status: 'active',
          createdAt: new Date().toISOString().split('T')[0]
        };
        const updatedUsers = [nextUser, ...erpStorage.getUsers()];
        erpStorage.saveUsers(updatedUsers);
        setCompanies(erpStorage.getCompanies());
        setEmployees(erpStorage.getEmployees());
        setUsers(updatedUsers);
        setSupabaseSession(authRes.session);
        setSupabaseUser(authRes.user);
        setCurrentUser(nextUser);
        setActiveCompanyIdState(localRes.company.id);
        erpStorage.saveActiveCompanyId(localRes.company.id);
        setCurrentUserName(nextUser.name);
        setActiveRoleState('Managing Director');

        sessionManager.saveSession({
          user: authRes.user,
          session: authRes.session,
          userId: nextUser.id,
          authUserId: authRes.user?.id,
          userName: nextUser.name,
          userRole: 'Managing Director',
          companyId: localRes.company.id,
          loginAt: Date.now(),
          lastActivity: Date.now()
        });
        return { success: true, company: localRes.company };
      }
    }

    return { success: false, error: rpcRes.error || 'Failed to complete company workspace setup.' };
  };

  // Unified Admin User Account Provisioning (supports onboarding, existing employees, or User Management tab)
  const createOrLinkUserAccount = async (params: {
    employeeId?: number;
    companyId: number;
    name: string;
    email: string;
    role: UserRole;
    password?: string;
    status?: User['status'];
  }): Promise<{ success: boolean; user?: User; employee?: Employee; error?: string }> => {
    if (!canPerform('users', 'create') && !isRealSuperAdmin) {
      return { success: false, error: 'Permission Denied: You do not have privilege to provision user accounts.' };
    }
    const targetCompanyId = isRealSuperAdmin ? params.companyId : (currentUser?.companyId || activeCompanyId);
    const targetRole = normalizeRoleName(params.role);

    if (!canAssignRole(realUserRole, targetRole)) {
      return { success: false, error: `Permission Denied: Your role (${realUserRole}) cannot assign the ${targetRole} role.` };
    }

    const trimmedEmail = params.email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      return { success: false, error: 'A valid corporate email address is required.' };
    }

    let authUserId: string | undefined;
    let initialResetNotice = false;

    if (params.password && params.password.length >= 8) {
      const authProvision = await supabaseAuth.provisionAuthUser(trimmedEmail, params.password, {
        fullName: params.name,
        role: targetRole,
        companyId: targetCompanyId,
        employeeId: params.employeeId
      });
      if (!authProvision.success) {
        return { success: false, error: authProvision.error || 'Failed to create Supabase Auth credentials.' };
      }
      authUserId = authProvision.user?.id;
    } else if (params.password && params.password.length < 8) {
      return { success: false, error: 'Password must be at least 8 characters long.' };
    } else {
      // No password supplied -> generate temporary secure random bootstrap secret then trigger password reset email
      const bootstrapPass = `Tmp#${Math.random().toString(36).slice(2)}A9!`;
      const authProvision = await supabaseAuth.provisionAuthUser(trimmedEmail, bootstrapPass, {
        fullName: params.name,
        role: targetRole,
        companyId: targetCompanyId,
        employeeId: params.employeeId
      });
      if (authProvision.success) {
        authUserId = authProvision.user?.id;
      }
      await supabaseAuth.sendPasswordReset(trimmedEmail);
      initialResetNotice = true;
    }

    const rpcRes = await supabaseService.provisionEmployeeAccountRpc({
      employeeId: params.employeeId,
      companyId: targetCompanyId,
      name: params.name.trim(),
      email: trimmedEmail,
      role: targetRole,
      authUserId,
      status: params.status || 'active'
    });

    let provisionedUser: User | undefined = rpcRes.user;
    let updatedEmployee: Employee | undefined = rpcRes.employee;

    if (!rpcRes.success && !rpcRes.rpcMissing) {
      return { success: false, error: rpcRes.error || 'Database rejected user provisioning.' };
    }

    if (rpcRes.rpcMissing) {
      // Fallback for pre-RPC environments
      const existingUsers = erpStorage.getUsers();
      const duplicate = existingUsers.find(
        u => u.email.toLowerCase() === trimmedEmail && u.employeeId !== params.employeeId
      );
      if (duplicate) {
        return { success: false, error: `Email ${trimmedEmail} is already assigned to another ERP user account.` };
      }

      if (params.employeeId) {
        const localProvision = companyService.provisionEmployeeAccountLocal({
          employeeId: params.employeeId,
          loginEmail: trimmedEmail,
          loginRole: targetRole,
          companyId: targetCompanyId,
          activationMethod: params.password ? 'credentials' : 'invitation'
        });
        if (!localProvision.success) {
          return { success: false, error: localProvision.error };
        }
        updatedEmployee = localProvision.employee;
      }

      const existingIdx = existingUsers.findIndex(
        u => u.email.toLowerCase() === trimmedEmail || (params.employeeId && u.employeeId === params.employeeId)
      );
      const userObj: User = existingIdx !== -1
        ? {
            ...existingUsers[existingIdx],
            employeeId: params.employeeId ?? existingUsers[existingIdx].employeeId,
            companyId: targetCompanyId,
            authUserId: authUserId || existingUsers[existingIdx].authUserId,
            name: params.name.trim(),
            email: trimmedEmail,
            role: targetRole,
            status: params.status || 'active',
            updatedAt: new Date().toISOString()
          }
        : {
            id: Date.now(),
            companyId: targetCompanyId,
            employeeId: params.employeeId,
            authUserId,
            name: params.name.trim(),
            email: trimmedEmail,
            role: targetRole,
            status: params.status || 'active',
            createdAt: new Date().toISOString().split('T')[0]
          };
      const nextUsers = existingIdx !== -1
        ? existingUsers.map((u, idx) => (idx === existingIdx ? userObj : u))
        : [userObj, ...existingUsers];
      erpStorage.saveUsers(nextUsers);
      provisionedUser = userObj;
    } else {
      if (provisionedUser) {
        const nextUsers = [
          { ...provisionedUser, role: normalizeRoleName(provisionedUser.role) },
          ...erpStorage.getUsers().filter(u => u.id !== provisionedUser!.id)
        ];
        erpStorage.saveUsers(nextUsers);
      }
      if (updatedEmployee) {
        const nextEmps = erpStorage.getEmployees().some(e => e.id === updatedEmployee!.id)
          ? erpStorage.getEmployees().map(e => (e.id === updatedEmployee!.id ? updatedEmployee! : e))
          : [updatedEmployee, ...erpStorage.getEmployees()];
        erpStorage.saveEmployees(nextEmps);
      }
    }

    setUsers(erpStorage.getUsers());
    setEmployees(erpStorage.getEmployees());

    addAuditLog({
      companyId: params.companyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Access Control',
      action: 'User Account Provisioned',
      details: `Provisioned account for ${params.name} (${trimmedEmail}) with role ${targetRole}.`
    });

    addSystemLog({
      module: 'User Administration',
      action: 'Account Provisioning',
      description: `${currentUserName} provisioned ERP user account for ${params.name} (${trimmedEmail}) with role ${targetRole}.${initialResetNotice ? ' Password reset link dispatched.' : ''}`,
      severity: 'info',
      user: currentUserName
    });

    return { success: true, user: provisionedUser, employee: updatedEmployee };
  };

  // Employee Login Account Provisioning (Admin-controlled wrapper)
  const provisionEmployeeAccount = async (data: ProvisionAccountData) => {
    const emp =
      employees.find(e => e.id === data.employeeId) ||
      erpStorage.getEmployees().find(e => e.id === data.employeeId);
    if (!emp) {
      return { success: false, error: 'Employee record not found.' };
    }
    return createOrLinkUserAccount({
      employeeId: emp.id,
      companyId: emp.companyId || data.companyId || activeCompanyId,
      name: emp.name,
      email: data.loginEmail,
      role: data.loginRole,
      password: data.tempPassword,
      status: 'active'
    });
  };

  const updateUserRoleAndStatus = (
    userId: number,
    updates: { role?: UserRole; status?: User['status']; employeeId?: number | null }
  ): { success: boolean; error?: string } => {
    const targetUser = users.find(u => u.id === userId);
    if (!targetUser) return { success: false, error: 'User account not found.' };

    if (!canManageUserRecord(realUserRole, currentUser?.companyId, targetUser)) {
      return { success: false, error: 'Permission Denied: You cannot modify this user account.' };
    }
    if (updates.role && !canAssignRole(realUserRole, updates.role)) {
      return { success: false, error: `Permission Denied: Cannot assign role ${updates.role}.` };
    }
    if (currentUser && targetUser.id === currentUser.id && updates.status && updates.status !== 'active') {
      return { success: false, error: 'You cannot deactivate or lock your own active administrator account.' };
    }

    const nextRole = updates.role ? normalizeRoleName(updates.role) : targetUser.role;
    const nextStatus = updates.status || targetUser.status;
    const nextEmpId = updates.employeeId === null ? undefined : (updates.employeeId ?? targetUser.employeeId);

    const updatedUsers = users.map(u =>
      u.id === userId
        ? { ...u, role: nextRole, status: nextStatus, employeeId: nextEmpId, updatedAt: new Date().toISOString() }
        : u
    );
    setUsers(updatedUsers);
    erpStorage.saveUsers(updatedUsers);

    // Sync linked employee status/role
    if (nextEmpId) {
      const empStatus: Employee['loginStatus'] =
        nextStatus === 'active' ? 'Active' : nextStatus === 'locked' ? 'Suspended' : 'Deactivated';
      const updatedEmps = employees.map(e =>
        e.id === nextEmpId
          ? {
              ...e,
              hasLoginAccount: nextStatus === 'active' || e.hasLoginAccount,
              loginRole: nextRole,
              loginStatus: empStatus
            }
          : e
      );
      setEmployees(updatedEmps);
      erpStorage.saveEmployees(updatedEmps);
    }

    addAuditLog({
      companyId: targetUser.companyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Access Control',
      action: 'User Role / Status Updated',
      details: `Updated ${targetUser.name} (${targetUser.email}): role=${nextRole}, status=${nextStatus}.`
    });

    addSystemLog({
      module: 'User Administration',
      action: 'User Access Updated',
      description: `${currentUserName} updated ${targetUser.name}: role=${nextRole}, status=${nextStatus}.`,
      severity: nextStatus === 'active' ? 'info' : 'warning',
      user: currentUserName
    });

    return { success: true };
  };

  const saveUserModulePermissions = (
    userId: number,
    entries: Array<{ moduleKey: ModuleKey; hasAccess: boolean; actions: ModuleActionPermissions }>
  ): { success: boolean; error?: string } => {
    const targetUser = users.find(u => u.id === userId);
    if (!targetUser) return { success: false, error: 'Target user not found.' };
    if (!canManageUserRecord(realUserRole, currentUser?.companyId, targetUser)) {
      return { success: false, error: 'Permission Denied: Cannot alter permissions for this user.' };
    }

    const remaining = modulePermissions.filter(m => m.userId !== userId);
    const nowTs = Date.now();
    const filteredEntries = entries.filter(e => isRealSuperAdmin || (e.moduleKey !== 'portals' && e.moduleKey !== 'roles'));
    const nextUserRows: ModuleAccessPermission[] = filteredEntries.map((entry, idx) => ({
      id: nowTs + idx,
      userId,
      companyId: targetUser.companyId,
      moduleKey: entry.moduleKey,
      hasAccess: entry.hasAccess,
      canView: entry.hasAccess && Boolean(entry.actions.view),
      canCreate: entry.hasAccess && Boolean(entry.actions.create),
      canEdit: entry.hasAccess && Boolean(entry.actions.edit),
      canDelete: entry.hasAccess && Boolean(entry.actions.delete),
      canApprove: entry.hasAccess && Boolean(entry.actions.approve),
      canExport: entry.hasAccess && Boolean(entry.actions.export),
      canManage: entry.hasAccess && Boolean(entry.actions.manage),
      updatedAt: new Date().toISOString()
    }));

    const merged = [...remaining, ...nextUserRows];
    setModulePermissions(merged);
    erpStorage.saveModulePermissions(merged);

    const grantedCount = nextUserRows.filter(r => r.hasAccess).length;
    const revokedCount = nextUserRows.filter(r => !r.hasAccess).length;
    addAuditLog({
      companyId: targetUser.companyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Access Control',
      action: 'Module Permissions Updated',
      details: `Updated module access overrides for ${targetUser.name} (${targetUser.email}): ${grantedCount} granted, ${revokedCount} explicitly revoked.`
    });

    addSystemLog({
      module: 'Access Control',
      action: 'Granular Module Permissions Saved',
      description: `${currentUserName} updated module permission overrides for ${targetUser.name}.`,
      severity: 'info',
      user: currentUserName
    });

    return { success: true };
  };

  const resetUserModulePermissions = (userId: number): { success: boolean; error?: string } => {
    const targetUser = users.find(u => u.id === userId);
    if (!targetUser) return { success: false, error: 'Target user not found.' };
    if (!canManageUserRecord(realUserRole, currentUser?.companyId, targetUser)) {
      return { success: false, error: 'Permission Denied: Cannot reset permissions for this user.' };
    }
    const remaining = modulePermissions.filter(m => m.userId !== userId);
    setModulePermissions(remaining);
    erpStorage.saveModulePermissions(remaining);

    addAuditLog({
      companyId: targetUser.companyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Access Control',
      action: 'Module Permissions Reset',
      details: `Cleared custom module overrides for ${targetUser.name} (${targetUser.email}); restored ${targetUser.role} defaults.`
    });
    return { success: true };
  };

  const updateRoleDefinition = (
    roleId: number,
    updates: { permissions?: Record<string, ModuleActionPermissions>; moduleKeys?: string[]; description?: string }
  ): { success: boolean; error?: string } => {
    const canEdit = isRealSuperAdmin || canEditRoleMatrix(realUserRole, effectivePermissions);
    if (!canEdit) {
      return { success: false, error: 'Only authorized administrators can modify role access templates.' };
    }
    const targetRole = roles.find(r => r.id === roleId);
    if (!targetRole) return { success: false, error: 'Role template not found.' };
    if (normalizeRoleName(targetRole.name) === 'Super Admin') {
      return { success: false, error: 'Super Admin role retains irrevocable platform-wide access.' };
    }

    const sanitizedKeys = updates.moduleKeys
      ? updates.moduleKeys.filter(k => isRealSuperAdmin || (k !== 'portals' && k !== 'roles'))
      : targetRole.moduleKeys;

    let sanitizedPerms = updates.permissions ?? targetRole.permissions;
    if (!isRealSuperAdmin && sanitizedPerms) {
      sanitizedPerms = { ...sanitizedPerms };
      delete sanitizedPerms.portals;
      delete sanitizedPerms.roles;
    }

    const updatedRoles = roles.map(r =>
      r.id === roleId
        ? {
            ...r,
            description: updates.description ?? r.description,
            moduleKeys: sanitizedKeys,
            permissions: sanitizedPerms
          }
        : r
    );
    setRoles(updatedRoles);
    erpStorage.saveRoles(updatedRoles);

    addAuditLog({
      companyId: activeCompanyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Access Control',
      action: 'Role Template Updated',
      details: `Updated role access template "${targetRole.name}" (${sanitizedKeys.length} modules enabled).`
    });
    return { success: true };
  };

  const updateEmployeeLoginStatus = (employeeId: number, status: 'Active' | 'Suspended' | 'Deactivated') => {
    if (!canPerform('users', 'edit') && !isRealSuperAdmin) return false;
    const emp = employees.find(e => e.id === employeeId);
    if (!emp) return false;
    if (!isRealSuperAdmin && emp.companyId && Number(emp.companyId) !== Number(currentUser?.companyId)) return false;

    const res = companyService.updateLoginStatus(employeeId, status);
    if (res.success && res.employee) {
      setEmployees(erpStorage.getEmployees());
      const linkedUser = users.find(
        u => u.employeeId === employeeId || (emp.loginEmail && u.email.toLowerCase() === emp.loginEmail.toLowerCase())
      );
      if (linkedUser) {
        const nextUserStatus: User['status'] =
          status === 'Active' ? 'active' : status === 'Suspended' ? 'locked' : 'inactive';
        const updatedUsers = users.map(u => u.id === linkedUser.id ? { ...u, status: nextUserStatus } : u);
        setUsers(updatedUsers);
        erpStorage.saveUsers(updatedUsers);
      }
      addSystemLog({
        module: 'User Administration',
        action: 'Status Change',
        description: `Administrator ${currentUserName} changed login status of ${res.employee.name} to ${status}.`,
        severity: status === 'Active' ? 'info' : 'warning',
        user: currentUserName
      });
    }
    return res.success;
  };

  const revokeEmployeeLoginAccess = (employeeId: number) => {
    if (!canPerform('users', 'delete') && !isRealSuperAdmin) return false;
    const emp = employees.find(e => e.id === employeeId);
    if (!emp) return false;
    if (!isRealSuperAdmin && emp.companyId && Number(emp.companyId) !== Number(currentUser?.companyId)) return false;

    const res = companyService.revokeLoginAccess(employeeId);
    if (res.success && res.employee) {
      setEmployees(erpStorage.getEmployees());
      const updatedUsers = users.map(u =>
        u.employeeId === employeeId ? { ...u, status: 'inactive' as const, updatedAt: new Date().toISOString() } : u
      );
      setUsers(updatedUsers);
      erpStorage.saveUsers(updatedUsers);
      addSystemLog({
        module: 'User Administration',
        action: 'Access Revoked',
        description: `Administrator ${currentUserName} revoked system login access for employee ${res.employee.name}. HR employee record preserved.`,
        severity: 'warning',
        user: currentUserName
      });
    }
    return res.success;
  };

  // Bulk Excel Imports
  const bulkImportInventory = (items: any[]) => {
    let successCount = 0;
    const errors: string[] = [];
    const currentInv = erpStorage.getInventory();
    const categories = erpStorage.getInventoryCategories();
    const existingCodes = new Set(currentInv.map(i => (i.itemCode || '').toLowerCase().trim()));

    const newItems: InventoryItem[] = [];

    items.forEach((row, idx) => {
      const code = (row.itemCode || `MAT-${Date.now().toString().slice(-4)}-${idx}`).trim();
      if (existingCodes.has(code.toLowerCase())) {
        errors.push(`Row ${idx + 1}: Item code "${code}" already exists in inventory.`);
        return;
      }

      existingCodes.add(code.toLowerCase());

      const catName = row.categoryName || 'General Civil Materials';
      const matchedCat = categories.find(c => c.name.toLowerCase() === catName.toLowerCase());
      const catId = matchedCat?.id || 1;

      const cost = Number(row.costPrice) || 0;
      const selling = Number(row.sellingPrice) || (cost ? cost * 1.15 : 0);
      const minLvl = Number(row.minLevel) || 10;
      // Master catalog import does NOT automatically inflate physical stock
      const openingStock = row.initializeStock ? (Number(row.openingStock) || 0) : 0;

      const newItem: InventoryItem = {
        id: Date.now() + idx + Math.floor(Math.random() * 1000),
        itemCode: code,
        name: row.name || 'Imported Material',
        categoryId: catId,
        categoryName: catName,
        unit: row.unit || 'Units',
        costPrice: cost,
        sellingPrice: selling,
        openingStock,
        currentStock: openingStock,
        minLevel: minLvl,
        warehouseLocation: row.warehouseLocation || 'Central Warehouse',
        description: row.description || 'Bulk imported material catalog item',
        status: openingStock > minLvl ? 'active' : openingStock > 0 ? 'low_stock' : 'out_of_stock',
        createdAt: new Date().toISOString().split('T')[0]
      };
      newItems.push(newItem);
      successCount++;
    });

    if (newItems.length > 0) {
      const updated = [...newItems, ...currentInv];
      setInventory(updated);
      erpStorage.saveInventory(updated);

      addSystemLog({
        module: 'Inventory & Stores',
        action: 'Excel Master Import',
        description: `Imported ${successCount} material catalog records. Catalog updated without inflating unauthorized stock.`,
        severity: 'info',
        user: currentUserName
      });
    }

    return { successCount, failedCount: items.length - successCount, errors };
  };

  const bulkImportEmployees = (emps: any[]) => {
    let successCount = 0;
    const errors: string[] = [];
    const currentEmployees = erpStorage.getEmployees();
    const existingEmails = new Set(currentEmployees.map(e => (e.email || '').toLowerCase().trim()));
    const newEmps: Employee[] = [];

    emps.forEach((row, idx) => {
      const email = (row.email || '').trim().toLowerCase();
      if (email && existingEmails.has(email)) {
        errors.push(`Row ${idx + 1}: Employee email "${email}" is already registered.`);
        return;
      }
      if (email) existingEmails.add(email);

      const nameParts = (row.name || 'New Staff').trim().split(' ');
      const code = row.code || `EMP-${activeCompany.code || 'CORP'}-${String(currentEmployees.length + idx + 1).padStart(3, '0')}`;

      // Imported employees do NOT automatically receive system login access
      const newEmp: Employee = {
        id: Date.now() + idx + Math.floor(Math.random() * 1000),
        companyId: activeCompany.id,
        code,
        firstName: nameParts[0] || 'Staff',
        lastName: nameParts.slice(1).join(' ') || 'Member',
        name: row.name || 'New Staff',
        email: email || `${code.toLowerCase()}@${activeCompany.name.toLowerCase().replace(/[^a-z]/g, '')}.internal`,
        phone: row.phone || '+234 000 000 0000',
        department: row.department || 'Operations',
        position: row.position || 'Site Staff',
        role: (row.role as UserRole) || 'Staff',
        salary: Number(row.monthlySalary || row.salary) || 180000,
        hireDate: row.joinDate || row.hireDate || new Date().toISOString().split('T')[0],
        status: 'Active',
        hasLoginAccount: false, // Explicitly false!
        createdAt: new Date().toISOString().split('T')[0]
      };
      newEmps.push(newEmp);
      successCount++;
    });

    if (newEmps.length > 0) {
      const updated = [...newEmps, ...currentEmployees];
      setEmployees(updated);
      erpStorage.saveEmployees(updated);

      addSystemLog({
        module: 'Human Resources',
        action: 'Excel Employee Import',
        description: `Imported ${successCount} HR employee records. Login access must be provisioned separately by an administrator.`,
        severity: 'info',
        user: currentUserName
      });
    }

    return { successCount, failedCount: emps.length - successCount, errors };
  };

  const bulkImportSuppliers = (sups: any[]) => {
    let successCount = 0;
    const errors: string[] = [];
    const currentSuppliers = erpStorage.getSuppliers();
    const existingNames = new Set(currentSuppliers.map(s => (s.companyName || '').toLowerCase().trim()));
    const newSups: Supplier[] = [];

    sups.forEach((row, idx) => {
      const name = (row.companyName || '').trim();
      if (!name) {
        errors.push(`Row ${idx + 1}: Supplier Company Name is required.`);
        return;
      }
      if (existingNames.has(name.toLowerCase())) {
        errors.push(`Row ${idx + 1}: Supplier "${name}" is already registered.`);
        return;
      }
      existingNames.add(name.toLowerCase());

      const code = row.supplierCode || `SUP-${String(currentSuppliers.length + idx + 1).padStart(3, '0')}`;
      const newSup: Supplier = {
        id: Date.now() + idx + Math.floor(Math.random() * 1000),
        supplierCode: code,
        companyName: name,
        contactPerson: row.contactPerson || 'Vendor Rep',
        email: (row.email || '').trim().toLowerCase() || `orders@${name.toLowerCase().replace(/[^a-z]/g, '')}.com`,
        phone: row.phone || 'N/A',
        address: row.address || 'Vendor Headquarters',
        category: row.category || 'Civil Aggregates & Cement',
        balance: Number(row.openingBalance || row.balance) || 0,
        paymentTerms: row.paymentTerms || 'Net 30 Days',
        taxId: row.taxId || `TIN-${Math.floor(1000000 + Math.random() * 9000000)}`,
        status: 'active',
        createdAt: new Date().toISOString().split('T')[0]
      };
      newSups.push(newSup);
      successCount++;
    });

    if (newSups.length > 0) {
      const updated = [...newSups, ...currentSuppliers];
      setSuppliers(updated);
      erpStorage.saveSuppliers(updated);

      addSystemLog({
        module: 'Procurement',
        action: 'Excel Supplier Import',
        description: `Imported ${successCount} verified supplier/vendor profiles into Procurement Directory.`,
        severity: 'info',
        user: currentUserName
      });
    }

    return { successCount, failedCount: sups.length - successCount, errors };
  };

  const bulkImportProjects = (prjs: any[]) => {
    let successCount = 0;
    const errors: string[] = [];
    const currentProjects = erpStorage.getProjects();
    const existingNumbers = new Set(currentProjects.map(p => (p.projectNumber || '').toLowerCase().trim()));
    const newPrjs: Project[] = [];

    prjs.forEach((row, idx) => {
      const pNumber = (row.projectNumber || `PRJ-${new Date().getFullYear()}-${String(currentProjects.length + idx + 1).padStart(3, '0')}`).trim();
      if (existingNumbers.has(pNumber.toLowerCase())) {
        errors.push(`Row ${idx + 1}: Project Number "${pNumber}" already exists.`);
        return;
      }
      existingNumbers.add(pNumber.toLowerCase());

      const val = Number(row.contractValue) || 1000000;
      const bgt = Number(row.budget) || val;

      const newProject: Project = {
        id: Date.now() + idx + Math.floor(Math.random() * 1000),
        companyId: activeCompany.id,
        projectNumber: pNumber,
        name: row.name || 'Civil Infrastructure Site',
        clientId: 1,
        clientName: row.clientName || 'Infrastructure Agency',
        consultant: row.consultant || 'Engineering Consultant',
        projectType: row.projectType || 'Infrastructure',
        description: row.description || 'Imported civil project contract package',
        contractValue: val,
        budget: bgt,
        spent: Number(row.spent) || 0,
        startDate: row.startDate || new Date().toISOString().split('T')[0],
        endDate: row.endDate || '2027-12-31',
        siteLocation: row.siteLocation || 'Site Facility',
        status: 'in_progress',
        progressPercent: Number(row.progressPercent) || 0,
        manager: row.manager || currentUserName,
        assignedEngineers: [currentUserName],
        createdAt: new Date().toISOString().split('T')[0]
      };
      newPrjs.push(newProject);
      successCount++;
    });

    if (newPrjs.length > 0) {
      const updated = [...newPrjs, ...currentProjects];
      setProjects(updated);
      erpStorage.saveProjects(updated);

      addSystemLog({
        module: 'Projects & Engineering',
        action: 'Excel Project Import',
        description: `Imported ${successCount} civil project records into Projects Workspace.`,
        severity: 'info',
        user: currentUserName
      });
    }

    return { successCount, failedCount: prjs.length - successCount, errors };
  };

  // Supplier Invoices Handlers
  const addSupplierInvoice = (data: Omit<SupplierInvoice, 'id' | 'createdAt'>) => {
    const res = supplierInvoiceService.addInvoice(data);
    setSupplierInvoices(supplierInvoiceService.getInvoices());

    // Mirror to Central Document Vault if attachment metadata is present
    if (data.fileName || data.fileData) {
      const docPayload: Omit<ProjectDocument, 'id'> = {
        title: `Supplier Invoice #${data.invoiceNumber} — ${data.supplierName}`,
        fileName: data.fileName || `${data.invoiceNumber.toLowerCase().replace(/[^a-z0-9]/g, '_')}.pdf`,
        category: 'Financial / Invoicing',
        uploadDate: data.uploadDate || new Date().toISOString().split('T')[0],
        size: data.fileSize || '1.2 MB',
        fileType: data.fileType || 'application/pdf',
        fileData: data.fileData,
        uploadedBy: data.uploadedBy || currentUserName,
        sourceModule: 'Procurement',
        relatedType: 'PurchaseOrder',
        relatedId: data.purchaseOrderId,
        relatedName: data.poNumber || `Supplier: ${data.supplierName}`,
        referenceNumber: data.invoiceNumber,
        confidentiality: 'Confidential',
        description: `Preserved procurement invoice for PO ${data.poNumber || 'N/A'}. Amount: ${data.currency} ${data.amount.toLocaleString()}. Notes: ${data.notes || 'None'}`
      };
      const newDoc: ProjectDocument = { ...docPayload, id: Date.now() };
      setDocuments(prev => {
        const updated = [newDoc, ...prev];
        erpStorage.saveDocuments(updated);
        return updated;
      });
    }

    return res;
  };

  const updateSupplierInvoice = (id: number, data: Partial<SupplierInvoice>) => {
    const updated = supplierInvoiceService.updateInvoice(id, data);
    if (updated) {
      setSupplierInvoices(supplierInvoiceService.getInvoices());
    }
  };

  // Individual Direct Payroll Entry Handler
  const createIndividualPayrollEntry = (params: Parameters<typeof payrollService.createIndividualPayrollEntry>[0]) => {
    const res = payrollService.createIndividualPayrollEntry({
      ...params,
      createdBy: params.createdBy || currentUserName
    });
    if (res.success) {
      setPayrollRuns(erpStorage.getPayrollRuns());
      setPayslips(erpStorage.getPayslips());
    }
    return res;
  };

  // Company Leave Policy & Custom Entitlement Handlers
  const updateCompanyLeavePolicy = (policy: Partial<CompanyLeavePolicy>) => {
    const updated = leaveService.updateCompanyLeavePolicy(policy, activeCompanyId);
    setCompanyLeavePolicyState(updated);
    setLeaveBalances(erpStorage.getLeaveBalances());
  };

  const setEmployeeCustomEntitlement = (employeeId: number, customDays: number, notes?: string) => {
    leaveService.setEmployeeCustomEntitlement(employeeId, customDays, notes, activeCompanyId);
    setLeaveBalances(erpStorage.getLeaveBalances());
  };

  // Register background Supabase auto-sync & perform authenticated remote hydration
  useEffect(() => {
    registerStorageSyncHook((key, val) => {
      supabaseService.queueSync(key, val);
    });
    return () => {
      registerStorageSyncHook(null);
    };
  }, []);

  useEffect(() => {
    if (!supabaseService.isConfigured() || !supabaseSession || sessionManager.isMockToken(supabaseSession.access_token)) {
      return;
    }

    let cancelled = false;
    (async () => {
      supabaseService.setHydrating(true);
      try {
        const [
          remoteRoles,
          remoteUsers,
          remoteModulePermissions,
          remoteCompanies,
          remoteDepartments,
          remoteEmployees,
          remoteCustomers,
          remoteProjects,
          remoteSchedules,
          remoteMilestones,
          remoteTasks,
          remoteBudgets,
          remoteLabourBudgets,
          remoteMaterialBudgets,
          remoteProjectStaff,
          remoteProjectStaffHistory,
          remoteRfis,
          remoteTransfers,
          remoteChangeOrders,
          remoteDailyLogs,
          remoteDailySiteReports,
          remoteDelayLogs,
          remoteDelayNotes,
          remoteSafetyIncidents,
          remoteQA,
          remoteProjectInvoices,
          remoteDocuments,
          remoteProjectActivities,
          remoteCategories,
          remoteWarehouses,
          remoteInventory,
          remoteSuppliers,
          remoteStockMovements,
          remoteRequisitions,
          remoteRequisitionItems,
          remoteRequisitionHistory,
          remoteRequisitionMessages,
          remoteDispatchRequests,
          remoteWaybills,
          remotePOs,
          remoteGRNs,
          remoteSupplierInvoices,
          remoteEquipment,
          remoteVehicles,
          remoteMaintenance,
          remoteFuel,
          remoteMixDesigns,
          remoteBatchRecords,
          remoteQualityInspections,
          remoteContracts,
          remoteContractEvents,
          remoteAccounts,
          remoteAttendance,
          remoteLeaves,
          remoteLeaveBalances,
          remoteJobVacancies,
          remoteRecruitmentApps,
          remoteSalaryAdvances,
          remoteEmployeeLoans,
          remoteLoanPayments,
          remoteLoanApprovalStages,
          remoteStaffLoanApplications,
          remotePaymentVouchers,
          remotePayrollRuns,
          remotePayslips,
          remoteChatMessages,
          remoteAuditLogs,
          remoteSystemLogs,
          remoteAuthSessionLogs
        ] = await Promise.all([
          supabaseService.fetchTable<RoleDefinition>('roles'),
          supabaseService.fetchTable<User>('users'),
          supabaseService.fetchTable<ModuleAccessPermission>('module_permissions'),
          supabaseService.fetchTable<Company>('companies'),
          supabaseService.fetchTable<Department>('departments'),
          supabaseService.fetchTable<Employee>('employees'),
          supabaseService.fetchTable<Customer>('customers'),
          supabaseService.fetchTable<Project>('projects'),
          supabaseService.fetchTable<ProjectScheduleTask>('project_schedule_tasks'),
          supabaseService.fetchTable<ProjectMilestone>('project_milestones'),
          supabaseService.fetchTable<ProjectTask>('project_tasks'),
          supabaseService.fetchTable<ProjectBudget>('project_budgets'),
          supabaseService.fetchTable<ProjectLabourBudget>('project_labour_budgets'),
          supabaseService.fetchTable<ProjectMaterialBudget>('project_material_budgets'),
          supabaseService.fetchTable<ProjectStaffAssignment>('project_staff_assignments'),
          supabaseService.fetchTable<ProjectStaffHistory>('project_staff_history'),
          supabaseService.fetchTable<ProjectRFI>('project_rfis'),
          supabaseService.fetchTable<ResourceTransferRequisition>('project_resource_transfers'),
          supabaseService.fetchTable<ProjectChangeOrder>('project_change_orders'),
          supabaseService.fetchTable<ProjectDailyLog>('project_daily_logs'),
          supabaseService.fetchTable<DailySiteReport>('daily_site_reports'),
          supabaseService.fetchTable<ProjectDelayLog>('project_delay_logs'),
          supabaseService.fetchTable<ProjectDelayNote>('project_delay_notes'),
          supabaseService.fetchTable<ProjectSafetyIncident>('project_safety_incidents'),
          supabaseService.fetchTable<ProjectQualityAssurance>('project_quality_assurance'),
          supabaseService.fetchTable<ProjectInvoice>('project_invoices'),
          supabaseService.fetchTable<ProjectDocument>('project_documents'),
          supabaseService.fetchTable<ProjectActivity>('project_activities'),
          supabaseService.fetchTable<InventoryCategory>('inventory_categories'),
          supabaseService.fetchTable<Warehouse>('warehouses'),
          supabaseService.fetchTable<InventoryItem>('inventory_items'),
          supabaseService.fetchTable<Supplier>('suppliers'),
          supabaseService.fetchTable<StockMovement>('stock_movements'),
          supabaseService.fetchTable<Requisition>('requisitions'),
          supabaseService.fetchTable<any>('requisition_items'),
          supabaseService.fetchTable<any>('requisition_approval_history'),
          supabaseService.fetchTable<any>('requisition_messages'),
          supabaseService.fetchTable<RequisitionDispatchRequest>('requisition_dispatch_requests'),
          supabaseService.fetchTable<Waybill>('waybills'),
          supabaseService.fetchTable<PurchaseOrder>('purchase_orders'),
          supabaseService.fetchTable<GoodsReceivedNote>('goods_received_notes'),
          supabaseService.fetchTable<SupplierInvoice>('supplier_invoices'),
          supabaseService.fetchTable<Equipment>('equipment'),
          supabaseService.fetchTable<Vehicle>('vehicles'),
          supabaseService.fetchTable<MaintenanceRecord>('maintenance_records'),
          supabaseService.fetchTable<FuelConsumption>('fuel_consumptions'),
          supabaseService.fetchTable<RmcMixDesign>('rmc_mix_designs'),
          supabaseService.fetchTable<RmcBatchRecord>('rmc_batch_records'),
          supabaseService.fetchTable<RmcQualityInspection>('rmc_quality_inspections'),
          supabaseService.fetchTable<ContractAdminContract>('contracts'),
          supabaseService.fetchTable<ContractAdminEvent>('contract_events'),
          supabaseService.fetchTable<AccountLedgerEntry>('accounts_ledger'),
          supabaseService.fetchTable<AttendanceRecord>('attendance_records'),
          supabaseService.fetchTable<LeaveRequest>('leaves'),
          supabaseService.fetchTable<LeaveBalance>('leave_balances', 'employee_id'),
          supabaseService.fetchTable<JobVacancy>('job_vacancies'),
          supabaseService.fetchTable<RecruitmentApplication>('recruitment_applications'),
          supabaseService.fetchTable<SalaryAdvance>('salary_advances'),
          supabaseService.fetchTable<EmployeeLoan>('employee_loans'),
          supabaseService.fetchTable<LoanPaymentRecord>('loan_payments'),
          supabaseService.fetchTable<LoanApprovalStage>('loan_approval_stages'),
          supabaseService.fetchTable<StaffLoanApplication>('staff_loan_applications'),
          supabaseService.fetchTable<PaymentVoucher>('payment_vouchers'),
          supabaseService.fetchTable<PayrollRun>('payroll_runs'),
          supabaseService.fetchTable<Payslip>('payslips'),
          supabaseService.fetchTable<ChatMessage>('chat_messages'),
          supabaseService.fetchTable<AuditLog>('audit_logs', 'created_at'),
          supabaseService.fetchTable<SystemLog>('system_logs', 'created_at'),
          supabaseService.fetchTable<AuthSessionLog>('auth_session_logs', 'timestamp')
        ]);

        if (cancelled) return;

        if (remoteRoles && remoteRoles.length > 0) {
          const normalizedRoles = remoteRoles.map(r => ({
            ...r,
            name: normalizeRoleName(r.name),
            moduleKeys: Array.isArray(r.moduleKeys) ? r.moduleKeys : []
          }));
          setRoles(normalizedRoles);
          erpStorage.saveRoles(normalizedRoles);
        }
        if (remoteUsers && remoteUsers.length > 0) {
          const normalizedUsers = remoteUsers.map(u => ({ ...u, role: normalizeRoleName(u.role) }));
          setUsers(normalizedUsers);
          erpStorage.saveUsers(normalizedUsers);
        }
        if (remoteModulePermissions && remoteModulePermissions.length > 0) {
          setModulePermissions(remoteModulePermissions);
          erpStorage.saveModulePermissions(remoteModulePermissions);
        }
        if (remoteCompanies && remoteCompanies.length > 0) {
          setCompanies(remoteCompanies);
          erpStorage.saveCompanies(remoteCompanies);
        }
        if (remoteDepartments && remoteDepartments.length > 0) {
          const normalizedDepts = remoteDepartments.map(d => ({ ...d, roles: Array.isArray(d.roles) ? d.roles : [] }));
          setDepartments(normalizedDepts);
          erpStorage.saveDepartments(normalizedDepts);
        }
        if (remoteEmployees && remoteEmployees.length > 0) {
          setEmployees(remoteEmployees);
          erpStorage.saveEmployees(remoteEmployees);
        }
        if (remoteCustomers && remoteCustomers.length > 0) {
          setCustomers(remoteCustomers);
          erpStorage.saveCustomers(remoteCustomers);
        }
          if (remoteProjects && remoteProjects.length > 0) {
            const normalizedProjects = remoteProjects.map(p => ({
              ...p,
              assignedEngineers: (p.assignedEngineers && p.assignedEngineers.length > 0) ? p.assignedEngineers : [p.manager || 'Resident Engineer']
            }));
            setProjects(normalizedProjects);
            erpStorage.saveProjects(normalizedProjects);
          }
          if (remoteSchedules && remoteSchedules.length > 0) {
            setProjectSchedules(remoteSchedules);
            erpStorage.saveProjectSchedules(remoteSchedules);
          }
          if (remoteMilestones && remoteMilestones.length > 0) {
            setMilestones(remoteMilestones);
            erpStorage.saveProjectMilestones(remoteMilestones);
          }
          if (remoteTasks && remoteTasks.length > 0) {
            setProjectTasks(remoteTasks);
            erpStorage.saveProjectTasks(remoteTasks);
          }
          if (remoteBudgets && remoteBudgets.length > 0) {
            setProjectBudgets(remoteBudgets);
            erpStorage.saveProjectBudgets(remoteBudgets);
          }
          if (remoteLabourBudgets && remoteLabourBudgets.length > 0) {
            setLabourBudgets(remoteLabourBudgets);
            erpStorage.saveProjectLabourBudgets(remoteLabourBudgets);
          }
          if (remoteMaterialBudgets && remoteMaterialBudgets.length > 0) {
            setMaterialBudgets(remoteMaterialBudgets);
            erpStorage.saveProjectMaterialBudgets(remoteMaterialBudgets);
          }
          if (remoteProjectStaff && remoteProjectStaff.length > 0) {
            setProjectStaff(remoteProjectStaff);
            erpStorage.saveProjectStaff(remoteProjectStaff);
          }
          if (remoteProjectStaffHistory && remoteProjectStaffHistory.length > 0) {
            setProjectStaffHistory(remoteProjectStaffHistory);
            erpStorage.saveProjectStaffHistory(remoteProjectStaffHistory);
          }
          if (remoteRfis && remoteRfis.length > 0) {
            const normalizedRfis = remoteRfis.map(r => ({
              ...r,
              ccEmails: Array.isArray(r.ccEmails) ? r.ccEmails : [],
              replies: Array.isArray(r.replies) ? r.replies : []
            }));
            setRfis(normalizedRfis);
            erpStorage.saveRFIs(normalizedRfis);
          }
          if (remoteTransfers && remoteTransfers.length > 0) {
            const normalizedTransfers = remoteTransfers.map(t => ({
              ...t,
              approvalHistory: Array.isArray(t.approvalHistory) ? t.approvalHistory : []
            }));
            setResourceTransfers(normalizedTransfers);
            erpStorage.saveResourceTransfers(normalizedTransfers);
          }
          if (remoteChangeOrders && remoteChangeOrders.length > 0) {
            setChangeOrders(remoteChangeOrders);
            erpStorage.saveChangeOrders(remoteChangeOrders);
          }
          if (remoteDailyLogs && remoteDailyLogs.length > 0) {
            setDailyLogs(remoteDailyLogs);
            erpStorage.saveDailyLogs(remoteDailyLogs);
          }
          if (remoteDailySiteReports && remoteDailySiteReports.length > 0) {
            setDailySiteReports(remoteDailySiteReports);
            erpStorage.saveDailySiteReports(remoteDailySiteReports);
          }
          if (remoteDelayLogs && remoteDelayLogs.length > 0) {
            setDelayLogs(remoteDelayLogs);
            erpStorage.saveDelayLogs(remoteDelayLogs);
          }
          if (remoteDelayNotes && remoteDelayNotes.length > 0) {
            setDelayNotes(remoteDelayNotes);
            erpStorage.saveProjectDelayNotes(remoteDelayNotes);
          }
          if (remoteSafetyIncidents && remoteSafetyIncidents.length > 0) {
            setSafetyIncidents(remoteSafetyIncidents);
            erpStorage.saveSafetyIncidents(remoteSafetyIncidents);
          }
          if (remoteQA && remoteQA.length > 0) {
            setQualityAssurance(remoteQA);
            erpStorage.saveQualityAssurance(remoteQA);
          }
          if (remoteProjectInvoices && remoteProjectInvoices.length > 0) {
            setProjectInvoices(remoteProjectInvoices);
            erpStorage.saveProjectInvoices(remoteProjectInvoices);
          }
          if (remoteDocuments && remoteDocuments.length > 0) {
            setDocuments(remoteDocuments);
            erpStorage.saveDocuments(remoteDocuments);
          }
          if (remoteProjectActivities && remoteProjectActivities.length > 0) {
            setProjectActivities(remoteProjectActivities);
            erpStorage.saveProjectActivities(remoteProjectActivities);
          }
          if (remoteCategories && remoteCategories.length > 0) {
            setInventoryCategories(remoteCategories);
            erpStorage.saveInventoryCategories(remoteCategories);
          }
          if (remoteWarehouses && remoteWarehouses.length > 0) {
            setWarehouses(remoteWarehouses);
            erpStorage.saveWarehouses(remoteWarehouses);
          }
          if (remoteInventory && remoteInventory.length > 0) {
            setInventory(remoteInventory);
            erpStorage.saveInventory(remoteInventory);
          }
          if (remoteSuppliers && remoteSuppliers.length > 0) {
            setSuppliers(remoteSuppliers);
            erpStorage.saveSuppliers(remoteSuppliers);
          }
          if (remoteStockMovements && remoteStockMovements.length > 0) {
            setStockMovements(remoteStockMovements);
            erpStorage.saveStockMovements(remoteStockMovements);
          }
          if (remoteRequisitions && remoteRequisitions.length > 0) {
            const normalizedReqs: Requisition[] = remoteRequisitions.map(r => {
              const items = Array.isArray(r.items)
                ? r.items
                : (remoteRequisitionItems || []).filter((it: any) => it.requisitionId === r.id);
              const approvalHistory = Array.isArray(r.approvalHistory)
                ? r.approvalHistory
                : (remoteRequisitionHistory || []).filter((h: any) => h.requisitionId === r.id);
              const messages = Array.isArray(r.messages)
                ? r.messages
                : (remoteRequisitionMessages || []).filter((m: any) => m.requisitionId === r.id);
              return {
                ...r,
                items: Array.isArray(items) ? items : [],
                approvalHistory: Array.isArray(approvalHistory) ? approvalHistory : [],
                messages: Array.isArray(messages) ? messages : [],
                approvers: Array.isArray(r.approvers) ? r.approvers : [],
                approverIds: Array.isArray(r.approverIds) ? r.approverIds : [],
                attachments: Array.isArray(r.attachments) ? r.attachments : []
              };
            });
            setRequisitions(normalizedReqs);
            erpStorage.saveRequisitions(normalizedReqs);
          }
          if (remoteDispatchRequests && remoteDispatchRequests.length > 0) {
            setDispatchRequests(remoteDispatchRequests);
            erpStorage.saveDispatchRequests(remoteDispatchRequests);
          }
          if (remoteWaybills && remoteWaybills.length > 0) {
            const normalizedWaybills = remoteWaybills.map(w => ({
              ...w,
              items: Array.isArray(w.items) ? w.items : []
            }));
            setWaybills(normalizedWaybills);
            erpStorage.saveWaybills(normalizedWaybills);
          }
          if (remotePOs && remotePOs.length > 0) {
            const normalizedPOs = remotePOs.map(po => ({
              ...po,
              items: Array.isArray(po.items) ? po.items : [],
              approvalHistory: Array.isArray(po.approvalHistory) ? po.approvalHistory : [],
              messages: Array.isArray(po.messages) ? po.messages : []
            }));
            setPurchaseOrders(normalizedPOs);
            erpStorage.savePurchaseOrders(normalizedPOs);
          }
          if (remoteGRNs && remoteGRNs.length > 0) {
            const normalizedGrns = remoteGRNs.map(g => ({
              ...g,
              items: Array.isArray(g.items) ? g.items : []
            }));
            setGoodsReceivedNotes(normalizedGrns);
            erpStorage.saveGoodsReceivedNotes(normalizedGrns);
          }
          if (remoteSupplierInvoices && remoteSupplierInvoices.length > 0) {
            setSupplierInvoices(remoteSupplierInvoices);
            erpStorage.saveSupplierInvoices(remoteSupplierInvoices);
          }
          if (remoteEquipment && remoteEquipment.length > 0) {
            setEquipment(remoteEquipment);
            erpStorage.saveEquipment(remoteEquipment);
          }
          if (remoteVehicles && remoteVehicles.length > 0) {
            setVehicles(remoteVehicles);
            erpStorage.saveVehicles(remoteVehicles);
          }
          if (remoteMaintenance && remoteMaintenance.length > 0) {
            setMaintenanceRecords(remoteMaintenance);
            erpStorage.saveMaintenanceRecords(remoteMaintenance);
          }
          if (remoteFuel && remoteFuel.length > 0) {
            setFuelConsumptions(remoteFuel);
            erpStorage.saveFuelConsumptions(remoteFuel);
          }
          if (remoteMixDesigns && remoteMixDesigns.length > 0) {
            setMixDesigns(remoteMixDesigns);
            erpStorage.saveMixDesigns(remoteMixDesigns);
          }
          if (remoteBatchRecords && remoteBatchRecords.length > 0) {
            setBatchRecords(remoteBatchRecords);
            erpStorage.saveBatchRecords(remoteBatchRecords);
          }
          if (remoteQualityInspections && remoteQualityInspections.length > 0) {
            setQualityInspections(remoteQualityInspections);
            erpStorage.saveQualityInspections(remoteQualityInspections);
          }
          if (remoteContracts && remoteContracts.length > 0) {
            setContracts(remoteContracts);
            erpStorage.saveContracts(remoteContracts);
          }
          if (remoteContractEvents && remoteContractEvents.length > 0) {
            setContractEvents(remoteContractEvents);
            erpStorage.saveContractEvents(remoteContractEvents);
          }
          if (remoteAccounts && remoteAccounts.length > 0) {
            setAccountsLedger(remoteAccounts);
            erpStorage.saveAccountsLedger(remoteAccounts);
          }
          if (remoteAttendance && remoteAttendance.length > 0) {
            setAttendance(remoteAttendance);
            erpStorage.saveAttendance(remoteAttendance);
          }
          if (remoteLeaves && remoteLeaves.length > 0) {
            setLeaves(remoteLeaves);
            erpStorage.saveLeaves(remoteLeaves);
          }
          if (remoteLeaveBalances && remoteLeaveBalances.length > 0) {
            setLeaveBalances(remoteLeaveBalances);
            erpStorage.saveLeaveBalances(remoteLeaveBalances);
          }
          if (remoteJobVacancies && remoteJobVacancies.length > 0) {
            setJobVacancies(remoteJobVacancies);
            erpStorage.saveJobVacancies(remoteJobVacancies);
          }
          if (remoteRecruitmentApps && remoteRecruitmentApps.length > 0) {
            setRecruitmentApplications(remoteRecruitmentApps);
            erpStorage.saveRecruitmentApplications(remoteRecruitmentApps);
          }
          if (remoteSalaryAdvances && remoteSalaryAdvances.length > 0) {
            setSalaryAdvances(remoteSalaryAdvances);
            erpStorage.saveSalaryAdvances(remoteSalaryAdvances);
          }
          if (remoteEmployeeLoans && remoteEmployeeLoans.length > 0) {
            setEmployeeLoans(remoteEmployeeLoans);
            erpStorage.saveEmployeeLoans(remoteEmployeeLoans);
          }
          if (remoteLoanPayments && remoteLoanPayments.length > 0) {
            setLoanPayments(remoteLoanPayments);
            erpStorage.saveLoanPayments(remoteLoanPayments);
          }
          if (remoteLoanApprovalStages && remoteLoanApprovalStages.length > 0) {
            setLoanApprovalStages(remoteLoanApprovalStages);
            erpStorage.saveLoanApprovalStages(remoteLoanApprovalStages);
          }
          if (remoteStaffLoanApplications && remoteStaffLoanApplications.length > 0) {
            const normalizedApps = remoteStaffLoanApplications.map(a => ({
              ...a,
              attachments: Array.isArray(a.attachments) ? a.attachments : [],
              approvalHistory: Array.isArray(a.approvalHistory) ? a.approvalHistory : []
            }));
            setStaffLoanApplications(normalizedApps);
            erpStorage.saveStaffLoanApplications(normalizedApps);
          }
          if (remotePaymentVouchers && remotePaymentVouchers.length > 0) {
            const normalizedVouchers = remotePaymentVouchers.map(v => ({
              ...v,
              attachments: Array.isArray(v.attachments) ? v.attachments : [],
              auditTrail: Array.isArray(v.auditTrail) ? v.auditTrail : []
            }));
            setPaymentVouchers(normalizedVouchers);
            erpStorage.savePaymentVouchers(normalizedVouchers);
          }
          if (remotePayrollRuns && remotePayrollRuns.length > 0) {
            setPayrollRuns(remotePayrollRuns);
            erpStorage.savePayrollRuns(remotePayrollRuns);
          }
          if (remotePayslips && remotePayslips.length > 0) {
            setPayslips(remotePayslips);
            erpStorage.savePayslips(remotePayslips);
          }
          if (remoteChatMessages && remoteChatMessages.length > 0) {
            const localWithMeta = erpStorage.getChatMessages();
            const localById = new Map<number, ChatMessage>(localWithMeta.map(m => [Number(m.id), m]));
            const merged = remoteChatMessages.map(rm => {
              const local = localById.get(Number(rm.id));
              return local ? { ...local, ...rm, id: Number(rm.id) } : { ...rm, id: Number(rm.id) };
            });
            setChatMessages(merged);
            erpStorage.saveChatMessages(merged);
          }
          if (remoteAuditLogs && remoteAuditLogs.length > 0) {
            const sortedAudits = [...remoteAuditLogs].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
            setAuditLogs(sortedAudits);
            erpStorage.saveAuditLogs(sortedAudits);
          }
          if (remoteSystemLogs && remoteSystemLogs.length > 0) {
            const sortedSys = [...remoteSystemLogs].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
            setSystemLogs(sortedSys);
            erpStorage.saveSystemLogs(sortedSys);
          }
          if (remoteAuthSessionLogs && remoteAuthSessionLogs.length > 0) {
            const sortedAuth = [...remoteAuthSessionLogs].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
            setAuthLogs(sortedAuth);
            erpStorage.saveAuthSessionLogs(sortedAuth);
          }
        } catch (err) {
          console.warn('Authenticated Supabase hydration notice:', err);
        } finally {
          supabaseService.setHydrating(false);
        }
      })();

    return () => {
      cancelled = true;
    };
  }, [supabaseSession?.access_token]);

  // Projects
  const addProjectActivity = (aData: Omit<ProjectActivity, 'id' | 'timestamp'>) => {
    const now = new Date();
    const timestamp = `${now.toISOString().split('T')[0]} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const newAct: ProjectActivity = { ...aData, id: Date.now(), timestamp };
    const updated = [newAct, ...projectActivities];
    setProjectActivities(updated);
    erpStorage.saveProjectActivities(updated);
  };

  const addProject = (pData: Omit<Project, 'id' | 'spent' | 'progressPercent'>) => {
    if (!canPerform('projects', 'create')) {
      addSystemLog({ module: 'Projects', action: 'Blocked Create Project', description: `Role ${activeRole} lacks create permission on projects.`, severity: 'security', user: currentUserName });
      return;
    }
    const newProj: Project = {
      ...pData,
      companyId: pData.companyId || activeCompany.id,
      id: Date.now(),
      spent: 0,
      progressPercent: 0,
      assignedEngineers: pData.assignedEngineers && pData.assignedEngineers.length > 0 ? pData.assignedEngineers : [pData.manager || currentUserName]
    };
    const updated = [newProj, ...projects];
    setProjects(updated);
    erpStorage.saveProjects(updated);
    addProjectActivity({
      projectId: newProj.id,
      user: currentUserName,
      role: activeRole,
      activityType: 'Project Created',
      description: `Project registered: ${newProj.projectNumber} - "${newProj.name}"`
    });
  };

  const updateProject = (id: number, data: Partial<Project>) => {
    if (!canPerform('projects', 'edit')) return;
    const updated = projects.map(p => p.id === id ? { ...p, ...data } : p);
    setProjects(updated);
    erpStorage.saveProjects(updated);
    addProjectActivity({
      projectId: id,
      user: currentUserName,
      role: activeRole,
      activityType: 'Project Updated',
      description: `Project details updated: ${data.name || 'Information modified'}`
    });
  };

  const deleteProject = (id: number) => {
    if (!canPerform('projects', 'delete')) return;
    const updated = projects.filter(p => p.id !== id);
    setProjects(updated);
    erpStorage.saveProjects(updated);
  };

  const updateProjectProgress = (id: number, percent: number) => {
    if (!canPerform('projects', 'edit')) return;
    const clamped = Math.min(100, Math.max(0, percent));
    const updated = projects.map(p => p.id === id ? { ...p, progressPercent: clamped } : p);
    setProjects(updated);
    erpStorage.saveProjects(updated);
    addProjectActivity({
      projectId: id,
      user: currentUserName,
      role: activeRole,
      activityType: 'Progress Update',
      description: `Physical progress adjusted to ${clamped}%`
    });
  };

  const addBudget = (bData: Omit<ProjectBudget, 'id'>) => {
    if (!canPerform('budgets', 'create') && !canPerform('projects', 'edit')) return;
    const newBudget: ProjectBudget = { ...bData, id: Date.now() };
    const updated = [...projectBudgets, newBudget];
    setProjectBudgets(updated);
    erpStorage.saveProjectBudgets(updated);
    addProjectActivity({
      projectId: bData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'BOQ Change',
      description: `Added BOQ Item "${bData.budgetName}" (${bData.quantity} ${bData.unitOfMeasure} @ ₦${bData.unitCost.toLocaleString()})`
    });
  };

  const updateBudget = (id: number, data: Partial<ProjectBudget>) => {
    if (!canPerform('budgets', 'edit') && !canPerform('projects', 'edit')) return;
    const target = projectBudgets.find(b => b.id === id);
    const updated = projectBudgets.map(b => b.id === id ? { ...b, ...data } : b);
    setProjectBudgets(updated);
    erpStorage.saveProjectBudgets(updated);
    if (target) {
      addProjectActivity({
        projectId: target.projectId,
        user: currentUserName,
        role: activeRole,
        activityType: 'BOQ Change',
        description: `Modified BOQ line: "${data.budgetName || target.budgetName}"`
      });
    }
  };

  const deleteBudget = (id: number) => {
    if (!canPerform('budgets', 'delete') && !canPerform('projects', 'delete')) return;
    const target = projectBudgets.find(b => b.id === id);
    const updated = projectBudgets.filter(b => b.id !== id);
    setProjectBudgets(updated);
    erpStorage.saveProjectBudgets(updated);
    if (target) {
      addProjectActivity({
        projectId: target.projectId,
        user: currentUserName,
        role: activeRole,
        activityType: 'BOQ Change',
        description: `Removed BOQ item: "${target.budgetName}"`
      });
    }
  };

  const addScheduleTask = (sData: Omit<ProjectScheduleTask, 'id'>) => {
    const newTask: ProjectScheduleTask = { ...sData, id: Date.now() };
    const updated = [...projectSchedules, newTask];
    setProjectSchedules(updated);
    erpStorage.saveProjectSchedules(updated);
    addProjectActivity({
      projectId: sData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'Milestone',
      description: `Added schedule task: "${sData.taskName}"`
    });
  };

  const updateScheduleTask = (id: number, progress: number, status: ProjectScheduleTask['status']) => {
    const updated = projectSchedules.map(s => s.id === id ? { ...s, progressPercent: progress, status } : s);
    setProjectSchedules(updated);
    erpStorage.saveProjectSchedules(updated);
  };

  const updateScheduleTaskFull = (id: number, data: Partial<ProjectScheduleTask>) => {
    const target = projectSchedules.find(s => s.id === id);
    const updated = projectSchedules.map(s => s.id === id ? { ...s, ...data } : s);
    setProjectSchedules(updated);
    erpStorage.saveProjectSchedules(updated);
    if (target) {
      addProjectActivity({
        projectId: target.projectId,
        user: currentUserName,
        role: activeRole,
        activityType: 'Milestone',
        description: `Task updated: "${data.taskName || target.taskName}" (${data.progressPercent ?? target.progressPercent}% - ${data.status || target.status})`
      });
    }
  };

  const deleteScheduleTask = (id: number) => {
    const updated = projectSchedules.filter(s => s.id !== id);
    setProjectSchedules(updated);
    erpStorage.saveProjectSchedules(updated);
  };

  const addDelayLog = (dData: Omit<ProjectDelayLog, 'id'>) => {
    const newLog: ProjectDelayLog = { ...dData, id: Date.now() };
    const updated = [newLog, ...delayLogs];
    setDelayLogs(updated);
    erpStorage.saveDelayLogs(updated);
  };

  const addDailyLog = (lData: Omit<ProjectDailyLog, 'id'>) => {
    const newLog: ProjectDailyLog = { ...lData, id: Date.now() };
    const updated = [newLog, ...dailyLogs];
    setDailyLogs(updated);
    erpStorage.saveDailyLogs(updated);
    addProjectActivity({
      projectId: lData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'Daily Log',
      description: `Daily site progress recorded: ${lData.completedWork.slice(0, 90)}...`
    });
  };

  const addSafetyIncident = (sData: Omit<ProjectSafetyIncident, 'id'>) => {
    const newIncident: ProjectSafetyIncident = { ...sData, id: Date.now() };
    const updated = [newIncident, ...safetyIncidents];
    setSafetyIncidents(updated);
    erpStorage.saveSafetyIncidents(updated);
    addProjectActivity({
      projectId: sData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'Safety',
      description: `Safety Incident logged (${sData.severity} Severity): ${sData.description.slice(0, 80)}...`
    });
  };

  const addRFI = (rData: Omit<ProjectRFI, 'id'>) => {
    const emp = employees.find(e => e.name.toLowerCase() === (rData.submittedBy || currentUserName).toLowerCase());
    const senderEmail = rData.fromEmail || emp?.email || `${(rData.submittedBy || currentUserName).toLowerCase().replace(/\s+/g, '.')}@civantaconstruction.ng`;
    const rfiNumber = rData.rfiNumber || `RFI-PRJ${String(rData.projectId).padStart(2, '0')}-${String(rfis.length + 1).padStart(3, '0')}`;
    const newRFI: ProjectRFI = {
      ...rData,
      id: Date.now(),
      rfiNumber,
      fromEmail: senderEmail,
      replies: rData.replies || []
    };
    const updated = [newRFI, ...rfis];
    setRfis(updated);
    erpStorage.saveRFIs(updated);
    addProjectActivity({
      projectId: rData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'RFI',
      description: `RFI Email Sent (${rfiNumber}): "${rData.subject}" → ${rData.assignedTo}`
    });
  };

  const replyToRFI = (id: number, message: string, markResolved = false) => {
    const target = rfis.find(r => r.id === id);
    if (!target || !message.trim()) return;
    const emp = employees.find(e => e.name.toLowerCase() === currentUserName.toLowerCase());
    const senderEmail = emp?.email || `${currentUserName.toLowerCase().replace(/\s+/g, '.')}@civantaconstruction.ng`;
    const now = new Date();
    const sentAt = `${now.toISOString().split('T')[0]} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const newReply: ProjectRFIReply = {
      id: Date.now(),
      fromName: currentUserName,
      fromEmail: senderEmail,
      role: activeRole,
      message: message.trim(),
      sentAt,
      isResolution: markResolved
    };
    const nextStatus: ProjectRFI['status'] = markResolved
      ? 'Resolved'
      : target.status === 'Open'
      ? 'Under Review'
      : target.status;

    const updated = rfis.map(r =>
      r.id === id
        ? {
            ...r,
            status: nextStatus,
            resolution: markResolved ? message.trim() : r.resolution,
            replies: [...(r.replies || []), newReply]
          }
        : r
    );
    setRfis(updated);
    erpStorage.saveRFIs(updated);
    addProjectActivity({
      projectId: target.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'RFI',
      description: `${markResolved ? 'Resolved' : 'Replied to'} RFI "${target.subject}"`
    });
  };

  const resolveRFI = (id: number, resolution: string) => {
    replyToRFI(id, resolution, true);
  };

  const createResourceTransfer = (
    tData: Omit<ResourceTransferRequisition, 'id' | 'transferNo' | 'status' | 'requestedDate' | 'requestedBy' | 'approvalHistory'>
  ): ResourceTransferRequisition => {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const timestamp = `${today} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const transferNo = `TRF-${now.getFullYear()}-${String(resourceTransfers.length + 1).padStart(3, '0')}`;
    const newTransfer: ResourceTransferRequisition = {
      ...tData,
      id: Date.now(),
      transferNo,
      status: 'Pending Approval',
      requestedBy: currentUserName,
      requestedDate: today,
      approvalHistory: [
        {
          id: Date.now(),
          action: 'Created',
          actorName: currentUserName,
          actorRole: activeRole,
          comments: `Transfer requisition raised for ${tData.resourceCategory}: ${tData.resourceName} (${tData.fromProjectName} → ${tData.toProjectName}).`,
          timestamp
        }
      ]
    };
    const updated = [newTransfer, ...resourceTransfers];
    setResourceTransfers(updated);
    erpStorage.saveResourceTransfers(updated);
    addProjectActivity({
      projectId: tData.fromProjectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'Resource Transfer',
      description: `Raised ${tData.resourceCategory} Transfer ${transferNo}: ${tData.resourceName} → ${tData.toProjectName}`
    });
    return newTransfer;
  };

  const updateResourceTransferStatus = (
    id: number,
    status: ResourceTransferRequisition['status'],
    comments?: string
  ) => {
    const target = resourceTransfers.find(t => t.id === id);
    if (!target) return;
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const timestamp = `${today} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const actionLabel: 'Approved' | 'In Transit' | 'Completed' | 'Rejected' =
      status === 'Approved'
        ? 'Approved'
        : status === 'In Transit'
        ? 'In Transit'
        : status === 'Completed'
        ? 'Completed'
        : 'Rejected';

    const updated = resourceTransfers.map(t =>
      t.id === id
        ? {
            ...t,
            status,
            approvedBy: status === 'Approved' ? currentUserName : t.approvedBy,
            approvalDate: status === 'Approved' ? today : t.approvalDate,
            rejectionReason: status === 'Rejected' ? (comments || 'Rejected by reviewer') : t.rejectionReason,
            handoverNotes: status === 'In Transit' || status === 'Completed' ? (comments || t.handoverNotes) : t.handoverNotes,
            approvalHistory: [
              ...(t.approvalHistory || []),
              {
                id: Date.now(),
                action: actionLabel,
                actorName: currentUserName,
                actorRole: activeRole,
                comments: comments || `Status updated to ${status}`,
                timestamp
              }
            ]
          }
        : t
    );
    setResourceTransfers(updated);
    erpStorage.saveResourceTransfers(updated);

    // Side effects on Completed handover
    if (status === 'Completed') {
      if (target.resourceCategory === 'Staff' && target.resourceId) {
        let nextStaff = [...projectStaff];
        if (target.transferType === 'Permanent') {
          nextStaff = nextStaff.map(s =>
            s.projectId === target.fromProjectId && s.employeeId === target.resourceId && s.status === 'Active'
              ? { ...s, status: 'Transferred' as const }
              : s
          );
        }
        if (target.toProjectId) {
          const alreadyOnTarget = nextStaff.some(
            s => s.projectId === target.toProjectId && s.employeeId === target.resourceId && s.status === 'Active'
          );
          if (!alreadyOnTarget) {
            nextStaff.push({
              id: Date.now() + 1,
              projectId: target.toProjectId,
              employeeId: target.resourceId,
              employeeName: target.resourceName,
              role: target.transferType === 'Temporary' ? 'Seconded Site Staff (Temporary)' : 'Transferred Site Personnel',
              assignedDate: today,
              status: 'Active'
            });
          }
        }
        setProjectStaff(nextStaff);
        erpStorage.saveProjectStaff(nextStaff);

        const nextHist: ProjectStaffHistory[] = [
          {
            id: Date.now() + 2,
            projectId: target.fromProjectId,
            employeeId: target.resourceId,
            employeeName: target.resourceName,
            action: 'Reassigned',
            role: `Transferred (${target.transferType}) → ${target.toProjectName}`,
            changedAt: timestamp
          },
          ...projectStaffHistory
        ];
        setProjectStaffHistory(nextHist);
        erpStorage.saveProjectStaffHistory(nextHist);
      } else if (target.resourceCategory === 'Property' && target.resourceId && target.toProjectId) {
        const nextEquip = equipment.map(eq =>
          eq.id === target.resourceId
            ? { ...eq, projectId: target.toProjectId, projectName: target.toProjectName, status: 'in_use' as const }
            : eq
        );
        setEquipment(nextEquip);
        erpStorage.saveEquipment(nextEquip);
      }
    }

    addProjectActivity({
      projectId: target.fromProjectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'Resource Transfer',
      description: `Transfer ${target.transferNo} (${target.resourceName}) marked ${status}`
    });
    if (target.toProjectId && target.toProjectId !== target.fromProjectId && status === 'Completed') {
      addProjectActivity({
        projectId: target.toProjectId,
        user: currentUserName,
        role: activeRole,
        activityType: 'Resource Transfer',
        description: `Received ${target.resourceCategory}: ${target.resourceName} from ${target.fromProjectName} (${target.transferNo})`
      });
    }
  };

  const addChangeOrder = (cData: Omit<ProjectChangeOrder, 'id'>) => {
    const newOrder: ProjectChangeOrder = { ...cData, id: Date.now() };
    const updated = [newOrder, ...changeOrders];
    setChangeOrders(updated);
    erpStorage.saveChangeOrders(updated);
  };

  const addDocument = (dData: Omit<ProjectDocument, 'id'>) => {
    const newDoc: ProjectDocument = { ...dData, companyId: activeCompany.id, id: Date.now() };
    const updated = [newDoc, ...documents];
    setDocuments(updated);
    erpStorage.saveDocuments(updated);
  };

  const updateDocument = (docId: number, data: Partial<ProjectDocument>) => {
    const target = documents.find(d => d.id === docId);
    if (!target || (!isRealSuperAdmin && target.companyId && Number(target.companyId) !== Number(activeCompany.id))) return;
    const updated = documents.map(d => d.id === docId ? { ...d, ...data, companyId: target.companyId ?? activeCompany.id } : d);
    setDocuments(updated);
    erpStorage.saveDocuments(updated);
  };

  const deleteDocument = (docId: number) => {
    const target = documents.find(d => d.id === docId);
    if (!target || (!isRealSuperAdmin && target.companyId && Number(target.companyId) !== Number(activeCompany.id))) return;
    const updated = documents.filter(d => d.id !== docId);
    setDocuments(updated);
    erpStorage.saveDocuments(updated);
  };

  // Project Submodules Handlers
  const addCustomer = (cData: Omit<Customer, 'id'>) => {
    const newCust: Customer = { ...cData, companyId: activeCompany.id, id: Date.now() };
    const updated = [...customers, newCust];
    setCustomers(updated);
    erpStorage.saveCustomers(updated);
  };

  const addLabourBudget = (lData: Omit<ProjectLabourBudget, 'id'>) => {
    const newLabour: ProjectLabourBudget = { ...lData, id: Date.now(), createdAt: new Date().toISOString().split('T')[0] };
    const updated = [...labourBudgets, newLabour];
    setLabourBudgets(updated);
    erpStorage.saveProjectLabourBudgets(updated);
    addProjectActivity({
      projectId: lData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'BOQ Change',
      description: `Added Labour Budget: "${lData.taskName}" (${lData.quantity} units @ ₦${lData.unitRate})`
    });
  };

  const updateLabourBudget = (id: number, data: Partial<ProjectLabourBudget>) => {
    const updated = labourBudgets.map(l => l.id === id ? { ...l, ...data, totalCost: (data.quantity ?? l.quantity) * (data.unitRate ?? l.unitRate) } : l);
    setLabourBudgets(updated);
    erpStorage.saveProjectLabourBudgets(updated);
  };

  const deleteLabourBudget = (id: number) => {
    const updated = labourBudgets.filter(l => l.id !== id);
    setLabourBudgets(updated);
    erpStorage.saveProjectLabourBudgets(updated);
  };

  const addMaterialBudget = (mData: Omit<ProjectMaterialBudget, 'id'>) => {
    const newMat: ProjectMaterialBudget = { ...mData, id: Date.now(), createdAt: new Date().toISOString().split('T')[0] };
    const updated = [...materialBudgets, newMat];
    setMaterialBudgets(updated);
    erpStorage.saveProjectMaterialBudgets(updated);
    addProjectActivity({
      projectId: mData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'BOQ Change',
      description: `Added Material Budget: "${mData.materialName}" (${mData.quantity} ${mData.unit} @ ₦${mData.unitCost})`
    });
  };

  const updateMaterialBudget = (id: number, data: Partial<ProjectMaterialBudget>) => {
    const updated = materialBudgets.map(m => m.id === id ? { ...m, ...data, totalCost: (data.quantity ?? m.quantity) * (data.unitCost ?? m.unitCost) } : m);
    setMaterialBudgets(updated);
    erpStorage.saveProjectMaterialBudgets(updated);
  };

  const deleteMaterialBudget = (id: number) => {
    const updated = materialBudgets.filter(m => m.id !== id);
    setMaterialBudgets(updated);
    erpStorage.saveProjectMaterialBudgets(updated);
  };

  const addMilestone = (mData: Omit<ProjectMilestone, 'id'>) => {
    const newM: ProjectMilestone = { ...mData, id: Date.now(), createdAt: new Date().toISOString().split('T')[0] };
    const updated = [...milestones, newM];
    setMilestones(updated);
    erpStorage.saveProjectMilestones(updated);
    addProjectActivity({
      projectId: mData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'Milestone',
      description: `Project milestone defined: "${mData.name}" (Due: ${mData.dueDate})`
    });
  };

  const updateMilestone = (id: number, data: Partial<ProjectMilestone>) => {
    const updated = milestones.map(m => m.id === id ? { ...m, ...data } : m);
    setMilestones(updated);
    erpStorage.saveProjectMilestones(updated);
  };

  const deleteMilestone = (id: number) => {
    const updated = milestones.filter(m => m.id !== id);
    setMilestones(updated);
    erpStorage.saveProjectMilestones(updated);
  };

  const addProjectTask = (tData: Omit<ProjectTask, 'id'>) => {
    const newT: ProjectTask = { ...tData, id: Date.now(), createdAt: new Date().toISOString().split('T')[0] };
    const updated = [...projectTasks, newT];
    setProjectTasks(updated);
    erpStorage.saveProjectTasks(updated);
    addProjectActivity({
      projectId: tData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'Milestone',
      description: `Task created: "${tData.title}" (Assigned: ${tData.assignedTo})`
    });
  };

  const updateProjectTask = (id: number, data: Partial<ProjectTask>) => {
    const updated = projectTasks.map(t => t.id === id ? { ...t, ...data } : t);
    setProjectTasks(updated);
    erpStorage.saveProjectTasks(updated);
  };

  const deleteProjectTask = (id: number) => {
    const updated = projectTasks.filter(t => t.id !== id);
    setProjectTasks(updated);
    erpStorage.saveProjectTasks(updated);
  };

  const assignProjectStaff = (sData: Omit<ProjectStaffAssignment, 'id'>) => {
    const newStaff: ProjectStaffAssignment = { ...sData, id: Date.now() };
    const updated = [...projectStaff, newStaff];
    setProjectStaff(updated);
    erpStorage.saveProjectStaff(updated);

    const now = new Date();
    const historyEntry: ProjectStaffHistory = {
      id: Date.now(),
      projectId: sData.projectId,
      employeeId: sData.employeeId,
      employeeName: sData.employeeName,
      action: 'Assigned',
      role: sData.role,
      changedAt: `${now.toISOString().split('T')[0]} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    };
    const updatedHistory = [historyEntry, ...projectStaffHistory];
    setProjectStaffHistory(updatedHistory);
    erpStorage.saveProjectStaffHistory(updatedHistory);

    addProjectActivity({
      projectId: sData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'Project Updated',
      description: `Assigned staff: ${sData.employeeName} as ${sData.role}`
    });
  };

  const removeProjectStaff = (id: number) => {
    const target = projectStaff.find(s => s.id === id);
    const updated = projectStaff.filter(s => s.id !== id);
    setProjectStaff(updated);
    erpStorage.saveProjectStaff(updated);

    if (target) {
      const now = new Date();
      const historyEntry: ProjectStaffHistory = {
        id: Date.now(),
        projectId: target.projectId,
        employeeId: target.employeeId,
        employeeName: target.employeeName,
        action: 'Removed',
        role: target.role,
        changedAt: `${now.toISOString().split('T')[0]} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      };
      const updatedHistory = [historyEntry, ...projectStaffHistory];
      setProjectStaffHistory(updatedHistory);
      erpStorage.saveProjectStaffHistory(updatedHistory);

      addProjectActivity({
        projectId: target.projectId,
        user: currentUserName,
        role: activeRole,
        activityType: 'Project Updated',
        description: `Relieved staff member: ${target.employeeName}`
      });
    }
  };

  const addDelayNote = (nData: Omit<ProjectDelayNote, 'id'>) => {
    const newNote: ProjectDelayNote = { ...nData, id: Date.now(), createdAt: new Date().toISOString().split('T')[0] };
    const updated = [newNote, ...delayNotes];
    setDelayNotes(updated);
    erpStorage.saveProjectDelayNotes(updated);
    addProjectActivity({
      projectId: nData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'Daily Log',
      description: `Site delay note documented: "${nData.issueSummary}"`
    });
  };

  const updateDelayNote = (id: number, data: Partial<ProjectDelayNote>) => {
    const updated = delayNotes.map(n => n.id === id ? { ...n, ...data } : n);
    setDelayNotes(updated);
    erpStorage.saveProjectDelayNotes(updated);
  };

  const deleteDelayNote = (id: number) => {
    const updated = delayNotes.filter(n => n.id !== id);
    setDelayNotes(updated);
    erpStorage.saveProjectDelayNotes(updated);
  };

  const addQualityAssurance = (qData: Omit<ProjectQualityAssurance, 'id'>) => {
    const newQA: ProjectQualityAssurance = { ...qData, id: Date.now(), createdAt: new Date().toISOString().split('T')[0] };
    const updated = [newQA, ...qualityAssurance];
    setQualityAssurance(updated);
    erpStorage.saveQualityAssurance(updated);
    addProjectActivity({
      projectId: qData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'Safety',
      description: `QA Inspection: "${qData.inspectionScope}" — Result: ${qData.result}`
    });
  };

  const updateQualityAssurance = (id: number, data: Partial<ProjectQualityAssurance>) => {
    const updated = qualityAssurance.map(q => q.id === id ? { ...q, ...data } : q);
    setQualityAssurance(updated);
    erpStorage.saveQualityAssurance(updated);
  };

  const deleteQualityAssurance = (id: number) => {
    const updated = qualityAssurance.filter(q => q.id !== id);
    setQualityAssurance(updated);
    erpStorage.saveQualityAssurance(updated);
  };

  const addProjectInvoice = (iData: Omit<ProjectInvoice, 'id'>) => {
    const newInv: ProjectInvoice = { ...iData, id: Date.now() };
    const updated = [newInv, ...projectInvoices];
    setProjectInvoices(updated);
    erpStorage.saveProjectInvoices(updated);
    addProjectActivity({
      projectId: iData.projectId,
      user: currentUserName,
      role: activeRole,
      activityType: 'BOQ Change',
      description: `Generated Invoice: ${iData.invoiceNumber} (₦${iData.totalAmount.toLocaleString()})`
    });
  };

  const updateProjectInvoice = (id: number, data: Partial<ProjectInvoice>) => {
    const updated = projectInvoices.map(i => i.id === id ? { ...i, ...data } : i);
    setProjectInvoices(updated);
    erpStorage.saveProjectInvoices(updated);
  };

  const addDailySiteReport = (rData: Omit<DailySiteReport, 'id'>) => {
    const newRep: DailySiteReport = { ...rData, id: Date.now(), createdAt: new Date().toISOString().split('T')[0] };
    const updated = [newRep, ...dailySiteReports];
    setDailySiteReports(updated);
    erpStorage.saveDailySiteReports(updated);
  };

  // Inventory
  const addInventoryItem = (itemData: Omit<InventoryItem, 'id'>) => {
    if (!canPerform('inventory', 'create')) return;
    inventoryService.addItem({ ...itemData, companyId: (itemData as any).companyId || activeCompany.id } as any, currentUserName);
    setInventory(erpStorage.getInventory());
    setInventoryItemChanges(erpStorage.getInventoryItemChanges());
    setWarehouses(warehouseService.getWarehouses());
  };

  const updateInventoryItem = (id: number, data: Partial<InventoryItem>) => {
    if (!canPerform('inventory', 'edit')) return;
    inventoryService.updateItem(id, data, currentUserName);
    setInventory(erpStorage.getInventory());
    setInventoryItemChanges(erpStorage.getInventoryItemChanges());
    setWarehouses(warehouseService.getWarehouses());
  };

  const deleteInventoryItem = (id: number) => {
    if (!canPerform('inventory', 'delete')) return;
    inventoryService.deleteItem(id, currentUserName);
    setInventory(erpStorage.getInventory());
    setInventoryItemChanges(erpStorage.getInventoryItemChanges());
    setWarehouses(warehouseService.getWarehouses());
  };

  const adjustStock = (id: number, delta: number, reason?: string, warehouseName?: string) => {
    if (!canPerform('inventory', 'edit')) return;
    inventoryService.adjustStock(id, delta, reason || 'Manual stock level adjustment', currentUserName, warehouseName);
    setInventory(erpStorage.getInventory());
    setStockMovements(erpStorage.getStockMovements());
    setInventoryItemChanges(erpStorage.getInventoryItemChanges());
    setWarehouses(warehouseService.getWarehouses());
  };

  // Inventory Categories
  const addInventoryCategory = (cat: Omit<InventoryCategory, 'id'>) => {
    if (!canPerform('inventory', 'create')) return;
    inventoryService.addCategory(cat);
    setInventoryCategories(erpStorage.getInventoryCategories());
  };

  const updateInventoryCategory = (id: number, data: Partial<InventoryCategory>) => {
    if (!canPerform('inventory', 'edit')) return;
    inventoryService.updateCategory(id, data);
    setInventoryCategories(erpStorage.getInventoryCategories());
  };

  const deleteInventoryCategory = (id: number) => {
    if (!canPerform('inventory', 'delete')) return;
    inventoryService.deleteCategory(id);
    setInventoryCategories(erpStorage.getInventoryCategories());
  };

  // Warehouses
  const addWarehouse = (wh: Omit<Warehouse, 'id'>) => {
    if (!canPerform('inventory', 'create')) return;
    warehouseService.addWarehouse({ ...wh, companyId: wh.companyId || activeCompany.id });
    setWarehouses(warehouseService.getWarehouses());
  };

  const updateWarehouse = (id: number, data: Partial<Warehouse>) => {
    if (!canPerform('inventory', 'edit')) return;
    warehouseService.updateWarehouse(id, data);
    setWarehouses(warehouseService.getWarehouses());
  };

  const deleteWarehouse = (id: number) => {
    if (!canPerform('inventory', 'delete')) return;
    warehouseService.deleteWarehouse(id);
    setWarehouses(warehouseService.getWarehouses());
  };

  // Stock Movements & Transfers
  const recordStockMovement = (data: Omit<StockMovement, 'id' | 'createdAt'>) => {
    if (!canPerform('inventory', 'create')) return;
    stockMovementService.recordMovement(data);
    setStockMovements(erpStorage.getStockMovements());
  };

  const transferStock = (params: {
    itemId: number;
    quantity: number;
    sourceWarehouseId: number;
    sourceWarehouseName: string;
    targetWarehouseId: number;
    targetWarehouseName: string;
    reason: string;
    projectId?: number;
    projectName?: string;
  }) => {
    if (!canPerform('inventory', 'edit')) {
      return { success: false, error: 'Permission Denied: You do not have permission to transfer warehouse stock.' };
    }
    const res = warehouseService.transferStock({ ...params, actor: currentUserName });
    if (res.success) {
      setInventory(erpStorage.getInventory());
      setStockMovements(erpStorage.getStockMovements());
      setWarehouses(warehouseService.getWarehouses());
    }
    return res;
  };

  const receiveStock = (params: {
    itemId: number;
    quantity: number;
    date?: string;
    supplierMode?: 'existing' | 'new' | 'none';
    supplierId?: number;
    supplierName?: string;
    newSupplier?: {
      companyName: string;
      contactPerson?: string;
      phone?: string;
      email?: string;
      address?: string;
      category?: string;
    };
    warehouseId?: number;
    warehouseName: string;
    referenceNumber?: string;
    notes?: string;
  }) => {
    if (!canPerform('inventory', 'create') && !canPerform('inventory', 'edit')) {
      return { success: false, error: 'Permission Denied: You do not have permission to receive stock.' };
    }
    const res = inventoryService.receiveStock({ ...params, actor: currentUserName });
    if (res.success) {
      setInventory(erpStorage.getInventory());
      setStockMovements(erpStorage.getStockMovements());
      setSuppliers(erpStorage.getSuppliers());
      setWarehouses(warehouseService.getWarehouses());
    }
    return res;
  };

  const issueStock = (params: {
    itemId: number;
    quantity: number;
    destinationType: 'project' | 'site' | 'warehouse' | 'department' | 'employee';
    projectId?: number;
    projectName?: string;
    targetWarehouseId?: number;
    targetWarehouseName?: string;
    department?: string;
    employeeId?: number;
    employeeName?: string;
    destinationDetails?: string;
    recipientName: string;
    date?: string;
    purpose: string;
    referenceNumber?: string;
    notes?: string;
    requisitionId?: number;
    requisitionNo?: string;
  }) => {
    if (!canPerform('inventory', 'edit')) {
      return { success: false, error: 'Permission Denied: You do not have permission to issue stock.' };
    }
    const res = inventoryService.issueStock({ ...params, actor: currentUserName });
    if (res.success) {
      setInventory(erpStorage.getInventory());
      setStockMovements(erpStorage.getStockMovements());
      setRequisitions(erpStorage.getRequisitions());
      setWarehouses(warehouseService.getWarehouses());
    }
    return res;
  };

  const allocateStock = (itemId: number, quantity: number, notes?: string): { success: boolean; error?: string } => {
    const list = erpStorage.getInventory();
    const item = list.find(i => i.id === itemId);
    if (!item) return { success: false, error: 'Material SKU not found in inventory catalogue.' };

    const current = Number(item.currentStock) || 0;
    const allocated = Number(item.allocatedStock) || 0;
    const free = Math.max(0, current - allocated);

    if (quantity <= 0) return { success: false, error: 'Allocation quantity must be greater than zero.' };
    if (quantity > free) return { success: false, error: `Insufficient free stock. Only ${free} ${item.unit} available for allocation.` };

    item.allocatedStock = allocated + quantity;
    item.freeStock = Math.max(0, current - item.allocatedStock);
    erpStorage.saveInventory(list);
    setInventory(erpStorage.getInventory());

    const changes = erpStorage.getInventoryItemChanges();
    changes.unshift({
      id: Date.now(),
      itemId: item.id,
      itemCode: item.itemCode,
      itemName: item.name,
      changeReason: notes || `Stock allocation of ${quantity} ${item.unit} reserved for dispatch`,
      beforeData: JSON.stringify({ allocatedStock: allocated, freeStock: free }),
      afterData: JSON.stringify({ allocatedStock: item.allocatedStock, freeStock: item.freeStock }),
      changedBy: currentUserName,
      changedAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
    });
    erpStorage.saveInventoryItemChanges(changes);
    setInventoryItemChanges(changes);

    return { success: true };
  };

  const deallocateStock = (itemId: number, quantity: number): { success: boolean; error?: string } => {
    const list = erpStorage.getInventory();
    const item = list.find(i => i.id === itemId);
    if (!item) return { success: false, error: 'Material SKU not found in inventory catalogue.' };

    const current = Number(item.currentStock) || 0;
    const allocated = Number(item.allocatedStock) || 0;
    const toRemove = Math.min(allocated, Math.max(1, quantity));

    item.allocatedStock = Math.max(0, allocated - toRemove);
    item.freeStock = Math.max(0, current - item.allocatedStock);
    erpStorage.saveInventory(list);
    setInventory(erpStorage.getInventory());

    return { success: true };
  };

  const dispatchAllocatedStock = (params: {
    itemId: number;
    quantity: number;
    projectId: number;
    projectName?: string;
    carrierName: string;
    vehicleNumber: string;
    driverPhone?: string;
    recipientName?: string;
    requisitionNo?: string;
    notes?: string;
    gatePassNo?: string;
  }): { success: boolean; waybill?: Waybill; error?: string } => {
    const list = erpStorage.getInventory();
    const item = list.find(i => i.id === params.itemId);
    if (!item) return { success: false, error: 'Material SKU not found in inventory catalogue.' };

    const allocated = Number(item.allocatedStock) || 0;
    if (params.quantity <= 0) return { success: false, error: 'Dispatch quantity must be greater than zero.' };
    if (params.quantity > allocated) {
      return {
        success: false,
        error: `Cannot dispatch ${params.quantity} ${item.unit}. Only ${allocated} ${item.unit} is currently allocated.`
      };
    }

    // 1. Deduct from allocated stock and physical on-hand stock
    item.allocatedStock = Math.max(0, allocated - params.quantity);
    item.currentStock = Math.max(0, (Number(item.currentStock) || 0) - params.quantity);
    item.freeStock = Math.max(0, item.currentStock - item.allocatedStock);
    if (item.currentStock <= 0) {
      item.status = 'out_of_stock';
    } else if (item.currentStock <= item.minLevel) {
      item.status = 'low_stock';
    }
    erpStorage.saveInventory(list);
    setInventory(erpStorage.getInventory());

    // 2. Record Stock Movement
    const movements = erpStorage.getStockMovements();
    const movRef = params.gatePassNo || `SM-DISP-${Date.now().toString().slice(-6)}`;
    const targetPrj = projects.find(p => p.id === params.projectId);
    const prjName = params.projectName || targetPrj?.name || 'Project Site';

    const movement: StockMovement = {
      id: movements.length > 0 ? Math.max(...movements.map(m => m.id)) + 1 : 1,
      referenceNumber: movRef,
      movementType: 'issue',
      itemId: item.id,
      itemCode: item.itemCode,
      itemName: item.name,
      quantity: params.quantity,
      unit: item.unit,
      source: item.warehouseLocation || 'Central Warehouse Yard',
      destination: prjName,
      warehouseId: 1,
      warehouseName: item.warehouseLocation || 'Central Warehouse Yard',
      projectId: params.projectId,
      projectName: prjName,
      performedBy: currentUserName,
      movementDate: new Date().toISOString().replace('T', ' ').slice(0, 16),
      reason: `Site dispatch of allocated stock to ${prjName} via ${params.carrierName} (${params.vehicleNumber})`,
      relatedDocumentType: 'Waybill',
      status: 'completed',
      createdAt: new Date().toISOString()
    };
    movements.unshift(movement);
    erpStorage.saveStockMovements(movements);
    setStockMovements(movements);

    // 3. Create Waybill
    const waybills = erpStorage.getWaybills();
    const wbNumber = params.gatePassNo || `WB-2026-${String(waybills.length + 30).padStart(3, '0')}`;
    const newWaybill: Waybill = {
      id: waybills.length > 0 ? Math.max(...waybills.map(w => w.id)) + 1 : 1,
      waybillNumber: wbNumber,
      waybillNo: wbNumber,
      gatePassNo: params.gatePassNo,
      itemName: item.name,
      itemCode: item.itemCode,
      quantity: params.quantity,
      unit: item.unit,
      destinationProject: prjName,
      sourceWarehouse: item.warehouseLocation || 'Central Stores Yard',
      recipientName: params.recipientName,
      projectId: params.projectId,
      projectName: prjName,
      sourceWarehouseId: 1,
      sourceWarehouseName: item.warehouseLocation || 'Central Stores Yard',
      destinationSite: `${prjName} Site Receiving Yard`,
      carrierName: params.carrierName,
      vehicleNumber: params.vehicleNumber,
      driverPhone: params.driverPhone,
      dispatchedBy: currentUserName,
      dispatchDate: new Date().toISOString().split('T')[0],
      status: 'In Transit',
      items: [
        {
          itemId: item.id,
          itemCode: item.itemCode,
          itemName: item.name,
          unit: item.unit,
          quantityDispatched: params.quantity,
          condition: 'Good',
          notes: params.notes || 'Allocated stock inspected and dispatched.'
        }
      ],
      notes: params.notes,
      createdAt: new Date().toISOString()
    };
    waybills.unshift(newWaybill);
    erpStorage.saveWaybills(waybills);
    setWaybills(waybills);

    // 4. Update Requisition if linked
    if (params.requisitionNo) {
      const allReqs = erpStorage.getRequisitions();
      const match = allReqs.find(r => r.requisitionNo === params.requisitionNo);
      if (match) {
        match.status = 'Dispatched';
        match.dispatchNote = `Dispatched ${params.quantity} ${item.unit} via ${params.carrierName} (${params.vehicleNumber})`;
        erpStorage.saveRequisitions(allReqs);
        setRequisitions(allReqs);
      }
    }

    return { success: true, waybill: newWaybill };
  };

  // Requisitions
  const createRequisition = (rData: Omit<Requisition, 'id' | 'requisitionNo' | 'status' | 'requisitionDate'>) => {
    if (!canPerform('requisitions', 'create')) return;
    const proj = projects.find(p => p.id === rData.projectId);
    requisitionService.createRequisition({
      ...rData,
      companyId: rData.companyId || activeCompany.id,
      projectName: proj?.name || rData.projectName,
      actorRole: activeRole
    } as any);
    setRequisitions(erpStorage.getRequisitions());
    setChatMessages(erpStorage.getChatMessages());
  };

  const updateRequisitionStatus = (id: number, status: Requisition['status'], comments?: string) => {
    const needsApprove = status === 'Ready for Dispatch' || status === 'Partially Approved' || status === 'Cancelled';
    if (needsApprove ? (!canPerform('requisitions', 'approve') && !canPerform('requisitions', 'edit')) : !canPerform('requisitions', 'edit')) {
      addSystemLog({ module: 'Requisitions', action: 'Blocked Requisition Status Update', description: `Role ${activeRole} lacks permission for requisition action ${status}.`, severity: 'security', user: currentUserName });
      return;
    }
    requisitionService.updateStatus(id, status, currentUserName, activeRole, comments);
    setRequisitions(erpStorage.getRequisitions());
    setChatMessages(erpStorage.getChatMessages());
  };

  const flagRequisitionForClarification = (id: number, reason: string) => {
    if (!canPerform('requisitions', 'edit') && !canPerform('requisitions', 'approve')) return;
    requisitionService.flagForClarification(id, currentUserName, activeRole, reason);
    setRequisitions(erpStorage.getRequisitions());
    setChatMessages(erpStorage.getChatMessages());
  };

  const provideRequisitionClarification = (id: number, response: string) => {
    if (!canPerform('requisitions', 'create') && !canPerform('requisitions', 'edit')) return;
    requisitionService.provideClarification(id, currentUserName, activeRole, response);
    setRequisitions(erpStorage.getRequisitions());
    setChatMessages(erpStorage.getChatMessages());
  };

  const addRequisitionMessage = (requisitionId: number, msgText: string) => {
    if (!canPerform('requisitions', 'view')) return;
    requisitionService.addMessage(requisitionId, currentUserName, activeRole, msgText);
    setRequisitions(erpStorage.getRequisitions());
    setChatMessages(erpStorage.getChatMessages());
  };

  // Dispatch Requests
  const createDispatchRequest = (data: Omit<RequisitionDispatchRequest, 'id' | 'requestedAt' | 'status'>) => {
    if (!canPerform('requisitions', 'create') && !canPerform('inventory', 'create')) return;
    dispatchService.createRequest(data);
    setDispatchRequests(erpStorage.getDispatchRequests());
  };

  const executeDispatch = (params: {
    dispatchRequestId?: number;
    requisitionId: number;
    requisitionNo: string;
    inventoryItemId: number;
    quantity: number;
    sourceWarehouseId: number;
    sourceWarehouseName: string;
    destinationProjectId: number;
    destinationProjectName: string;
    carrierName: string;
    vehicleNumber: string;
    driverPhone?: string;
    notes?: string;
  }) => {
    if (!canPerform('inventory', 'edit') && !canPerform('requisitions', 'edit')) {
      return { success: false, error: 'Permission Denied: You do not have permission to execute stock dispatch.' };
    }
    const res = dispatchService.executeDispatch({
      ...params,
      dispatchedBy: currentUserName
    });
    if (res.success) {
      setInventory(erpStorage.getInventory());
      setStockMovements(erpStorage.getStockMovements());
      setRequisitions(erpStorage.getRequisitions());
      setDispatchRequests(erpStorage.getDispatchRequests());
      setWaybills(erpStorage.getWaybills());
      setWarehouses(warehouseService.getWarehouses());
    }
    return res;
  };

  // Waybills
  const createWaybill = (data: Omit<Waybill, 'id' | 'createdAt' | 'status'>) => {
    if (!canPerform('inventory', 'create') && !canPerform('requisitions', 'create')) return;
    waybillService.createWaybill(data);
    setWaybills(erpStorage.getWaybills());
  };

  const markWaybillDelivered = (id: number, receivedBy: string, notes?: string) => {
    if (!canPerform('inventory', 'edit') && !canPerform('projects', 'edit') && !canPerform('requisitions', 'edit')) return;
    waybillService.markDelivered(id, receivedBy, notes);
    setWaybills(erpStorage.getWaybills());
    setRequisitions(erpStorage.getRequisitions());
  };

  // Suppliers
  const addSupplier = (data: Omit<Supplier, 'id' | 'createdAt'>): Supplier => {
    const created = supplierService.addSupplier({ ...data, companyId: activeCompany.id });
    setSuppliers(erpStorage.getSuppliers());
    return created;
  };

  const updateSupplier = (id: number, data: Partial<Supplier>) => {
    if (!canPerform('procurement', 'edit')) return;
    supplierService.updateSupplier(id, data);
    setSuppliers(erpStorage.getSuppliers());
  };

  const deleteSupplier = (id: number) => {
    if (!canPerform('procurement', 'delete')) return;
    supplierService.deleteSupplier(id);
    setSuppliers(erpStorage.getSuppliers());
  };

  // Procurement (Purchase Orders & GRNs)
  const createPurchaseOrder = (pData: any) => {
    if (!canPerform('procurement', 'create')) return;
    const newPO = purchaseOrderService.createPurchaseOrder({
      ...pData,
      companyId: pData.companyId || activeCompany.id,
      actorName: currentUserName,
      actorRole: activeRole
    });
    setPurchaseOrders(erpStorage.getPurchaseOrders());
    setRequisitions(erpStorage.getRequisitions());

    if (newPO.projectId) {
      addProjectActivity({
        projectId: newPO.projectId,
        user: currentUserName,
        role: activeRole,
        activityType: 'Procurement',
        description: `Raised Purchase Order ${newPO.poNumber} for vendor ${newPO.supplierName} (${activeCompany.currency} ${newPO.totalAmount.toLocaleString()})`
      });
    }

    addSystemLog({
      module: 'Procurement',
      action: 'Create Purchase Order',
      description: `Purchase order ${newPO.poNumber} issued to ${newPO.supplierName}.`
    });
  };

  const updatePOStatus = (id: number, status: PurchaseOrder['status'], rejectionReason?: string) => {
    const isApproval = status === 'approved' || status === 'rejected';
    if (isApproval ? (!canPerform('procurement', 'approve') && !canPerform('procurement', 'edit')) : !canPerform('procurement', 'edit')) {
      return;
    }
    const po = purchaseOrderService.updatePOStatus(id, status, currentUserName, activeRole, rejectionReason);
    setPurchaseOrders(erpStorage.getPurchaseOrders());

    if (po && po.projectId) {
      addProjectActivity({
        projectId: po.projectId,
        user: currentUserName,
        role: activeRole,
        activityType: 'Procurement',
        description: `Purchase Order ${po.poNumber} status updated to: ${status.replace('_', ' ').toUpperCase()}`
      });
    }
  };

  const addPOMessage = (id: number, message: string) => {
    if (!canPerform('procurement', 'view') && !canPerform('accounting', 'view')) return;
    purchaseOrderService.addPOMessage(id, currentUserName, activeRole, message);
    setPurchaseOrders(erpStorage.getPurchaseOrders());
  };

  const submitPOToAccounts = (id: number, notes?: string) => {
    if (!canPerform('procurement', 'edit') && !canPerform('procurement', 'create') && !canPerform('accounting', 'edit')) {
      return { success: false, error: 'Permission Denied: You do not have permission to submit Purchase Orders to Accounts.' };
    }
    const res = purchaseOrderService.submitPOToAccounts(id, currentUserName, activeRole, notes);
    if (res.success && res.po) {
      setPurchaseOrders(erpStorage.getPurchaseOrders());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Procurement & Accounts',
        action: 'PO Submitted to Accounts',
        details: `Submitted ${res.po.poNumber} (${res.po.supplierName} — ${activeCompany.currency}${res.po.totalAmount.toLocaleString()}) to Accounts for review and authorization.`
      });
    }
    return res;
  };

  const reviewPOByAccounts = (
    id: number,
    decision: 'verify' | 'authorize' | 'info_requested' | 'reject',
    notes?: string
  ) => {
    const needsApprovalRight = decision === 'authorize';
    const allowed = needsApprovalRight
      ? (canPerform('accounting', 'approve') || activeRole === 'Finance Manager' || activeRole === 'Managing Director' || activeRole === 'Super Admin')
      : (canPerform('accounting', 'edit') || canPerform('accounting', 'approve') || activeRole === 'Accountant' || activeRole === 'Finance Manager' || activeRole === 'Managing Director' || activeRole === 'Super Admin');

    if (!allowed) {
      return {
        success: false,
        error: needsApprovalRight
          ? 'Permission Denied: Only Finance Manager, Managing Director, or authorized Accounts approvers can authorize Purchase Orders for payment.'
          : 'Permission Denied: Only Accounts/Finance personnel can verify or query Purchase Orders.'
      };
    }

    const res = purchaseOrderService.reviewPOByAccounts(id, decision, currentUserName, activeRole, notes);
    if (res.success && res.po) {
      setPurchaseOrders(erpStorage.getPurchaseOrders());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Accounting',
        action: `PO Accounts ${decision === 'authorize' ? 'Authorized' : decision === 'verify' ? 'Verified' : decision === 'reject' ? 'Rejected' : 'Info Requested'}`,
        details: `${res.po.poNumber} (${res.po.supplierName}) marked ${res.po.accountsStatus} by ${currentUserName}.${notes ? ` Notes: ${notes}` : ''}`
      });
    }
    return res;
  };

  const createGRN = (data: Parameters<typeof grnService.createGRN>[0]) => {
    if (!canPerform('procurement', 'create') && !canPerform('inventory', 'create')) {
      return { success: false, error: 'Permission Denied: You do not have permission to record Goods Received Notes.' };
    }
    const res = grnService.createGRN(data);
    if (res.success) {
      setGoodsReceivedNotes(erpStorage.getGoodsReceivedNotes());
      setInventory(erpStorage.getInventory());
      setStockMovements(erpStorage.getStockMovements());
      setPurchaseOrders(erpStorage.getPurchaseOrders());
      setWarehouses(warehouseService.getWarehouses());

      const targetPO = purchaseOrderService.getPOById(data.purchaseOrderId);
      if (targetPO) {
        if (targetPO.projectId) {
          addProjectActivity({
            projectId: targetPO.projectId,
            user: currentUserName,
            role: activeRole,
            activityType: 'Procurement',
            description: `Received goods on site/yard against ${data.poNumber}: ${res.grn?.grnNumber || 'GRN logged'}`
          });
        }

        if (targetPO.requisitionId || targetPO.requisitionNo) {
          const allReqs = erpStorage.getRequisitions();
          const targetReq = allReqs.find(r => r.id === targetPO.requisitionId || r.requisitionNo === targetPO.requisitionNo);
          if (targetReq) {
            if (targetPO.status === 'received') {
              targetReq.status = 'Ready for Dispatch';
            }
            if (!targetReq.messages) targetReq.messages = [];
            targetReq.messages.push({
              id: Date.now(),
              requisitionId: targetReq.id,
              userName: 'Warehouse Logistics',
              role: 'Store Officer',
              message: `Goods received against ${data.poNumber} (${res.grn?.grnNumber}). Stock is now verified and available in warehouse for dispatch.`,
              createdAt: `${new Date().toISOString().split('T')[0]} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
              isSystemEvent: true
            });
            erpStorage.saveRequisitions(allReqs);
            setRequisitions(erpStorage.getRequisitions());
          }
        }
      }
    }
    return res;
  };

  // HR & Employees
  const addEmployee = (eData: Omit<Employee, 'id' | 'code'> & { code?: string }): Employee => {
    const newEmp = employeeService.createEmployee({
      ...eData,
      companyId: eData.companyId || activeCompany.id
    });
    setEmployees(erpStorage.getEmployees());
    return newEmp;
  };

  const updateEmployee = (id: number, data: Partial<Employee>) => {
    if (!canPerform('employees', 'edit')) return;
    employeeService.updateEmployee(id, data);
    setEmployees(erpStorage.getEmployees());
  };

  const archiveEmployee = (id: number, reason: string): boolean => {
    if (!canPerform('employees', 'delete') && !canPerform('employees', 'edit')) return false;
    const success = employeeService.archiveEmployee(id, reason, currentUserName);
    if (success) {
      setEmployees(erpStorage.getEmployees());
      setEmployeeArchives(erpStorage.getEmployeeArchives());
    }
    return success;
  };

  const restoreEmployee = (id: number): boolean => {
    if (!canPerform('employees', 'edit')) return false;
    const success = employeeService.restoreEmployee(id);
    if (success) {
      setEmployees(erpStorage.getEmployees());
    }
    return success;
  };

  const deleteEmployeePermanently = (id: number): boolean => {
    if (!canPerform('employees', 'delete')) return false;
    const success = employeeService.deleteEmployeePermanently(id);
    if (success) {
      setEmployees(erpStorage.getEmployees());
    }
    return success;
  };

  const toggleDisabledColumn = (columnKey: string) => {
    const current = erpStorage.getEmployeeDisabledColumns();
    const updated = current.includes(columnKey)
      ? current.filter(c => c !== columnKey)
      : [...current, columnKey];
    employeeService.saveDisabledColumns(updated);
    setDisabledColumns(updated);
  };

  const addCustomField = (field: Omit<EmployeeCustomField, 'id'>) => {
    employeeService.addCustomField(field);
    setEmployeeCustomFields(erpStorage.getEmployeeCustomFields());
  };

  // Departments
  const addDepartment = (dData: Omit<Department, 'id'>): Department => {
    const newDept = departmentService.createDepartment(dData);
    setDepartments(erpStorage.getDepartments());
    return newDept;
  };

  const updateDepartment = (id: number, data: Partial<Department>) => {
    departmentService.updateDepartment(id, data);
    setDepartments(erpStorage.getDepartments());
  };

  const deleteDepartment = (id: number) => {
    departmentService.deleteDepartment(id);
    setDepartments(erpStorage.getDepartments());
  };

  const assignDepartmentHead = (deptId: number, empId: number, headName: string, title?: string) => {
    departmentService.assignDepartmentHead(deptId, empId, headName, title);
    setDepartments(erpStorage.getDepartments());
  };

  // Attendance
  const clockIn = (employeeId?: number) => {
    const targetId = employeeId || (employees.find(e => e.name === currentUserName)?.id || 1);
    const res = attendanceService.clockIn(targetId);
    if (res.success) {
      setAttendance(erpStorage.getAttendance());
    }
    return res;
  };

  const clockOut = (employeeId?: number) => {
    const targetId = employeeId || (employees.find(e => e.name === currentUserName)?.id || 1);
    const res = attendanceService.clockOut(targetId);
    if (res.success) {
      setAttendance(erpStorage.getAttendance());
    }
    return res;
  };

  const recordManualAttendance = (data: Parameters<typeof attendanceService.recordManualAttendance>[0]) => {
    attendanceService.recordManualAttendance(data);
    setAttendance(erpStorage.getAttendance());
  };

  const requestAttendanceCorrection = (id: number, reason: string): boolean => {
    const success = attendanceService.requestCorrection(id, reason);
    if (success) {
      setAttendance(erpStorage.getAttendance());
    }
    return success;
  };

  const decideAttendanceCorrection = (id: number, status: 'Approved' | 'Rejected', notes?: string): boolean => {
    const success = attendanceService.decideCorrection(id, status, notes);
    if (success) {
      setAttendance(erpStorage.getAttendance());
    }
    return success;
  };

  // Leaves
  const createLeaveRequest = (data: Parameters<typeof leaveService.createLeaveRequest>[0]): LeaveRequest => {
    const req = leaveService.createLeaveRequest(data);
    setLeaves(erpStorage.getLeaves());
    return req;
  };

  const decideLeaveRequest = (id: number, status: 'Approved' | 'Rejected', comments?: string, rejectionReason?: string) => {
    leaveService.decideLeaveRequest(id, status, currentUserName, comments, rejectionReason);
    setLeaves(erpStorage.getLeaves());
    setLeaveBalances(erpStorage.getLeaveBalances());
  };

  const cancelLeaveRequest = (id: number) => {
    leaveService.cancelLeaveRequest(id);
    setLeaves(erpStorage.getLeaves());
  };

  // Recruitment
  const createJobVacancy = (data: Omit<JobVacancy, 'id' | 'postedDate'>): JobVacancy => {
    const vac = recruitmentService.createVacancy(data);
    setJobVacancies(erpStorage.getJobVacancies());
    return vac;
  };

  const updateJobVacancy = (id: number, data: Partial<JobVacancy>) => {
    recruitmentService.updateVacancy(id, data);
    setJobVacancies(erpStorage.getJobVacancies());
  };

  const createRecruitmentApplication = (data: Omit<RecruitmentApplication, 'id' | 'appliedDate' | 'status'>): RecruitmentApplication => {
    const app = recruitmentService.createApplication(data);
    setRecruitmentApplications(erpStorage.getRecruitmentApplications());
    return app;
  };

  const updateApplicationStage = (id: number, status: RecruitmentApplication['status'], details?: { interviewDate?: string; interviewer?: string; rating?: number; notes?: string; rejectionReason?: string }) => {
    recruitmentService.updateApplicationStage(id, status, details);
    setRecruitmentApplications(erpStorage.getRecruitmentApplications());
  };

  const hireCandidate = (params: { applicationId: number; salary: number; hireDate?: string; role?: UserRole }) => {
    const res = recruitmentService.hireCandidate(params);
    if (res.success) {
      setRecruitmentApplications(erpStorage.getRecruitmentApplications());
      setEmployees(erpStorage.getEmployees());
    }
    return res;
  };

  const requestSalaryAdvance = (aData: Omit<SalaryAdvance, 'id' | 'requestDate' | 'status'>) => {
    const res = loanWorkflowService.submitSalaryAdvance({
      companyId: tenantCompanyId,
      employeeId: aData.employeeId,
      employeeName: aData.employeeName,
      applicantUserId: currentUser?.id,
      amount: aData.amount,
      deductionMonth: aData.deductionMonth,
      reason: aData.reason,
      actorName: currentUserName,
      actorRole: activeRole
    });
    if (res.success && res.advance) {
      setSalaryAdvances(erpStorage.getSalaryAdvances());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Salary Advance Submitted',
        details: `${res.advance.advanceNo}: ${res.advance.employeeName} requested ${activeCompany.currency}${res.advance.amount.toLocaleString()} (deduction: ${res.advance.deductionMonth}). Routed to ${res.advance.currentStageName} (${res.advance.currentApproverRole}).`
      });
    }
    return res;
  };

  const approveSalaryAdvanceStage = (advanceId: number, comments?: string) => {
    const res = loanWorkflowService.approveSalaryAdvanceStage({
      advanceId,
      companyId: tenantCompanyId,
      actorUserId: currentUser?.id,
      actorName: currentUserName,
      actorRole: activeRole,
      comments
    });
    if (res.success && res.advance) {
      setSalaryAdvances(erpStorage.getSalaryAdvances());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: res.isFinalApproval ? 'Salary Advance Final Approved' : 'Salary Advance Stage Approved',
        details: res.isFinalApproval
          ? `${res.advance.advanceNo || `ADV-${res.advance.id}`} (${res.advance.employeeName}) received final approval.`
          : `${res.advance.advanceNo || `ADV-${res.advance.id}`} approved and forwarded to ${res.advance.currentStageName} (${res.advance.currentApproverRole}).`
      });
    }
    return res;
  };

  const requestSalaryAdvanceInfo = (advanceId: number, requestNote: string) => {
    const res = loanWorkflowService.requestSalaryAdvanceInfo({
      advanceId,
      companyId: tenantCompanyId,
      actorUserId: currentUser?.id,
      actorName: currentUserName,
      actorRole: activeRole,
      requestNote
    });
    if (res.success && res.advance) {
      setSalaryAdvances(erpStorage.getSalaryAdvances());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Salary Advance Info Requested',
        details: `Requested clarification on ${res.advance.advanceNo || `ADV-${res.advance.id}`}: ${requestNote}`
      });
    }
    return res;
  };

  const submitSalaryAdvanceInfoResponse = (advanceId: number, responseNote: string) => {
    const res = loanWorkflowService.submitSalaryAdvanceInfoResponse({
      advanceId,
      actorEmployeeId: currentUser?.employeeId,
      actorUserId: currentUser?.id,
      actorName: currentUserName,
      actorRole: activeRole,
      responseNote
    });
    if (res.success && res.advance) {
      setSalaryAdvances(erpStorage.getSalaryAdvances());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Salary Advance Clarification Submitted',
        details: `${res.advance.advanceNo || `ADV-${res.advance.id}`} clarification submitted and resumed review.`
      });
    }
    return res;
  };

  const rejectSalaryAdvance = (advanceId: number, reason: string) => {
    const res = loanWorkflowService.rejectSalaryAdvance({
      advanceId,
      companyId: tenantCompanyId,
      actorUserId: currentUser?.id,
      actorName: currentUserName,
      actorRole: activeRole,
      reason
    });
    if (res.success && res.advance) {
      setSalaryAdvances(erpStorage.getSalaryAdvances());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Salary Advance Rejected',
        details: `${res.advance.advanceNo || `ADV-${res.advance.id}`} (${res.advance.employeeName}) rejected. Reason: ${reason}`
      });
    }
    return res;
  };

  const decideSalaryAdvance = (id: number, status: 'Approved' | 'Rejected', comments?: string) => {
    if (status === 'Approved') {
      return approveSalaryAdvanceStage(id, comments);
    }
    return rejectSalaryAdvance(id, comments || 'Rejected by authorized loan approver.');
  };

  const createEmployeeLoan = (lData: Omit<EmployeeLoan, 'id' | 'repaidAmount' | 'status'>) => {
    const newLoan: EmployeeLoan = {
      ...lData,
      id: Date.now(),
      repaidAmount: 0,
      status: 'Active'
    };
    const updated = [newLoan, ...employeeLoans];
    setEmployeeLoans(updated);
    erpStorage.saveEmployeeLoans(updated);
  };

  const recordLoanPayment = (payment: Omit<LoanPaymentRecord, 'id' | 'createdAt'>): LoanPaymentRecord => {
    const newId = `LP-${Date.now().toString().slice(-6)}`;
    const newRecord: LoanPaymentRecord = {
      ...payment,
      id: newId,
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19)
    };
    const updatedPayments = [newRecord, ...loanPayments];
    setLoanPayments(updatedPayments);
    erpStorage.saveLoanPayments(updatedPayments);

    if (payment.loanId) {
      const updatedLoans = employeeLoans.map(l => {
        if (l.id === payment.loanId) {
          const repaid = Math.min(l.totalAmount, l.repaidAmount + payment.amount);
          const history = l.paymentHistory ? [newRecord, ...l.paymentHistory] : [newRecord];
          return {
            ...l,
            repaidAmount: repaid,
            status: (repaid >= l.totalAmount ? 'Settled' : 'Active') as EmployeeLoan['status'],
            paymentHistory: history
          };
        }
        return l;
      });
      setEmployeeLoans(updatedLoans);
      erpStorage.saveEmployeeLoans(updatedLoans);
    }

    return newRecord;
  };

  const markLoanInstallmentPaid = (
    loanId: number,
    amount: number,
    options?: { paymentMethod?: string; referenceNumber?: string; notes?: string }
  ) => {
    const targetLoan = employeeLoans.find(l => l.id === loanId);
    if (!targetLoan) return;

    const remainingBefore = Math.max(0, targetLoan.totalAmount - targetLoan.repaidAmount);
    const actualPay = Math.min(remainingBefore, Math.max(0, amount));
    const remainingAfter = Math.max(0, remainingBefore - actualPay);

    recordLoanPayment({
      loanId: targetLoan.id,
      type: 'loan_repayment',
      employeeId: targetLoan.employeeId,
      employeeName: targetLoan.employeeName,
      paymentDate: new Date().toISOString().split('T')[0],
      amount: actualPay,
      paymentMethod: (options?.paymentMethod as any) || 'Payroll Deduction',
      referenceNumber: options?.referenceNumber || `RCP-${Date.now().toString().slice(-6)}`,
      remainingBalanceAfter: remainingAfter,
      recordedBy: currentUserName,
      notes: options?.notes || 'Installment payment credited against staff loan'
    });
  };

  // Staff Loan & Advance Dedicated Role Assignments (Super Admin & Appointed Staff Only)
  const assignLoanApprovalRole = (params: { userId: number; loanRole: DedicatedLoanApprovalRole }) => {
    const targetUser = users.find(u => Number(u.id) === Number(params.userId));
    if (!targetUser) {
      return { success: false, error: 'Selected staff user account not found.' };
    }
    const res = loanWorkflowService.assignLoanRole({
      companyId: tenantCompanyId,
      targetUser,
      loanRole: params.loanRole,
      actorUserId: currentUser?.id,
      actorName: currentUserName,
      actorRole: activeRole
    });
    if (res.success && res.assignment) {
      setLoanRoleAssignments(erpStorage.getLoanRoleAssignments());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Dedicated Loan Approval Role Assigned',
        details: `Assigned "${params.loanRole}" to ${targetUser.name} (${targetUser.role}).`
      });
    }
    return res;
  };

  const revokeLoanApprovalRole = (assignmentId: number) => {
    const res = loanWorkflowService.revokeLoanRole({
      assignmentId,
      companyId: tenantCompanyId,
      actorUserId: currentUser?.id,
      actorRole: activeRole
    });
    if (res.success && res.revoked) {
      setLoanRoleAssignments(erpStorage.getLoanRoleAssignments());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Dedicated Loan Approval Role Revoked',
        details: `Revoked "${res.revoked.loanRole}" from ${res.revoked.userName}.`
      });
    }
    return { success: res.success, error: res.error };
  };

  // Staff Loan Application & Configurable Approval Workflow Handlers
  const saveLoanApprovalStages = (stages: LoanApprovalStage[]) => {
    const res = loanWorkflowService.saveStages(stages, tenantCompanyId, activeRole, effectivePermissions, currentUser?.id);
    if (res.success) {
      setLoanApprovalStages(erpStorage.getLoanApprovalStages());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Loan Approval Chain Updated',
        details: `Updated staff loan & advance approval workflow (${res.stages?.length || 0} stages configured).`
      });
    }
    return res;
  };

  const submitStaffLoanApplication = (params: {
    employeeId?: number;
    requestedAmount: number;
    purpose: string;
    repaymentMonths: number;
    proposedStartDate: string;
    attachments?: LoanSupportingDocument[];
  }) => {
    const targetEmpId = params.employeeId || currentUser?.employeeId;
    const targetEmp =
      employees.find(e => Number(e.id) === Number(targetEmpId)) ||
      employees.find(e => e.email?.toLowerCase() === currentUser?.email?.toLowerCase()) ||
      employees.find(e => e.name?.toLowerCase() === currentUserName.toLowerCase());

    if (!targetEmp) {
      return { success: false, error: 'Unable to resolve an active employee record for this loan application.' };
    }

    // Enforce self-service boundary: non-HR/Admin users can only submit for themselves
    const isSelf =
      (currentUser?.employeeId && Number(currentUser.employeeId) === Number(targetEmp.id)) ||
      (currentUser?.email && targetEmp.email?.toLowerCase() === currentUser.email.toLowerCase());
    if (!isSelf && !canPerform('hr', 'create') && activeRole !== 'Super Admin') {
      return { success: false, error: 'Permission Denied: Employees may only submit loan applications for their own account.' };
    }

    const res = loanWorkflowService.submitLoanApplication({
      companyId: tenantCompanyId,
      employee: targetEmp,
      applicantUser: currentUser,
      requestedAmount: params.requestedAmount,
      purpose: params.purpose,
      repaymentMonths: params.repaymentMonths,
      proposedStartDate: params.proposedStartDate,
      attachments: params.attachments,
      actorName: currentUserName,
      actorRole: activeRole
    });

    if (res.success && res.application) {
      setStaffLoanApplications(erpStorage.getStaffLoanApplications());

      // Mirror supporting attachments to Documents Vault
      if (params.attachments && params.attachments.length > 0) {
        const docsToAdd: ProjectDocument[] = params.attachments.map((att, idx) => ({
          id: Date.now() + idx + 10,
          companyId: tenantCompanyId,
          title: `Staff Loan Support — ${res.application!.applicationNo} (${targetEmp.name})`,
          fileName: att.name,
          category: 'HR & Personnel',
          uploadDate: new Date().toISOString().split('T')[0],
          size: att.size,
          fileType: att.type,
          fileData: att.data,
          uploadedBy: currentUserName,
          sourceModule: 'HR & Staff Loans',
          relatedType: 'Employee',
          relatedId: targetEmp.id,
          relatedName: `${targetEmp.name} (${res.application!.applicationNo})`,
          referenceNumber: res.application!.applicationNo,
          confidentiality: 'Confidential',
          description: `Supporting document for staff loan application ${res.application!.applicationNo}.`
        }));
        setDocuments(prev => {
          const updated = [...docsToAdd, ...prev];
          erpStorage.saveDocuments(updated);
          return updated;
        });
      }

      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Loan Application Submitted',
        details: `${res.application.applicationNo}: ${targetEmp.name} applied for ${activeCompany.currency}${res.application.requestedAmount.toLocaleString()} (${res.application.repaymentMonths} months). Routed to ${res.application.currentStageName}.`
      });
    }
    return res;
  };

  const approveStaffLoanStage = (applicationId: number, comments?: string) => {
    const res = loanWorkflowService.approveStage({
      applicationId,
      actorUserId: currentUser?.id,
      actorName: currentUserName,
      actorRole: activeRole,
      effectivePermissions,
      comments
    });

    if (res.success && res.application) {
      setStaffLoanApplications(erpStorage.getStaffLoanApplications());
      if (res.isFinalApproval) {
        setEmployeeLoans(erpStorage.getEmployeeLoans());
      }
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: res.isFinalApproval ? 'Loan Application Final Approved' : 'Loan Stage Approved',
        details: res.isFinalApproval
          ? `${res.application.applicationNo} (${res.application.employeeName}) received final approval and created Active Staff Loan #${res.createdLoan?.id} for payroll deduction.`
          : `${res.application.applicationNo} approved by ${currentUserName} and routed to ${res.application.currentStageName} (${res.application.currentApproverRole}).`
      });
    }
    return res;
  };

  const requestStaffLoanInfo = (applicationId: number, requestNote: string) => {
    const res = loanWorkflowService.requestMoreInfo({
      applicationId,
      actorUserId: currentUser?.id,
      actorName: currentUserName,
      actorRole: activeRole,
      effectivePermissions,
      requestNote
    });

    if (res.success && res.application) {
      setStaffLoanApplications(erpStorage.getStaffLoanApplications());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Loan Info Requested',
        details: `Requested additional information on ${res.application.applicationNo} (${res.application.employeeName}): ${requestNote}`
      });
    }
    return res;
  };

  const submitStaffLoanInfoResponse = (
    applicationId: number,
    responseNote: string,
    newAttachments?: LoanSupportingDocument[]
  ) => {
    const res = loanWorkflowService.submitInfoResponse({
      applicationId,
      actorEmployeeId: currentUser?.employeeId,
      actorUserId: currentUser?.id,
      actorName: currentUserName,
      actorRole: activeRole,
      responseNote,
      newAttachments
    });

    if (res.success && res.application) {
      setStaffLoanApplications(erpStorage.getStaffLoanApplications());
      if (newAttachments && newAttachments.length > 0) {
        const docsToAdd: ProjectDocument[] = newAttachments.map((att, idx) => ({
          id: Date.now() + idx + 20,
          companyId: tenantCompanyId,
          title: `Loan Clarification Doc — ${res.application!.applicationNo}`,
          fileName: att.name,
          category: 'HR & Personnel',
          uploadDate: new Date().toISOString().split('T')[0],
          size: att.size,
          fileType: att.type,
          fileData: att.data,
          uploadedBy: currentUserName,
          sourceModule: 'HR & Staff Loans',
          relatedType: 'Employee',
          relatedId: res.application!.employeeId,
          relatedName: `${res.application!.employeeName} (${res.application!.applicationNo})`,
          referenceNumber: res.application!.applicationNo,
          confidentiality: 'Confidential',
          description: `Additional supporting document submitted in response to reviewer request on ${res.application!.applicationNo}.`
        }));
        setDocuments(prev => {
          const updated = [...docsToAdd, ...prev];
          erpStorage.saveDocuments(updated);
          return updated;
        });
      }
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Loan Clarification Submitted',
        details: `${res.application.applicationNo}: Applicant submitted requested clarification and returned application to ${res.application.currentStageName}.`
      });
    }
    return res;
  };

  const rejectStaffLoanApplication = (applicationId: number, reason: string) => {
    const res = loanWorkflowService.rejectApplication({
      applicationId,
      actorUserId: currentUser?.id,
      actorName: currentUserName,
      actorRole: activeRole,
      effectivePermissions,
      reason
    });

    if (res.success && res.application) {
      setStaffLoanApplications(erpStorage.getStaffLoanApplications());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Loan Application Rejected',
        details: `${res.application.applicationNo} (${res.application.employeeName}) rejected by ${currentUserName}. Reason: ${reason}`
      });
    }
    return res;
  };

  const cancelStaffLoanApplication = (applicationId: number, reason?: string) => {
    const res = loanWorkflowService.cancelApplication({
      applicationId,
      actorEmployeeId: currentUser?.employeeId,
      actorUserId: currentUser?.id,
      actorName: currentUserName,
      actorRole: activeRole,
      reason
    });
    if (res.success && res.application) {
      setStaffLoanApplications(erpStorage.getStaffLoanApplications());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'HR & Staff Loans',
        action: 'Loan Application Cancelled',
        details: `${res.application.applicationNo} withdrawn by ${currentUserName}.`
      });
    }
    return res;
  };

  // Payment Voucher Handlers
  const mirrorVoucherDocsToVault = (voucher: PaymentVoucher, attachments: PaymentVoucherAttachment[]) => {
    if (!attachments || attachments.length === 0) return;
    const newDocs: ProjectDocument[] = attachments.map((att, idx) => ({
      id: Date.now() + idx + 50,
      companyId: tenantCompanyId,
      title: `${att.category || 'Payment Supporting Doc'} — ${voucher.voucherNumber} (${voucher.vendorName})`,
      fileName: att.name,
      category: 'Financial / Invoicing',
      uploadDate: new Date().toISOString().split('T')[0],
      size: att.size,
      fileType: att.type,
      fileData: att.data,
      uploadedBy: currentUserName,
      sourceModule: 'Accounting',
      relatedType: voucher.purchaseOrderId ? 'PurchaseOrder' : 'General',
      relatedId: voucher.purchaseOrderId || voucher.maintenanceRecordId,
      relatedName: voucher.poNumber || voucher.serviceReference || voucher.vendorName,
      referenceNumber: voucher.voucherNumber,
      confidentiality: 'Confidential',
      description: `Supporting documentation linked to Payment Voucher ${voucher.voucherNumber} (${voucher.currency}${voucher.amount.toLocaleString()}) for ${voucher.vendorName}.`
    }));
    setDocuments(prev => {
      const updated = [...newDocs, ...prev];
      erpStorage.saveDocuments(updated);
      return updated;
    });
  };

  const createPaymentVoucher = (params: {
    voucherType: PaymentVoucherType;
    supplierId?: number;
    vendorName: string;
    vendorContact?: string;
    vendorBankDetails?: string;
    purchaseOrderId?: number;
    poNumber?: string;
    goodsReceivedNoteId?: number;
    grnNumber?: string;
    supplierInvoiceId?: number;
    invoiceNumber?: string;
    maintenanceRecordId?: number;
    serviceReference?: string;
    serviceCategory?: string;
    projectId?: number;
    projectName?: string;
    paymentPurpose: string;
    amount: number;
    voucherDate?: string;
    paymentMethod: PaymentVoucherMethod | string;
    referenceNumber?: string;
    attachments?: PaymentVoucherAttachment[];
  }) => {
    const res = paymentVoucherService.createVoucher({
      ...params,
      companyId: tenantCompanyId,
      currency: activeCompany.currency || '₦',
      actorName: currentUserName,
      actorRole: activeRole,
      effectivePermissions
    });

    if (res.success && res.voucher) {
      setPaymentVouchers(erpStorage.getPaymentVouchers());
      if (params.attachments && params.attachments.length > 0) {
        mirrorVoucherDocsToVault(res.voucher, params.attachments);
      }
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Accounting',
        action: 'Payment Voucher Prepared',
        details: `Prepared ${res.voucher.voucherNumber} (${res.voucher.voucherType}) for ${res.voucher.vendorName} — ${res.voucher.currency}${res.voucher.amount.toLocaleString()}${res.voucher.poNumber ? ` [${res.voucher.poNumber}]` : ''}.`
      });
    }
    return res;
  };

  const reviewPaymentVoucher = (voucherId: number, reviewNotes?: string) => {
    const res = paymentVoucherService.reviewVoucher({
      voucherId,
      actorName: currentUserName,
      actorRole: activeRole,
      effectivePermissions,
      reviewNotes
    });
    if (res.success && res.voucher) {
      setPaymentVouchers(erpStorage.getPaymentVouchers());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Accounting',
        action: 'Payment Voucher Reviewed',
        details: `${res.voucher.voucherNumber} verified by ${currentUserName} (${activeRole}).`
      });
    }
    return res;
  };

  const approvePaymentVoucher = (voucherId: number, approvalNotes?: string) => {
    const res = paymentVoucherService.approveVoucher({
      voucherId,
      actorName: currentUserName,
      actorRole: activeRole,
      effectivePermissions,
      approvalNotes
    });
    if (res.success && res.voucher) {
      setPaymentVouchers(erpStorage.getPaymentVouchers());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Accounting',
        action: 'Payment Voucher Approved',
        details: `${res.voucher.voucherNumber} (${res.voucher.currency}${res.voucher.amount.toLocaleString()} to ${res.voucher.vendorName}) approved for disbursement by ${currentUserName}.`
      });
    }
    return res;
  };

  const recordPaymentVoucherDisbursement = (params: {
    voucherId: number;
    paymentDate: string;
    paymentMethod: PaymentVoucherMethod | string;
    referenceNumber: string;
    paymentNotes?: string;
    receiptAttachment?: PaymentVoucherAttachment;
  }) => {
    const res = paymentVoucherService.recordPayment({
      ...params,
      actorName: currentUserName,
      actorRole: activeRole,
      effectivePermissions
    });
    if (res.success && res.voucher) {
      setPaymentVouchers(erpStorage.getPaymentVouchers());
      setPurchaseOrders(erpStorage.getPurchaseOrders());
      setSupplierInvoices(erpStorage.getSupplierInvoices());
      setMaintenanceRecords(erpStorage.getMaintenanceRecords());
      setAccountsLedger(erpStorage.getAccountsLedger());
      if (params.receiptAttachment) {
        mirrorVoucherDocsToVault(res.voucher, [params.receiptAttachment]);
      }
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Accounting',
        action: 'Payment Voucher Paid',
        details: `Disbursed ${res.voucher.voucherNumber} (${res.voucher.currency}${res.voucher.amount.toLocaleString()}) to ${res.voucher.vendorName} via ${res.voucher.paymentMethod} (Ref: ${res.voucher.referenceNumber}).`
      });
    }
    return res;
  };

  const rejectPaymentVoucher = (voucherId: number, reason: string) => {
    const res = paymentVoucherService.rejectVoucher({
      voucherId,
      reason,
      actorName: currentUserName,
      actorRole: activeRole,
      effectivePermissions
    });
    if (res.success && res.voucher) {
      setPaymentVouchers(erpStorage.getPaymentVouchers());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Accounting',
        action: 'Payment Voucher Rejected',
        details: `${res.voucher.voucherNumber} rejected by ${currentUserName}. Reason: ${reason}`
      });
    }
    return res;
  };

  const cancelPaymentVoucher = (voucherId: number, reason?: string) => {
    const res = paymentVoucherService.cancelVoucher({
      voucherId,
      reason,
      actorName: currentUserName,
      actorRole: activeRole,
      effectivePermissions
    });
    if (res.success && res.voucher) {
      setPaymentVouchers(erpStorage.getPaymentVouchers());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Accounting',
        action: 'Payment Voucher Cancelled',
        details: `${res.voucher.voucherNumber} cancelled by ${currentUserName}.`
      });
    }
    return res;
  };

  const attachPaymentVoucherDocument = (voucherId: number, attachment: PaymentVoucherAttachment) => {
    const res = paymentVoucherService.attachDocument({
      voucherId,
      attachment,
      actorName: currentUserName,
      actorRole: activeRole
    });
    if (res.success && res.voucher) {
      setPaymentVouchers(erpStorage.getPaymentVouchers());
      mirrorVoucherDocsToVault(res.voucher, [attachment]);
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Accounting',
        action: 'Voucher Document Attached',
        details: `Attached "${attachment.name}" (${attachment.category || 'Supporting Document'}) to ${res.voucher.voucherNumber}.`
      });
    }
    return res;
  };

  // Requisition Mandatory Offices Policy
  const updateMandatoryRequisitionOffices = (offices: string[]) => {
    if (!canPerform('settings', 'edit') && !canPerform('requisitions', 'manage')) return;
    setMandatoryRequisitionOfficesState(offices);
    erpStorage.saveMandatoryRequisitionOffices(offices);
    addAuditLog({
      companyId: tenantCompanyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Settings',
      action: 'Requisition Policy Updated',
      details: `Updated mandatory requisition approver offices (${offices.length} offices configured).`
    });
  };

  // Loan Mandatory Approver Offices Policy
  const updateMandatoryLoanOffices = (offices: string[]) => {
    if (
      !canPerform('settings', 'edit') &&
      !canPerform('hr', 'manage') &&
      activeRole !== 'Super Admin' &&
      activeRole !== 'Managing Director'
    ) {
      return;
    }
    setMandatoryLoanOfficesState(offices);
    erpStorage.saveMandatoryLoanOffices(offices);

    const effectiveOffices = offices.length > 0 ? offices : ['HR Manager'];
    const syncedStages: LoanApprovalStage[] = effectiveOffices.map((office, idx) => ({
      id: Date.now() + idx + 1,
      companyId: tenantCompanyId,
      stageOrder: idx + 1,
      stageName: `${office} Review`,
      approverRole: office,
      minAmount: 0,
      isActive: true,
      requiresComment: false,
      description: `Compulsory loan & advance sign-off from ${office}.`
    }));
    const existingStages = erpStorage.getLoanApprovalStages();
    const otherCompanyStages = existingStages.filter(
      s => s.companyId && Number(s.companyId) !== Number(tenantCompanyId)
    );
    const mergedStages = [...otherCompanyStages, ...syncedStages];
    erpStorage.saveLoanApprovalStages(mergedStages);
    setLoanApprovalStages(mergedStages);

    addAuditLog({
      companyId: tenantCompanyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Settings',
      action: 'Loan Approver Policy Updated',
      details: `Updated mandatory loan approver offices (${offices.length} offices configured: ${offices.join(', ') || 'None'}).`
    });
  };

  // Payroll Structure & Calculation
  const updatePayrollStructure = (structure: PayrollCalculationStructure) => {
    if (!canPerform('payroll', 'manage') && !canPerform('payroll', 'edit')) return;
    setPayrollStructureState(structure);
    erpStorage.savePayrollStructure(structure);
    addAuditLog({
      companyId: tenantCompanyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Payroll',
      action: 'Payroll Structure Updated',
      details: `Updated payroll calculation structure "${structure.name}" (${structure.items.length} components).`
    });
  };

  const processPayrollMonth = (monthYear: string, customItems?: PayrollCalculationItem[]) => {
    if (!canPerform('payroll', 'create')) return;
    const run = payrollService.processPayrollMonth(monthYear, customItems, tenantCompanyId);
    setPayrollRuns(erpStorage.getPayrollRuns());
    setPayslips(erpStorage.getPayslips());
    setEmployeeLoans(erpStorage.getEmployeeLoans());
    addAuditLog({
      companyId: tenantCompanyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Payroll',
      action: 'Payroll Draft Generated',
      details: `Generated Draft payroll run for ${monthYear} (${run.employeeCount} employees, Gross: ${activeCompany.currency}${run.totalGross.toLocaleString()}, Net: ${activeCompany.currency}${run.totalNet.toLocaleString()}).`
    });
  };

  const finalizePayrollRun = (runId: number) => {
    if (!canPerform('payroll', 'approve') && !canPerform('payroll', 'manage')) return;
    const targetRun = payrollRuns.find(r => r.id === runId);
    payrollService.finalizePayrollRun(runId);
    setPayrollRuns(erpStorage.getPayrollRuns());
    addAuditLog({
      companyId: targetRun?.companyId || tenantCompanyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Payroll',
      action: 'Payroll Run Finalized',
      details: `Finalized payroll run for ${targetRun?.monthYear || `#${runId}`}.`
    });
  };

  const reopenPayrollRun = (runId: number) => {
    if (
      !canPerform('payroll', 'approve') &&
      !canPerform('payroll', 'manage') &&
      !['Managing Director', 'Finance Manager', 'Super Admin'].includes(activeRole)
    ) {
      return;
    }
    const targetRun = payrollRuns.find(r => r.id === runId);
    payrollService.reopenPayrollRun(runId);
    setPayrollRuns(erpStorage.getPayrollRuns());
    addAuditLog({
      companyId: targetRun?.companyId || tenantCompanyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Payroll',
      action: 'Payroll Run Reopened to Draft',
      details: `Reopened payroll run ${targetRun?.monthYear || `#${runId}`} from ${targetRun?.status || 'Finalized'} back to Draft for batch adjustments.`
    });
  };

  const markPayrollPaid = (runId: number) => {
    if (!canPerform('payroll', 'approve') && !canPerform('payroll', 'manage')) return;
    const targetRun = payrollRuns.find(r => r.id === runId);
    payrollService.markPayrollPaid(runId);
    setPayrollRuns(erpStorage.getPayrollRuns());
    setPayslips(erpStorage.getPayslips());
    addAuditLog({
      companyId: targetRun?.companyId || tenantCompanyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Payroll',
      action: 'Payroll Marked Paid',
      details: `Marked payroll run ${targetRun?.monthYear || `#${runId}`} as Paid and disbursed net salaries.`
    });
  };

  const importPayrollCSV = (csvContent: string) => {
    if (!canPerform('payroll', 'create')) {
      return { success: false, error: 'Permission Denied: Payroll creation rights required.' };
    }
    const res = payrollService.importPayrollCSV(csvContent, tenantCompanyId);
    if (res.success) {
      setPayrollRuns(erpStorage.getPayrollRuns());
      setPayslips(erpStorage.getPayslips());
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Payroll',
        action: 'Payroll CSV Imported',
        details: `Imported CSV payroll batch (${res.run?.employeeCount || 0} staff) into Draft status.`
      });
    }
    return res;
  };

  const updatePayslipComponents = (
    payslipId: number,
    updates: {
      basicSalary: number;
      itemBreakdown: PayslipItemBreakdown[];
      loanDeduction: number;
      recomputePercentageItems?: boolean;
      notes?: string;
    }
  ) => {
    const canEditPayslip =
      canPerform('payroll', 'edit') ||
      canPerform('payroll', 'manage') ||
      canPerform('payroll', 'create') ||
      ['Managing Director', 'Finance Manager', 'Accountant', 'HR Manager', 'Super Admin'].includes(activeRole);
    if (!canEditPayslip) {
      return { success: false, error: 'Permission Denied: Payroll edit rights required to modify individual payslips.' };
    }
    const existingSlip = payslips.find(s => s.id === payslipId);
    const parentRun = existingSlip ? payrollRuns.find(r => r.id === existingSlip.payrollRunId) : undefined;
    const res = payrollService.updatePayslipComponents(payslipId, {
      ...updates,
      editedBy: currentUserName || activeRole,
      allowPostFinalizationEdit: true
    });
    if (res.success && res.payslip) {
      setPayslips(erpStorage.getPayslips());
      setPayrollRuns(erpStorage.getPayrollRuns());
      const runStatusLabel = parentRun?.status ? ` (${parentRun.status} run)` : '';
      const noteSuffix = updates.notes?.trim() ? ` Note: ${updates.notes.trim()}` : '';
      addAuditLog({
        companyId: res.payslip.companyId || tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Payroll',
        action: 'Individual Payslip Edited',
        details: `Edited payslip #${res.payslip.id} for ${res.payslip.employeeName} (${res.payslip.employeeCode})${runStatusLabel}: Gross ${activeCompany.currency}${res.payslip.grossPay.toLocaleString()}, Deductions ${activeCompany.currency}${res.payslip.totalDeductions.toLocaleString()}, Net ${activeCompany.currency}${res.payslip.netPay.toLocaleString()}.${noteSuffix}`
      });
    }
    return res;
  };

  const bulkUpdatePayslipComponents = (
    payslipIds: number[],
    operation: BulkPayslipUpdateOperation
  ) => {
    const canEditPayslip =
      canPerform('payroll', 'edit') ||
      canPerform('payroll', 'manage') ||
      canPerform('payroll', 'create') ||
      ['Managing Director', 'Finance Manager', 'Accountant', 'HR Manager', 'Super Admin'].includes(activeRole);
    if (!canEditPayslip) {
      return { success: false, updatedCount: 0, error: 'Permission Denied: Payroll edit rights required for bulk payslip updates.' };
    }
    const res = payrollService.bulkUpdatePayslipComponents(payslipIds, operation, {
      editedBy: currentUserName || activeRole
    });
    if (res.success && res.updatedCount > 0) {
      setPayslips(erpStorage.getPayslips());
      setPayrollRuns(erpStorage.getPayrollRuns());
      const descTarget = operation.componentName ? ` (${operation.componentName})` : '';
      addAuditLog({
        companyId: tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Payroll',
        action: 'Bulk Payslip Edit',
        details: `Bulk updated ${res.updatedCount} staff payslip(s) using "${operation.mode}"${descTarget}. Nigerian PITA PAYE & parent payroll totals recalculated automatically.`
      });
    }
    return res;
  };

  const sendPayslipToEmployee = (payslipId: number, deliveryEmail?: string) => {
    if (!canPerform('payroll', 'edit') && !canPerform('payroll', 'manage') && !canPerform('payroll', 'approve')) {
      return { success: false, error: 'Permission Denied: Authorized payroll role required to send payslips.' };
    }
    const targetSlip = payslips.find(s => s.id === payslipId);
    const linkedEmp = targetSlip ? employees.find(e => e.id === targetSlip.employeeId) : undefined;
    const resolvedEmail = deliveryEmail || linkedEmp?.email;
    const res = payrollService.sendPayslipToEmployee(payslipId, currentUserName || 'Payroll Admin', resolvedEmail);
    if (res.success && res.payslip) {
      setPayslips(erpStorage.getPayslips());
      addAuditLog({
        companyId: res.payslip.companyId || tenantCompanyId,
        userId: currentUser?.id,
        userName: currentUserName,
        userRole: activeRole,
        module: 'Payroll',
        action: 'Payslip Sent to Employee',
        details: `Delivered payslip #${res.payslip.id} directly to ${res.payslip.employeeName}${resolvedEmail ? ` (${resolvedEmail})` : ''}.`
      });
    }
    return res;
  };

  const bulkSendPayslips = (payrollRunId: number) => {
    if (!canPerform('payroll', 'edit') && !canPerform('payroll', 'manage') && !canPerform('payroll', 'approve')) {
      return { success: false, sentCount: 0, error: 'Permission Denied: Authorized payroll role required to send payslips.' };
    }
    const res = payrollService.sendRunPayslipsToEmployees(payrollRunId, currentUserName || 'Payroll Admin');
    setPayslips(erpStorage.getPayslips());
    const targetRun = payrollRuns.find(r => r.id === payrollRunId);
    addAuditLog({
      companyId: targetRun?.companyId || tenantCompanyId,
      userId: currentUser?.id,
      userName: currentUserName,
      userRole: activeRole,
      module: 'Payroll',
      action: 'Payslips Dispatched to Employees',
      details: `Dispatched ${res.count} payslip(s) directly to employees for payroll period ${targetRun?.monthYear || `#${payrollRunId}`}.`
    });
    return { success: res.success, sentCount: res.count, error: res.error };
  };

  // RMC
  const addMixDesign = (mData: Omit<RmcMixDesign, 'id'>) => {
    if (!canPerform('rmc', 'create')) return;
    const newMix: RmcMixDesign = { ...mData, companyId: activeCompany.id, id: Date.now() };
    const updated = [newMix, ...mixDesigns];
    setMixDesigns(updated);
    erpStorage.saveMixDesigns(updated);
  };

  const dispatchBatchTicket = (bData: Omit<RmcBatchRecord, 'id' | 'ticketNo' | 'batchTime' | 'status'>) => {
    if (!canPerform('rmc', 'create')) return;
    const nextTicket = batchRecords.length + 910;
    const newBatch: RmcBatchRecord = {
      ...bData,
      companyId: activeCompany.id,
      id: Date.now(),
      ticketNo: `BT-2026-${nextTicket}`,
      batchTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'Dispatched'
    };
    const updated = [newBatch, ...batchRecords];
    setBatchRecords(updated);
    erpStorage.saveBatchRecords(updated);
  };

  const recordQualityInspection = (qData: Omit<RmcQualityInspection, 'id'>) => {
    if (!canPerform('rmc', 'create')) return;
    const newQ: RmcQualityInspection = { ...qData, companyId: activeCompany.id, id: Date.now() };
    const updated = [newQ, ...qualityInspections];
    setQualityInspections(updated);
    erpStorage.saveQualityInspections(updated);
  };

  // Contracts
  const addContract = (cData: Omit<ContractAdminContract, 'id'>) => {
    if (!canPerform('contracts', 'create')) return;
    const newContract: ContractAdminContract = { ...cData, companyId: activeCompany.id, id: Date.now() };
    const updated = [newContract, ...contracts];
    setContracts(updated);
    erpStorage.saveContracts(updated);
  };

  const addContractEvent = (eData: Omit<ContractAdminEvent, 'id'>) => {
    const newEvent: ContractAdminEvent = { ...eData, companyId: activeCompany.id, id: Date.now() };
    const updated = [newEvent, ...contractEvents];
    setContractEvents(updated);
    erpStorage.saveContractEvents(updated);
  };

  // Real-Time Team Chat Subscription (Supabase Realtime Presence/Broadcast/Postgres + BroadcastChannel)
  useEffect(() => {
    if (!currentUserName || !activeCompany?.id) return;
    const typingTimeouts = new Map<string, ReturnType<typeof setTimeout>>();

    chatRealtimeService.connect(
      activeCompany.id,
      {
        userId: currentUser?.id,
        name: currentUserName,
        role: activeRole
      },
      {
        onPresenceChange: (users) => {
          setOnlineChatUsers(users);
        },
        onStatusChange: (status) => {
          setChatRealtimeStatus(status);
        },
        onEvent: (event) => {
          if (event.type === 'chat:message') {
            const incoming = event.message;
            setChatMessages((prev) => {
              // Idempotent guard: skip if message ID already exists
              if (prev.some((m) => Number(m.id) === Number(incoming.id))) {
                return prev;
              }
              const next = [...prev, { ...incoming, isSelf: incoming.sender === currentUserName }];
              erpStorage.saveChatMessages(next);
              return next;
            });
          } else if (event.type === 'chat:update') {
            const incoming = event.message;
            setChatMessages((prev) => {
              const exists = prev.some((m) => Number(m.id) === Number(incoming.id));
              const next = exists
                ? prev.map((m) => (Number(m.id) === Number(incoming.id) ? { ...m, ...incoming } : m))
                : [...prev, incoming];
              erpStorage.saveChatMessages(next);
              return next;
            });
          } else if (event.type === 'chat:delete') {
            setChatMessages((prev) => {
              const next = prev.map((m) => {
                if (Number(m.id) !== Number(event.messageId)) return m;
                if (event.forEveryone) {
                  return {
                    ...m,
                    message: 'This message was deleted',
                    deletedForEveryone: true,
                    attachmentName: undefined,
                    attachmentType: undefined,
                    attachmentSize: undefined,
                    attachmentData: undefined,
                    poll: null,
                    isPinned: false
                  };
                }
                const list = Array.from(new Set([...(m.deletedFor || []), event.actor]));
                return { ...m, deletedFor: list };
              });
              erpStorage.saveChatMessages(next);
              return next;
            });
          } else if (event.type === 'chat:read') {
            const idSet = new Set(event.messageIds.map(Number));
            setChatMessages((prev) => {
              let changed = false;
              const next = prev.map((m) => {
                if (!idSet.has(Number(m.id))) return m;
                const existingReaders = m.readBy || [];
                if (existingReaders.some((r) => r.name === event.readerName)) return m;
                changed = true;
                return {
                  ...m,
                  status: 'read' as const,
                  readBy: [...existingReaders, { name: event.readerName, readAt: event.readAt }]
                };
              });
              if (changed) erpStorage.saveChatMessages(next);
              return changed ? next : prev;
            });
          } else if (event.type === 'chat:typing') {
            const key = `${event.channelId}::${event.userName}`;
            const existing = typingTimeouts.get(key);
            if (existing) clearTimeout(existing);

            setTypingByChannel((prev) => {
              const curr = prev[event.channelId] || [];
              const nextList = event.isTyping
                ? Array.from(new Set([...curr, event.userName]))
                : curr.filter((n) => n !== event.userName);
              return { ...prev, [event.channelId]: nextList };
            });

            if (event.isTyping) {
              const timer = setTimeout(() => {
                setTypingByChannel((prev) => ({
                  ...prev,
                  [event.channelId]: (prev[event.channelId] || []).filter((n) => n !== event.userName)
                }));
                typingTimeouts.delete(key);
              }, 4000);
              typingTimeouts.set(key, timer);
            }
          } else if (event.type === 'chat:group_upsert') {
            setChatGroups((prev) => {
              const exists = prev.some((g) => g.id === event.group.id);
              const next = exists
                ? prev.map((g) => (g.id === event.group.id ? event.group : g))
                : [...prev, event.group];
              erpStorage.saveChatGroups(next);
              return next;
            });
          }
        }
      }
    );

    return () => {
      typingTimeouts.forEach((t) => clearTimeout(t));
      typingTimeouts.clear();
      chatRealtimeService.disconnect();
    };
  }, [activeCompany?.id, currentUser?.id, currentUserName, activeRole]);

  // Chat Actions
  const sendMessage = (
    text: string,
    channelId?: string,
    attachment?: { name: string; type: string; size: string; data?: string },
    options?: {
      replyTo?: ChatReplyRef | null;
      messageType?: ChatMessage['messageType'];
      voiceDuration?: number;
      voiceWaveform?: number[];
      poll?: ChatPoll | null;
      mentions?: string[];
      isForwarded?: boolean;
      forwardedFrom?: string;
    }
  ): ChatMessage | null => {
    if (!text.trim() && !attachment && !options?.poll) return null;
    const now = new Date();
    const inferredType: ChatMessage['messageType'] =
      options?.messageType ||
      (options?.poll
        ? 'poll'
        : attachment?.type?.startsWith('audio/')
        ? 'voice'
        : attachment?.type?.startsWith('image/')
        ? 'image'
        : attachment
        ? 'file'
        : 'text');

    const newMsg: ChatMessage = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      companyId: activeCompany?.id,
      channelId: channelId || 'general-operations',
      sender: currentUserName,
      senderId: currentUser?.id,
      role: activeRole,
      message: text.trim() || (options?.poll ? `Poll: ${options.poll.question}` : ''),
      timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      createdAtIso: now.toISOString(),
      isSelf: true,
      messageType: inferredType,
      attachmentName: attachment?.name,
      attachmentType: attachment?.type,
      attachmentSize: attachment?.size,
      attachmentData: attachment?.data,
      voiceDuration: options?.voiceDuration,
      voiceWaveform: options?.voiceWaveform,
      replyTo: options?.replyTo || null,
      reactions: {},
      poll: options?.poll || null,
      mentions: options?.mentions || [],
      isForwarded: options?.isForwarded || false,
      forwardedFrom: options?.forwardedFrom,
      status: onlineChatUsers.length > 1 ? 'delivered' : 'sent',
      deliveredTo: onlineChatUsers.filter(u => u.name !== currentUserName).map(u => u.name),
      readBy: []
    };

    setChatMessages((prev) => {
      const updated = [...prev, newMsg];
      erpStorage.saveChatMessages(updated);
      return updated;
    });

    chatRealtimeService.emit({
      type: 'chat:message',
      message: newMsg,
      senderClientId: chatRealtimeService.getClientId()
    });

    return newMsg;
  };

  const editChatMessage = (messageId: number, newText: string) => {
    const trimmed = newText.trim();
    if (!trimmed) return;
    let editedMessage: ChatMessage | null = null;
    setChatMessages((prev) => {
      const updated = prev.map((m) => {
        if (m.id !== messageId) return m;
        if (m.sender !== currentUserName && !m.isSelf) return m;
        editedMessage = {
          ...m,
          message: trimmed,
          isEdited: true,
          editedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        return editedMessage;
      });
      erpStorage.saveChatMessages(updated);
      return updated;
    });
    if (editedMessage) {
      chatRealtimeService.emit({
        type: 'chat:update',
        message: editedMessage,
        senderClientId: chatRealtimeService.getClientId()
      });
    }
  };

  const deleteChatMessage = (messageId: number, forEveryone: boolean) => {
    setChatMessages((prev) => {
      const updated = prev.map((m) => {
        if (m.id !== messageId) return m;
        if (forEveryone && (m.sender === currentUserName || m.isSelf || activeRole === 'Super Admin')) {
          return {
            ...m,
            message: 'This message was deleted',
            deletedForEveryone: true,
            attachmentName: undefined,
            attachmentType: undefined,
            attachmentSize: undefined,
            attachmentData: undefined,
            poll: null,
            isPinned: false
          };
        }
        return {
          ...m,
          deletedFor: Array.from(new Set([...(m.deletedFor || []), currentUserName]))
        };
      });
      erpStorage.saveChatMessages(updated);
      return updated;
    });

    if (forEveryone) {
      chatRealtimeService.emit({
        type: 'chat:delete',
        messageId,
        forEveryone: true,
        actor: currentUserName,
        senderClientId: chatRealtimeService.getClientId()
      });
    }
  };

  const toggleChatReaction = (messageId: number, emoji: string) => {
    let updatedMsg: ChatMessage | null = null;
    setChatMessages((prev) => {
      const updated = prev.map((m) => {
        if (m.id !== messageId) return m;
        const currentReactions: Record<string, string[]> = { ...(m.reactions || {}) };
        const usersForEmoji = currentReactions[emoji] || [];
        if (usersForEmoji.includes(currentUserName)) {
          const remaining = usersForEmoji.filter((u) => u !== currentUserName);
          if (remaining.length === 0) {
            delete currentReactions[emoji];
          } else {
            currentReactions[emoji] = remaining;
          }
        } else {
          currentReactions[emoji] = [...usersForEmoji, currentUserName];
        }
        updatedMsg = { ...m, reactions: currentReactions };
        return updatedMsg;
      });
      erpStorage.saveChatMessages(updated);
      return updated;
    });
    if (updatedMsg) {
      chatRealtimeService.emit({
        type: 'chat:update',
        message: updatedMsg,
        senderClientId: chatRealtimeService.getClientId()
      });
    }
  };

  const toggleStarChatMessage = (messageId: number) => {
    setChatMessages((prev) => {
      const updated = prev.map((m) => {
        if (m.id !== messageId) return m;
        const list = m.starredBy || [];
        const nextList = list.includes(currentUserName)
          ? list.filter((u) => u !== currentUserName)
          : [...list, currentUserName];
        return { ...m, starredBy: nextList };
      });
      erpStorage.saveChatMessages(updated);
      return updated;
    });
  };

  const togglePinChatMessage = (messageId: number) => {
    let updatedMsg: ChatMessage | null = null;
    setChatMessages((prev) => {
      const target = prev.find((m) => m.id === messageId);
      if (!target) return prev;
      const nextPinned = !target.isPinned;
      const updated = prev.map((m) => {
        if (m.id === messageId) {
          updatedMsg = {
            ...m,
            isPinned: nextPinned,
            pinnedBy: nextPinned ? currentUserName : undefined,
            pinnedAt: nextPinned ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined
          };
          return updatedMsg;
        }
        // Only one pinned banner message per channel at a time for clean UX
        if (nextPinned && m.channelId === target.channelId && m.isPinned) {
          return { ...m, isPinned: false };
        }
        return m;
      });
      erpStorage.saveChatMessages(updated);
      return updated;
    });
    if (updatedMsg) {
      chatRealtimeService.emit({
        type: 'chat:update',
        message: updatedMsg,
        senderClientId: chatRealtimeService.getClientId()
      });
    }
  };

  const forwardChatMessages = (messageIds: number[], targetChannelIds: string[]) => {
    const originals = chatMessages.filter((m) => messageIds.includes(m.id) && !m.deletedForEveryone);
    if (originals.length === 0 || targetChannelIds.length === 0) return;

    const now = new Date();
    const created: ChatMessage[] = [];
    let offset = 1;

    targetChannelIds.forEach((channelId) => {
      originals.forEach((orig) => {
        const msg: ChatMessage = {
          id: Date.now() + offset++,
          companyId: activeCompany?.id,
          channelId,
          sender: currentUserName,
          senderId: currentUser?.id,
          role: activeRole,
          message: orig.message,
          timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          createdAtIso: now.toISOString(),
          isSelf: true,
          messageType: orig.messageType || 'text',
          attachmentName: orig.attachmentName,
          attachmentType: orig.attachmentType,
          attachmentSize: orig.attachmentSize,
          attachmentData: orig.attachmentData,
          voiceDuration: orig.voiceDuration,
          voiceWaveform: orig.voiceWaveform,
          poll: orig.poll ? { ...orig.poll, options: orig.poll.options.map(o => ({ ...o, votes: [] })) } : null,
          isForwarded: true,
          forwardedFrom: orig.sender,
          status: 'sent',
          reactions: {},
          readBy: []
        };
        created.push(msg);
      });
    });

    setChatMessages((prev) => {
      const updated = [...prev, ...created];
      erpStorage.saveChatMessages(updated);
      return updated;
    });

    created.forEach((msg) => {
      chatRealtimeService.emit({
        type: 'chat:message',
        message: msg,
        senderClientId: chatRealtimeService.getClientId()
      });
    });
  };

  const voteChatPoll = (messageId: number, optionId: string) => {
    let updatedMsg: ChatMessage | null = null;
    setChatMessages((prev) => {
      const updated = prev.map((m) => {
        if (m.id !== messageId || !m.poll) return m;
        const allowMultiple = m.poll.allowMultiple;
        const nextOptions = m.poll.options.map((opt) => {
          const hasVoted = opt.votes.includes(currentUserName);
          if (opt.id === optionId) {
            return {
              ...opt,
              votes: hasVoted
                ? opt.votes.filter((v) => v !== currentUserName)
                : [...opt.votes, currentUserName]
            };
          }
          if (!allowMultiple && hasVoted) {
            return {
              ...opt,
              votes: opt.votes.filter((v) => v !== currentUserName)
            };
          }
          return opt;
        });
        updatedMsg = {
          ...m,
          poll: { ...m.poll, options: nextOptions }
        };
        return updatedMsg;
      });
      erpStorage.saveChatMessages(updated);
      return updated;
    });
    if (updatedMsg) {
      chatRealtimeService.emit({
        type: 'chat:update',
        message: updatedMsg,
        senderClientId: chatRealtimeService.getClientId()
      });
    }
  };

  const clearChannelMessages = (channelId: string) => {
    setChatMessages((prev) => {
      const updated = prev.map((m) => {
        const msgChan = m.channelId || 'general-operations';
        if (msgChan !== channelId) return m;
        return {
          ...m,
          deletedFor: Array.from(new Set([...(m.deletedFor || []), currentUserName]))
        };
      });
      erpStorage.saveChatMessages(updated);
      return updated;
    });
  };

  const markChannelMessagesRead = (channelId: string) => {
    const readAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const markedIds: number[] = [];

    setChatMessages((prev) => {
      let changed = false;
      const updated = prev.map((m) => {
        const msgChan = m.channelId || 'general-operations';
        if (msgChan !== channelId) return m;
        if (m.sender === currentUserName || m.isSelf) return m;
        const existing = m.readBy || [];
        if (existing.some((r) => r.name === currentUserName)) return m;
        changed = true;
        markedIds.push(m.id);
        return {
          ...m,
          status: 'read' as const,
          readBy: [...existing, { name: currentUserName, readAt }]
        };
      });
      if (changed) erpStorage.saveChatMessages(updated);
      return changed ? updated : prev;
    });

    if (markedIds.length > 0) {
      chatRealtimeService.emit({
        type: 'chat:read',
        channelId,
        readerName: currentUserName,
        readAt,
        messageIds: markedIds,
        senderClientId: chatRealtimeService.getClientId()
      });
    }
  };

  const createChatGroup = (data: { name: string; description: string; members: string[]; avatarColor?: string }): ChatGroup => {
    const slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const group: ChatGroup = {
      id: `grp-${slug || 'team'}-${Date.now().toString(36)}`,
      companyId: activeCompany?.id,
      name: data.name.trim(),
      description: data.description.trim() || 'Team collaboration group',
      type: 'group',
      members: Array.from(new Set([currentUserName, ...data.members])),
      admins: [currentUserName],
      avatarColor: data.avatarColor || '#2563eb',
      createdBy: currentUserName,
      createdAt: new Date().toISOString().split('T')[0],
      isSystem: false
    };
    setChatGroups((prev) => {
      const updated = [...prev, group];
      erpStorage.saveChatGroups(updated);
      return updated;
    });
    chatRealtimeService.emit({
      type: 'chat:group_upsert',
      group,
      senderClientId: chatRealtimeService.getClientId()
    });
    sendMessage(`${currentUserName} created group "${group.name}"`, group.id, undefined, { messageType: 'system' });
    return group;
  };

  const updateChatGroup = (
    groupId: string,
    updates: Partial<Pick<ChatGroup, 'name' | 'description' | 'members' | 'admins' | 'avatarColor'>>
  ) => {
    let savedGroup: ChatGroup | null = null;
    setChatGroups((prev) => {
      const updated = prev.map((g) => {
        if (g.id !== groupId) return g;
        savedGroup = { ...g, ...updates };
        return savedGroup;
      });
      erpStorage.saveChatGroups(updated);
      return updated;
    });
    if (savedGroup) {
      chatRealtimeService.emit({
        type: 'chat:group_upsert',
        group: savedGroup,
        senderClientId: chatRealtimeService.getClientId()
      });
    }
  };

  const leaveChatGroup = (groupId: string) => {
    const target = chatGroups.find((g) => g.id === groupId);
    if (!target || target.isSystem) return;
    const remainingMembers = target.members.filter((m) => m !== currentUserName);
    updateChatGroup(groupId, { members: remainingMembers });
    sendMessage(`${currentUserName} left the group`, groupId, undefined, { messageType: 'system' });
  };

  const broadcastTyping = (channelId: string, isTyping: boolean) => {
    chatRealtimeService.emit({
      type: 'chat:typing',
      channelId,
      userName: currentUserName,
      isTyping,
      senderClientId: chatRealtimeService.getClientId()
    });
  };

  const setChatPresenceChannel = (channelId: string) => {
    chatRealtimeService.updateActiveChannel(channelId);
  };

  // Fleet & Equipment Handlers
  const addEquipment = (eData: Omit<Equipment, 'id'>) => {
    const item: Equipment = { ...eData, companyId: activeCompany.id, id: Date.now() };
    const updated = [item, ...equipment];
    setEquipment(updated);
    erpStorage.saveEquipment(updated);
  };

  const updateEquipment = (eqId: number, data: Partial<Equipment>) => {
    const target = equipment.find(e => e.id === eqId);
    if (!target || (!isRealSuperAdmin && target.companyId && Number(target.companyId) !== Number(activeCompany.id))) return;
    const updated = equipment.map(e => e.id === eqId ? { ...e, ...data, companyId: target.companyId ?? activeCompany.id } : e);
    setEquipment(updated);
    erpStorage.saveEquipment(updated);
  };

  const deleteEquipment = (eqId: number) => {
    const target = equipment.find(e => e.id === eqId);
    if (!target || (!isRealSuperAdmin && target.companyId && Number(target.companyId) !== Number(activeCompany.id))) return;
    const updated = equipment.filter(e => e.id !== eqId);
    setEquipment(updated);
    erpStorage.saveEquipment(updated);
  };

  const addVehicle = (vData: Omit<Vehicle, 'id'>) => {
    const item: Vehicle = { ...vData, companyId: activeCompany.id, id: Date.now() };
    const updated = [item, ...vehicles];
    setVehicles(updated);
    erpStorage.saveVehicles(updated);
  };

  const updateVehicle = (vId: number, data: Partial<Vehicle>) => {
    const target = vehicles.find(v => v.id === vId);
    if (!target || (!isRealSuperAdmin && target.companyId && Number(target.companyId) !== Number(activeCompany.id))) return;
    const updated = vehicles.map(v => v.id === vId ? { ...v, ...data, companyId: target.companyId ?? activeCompany.id } : v);
    setVehicles(updated);
    erpStorage.saveVehicles(updated);
  };

  const deleteVehicle = (vId: number) => {
    const target = vehicles.find(v => v.id === vId);
    if (!target || (!isRealSuperAdmin && target.companyId && Number(target.companyId) !== Number(activeCompany.id))) return;
    const updated = vehicles.filter(v => v.id !== vId);
    setVehicles(updated);
    erpStorage.saveVehicles(updated);
  };

  const addMaintenanceRecord = (mData: Omit<MaintenanceRecord, 'id'>) => {
    const item: MaintenanceRecord = { ...mData, companyId: activeCompany.id, id: Date.now() };
    const updated = [item, ...maintenanceRecords];
    setMaintenanceRecords(updated);
    erpStorage.saveMaintenanceRecords(updated);
  };

  const updateMaintenanceRecord = (mId: number, data: Partial<MaintenanceRecord>) => {
    const target = maintenanceRecords.find(m => m.id === mId);
    if (!target || (!isRealSuperAdmin && target.companyId && Number(target.companyId) !== Number(activeCompany.id))) return;
    const updated = maintenanceRecords.map(m => m.id === mId ? { ...m, ...data, companyId: target.companyId ?? activeCompany.id } : m);
    setMaintenanceRecords(updated);
    erpStorage.saveMaintenanceRecords(updated);
  };

  const addFuelConsumption = (fData: Omit<FuelConsumption, 'id'>) => {
    const item: FuelConsumption = { ...fData, companyId: activeCompany.id, id: Date.now() };
    const updated = [item, ...fuelConsumptions];
    setFuelConsumptions(updated);
    erpStorage.saveFuelConsumptions(updated);
  };

  // Audit & System Logs Handlers
  const addAuditLog = (lData: Omit<AuditLog, 'id' | 'createdAt'>) => {
    const resolvedCompanyId = lData.companyId ?? (isRealSuperAdmin ? activeCompanyId : (currentUser?.companyId || activeCompanyId));
    const item: AuditLog = {
      ...lData,
      companyId: resolvedCompanyId,
      id: Date.now() + Math.floor(Math.random() * 100),
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19)
    };
    setAuditLogs(prev => {
      const updated = [item, ...prev].slice(0, 1000);
      erpStorage.saveAuditLogs(updated);
      return updated;
    });
  };

  const addSystemLog = (sData: { module: string; message?: string; logType?: 'info' | 'warning' | 'error' | 'security'; action?: string; description?: string; severity?: 'info' | 'warning' | 'error' | 'security'; user?: string }) => {
    const resolvedCompanyId = isRealSuperAdmin ? activeCompanyId : (currentUser?.companyId || activeCompanyId);
    const item: SystemLog = {
      id: Date.now() + Math.floor(Math.random() * 100),
      companyId: resolvedCompanyId,
      module: sData.module,
      logType: sData.logType || sData.severity || 'info',
      message: sData.message || sData.description || (sData.action ? `${sData.action}: ${sData.description || ''}` : 'System operation executed'),
      action: sData.action,
      description: sData.description,
      severity: sData.severity,
      user: sData.user,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19)
    };
    setSystemLogs(prev => {
      const updated = [item, ...prev].slice(0, 1000);
      erpStorage.saveSystemLogs(updated);
      return updated;
    });
  };

  // Strict Tenant Scoping: every company workspace sees ONLY its own data.
  // Super Admin platform oversight collections are separately exposed below only when isRealSuperAdmin is true.
  const tenantCompanyId = currentUser?.companyId || activeCompanyId;
  const scopedEmployees = React.useMemo(
    () => filterRecordsByCompany(employees, tenantCompanyId, false),
    [employees, tenantCompanyId]
  );
  const scopedEmployeeIds = React.useMemo(
    () => new Set(scopedEmployees.map(e => Number(e.id))),
    [scopedEmployees]
  );
  const scopedUsers = React.useMemo(
    () => filterRecordsByCompany(users, tenantCompanyId, false),
    [users, tenantCompanyId]
  );
  const scopedProjects = React.useMemo(
    () => filterRecordsByCompany(projects, tenantCompanyId, false),
    [projects, tenantCompanyId]
  );
  const scopedProjectIds = React.useMemo(
    () => new Set(scopedProjects.map(p => Number(p.id))),
    [scopedProjects]
  );
  const scopedDepartments = React.useMemo(
    () => filterRecordsByCompany(departments, tenantCompanyId, false),
    [departments, tenantCompanyId]
  );
  const scopedWarehouses = React.useMemo(
    () => filterRecordsByCompany(warehouses, tenantCompanyId, false),
    [warehouses, tenantCompanyId]
  );
  const scopedInventory = React.useMemo(
    () => filterRecordsByCompany(inventory, tenantCompanyId, false),
    [inventory, tenantCompanyId]
  );
  const scopedRequisitions = React.useMemo(
    () => filterRecordsByCompany(requisitions, tenantCompanyId, false),
    [requisitions, tenantCompanyId]
  );
  const scopedPurchaseOrders = React.useMemo(
    () => filterRecordsByCompany(purchaseOrders, tenantCompanyId, false),
    [purchaseOrders, tenantCompanyId]
  );
  const scopedContracts = React.useMemo(
    () => filterRecordsByCompany(contracts, tenantCompanyId, false),
    [contracts, tenantCompanyId]
  );
  const scopedContractIds = React.useMemo(
    () => new Set(scopedContracts.map(c => Number(c.id))),
    [scopedContracts]
  );
  const scopedPayrollRuns = React.useMemo(
    () => filterRecordsByCompany(payrollRuns, tenantCompanyId, false),
    [payrollRuns, tenantCompanyId]
  );
  const scopedPayslips = React.useMemo(
    () => filterRecordsByCompany(payslips, tenantCompanyId, false),
    [payslips, tenantCompanyId]
  );
  const scopedProjectBudgets = React.useMemo(
    () => filterChildRecordsByParentIds(projectBudgets, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [projectBudgets, tenantCompanyId, scopedProjectIds]
  );
  const scopedProjectSchedules = React.useMemo(
    () => filterChildRecordsByParentIds(projectSchedules, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [projectSchedules, tenantCompanyId, scopedProjectIds]
  );
  const scopedDelayLogs = React.useMemo(
    () => filterChildRecordsByParentIds(delayLogs, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [delayLogs, tenantCompanyId, scopedProjectIds]
  );
  const scopedDailyLogs = React.useMemo(
    () => filterChildRecordsByParentIds(dailyLogs, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [dailyLogs, tenantCompanyId, scopedProjectIds]
  );
  const scopedSafetyIncidents = React.useMemo(
    () => filterChildRecordsByParentIds(safetyIncidents, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [safetyIncidents, tenantCompanyId, scopedProjectIds]
  );
  const scopedRFIs = React.useMemo(
    () => filterChildRecordsByParentIds(rfis, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [rfis, tenantCompanyId, scopedProjectIds]
  );
  const scopedResourceTransfers = React.useMemo(
    () => filterChildRecordsByParentIds(resourceTransfers, tenantCompanyId, scopedProjectIds, r => r.fromProjectId, false),
    [resourceTransfers, tenantCompanyId, scopedProjectIds]
  );
  const scopedChangeOrders = React.useMemo(
    () => filterChildRecordsByParentIds(changeOrders, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [changeOrders, tenantCompanyId, scopedProjectIds]
  );
  const scopedDocuments = React.useMemo(
    () => filterChildRecordsByParentIds(documents, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [documents, tenantCompanyId, scopedProjectIds]
  );
  const scopedProjectActivities = React.useMemo(
    () => filterChildRecordsByParentIds(projectActivities, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [projectActivities, tenantCompanyId, scopedProjectIds]
  );
  const scopedCustomers = React.useMemo(
    () => filterRecordsByCompany(customers, tenantCompanyId, false),
    [customers, tenantCompanyId]
  );
  const scopedLabourBudgets = React.useMemo(
    () => filterChildRecordsByParentIds(labourBudgets, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [labourBudgets, tenantCompanyId, scopedProjectIds]
  );
  const scopedMaterialBudgets = React.useMemo(
    () => filterChildRecordsByParentIds(materialBudgets, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [materialBudgets, tenantCompanyId, scopedProjectIds]
  );
  const scopedMilestones = React.useMemo(
    () => filterChildRecordsByParentIds(milestones, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [milestones, tenantCompanyId, scopedProjectIds]
  );
  const scopedProjectTasks = React.useMemo(
    () => filterChildRecordsByParentIds(projectTasks, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [projectTasks, tenantCompanyId, scopedProjectIds]
  );
  const scopedProjectStaff = React.useMemo(
    () => filterChildRecordsByParentIds(projectStaff, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [projectStaff, tenantCompanyId, scopedProjectIds]
  );
  const scopedProjectStaffHistory = React.useMemo(
    () => filterChildRecordsByParentIds(projectStaffHistory, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [projectStaffHistory, tenantCompanyId, scopedProjectIds]
  );
  const scopedDelayNotes = React.useMemo(
    () => filterChildRecordsByParentIds(delayNotes, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [delayNotes, tenantCompanyId, scopedProjectIds]
  );
  const scopedQualityAssurance = React.useMemo(
    () => filterChildRecordsByParentIds(qualityAssurance, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [qualityAssurance, tenantCompanyId, scopedProjectIds]
  );
  const scopedProjectInvoices = React.useMemo(
    () => filterChildRecordsByParentIds(projectInvoices, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [projectInvoices, tenantCompanyId, scopedProjectIds]
  );
  const scopedDailySiteReports = React.useMemo(
    () => filterChildRecordsByParentIds(dailySiteReports, tenantCompanyId, scopedProjectIds, r => r.projectId, false),
    [dailySiteReports, tenantCompanyId, scopedProjectIds]
  );
  const scopedInventoryCategories = React.useMemo(
    () => filterRecordsByCompany(inventoryCategories, tenantCompanyId, false),
    [inventoryCategories, tenantCompanyId]
  );
  const scopedInventoryItemChanges = React.useMemo(
    () => filterRecordsByCompany(inventoryItemChanges, tenantCompanyId, false),
    [inventoryItemChanges, tenantCompanyId]
  );
  const scopedStockMovements = React.useMemo(
    () => filterRecordsByCompany(stockMovements, tenantCompanyId, false),
    [stockMovements, tenantCompanyId]
  );
  const scopedDispatchRequests = React.useMemo(
    () => filterRecordsByCompany(dispatchRequests, tenantCompanyId, false),
    [dispatchRequests, tenantCompanyId]
  );
  const scopedWaybills = React.useMemo(
    () => filterRecordsByCompany(waybills, tenantCompanyId, false),
    [waybills, tenantCompanyId]
  );
  const scopedSuppliers = React.useMemo(
    () => filterRecordsByCompany(suppliers, tenantCompanyId, false),
    [suppliers, tenantCompanyId]
  );
  const scopedGoodsReceivedNotes = React.useMemo(
    () => filterRecordsByCompany(goodsReceivedNotes, tenantCompanyId, false),
    [goodsReceivedNotes, tenantCompanyId]
  );
  const scopedAttendance = React.useMemo(
    () => filterChildRecordsByParentIds(attendance, tenantCompanyId, scopedEmployeeIds, r => r.employeeId, false),
    [attendance, tenantCompanyId, scopedEmployeeIds]
  );
  const scopedLeaves = React.useMemo(
    () => filterChildRecordsByParentIds(leaves, tenantCompanyId, scopedEmployeeIds, r => r.employeeId, false),
    [leaves, tenantCompanyId, scopedEmployeeIds]
  );
  const scopedLeaveBalances = React.useMemo(
    () => filterChildRecordsByParentIds(leaveBalances, tenantCompanyId, scopedEmployeeIds, r => r.employeeId, false),
    [leaveBalances, tenantCompanyId, scopedEmployeeIds]
  );
  const scopedJobVacancies = React.useMemo(
    () => filterRecordsByCompany(jobVacancies, tenantCompanyId, false),
    [jobVacancies, tenantCompanyId]
  );
  const scopedRecruitmentApplications = React.useMemo(
    () => filterRecordsByCompany(recruitmentApplications, tenantCompanyId, false),
    [recruitmentApplications, tenantCompanyId]
  );
  const scopedEmployeeArchives = React.useMemo(
    () => filterRecordsByCompany(employeeArchives, tenantCompanyId, false),
    [employeeArchives, tenantCompanyId]
  );
  const scopedEmployeeCustomFields = React.useMemo(
    () => filterRecordsByCompany(employeeCustomFields, tenantCompanyId, false),
    [employeeCustomFields, tenantCompanyId]
  );
  const scopedSalaryAdvances = React.useMemo(
    () => filterChildRecordsByParentIds(salaryAdvances, tenantCompanyId, scopedEmployeeIds, r => r.employeeId, false),
    [salaryAdvances, tenantCompanyId, scopedEmployeeIds]
  );
  const scopedEmployeeLoans = React.useMemo(
    () => filterChildRecordsByParentIds(employeeLoans, tenantCompanyId, scopedEmployeeIds, r => r.employeeId, false),
    [employeeLoans, tenantCompanyId, scopedEmployeeIds]
  );
  const scopedLoanPayments = React.useMemo(
    () => filterChildRecordsByParentIds(loanPayments, tenantCompanyId, scopedEmployeeIds, r => r.employeeId, false),
    [loanPayments, tenantCompanyId, scopedEmployeeIds]
  );
  const scopedLoanApprovalStages = React.useMemo(
    () => filterRecordsByCompany(loanApprovalStages, tenantCompanyId, false),
    [loanApprovalStages, tenantCompanyId]
  );
  const scopedLoanRoleAssignments = React.useMemo(
    () => filterRecordsByCompany(loanRoleAssignments, tenantCompanyId, false).filter(a => a.isActive),
    [loanRoleAssignments, tenantCompanyId]
  );
  const scopedStaffLoanApplications = React.useMemo(
    () => filterRecordsByCompany(staffLoanApplications, tenantCompanyId, false),
    [staffLoanApplications, tenantCompanyId]
  );
  const scopedMixDesigns = React.useMemo(
    () => filterRecordsByCompany(mixDesigns, tenantCompanyId, false),
    [mixDesigns, tenantCompanyId]
  );
  const scopedBatchRecords = React.useMemo(
    () => filterRecordsByCompany(batchRecords, tenantCompanyId, false),
    [batchRecords, tenantCompanyId]
  );
  const scopedQualityInspections = React.useMemo(
    () => filterRecordsByCompany(qualityInspections, tenantCompanyId, false),
    [qualityInspections, tenantCompanyId]
  );
  const scopedContractEvents = React.useMemo(
    () => filterChildRecordsByParentIds(contractEvents, tenantCompanyId, scopedContractIds, r => r.contractId, false),
    [contractEvents, tenantCompanyId, scopedContractIds]
  );
  const scopedChatMessages = React.useMemo(
    () => filterRecordsByCompany(chatMessages, tenantCompanyId, false),
    [chatMessages, tenantCompanyId]
  );
  const scopedChatGroups = React.useMemo(
    () => chatGroups.filter(g => g.isSystem || (g as any).companyId == null || Number((g as any).companyId) === Number(tenantCompanyId)),
    [chatGroups, tenantCompanyId]
  );
  const scopedAccountsLedger = React.useMemo(
    () => filterRecordsByCompany(accountsLedger, tenantCompanyId, false),
    [accountsLedger, tenantCompanyId]
  );
  const scopedPaymentVouchers = React.useMemo(
    () => filterRecordsByCompany(paymentVouchers, tenantCompanyId, false),
    [paymentVouchers, tenantCompanyId]
  );
  const scopedEquipment = React.useMemo(
    () => filterRecordsByCompany(equipment, tenantCompanyId, false),
    [equipment, tenantCompanyId]
  );
  const scopedVehicles = React.useMemo(
    () => filterRecordsByCompany(vehicles, tenantCompanyId, false),
    [vehicles, tenantCompanyId]
  );
  const scopedMaintenanceRecords = React.useMemo(
    () => filterRecordsByCompany(maintenanceRecords, tenantCompanyId, false),
    [maintenanceRecords, tenantCompanyId]
  );
  const scopedFuelConsumptions = React.useMemo(
    () => filterRecordsByCompany(fuelConsumptions, tenantCompanyId, false),
    [fuelConsumptions, tenantCompanyId]
  );
  const scopedSupplierInvoices = React.useMemo(
    () => filterRecordsByCompany(supplierInvoices, tenantCompanyId, false),
    [supplierInvoices, tenantCompanyId]
  );
  const scopedAuditLogs = React.useMemo(
    () => filterRecordsByCompany(auditLogs, tenantCompanyId, false),
    [auditLogs, tenantCompanyId]
  );
  const scopedSystemLogs = React.useMemo(
    () => filterRecordsByCompany(systemLogs, tenantCompanyId, false),
    [systemLogs, tenantCompanyId]
  );
  const scopedAuthLogs = React.useMemo(() => {
    if (!currentUser) return [];
    const emailLower = (currentUser.email || '').toLowerCase();
    return authLogs.filter(
      l =>
        Number(l.companyId) === Number(tenantCompanyId) &&
        ((l.userId && Number(l.userId) === Number(currentUser.id)) ||
          (l.userEmail && l.userEmail.toLowerCase() === emailLower))
    );
  }, [authLogs, currentUser, tenantCompanyId]);

  // Real per-company platform usage & onboarding metrics (aggregates only — zero private record contents exposed)
  const platformUsageByCompany = React.useMemo(() => {
    if (!isRealSuperAdmin) return [];
    const safeByteSize = (obj: unknown): number => {
      try {
        return new TextEncoder().encode(JSON.stringify(obj)).length;
      } catch {
        return 0;
      }
    };
    return companies.map(c => {
      const cid = Number(c.id);
      const cUsers = users.filter(u => Number(u.companyId) === cid);
      const cEmps = employees.filter(e => Number(e.companyId) === cid);
      const cProjs = projects.filter(p => Number(p.companyId) === cid);
      const cDocs = documents.filter(d => Number(d.companyId) === cid);
      const cReqs = requisitions.filter(r => Number(r.companyId) === cid);
      const cInv = inventory.filter(i => Number(i.companyId) === cid);
      const cPOs = purchaseOrders.filter(po => Number(po.companyId) === cid);
      const cContracts = contracts.filter(ct => Number(ct.companyId) === cid);
      const cLedger = accountsLedger.filter(l => Number(l.companyId) === cid);
      const recordCount =
        cUsers.length + cEmps.length + cProjs.length + cDocs.length + cReqs.length + cInv.length + cPOs.length + cContracts.length + cLedger.length;
      const estimatedStorageBytes =
        safeByteSize(c.logoPath || '') +
        safeByteSize(cUsers) +
        safeByteSize(cEmps) +
        safeByteSize(cProjs) +
        safeByteSize(cDocs) +
        safeByteSize(cReqs) +
        safeByteSize(cInv) +
        safeByteSize(cPOs) +
        safeByteSize(cContracts) +
        safeByteSize(cLedger);
      const hasAdminAccount = cUsers.some(
        u => ['Managing Director', 'Super Admin'].includes(normalizeRoleName(u.role)) && u.status === 'active'
      );
      return {
        companyId: cid,
        userCount: cUsers.length,
        employeeCount: cEmps.length,
        projectCount: cProjs.length,
        documentCount: cDocs.length,
        recordCount,
        estimatedStorageBytes,
        hasAdminAccount,
        hasLogo: Boolean(c.logoPath && c.logoPath.trim())
      };
    });
  }, [isRealSuperAdmin, companies, users, employees, projects, documents, requisitions, inventory, purchaseOrders, contracts, accountsLedger]);

  const activeCompanyAnnouncements = React.useMemo(() => {
    const now = Date.now();
    return platformAnnouncements.filter(a => {
      if (!a.isActive) return false;
      if (a.expiresAt && new Date(a.expiresAt).getTime() < now) return false;
      if (a.targetAudience === 'trial_only') return activeCompany?.trialStatus === 'active';
      if (a.targetAudience === 'active_only') return activeCompany?.isActive !== false && activeCompany?.trialStatus !== 'active';
      return true;
    });
  }, [platformAnnouncements, activeCompany]);

  const scopedSupportRequests = React.useMemo(() => {
    if (!tenantCompanyId) return [];
    return supportRequests.filter(r => Number(r.companyId) === Number(tenantCompanyId));
  }, [supportRequests, tenantCompanyId]);

  return (
    <ERPContext.Provider
      value={{
        companies: scopedCompanies,
        activeCompany,
        isRealSuperAdmin,
        setActiveCompanyId,
        updateCompany,
        superAdminUpdateCompany,
        superAdminCreateCompany,
        platformCompanies: isRealSuperAdmin ? companies.map(normalizeBrandCompany) : [],
        platformUsers: isRealSuperAdmin ? users : [],
        platformEmployees: isRealSuperAdmin ? employees : [],
        platformProjects: isRealSuperAdmin ? projects : [],
        platformAuditLogs: isRealSuperAdmin ? auditLogs : [],
        platformSystemLogs: isRealSuperAdmin ? systemLogs : [],
        platformAuthLogs: isRealSuperAdmin ? authLogs : [],
        platformUsageByCompany,
        platformAnnouncements,
        activeCompanyAnnouncements,
        createPlatformAnnouncement,
        togglePlatformAnnouncement,
        deletePlatformAnnouncement,
        supportRequests: scopedSupportRequests,
        platformSupportRequests: isRealSuperAdmin ? supportRequests : [],
        submitSupportRequest,
        updateSupportRequest,
        refreshPlatformData,
        users: scopedUsers,
        roles,
        modulePermissions,
        currentUser,
        effectivePermissions,
        isPasswordRecoveryMode,
        canAccessModule,
        canPerform,
        activeRole,
        setActiveRole,
        currentUserName,
        isImpersonating,
        loginAsEmployee,
        stopImpersonation,
        projects: scopedProjects,
        projectBudgets: scopedProjectBudgets,
        projectSchedules: scopedProjectSchedules,
        delayLogs: scopedDelayLogs,
        dailyLogs: scopedDailyLogs,
        safetyIncidents: scopedSafetyIncidents,
        rfis: scopedRFIs,
        resourceTransfers: scopedResourceTransfers,
        changeOrders: scopedChangeOrders,
        documents: scopedDocuments,
        projectActivities: scopedProjectActivities,
        addProject,
        updateProject,
        deleteProject,
        updateProjectProgress,
        addBudget,
        updateBudget,
        deleteBudget,
        addScheduleTask,
        updateScheduleTask,
        updateScheduleTaskFull,
        deleteScheduleTask,
        addDelayLog,
        addDailyLog,
        addSafetyIncident,
        addRFI,
        replyToRFI,
        resolveRFI,
        createResourceTransfer,
        updateResourceTransferStatus,
        addChangeOrder,
        addDocument,
        addProjectActivity,
        customers: scopedCustomers,
        addCustomer,
        labourBudgets: scopedLabourBudgets,
        addLabourBudget,
        updateLabourBudget,
        deleteLabourBudget,
        materialBudgets: scopedMaterialBudgets,
        addMaterialBudget,
        updateMaterialBudget,
        deleteMaterialBudget,
        milestones: scopedMilestones,
        addMilestone,
        updateMilestone,
        deleteMilestone,
        projectTasks: scopedProjectTasks,
        addProjectTask,
        updateProjectTask,
        deleteProjectTask,
        projectStaff: scopedProjectStaff,
        assignProjectStaff,
        removeProjectStaff,
        projectStaffHistory: scopedProjectStaffHistory,
        delayNotes: scopedDelayNotes,
        addDelayNote,
        updateDelayNote,
        deleteDelayNote,
        qualityAssurance: scopedQualityAssurance,
        addQualityAssurance,
        updateQualityAssurance,
        deleteQualityAssurance,
        projectInvoices: scopedProjectInvoices,
        addProjectInvoice,
        updateProjectInvoice,
        dailySiteReports: scopedDailySiteReports,
        addDailySiteReport,
        inventory: scopedInventory,
        addInventoryItem,
        updateInventoryItem,
        deleteInventoryItem,
        adjustStock,
        allocateStock,
        deallocateStock,
        dispatchAllocatedStock,
        inventoryCategories: scopedInventoryCategories,
        addInventoryCategory,
        updateInventoryCategory,
        deleteInventoryCategory,
        inventoryItemChanges: scopedInventoryItemChanges,
        warehouses: scopedWarehouses,
        addWarehouse,
        updateWarehouse,
        deleteWarehouse,
        stockMovements: scopedStockMovements,
        recordStockMovement,
        transferStock,
        receiveStock,
        issueStock,
        requisitions: scopedRequisitions,
        createRequisition,
        updateRequisitionStatus,
        flagRequisitionForClarification,
        provideRequisitionClarification,
        addRequisitionMessage,
        dispatchRequests: scopedDispatchRequests,
        createDispatchRequest,
        executeDispatch,
        waybills: scopedWaybills,
        createWaybill,
        markWaybillDelivered,
        suppliers: scopedSuppliers,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        purchaseOrders: scopedPurchaseOrders,
        createPurchaseOrder,
        updatePOStatus,
        addPOMessage,
        submitPOToAccounts,
        reviewPOByAccounts,
        goodsReceivedNotes: scopedGoodsReceivedNotes,
        createGRN,
        employees: scopedEmployees,
        departments: scopedDepartments,
        attendance: scopedAttendance,
        leaves: scopedLeaves,
        leaveBalances: scopedLeaveBalances,
        jobVacancies: scopedJobVacancies,
        recruitmentApplications: scopedRecruitmentApplications,
        employeeArchives: scopedEmployeeArchives,
        employeeCustomFields: scopedEmployeeCustomFields,
        disabledColumns,
        salaryAdvances: scopedSalaryAdvances,
        employeeLoans: scopedEmployeeLoans,
        loanPayments: scopedLoanPayments,
        loanApprovalStages: scopedLoanApprovalStages,
        loanRoleAssignments: scopedLoanRoleAssignments,
        staffLoanApplications: scopedStaffLoanApplications,
        assignLoanApprovalRole,
        revokeLoanApprovalRole,
        saveLoanApprovalStages,
        submitStaffLoanApplication,
        approveStaffLoanStage,
        requestStaffLoanInfo,
        submitStaffLoanInfoResponse,
        rejectStaffLoanApplication,
        cancelStaffLoanApplication,
        addEmployee,
        updateEmployee,
        archiveEmployee,
        restoreEmployee,
        deleteEmployeePermanently,
        toggleDisabledColumn,
        addCustomField,
        addDepartment,
        updateDepartment,
        deleteDepartment,
        assignDepartmentHead,
        clockIn,
        clockOut,
        recordManualAttendance,
        requestAttendanceCorrection,
        decideAttendanceCorrection,
        createLeaveRequest,
        decideLeaveRequest,
        cancelLeaveRequest,
        createJobVacancy,
        updateJobVacancy,
        createRecruitmentApplication,
        updateApplicationStage,
        hireCandidate,
        requestSalaryAdvance,
        decideSalaryAdvance,
        approveSalaryAdvanceStage,
        requestSalaryAdvanceInfo,
        submitSalaryAdvanceInfoResponse,
        rejectSalaryAdvance,
        createEmployeeLoan,
        markLoanInstallmentPaid,
        recordLoanPayment,
        payrollRuns: scopedPayrollRuns,
        payslips: scopedPayslips,
        processPayrollMonth,
        finalizePayrollRun,
        reopenPayrollRun,
        markPayrollPaid,
        importPayrollCSV,
        updatePayslipComponents,
        bulkUpdatePayslipComponents,
        sendPayslipToEmployee,
        bulkSendPayslips,
        mixDesigns: scopedMixDesigns,
        batchRecords: scopedBatchRecords,
        qualityInspections: scopedQualityInspections,
        addMixDesign,
        dispatchBatchTicket,
        recordQualityInspection,
        contracts: scopedContracts,
        contractEvents: scopedContractEvents,
        addContract,
        addContractEvent,
        chatMessages: scopedChatMessages,
        chatGroups: scopedChatGroups,
        onlineChatUsers,
        typingByChannel,
        chatRealtimeStatus,
        sendMessage,
        editChatMessage,
        deleteChatMessage,
        toggleChatReaction,
        toggleStarChatMessage,
        togglePinChatMessage,
        forwardChatMessages,
        voteChatPoll,
        clearChannelMessages,
        markChannelMessagesRead,
        createChatGroup,
        updateChatGroup,
        leaveChatGroup,
        broadcastTyping,
        setChatPresenceChannel,
        accountsLedger: scopedAccountsLedger,
        paymentVouchers: scopedPaymentVouchers,
        createPaymentVoucher,
        reviewPaymentVoucher,
        approvePaymentVoucher,
        recordPaymentVoucherDisbursement,
        rejectPaymentVoucher,
        cancelPaymentVoucher,
        attachPaymentVoucherDocument,
        updateDocument,
        deleteDocument,
        equipment: scopedEquipment,
        vehicles: scopedVehicles,
        maintenanceRecords: scopedMaintenanceRecords,
        fuelConsumptions: scopedFuelConsumptions,
        addEquipment,
        updateEquipment,
        deleteEquipment,
        addVehicle,
        updateVehicle,
        deleteVehicle,
        addMaintenanceRecord,
        updateMaintenanceRecord,
        addFuelConsumption,
        auditLogs: scopedAuditLogs,
        systemLogs: scopedSystemLogs,
        addAuditLog,
        addSystemLog,
        refreshAuditLogs,
        supabaseUser,
        supabaseSession,
        authLoading,
        signInWithSupabase,
        signUpWithSupabase,
        signOutWithSupabase,
        sendPasswordResetEmail,
        completePasswordReset,
        createOrLinkUserAccount,
        updateUserRoleAndStatus,
        saveUserModulePermissions,
        resetUserModulePermissions,
        updateRoleDefinition,
        supplierInvoices: scopedSupplierInvoices,
        addSupplierInvoice,
        updateSupplierInvoice,
        createIndividualPayrollEntry,
        companyLeavePolicy,
        updateCompanyLeavePolicy,
        setEmployeeCustomEntitlement,
        authLogs: scopedAuthLogs,
        recordAuthEvent,
        refreshAuthLogs,
        registerCompanyWorkspace,
        provisionEmployeeAccount,
        updateEmployeeLoginStatus,
        revokeEmployeeLoginAccess,
        bulkImportInventory,
        bulkImportEmployees,
        bulkImportSuppliers,
        bulkImportProjects,
        payrollStructure,
        updatePayrollStructure,
        mandatoryRequisitionOffices,
        updateMandatoryRequisitionOffices,
        mandatoryLoanOffices,
        updateMandatoryLoanOffices
      }}
    >
      {children}
    </ERPContext.Provider>
  );
};

export const useERP = () => {
  const context = useContext(ERPContext);
  if (!context) {
    throw new Error('useERP must be used within an ERPProvider');
  }
  return context;
};
