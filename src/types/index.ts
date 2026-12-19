export type UserRole = 
  | 'Super Admin'
  | 'Managing Director'
  | 'Project Manager'
  | 'Finance Manager'
  | 'HR Manager'
  | 'Procurement Officer'
  | 'Site Engineer'
  | 'Site Quantity Surveyor'
  | 'Storekeeper'
  | 'Accountant'
  | 'Department Head'
  | 'Staff';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'export'
  | 'manage';

export type ModuleKey =
  | 'dashboard'
  | 'assistant'
  | 'projects'
  | 'requisitions'
  | 'inventory'
  | 'procurement'
  | 'rmc'
  | 'equipment'
  | 'hr'
  | 'payroll'
  | 'contracts'
  | 'accounting'
  | 'documents'
  | 'workflow'
  | 'chat'
  | 'audit_logs'
  | 'portals'
  | 'settings'
  | 'users'
  | 'roles';

export interface ModuleActionPermissions {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  approve: boolean;
  export: boolean;
  manage: boolean;
}

export interface Company {
  id: number;
  name: string;
  code: string;
  currency: string;
  themeColor: string;
  logoPath?: string;
  address: string;
  taxNumber: string;
  phone: string;
  email: string;
  website?: string;
  isActive?: boolean;
  createdAt?: string;
  // Trial & Subscription
  trialStatus?: 'active' | 'expired' | 'converted';
  trialStartDate?: string;
  trialEndDate?: string;
  subscriptionPlan?: string;
  contactPerson?: string;
  country?: string;
  industry?: string;
}

