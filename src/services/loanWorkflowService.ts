import { erpStorage } from './erpStorage';
import { canPerformAction, normalizeRoleName } from './rbacService';
import type {
  Employee,
  EmployeeLoan,
  LoanApprovalHistoryEntry,
  LoanApprovalStage,
  LoanSupportingDocument,
  ModuleActionPermissions,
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
    stageName: 'HR Eligibility & Tenure Verification',
    approverRole: 'HR Manager',
    minAmount: 0,
    isActive: true,
    requiresComment: false,
    description: 'Verify employment status, tenure, existing staff loan obligations, and supporting documentation.'
  },
  {
    id: 2,
    companyId: 1,
    stageOrder: 2,
    stageName: 'Finance & Payroll Affordability Review',
    approverRole: 'Finance Manager',
    minAmount: 0,
    isActive: true,
    requiresComment: true,
    description: 'Confirm monthly repayment fits within payroll deduction limits and company cashflow.'
  },
  {
    id: 3,
    companyId: 1,
    stageOrder: 3,
    stageName: 'Executive Final Approval',
    approverRole: 'Managing Director',
    minAmount: 250000,
    isActive: true,
    requiresComment: false,
    description: 'Final executive sign-off for staff loan requests of 250,000 and above.'
  }
];

export const loanWorkflowService = {
  getStages(companyId?: number): LoanApprovalStage[] {
    const all = erpStorage.getLoanApprovalStages();
    const scoped = companyId
      ? all.filter(s => !s.companyId || Number(s.companyId) === Number(companyId))
      : all;
    return [...scoped].sort((a, b) => a.stageOrder - b.stageOrder);
  },

  canConfigureStages(
    role: string,
    effectivePermissions?: Record<string, ModuleActionPermissions>
  ): boolean {
    const norm = normalizeRoleName(role);
    if (norm === 'Super Admin' || norm === 'Managing Director') return true;
    const perms = effectivePermissions || {};
    return (
      canPerformAction(norm, perms, 'settings', 'manage') ||
      canPerformAction(norm, perms, 'settings', 'edit') ||
      canPerformAction(norm, perms, 'hr', 'manage') ||
      canPerformAction(norm, perms, 'workflow', 'manage')
    );
  },

  saveStages(
    stages: LoanApprovalStage[],
    companyId: number,
    actorRole: string,
    effectivePermissions?: Record<string, ModuleActionPermissions>
  ): { success: boolean; stages?: LoanApprovalStage[]; error?: string } {
    if (!this.canConfigureStages(actorRole, effectivePermissions)) {
      return { success: false, error: 'Permission denied: Only authorized administrators can configure loan approval stages.' };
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
        approverRole: normalizeRoleName(s.approverRole),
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
    // Fallback to first active stage if thresholds didn't overlap
    return stages.length > 0 ? [stages[0]] : [DEFAULT_LOAN_APPROVAL_STAGES[0]];
  },

  canUserActOnApplication(
    app: StaffLoanApplication,
    actor: { userId?: number; role: string; effectivePermissions?: Record<string, ModuleActionPermissions> }
  ): boolean {
    if (!app || !['Submitted', 'In Review'].includes(app.status)) return false;
    const normRole = normalizeRoleName(actor.role);
    if (normRole === 'Super Admin') return true;

    // Specific assigned user match
    if (app.currentApproverUserId && actor.userId) {
      if (Number(app.currentApproverUserId) === Number(actor.userId)) return true;
    }

    // Configured stage role match (only when no specific different user is locked, or user is MD/Admin)
    if (app.currentApproverRole && normalizeRoleName(app.currentApproverRole) === normRole) {
      if (!app.currentApproverUserId || Number(app.currentApproverUserId) === Number(actor.userId)) {
        return true;
      }
    }

    // Managing Director can act as executive escalation if stage is executive or general approval permission
    if (normRole === 'Managing Director' && app.currentApproverRole === 'Managing Director') {
      return true;
    }

    return false;
  },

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
    if (!['Submitted', 'In Review'].includes(app.status)) {
      return { success: false, error: `Cannot approve an application in "${app.status}" status.` };
    }

    if (!this.canUserActOnApplication(app, { userId: params.actorUserId, role: params.actorRole, effectivePermissions: params.effectivePermissions })) {
      return {
        success: false,
        error: `Unauthorized: This stage requires ${app.currentApproverRole || 'an assigned approver'}.`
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
    const normRole = normalizeRoleName(params.actorRole);

    if (nextStage) {
      const historyEntry: LoanApprovalHistoryEntry = {
        id: Date.now(),
        stageOrder: currentStage?.stageOrder || app.currentStageOrder || 1,
        stageName: currentStage?.stageName || app.currentStageName || 'Approval Stage',
        action: 'Approved',
        actorUserId: params.actorUserId,
        actorName: params.actorName,
        actorRole: normRole,
        comments: (params.comments || '').trim() || `Approved and forwarded to ${nextStage.stageName} (${nextStage.approverRole}).`,
        timestamp: ts
      };

      const updatedApp: StaffLoanApplication = {
        ...app,
        status: 'In Review',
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
      actorRole: normRole,
      comments: (params.comments || '').trim() || `Final approval granted. Active staff loan #${createdLoan.id} created and scheduled for payroll deductions.`,
      timestamp: ts
    };

    const updatedApp: StaffLoanApplication = {
      ...app,
      status: 'Approved',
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
    if (!this.canUserActOnApplication(app, { userId: params.actorUserId, role: params.actorRole, effectivePermissions: params.effectivePermissions })) {
      return { success: false, error: 'Unauthorized: Only the active stage approver or administrator can request additional information.' };
    }

    const ts = nowTimestamp();
    const historyEntry: LoanApprovalHistoryEntry = {
      id: Date.now(),
      stageOrder: app.currentStageOrder || 1,
      stageName: app.currentStageName || 'Review Stage',
      action: 'Info Requested',
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: normalizeRoleName(params.actorRole),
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

    if (!isApplicant && normRole !== 'Super Admin' && normRole !== 'HR Manager') {
      return { success: false, error: 'Only the loan applicant or HR/Admin can submit additional information.' };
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
    if (!this.canUserActOnApplication(app, { userId: params.actorUserId, role: params.actorRole, effectivePermissions: params.effectivePermissions })) {
      return { success: false, error: 'Unauthorized: You do not have authority to reject this loan stage.' };
    }

    const ts = nowTimestamp();
    const historyEntry: LoanApprovalHistoryEntry = {
      id: Date.now(),
      stageOrder: app.currentStageOrder || 1,
      stageName: app.currentStageName || 'Review Stage',
      action: 'Rejected',
      actorUserId: params.actorUserId,
      actorName: params.actorName,
      actorRole: normalizeRoleName(params.actorRole),
      comments: reason,
      timestamp: ts
    };

    const updatedApp: StaffLoanApplication = {
      ...app,
      status: 'Rejected',
      rejectionReason: reason,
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

    if (!isApplicant && normRole !== 'Super Admin' && normRole !== 'HR Manager') {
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
  }
};
