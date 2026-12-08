import React, { useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  Flex,
  Heading,
  HStack,
  Input,
  NativeSelect,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Textarea
} from '@chakra-ui/react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  HelpCircle,
  Paperclip,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
  XCircle
} from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import {
  DEDICATED_LOAN_APPROVAL_ROLES,
  isSafeDataOrHttpUrl,
  loanWorkflowService,
  validateSupportingFile
} from '../../../services/loanWorkflowService';
import { normalizeRoleName } from '../../../services/rbacService';
import type {
  DedicatedLoanApprovalRole,
  LoanApprovalStage,
  LoanSupportingDocument,
  StaffLoanApplication
} from '../../../types';

const STATUS_PALETTE: Record<string, string> = {
  Submitted: 'blue',
  'In Review': 'orange',
  'Info Requested': 'purple',
  Approved: 'green',
  Rejected: 'red',
  Cancelled: 'gray'
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

// ---------------------------------------------------------------------------
// 1. Reusable Employee Staff Loan Application Modal (Self-Service & HR)
// ---------------------------------------------------------------------------
export const LoanApplicationModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  allowSelectEmployee?: boolean;
  onSubmitted?: (app: StaffLoanApplication) => void;
}> = ({ isOpen, onClose, allowSelectEmployee = false, onSubmitted }) => {
  const {
    activeCompany,
    activeRole,
    currentUser,
    currentUserName,
    employees,
    loanApprovalStages,
    submitStaffLoanApplication
  } = useERP();

  const currency = activeCompany.currency || '₦';
  const myEmployee = useMemo(() => {
    return (
      employees.find(e => currentUser?.employeeId && Number(e.id) === Number(currentUser.employeeId)) ||
      employees.find(e => currentUser?.email && e.email?.toLowerCase() === currentUser.email.toLowerCase()) ||
      employees.find(e => e.name?.toLowerCase() === currentUserName.toLowerCase()) ||
      employees[0]
    );
  }, [employees, currentUser, currentUserName]);

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(myEmployee ? String(myEmployee.id) : '');
  const [requestedAmount, setRequestedAmount] = useState<string>('');
  const [repaymentMonths, setRepaymentMonths] = useState<string>('12');
  const [proposedStartDate, setProposedStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [purpose, setPurpose] = useState<string>('');
  const [attachments, setAttachments] = useState<LoanSupportingDocument[]>([]);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const amountNum = Number(requestedAmount) || 0;
  const monthsNum = Math.max(1, Math.round(Number(repaymentMonths) || 1));
  const monthlyEst = amountNum > 0 ? Math.ceil((amountNum / monthsNum) * 100) / 100 : 0;

  const activeStagesPreview = useMemo(() => {
    const active = [...loanApprovalStages].filter(s => s.isActive).sort((a, b) => a.stageOrder - b.stageOrder);
    if (amountNum <= 0) return active;
    const matched = active.filter(s => {
      const minOk = amountNum >= (s.minAmount || 0);
      const maxOk = s.maxAmount === undefined || s.maxAmount === null || amountNum <= s.maxAmount;
      return minOk && maxOk;
    });
    return matched.length > 0 ? matched : active.slice(0, 1);
  }, [loanApprovalStages, amountNum]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const added: LoanSupportingDocument[] = [];
      for (const file of files) {
        const check = validateSupportingFile({ name: file.name, size: file.size, type: file.type });
        if (!check.valid) {
          setErrorMsg(check.error || 'Invalid file.');
          continue;
        }
        const dataUrl = await readFileAsDataUrl(file);
        added.push({
          id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          size: formatFileSize(file.size),
          type: file.type || 'application/octet-stream',
          data: dataUrl,
          uploadedBy: currentUserName,
          uploadedAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
        });
      }
      if (added.length > 0) setAttachments(prev => [...prev, ...added]);
    } catch {
      setErrorMsg('Failed to read supporting document.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const empId = allowSelectEmployee ? Number(selectedEmployeeId || myEmployee?.id) : myEmployee?.id;
    const res = submitStaffLoanApplication({
      employeeId: empId,
      requestedAmount: amountNum,
      repaymentMonths: monthsNum,
      proposedStartDate,
      purpose,
      attachments
    });

    if (!res.success) {
      setErrorMsg(res.error || 'Could not submit loan application.');
      return;
    }

    setRequestedAmount('');
    setPurpose('');
    setAttachments([]);
    if (res.application && onSubmitted) onSubmitted(res.application);
    onClose();
  };

  return (
    <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.6)" zIndex={1400} align="center" justify="center" p={4}>
      <Box bg="white" borderRadius="16px" maxW="640px" w="full" maxH="90vh" overflowY="auto" boxShadow="2xl" border="1px solid #e2e8f0">
        <Flex justify="space-between" align="center" p={5} borderBottom="1px solid #e2e8f0" bg="#f8fafc" borderTopRadius="16px">
          <Box>
            <Heading size="md" color="#0f172a">Staff Loan Application</Heading>
            <Text fontSize="xs" color="#64748b">
              Submit your loan request for multi-stage review and automatic payroll deduction scheduling upon approval.
            </Text>
          </Box>
          <Button size="xs" variant="ghost" onClick={onClose}><X size={18} /></Button>
        </Flex>

        <form onSubmit={handleSubmit}>
          <Stack gap={4} p={5}>
            {errorMsg && (
              <Flex gap={2} align="center" p={3} bg="#fef2f2" border="1px solid #fecaca" borderRadius="10px" color="#b91c1c" fontSize="xs">
                <AlertCircle size={16} />
                <Text fontWeight="semibold">{errorMsg}</Text>
              </Flex>
            )}

            {allowSelectEmployee ? (
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Applicant Employee *</Text>
                <NativeSelect.Root size="sm">
                  <NativeSelect.Field
                    value={selectedEmployeeId || (myEmployee ? String(myEmployee.id) : '')}
                    onChange={e => setSelectedEmployeeId(e.target.value)}
                  >
                    {employees.filter(emp => emp.status === 'Active' || emp.status === 'On Leave').map(emp => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.code}) — {emp.department}
                      </option>
                    ))}
                  </NativeSelect.Field>
                </NativeSelect.Root>
              </Box>
            ) : (
              <Flex justify="space-between" align="center" p={3} bg="#eff6ff" border="1px solid #bfdbfe" borderRadius="10px">
                <Box>
                  <Text fontSize="xs" color="#1d4ed8" fontWeight="bold">Applicant Account</Text>
                  <Text fontSize="sm" fontWeight="bold" color="#0f172a">
                    {myEmployee?.name || currentUserName} {myEmployee?.code ? `(${myEmployee.code})` : ''}
                  </Text>
                  <Text fontSize="11px" color="#475569">
                    {myEmployee?.department || 'Staff'} • Role: {activeRole}
                  </Text>
                </Box>
                {myEmployee?.salary ? (
                  <Box textAlign="right">
                    <Text fontSize="10px" color="#64748b">Monthly Basic Salary</Text>
                    <Text fontSize="xs" fontWeight="bold" color="#0f172a" fontFamily="mono">
                      {currency}{myEmployee.salary.toLocaleString()}
                    </Text>
                  </Box>
                ) : null}
              </Flex>
            )}

            <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3}>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Requested Amount ({currency}) *</Text>
                <Input
                  type="number"
                  min={1}
                  step="any"
                  size="sm"
                  placeholder="e.g. 500000"
                  value={requestedAmount}
                  onChange={e => setRequestedAmount(e.target.value)}
                  required
                />
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Repayment Period (Months) *</Text>
                <Input
                  type="number"
                  min={1}
                  max={120}
                  size="sm"
                  value={repaymentMonths}
                  onChange={e => setRepaymentMonths(e.target.value)}
                  required
                />
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Repayment Start Date *</Text>
                <Input
                  type="date"
                  size="sm"
                  value={proposedStartDate}
                  onChange={e => setProposedStartDate(e.target.value)}
                  required
                />
              </Box>
            </SimpleGrid>

            {amountNum > 0 && (
              <Flex justify="space-between" align="center" p={3} bg="#f1f5f9" border="1px solid #e2e8f0" borderRadius="10px">
                <Box>
                  <Text fontSize="xs" color="#0f172a" fontWeight="bold">Estimated Monthly Payroll Deduction</Text>
                  <Text fontSize="11px" color="#15803d">
                    Automatically synced to HR Staff Loans &amp; Payroll once all approval stages are completed.
                  </Text>
                </Box>
                <Text fontSize="md" fontWeight="black" color="#15803d" fontFamily="mono">
                  {currency}{monthlyEst.toLocaleString()} / mo
                </Text>
              </Flex>
            )}

            <Box>
              <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Loan Purpose &amp; Justification *</Text>
              <Textarea
                size="sm"
                rows={3}
                placeholder="Explain the purpose of this staff loan (e.g., housing rent support, medical expense, education)..."
                value={purpose}
                onChange={e => setPurpose(e.target.value)}
                required
              />
            </Box>

            {/* Supporting Documents Upload */}
            <Box>
              <Flex justify="space-between" align="center" mb={1.5}>
                <Text fontSize="xs" fontWeight="bold" color="#334155">Supporting Documents (Optional)</Text>
                <Text fontSize="10px" color="#64748b">PDF, JPG, PNG, DOC/XLS (max 8 MB each)</Text>
              </Flex>
              <Box p={3} border="1px dashed #cbd5e1" borderRadius="10px" bg="#f1f5f9">
                <Flex align="center" justify="space-between" wrap="wrap" gap={2}>
                  <Flex align="center" gap={2} color="#475569" fontSize="xs">
                    <Upload size={15} />
                    <Text>{uploading ? 'Processing file...' : 'Attach invoice, tenancy letter, guarantor form, or ID'}</Text>
                  </Flex>
                  <label style={{ cursor: 'pointer' }}>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv"
                      style={{ display: 'none' }}
                      onChange={handleFileChange}
                    />
                    <Box
                      px={3}
                      py={1.5}
                      bg="#2563eb"
                      color="white"
                      fontSize="xs"
                      fontWeight="bold"
                      borderRadius="8px"
                      _hover={{ bg: '#1d4ed8' }}
                    >
                      Browse Files
                    </Box>
                  </label>
                </Flex>

                {attachments.length > 0 && (
                  <Stack gap={1.5} mt={3}>
                    {attachments.map(doc => (
                      <Flex key={doc.id} justify="space-between" align="center" px={2.5} py={1.5} bg="white" border="1px solid #e2e8f0" borderRadius="8px" fontSize="xs">
                        <HStack gap={2}>
                          <Paperclip size={13} color="#2563eb" />
                          <Text fontWeight="semibold" color="#0f172a">{doc.name}</Text>
                          <Text color="#94a3b8" fontSize="10px">({doc.size})</Text>
                        </HStack>
                        <Button size="xs" variant="ghost" color="#dc2626" onClick={() => setAttachments(prev => prev.filter(a => a.id !== doc.id))}>
                          <X size={13} />
                        </Button>
                      </Flex>
                    ))}
                  </Stack>
                )}
              </Box>
            </Box>

            {/* Approval Chain Preview */}
            <Box p={3} bg="#f1f5f9" borderRadius="10px" border="1px solid #e2e8f0">
              <Text fontSize="11px" fontWeight="bold" color="#475569" mb={2}>
                ROUTING APPROVAL CHAIN ({activeStagesPreview.length} STAGE{activeStagesPreview.length !== 1 ? 'S' : ''})
              </Text>
              <Flex wrap="wrap" gap={2} align="center">
                {activeStagesPreview.map((stage, idx) => (
                  <React.Fragment key={stage.id}>
                    <Badge colorPalette="blue" variant="subtle" size="sm" px={2.5} py={1} borderRadius="6px">
                      {idx + 1}. {stage.stageName} ({stage.approverName || stage.approverRole})
                    </Badge>
                    {idx < activeStagesPreview.length - 1 && <Text fontSize="xs" color="#94a3b8">→</Text>}
                  </React.Fragment>
                ))}
              </Flex>
            </Box>

            <Flex justify="flex-end" gap={2} pt={2} borderTop="1px solid #e2e8f0">
              <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
              <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} type="submit" disabled={uploading}>
                <Send size={14} /> Submit Loan Application
              </Button>
            </Flex>
          </Stack>
        </form>
      </Box>
    </Flex>
  );
};