export interface User {
  id: number;
  companyId: number;
  authUserId?: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  employeeId?: number;
  status: 'active' | 'inactive' | 'locked';
  avatar?: string;
  lastLogin?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface RoleDefinition {
  id: number;
  name: UserRole;
  description: string;
  department: string;
  privilegeLevel: 'Executive' | 'Management' | 'Operational' | 'Standard';
  moduleKeys: string[];
  permissions?: Record<string, ModuleActionPermissions>;
}

export interface ModuleAccessPermission {
  id?: number;
  companyId: number;
  userId: number;
  moduleKey: string;
  hasAccess: boolean;
  canView?: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canApprove?: boolean;
  canExport?: boolean;
  canManage?: boolean;
}

export interface ERPNotification {
  id: number;
  title: string;
  message: string;
  category: 'requisition' | 'inventory' | 'project' | 'payroll' | 'procurement' | 'system';
  timestamp: string;
  read: boolean;
  link?: string;
}

export interface Employee {
  id: number;
  code: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  designation?: string;
  role: UserRole;
  salary: number;
  hireDate: string;
  status: 'Active' | 'On Leave' | 'Archived' | 'Terminated';
  profilePicture?: string;
  nin?: string;
  tin?: string;
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
  pfa?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  qualifications?: string[];
  certifications?: string[];
  customFieldValues?: Record<string, string>;
  createdAt?: string;
  companyId?: number;
  // Login Account Provisioning (Admin-controlled)
  hasLoginAccount?: boolean;
  loginStatus?: 'Pending Activation' | 'Active' | 'Suspended' | 'Deactivated';
  loginUsername?: string;
  loginEmail?: string;
  loginRole?: UserRole;
  lastLoginAt?: string;
  accountCreatedAt?: string;
  tempPassword?: string;
}

export interface Department {
  id: number;
  name: string;
  companyId?: number;
  headEmployeeId?: number;
  headName?: string;
  headTitle?: string;
  roles: string[];
  description?: string;
}

export interface ProjectBudget {
  companyId?: number;
  id: number;
  projectId: number;
  budgetName: string;
  category: 'Materials' | 'Labour' | 'Subcontract' | 'Equipment' | 'Overhead';
  unitOfMeasure: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  supplier?: string;
  notes?: string;
  status: 'pending' | 'approved' | 'actual';
  scheduleTaskId?: number;
  scheduleTaskName?: string;
  linkedTaskId?: number;
  linkedTaskTitle?: string;
}

export interface ProjectLabourBudget {
  companyId?: number;
  id: number;
  projectId: number;
  taskName: string;
  labourType: string;
  quantity: number;
  unitRate: number;
  totalCost: number;
  notes?: string;
  createdAt?: string;
}

export interface ProjectMaterialBudget {
  companyId?: number;
  id: number;
  projectId: number;
  materialName: string;
  category: string;
  unit: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  supplier?: string;
  createdAt?: string;
}

export interface ProjectMilestone {
  companyId?: number;
  id: number;
  projectId: number;
  name: string;
  dueDate: string;
  status: 'pending' | 'completed';
  progressPercent?: number;
  notes?: string;
  createdAt?: string;
}

export interface ProjectTask {
  companyId?: number;
  id: number;
  projectId: number;
  title: string;
  description?: string;
  assignedTo: string;
  assignedToId?: number;
  startDate?: string;
  dueDate: string;
  status: 'pending' | 'in_progress' | 'completed';
  priority?: 'Low' | 'Medium' | 'High' | 'Critical';
  progressPercent?: number;
  createdAt?: string;
}

export interface ProjectStaffAssignment {
  companyId?: number;
  id: number;
  projectId: number;
  employeeId: number;
  employeeName: string;
  role: string;
  assignedDate: string;
  status: 'Active' | 'Relieved' | 'Transferred';
}

export interface ProjectStaffHistory {
  companyId?: number;
  id: number;
  projectId: number;
  employeeId: number;
  employeeName: string;
  action: 'Assigned' | 'Promoted' | 'Reassigned' | 'Removed';
  role: string;
  changedAt: string;
}

export interface ProjectDelayNote {
  companyId?: number;
  id: number;
  projectId: number;
  logDate: string;
  issueSummary: string;
  impact?: string;
  actionTaken?: string;
  status: 'open' | 'monitoring' | 'resolved';
  createdAt?: string;
}

export interface ProjectQualityAssurance {
  companyId?: number;
  id: number;
  projectId: number;
  inspectionDate: string;
  inspector: string;
  inspectionScope: string;
  result: 'Passed' | 'Failed' | 'Conditional Pass' | 'Rework Required';
  defectsFound?: string;
  correctiveAction?: string;
  remarks?: string;
  createdAt?: string;
}

export interface ProjectInvoice {
  companyId?: number;
  id: number;
  projectId: number;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  description?: string;
}

export interface Customer {
  companyId?: number;
  id: number;
  customerCode: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address?: string;
  balance: number;
  status: 'active' | 'inactive';
}

export interface DailySiteReport {
  companyId?: number;
  id: number;
  projectId: number;
  reportDate: string;
  summary: string;
  engineer: string;
  createdAt?: string;
}

export interface ProjectScheduleTask {
  companyId?: number;
  id: number;
  projectId: number;
  taskName: string;
  startDate: string;
  endDate: string;
  status: 'planned' | 'in_progress' | 'completed' | 'on_hold';
  progressPercent: number;
  assignedTo?: string;
  notes?: string;
}

export interface ProjectDelayLog {
  companyId?: number;
  id: number;
  projectId: number;
  scheduleId?: number;
  delayDate: string;
  delayDays: number;
  reason: string;
  details?: string;
}

export interface ProjectDailyLog {
  companyId?: number;
  id: number;
  projectId: number;
  logDate: string;
  weather: string;
  completedWork: string;
  manpower: string;
  equipment: string;
  safetyNote?: string;
  workersOnSite: number;
  safetyIncident: boolean;
  loggedBy: string;
}

export interface ProjectSafetyIncident {
  companyId?: number;
  id: number;
  projectId: number;
  incidentDate: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  description: string;
  actionTaken: string;
  status: 'Open' | 'Investigating' | 'Resolved';
}

export interface ProjectRFIReply {
  id: number;
  fromName: string;
  fromEmail: string;
  role: string;
  message: string;
  sentAt: string;
  isResolution?: boolean;
}

export interface ProjectRFI {
  companyId?: number;
  id: number;
  projectId: number;
  rfiNumber?: string;
  subject: string;
  submittedBy: string;
  fromEmail?: string;
  assignedTo: string;
  toEmail?: string;
  ccEmails?: string[];
  drawingRef?: string;
  priority?: 'Normal' | 'Urgent' | 'Critical';
  dueDate?: string;
  body?: string;
  status: 'Open' | 'Under Review' | 'Resolved';
  date: string;
  resolution?: string;
  replies?: ProjectRFIReply[];
}

export interface ResourceTransferApprovalStep {
  id: number;
  action: 'Created' | 'Approved' | 'In Transit' | 'Completed' | 'Rejected';
  actorName: string;
  actorRole: string;
  comments?: string;
  timestamp: string;
}

export interface ResourceTransferRequisition {
  companyId?: number;
  id: number;
  transferNo: string;
  resourceCategory: 'Staff' | 'Consultant' | 'Property';
  resourceId?: number;
  resourceName: string;
  resourceIdentifier?: string;
  consultantCompany?: string;
  consultantSpecialty?: string;
  propertyCondition?: 'Excellent' | 'Good' | 'Fair' | 'Needs Maintenance';
  fromProjectId: number;
  fromProjectName: string;
  fromLocation?: string;
  toProjectId?: number;
  toProjectName: string;
  toLocation?: string;
  transferType: 'Permanent' | 'Temporary';
  effectiveDate: string;
  expectedReturnDate?: string;
  justification: string;
  priority: 'Normal' | 'High' | 'Urgent';
  requestedBy: string;
  requestedDate: string;
  status: 'Pending Approval' | 'Approved' | 'In Transit' | 'Completed' | 'Rejected';
  approvedBy?: string;
  approvalDate?: string;
  rejectionReason?: string;
  handoverNotes?: string;
  approvalHistory?: ResourceTransferApprovalStep[];
}

export interface ProjectChangeOrder {
  companyId?: number;
  id: number;
  projectId: number;
  title: string;
  description: string;
  amount: number;
  status: 'Proposed' | 'Approved' | 'Rejected';
  requestedDate: string;
}

export interface ProjectDocument {
  companyId?: number;
  id: number;
  projectId?: number;
  projectName?: string;
  title: string;
  fileName: string;
  category: 'Architectural' | 'Structural' | 'Contract' | 'Permit' | 'Site Photo' | 'Invoice' | 'Safety' | 'Staff' | 'General' | 'Technical Drawing' | 'Compliance / Permit' | 'Specification' | 'Financial / Invoicing' | 'HR / Identification' | 'Legal & Contract' | 'Quality & Testing' | string;
  uploadDate: string;
  size: string;
  fileType?: string;
  fileData?: string;
  uploadedBy?: string;
  relatedType?: 'Project' | 'Employee' | 'Contract' | 'PurchaseOrder' | 'Equipment' | 'Supplier' | 'General' | string;
  relatedId?: number;
  relatedName?: string;
  sourceModule?: 'Projects' | 'Contracts' | 'Procurement' | 'Fleet & Plant' | 'HR' | 'Accounting' | 'General' | string;
  referenceNumber?: string;
  confidentiality?: 'Standard' | 'Confidential' | 'Strictly Legal';
  version?: string;
  status?: 'Draft' | 'Under Review' | 'Approved' | 'Archived';
  description?: string;
  contractStage?: string;
}

export type ERPDocument = ProjectDocument;

export interface ProjectActivity {
  companyId?: number;
  id: number;
  projectId: number;
  timestamp: string;
  user: string;
  role: string;
  activityType: 'Progress Update' | 'BOQ Change' | 'Daily Log' | 'RFI' | 'Milestone' | 'Safety' | 'Document' | 'Project Created' | 'Project Updated' | 'Procurement' | 'Resource Transfer';
  description: string;
}

export interface Project {
  id: number;
  projectNumber: string;
  name: string;
  clientId: number;
  clientName: string;
  clientContactPerson?: string;
  clientEmail?: string;
  clientPhone?: string;
  clientAddress?: string;
  consultant?: string;
  projectType?: string;
  description?: string;
  contractValue: number;
  budget: number;
  spent: number;
  contractDate?: string;
  startDate: string;
  endDate: string;
  expectedCompletionDate?: string;
  actualCompletionDate?: string;
  siteLocation: string;
  location?: string;
  progressPercent: number;
  status: 'planned' | 'in_progress' | 'completed' | 'on_hold' | 'cancelled';
  manager: string;
  assignedEngineers?: string[];
  companyId?: number;
  createdAt?: string;
}

export interface InventoryCategory {
  companyId?: number;
  id: number;
  name: string;
  description?: string;
  itemCount?: number;
  createdAt?: string;
}

export interface Warehouse {
  id: number;
  companyId?: number;
  code: string;
  name: string;
  location: string;
  storeKeeperId?: number;
  storeKeeperName: string;
  phone?: string;
  capacity?: string;
  status: 'active' | 'inactive';
  itemCount?: number;
  totalValuation?: number;
  createdAt?: string;
}

export interface InventoryItem {
  id: number;
  companyId?: number;
  itemCode: string;
  name: string;
  categoryId: number;
  categoryName: string;
  unit: string;
  supplierId?: number;
  supplierName?: string;
  supplierContact?: string;
  supplierPhone?: string;
  supplierEmail?: string;
  supplierAddress?: string;
  costPrice: number;
  sellingPrice: number;
  openingStock?: number;
  currentStock: number;
  allocatedStock?: number;
  freeStock?: number;
  minLevel: number;
  reorderLevel?: number;
  warehouseId?: number;
  warehouseLocation: string;
  status?: 'active' | 'low_stock' | 'out_of_stock' | 'archived';
  description?: string;
  createdAt?: string;
}

export interface InventoryItemChange {
  companyId?: number;
  id: number;
  itemId: number;
  itemCode: string;
  itemName: string;
  changeReason: string;
  beforeData: string;
  afterData: string;
  changedBy?: string;
  changedAt: string;
}

export interface StockMovement {
  companyId?: number;
  id: number;
  referenceNumber: string;
  movementType: 'receipt' | 'issue' | 'transfer' | 'adjustment' | 'return';
  itemId: number;
  itemCode: string;
  itemName: string;
  quantity: number;
  unit: string;
  source: string;
  destination: string;
  destinationType?: 'project' | 'site' | 'warehouse' | 'department' | 'employee';
  recipientName?: string;
  employeeId?: number;
  department?: string;
  warehouseId?: number;
  warehouseName: string;
  targetWarehouseId?: number;
  targetWarehouseName?: string;
  projectId?: number;
  projectName?: string;
  performedBy: string;
  movementDate: string;
  reason: string;
  relatedDocumentType?: 'GRN' | 'Requisition' | 'Waybill' | 'PhysicalAudit' | 'Manual';
  relatedDocumentRef?: string;
  status: 'completed' | 'pending' | 'cancelled';
  notes?: string;
  createdAt: string;
}

export interface RequisitionItem {
  id?: number;
  requisitionId?: number;
  inventoryItemId?: number;
  itemCode?: string;
  itemName: string;
  itemType?: 'material' | 'service' | 'equipment' | 'other';
  description?: string;
  unit: string;
  quantityRequired: number;
  quantityInStock?: number;
  quantityToPurchase?: number;
  quantityApproved?: number;
  quantityDispatched?: number;
  price?: number;
  value?: number;
  isCustomItem?: boolean;
  status?: 'pending' | 'approved' | 'partially_dispatched' | 'dispatched' | 'rejected';
}

export interface RequisitionDispatchRequest {
  id: number;
  requisitionId: number;
  requisitionNo: string;
  requisitionItemId?: number;
  companyId: number;
  inventoryItemId: number;
  itemCode: string;
  itemName: string;
  quantity: number;
  unit: string;
  sourceWarehouseId: number;
  sourceWarehouseName: string;
  destinationProjectId: number;
  destinationProjectName: string;
  status: 'pending' | 'approved' | 'rejected' | 'dispatched';
  requestedAt: string;
  requestedBy: string;
  decidedAt?: string;
  decidedBy?: string;
  dispatchNotes?: string;
}

export interface RequisitionApprovalStep {
  id: number;
  level: string;
  action: 'Created' | 'Submitted' | 'Approved' | 'Flagged for Clarification' | 'Clarification Provided' | 'Partially Approved' | 'Rejected' | 'Dispatched' | 'Cancelled';
  actorName: string;
  actorRole: string;
  comments?: string;
  timestamp: string;
}

export interface RequisitionMessage {
  id: number;
  requisitionId: number;
  userName: string;
  role: string;
  message: string;
  createdAt: string;
  isSystemEvent?: boolean;
}

export interface RequisitionApprover {
  id: number;
  name: string;
  role: string;
  email?: string;
}

export interface Requisition {
  id: number;
  requisitionNo: string;
  companyId?: number;
  projectId: number;
  projectName: string;
  requestedBy: string;
  department: string;
  requisitionDate: string;
  priority: 'Normal' | 'High' | 'Urgent';
  status: 'Draft' | 'Pending Review' | 'Flagged for Clarification' | 'Approved' | 'Partially Approved' | 'Ready for Dispatch' | 'Dispatched' | 'Delivered' | 'Rejected' | 'Cancelled';
  title: string;
  trade?: string;
  supplier?: string;
  supplierAddress?: string;
  description?: string;
  items: RequisitionItem[];
  totalEstimatedAmount?: number;
  approvedBy?: string;
  approvalDate?: string;
  rejectionReason?: string;
  flagReason?: string;
  flaggedBy?: string;
  flaggedDate?: string;
  approverIds?: number[];
  approvers?: RequisitionApprover[];
  chatChannelId?: string;
  attachments?: { name: string; size?: string; type?: string; data?: string }[];
  dispatchNote?: string;
  docReference?: string;
  revisionNumber?: string;
  requiredByDate?: string;
  justification?: string;
  supplierContact?: string;
  supplierPhone?: string;
  approvalStage?: 'Requested By' | 'Departmental Head' | 'Stock Control' | 'Finance Review' | 'Approved By' | 'Completed' | 'Rejected' | 'Clarification';
  stageSignatures?: { stage: string; actorName: string; actorRole: string; action: string; date: string; comments?: string; }[];
  remarks?: string;
  purchaseOrderId?: number;
  purchaseOrderNo?: string;
  messages?: RequisitionMessage[];
  approvalHistory?: RequisitionApprovalStep[];
}

export interface WaybillItem {
  itemId: number;
  itemCode: string;
  itemName: string;
  unit: string;
  quantityDispatched: number;
  quantityReceived?: number;
  condition?: 'Good' | 'Damaged' | 'Missing';
  notes?: string;
}

export interface Waybill {
  companyId?: number;
  id: number;
  waybillNumber: string;
  waybillNo?: string;
  gatePassNo?: string;
  itemName?: string;
  itemCode?: string;
  quantity?: number;
  unit?: string;
  destinationProject?: string;
  sourceWarehouse?: string;
  recipientName?: string;
  requisitionId?: number;
  requisitionNo?: string;
  dispatchRequestId?: number;
  projectId: number;
  projectName: string;
  sourceWarehouseId: number;
  sourceWarehouseName: string;
  destinationSite: string;
  carrierName: string;
  vehicleNumber: string;
  driverPhone?: string;
  dispatchedBy: string;
  dispatchDate: string;
  receivedBy?: string;
  receivedDate?: string;
  status: 'Prepared' | 'In Transit' | 'Delivered' | 'Discrepancy Reported';
  items: WaybillItem[];
  notes?: string;
  createdAt: string;
}

export interface Supplier {
  companyId?: number;
  id: number;
  supplierCode: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  category: string;
  balance: number;
  taxId?: string;
  bankDetails?: string;
  paymentTerms?: string;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface PurchaseOrderItem {
  id?: number;
  inventoryItemId?: number;
  itemCode?: string;
  description: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  discountPercent?: number;
  taxPercent?: number;
  total: number;
  quantityReceived?: number;
  quantityRemaining?: number;
}

export interface PurchaseOrder {
  id: number;
  companyId?: number;
  poNumber: string;
  supplierId: number;
  supplierName: string;
  supplierAddress?: string;
  supplierPhone?: string;
  projectId?: number;
  projectName?: string;
  warehouseId?: number;
  warehouseName?: string;
  orderDate: string;
  expectedDelivery: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'partially_received' | 'received' | 'rejected' | 'cancelled';
  subtotal?: number;
  discountTotal?: number;
  discountAmount?: number;
  taxTotal?: number;
  taxAmount?: number;
  totalAmount: number;
  paymentTerms: string;
  deliveryAddress?: string;
  approvedBy?: string;
  approvalDate?: string;
  rejectionReason?: string;
  notes?: string;
  requisitionId?: number;
  requisitionNo?: string;
  approvalHistory?: Array<{
    id: number;
    action: string;
    actorName: string;
    actorRole: string;
    comments?: string;
    timestamp: string;
  }>;
  messages?: Array<{
    id: number;
    userName: string;
    role: string;
    message: string;
    createdAt: string;
  }>;
  items: PurchaseOrderItem[];
  // Purchase category (procurement goods vs vendor services / maintenance & repairs)
  purchaseType?: 'procurement' | 'vendor_service';
  serviceCategory?: string;
  // Accounts Department review, verification & payment authorization workflow
  // Note: PO approval or receipt is NEVER treated as proof of payment.
  accountsStatus?: 'not_submitted' | 'pending_accounts_review' | 'accounts_verified' | 'accounts_authorized' | 'accounts_rejected' | 'info_requested';
  accountsSubmittedBy?: string;
  accountsSubmittedAt?: string;
  accountsReviewedBy?: string;
  accountsReviewedAt?: string;
  accountsReviewNotes?: string;
  accountsAuthorizedBy?: string;
  accountsAuthorizedAt?: string;
  // Derived exclusively from recorded Paid Payment Vouchers
  paymentStatus?: 'unpaid' | 'partially_paid' | 'paid';
  totalPaidAmount?: number;
  createdAt?: string;
}

export interface GRNItem {
  id: number;
  inventoryItemId?: number;
  itemCode?: string;
  description: string;
  unit: string;
  quantityOrdered: number;
  quantityPreviouslyReceived: number;
  quantityReceived: number;
  quantityAccepted: number;
  quantityRejected: number;
  rejectionReason?: string;
  unitPrice: number;
  lineTotal: number;
}

export interface GoodsReceivedNote {
  companyId?: number;
  id: number;
  grnNumber: string;
  purchaseOrderId: number;
  poNumber: string;
  supplierId: number;
  supplierName: string;
  warehouseId: number;
  warehouseName: string;
  receivedDate: string;
  receivedBy: string;
  inspectedBy?: string;
  vendorDeliveryNote?: string;
  waybillRef?: string;
  vehicleNumber?: string;
  status: 'draft' | 'inspected_received' | 'partially_accepted' | 'rejected';
  qcInspectionStatus: 'Passed' | 'Passed with Conditions' | 'Failed';
  remarks?: string;
  items: GRNItem[];
  totalReceivedValue: number;
  totalValueReceived?: number;
  createdAt: string;
}

export type DedicatedLoanApprovalRole =
  | 'Loan Approval Administrator'
  | 'Loan Eligibility Reviewer'
  | 'Loan Finance Approver'
  | 'Loan Executive Approver';

export interface LoanRoleAssignment {
  id: number;
  companyId?: number;
  userId: number;
  userName: string;
  userEmail?: string;
  userSystemRole?: string;
  loanRole: DedicatedLoanApprovalRole;
  assignedBy: string;
  assignedByUserId?: number;
  assignedAt: string;
  isActive: boolean;
}

export interface SalaryAdvance {
  id: number;
  companyId?: number;
  advanceNo?: string;
  employeeId: number;
  employeeName: string;
  applicantUserId?: number;
  amount: number;
  reason: string;
  requestDate: string;
  status: 'Pending' | 'In Review' | 'Info Requested' | 'Approved' | 'Rejected';
  deductionMonth: string;
  currentStageOrder?: number;
  currentStageName?: string;
  currentApproverRole?: string;
  currentApproverUserId?: number;
  totalStages?: number;
  infoRequestNote?: string;
  infoResponseNote?: string;
  rejectionReason?: string;
  rejectedByUserId?: number;
  rejectedByName?: string;
  finalApprovedBy?: string;
  finalApprovedAt?: string;
  approvalHistory?: LoanApprovalHistoryEntry[];
  updatedAt?: string;
}

export interface LoanPaymentRecord {
  companyId?: number;
  id: string;
  loanId?: number;
  advanceId?: number;
  type: 'loan_repayment' | 'advance_recovery';
  employeeId: number;
  employeeName: string;
  paymentDate: string;
  amount: number;
  paymentMethod: 'Payroll Deduction' | 'Bank Transfer' | 'Direct Bank Transfer' | 'Cash Deposit' | 'Direct Salary Recovery' | 'Cheque';
  referenceNumber: string;
  remainingBalanceAfter: number;
  recordedBy: string;
  notes?: string;
  createdAt: string;
}

export interface EmployeeLoan {
  id: number;
  companyId?: number;
  employeeId: number;
  employeeName: string;
  totalAmount: number;
  monthlyDeduction: number;
  repaidAmount: number;
  status: 'Active' | 'Settled';
  startDate: string;
  loanApplicationId?: number;
  applicationNo?: string;
  purpose?: string;
  repaymentMonths?: number;
  approvedBy?: string;
  approvedAt?: string;
  paymentHistory?: LoanPaymentRecord[];
}

export interface LoanApprovalStage {
  id: number;
  companyId?: number;
  stageOrder: number;
  stageName: string;
  approverRole: UserRole | string;
  approverUserId?: number;
  approverName?: string;
  minAmount?: number;
  maxAmount?: number;
  isActive: boolean;
  requiresComment?: boolean;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoanSupportingDocument {
  id: string;
  name: string;
  size: string;
  type: string;
  data?: string;
  documentVaultId?: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface LoanApprovalHistoryEntry {
  id: number;
  stageOrder: number;
  stageName: string;
  action: 'Submitted' | 'Approved' | 'Rejected' | 'Info Requested' | 'Info Provided' | 'Final Approved' | 'Cancelled';
  actorUserId?: number;
  actorName: string;
  actorRole: string;
  comments?: string;
  timestamp: string;
}

export type StaffLoanApplicationStatus =
  | 'Submitted'
  | 'In Review'
  | 'Info Requested'
  | 'Approved'
  | 'Rejected'
  | 'Cancelled';

export interface StaffLoanApplication {
  id: number;
  companyId?: number;
  applicationNo: string;
  employeeId: number;
  employeeCode?: string;
  employeeName: string;
  department?: string;
  applicantUserId?: number;
  requestedAmount: number;
  purpose: string;
  repaymentMonths: number;
  monthlyInstallment: number;
  proposedStartDate: string;
  status: StaffLoanApplicationStatus;
  currentStageOrder?: number;
  currentStageName?: string;
  currentApproverRole?: string;
  currentApproverUserId?: number;
  totalStages: number;
  attachments: LoanSupportingDocument[];
  approvalHistory: LoanApprovalHistoryEntry[];
  infoRequestNote?: string;
  infoResponseNote?: string;
  linkedLoanId?: number;
  finalApprovedBy?: string;
  finalApprovedAt?: string;
  rejectionReason?: string;
  rejectedByUserId?: number;
  rejectedByName?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PayrollCalculationItem {
  id: string;
  name: string;
  category: 'earning' | 'deduction';
  percentage: number;
  basedOn: 'basic' | 'gross';
  description?: string;
  isActive: boolean;
  isSystem?: boolean;
}

export interface PayrollCalculationStructure {
  id: string;
  name: string;
  items: PayrollCalculationItem[];
  updatedAt: string;
  updatedBy?: string;
}

export interface PayslipItemBreakdown {
  itemId: string;
  name: string;
  category: 'earning' | 'deduction';
  percentage: number;
  basedOn: 'basic' | 'gross';
  amount: number;
  isCustom?: boolean;
  isFixed?: boolean;
}

export interface PayrollRun {
  id: number;
  companyId?: number;
  monthYear: string;
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  employeeCount: number;
  processedDate: string;
  status: 'Draft' | 'Finalized' | 'Paid';
}

export interface Payslip {
  id: number;
  companyId?: number;
  payrollRunId: number;
  employeeId: number;
  employeeName: string;
  employeeCode: string;
  department: string;
  basicSalary: number;
  allowances: number;
  grossPay: number;
  tax: number;
  pension: number;
  loanDeduction: number;
  totalDeductions: number;
  netPay: number;
  sentToPortal: boolean;
  sentAt?: string;
  sentBy?: string;
  deliveryEmail?: string;
  itemBreakdown?: PayslipItemBreakdown[];
  notes?: string;
  lastEditedAt?: string;
  lastEditedBy?: string;
}

export interface AttendanceRecord {
  companyId?: number;
  id: number;
  employeeId: number;
  employeeName: string;
  employeeCode: string;
  department: string;
  attendanceDate: string;
  checkIn?: string;
  checkOut?: string;
  status: 'present' | 'absent' | 'late' | 'on_leave';
  hoursWorked?: number;
  correctionRequested?: boolean;
  correctionReason?: string;
  correctionStatus?: 'Pending' | 'Approved' | 'Rejected';
  notes?: string;
  createdAt?: string;
}

export interface LeaveRequest {
  companyId?: number;
  id: number;
  employeeId: number;
  employeeName: string;
  employeeCode: string;
  department: string;
  leaveType: 'Annual Leave' | 'Sick Leave' | 'Maternity / Paternity' | 'Compassionate' | 'Casual' | 'Study / Examination' | 'Unpaid Leave';
  startDate: string;
  endDate: string;
  daysCount: number;
  paidDays?: number;
  unpaidDays?: number;
  leaveYear?: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
  approvedBy?: string;
  approvalDate?: string;
  rejectionReason?: string;
  comments?: string;
  createdAt: string;
}

export interface LeaveBalance {
  companyId?: number;
  employeeId: number;
  leaveYear?: number;
  leaveUnit?: 'calendar_days' | 'working_days';
  annualAllocated: number;
  annualUsed: number;
  annualRemaining: number;
  annualApprovedPaidTaken?: number;
  annualPendingRequested?: number;
  unpaidLeaveDays?: number;
  isCustomEntitlement?: boolean;
  customEntitlementDays?: number;
  entitlementNotes?: string;
  sickAllocated: number;
  sickUsed: number;
  sickRemaining: number;
  casualAllocated: number;
  casualUsed: number;
  casualRemaining: number;
}

export interface CompanyLeavePolicy {
  companyId: number;
  leaveYear: number;
  defaultAnnualDays: number;
  leaveUnit: 'calendar_days' | 'working_days';
  allowUnpaidOverflow: boolean;
  requireApprovalForUnpaid: boolean;
}

export interface RecruitmentApplication {
  companyId?: number;
  id: number;
  applicantName: string;
  email: string;
  phone: string;
  position: string;
  department: string;
  experienceYears: number;
  status: 'applied' | 'screening' | 'interview' | 'hired' | 'rejected';
  appliedDate: string;
  resumeFileName?: string;
  interviewDate?: string;
  interviewer?: string;
  rating?: number;
  notes?: string;
  rejectionReason?: string;
  createdAt?: string;
}

export interface JobVacancy {
  companyId?: number;
  id: number;
  title: string;
  department: string;
  openings: number;
  experienceLevel: string;
  employmentType: 'Full-Time' | 'Contract' | 'Site-Based';
  location: string;
  salaryRange: string;
  status: 'Active' | 'Closed' | 'Draft';
  postedDate: string;
  closingDate: string;
  description: string;
}

export interface EmployeeArchiveRecord {
  id: number;
  companyId: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  department: string;
  position: string;
  reason: string;
  employeeData: string;
  deletedAt: string;
  archivedBy: string;
}

export interface EmployeeCustomField {
  companyId?: number;
  id: number;
  fieldName: string;
  fieldLabel: string;
  fieldType: 'text' | 'number' | 'date' | 'select';
}

export interface RmcMixDesign {
  companyId?: number;
  id: number;
  code: string;
  grade: string;
  slumpTarget: string;
  cementKg: number;
  waterLitres: number;
  fineAggregateKg: number;
  coarseAggregateKg: number;
  admixtureLitres: number;
  target28DayStrength: string;
}

export interface RmcBatchRecord {
  companyId?: number;
  id: number;
  ticketNo: string;
  mixDesignCode: string;
  truckNo: string;
  volumeCuM: number;
  clientProject: string;
  batchTime: string;
  slumpMeasured: string;
  status: 'Dispatched' | 'Poured' | 'Tested';
}

export interface RmcQualityInspection {
  companyId?: number;
  id: number;
  batchTicketNo: string;
  inspectionDate: string;
  slumpMm: number;
  cylinder7DayStrength: string;
  cylinder28DayStrength: string;
  passed: boolean;
  notes: string;
}

export type ContractLifecycleStage = 
  | 'Tendering & Bidding'
  | 'Evaluation & Award'
  | 'Execution & Administration'
  | 'Variations & Claims'
  | 'Completion & Closeout';

export interface ContractRequiredDocumentConfig {
  id: string;
  stage: ContractLifecycleStage;
  category: string;
  title: string;
  isRequired: boolean;
  description: string;
}

export interface ContractAdminContract {
  id: number;
  companyId?: number;
  contractNumber: string;
  title: string;
  clientName: string;
  contractorName?: string;
  procurementRoute: string;
  status: 'opportunity' | 'tendering' | 'under_evaluation' | 'awarded' | 'active' | 'completed' | 'unsuccessful' | 'cancelled';
  currentStage?: ContractLifecycleStage;
  estimatedValue: number;
  awardedValue: number;
  bidDeadline?: string;
  awardDate?: string;
  commencementDate?: string;
  completionDate?: string;
  description?: string;
  documentCount?: number;
}

export interface ContractAdminEvent {
  companyId?: number;
  id: number;
  contractId: number;
  eventType: 'Instruction' | 'Variation' | 'Extension of Time' | 'Payment Application' | 'Certificate' | 'Claim' | 'Lifecycle Milestone';
  stage?: ContractLifecycleStage;
  eventDate: string;
  notes: string;
  supportingDocumentId?: number;
  supportingDocumentName?: string;
}

export interface ChatReplyRef {
  id: number;
  sender: string;
  message: string;
  attachmentName?: string;
  messageType?: 'text' | 'image' | 'file' | 'voice' | 'poll' | 'system';
}

export interface ChatPollOption {
  id: string;
  text: string;
  votes: string[];
}

export interface ChatPoll {
  question: string;
  allowMultiple: boolean;
  options: ChatPollOption[];
}

export interface ChatReadReceipt {
  name: string;
  readAt: string;
}

export interface ChatMessage {
  id: number;
  companyId?: number;
  channelId?: string;
  sender: string;
  senderId?: number;
  role: string;
  message: string;
  timestamp: string;
  createdAtIso?: string;
  isSelf?: boolean;
  avatar?: string;
  messageType?: 'text' | 'image' | 'file' | 'voice' | 'poll' | 'system';
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: string;
  attachmentData?: string;
  voiceDuration?: number;
  voiceWaveform?: number[];
  replyTo?: ChatReplyRef | null;
  reactions?: Record<string, string[]>;
  isEdited?: boolean;
  editedAt?: string;
  deletedForEveryone?: boolean;
  deletedFor?: string[];
  isForwarded?: boolean;
  forwardedFrom?: string;
  starredBy?: string[];
  isPinned?: boolean;
  pinnedBy?: string;
  pinnedAt?: string;
  status?: 'sending' | 'sent' | 'delivered' | 'read';
  deliveredTo?: string[];
  readBy?: ChatReadReceipt[];
  poll?: ChatPoll | null;
  mentions?: string[];
}

export interface ChatGroup {
  id: string;
  companyId?: number;
  name: string;
  description: string;
  type: 'channel' | 'group';
  members: string[];
  admins: string[];
  avatarColor?: string;
  createdBy: string;
  createdAt: string;
  isSystem?: boolean;
}

export interface ChatUserPrefs {
  pinnedChats: string[];
  mutedChats: string[];
  archivedChats: string[];
  manualUnread: string[];
  lastReadByChannel: Record<string, number>;
  draftsByChannel: Record<string, string>;
}

export interface ChatPresenceUser {
  key: string;
  userId?: number;
  name: string;
  role: string;
  activeChannelId?: string;
  onlineAt: string;
}

export interface AccountLedgerEntry {
  companyId?: number;
  id: number;
  accountCode: string;
  name: string;
  type: 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';
  balance: number;
}

export interface Equipment {
  companyId?: number;
  id: number;
  equipmentCode: string;
  name: string;
  type: 'Excavator' | 'Tower Crane' | 'Bulldozer' | 'Concrete Pump' | 'Motor Grader' | 'Batch Plant' | 'Compactor / Roller' | 'Generator' | 'General Plant';
  status: 'available' | 'in_use' | 'maintenance' | 'breakdown';
  projectId?: number;
  projectName?: string;
  operatorName?: string;
  hourlyRate?: number;
  serialNumber?: string;
  purchaseDate?: string;
  createdAt?: string;
}

export interface Vehicle {
  companyId?: number;
  id: number;
  vehicleCode: string;
  plateNumber: string;
  model: string;
  type: 'Transit Mixer Truck' | 'Tipper / Dump Truck' | 'Flatbed Lowbed' | 'Site Pickup 4x4' | 'Water Tanker' | 'Personnel Van';
  status: 'active' | 'in_service' | 'grounded';
  driverName?: string;
  currentOdometer?: number;
  fuelCapacityLiters?: number;
  lastServiceDate?: string;
  createdAt?: string;
}

export interface MaintenanceRecord {
  id: number;
  companyId?: number;
  assetType: 'Equipment' | 'Vehicle';
  assetId: number;
  assetName: string;
  assetCode: string;
  maintenanceDate: string;
  description: string;
  cost: number;
  performedBy: string;
  partsReplaced?: string;
  nextServiceDate?: string;
  status: 'completed' | 'scheduled' | 'in_progress';
  supplierId?: number;
  vendorName?: string;
  invoiceReference?: string;
  paymentStatus?: 'unpaid' | 'partially_paid' | 'paid';
  totalPaidAmount?: number;
  createdAt?: string;
}

export interface FuelConsumption {
  companyId?: number;
  id: number;
  assetType?: 'Vehicle' | 'Equipment';
  assetId?: number;
  assetCode?: string;
  assetName?: string;
  equipmentCategory?: 'Vehicle' | 'Generator' | 'Tractor' | 'Excavator' | 'Water Pump' | 'Heavy Machinery' | 'Other Plant' | string;
  vehicleId?: number;
  vehicleCode?: string;
  plateNumber?: string;
  fuelDate: string;
  fuelTime?: string;
  fuelType?: 'Diesel (AGO)' | 'Petrol (PMS)' | 'Heavy Fuel Oil' | 'Engine Oil / Lubricant' | string;
  liters: number;
  unit?: string;
  cost: number;
  currency?: string;
  odometerKm?: number;
  meterType?: 'operating_hours' | 'odometer_km' | 'none';
  meterReading?: number;
  driverName?: string;
  recordedBy?: string;
  fuelStation?: string;
  supplierOrSource?: string;
  projectId?: number;
  projectName?: string;
  receiptNumber?: string;
  notes?: string;
  createdAt?: string;
}

export interface SupplierInvoice {
  companyId?: number;
  id: number;
  invoiceNumber: string;
  supplierId: number;
  supplierName: string;
  invoiceDate: string;
  dueDate?: string;
  amount: number;
  currency: string;
  purchaseOrderId?: number;
  poNumber?: string;
  goodsReceivedNoteId?: number;
  grnNumber?: string;
  status: 'Pending Verification' | 'Matched' | 'Under Query' | 'Approved for Payment' | 'Paid';
  uploadedBy: string;
  uploadDate: string;
  fileName?: string;
  fileSize?: string;
  fileType?: string;
  fileData?: string;
  documentVaultId?: number;
  notes?: string;
  isDuplicateWarning?: boolean;
  verifiedMatch?: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  companyId?: number;
  userId?: number;
  userName: string;
  userRole: string;
  action: string;
  module: string;
  details: string;
  ipAddress?: string;
  createdAt: string;
}

export interface SystemLog {
  id: number;
  companyId?: number;
  logType: 'info' | 'warning' | 'error' | 'security';
  module: string;
  message: string;
  action?: string;
  description?: string;
  severity?: 'info' | 'warning' | 'error' | 'security';
  user?: string;
  createdAt: string;
}

export type AuthEventType = 
  | 'successful_login' 
  | 'failed_login' 
  | 'logout' 
  | 'session_expired' 
  | 'admin_terminated';

export interface AuthSessionLog {
  id: number;
  companyId?: number;
  userId?: number;
  userEmail?: string;
  userName?: string;
  userRole?: string;
  eventType: AuthEventType;
  timestamp: string;
  sessionId: string;
  ipAddress: string;
  deviceInfo: string;
  failureReason?: string;
  status: 'Success' | 'Failed' | 'Terminated' | 'Expired';
  notes?: string;
}

export type PaymentVoucherType = 'procurement' | 'vendor_service';

export type PaymentVoucherStatus =
  | 'Prepared'
  | 'Under Review'
  | 'Approved'
  | 'Paid'
  | 'Rejected'
  | 'Cancelled';

export type PaymentVoucherMethod =
  | 'Bank Transfer'
  | 'Cheque'
  | 'Cash'
  | 'Online Banking / NIP'
  | 'Corporate Card'
  | 'Letter of Credit';

export interface PaymentVoucherAttachment {
  id: string;
  name: string;
  size: string;
  type: string;
  category?: 'Invoice' | 'Receipt' | 'Delivery Note' | 'Service Report' | 'Payment Proof' | 'Supporting Document';
  data?: string;
  documentVaultId?: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface PaymentVoucherAuditStep {
  id: number;
  action: 'Prepared' | 'Submitted for Review' | 'Reviewed & Verified' | 'Approved' | 'Payment Recorded' | 'Rejected' | 'Cancelled' | 'Document Attached';
  actorName: string;
  actorRole: string;
  comments?: string;
  timestamp: string;
}

export interface PaymentVoucher {
  id: number;
  companyId?: number;
  voucherNumber: string;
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
  currency: string;
  voucherDate: string;
  paymentDate?: string;
  paymentMethod: PaymentVoucherMethod | string;
  referenceNumber?: string;
  status: PaymentVoucherStatus;
  preparedBy: string;
  preparedByRole?: string;
  preparedAt: string;
  reviewedBy?: string;
  reviewedByRole?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  approvedBy?: string;
  approvedByRole?: string;
  approvedAt?: string;
  approvalNotes?: string;
  paidBy?: string;
  paidByRole?: string;
  paidAt?: string;
  paymentNotes?: string;
  rejectionReason?: string;
  attachments: PaymentVoucherAttachment[];
  auditTrail: PaymentVoucherAuditStep[];
  createdAt: string;
  updatedAt?: string;
}

export interface PlatformAnnouncement {
  id: number;
  title: string;
  message: string;
  severity: 'info' | 'maintenance' | 'warning' | 'critical';
  targetAudience: 'all_companies' | 'active_only' | 'trial_only';
  isActive: boolean;
  publishedAt: string;
  expiresAt?: string;
  createdBy: string;
}

export interface SupportRequest {
  id: number;
  companyId: number;
  companyName: string;
  submittedByUserId?: number;
  submittedByName: string;
  submittedByEmail: string;
  subject: string;
  category: 'technical' | 'billing' | 'onboarding' | 'security' | 'general';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  message: string;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}


