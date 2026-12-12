import { erpStorage } from './erpStorage';
import { normalizeRoleName } from './rbacService';
import type {
  DedicatedLoanApprovalRole,
  Employee,
  EmployeeLoan,
  LoanApprovalHistoryEntry,
  LoanApprovalStage,
  LoanRoleAssignment,
  LoanSupportingDocument,
  ModuleActionPermissions,
  SalaryAdvance,
  StaffLoanApplication,
  User
} from '../types';

export const ALLOWED_SUPPORTING_FILE_EXTENSIONS = [
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv'
];

export const MAX_SUPPORTING_FILE_BYTES = 8 * 1024 * 1024; // 8 MB

export const DEDICATED_LOAN_APPROVAL_ROLES: {
  role: DedicatedLoanApprovalRole;
  label: string;
  description: string;
  isDelegationAdmin?: boolean;
}[] = [
  {
    role: 'Loan Approval Administrator',
    label: 'Loan Approval Administrator (Appointed Delegate)',
    description: 'Appointed by Super Admin to grant/revoke dedicated loan approval roles and configure approval chains.',
    isDelegationAdmin: true
  },
  {
    role: 'Loan Eligibility Reviewer',
    label: 'Loan Eligibility Reviewer (Stage 1)',
    description: 'Reviews applicant tenure, active employment status, existing obligations, and supporting documents.'
  },
  {
    role: 'Loan Finance Approver',
    label: 'Loan Finance Approver (Stage 2)',
    description: 'Verifies payroll deduction affordability, salary coverage ratio, and company cashflow availability.'
  },
  {
    role: 'Loan Executive Approver',
    label: 'Loan Executive Approver (Final Stage)',
    description: 'Provides final executive sign-off on high-value loan and advance requests.'
  }
];

const DEDICATED_ROLE_SET = new Set<string>(DEDICATED_LOAN_APPROVAL_ROLES.map(r => r.role));

export function isDedicatedLoanRole(roleName?: string): boolean {
  return Boolean(roleName && DEDICATED_ROLE_SET.has(roleName.trim()));
}

export function validateSupportingFile(file: { name: string; size: number; type?: string }): { valid: boolean; error?: string } {
  const safeName = (file.name || '').trim();
  if (!safeName) return { valid: false, error: 'File name is required.' };
  const lower = safeName.toLowerCase();
  const hasAllowedExt = ALLOWED_SUPPORTING_FILE_EXTENSIONS.some(ext => lower.endsWith(ext));
  if (!hasAllowedExt) {
    return {
      valid: false,
      error: `Unsupported file format. Allowed formats: ${ALLOWED_SUPPORTING_FILE_EXTENSIONS.join(', ')}`
    };
  }
  if (file.type && (file.type.includes('svg') || file.type.includes('html') || file.type.includes('javascript'))) {
    return { valid: false, error: 'Executable or scriptable file types are not permitted.' };
  }
  if (file.size > MAX_SUPPORTING_FILE_BYTES) {
    return { valid: false, error: 'File exceeds the 8 MB maximum upload size.' };
  }
  return { valid: true };
}

export function isSafeDataOrHttpUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (/^data:(application\/pdf|image\/(png|jpeg|jpg|webp)|application\/vnd\.|application\/msword|text\/csv);base64,/i.test(trimmed)) {
    return true;
  }
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/uploads/')) {
    return true;
  }
  return false;
}

const nowTimestamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

export const DEFAULT_LOAN_APPROVAL_STAGES: LoanApprovalStage[] = [
  {
    id: 1,
    companyId: 1,
    stageOrder: 1,
    stageName: 'HR Manager Review',
    approverRole: 'HR Manager',
    minAmount: 0,
    isActive: true,
    requiresComment: false,
    description: 'Compulsory loan & advance sign-off from HR Manager.'
  },
  {
    id: 2,
    companyId: 1,
    stageOrder: 2,
    stageName: 'Finance Manager Review',
    approverRole: 'Finance Manager',
    minAmount: 0,
    isActive: true,
    requiresComment: false,
    description: 'Compulsory loan & advance sign-off from Finance Manager.'
  }
];

function normalizeStageRole(roleName: string): string {
  const trimmed = (roleName || '').trim();
  if (isDedicatedLoanRole(trimmed)) return trimmed;
  return normalizeRoleName(trimmed);
}