// ---------------------------------------------------------------------------
// 2. Reusable Loan Application Detail, Review & Clarification Modal
// ---------------------------------------------------------------------------
export const LoanApplicationDetailModal: React.FC<{
  application: StaffLoanApplication | null;
  onClose: () => void;
}> = ({ application, onClose }) => {
  const {
    activeCompany,
    activeRole,
    currentUser,
    currentUserName,
    effectivePermissions,
    loanApprovalStages,
    approveStaffLoanStage,
    requestStaffLoanInfo,
    submitStaffLoanInfoResponse,
    rejectStaffLoanApplication,
    cancelStaffLoanApplication
  } = useERP();

  const [reviewComment, setReviewComment] = useState('');
  const [infoResponseText, setInfoResponseText] = useState('');
  const [responseDocs, setResponseDocs] = useState<LoanSupportingDocument[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  if (!application) return null;

  const currency = activeCompany.currency || '₦';
  const applicableStages = loanWorkflowService.getApplicableStages(application.requestedAmount, application.companyId);

  const canActAsApprover = loanWorkflowService.canUserActOnApplication(application, {
    userId: currentUser?.id,
    role: activeRole,
    companyId: activeCompany.id,
    effectivePermissions
  });

  const isApplicant =
    (currentUser?.employeeId && Number(application.employeeId) === Number(currentUser.employeeId)) ||
    (currentUser?.id && application.applicantUserId && Number(application.applicantUserId) === Number(currentUser.id));

  const canRespondToInfo =
    application.status === 'Info Requested' &&
    (isApplicant || loanWorkflowService.canManageLoanRoles({ userId: currentUser?.id, role: activeRole, companyId: activeCompany.id }));

  const handleAction = (kind: 'approve' | 'info' | 'reject') => {
    setFeedback(null);
    if (kind === 'approve') {
      const res = approveStaffLoanStage(application.id, reviewComment);
      if (!res.success) {
        setFeedback({ type: 'error', text: res.error || 'Approval failed.' });
        return;
      }
      setReviewComment('');
      setFeedback({
        type: 'success',
        text: res.isFinalApproval
          ? `Final approved! Active staff loan #${res.createdLoan?.id} has been registered for payroll deductions.`
          : `Stage approved and routed to ${res.application?.currentStageName}.`
      });
    } else if (kind === 'info') {
      const res = requestStaffLoanInfo(application.id, reviewComment);
      if (!res.success) {
        setFeedback({ type: 'error', text: res.error || 'Could not request additional info.' });
        return;
      }
      setReviewComment('');
      setFeedback({ type: 'success', text: 'Additional information requested from applicant.' });
    } else if (kind === 'reject') {
      const res = rejectStaffLoanApplication(application.id, reviewComment);
      if (!res.success) {
        setFeedback({ type: 'error', text: res.error || 'Rejection failed.' });
        return;
      }
      setReviewComment('');
      setFeedback({ type: 'success', text: 'Loan application has been rejected.' });
    }
  };

  const handleResponseFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      const check = validateSupportingFile({ name: file.name, size: file.size, type: file.type });
      if (!check.valid) {
        setFeedback({ type: 'error', text: check.error || 'Invalid file.' });
        continue;
      }
      const dataUrl = await readFileAsDataUrl(file);
      setResponseDocs(prev => [
        ...prev,
        {
          id: `resp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          size: formatFileSize(file.size),
          type: file.type || 'application/octet-stream',
          data: dataUrl,
          uploadedBy: currentUserName,
          uploadedAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
        }
      ]);
    }
    e.target.value = '';
  };

  const handleSubmitInfoResponse = () => {
    setFeedback(null);
    const res = submitStaffLoanInfoResponse(application.id, infoResponseText, responseDocs);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'Failed to submit response.' });
      return;
    }
    setInfoResponseText('');
    setResponseDocs([]);
    setFeedback({ type: 'success', text: 'Clarification submitted and routed back to the active approver.' });
  };

  const handleWithdraw = () => {
    const res = cancelStaffLoanApplication(application.id);
    if (!res.success) {
      setFeedback({ type: 'error', text: res.error || 'Unable to cancel application.' });
      return;
    }
    setFeedback({ type: 'success', text: 'Application cancelled.' });
  };

  return (
    <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.65)" zIndex={1450} align="center" justify="center" p={4}>
      <Box bg="white" borderRadius="16px" maxW="760px" w="full" maxH="92vh" overflowY="auto" boxShadow="2xl" border="1px solid #e2e8f0">
        {/* Header */}
        <Flex justify="space-between" align="center" p={5} borderBottom="1px solid #e2e8f0" bg="#f8fafc" borderTopRadius="16px">
          <Box>
            <HStack gap={2} mb={1}>
              <Text fontFamily="mono" fontWeight="bold" fontSize="sm" color="#2563eb">{application.applicationNo}</Text>
              <Badge colorPalette={STATUS_PALETTE[application.status] || 'gray'} variant="solid" size="sm">
                {application.status}
              </Badge>
              {application.linkedLoanId && (
                <Badge colorPalette="blue" variant="subtle" size="sm">
                  Linked Active Loan #{application.linkedLoanId}
                </Badge>
              )}
            </HStack>
            <Heading size="md" color="#0f172a">{application.employeeName}</Heading>
            <Text fontSize="xs" color="#64748b">
              {application.employeeCode || `EMP-${application.employeeId}`} • {application.department || 'Staff'} • Applied {application.createdAt}
            </Text>
          </Box>
          <Button size="xs" variant="ghost" onClick={onClose}><X size={18} /></Button>
        </Flex>

        <Stack gap={5} p={5}>
          {feedback && (
            <Flex
              gap={2}
              align="center"
              p={3}
              bg={feedback.type === 'error' ? '#fef2f2' : '#ecfdf5'}
              border={`1px solid ${feedback.type === 'error' ? '#fecaca' : '#a7f3d0'}`}
              borderRadius="10px"
              color={feedback.type === 'error' ? '#b91c1c' : '#047857'}
              fontSize="xs"
            >
              {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
              <Text fontWeight="semibold">{feedback.text}</Text>
            </Flex>
          )}

          {/* Key Financial Terms */}
          <SimpleGrid columns={{ base: 2, md: 4 }} gap={3}>
            <Box p={3} bg="#f1f5f9" borderRadius="10px" border="1px solid #e2e8f0">
              <Text fontSize="10px" color="#64748b" fontWeight="bold">REQUESTED AMOUNT</Text>
              <Text fontSize="md" fontWeight="black" color="#0f172a" fontFamily="mono">
                {currency}{application.requestedAmount.toLocaleString()}
              </Text>
            </Box>
            <Box p={3} bg="#f1f5f9" borderRadius="10px" border="1px solid #e2e8f0">
              <Text fontSize="10px" color="#64748b" fontWeight="bold">REPAYMENT TENOR</Text>
              <Text fontSize="md" fontWeight="black" color="#0f172a">
                {application.repaymentMonths} Months
              </Text>
            </Box>
            <Box p={3} bg="#f1f5f9" borderRadius="10px" border="1px solid #e2e8f0">
              <Text fontSize="10px" color="#0f172a" fontWeight="bold">MONTHLY DEDUCTION</Text>
              <Text fontSize="md" fontWeight="black" color="#0f172a" fontFamily="mono">
                {currency}{application.monthlyInstallment.toLocaleString()}
              </Text>
            </Box>
            <Box p={3} bg="#f1f5f9" borderRadius="10px" border="1px solid #e2e8f0">
              <Text fontSize="10px" color="#64748b" fontWeight="bold">START DATE</Text>
              <Text fontSize="sm" fontWeight="bold" color="#0f172a" mt={0.5}>
                {application.proposedStartDate}
              </Text>
            </Box>
          </SimpleGrid>

          <Box p={3.5} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
            <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1}>PURPOSE &amp; JUSTIFICATION</Text>
            <Text fontSize="sm" color="#1e293b">{application.purpose}</Text>
          </Box>

          {/* Approval Chain Stepper */}
          <Box>
            <Text fontSize="xs" fontWeight="bold" color="#334155" mb={2.5}>APPROVAL CHAIN PROGRESS</Text>
            <SimpleGrid columns={{ base: 1, md: Math.min(3, Math.max(1, applicableStages.length)) }} gap={3}>
              {applicableStages.map(stage => {
                const isDone =
                  application.status === 'Approved' ||
                  (application.currentStageOrder !== undefined && stage.stageOrder < application.currentStageOrder);
                const isCurrent =
                  ['Submitted', 'In Review', 'Info Requested'].includes(application.status) &&
                  application.currentStageOrder === stage.stageOrder;
                return (
                  <Box
                    key={stage.id}
                    p={3}
                    borderRadius="10px"
                    border="1px solid"
                    borderColor={isDone ? '#86efac' : isCurrent ? '#93c5fd' : '#e2e8f0'}
                    bg={isDone ? '#f8fafc' : isCurrent ? '#eff6ff' : '#ffffff'}
                  >
                    <Flex justify="space-between" align="center" mb={1}>
                      <Text fontSize="10px" fontWeight="bold" color="#64748b">STAGE {stage.stageOrder}</Text>
                      <Badge size="xs" colorPalette={isDone ? 'green' : isCurrent ? (application.status === 'Info Requested' ? 'purple' : 'blue') : 'gray'}>
                        {isDone ? 'Approved' : isCurrent ? application.status : 'Queued'}
                      </Badge>
                    </Flex>
                    <Text fontSize="xs" fontWeight="bold" color="#0f172a">{stage.stageName}</Text>
                    <Text fontSize="11px" color="#475569" mt={0.5}>
                      Approver: {stage.approverName || stage.approverRole}
                    </Text>
                  </Box>
                );
              })}
            </SimpleGrid>
          </Box>

          {/* Supporting Documents */}
          <Box>
            <Text fontSize="xs" fontWeight="bold" color="#334155" mb={2}>
              SUPPORTING DOCUMENTS ({(application.attachments || []).length})
            </Text>
            {(application.attachments || []).length === 0 ? (
              <Text fontSize="xs" color="#94a3b8" fontStyle="italic">No supporting documents attached.</Text>
            ) : (
              <Stack gap={2}>
                {application.attachments.map(doc => (
                  <Flex key={doc.id} justify="space-between" align="center" p={2.5} bg="#f1f5f9" border="1px solid #e2e8f0" borderRadius="8px">
                    <HStack gap={2}>
                      <FileText size={15} color="#2563eb" />
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#0f172a">{doc.name}</Text>
                        <Text fontSize="10px" color="#64748b">
                          {doc.size} • Uploaded by {doc.uploadedBy} on {doc.uploadedAt}
                        </Text>
                      </Box>
                    </HStack>
                    {doc.data && isSafeDataOrHttpUrl(doc.data) && (
                      <a href={doc.data} download={doc.name} style={{ textDecoration: 'none' }}>
                        <Button size="xs" variant="outline" colorPalette="blue">
                          <Download size={12} /> Download
                        </Button>
                      </a>
                    )}
                  </Flex>
                ))}
              </Stack>
            )}
          </Box>

          {/* Info Request Clarification Box (Applicant Action) */}
          {canRespondToInfo && (
            <Box p={4} bg="#f8fafc" border="1px solid #bfdbfe" borderRadius="12px">
              <Flex align="center" gap={2} mb={2} color="#1d4ed8">
                <HelpCircle size={16} />
                <Text fontSize="xs" fontWeight="bold">ADDITIONAL INFORMATION REQUESTED BY APPROVER</Text>
              </Flex>
              <Text fontSize="xs" color="#1e3a8a" bg="white" p={2.5} borderRadius="8px" border="1px solid #e2e8f0" mb={3}>
                "{application.infoRequestNote}"
              </Text>
              <Textarea
                size="sm"
                bg="white"
                rows={3}
                placeholder="Provide your clarification or explanation here..."
                value={infoResponseText}
                onChange={e => setInfoResponseText(e.target.value)}
                mb={2.5}
              />
              <Flex justify="space-between" align="center" wrap="wrap" gap={2}>
                <label style={{ cursor: 'pointer' }}>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv"
                    style={{ display: 'none' }}
                    onChange={handleResponseFile}
                  />
                  <Flex align="center" gap={1.5} px={3} py={1.5} bg="white" border="1px solid #cbd5e1" borderRadius="8px" fontSize="xs" fontWeight="semibold" color="#334155">
                    <Upload size={13} /> Attach Additional Docs ({responseDocs.length})
                  </Flex>
                </label>
                <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={handleSubmitInfoResponse}>
                  <Send size={14} /> Submit Response &amp; Resume Review
                </Button>
              </Flex>
            </Box>
          )}

          {/* Approver Decision Panel */}
          {canActAsApprover && (
            <Box p={4} bg="#eff6ff" border="1px solid #93c5fd" borderRadius="12px">
              <Flex align="center" gap={2} mb={2} color="#1e40af">
                <ShieldCheck size={16} />
                <Text fontSize="xs" fontWeight="bold">
                  STAGE DECISION — {application.currentStageName} ({application.currentApproverRole})
                </Text>
              </Flex>
              <Textarea
                size="sm"
                bg="white"
                rows={2}
                placeholder="Enter approval remarks, requested clarification details, or rejection reason..."
                value={reviewComment}
                onChange={e => setReviewComment(e.target.value)}
                mb={3}
              />
              <Flex gap={2} wrap="wrap">
                <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={() => handleAction('approve')}>
                  <CheckCircle2 size={14} />
                  {application.currentStageOrder === applicableStages[applicableStages.length - 1]?.stageOrder
                    ? 'Final Approve & Activate Loan'
                    : 'Approve & Forward Stage'}
                </Button>
                <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={() => handleAction('info')}>
                  <HelpCircle size={14} /> Request Additional Info
                </Button>
                <Button size="sm" variant="outline" borderColor="#ef4444" color="#dc2626" _hover={{ bg: '#fef2f2' }} onClick={() => handleAction('reject')}>
                  <XCircle size={14} /> Reject Application
                </Button>
              </Flex>
            </Box>
          )}

          {/* Approval History & Audit Trail */}
          <Box>
            <Text fontSize="xs" fontWeight="bold" color="#334155" mb={2}>APPROVAL HISTORY &amp; AUDIT TRAIL</Text>
            <Stack gap={2}>
              {(application.approvalHistory || []).map(entry => (
                <Box key={entry.id} p={3} bg="#f1f5f9" borderRadius="10px" border="1px solid #e2e8f0">
                  <Flex justify="space-between" align="center" wrap="wrap" gap={1}>
                    <HStack gap={2}>
                      <Badge
                        size="xs"
                        colorPalette={
                          entry.action.includes('Approved') ? 'green'
                            : entry.action === 'Rejected' ? 'red'
                            : entry.action === 'Info Requested' ? 'purple'
                            : 'blue'
                        }
                      >
                        {entry.action}
                      </Badge>
                      <Text fontSize="xs" fontWeight="bold" color="#0f172a">{entry.stageName}</Text>
                    </HStack>
                    <Text fontSize="10px" color="#64748b" fontFamily="mono">{entry.timestamp}</Text>
                  </Flex>
                  <Text fontSize="11px" color="#475569" mt={1}>
                    By <strong>{entry.actorName}</strong> ({entry.actorRole})
                  </Text>
                  {entry.comments && (
                    <Text fontSize="xs" color="#334155" mt={1} bg="white" p={2} borderRadius="6px" border="1px solid #e2e8f0">
                      {entry.comments}
                    </Text>
                  )}
                </Box>
              ))}
            </Stack>
          </Box>

          {/* Footer */}
          <Flex justify="space-between" align="center" pt={2} borderTop="1px solid #e2e8f0">
            <Box>
              {isApplicant && ['Submitted', 'In Review', 'Info Requested'].includes(application.status) && (
                <Button size="xs" variant="outline" colorPalette="red" onClick={handleWithdraw}>
                  Withdraw Application
                </Button>
              )}
            </Box>
            <Button size="sm" variant="outline" onClick={onClose}>Close</Button>
          </Flex>
        </Stack>
      </Box>
    </Flex>
  );
};

// ---------------------------------------------------------------------------
// 3. Dedicated Loan Approval Roles & Approval Chain Configuration Panel
// ---------------------------------------------------------------------------
export const LoanApprovalStagesConfigPanel: React.FC = () => {
  const {
    activeCompany,
    activeRole,
    currentUser,
    effectivePermissions,
    loanApprovalStages,
    loanRoleAssignments,
    assignLoanApprovalRole,
    revokeLoanApprovalRole,
    roles,
    users,
    saveLoanApprovalStages
  } = useERP();

  const canManage = loanWorkflowService.canManageLoanRoles({
    userId: currentUser?.id,
    role: activeRole,
    companyId: activeCompany.id
  });
  const canConfigure = loanWorkflowService.canConfigureStages(activeRole, effectivePermissions, currentUser?.id, activeCompany.id);

  const [draftStages, setDraftStages] = useState<LoanApprovalStage[]>(() =>
    [...loanApprovalStages].sort((a, b) => a.stageOrder - b.stageOrder)
  );
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [roleStatusMsg, setRoleStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const activeUsers = useMemo(
    () => users.filter(u => u.status === 'active'),
    [users]
  );

  const [selectedUserId, setSelectedUserId] = useState<string>(() => (activeUsers[0] ? String(activeUsers[0].id) : ''));
  const [selectedLoanRole, setSelectedLoanRole] = useState<DedicatedLoanApprovalRole>('Loan Eligibility Reviewer');

  const legacySystemRoles = useMemo(() => {
    const names = Array.from(new Set(roles.map(r => normalizeRoleName(r.name))));
    return names.length > 0
      ? names
      : ['HR Manager', 'Finance Manager', 'Accountant', 'Managing Director', 'Project Manager', 'Super Admin'];
  }, [roles]);

  const countHoldersForRole = (roleName: string) =>
    loanRoleAssignments.filter(a => a.isActive && a.loanRole === roleName).length;

  const handleAssignRole = (e: React.FormEvent) => {
    e.preventDefault();
    setRoleStatusMsg(null);
    const uid = Number(selectedUserId || activeUsers[0]?.id);
    if (!uid) {
      setRoleStatusMsg({ type: 'error', text: 'Please select a staff account.' });
      return;
    }
    const res = assignLoanApprovalRole({ userId: uid, loanRole: selectedLoanRole });
    if (!res.success) {
      setRoleStatusMsg({ type: 'error', text: res.error || 'Could not assign role.' });
      return;
    }
    setRoleStatusMsg({
      type: 'success',
      text: `Assigned "${selectedLoanRole}" to ${res.assignment?.userName}. They can now act on matching Advance & Loan stages.`
    });
  };

  const handleRevokeRole = (assignmentId: number, userName: string, roleName: string) => {
    setRoleStatusMsg(null);
    const res = revokeLoanApprovalRole(assignmentId);
    if (!res.success) {
      setRoleStatusMsg({ type: 'error', text: res.error || 'Failed to revoke role.' });
      return;
    }
    setRoleStatusMsg({ type: 'success', text: `Revoked "${roleName}" from ${userName}.` });
  };

  const addStage = () => {
    setDraftStages(prev => [
      ...prev,
      {
        id: Date.now(),
        companyId: activeCompany.id,
        stageOrder: prev.length + 1,
        stageName: `Approval Stage ${prev.length + 1}`,
        approverRole: 'Loan Finance Approver',
        minAmount: 0,
        isActive: true,
        requiresComment: false,
        description: ''
      }
    ]);
  };

  const updateStage = (idx: number, patch: Partial<LoanApprovalStage>) => {
    setDraftStages(prev => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const moveStage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftStages.length) return;
    const copy = [...draftStages];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setDraftStages(copy.map((s, i) => ({ ...s, stageOrder: i + 1 })));
  };

  const removeStage = (idx: number) => {
    setDraftStages(prev => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, stageOrder: i + 1 })));
  };

  const handleSave = () => {
    setStatusMsg(null);
    const res = saveLoanApprovalStages(draftStages);
    if (!res.success) {
      setStatusMsg({ type: 'error', text: res.error || 'Failed to save approval chain.' });
      return;
    }
    if (res.stages) setDraftStages(res.stages);
    setStatusMsg({ type: 'success', text: 'Advance & Loan approval chain saved and active for all new submissions.' });
  };

  return (
    <Stack gap={5}>
      {/* SECTION A: Dedicated Loan Approval Roles & Delegation */}
      <Card.Root bg="white" borderRadius="14px" p={5} border="1px solid #e2e8f0">
        <Flex justify="space-between" align="flex-start" mb={4} wrap="wrap" gap={3}>
          <Box>
            <Flex align="center" gap={2}>
              <ShieldCheck size={18} color="#2563eb" />
              <Heading size="sm" color="#0f172a">Dedicated Advance &amp; Loan Approval Roles</Heading>
              <Badge size="xs" colorPalette={canManage ? 'blue' : 'gray'} variant="subtle">
                {canManage ? 'Authorized to Assign' : 'View Only'}
              </Badge>
            </Flex>
            <Text fontSize="xs" color="#64748b" mt={1}>
              Advances and Staff Loans follow a dedicated requisition-style approval chain separate from general HR/Finance roles. Only the <strong>Super Admin</strong> and staff appointed as <strong>Loan Approval Administrator</strong> can grant or revoke these roles.
            </Text>
          </Box>
        </Flex>

        {/* Dedicated Role Directory Overview */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} gap={3} mb={4}>
          {DEDICATED_LOAN_APPROVAL_ROLES.map(item => {
            const holders = countHoldersForRole(item.role);
            return (
              <Box
                key={item.role}
                p={3}
                borderRadius="10px"
                border="1px solid"
                borderColor={item.isDelegationAdmin ? '#bfdbfe' : '#e2e8f0'}
                bg={item.isDelegationAdmin ? '#eff6ff' : '#f8fafc'}
              >
                <Flex justify="space-between" align="center" mb={1}>
                  <Text fontSize="xs" fontWeight="bold" color="#0f172a">{item.role}</Text>
                  <Badge size="xs" colorPalette={holders > 0 ? 'blue' : 'gray'} variant="solid">
                    {holders} staff
                  </Badge>
                </Flex>
                <Text fontSize="11px" color="#475569" lineHeight="1.35">{item.description}</Text>
              </Box>
            );
          })}
        </SimpleGrid>

        {!canManage && (
          <Box p={3} mb={4} bg="#f8fafc" border="1px solid #e2e8f0" borderRadius="10px" fontSize="xs" color="#334155">
            Only the <strong>Super Admin</strong> or a staff member appointed as <strong>Loan Approval Administrator</strong> can assign or revoke dedicated loan approval roles.
          </Box>
        )}

        {roleStatusMsg && (
          <Box
            p={3}
            mb={4}
            bg={roleStatusMsg.type === 'error' ? '#fef2f2' : '#eff6ff'}
            border={`1px solid ${roleStatusMsg.type === 'error' ? '#fecaca' : '#bfdbfe'}`}
            borderRadius="10px"
            fontSize="xs"
            color={roleStatusMsg.type === 'error' ? '#b91c1c' : '#1d4ed8'}
            fontWeight="semibold"
          >
            {roleStatusMsg.text}
          </Box>
        )}

        {canManage && (
          <form onSubmit={handleAssignRole}>
            <Flex
              gap={3}
              align="flex-end"
              wrap="wrap"
              p={3.5}
              mb={4}
              bg="#f8fafc"
              borderRadius="12px"
              border="1px solid #e2e8f0"
            >
              <Box flex="1" minW="220px">
                <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1}>Select Staff Account</Text>
                <NativeSelect.Root size="sm">
                  <NativeSelect.Field
                    value={selectedUserId || (activeUsers[0] ? String(activeUsers[0].id) : '')}
                    onChange={e => setSelectedUserId(e.target.value)}
                  >
                    {activeUsers.map(u => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role}) — {u.email}
                      </option>
                    ))}
                  </NativeSelect.Field>
                </NativeSelect.Root>
              </Box>
              <Box flex="1" minW="230px">
                <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1}>Dedicated Loan Approval Role</Text>
                <NativeSelect.Root size="sm">
                  <NativeSelect.Field
                    value={selectedLoanRole}
                    onChange={e => setSelectedLoanRole(e.target.value as DedicatedLoanApprovalRole)}
                  >
                    {DEDICATED_LOAN_APPROVAL_ROLES.map(r => (
                      <option key={r.role} value={r.role}>
                        {r.label}
                      </option>
                    ))}
                  </NativeSelect.Field>
                </NativeSelect.Root>
              </Box>
              <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} type="submit" fontWeight="bold">
                <UserPlus size={14} /> Grant Dedicated Role
              </Button>
            </Flex>
          </form>
        )}

        {/* Active Role Assignments Table */}
        <Box overflowX="auto">
          <Table.Root size="sm" variant="outline">
            <Table.Header bg="#f8fafc">
              <Table.Row>
                <Table.ColumnHeader fontSize="11px">Appointed Staff</Table.ColumnHeader>
                <Table.ColumnHeader fontSize="11px">System Role</Table.ColumnHeader>
                <Table.ColumnHeader fontSize="11px">Dedicated Loan Role</Table.ColumnHeader>
                <Table.ColumnHeader fontSize="11px">Appointed By</Table.ColumnHeader>
                <Table.ColumnHeader fontSize="11px">Assigned On</Table.ColumnHeader>
                {canManage && <Table.ColumnHeader fontSize="11px" textAlign="right">Action</Table.ColumnHeader>}
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {loanRoleAssignments.length === 0 ? (
                <Table.Row>
                  <Table.Cell colSpan={canManage ? 6 : 5} textAlign="center" py={6} color="#64748b" fontSize="xs">
                    No staff have been assigned dedicated loan approval roles yet. Super Admin can still approve any stage or appoint staff above.
                  </Table.Cell>
                </Table.Row>
              ) : (
                loanRoleAssignments.map(assignment => (
                  <Table.Row key={assignment.id} _hover={{ bg: '#f8fafc' }}>
                    <Table.Cell>
                      <Text fontSize="xs" fontWeight="bold" color="#0f172a">{assignment.userName}</Text>
                      {assignment.userEmail && (
                        <Text fontSize="10px" color="#64748b">{assignment.userEmail}</Text>
                      )}
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="#475569">{assignment.userSystemRole || 'Staff'}</Table.Cell>
                    <Table.Cell>
                      <Badge
                        size="xs"
                        colorPalette={assignment.loanRole === 'Loan Approval Administrator' ? 'blue' : 'gray'}
                        variant={assignment.loanRole === 'Loan Approval Administrator' ? 'solid' : 'subtle'}
                      >
                        <UserCheck size={11} style={{ marginRight: 4 }} />
                        {assignment.loanRole}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell fontSize="xs" color="#334155">{assignment.assignedBy}</Table.Cell>
                    <Table.Cell fontSize="11px" color="#64748b" fontFamily="mono">{assignment.assignedAt.slice(0, 16)}</Table.Cell>
                    {canManage && (
                      <Table.Cell textAlign="right">
                        <Button
                          size="xs"
                          variant="ghost"
                          color="#dc2626"
                          _hover={{ bg: '#fef2f2' }}
                          onClick={() => handleRevokeRole(assignment.id, assignment.userName, assignment.loanRole)}
                        >
                          <Trash2 size={13} /> Revoke
                        </Button>
                      </Table.Cell>
                    )}
                  </Table.Row>
                ))
              )}
            </Table.Body>
          </Table.Root>
        </Box>
      </Card.Root>

      {/* SECTION B: Requisition-Style Approval Stages Configuration */}
      <Card.Root bg="white" borderRadius="14px" p={5} border="1px solid #e2e8f0">
        <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={2}>
          <Box>
            <Flex align="center" gap={2}>
              <Settings size={18} color="#2563eb" />
              <Heading size="sm" color="#0f172a">Advance &amp; Loan Approval Chain Stages</Heading>
            </Flex>
            <Text fontSize="xs" color="#64748b" mt={0.5}>
              Configure the sequential requisition-style stages that all Staff Loan Applications and Salary Advances pass through.
            </Text>
          </Box>
          {canConfigure && (
            <HStack gap={2}>
              <Button size="xs" variant="outline" colorPalette="blue" onClick={addStage}>
                <Plus size={14} /> Add Stage
              </Button>
              <Button size="xs" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={handleSave}>
                Save Approval Chain
              </Button>
            </HStack>
          )}
        </Flex>

        {!canConfigure && (
          <Box p={3} mb={4} bg="#f1f5f9" border="1px solid #e2e8f0" borderRadius="10px" fontSize="xs" color="#0f172a">
            View-only mode: Only the <strong>Super Admin</strong> or an appointed <strong>Loan Approval Administrator</strong> can modify approval stages.
          </Box>
        )}

        {statusMsg && (
          <Box
            p={3}
            mb={4}
            bg={statusMsg.type === 'error' ? '#fef2f2' : '#eff6ff'}
            border={`1px solid ${statusMsg.type === 'error' ? '#fecaca' : '#bfdbfe'}`}
            borderRadius="10px"
            fontSize="xs"
            color={statusMsg.type === 'error' ? '#b91c1c' : '#1d4ed8'}
            fontWeight="semibold"
          >
            {statusMsg.text}
          </Box>
        )}

        <Stack gap={3}>
          {draftStages.map((stage, idx) => {
            const holdersCount = countHoldersForRole(stage.approverRole);
            const isDedicated = DEDICATED_LOAN_APPROVAL_ROLES.some(r => r.role === stage.approverRole);
            return (
              <Box
                key={stage.id}
                p={4}
                borderRadius="12px"
                border="1px solid"
                borderColor={stage.isActive ? '#cbd5e1' : '#e2e8f0'}
                bg={stage.isActive ? '#ffffff' : '#f8fafc'}
                opacity={stage.isActive ? 1 : 0.7}
              >
                <Flex justify="space-between" align="center" mb={3} wrap="wrap" gap={2}>
                  <HStack gap={2}>
                    <Badge colorPalette="blue" variant="solid">Stage {idx + 1}</Badge>
                    <Badge colorPalette={stage.isActive ? 'green' : 'gray'} variant="subtle">
                      {stage.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                    {isDedicated && (
                      <Badge colorPalette={holdersCount > 0 ? 'blue' : 'yellow'} variant="subtle">
                        {holdersCount > 0 ? `${holdersCount} appointed approver${holdersCount > 1 ? 's' : ''}` : 'No staff appointed yet (Super Admin fallback)'}
                      </Badge>
                    )}
                  </HStack>
                  {canConfigure && (
                    <HStack gap={1}>
                      <Button size="xs" variant="ghost" onClick={() => moveStage(idx, -1)} disabled={idx === 0} title="Move Up">
                        <ArrowUp size={13} />
                      </Button>
                      <Button size="xs" variant="ghost" onClick={() => moveStage(idx, 1)} disabled={idx === draftStages.length - 1} title="Move Down">
                        <ArrowDown size={13} />
                      </Button>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => updateStage(idx, { isActive: !stage.isActive })}
                      >
                        {stage.isActive ? 'Disable' : 'Enable'}
                      </Button>
                      <Button size="xs" variant="ghost" color="#dc2626" onClick={() => removeStage(idx)} disabled={draftStages.length <= 1}>
                        <Trash2 size={13} />
                      </Button>
                    </HStack>
                  )}
                </Flex>

                <SimpleGrid columns={{ base: 1, md: 4 }} gap={3}>
                  <Box>
                    <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1}>Stage Name</Text>
                    <Input
                      size="sm"
                      disabled={!canConfigure}
                      value={stage.stageName}
                      onChange={e => updateStage(idx, { stageName: e.target.value })}
                    />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1}>Dedicated Approver Role</Text>
                    <NativeSelect.Root size="sm" disabled={!canConfigure}>
                      <NativeSelect.Field
                        value={stage.approverRole}
                        onChange={e => updateStage(idx, { approverRole: e.target.value })}
                      >
                        <optgroup label="Dedicated Loan Approval Roles">
                          {DEDICATED_LOAN_APPROVAL_ROLES.filter(r => !r.isDelegationAdmin).map(r => (
                            <option key={r.role} value={r.role}>{r.role}</option>
                          ))}
                        </optgroup>
                        <optgroup label="System Roles (Legacy)">
                          {legacySystemRoles.map(r => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </optgroup>
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1}>Specific Approver (Optional)</Text>
                    <NativeSelect.Root size="sm" disabled={!canConfigure}>
                      <NativeSelect.Field
                        value={stage.approverUserId ? String(stage.approverUserId) : ''}
                        onChange={e => {
                          const uid = e.target.value ? Number(e.target.value) : undefined;
                          const found = activeUsers.find(u => u.id === uid);
                          updateStage(idx, { approverUserId: uid, approverName: found?.name });
                        }}
                      >
                        <option value="">Any Appointed Staff with Role</option>
                        {activeUsers.map(u => (
                          <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                        ))}
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1}>
                      Min Amount Threshold ({activeCompany.currency})
                    </Text>
                    <Input
                      size="sm"
                      type="number"
                      min={0}
                      disabled={!canConfigure}
                      value={stage.minAmount ?? 0}
                      onChange={e => updateStage(idx, { minAmount: Number(e.target.value) || 0 })}
                    />
                  </Box>
                </SimpleGrid>

                <Flex mt={2.5} gap={4} align="center" wrap="wrap">
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475569', cursor: canConfigure ? 'pointer' : 'default' }}>
                    <input
                      type="checkbox"
                      disabled={!canConfigure}
                      checked={Boolean(stage.requiresComment)}
                      onChange={e => updateStage(idx, { requiresComment: e.target.checked })}
                    />
                    Require written review comment before approval
                  </label>
                  <Input
                    size="xs"
                    flex="1"
                    minW="220px"
                    disabled={!canConfigure}
                    placeholder="Stage guidance / verification checklist..."
                    value={stage.description || ''}
                    onChange={e => updateStage(idx, { description: e.target.value })}
                  />
                </Flex>
              </Box>
            );
          })}
        </Stack>
      </Card.Root>
    </Stack>
  );
};

// ---------------------------------------------------------------------------
// 4. Main Loan Applications Queue & Tracking Sub-Tab (Inside HR Module)
// ---------------------------------------------------------------------------
export const LoanApplicationsSubTab: React.FC = () => {
  const {
    activeCompany,
    activeRole,
    currentUser,
    effectivePermissions,
    staffLoanApplications,
    canPerform
  } = useERP();

  const [filterMode, setFilterMode] = useState<'all' | 'my_queue' | 'in_review' | 'info_requested' | 'approved' | 'rejected'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);

  const currency = activeCompany.currency || '₦';

  const selectedApp = useMemo(
    () => staffLoanApplications.find(a => a.id === selectedAppId) || null,
    [staffLoanApplications, selectedAppId]
  );

  const myLoanRoles = useMemo(
    () => loanWorkflowService.getUserLoanRoles(currentUser?.id, activeCompany.id),
    [currentUser?.id, activeCompany.id, staffLoanApplications]
  );

  const myQueueCount = useMemo(
    () =>
      staffLoanApplications.filter(a =>
        loanWorkflowService.canUserActOnApplication(a, {
          userId: currentUser?.id,
          role: activeRole,
          companyId: activeCompany.id,
          effectivePermissions
        })
      ).length,
    [staffLoanApplications, currentUser?.id, activeRole, activeCompany.id, effectivePermissions]
  );

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffLoanApplications.filter(app => {
      if (filterMode === 'my_queue') {
        if (!loanWorkflowService.canUserActOnApplication(app, { userId: currentUser?.id, role: activeRole, companyId: activeCompany.id, effectivePermissions })) {
          return false;
        }
      } else if (filterMode === 'in_review' && !['Submitted', 'In Review'].includes(app.status)) {
        return false;
      } else if (filterMode === 'info_requested' && app.status !== 'Info Requested') {
        return false;
      } else if (filterMode === 'approved' && app.status !== 'Approved') {
        return false;
      } else if (filterMode === 'rejected' && !['Rejected', 'Cancelled'].includes(app.status)) {
        return false;
      }

      if (!q) return true;
      return (
        app.applicationNo.toLowerCase().includes(q) ||
        app.employeeName.toLowerCase().includes(q) ||
        (app.department || '').toLowerCase().includes(q) ||
        app.purpose.toLowerCase().includes(q)
      );
    });
  }, [staffLoanApplications, filterMode, searchQuery, currentUser?.id, activeRole, activeCompany.id, effectivePermissions]);

  const totalPendingAmt = staffLoanApplications
    .filter(a => ['Submitted', 'In Review', 'Info Requested'].includes(a.status))
    .reduce((s, a) => s + a.requestedAmount, 0);

  return (
    <Stack gap={4}>
      {/* Active User's Dedicated Loan Approval Authority Banner */}
      <Flex
        justify="space-between"
        align="center"
        wrap="wrap"
        gap={2}
        px={3.5}
        py={2.5}
        bg="#f8fafc"
        border="1px solid #e2e8f0"
        borderRadius="10px"
      >
        <Flex align="center" gap={2} wrap="wrap">
          <ShieldCheck size={15} color="#2563eb" />
          <Text fontSize="xs" fontWeight="bold" color="#0f172a">Your Dedicated Loan Approval Authority:</Text>
          {normalizeRoleName(activeRole) === 'Super Admin' ? (
            <Badge size="xs" colorPalette="blue" variant="solid">Super Admin (Full Approval &amp; Role Delegation)</Badge>
          ) : myLoanRoles.length > 0 ? (
            myLoanRoles.map(r => (
              <Badge key={r} size="xs" colorPalette="blue" variant="subtle">{r}</Badge>
            ))
          ) : (
            <Text fontSize="xs" color="#64748b">Standard Applicant (No dedicated loan approval role assigned)</Text>
          )}
        </Flex>
      </Flex>

      {/* KPI Summary Bar */}
      <SimpleGrid columns={{ base: 2, md: 4 }} gap={3}>
        <Card.Root p={3.5} bg="white" border="1px solid #e2e8f0" borderRadius="12px">
          <Text fontSize="11px" color="#64748b" fontWeight="bold">TOTAL APPLICATIONS</Text>
          <Text fontSize="xl" fontWeight="black" color="#0f172a">{staffLoanApplications.length}</Text>
        </Card.Root>
        <Card.Root p={3.5} bg={myQueueCount > 0 ? '#eff6ff' : 'white'} border="1px solid" borderColor={myQueueCount > 0 ? '#93c5fd' : '#e2e8f0'} borderRadius="12px">
          <Text fontSize="11px" color="#1d4ed8" fontWeight="bold">AWAITING MY APPROVAL</Text>
          <Text fontSize="xl" fontWeight="black" color="#1d4ed8">{myQueueCount}</Text>
        </Card.Root>
        <Card.Root p={3.5} bg="white" border="1px solid #e2e8f0" borderRadius="12px">
          <Text fontSize="11px" color="#b45309" fontWeight="bold">PENDING LOAN VALUE</Text>
          <Text fontSize="lg" fontWeight="black" color="#b45309" fontFamily="mono">
            {currency}{totalPendingAmt.toLocaleString()}
          </Text>
        </Card.Root>
        <Card.Root p={3.5} bg="white" border="1px solid #e2e8f0" borderRadius="12px">
          <Text fontSize="11px" color="#15803d" fontWeight="bold">APPROVED &amp; SYNCED</Text>
          <Text fontSize="xl" fontWeight="black" color="#15803d">
            {staffLoanApplications.filter(a => a.status === 'Approved').length}
          </Text>
        </Card.Root>
      </SimpleGrid>

      {/* Filters & Apply CTA */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <Flex gap={1.5} wrap="wrap">
          {[
            { id: 'all', label: 'All Applications' },
            { id: 'my_queue', label: `My Approval Queue (${myQueueCount})` },
            { id: 'in_review', label: 'In Review' },
            { id: 'info_requested', label: 'Info Requested' },
            { id: 'approved', label: 'Approved' },
            { id: 'rejected', label: 'Rejected / Closed' }
          ].map(tab => (
            <Button
              key={tab.id}
              size="xs"
              variant={filterMode === tab.id ? 'solid' : 'outline'}
              colorPalette={filterMode === tab.id ? 'blue' : 'gray'}
              onClick={() => setFilterMode(tab.id as any)}
            >
              {tab.label}
            </Button>
          ))}
        </Flex>

        <HStack gap={2}>
          <Box position="relative" w={{ base: '180px', sm: '230px' }}>
            <Box position="absolute" left={2.5} top="50%" transform="translateY(-50%)" color="#94a3b8" pointerEvents="none">
              <Search size={14} />
            </Box>
            <Input
              size="xs"
              pl={8}
              bg="white"
              placeholder="Search app #, staff, purpose..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </Box>
          <Button size="xs" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={() => setShowApplyModal(true)}>
            <Plus size={14} /> New Loan Application
          </Button>
        </HStack>
      </Flex>

      {/* Applications Table */}
      <Card.Root bg="white" borderRadius="14px" border="1px solid #e2e8f0" overflowX="auto">
        <Table.Root size="sm">
          <Table.Header bg="#f8fafc">
            <Table.Row>
              <Table.ColumnHeader fontSize="11px">App # &amp; Date</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px">Applicant</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px">Amount &amp; Tenor</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px">Current Stage / Approver</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px">Docs</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px">Status</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px" textAlign="right">Action</Table.ColumnHeader>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {filteredApps.length === 0 ? (
              <Table.Row>
                <Table.Cell colSpan={7} textAlign="center" py={10} color="#64748b" fontSize="xs">
                  <Clock size={26} color="#94a3b8" style={{ margin: '0 auto 8px' }} />
                  No staff loan applications match this filter yet. Click "New Loan Application" to submit one.
                </Table.Cell>
              </Table.Row>
            ) : (
              filteredApps.map(app => {
                const canAct = loanWorkflowService.canUserActOnApplication(app, {
                  userId: currentUser?.id,
                  role: activeRole,
                  companyId: activeCompany.id,
                  effectivePermissions
                });
                return (
                  <Table.Row key={app.id} _hover={{ bg: '#f8fafc' }}>
                    <Table.Cell>
                      <Text fontFamily="mono" fontWeight="bold" fontSize="xs" color="#2563eb">{app.applicationNo}</Text>
                      <Text fontSize="10px" color="#64748b">{app.createdAt.slice(0, 10)}</Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Text fontWeight="bold" fontSize="xs" color="#0f172a">{app.employeeName}</Text>
                      <Text fontSize="10px" color="#64748b">{app.department || 'Staff'}</Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Text fontWeight="bold" fontSize="xs" fontFamily="mono" color="#0f172a">
                        {currency}{app.requestedAmount.toLocaleString()}
                      </Text>
                      <Text fontSize="10px" color="#0f172a" fontFamily="mono">
                        {currency}{app.monthlyInstallment.toLocaleString()}/mo × {app.repaymentMonths}m
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      {app.status === 'Approved' ? (
                        <Text fontSize="xs" color="#15803d" fontWeight="semibold">
                          Completed • Loan #{app.linkedLoanId}
                        </Text>
                      ) : app.status === 'Rejected' || app.status === 'Cancelled' ? (
                        <Text fontSize="xs" color="#64748b">Closed</Text>
                      ) : (
                        <Box>
                          <Text fontSize="xs" fontWeight="semibold" color="#0f172a">
                            Stage {app.currentStageOrder}/{app.totalStages}: {app.currentStageName}
                          </Text>
                          <Text fontSize="10px" color="#2563eb">
                            Pending: {app.currentApproverRole}
                          </Text>
                        </Box>
                      )}
                    </Table.Cell>
                    <Table.Cell>
                      <Badge size="xs" colorPalette={(app.attachments || []).length > 0 ? 'blue' : 'gray'} variant="subtle">
                        {(app.attachments || []).length} file{(app.attachments || []).length !== 1 ? 's' : ''}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge size="xs" colorPalette={STATUS_PALETTE[app.status] || 'gray'} variant="solid">
                        {app.status}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell textAlign="right">
                      <Button
                        size="xs"
                        variant={canAct ? 'solid' : 'outline'}
                        colorPalette={canAct ? 'blue' : 'gray'}
                        onClick={() => setSelectedAppId(app.id)}
                      >
                        <Eye size={13} /> {canAct ? 'Review & Decide' : 'View Details'}
                      </Button>
                    </Table.Cell>
                  </Table.Row>
                );
              })
            )}
          </Table.Body>
        </Table.Root>
      </Card.Root>

      <LoanApplicationModal
        isOpen={showApplyModal}
        onClose={() => setShowApplyModal(false)}
        allowSelectEmployee={canPerform('hr', 'create') || activeRole === 'Super Admin'}
        onSubmitted={app => setSelectedAppId(app.id)}
      />

      <LoanApplicationDetailModal
        application={selectedApp}
        onClose={() => setSelectedAppId(null)}
      />
    </Stack>
  );
};