export const loanWorkflowService = {
  // -------------------------------------------------------------------------
  // Dedicated Loan Approval Role Assignments (Super Admin & Appointed Staff)
  // -------------------------------------------------------------------------
  getRoleAssignments(companyId?: number): LoanRoleAssignment[] {
    const all = erpStorage.getLoanRoleAssignments();
    return companyId
      ? all.filter(a => a.isActive && (!a.companyId || Number(a.companyId) === Number(companyId)))
      : all.filter(a => a.isActive);
  },

  getUserLoanRoles(userId?: number, companyId?: number): DedicatedLoanApprovalRole[] {
    if (!userId) return [];
    const assignments = this.getRoleAssignments(companyId);
    return Array.from(
      new Set(
        assignments
          .filter(a => a.isActive && Number(a.userId) === Number(userId))
          .map(a => a.loanRole)
      )
    );
  },

  /**
   * Only Super Admin and staff explicitly appointed as 'Loan Approval Administrator'
   * by the Super Admin (or an appointed Loan Approval Administrator) may grant/revoke
   * dedicated loan approval roles or configure loan approval stages.
   */
  canManageLoanRoles(actor: { userId?: number; role: string; companyId?: number }): boolean {
    const norm = normalizeRoleName(actor.role);
    if (norm === 'Super Admin') return true;
    if (!actor.userId) return false;
    const assignedRoles = this.getUserLoanRoles(actor.userId, actor.companyId);
    return assignedRoles.includes('Loan Approval Administrator');
  },

  assignLoanRole(params: {
    companyId: number;
    targetUser: User;
    loanRole: DedicatedLoanApprovalRole;
    actorUserId?: number;
    actorName: string;
    actorRole: string;
  }): { success: boolean; assignment?: LoanRoleAssignment; error?: string } {
    if (!this.canManageLoanRoles({ userId: params.actorUserId, role: params.actorRole, companyId: params.companyId })) {
      return {
        success: false,
        error: 'Permission denied: Only the Super Admin or a Super Admin-appointed Loan Approval Administrator can assign dedicated loan approval roles.'
      };
    }

    if (!params.targetUser || !params.targetUser.id) {
      return { success: false, error: 'Please select a valid staff account.' };
    }

    if (!isDedicatedLoanRole(params.loanRole)) {
      return { success: false, error: 'Invalid dedicated loan approval role selected.' };
    }

    const existing = erpStorage.getLoanRoleAssignments();
    const alreadyAssigned = existing.find(
      a =>
        a.isActive &&
        Number(a.userId) === Number(params.targetUser.id) &&
        a.loanRole === params.loanRole &&
        (!a.companyId || Number(a.companyId) === Number(params.companyId))
    );
    if (alreadyAssigned) {
      return {
        success: false,
        error: `${params.targetUser.name} already holds the "${params.loanRole}" role.`
      };
    }

    const newAssignment: LoanRoleAssignment = {
      id: Date.now(),
      companyId: params.companyId,
      userId: params.targetUser.id,
      userName: params.targetUser.name,
      userEmail: params.targetUser.email,
      userSystemRole: params.targetUser.role,
      loanRole: params.loanRole,
      assignedBy: params.actorName,
      assignedByUserId: params.actorUserId,
      assignedAt: nowTimestamp(),
      isActive: true
    };

    const updated = [newAssignment, ...existing];
    erpStorage.saveLoanRoleAssignments(updated);
    return { success: true, assignment: newAssignment };
  },

  revokeLoanRole(params: {
    assignmentId: number;
    companyId: number;
    actorUserId?: number;
    actorRole: string;
  }): { success: boolean; revoked?: LoanRoleAssignment; error?: string } {
    if (!this.canManageLoanRoles({ userId: params.actorUserId, role: params.actorRole, companyId: params.companyId })) {
      return {
        success: false,
        error: 'Permission denied: Only the Super Admin or an appointed Loan Approval Administrator can revoke dedicated loan approval roles.'
      };
    }

    const existing = erpStorage.getLoanRoleAssignments();
    const target = existing.find(a => a.id === params.assignmentId);
    if (!target) {
      return { success: false, error: 'Role assignment record not found.' };
    }

    const updated = existing.filter(a => a.id !== params.assignmentId);
    erpStorage.saveLoanRoleAssignments(updated);
    return { success: true, revoked: target };
  },

  // -------------------------------------------------------------------------
  // Approval Stages Configuration
  // -------------------------------------------------------------------------
  getStages(companyId?: number): LoanApprovalStage[] {
    const all = erpStorage.getLoanApprovalStages();
    const scoped = companyId
      ? all.filter(s => !s.companyId || Number(s.companyId) === Number(companyId))
      : all;
    return [...scoped].sort((a, b) => a.stageOrder - b.stageOrder);
  },

  canConfigureStages(
    role: string,
    _effectivePermissions?: Record<string, ModuleActionPermissions>,
    userId?: number,
    companyId?: number
  ): boolean {
    return this.canManageLoanRoles({ userId, role, companyId });
  },

  saveStages(
    stages: LoanApprovalStage[],
    companyId: number,
    actorRole: string,
    effectivePermissions?: Record<string, ModuleActionPermissions>,
    actorUserId?: number
  ): { success: boolean; stages?: LoanApprovalStage[]; error?: string } {
    if (!this.canConfigureStages(actorRole, effectivePermissions, actorUserId, companyId)) {
      return {
        success: false,
        error: 'Permission denied: Only the Super Admin or an appointed Loan Approval Administrator can configure loan approval stages.'
      };
    }
    const activeCount = stages.filter(s => s.isActive).length;
    if (activeCount === 0) {
      return { success: false, error: 'At least one active approval stage is required.' };
    }

    const sanitized: LoanApprovalStage[] = stages
      .sort((a, b) => a.stageOrder - b.stageOrder)
      .map((s, idx) => ({
        ...s,
        id: s.id || Date.now() + idx,
        companyId: s.companyId || companyId,
        stageOrder: idx + 1,
        stageName: s.stageName.trim() || `Stage ${idx + 1}`,
        approverRole: normalizeStageRole(s.approverRole),
        minAmount: Math.max(0, Number(s.minAmount || 0)),
        maxAmount: s.maxAmount !== undefined && s.maxAmount !== null && Number(s.maxAmount) > 0 ? Number(s.maxAmount) : undefined,
        updatedAt: nowTimestamp()
      }));

    const existing = erpStorage.getLoanApprovalStages();
    const otherCompanies = existing.filter(s => s.companyId && Number(s.companyId) !== Number(companyId));
    const merged = [...otherCompanies, ...sanitized];
    erpStorage.saveLoanApprovalStages(merged);
    return { success: true, stages: sanitized };
  },

  getApplicableStages(amount: number, companyId?: number): LoanApprovalStage[] {
    const stages = this.getStages(companyId).filter(s => s.isActive);
    const matching = stages.filter(s => {
      const minOk = amount >= (s.minAmount || 0);
      const maxOk = s.maxAmount === undefined || s.maxAmount === null || amount <= s.maxAmount;
      return minOk && maxOk;
    });
    if (matching.length > 0) return matching;
    return stages.length > 0 ? [stages[0]] : [DEFAULT_LOAN_APPROVAL_STAGES[0]];
  },

  // Shared authorization check used by both Staff Loans and Salary Advances
  canActorActOnStage(
    stageTarget: {
      companyId?: number;
      currentApproverRole?: string;
      currentApproverUserId?: number;
    },
    actor: { userId?: number; role: string; companyId?: number; effectivePermissions?: Record<string, ModuleActionPermissions> }
  ): boolean {
    const normRole = normalizeRoleName(actor.role);
    if (normRole === 'Super Admin') return true;

    const targetCompanyId = stageTarget.companyId || actor.companyId;
    const requiredRole = (stageTarget.currentApproverRole || '').trim();

    // If a specific named user is locked to this stage
    if (stageTarget.currentApproverUserId && actor.userId) {
      return Number(stageTarget.currentApproverUserId) === Number(actor.userId);
    }

    // If stage uses a dedicated loan approval role, strictly require that assigned dedicated role
    if (isDedicatedLoanRole(requiredRole)) {
      if (!actor.userId) return false;
      const userLoanRoles = this.getUserLoanRoles(actor.userId, targetCompanyId);
      return userLoanRoles.includes(requiredRole as DedicatedLoanApprovalRole);
    }

    // Fallback for stages configured with corporate roles or mandatory approver offices
    if (requiredRole && normalizeRoleName(requiredRole) === normRole) {
      return true;
    }

    // Also match employee position/role/department against custom mandatory loan approver offices
    if (requiredRole && actor.userId) {
      const userRecord = erpStorage.getUsers().find(u => Number(u.id) === Number(actor.userId));
      const empRecord = erpStorage.getEmployees().find(
        e =>
          (userRecord?.employeeId && Number(e.id) === Number(userRecord.employeeId)) ||
          (userRecord?.email && e.email?.toLowerCase() === userRecord.email.toLowerCase())
      );
      if (empRecord) {
        const reqLower = requiredRole.toLowerCase();
        const empPos = (empRecord.position || '').toLowerCase();
        const empRole = (empRecord.role || '').toLowerCase();
        const empDept = (empRecord.department || '').toLowerCase();
        if (
          empPos === reqLower ||
          empRole === reqLower ||
          empPos.includes(reqLower) ||
          empRole.includes(reqLower) ||
          empDept === reqLower
        ) {
          return true;
        }
      }
    }

    return false;
  },

  canReapproveRejected(
    record: {
      status?: string;
      companyId?: number;
      currentApproverRole?: string;
      currentApproverUserId?: number;
      rejectedByUserId?: number;
      rejectedByName?: string;
      approvalHistory?: LoanApprovalHistoryEntry[];
    },
    actor: {
      userId?: number;
      actorName?: string;
      role: string;
      companyId?: number;
      effectivePermissions?: Record<string, ModuleActionPermissions>;
    }
  ): boolean {
    if (!record || record.status !== 'Rejected') return false;
    if (normalizeRoleName(actor.role) === 'Super Admin') return true;

    const history = record.approvalHistory || [];
    let lastRejectedEntry: LoanApprovalHistoryEntry | undefined;
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].action === 'Rejected') {
        lastRejectedEntry = history[i];
        break;
      }
    }

    const rejectorUserId = record.rejectedByUserId ?? lastRejectedEntry?.actorUserId;
    const rejectorName = record.rejectedByName ?? lastRejectedEntry?.actorName;

    if (rejectorUserId && actor.userId) {
      return Number(rejectorUserId) === Number(actor.userId);
    }
    if (rejectorName && actor.actorName) {
      return rejectorName.trim().toLowerCase() === actor.actorName.trim().toLowerCase();
    }

    return this.canActorActOnStage(record, actor);
  },

  canUserActOnApplication(
    app: StaffLoanApplication,
    actor: { userId?: number; actorName?: string; role: string; companyId?: number; effectivePermissions?: Record<string, ModuleActionPermissions> }
  ): boolean {
    if (!app || !['Submitted', 'In Review'].includes(app.status)) return false;
    return this.canActorActOnStage(app, actor);
  },

  canUserApproveApplication(
    app: StaffLoanApplication,
    actor: { userId?: number; actorName?: string; role: string; companyId?: number; effectivePermissions?: Record<string, ModuleActionPermissions> }
  ): boolean {
    if (!app) return false;
    if (app.status === 'Rejected') {
      return this.canReapproveRejected(app, actor);
    }
    return this.canUserActOnApplication(app, actor);
  },

  canUserActOnAdvance(
    adv: SalaryAdvance,
    actor: { userId?: number; actorName?: string; role: string; companyId?: number; effectivePermissions?: Record<string, ModuleActionPermissions> }
  ): boolean {
    if (!adv || !['Pending', 'In Review'].includes(adv.status)) return false;

    // Legacy advance records without explicit stage routing default to first active stage
    if (!adv.currentApproverRole && !adv.currentApproverUserId) {
      const firstStage = this.getApplicableStages(adv.amount, adv.companyId || actor.companyId)[0];
      return this.canActorActOnStage(
        {
          companyId: adv.companyId || actor.companyId,
          currentApproverRole: firstStage?.approverRole || 'Loan Eligibility Reviewer',
          currentApproverUserId: firstStage?.approverUserId
        },
        actor
      );
    }

    return this.canActorActOnStage(adv, actor);
  },

  canUserApproveAdvance(
    adv: SalaryAdvance,
    actor: { userId?: number; actorName?: string; role: string; companyId?: number; effectivePermissions?: Record<string, ModuleActionPermissions> }
  ): boolean {
    if (!adv) return false;
    if (adv.status === 'Rejected') {
      return this.canReapproveRejected(adv, actor);
    }
    return this.canUserActOnAdvance(adv, actor);
  },

  // -------------------------------------------------------------------------
  // Staff Loan Applications Workflow
  // -------------------------------------------------------------------------
  getApplications(companyId?: number): StaffLoanApplication[] {
    const all = erpStorage.getStaffLoanApplications();
    return companyId
      ? all.filter(a => !a.companyId || Number(a.companyId) === Number(companyId))
      : all;
  },

  submitLoanApplication(params: {
    companyId: number;
    employee: Employee;
    applicantUser?: User | null;
    requestedAmount: number;
    purpose: string;
    repaymentMonths: number;
    proposedStartDate: string;
    attachments?: LoanSupportingDocument[];
    actorName: string;
    actorRole: string;
  }): { success: boolean; application?: StaffLoanApplication; error?: string } {
    const amount = Number(params.requestedAmount);
    const months = Math.round(Number(params.repaymentMonths));
    const purpose = (params.purpose || '').trim();

    if (!params.employee || !params.employee.id) {
      return { success: false, error: 'A valid active employee profile is required to apply for a staff loan.' };
    }
    if (params.employee.status && !['Active', 'active', 'On Leave'].includes(params.employee.status)) {
      return { success: false, error: 'Only active employees can submit a staff loan application.' };
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return { success: false, error: 'Requested loan amount must be greater than zero.' };
    }
    if (!Number.isFinite(months) || months < 1 || months > 120) {
      return { success: false, error: 'Repayment period must be between 1 and 120 months.' };
    }
    if (purpose.length < 5) {
      return { success: false, error: 'Please provide a clear loan purpose (at least 5 characters).' };
    }
    if (!params.proposedStartDate) {
      return { success: false, error: 'Proposed repayment start date is required.' };
    }

    const applicableStages = this.getApplicableStages(amount, params.companyId);
    const firstStage = applicableStages[0];
    const monthlyInstallment = Math.ceil((amount / months) * 100) / 100;

    const existing = erpStorage.getStaffLoanApplications();
    const year = new Date().getFullYear();
    const nextSeq = existing.length + 1;
    let applicationNo = `LN-${year}-${String(nextSeq).padStart(4, '0')}`;
    const usedNos = new Set(existing.map(a => a.applicationNo));
    let bump = nextSeq;
    while (usedNos.has(applicationNo)) {
      bump += 1;
      applicationNo = `LN-${year}-${String(bump).padStart(4, '0')}`;
    }

    const ts = nowTimestamp();
    const safeAttachments = (params.attachments || []).filter(att => !att.data || isSafeDataOrHttpUrl(att.data));

    const newApp: StaffLoanApplication = {
      id: Date.now(),
      companyId: params.companyId,
      applicationNo,
      employeeId: params.employee.id,
      employeeCode: params.employee.code,
      employeeName: params.employee.name,
      department: params.employee.department,
      applicantUserId: params.applicantUser?.id,
      requestedAmount: amount,
      purpose,
      repaymentMonths: months,
      monthlyInstallment,
      proposedStartDate: params.proposedStartDate,
      status: 'In Review',
      currentStageOrder: firstStage.stageOrder,
      currentStageName: firstStage.stageName,
      currentApproverRole: firstStage.approverRole,
      currentApproverUserId: firstStage.approverUserId,
      totalStages: applicableStages.length,
      attachments: safeAttachments,
      approvalHistory: [
        {
          id: Date.now(),
          stageOrder: 0,
          stageName: 'Application Submitted',
          action: 'Submitted',
          actorUserId: params.applicantUser?.id,
          actorName: params.actorName,
          actorRole: normalizeRoleName(params.actorRole),
          comments: `Requested ${amount.toLocaleString()} over ${months} months (${monthlyInstallment.toLocaleString()}/month). Routed to Stage 1: ${firstStage.stageName} (${firstStage.approverRole}).`,
          timestamp: ts
        }
      ],
      createdAt: ts,
      updatedAt: ts
    };

    const updated = [newApp, ...existing];
    erpStorage.saveStaffLoanApplications(updated);
    return { success: true, application: newApp };
  },

  approveStage(params: {
    applicationId: number;
    actorUserId?: number;
    actorName: string;
    actorRole: string;
    effectivePermissions?: Record<string, ModuleActionPermissions>;
    comments?: string;
  }): {
    success: boolean;
    application?: StaffLoanApplication;
    createdLoan?: EmployeeLoan;
    isFinalApproval?: boolean;
    error?: string;
  } {
    const apps = erpStorage.getStaffLoanApplications();
    const idx = apps.findIndex(a => a.id === params.applicationId);
    if (idx === -1) return { success: false, error: 'Loan application not found.' };

    const app = apps[idx];
    const wasRejected = app.status === 'Rejected';
    if (!['Submitted', 'In Review', 'Rejected'].includes(app.status)) {
      return { success: false, error: `Cannot approve an application in "${app.status}" status.` };
    }

    if (
      !this.canUserApproveApplication(app, {
        userId: params.actorUserId,
        actorName: params.actorName,
        role: params.actorRole,
        companyId: app.companyId,
        effectivePermissions: params.effectivePermissions
      })
    ) {
      return {
        success: false,
        error: wasRejected
          ? 'Only the person who rejected this loan application (or Super Admin) can reconsider and approve it again.'
          : `Unauthorized: This stage requires the dedicated role "${app.currentApproverRole || 'Assigned Approver'}". Ask Super Admin or an appointed Loan Approval Administrator to assign this role.`
      };
    }

    const applicableStages = this.getApplicableStages(app.requestedAmount, app.companyId);
    const currentStageIndex = applicableStages.findIndex(s => s.stageOrder === app.currentStageOrder);
    const currentStage = currentStageIndex >= 0 ? applicableStages[currentStageIndex] : applicableStages[0];

    if (currentStage?.requiresComment && !(params.comments || '').trim()) {
      return { success: false, error: `A review comment is required for stage "${currentStage.stageName}".` };
    }

    const nextStage = currentStageIndex >= 0 && currentStageIndex + 1 < applicableStages.length
      ? applicableStages[currentStageIndex + 1]
      : null;

    const ts = nowTimestamp();
    const actorLoanRoleLabel = app.currentApproverRole || normalizeRoleName(params.actorRole);

    if (nextStage) {
      const historyEntry: LoanApprovalHistoryEntry = {
        id: Date.now(),
        stageOrder: currentStage?.stageOrder || app.currentStageOrder || 1,
        stageName: currentStage?.stageName || app.currentStageName || 'Approval Stage',
        action: 'Approved',
        actorUserId: params.actorUserId,
        actorName: params.actorName,
        actorRole: actorLoanRoleLabel,
        comments:
          (params.comments || '').trim() ||
          (wasRejected
            ? `Previously rejected application reconsidered and approved; forwarded to ${nextStage.stageName} (${nextStage.approverRole}).`
            : `Approved and forwarded to ${nextStage.stageName} (${nextStage.approverRole}).`),
        timestamp: ts
      };

      const updatedApp: StaffLoanApplication = {
        ...app,
        status: 'In Review',
        rejectionReason: undefined,
        rejectedByUserId: undefined,
        rejectedByName: undefined,
        currentStageOrder: nextStage.stageOrder,
        currentStageName: nextStage.stageName,
        currentApproverRole: nextStage.approverRole,
        currentApproverUserId: nextStage.approverUserId,
        totalStages: applicableStages.length,
        approvalHistory: [...(app.approvalHistory || []), historyEntry],
        updatedAt: ts
      };

      apps[idx] = updatedApp;
      erpStorage.saveStaffLoanApplications(apps);
      return { success: true, application: updatedApp, isFinalApproval: false };
    }

    // FINAL APPROVAL -> Integrate idempotently with existing employee_loans without duplicating
    const existingLoans = erpStorage.getEmployeeLoans();
    const alreadyLinkedLoan = existingLoans.find(
      l => (app.linkedLoanId && l.id === app.linkedLoanId) || l.loanApplicationId === app.id
    );

    let createdLoan: EmployeeLoan;
    if (alreadyLinkedLoan) {
      createdLoan = alreadyLinkedLoan;
    } else {
      createdLoan = {
        id: Date.now() + 1,
        companyId: app.companyId,
        employeeId: app.employeeId,
        employeeName: app.employeeName,
        totalAmount: app.requestedAmount,
        monthlyDeduction: app.monthlyInstallment,
        repaidAmount: 0,
        status: 'Active',
        startDate: app.proposedStartDate,
        loanApplicationId: app.id,
        applicationNo: app.applicationNo,
        purpose: app.purpose,
        repaymentMonths: app.repaymentMonths,
        approvedBy: params.actorName,
        approvedAt: ts,
        paymentHistory: []
      };
      erpStorage.saveEmployeeLoans([createdLoan, ...existingLoans]);
    }

    const finalHistory: LoanApprovalHistoryEntry = {
      id: Date.now(),
      stageOrder: currentStage?.stageOrder || app.currentStageOrder || applicableStages.length,
      stageName: currentStage?.stageName || app.currentStageName || 'Final Approval',
      action: 'Final Approved',
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: actorLoanRoleLabel,
      comments:
        (params.comments || '').trim() ||
        (wasRejected
          ? `Previously rejected application reconsidered and granted final approval. Active staff loan #${createdLoan.id} created and scheduled for payroll deductions.`
          : `Final approval granted. Active staff loan #${createdLoan.id} created and scheduled for payroll deductions.`),
      timestamp: ts
    };

    const updatedApp: StaffLoanApplication = {
      ...app,
      status: 'Approved',
      rejectionReason: undefined,
      rejectedByUserId: undefined,
      rejectedByName: undefined,
      currentStageOrder: undefined,
      currentStageName: 'Completed',
      currentApproverRole: undefined,
      currentApproverUserId: undefined,
      linkedLoanId: createdLoan.id,
      finalApprovedBy: params.actorName,
      finalApprovedAt: ts,
      approvalHistory: [...(app.approvalHistory || []), finalHistory],
      updatedAt: ts
    };

    apps[idx] = updatedApp;
    erpStorage.saveStaffLoanApplications(apps);
    return { success: true, application: updatedApp, createdLoan, isFinalApproval: true };
  },

  requestMoreInfo(params: {
    applicationId: number;
    actorUserId?: number;
    actorName: string;
    actorRole: string;
    effectivePermissions?: Record<string, ModuleActionPermissions>;
    requestNote: string;
  }): { success: boolean; application?: StaffLoanApplication; error?: string } {
    const note = (params.requestNote || '').trim();
    if (note.length < 4) {
      return { success: false, error: 'Please specify what additional information or documentation is required.' };
    }

    const apps = erpStorage.getStaffLoanApplications();
    const idx = apps.findIndex(a => a.id === params.applicationId);
    if (idx === -1) return { success: false, error: 'Loan application not found.' };

    const app = apps[idx];
    if (!this.canUserActOnApplication(app, { userId: params.actorUserId, role: params.actorRole, companyId: app.companyId, effectivePermissions: params.effectivePermissions })) {
      return { success: false, error: `Unauthorized: Only users assigned "${app.currentApproverRole || 'the active stage role'}" or Super Admin can request additional information.` };
    }

    const ts = nowTimestamp();
    const historyEntry: LoanApprovalHistoryEntry = {
      id: Date.now(),
      stageOrder: app.currentStageOrder || 1,
      stageName: app.currentStageName || 'Review Stage',
      action: 'Info Requested',
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: app.currentApproverRole || normalizeRoleName(params.actorRole),
      comments: note,
      timestamp: ts
    };

    const updatedApp: StaffLoanApplication = {
      ...app,
      status: 'Info Requested',
      infoRequestNote: note,
      approvalHistory: [...(app.approvalHistory || []), historyEntry],
      updatedAt: ts
    };

    apps[idx] = updatedApp;
    erpStorage.saveStaffLoanApplications(apps);
    return { success: true, application: updatedApp };
  },

  submitInfoResponse(params: {
    applicationId: number;
    actorEmployeeId?: number;
    actorUserId?: number;
    actorName: string;
    actorRole: string;
    responseNote: string;
    newAttachments?: LoanSupportingDocument[];
  }): { success: boolean; application?: StaffLoanApplication; error?: string } {
    const note = (params.responseNote || '').trim();
    if (note.length < 3 && (!params.newAttachments || params.newAttachments.length === 0)) {
      return { success: false, error: 'Please provide a response note or upload supporting documents.' };
    }

    const apps = erpStorage.getStaffLoanApplications();
    const idx = apps.findIndex(a => a.id === params.applicationId);
    if (idx === -1) return { success: false, error: 'Loan application not found.' };

    const app = apps[idx];
    if (app.status !== 'Info Requested') {
      return { success: false, error: 'This application is not awaiting additional information.' };
    }

    const normRole = normalizeRoleName(params.actorRole);
    const isApplicant =
      (params.actorEmployeeId && Number(app.employeeId) === Number(params.actorEmployeeId)) ||
      (params.actorUserId && app.applicantUserId && Number(app.applicantUserId) === Number(params.actorUserId));

    if (!isApplicant && !this.canManageLoanRoles({ userId: params.actorUserId, role: params.actorRole, companyId: app.companyId })) {
      return { success: false, error: 'Only the loan applicant or Loan Approval Administrator / Super Admin can submit additional information.' };
    }

    const safeNewDocs = (params.newAttachments || []).filter(att => !att.data || isSafeDataOrHttpUrl(att.data));
    const ts = nowTimestamp();
    const historyEntry: LoanApprovalHistoryEntry = {
      id: Date.now(),
      stageOrder: app.currentStageOrder || 1,
      stageName: app.currentStageName || 'Review Stage',
      action: 'Info Provided',
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: normRole,
      comments: note || `Uploaded ${safeNewDocs.length} supporting document(s).`,
      timestamp: ts
    };

    const updatedApp: StaffLoanApplication = {
      ...app,
      status: 'In Review',
      infoResponseNote: note,
      attachments: [...(app.attachments || []), ...safeNewDocs],
      approvalHistory: [...(app.approvalHistory || []), historyEntry],
      updatedAt: ts
    };

    apps[idx] = updatedApp;
    erpStorage.saveStaffLoanApplications(apps);
    return { success: true, application: updatedApp };
  },

  rejectApplication(params: {
    applicationId: number;
    actorUserId?: number;
    actorName: string;
    actorRole: string;
    effectivePermissions?: Record<string, ModuleActionPermissions>;
    reason: string;
  }): { success: boolean; application?: StaffLoanApplication; error?: string } {
    const reason = (params.reason || '').trim();
    if (reason.length < 4) {
      return { success: false, error: 'A rejection reason is required.' };
    }

    const apps = erpStorage.getStaffLoanApplications();
    const idx = apps.findIndex(a => a.id === params.applicationId);
    if (idx === -1) return { success: false, error: 'Loan application not found.' };

    const app = apps[idx];
    if (!this.canUserActOnApplication(app, { userId: params.actorUserId, role: params.actorRole, companyId: app.companyId, effectivePermissions: params.effectivePermissions })) {
      return { success: false, error: `Unauthorized: You need the dedicated role "${app.currentApproverRole || 'Assigned Approver'}" to reject this stage.` };
    }

    const ts = nowTimestamp();
    const historyEntry: LoanApprovalHistoryEntry = {
      id: Date.now(),
      stageOrder: app.currentStageOrder || 1,
      stageName: app.currentStageName || 'Review Stage',
      action: 'Rejected',
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: app.currentApproverRole || normalizeRoleName(params.actorRole),
      comments: reason,
      timestamp: ts
    };

    const updatedApp: StaffLoanApplication = {
      ...app,
      status: 'Rejected',
      rejectionReason: reason,
      rejectedByUserId: params.actorUserId,
      rejectedByName: params.actorName,
      approvalHistory: [...(app.approvalHistory || []), historyEntry],
      updatedAt: ts
    };

    apps[idx] = updatedApp;
    erpStorage.saveStaffLoanApplications(apps);
    return { success: true, application: updatedApp };
  },

  cancelApplication(params: {
    applicationId: number;
    actorEmployeeId?: number;
    actorUserId?: number;
    actorName: string;
    actorRole: string;
    reason?: string;
  }): { success: boolean; application?: StaffLoanApplication; error?: string } {
    const apps = erpStorage.getStaffLoanApplications();
    const idx = apps.findIndex(a => a.id === params.applicationId);
    if (idx === -1) return { success: false, error: 'Loan application not found.' };

    const app = apps[idx];
    if (['Approved', 'Rejected', 'Cancelled'].includes(app.status)) {
      return { success: false, error: `Cannot cancel an application already marked "${app.status}".` };
    }

    const normRole = normalizeRoleName(params.actorRole);
    const isApplicant =
      (params.actorEmployeeId && Number(app.employeeId) === Number(params.actorEmployeeId)) ||
      (params.actorUserId && app.applicantUserId && Number(app.applicantUserId) === Number(params.actorUserId));

    if (!isApplicant && !this.canManageLoanRoles({ userId: params.actorUserId, role: params.actorRole, companyId: app.companyId })) {
      return { success: false, error: 'Only the applicant or an authorized administrator can cancel this application.' };
    }

    const ts = nowTimestamp();
    const updatedApp: StaffLoanApplication = {
      ...app,
      status: 'Cancelled',
      approvalHistory: [
        ...(app.approvalHistory || []),
        {
          id: Date.now(),
          stageOrder: app.currentStageOrder || 0,
          stageName: app.currentStageName || 'Application Cancelled',
          action: 'Cancelled',
          actorUserId: params.actorUserId,
          actorName: params.actorName,
          actorRole: normRole,
          comments: (params.reason || '').trim() || 'Application withdrawn by applicant.',
          timestamp: ts
        }
      ],
      updatedAt: ts
    };

    apps[idx] = updatedApp;
    erpStorage.saveStaffLoanApplications(apps);
    return { success: true, application: updatedApp };
  },

  // -------------------------------------------------------------------------
  // Requisition-Style Multi-Stage Salary Advance Workflow (Dedicated Roles)
  // -------------------------------------------------------------------------
  submitSalaryAdvance(params: {
    companyId: number;
    employeeId: number;
    employeeName: string;
    applicantUserId?: number;
    amount: number;
    deductionMonth: string;
    reason: string;
    actorName: string;
    actorRole: string;
  }): { success: boolean; advance?: SalaryAdvance; error?: string } {
    const amount = Number(params.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { success: false, error: 'Requested advance amount must be greater than zero.' };
    }
    const reason = (params.reason || '').trim();
    if (reason.length < 3) {
      return { success: false, error: 'Please provide a clear reason for the salary advance.' };
    }

    const applicableStages = this.getApplicableStages(amount, params.companyId);
    const firstStage = applicableStages[0];
    const existing = erpStorage.getSalaryAdvances();
    const year = new Date().getFullYear();
    let bump = existing.length + 1;
    const usedNos = new Set(existing.map(a => a.advanceNo).filter(Boolean));
    let advanceNo = `ADV-${year}-${String(bump).padStart(4, '0')}`;
    while (usedNos.has(advanceNo)) {
      bump += 1;
      advanceNo = `ADV-${year}-${String(bump).padStart(4, '0')}`;
    }

    const ts = nowTimestamp();
    const newAdvance: SalaryAdvance = {
      id: Date.now(),
      companyId: params.companyId,
      advanceNo,
      employeeId: params.employeeId,
      employeeName: params.employeeName,
      applicantUserId: params.applicantUserId,
      amount,
      reason,
      deductionMonth: params.deductionMonth,
      requestDate: ts.slice(0, 10),
      status: 'In Review',
      currentStageOrder: firstStage.stageOrder,
      currentStageName: firstStage.stageName,
      currentApproverRole: firstStage.approverRole,
      currentApproverUserId: firstStage.approverUserId,
      totalStages: applicableStages.length,
      approvalHistory: [
        {
          id: Date.now(),
          stageOrder: 0,
          stageName: 'Advance Requested',
          action: 'Submitted',
          actorUserId: params.applicantUserId,
          actorName: params.actorName,
          actorRole: normalizeRoleName(params.actorRole),
          comments: `Requested ${amount.toLocaleString()} for deduction in ${params.deductionMonth}. Routed to Stage 1: ${firstStage.stageName} (${firstStage.approverRole}).`,
          timestamp: ts
        }
      ],
      updatedAt: ts
    };

    erpStorage.saveSalaryAdvances([newAdvance, ...existing]);
    return { success: true, advance: newAdvance };
  },

  approveSalaryAdvanceStage(params: {
    advanceId: number;
    companyId?: number;
    actorUserId?: number;
    actorName: string;
    actorRole: string;
    comments?: string;
  }): { success: boolean; advance?: SalaryAdvance; isFinalApproval?: boolean; error?: string } {
    const advances = erpStorage.getSalaryAdvances();
    const idx = advances.findIndex(a => a.id === params.advanceId);
    if (idx === -1) return { success: false, error: 'Salary advance request not found.' };

    const adv = advances[idx];
    const wasRejected = adv.status === 'Rejected';
    if (!['Pending', 'In Review', 'Rejected'].includes(adv.status)) {
      return { success: false, error: `Cannot approve an advance in "${adv.status}" status.` };
    }

    const companyId = adv.companyId || params.companyId;
    if (
      !this.canUserApproveAdvance(adv, {
        userId: params.actorUserId,
        actorName: params.actorName,
        role: params.actorRole,
        companyId
      })
    ) {
      const expectedRole =
        adv.currentApproverRole || this.getApplicableStages(adv.amount, companyId)[0]?.approverRole || 'Loan Eligibility Reviewer';
      return {
        success: false,
        error: wasRejected
          ? 'Only the person who rejected this salary advance (or Super Admin) can reconsider and approve it again.'
          : `Unauthorized: This stage requires the dedicated role "${expectedRole}".`
      };
    }

    const applicableStages = this.getApplicableStages(adv.amount, companyId);
    const currentOrder = adv.currentStageOrder || applicableStages[0]?.stageOrder || 1;
    const currentStageIndex = applicableStages.findIndex(s => s.stageOrder === currentOrder);
    const currentStage = currentStageIndex >= 0 ? applicableStages[currentStageIndex] : applicableStages[0];

    if (currentStage?.requiresComment && !(params.comments || '').trim()) {
      return { success: false, error: `A review comment is required for stage "${currentStage.stageName}".` };
    }

    const nextStage =
      currentStageIndex >= 0 && currentStageIndex + 1 < applicableStages.length
        ? applicableStages[currentStageIndex + 1]
        : null;

    const ts = nowTimestamp();
    const actorLoanRoleLabel = currentStage?.approverRole || normalizeRoleName(params.actorRole);

    if (nextStage) {
      const historyEntry: LoanApprovalHistoryEntry = {
        id: Date.now(),
        stageOrder: currentStage?.stageOrder || 1,
        stageName: currentStage?.stageName || 'Approval Stage',
        action: 'Approved',
        actorUserId: params.actorUserId,
        actorName: params.actorName,
        actorRole: actorLoanRoleLabel,
        comments:
          (params.comments || '').trim() ||
          (wasRejected
            ? `Previously rejected advance reconsidered and approved; forwarded to ${nextStage.stageName} (${nextStage.approverRole}).`
            : `Approved and forwarded to ${nextStage.stageName} (${nextStage.approverRole}).`),
        timestamp: ts
      };

      const updatedAdv: SalaryAdvance = {
        ...adv,
        status: 'In Review',
        rejectionReason: undefined,
        rejectedByUserId: undefined,
        rejectedByName: undefined,
        currentStageOrder: nextStage.stageOrder,
        currentStageName: nextStage.stageName,
        currentApproverRole: nextStage.approverRole,
        currentApproverUserId: nextStage.approverUserId,
        totalStages: applicableStages.length,
        approvalHistory: [...(adv.approvalHistory || []), historyEntry],
        updatedAt: ts
      };
      advances[idx] = updatedAdv;
      erpStorage.saveSalaryAdvances(advances);
      return { success: true, advance: updatedAdv, isFinalApproval: false };
    }

    const finalHistory: LoanApprovalHistoryEntry = {
      id: Date.now(),
      stageOrder: currentStage?.stageOrder || applicableStages.length,
      stageName: currentStage?.stageName || 'Final Approval',
      action: 'Final Approved',
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: actorLoanRoleLabel,
      comments:
        (params.comments || '').trim() ||
        (wasRejected
          ? `Previously rejected advance reconsidered and granted final approval. Queued for payroll recovery in ${adv.deductionMonth}.`
          : `Final approval granted. Salary advance queued for payroll recovery in ${adv.deductionMonth}.`),
      timestamp: ts
    };

    const updatedAdv: SalaryAdvance = {
      ...adv,
      status: 'Approved',
      rejectionReason: undefined,
      rejectedByUserId: undefined,
      rejectedByName: undefined,
      currentStageOrder: undefined,
      currentStageName: 'Completed',
      currentApproverRole: undefined,
      currentApproverUserId: undefined,
      totalStages: applicableStages.length,
      finalApprovedBy: params.actorName,
      finalApprovedAt: ts,
      approvalHistory: [...(adv.approvalHistory || []), finalHistory],
      updatedAt: ts
    };
    advances[idx] = updatedAdv;
    erpStorage.saveSalaryAdvances(advances);
    return { success: true, advance: updatedAdv, isFinalApproval: true };
  },

  requestSalaryAdvanceInfo(params: {
    advanceId: number;
    companyId?: number;
    actorUserId?: number;
    actorName: string;
    actorRole: string;
    requestNote: string;
  }): { success: boolean; advance?: SalaryAdvance; error?: string } {
    const note = (params.requestNote || '').trim();
    if (note.length < 4) {
      return { success: false, error: 'Please explain what additional information is required.' };
    }
    const advances = erpStorage.getSalaryAdvances();
    const idx = advances.findIndex(a => a.id === params.advanceId);
    if (idx === -1) return { success: false, error: 'Salary advance request not found.' };

    const adv = advances[idx];
    const companyId = adv.companyId || params.companyId;
    if (!this.canUserActOnAdvance(adv, { userId: params.actorUserId, role: params.actorRole, companyId })) {
      return { success: false, error: 'Unauthorized: Only the active stage dedicated approver or Super Admin can request additional info.' };
    }

    const applicableStages = this.getApplicableStages(adv.amount, companyId);
    const currentStageOrder = adv.currentStageOrder || applicableStages[0]?.stageOrder || 1;
    const currentStageName = adv.currentStageName || applicableStages[0]?.stageName || 'Review Stage';
    const currentApproverRole = adv.currentApproverRole || applicableStages[0]?.approverRole;

    const ts = nowTimestamp();
    const updatedAdv: SalaryAdvance = {
      ...adv,
      status: 'Info Requested',
      currentStageOrder,
      currentStageName,
      currentApproverRole,
      totalStages: adv.totalStages || applicableStages.length,
      infoRequestNote: note,
      approvalHistory: [
        ...(adv.approvalHistory || []),
        {
          id: Date.now(),
          stageOrder: currentStageOrder,
          stageName: currentStageName,
          action: 'Info Requested',
          actorUserId: params.actorUserId,
          actorName: params.actorName,
          actorRole: currentApproverRole || normalizeRoleName(params.actorRole),
          comments: note,
          timestamp: ts
        }
      ],
      updatedAt: ts
    };
    advances[idx] = updatedAdv;
    erpStorage.saveSalaryAdvances(advances);
    return { success: true, advance: updatedAdv };
  },

  submitSalaryAdvanceInfoResponse(params: {
    advanceId: number;
    actorEmployeeId?: number;
    actorUserId?: number;
    actorName: string;
    actorRole: string;
    responseNote: string;
  }): { success: boolean; advance?: SalaryAdvance; error?: string } {
    const note = (params.responseNote || '').trim();
    if (note.length < 3) {
      return { success: false, error: 'Please provide a clarification response.' };
    }
    const advances = erpStorage.getSalaryAdvances();
    const idx = advances.findIndex(a => a.id === params.advanceId);
    if (idx === -1) return { success: false, error: 'Salary advance request not found.' };

    const adv = advances[idx];
    if (adv.status !== 'Info Requested') {
      return { success: false, error: 'This advance is not awaiting clarification.' };
    }

    const isApplicant =
      (params.actorEmployeeId && Number(adv.employeeId) === Number(params.actorEmployeeId)) ||
      (params.actorUserId && adv.applicantUserId && Number(adv.applicantUserId) === Number(params.actorUserId));

    if (!isApplicant && !this.canManageLoanRoles({ userId: params.actorUserId, role: params.actorRole, companyId: adv.companyId })) {
      return { success: false, error: 'Only the applicant or an authorized administrator can submit clarification.' };
    }

    const ts = nowTimestamp();
    const updatedAdv: SalaryAdvance = {
      ...adv,
      status: 'In Review',
      infoResponseNote: note,
      approvalHistory: [
        ...(adv.approvalHistory || []),
        {
          id: Date.now(),
          stageOrder: adv.currentStageOrder || 1,
          stageName: adv.currentStageName || 'Review Stage',
          action: 'Info Provided',
          actorUserId: params.actorUserId,
          actorName: params.actorName,
          actorRole: normalizeRoleName(params.actorRole),
          comments: note,
          timestamp: ts
        }
      ],
      updatedAt: ts
    };
    advances[idx] = updatedAdv;
    erpStorage.saveSalaryAdvances(advances);
    return { success: true, advance: updatedAdv };
  },

  rejectSalaryAdvance(params: {
    advanceId: number;
    companyId?: number;
    actorUserId?: number;
    actorName: string;
    actorRole: string;
    reason: string;
  }): { success: boolean; advance?: SalaryAdvance; error?: string } {
    const reason = (params.reason || '').trim();
    if (reason.length < 4) {
      return { success: false, error: 'A rejection reason is required.' };
    }
    const advances = erpStorage.getSalaryAdvances();
    const idx = advances.findIndex(a => a.id === params.advanceId);
    if (idx === -1) return { success: false, error: 'Salary advance request not found.' };

    const adv = advances[idx];
    const companyId = adv.companyId || params.companyId;
    if (!this.canUserActOnAdvance(adv, { userId: params.actorUserId, role: params.actorRole, companyId })) {
      return { success: false, error: 'Unauthorized: You do not hold the dedicated loan approval role required for this stage.' };
    }

    const applicableStages = this.getApplicableStages(adv.amount, companyId);
    const currentStageOrder = adv.currentStageOrder || applicableStages[0]?.stageOrder || 1;
    const currentStageName = adv.currentStageName || applicableStages[0]?.stageName || 'Review Stage';
    const currentApproverRole = adv.currentApproverRole || applicableStages[0]?.approverRole;

    const ts = nowTimestamp();
    const updatedAdv: SalaryAdvance = {
      ...adv,
      status: 'Rejected',
      currentStageOrder,
      currentStageName,
      currentApproverRole,
      totalStages: adv.totalStages || applicableStages.length,
      rejectionReason: reason,
      rejectedByUserId: params.actorUserId,
      rejectedByName: params.actorName,
      approvalHistory: [
        ...(adv.approvalHistory || []),
        {
          id: Date.now(),
          stageOrder: currentStageOrder,
          stageName: currentStageName,
          action: 'Rejected',
          actorUserId: params.actorUserId,
          actorName: params.actorName,
          actorRole: currentApproverRole || normalizeRoleName(params.actorRole),
          comments: reason,
          timestamp: ts
        }
      ],
      updatedAt: ts
    };
    advances[idx] = updatedAdv;
    erpStorage.saveSalaryAdvances(advances);
    return { success: true, advance: updatedAdv };
  }
};
