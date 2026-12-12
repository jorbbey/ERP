import React, { useState } from 'react';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Badge,
  SimpleGrid,
  Card,
  Table,
  Input,
  NativeSelect,
  Stack,
  Textarea,
  Progress
} from '@chakra-ui/react';
import { useERP } from '../../../context/ERPContext';
import { SalaryAdvance, EmployeeLoan, LoanPaymentRecord } from '../../../types';
import {
  DollarSign,
  CreditCard,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  ShieldCheck,
  Calendar,
  AlertCircle,
  Receipt,
  Printer,
  Search,
  FileText,
  History,
  Building2,
  ExternalLink,
  Eye,
  HelpCircle,
  Send,
  X
} from 'lucide-react';
import { loanWorkflowService } from '../../../services/loanWorkflowService';
import { LoanApplicationsSubTab } from './LoanApplicationsSubTab';

export const AdvancesLoansTab: React.FC = () => {
  const {
    salaryAdvances,
    requestSalaryAdvance,
    approveSalaryAdvanceStage,
    requestSalaryAdvanceInfo,
    submitSalaryAdvanceInfoResponse,
    rejectSalaryAdvance,
    employeeLoans,
    createEmployeeLoan,
    markLoanInstallmentPaid,
    loanPayments,
    recordLoanPayment,
    employees,
    activeCompany,
    currentUser,
    currentUserName,
    activeRole,
    staffLoanApplications
  } = useERP();

  const [activeSubTab, setActiveSubTab] = useState<'applications' | 'advances' | 'loans' | 'history'>('applications');

  // Advances Form
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advanceForm, setAdvanceForm] = useState({
    employeeId: employees[0]?.id || 1,
    amount: 500,
    deductionMonth: 'November 2026',
    reason: 'Emergency medical support'
  });

  // Loans Form
  const [showLoanModal, setShowLoanModal] = useState(false);
  const [loanForm, setLoanForm] = useState({
    employeeId: employees[0]?.id || 1,
    totalAmount: 3000,
    monthlyDeduction: 300,
    startDate: new Date().toISOString().split('T')[0]
  });

  // Pay Installment modal
  const [payingLoan, setPayingLoan] = useState<EmployeeLoan | null>(null);
  const [installmentAmount, setInstallmentAmount] = useState(300);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<'Payroll Deduction' | 'Direct Bank Transfer' | 'Cash Deposit' | 'Cheque'>('Direct Bank Transfer');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  // Selected Loan for Historical Ledger View
  const [selectedLoanForHistory, setSelectedLoanForHistory] = useState<EmployeeLoan | null>(null);

  // Selected Payment Record for Printable Receipt Slip
  const [selectedReceipt, setSelectedReceipt] = useState<LoanPaymentRecord | null>(null);

  // History Tab Search & Filters
  const [historySearch, setHistorySearch] = useState('');
  const [historyMethodFilter, setHistoryMethodFilter] = useState('All');

  // Direct Outside Payment Modal (from History tab)
  const [showDirectPaymentModal, setShowDirectPaymentModal] = useState(false);
  const [directPayForm, setDirectPayForm] = useState({
    loanId: employeeLoans[0]?.id || 1,
    amount: 500,
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMethod: 'Direct Bank Transfer' as const,
    referenceNumber: `REC-TXN-${Math.floor(100000 + Math.random() * 900000)}`,
    notes: 'Direct recovery payment'
  });

  // Requisition-style Salary Advance Review Modal State
  const [selectedAdvanceId, setSelectedAdvanceId] = useState<number | null>(null);
  const [advanceReviewComment, setAdvanceReviewComment] = useState('');
  const [advanceInfoResponse, setAdvanceInfoResponse] = useState('');
  const [advanceFeedback, setAdvanceFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [advanceFilter, setAdvanceFilter] = useState<'all' | 'my_queue' | 'in_review' | 'approved' | 'rejected'>('all');

  const selectedAdvance = salaryAdvances.find(a => a.id === selectedAdvanceId) || null;
  const myAdvanceQueueCount = salaryAdvances.filter(a =>
    loanWorkflowService.canUserActOnAdvance(a, {
      userId: currentUser?.id,
      role: activeRole,
      companyId: activeCompany.id
    })
  ).length;

  const handleRequestAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find(e => e.id === Number(advanceForm.employeeId));
    if (!emp) return;

    requestSalaryAdvance({
      employeeId: emp.id,
      employeeName: emp.name,
      amount: Number(advanceForm.amount) || 100,
      deductionMonth: advanceForm.deductionMonth,
      reason: advanceForm.reason.trim()
    });

    setShowAdvanceModal(false);
  };

  const handleCreateLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find(e => e.id === Number(loanForm.employeeId));
    if (!emp) return;

    createEmployeeLoan({
      employeeId: emp.id,
      employeeName: emp.name,
      totalAmount: Number(loanForm.totalAmount) || 1000,
      monthlyDeduction: Number(loanForm.monthlyDeduction) || 100,
      startDate: loanForm.startDate
    });

    setShowLoanModal(false);
  };

  const handlePayInstallment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingLoan) return;

    const ref = paymentReference.trim() || `REC-${Date.now().toString().slice(-6)}`;
    markLoanInstallmentPaid(payingLoan.id, Number(installmentAmount) || 0, {
      paymentMethod,
      referenceNumber: ref,
      notes: paymentNotes.trim() || `Outside loan repayment via ${paymentMethod}`
    });
    setPayingLoan(null);
  };

  const handleDirectPaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetLoan = employeeLoans.find(l => l.id === Number(directPayForm.loanId));
    if (!targetLoan) return;

    const remaining = Math.max(0, targetLoan.totalAmount - targetLoan.repaidAmount);
    const payAmt = Math.min(remaining, Math.max(1, Number(directPayForm.amount) || 0));

    markLoanInstallmentPaid(targetLoan.id, payAmt, {
      paymentMethod: directPayForm.paymentMethod,
      referenceNumber: directPayForm.referenceNumber.trim() || `REC-${Date.now().toString().slice(-6)}`,
      notes: directPayForm.notes.trim() || `Direct staff repayment`
    });

    setShowDirectPaymentModal(false);
  };

  // Metrics
  const totalAdvancesSum = salaryAdvances.reduce((sum, a) => sum + a.amount, 0);
  const pendingAdvancesCount = salaryAdvances.filter(a => ['Pending', 'In Review', 'Info Requested'].includes(a.status)).length;

  const totalLoansSum = employeeLoans.reduce((sum, l) => sum + l.totalAmount, 0);
  const totalRepaidSum = employeeLoans.reduce((sum, l) => sum + l.repaidAmount, 0);
  const totalOutstanding = Math.max(0, totalLoansSum - totalRepaidSum);

  return (
    <Stack gap={6}>
      {/* Metric Cards */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={4}>
        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center">
            <Box>
              <Text fontSize="xs" fontWeight="semibold" color="#64748b">Total Advances Disbursed</Text>
              <Heading size="xl" color="#0f172a" mt={1}>
                {activeCompany.currency} {totalAdvancesSum.toLocaleString()}
              </Heading>
              <Text fontSize="11px" color="#b45309" mt={1}>{pendingAdvancesCount} Requests Pending</Text>
            </Box>
            <Box p={3} borderRadius="12px" bg="#f1f5f9" color="#b45309">
              <DollarSign size={22} />
            </Box>
          </Flex>
        </Card.Root>

        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center">
            <Box>
              <Text fontSize="xs" fontWeight="semibold" color="#64748b">Total Loan Principal</Text>
              <Heading size="xl" color="#2563eb" mt={1}>
                {activeCompany.currency} {totalLoansSum.toLocaleString()}
              </Heading>
              <Text fontSize="11px" color="#2563eb" mt={1}>{employeeLoans.length} Loans Granted</Text>
            </Box>
            <Box p={3} borderRadius="12px" bg="#eff6ff" color="#2563eb">
              <CreditCard size={22} />
            </Box>
          </Flex>
        </Card.Root>

        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center">
            <Box>
              <Text fontSize="xs" fontWeight="semibold" color="#64748b">Loan Principal Repaid</Text>
              <Heading size="xl" color="#0f172a" mt={1}>
                {activeCompany.currency} {totalRepaidSum.toLocaleString()}
              </Heading>
              <Text fontSize="11px" color="#0f172a" mt={1}>Payroll Deductions</Text>
            </Box>
            <Box p={3} borderRadius="12px" bg="#f1f5f9" color="#0f172a">
              <CheckCircle2 size={22} />
            </Box>
          </Flex>
        </Card.Root>

        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center">
            <Box>
              <Text fontSize="xs" fontWeight="semibold" color="#64748b">Outstanding Loan Balance</Text>
              <Heading size="xl" color="#dc2626" mt={1}>
                {activeCompany.currency} {totalOutstanding.toLocaleString()}
              </Heading>
              <Text fontSize="11px" color="#dc2626" mt={1}>Receivable from Staff</Text>
            </Box>
            <Box p={3} borderRadius="12px" bg="#fef2f2" color="#dc2626">
              <Clock size={22} />
            </Box>
          </Flex>
        </Card.Root>
      </SimpleGrid>

      {/* Navigation Sub-Tabs */}
      <Flex borderBottom="2px solid #e2e8f0" gap={6} overflowX="auto">
        <Box
          as="button"
          pb={3}
          fontSize="sm"
          fontWeight="bold"
          whiteSpace="nowrap"
          color={activeSubTab === 'applications' ? '#2563eb' : '#64748b'}
          borderBottom={activeSubTab === 'applications' ? '2px solid #2563eb' : 'none'}
          mb="-2px"
          cursor="pointer"
          onClick={() => setActiveSubTab('applications')}
        >
          Loan Applications &amp; Approvals ({staffLoanApplications.length})
        </Box>
        <Box
          as="button"
          pb={3}
          fontSize="sm"
          fontWeight="bold"
          whiteSpace="nowrap"
          color={activeSubTab === 'loans' ? '#2563eb' : '#64748b'}
          borderBottom={activeSubTab === 'loans' ? '2px solid #2563eb' : 'none'}
          mb="-2px"
          cursor="pointer"
          onClick={() => setActiveSubTab('loans')}
        >
          Staff Loan Portfolios &amp; Repayments ({employeeLoans.length})
        </Box>
        <Box
          as="button"
          pb={3}
          fontSize="sm"
          fontWeight="bold"
          whiteSpace="nowrap"
          color={activeSubTab === 'advances' ? '#2563eb' : '#64748b'}
          borderBottom={activeSubTab === 'advances' ? '2px solid #2563eb' : 'none'}
          mb="-2px"
          cursor="pointer"
          onClick={() => setActiveSubTab('advances')}
        >
          Salary Advances Register ({salaryAdvances.length})
        </Box>
        <Box
          as="button"
          pb={3}
          fontSize="sm"
          fontWeight="bold"
          whiteSpace="nowrap"
          color={activeSubTab === 'history' ? '#2563eb' : '#64748b'}
          borderBottom={activeSubTab === 'history' ? '2px solid #2563eb' : 'none'}
          mb="-2px"
          cursor="pointer"
          onClick={() => setActiveSubTab('history')}
        >
          Payment &amp; Repayment History ({loanPayments.length})
        </Box>
      </Flex>

      {/* Sub-Tab 0: Staff Loan Applications & Multi-Stage Approval Queue */}
      {activeSubTab === 'applications' && <LoanApplicationsSubTab />}

      {/* Sub-Tab 1: Salary Advances (Requisition-Style Dedicated Loan Approval Workflow) */}
      {activeSubTab === 'advances' && (
        <Stack gap={4}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={2}>
            <Flex gap={1.5} wrap="wrap">
              {[
                { id: 'all', label: `All Advances (${salaryAdvances.length})` },
                { id: 'my_queue', label: `My Approval Queue (${myAdvanceQueueCount})` },
                { id: 'in_review', label: 'In Review / Pending' },
                { id: 'approved', label: 'Approved' },
                { id: 'rejected', label: 'Rejected' }
              ].map(tab => (
                <Button
                  key={tab.id}
                  size="xs"
                  variant={advanceFilter === tab.id ? 'solid' : 'outline'}
                  colorPalette={advanceFilter === tab.id ? 'blue' : 'gray'}
                  onClick={() => setAdvanceFilter(tab.id as any)}
                >
                  {tab.label}
                </Button>
              ))}
            </Flex>
            <Button
              size="sm"
              colorPalette="blue"
              onClick={() => setShowAdvanceModal(true)}
              fontWeight="bold"
            >
              <Plus size={14} /> Request Salary Advance
            </Button>
          </Flex>

          <Card.Root bg="white" borderRadius="14px" p={5} border="1px solid #e2e8f0" boxShadow="xs" overflow="hidden">
            <Box overflowX="auto" mx={{ base: -5, sm: 0 }} px={{ base: 5, sm: 0 }}>
              <Table.Root size="sm" variant="outline" minW="820px">
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    <Table.ColumnHeader>Ref # &amp; Date</Table.ColumnHeader>
                    <Table.ColumnHeader>Staff Member</Table.ColumnHeader>
                    <Table.ColumnHeader>Amount &amp; Recovery</Table.ColumnHeader>
                    <Table.ColumnHeader>Current Stage / Dedicated Role</Table.ColumnHeader>
                    <Table.ColumnHeader>Reason / Purpose</Table.ColumnHeader>
                    <Table.ColumnHeader>Status</Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="right">Actions</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {(() => {
                    const filteredAdvances = salaryAdvances.filter(adv => {
                      if (advanceFilter === 'my_queue') {
                        return loanWorkflowService.canUserActOnAdvance(adv, {
                          userId: currentUser?.id,
                          role: activeRole,
                          companyId: activeCompany.id
                        });
                      }
                      if (advanceFilter === 'in_review') return ['Pending', 'In Review', 'Info Requested'].includes(adv.status);
                      if (advanceFilter === 'approved') return adv.status === 'Approved';
                      if (advanceFilter === 'rejected') return adv.status === 'Rejected';
                      return true;
                    });
                    if (filteredAdvances.length === 0) {
                      return (
                        <Table.Row>
                          <Table.Cell colSpan={7} textAlign="center" py={8} color="#94a3b8">
                            No salary advance requests match this filter.
                          </Table.Cell>
                        </Table.Row>
                      );
                    }
                    return filteredAdvances.map(adv => {
                      const canAct = loanWorkflowService.canUserActOnAdvance(adv, {
                        userId: currentUser?.id,
                        actorName: currentUserName,
                        role: activeRole,
                        companyId: activeCompany.id
                      });
                      const canReapprove =
                        adv.status === 'Rejected' &&
                        loanWorkflowService.canUserApproveAdvance(adv, {
                          userId: currentUser?.id,
                          actorName: currentUserName,
                          role: activeRole,
                          companyId: activeCompany.id
                        });
                      const stages = loanWorkflowService.getApplicableStages(adv.amount, adv.companyId || activeCompany.id);
                      const fallbackStage = stages[0];
                      return (
                        <Table.Row key={adv.id} _hover={{ bg: '#f8fafc' }}>
                          <Table.Cell>
                            <Text fontFamily="mono" fontWeight="bold" fontSize="xs" color="#2563eb">
                              {adv.advanceNo || `ADV-${adv.id}`}
                            </Text>
                            <Text fontSize="10px" color="#64748b">{adv.requestDate}</Text>
                          </Table.Cell>
                          <Table.Cell fontWeight="bold" fontSize="xs">{adv.employeeName}</Table.Cell>
                          <Table.Cell>
                            <Text fontWeight="bold" fontSize="xs" color="#0f172a" fontFamily="mono">
                              {activeCompany.currency} {adv.amount.toLocaleString()}
                            </Text>
                            <Text fontSize="10px" color="#64748b">Deduct: {adv.deductionMonth}</Text>
                          </Table.Cell>
                          <Table.Cell>
                            {adv.status === 'Approved' ? (
                              <Text fontSize="xs" color="#15803d" fontWeight="semibold">Final Approved</Text>
                            ) : adv.status === 'Rejected' ? (
                              <Box>
                                <Text fontSize="xs" color="#dc2626" fontWeight="semibold">Rejected</Text>
                                {canReapprove && (
                                  <Text fontSize="10px" color="#2563eb">Can be re-approved by you</Text>
                                )}
                              </Box>
                            ) : (
                              <Box>
                                <Text fontSize="xs" fontWeight="semibold" color="#0f172a">
                                  Stage {adv.currentStageOrder || 1}/{adv.totalStages || stages.length}: {adv.currentStageName || fallbackStage?.stageName || 'Eligibility Verification'}
                                </Text>
                                <Text fontSize="10px" color="#2563eb">
                                  Pending: {adv.currentApproverRole || fallbackStage?.approverRole || 'Loan Eligibility Reviewer'}
                                </Text>
                              </Box>
                            )}
                          </Table.Cell>
                          <Table.Cell fontSize="xs" maxW="210px" truncate>{adv.reason}</Table.Cell>
                          <Table.Cell>
                            <Badge
                              size="xs"
                              variant="solid"
                              colorPalette={
                                adv.status === 'Approved'
                                  ? 'green'
                                  : adv.status === 'Rejected'
                                  ? 'red'
                                  : adv.status === 'Info Requested'
                                  ? 'purple'
                                  : 'blue'
                              }
                            >
                              {adv.status}
                            </Badge>
                          </Table.Cell>
                          <Table.Cell textAlign="right">
                            <Button
                              size="xs"
                              variant={canAct || canReapprove ? 'solid' : 'outline'}
                              colorPalette={canAct || canReapprove ? 'blue' : 'gray'}
                              onClick={() => {
                                setSelectedAdvanceId(adv.id);
                                setAdvanceReviewComment('');
                                setAdvanceInfoResponse('');
                                setAdvanceFeedback(null);
                              }}
                            >
                              <Eye size={13} /> {canAct ? 'Review & Decide' : canReapprove ? 'Re-Approve' : 'View Trail'}
                            </Button>
                          </Table.Cell>
                        </Table.Row>
                      );
                    });
                  })()}
                </Table.Body>
              </Table.Root>
            </Box>
          </Card.Root>
        </Stack>
      )}

      {/* Sub-Tab 2: Staff Loans */}
      {activeSubTab === 'loans' && (
        <Stack gap={4}>
          <Flex justify="flex-end">
            <Button
              size="sm"
              colorPalette="blue"
              onClick={() => setShowLoanModal(true)}
              fontWeight="bold"
            >
              <Plus size={14} /> Grant Employee Loan
            </Button>
          </Flex>

          <Card.Root bg="white" borderRadius="14px" p={5} border="1px solid #e2e8f0" boxShadow="xs" overflow="hidden">
            <Box overflowX="auto" mx={{ base: -5, sm: 0 }} px={{ base: 5, sm: 0 }}>
              <Table.Root size="sm" variant="outline" minW="850px">
              <Table.Header bg="#f8fafc">
                <Table.Row>
                  <Table.ColumnHeader>Staff Member</Table.ColumnHeader>
                  <Table.ColumnHeader>Start Date</Table.ColumnHeader>
                  <Table.ColumnHeader>Total Principal</Table.ColumnHeader>
                  <Table.ColumnHeader>Monthly Deduction</Table.ColumnHeader>
                  <Table.ColumnHeader>Repaid</Table.ColumnHeader>
                  <Table.ColumnHeader>Remaining Balance</Table.ColumnHeader>
                  <Table.ColumnHeader>Progress</Table.ColumnHeader>
                  <Table.ColumnHeader>Status</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right">Repayment Action</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {employeeLoans.length === 0 ? (
                  <Table.Row>
                    <Table.Cell colSpan={9} textAlign="center" py={8} color="#94a3b8">
                      No staff loans recorded.
                    </Table.Cell>
                  </Table.Row>
                ) : (
                  employeeLoans.map(loan => {
                    const remaining = Math.max(0, loan.totalAmount - loan.repaidAmount);
                    const pct = Math.min(100, Math.round((loan.repaidAmount / loan.totalAmount) * 100));

                    return (
                      <Table.Row key={loan.id}>
                        <Table.Cell fontWeight="bold">{loan.employeeName}</Table.Cell>
                        <Table.Cell fontSize="xs">{loan.startDate}</Table.Cell>
                        <Table.Cell fontWeight="bold">
                          {activeCompany.currency} {loan.totalAmount.toLocaleString()}
                        </Table.Cell>
                        <Table.Cell fontSize="xs">
                          {activeCompany.currency} {loan.monthlyDeduction.toLocaleString()}/mo
                        </Table.Cell>
                        <Table.Cell color="#0f172a" fontWeight="semibold">
                          {activeCompany.currency} {loan.repaidAmount.toLocaleString()}
                        </Table.Cell>
                        <Table.Cell color="#dc2626" fontWeight="bold">
                          {activeCompany.currency} {remaining.toLocaleString()}
                        </Table.Cell>
                        <Table.Cell minW="120px">
                          <Flex align="center" gap={2}>
                            <Progress.Root value={pct} size="xs" colorPalette={pct === 100 ? 'green' : 'blue'} flex="1">
                              <Progress.Track bg="#e2e8f0">
                                <Progress.Range />
                              </Progress.Track>
                            </Progress.Root>
                            <Text fontSize="10px" color="#64748b">{pct}%</Text>
                          </Flex>
                        </Table.Cell>
                        <Table.Cell>
                          <Badge size="sm" colorPalette={loan.status === 'Settled' ? 'green' : 'blue'}>
                            {loan.status}
                          </Badge>
                        </Table.Cell>
                        <Table.Cell textAlign="right">
                          <Flex justify="flex-end" gap={1.5}>
                            <Button
                              size="xs"
                              variant="ghost"
                              colorPalette="blue"
                              onClick={() => setSelectedLoanForHistory(loan)}
                              title="View Payment Ledger"
                            >
                              <History size={13} /> History
                            </Button>
                            {loan.status === 'Active' && (
                              <Button
                                size="xs"
                                colorPalette="blue"
                                variant="outline"
                                onClick={() => {
                                  setPayingLoan(loan);
                                  setInstallmentAmount(Math.min(loan.monthlyDeduction, loan.totalAmount - loan.repaidAmount));
                                  setPaymentReference(`REC-LN-${Math.floor(100000 + Math.random() * 900000)}`);
                                  setPaymentMethod('Direct Bank Transfer');
                                  setPaymentNotes('Direct loan repayment');
                                }}
                              >
                                Record Payment
                              </Button>
                            )}
                          </Flex>
                        </Table.Cell>
                      </Table.Row>
                    );
                  })
                )}
              </Table.Body>
            </Table.Root>
          </Box>
        </Card.Root>
        </Stack>
      )}

      {/* Sub-Tab 3: Payment & Repayment History */}
      {activeSubTab === 'history' && (
        <Stack gap={4}>
          {/* Quick Metrics */}
          <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={3}>
            <Card.Root bg="white" p={3.5} borderRadius="12px" border="1px solid #e2e8f0" boxShadow="xs">
              <Text fontSize="11px" fontWeight="bold" color="#64748b" textTransform="uppercase">Total Recovered To Date</Text>
              <Text fontSize="lg" fontWeight="black" color="#0f172a" mt={1}>
                {activeCompany.currency} {loanPayments.reduce((s, p) => s + p.amount, 0).toLocaleString()}
              </Text>
              <Text fontSize="10px" color="#64748b" mt={0.5}>{loanPayments.length} logged payment entries</Text>
            </Card.Root>

            <Card.Root bg="white" p={3.5} borderRadius="12px" border="1px solid #e2e8f0" boxShadow="xs">
              <Text fontSize="11px" fontWeight="bold" color="#64748b" textTransform="uppercase">Payroll Recoveries</Text>
              <Text fontSize="lg" fontWeight="black" color="#2563eb" mt={1}>
                {activeCompany.currency} {loanPayments.filter(p => p.paymentMethod === 'Payroll Deduction').reduce((s, p) => s + p.amount, 0).toLocaleString()}
              </Text>
              <Text fontSize="10px" color="#2563eb" mt={0.5}>Automated month-end runs</Text>
            </Card.Root>

            <Card.Root bg="white" p={3.5} borderRadius="12px" border="1px solid #e2e8f0" boxShadow="xs">
              <Text fontSize="11px" fontWeight="bold" color="#64748b" textTransform="uppercase">Direct / Cash Settlements</Text>
              <Text fontSize="lg" fontWeight="black" color="#2563eb" mt={1}>
                {activeCompany.currency} {loanPayments.filter(p => p.paymentMethod !== 'Payroll Deduction').reduce((s, p) => s + p.amount, 0).toLocaleString()}
              </Text>
              <Text fontSize="10px" color="#2563eb" mt={0.5}>Outside salary offsets</Text>
            </Card.Root>

            <Card.Root bg="white" p={3.5} borderRadius="12px" border="1px solid #e2e8f0" boxShadow="xs">
              <Text fontSize="11px" fontWeight="bold" color="#64748b" textTransform="uppercase">Current Open Loans</Text>
              <Text fontSize="lg" fontWeight="black" color="#0f172a" mt={1}>
                {employeeLoans.filter(l => l.status === 'Active').length} Active
              </Text>
              <Text fontSize="10px" color="#0f172a" mt={0.5}>{employeeLoans.filter(l => l.status === 'Settled').length} Fully Settled</Text>
            </Card.Root>
          </SimpleGrid>

          {/* Action & Filter Toolbar */}
          <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
            <Flex direction={{ base: 'column', md: 'row' }} justify="space-between" align={{ md: 'center' }} gap={3}>
              <Flex gap={2} flex="1" maxW={{ md: '480px' }}>
                <Box flex="1">
                  <Flex align="center" bg="#f8fafc" px={3} py={1.5} borderRadius="8px" border="1px solid #cbd5e1">
                    <Search size={15} color="#94a3b8" style={{ marginRight: '8px' }} />
                    <input
                      placeholder="Search employee, receipt #, or narration..."
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      style={{ width: '100%', fontSize: '12px', background: 'transparent', border: 'none', outline: 'none' }}
                    />
                  </Flex>
                </Box>
                <NativeSelect.Root size="sm" maxW="180px">
                  <NativeSelect.Field
                    value={historyMethodFilter}
                    onChange={(e) => setHistoryMethodFilter(e.target.value)}
                  >
                    <option value="All">All Methods</option>
                    <option value="Payroll Deduction">Payroll Deduction</option>
                    <option value="Direct Bank Transfer">Bank Transfer</option>
                    <option value="Cash Deposit">Cash Deposit</option>
                    <option value="Cheque">Cheque</option>
                  </NativeSelect.Field>
                </NativeSelect.Root>
              </Flex>

              <Button
                size="sm"
                colorPalette="blue"
                onClick={() => {
                  if (employeeLoans.length > 0) {
                    setDirectPayForm({
                      loanId: employeeLoans[0].id,
                      amount: employeeLoans[0].monthlyDeduction || 200,
                      paymentDate: new Date().toISOString().split('T')[0],
                      paymentMethod: 'Direct Bank Transfer',
                      referenceNumber: `REC-TXN-${Math.floor(100000 + Math.random() * 900000)}`,
                      notes: 'Direct staff loan repayment'
                    });
                    setShowDirectPaymentModal(true);
                  }
                }}
                disabled={employeeLoans.filter(l => l.status === 'Active').length === 0}
              >
                <Plus size={14} /> Record Direct Payment
              </Button>
            </Flex>
          </Card.Root>

          {/* Historical Repayments Table */}
          <Card.Root bg="white" borderRadius="14px" p={5} border="1px solid #e2e8f0" boxShadow="xs" overflow="hidden">
            <Box overflowX="auto" mx={{ base: -5, sm: 0 }} px={{ base: 5, sm: 0 }}>
              <Table.Root size="sm" variant="outline" minW="850px">
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    <Table.ColumnHeader>Date & Time</Table.ColumnHeader>
                    <Table.ColumnHeader>Receipt Ref #</Table.ColumnHeader>
                    <Table.ColumnHeader>Staff Member</Table.ColumnHeader>
                    <Table.ColumnHeader>Payment Method</Table.ColumnHeader>
                    <Table.ColumnHeader>Amount Credited</Table.ColumnHeader>
                    <Table.ColumnHeader>Balance After</Table.ColumnHeader>
                    <Table.ColumnHeader>Narration / Notes</Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="right">Voucher Slip</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {loanPayments
                    .filter(p => {
                      const matchesSearch =
                        p.employeeName.toLowerCase().includes(historySearch.toLowerCase()) ||
                        (p.referenceNumber && p.referenceNumber.toLowerCase().includes(historySearch.toLowerCase())) ||
                        (p.notes && p.notes.toLowerCase().includes(historySearch.toLowerCase())) ||
                        p.id.toLowerCase().includes(historySearch.toLowerCase());
                      const matchesMethod = historyMethodFilter === 'All' || p.paymentMethod === historyMethodFilter;
                      return matchesSearch && matchesMethod;
                    })
                    .length === 0 ? (
                    <Table.Row>
                      <Table.Cell colSpan={8} textAlign="center" py={8} color="#94a3b8">
                        No loan payment or repayment records match your filter.
                      </Table.Cell>
                    </Table.Row>
                  ) : (
                    loanPayments
                      .filter(p => {
                        const matchesSearch =
                          p.employeeName.toLowerCase().includes(historySearch.toLowerCase()) ||
                          (p.referenceNumber && p.referenceNumber.toLowerCase().includes(historySearch.toLowerCase())) ||
                          (p.notes && p.notes.toLowerCase().includes(historySearch.toLowerCase())) ||
                          p.id.toLowerCase().includes(historySearch.toLowerCase());
                        const matchesMethod = historyMethodFilter === 'All' || p.paymentMethod === historyMethodFilter;
                        return matchesSearch && matchesMethod;
                      })
                      .map(record => (
                        <Table.Row key={record.id} _hover={{ bg: '#f8fafc' }}>
                          <Table.Cell fontSize="xs" color="#64748b">
                            {record.paymentDate || record.createdAt?.slice(0, 10)}
                          </Table.Cell>
                          <Table.Cell fontSize="xs">
                            <Badge size="xs" colorPalette="blue" fontFamily="mono">
                              {record.referenceNumber || record.id}
                            </Badge>
                          </Table.Cell>
                          <Table.Cell fontWeight="bold" fontSize="xs">
                            {record.employeeName}
                          </Table.Cell>
                          <Table.Cell>
                            <Badge
                              size="xs"
                              colorPalette={
                                record.paymentMethod === 'Payroll Deduction'
                                  ? 'green'
                                  : record.paymentMethod === 'Direct Bank Transfer'
                                  ? 'blue'
                                  : record.paymentMethod === 'Cash Deposit'
                                  ? 'purple'
                                  : 'orange'
                              }
                            >
                              {record.paymentMethod}
                            </Badge>
                          </Table.Cell>
                          <Table.Cell fontWeight="bold" color="#0f172a" fontSize="xs">
                            {activeCompany.currency} {record.amount.toLocaleString()}
                          </Table.Cell>
                          <Table.Cell fontSize="xs" fontWeight="semibold" color="#475569">
                            {activeCompany.currency} {(record.remainingBalanceAfter ?? 0).toLocaleString()}
                          </Table.Cell>
                          <Table.Cell fontSize="xs" color="#64748b" maxW="220px" truncate>
                            {record.notes || 'Repayment logged'}
                          </Table.Cell>
                          <Table.Cell textAlign="right">
                            <Button
                              size="xs"
                              variant="outline"
                              colorPalette="blue"
                              onClick={() => setSelectedReceipt(record)}
                              title="Print Official Payment Receipt"
                            >
                              <Receipt size={13} /> View Receipt
                            </Button>
                          </Table.Cell>
                        </Table.Row>
                      ))
                  )}
                </Table.Body>
              </Table.Root>
            </Box>
          </Card.Root>
        </Stack>
      )}

      {/* Request Advance Modal */}
      {showAdvanceModal && (
        <Box
          position="fixed"
          top={0}
          left={0}
          right={0}
          bottom={0}
          bg="rgba(15, 23, 42, 0.65)"
          zIndex={1400}
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW="480px" w="100%" p={{ base: 4, sm: 6 }} border="1px solid #e2e8f0" boxShadow="2xl" maxH="90vh" overflowY="auto">
            <Heading size="md" color="#0f172a" mb={1}>
              Request Salary Advance
            </Heading>
            <Text fontSize="xs" color="#64748b" mb={4}>
              Emergency salary advance to be deducted in full from next payroll run.
            </Text>

            <form onSubmit={handleRequestAdvance}>
              <Stack gap={3}>
                <Box>
                  <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Beneficiary Staff Member *</Text>
                  <NativeSelect.Root size="sm">
                    <NativeSelect.Field
                      value={advanceForm.employeeId}
                      onChange={e => setAdvanceForm({ ...advanceForm, employeeId: Number(e.target.value) })}
                    >
                      {employees.map(e => (
                        <option key={e.id} value={e.id}>
                          {e.name} (Salary: {activeCompany.currency} {e.salary?.toLocaleString()})
                        </option>
                      ))}
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Box>

                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Advance Amount ({activeCompany.currency}) *</Text>
                    <Input
                      size="sm"
                      type="number"
                      value={advanceForm.amount}
                      onChange={e => setAdvanceForm({ ...advanceForm, amount: Number(e.target.value) })}
                      required
                    />
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Deduction Month *</Text>
                    <Input
                      size="sm"
                      value={advanceForm.deductionMonth}
                      onChange={e => setAdvanceForm({ ...advanceForm, deductionMonth: e.target.value })}
                      placeholder="e.g. November 2026"
                      required
                    />
                  </Box>
                </SimpleGrid>

                <Box>
                  <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Reason / Justification *</Text>
                  <Textarea
                    size="sm"
                    rows={3}
                    value={advanceForm.reason}
                    onChange={e => setAdvanceForm({ ...advanceForm, reason: e.target.value })}
                    placeholder="Provide details on advance reason..."
                    required
                  />
                </Box>

                <Flex justify="flex-end" gap={2} mt={3}>
                  <Button size="sm" variant="outline" onClick={() => setShowAdvanceModal(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" colorPalette="blue" type="submit" fontWeight="bold">
                    Submit Request
                  </Button>
                </Flex>
              </Stack>
            </form>
          </Box>
        </Box>
      )}

      {/* Grant Loan Modal */}
      {showLoanModal && (
        <Box
          position="fixed"
          top={0}
          left={0}
          right={0}
          bottom={0}
          bg="rgba(15, 23, 42, 0.65)"
          zIndex={1400}
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW="480px" w="100%" p={{ base: 4, sm: 6 }} border="1px solid #e2e8f0" boxShadow="2xl" maxH="90vh" overflowY="auto">
            <Heading size="md" color="#0f172a" mb={1}>
              Grant Employee Loan Facility
            </Heading>
            <Text fontSize="xs" color="#64748b" mb={4}>
              Long-term corporate loan with scheduled monthly payroll recovery installments.
            </Text>

            <form onSubmit={handleCreateLoan}>
              <Stack gap={3}>
                <Box>
                  <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Borrower Employee *</Text>
                  <NativeSelect.Root size="sm">
                    <NativeSelect.Field
                      value={loanForm.employeeId}
                      onChange={e => setLoanForm({ ...loanForm, employeeId: Number(e.target.value) })}
                    >
                      {employees.map(e => (
                        <option key={e.id} value={e.id}>
                          {e.name} (Salary: {activeCompany.currency} {e.salary?.toLocaleString()})
                        </option>
                      ))}
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Box>

                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Total Principal ({activeCompany.currency}) *</Text>
                    <Input
                      size="sm"
                      type="number"
                      value={loanForm.totalAmount}
                      onChange={e => setLoanForm({ ...loanForm, totalAmount: Number(e.target.value) })}
                      required
                    />
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Monthly Deduction ({activeCompany.currency}) *</Text>
                    <Input
                      size="sm"
                      type="number"
                      value={loanForm.monthlyDeduction}
                      onChange={e => setLoanForm({ ...loanForm, monthlyDeduction: Number(e.target.value) })}
                      required
                    />
                  </Box>
                </SimpleGrid>

                <Box>
                  <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Repayment Start Date *</Text>
                  <Input
                    size="sm"
                    type="date"
                    value={loanForm.startDate}
                    onChange={e => setLoanForm({ ...loanForm, startDate: e.target.value })}
                    required
                  />
                </Box>

                <Box p={2.5} bg="#eff6ff" borderRadius="8px" border="1px solid #bfdbfe" fontSize="xs" color="#1e40af">
                  Estimated Repayment Tenure: {Math.ceil(loanForm.totalAmount / (loanForm.monthlyDeduction || 1))} months
                </Box>

                <Flex justify="flex-end" gap={2} mt={3}>
                  <Button size="sm" variant="outline" onClick={() => setShowLoanModal(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" colorPalette="blue" type="submit" fontWeight="bold">
                    Approve & Grant Loan
                  </Button>
                </Flex>
              </Stack>
            </form>
          </Box>
        </Box>
      )}

      {/* Pay Installment Modal */}
      {payingLoan && (
        <Box
          position="fixed"
          top={0}
          left={0}
          right={0}
          bottom={0}
          bg="rgba(15, 23, 42, 0.65)"
          zIndex={1400}
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW="420px" w="100%" p={{ base: 4, sm: 6 }} border="1px solid #e2e8f0" boxShadow="2xl" maxH="90vh" overflowY="auto">
            <Heading size="md" color="#0f172a" mb={1}>
              Record Loan Repayment
            </Heading>
            <Text fontSize="xs" color="#64748b" mb={4}>
              Borrower: <strong>{payingLoan.employeeName}</strong> • Outstanding: {activeCompany.currency} {(payingLoan.totalAmount - payingLoan.repaidAmount).toLocaleString()}
            </Text>

            <form onSubmit={handlePayInstallment}>
              <Stack gap={3}>
                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Installment Amount ({activeCompany.currency}) *</Text>
                    <Input
                      size="sm"
                      type="number"
                      value={installmentAmount}
                      onChange={e => setInstallmentAmount(Number(e.target.value))}
                      max={payingLoan.totalAmount - payingLoan.repaidAmount}
                      min={1}
                      required
                    />
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Payment Date *</Text>
                    <Input
                      size="sm"
                      type="date"
                      value={paymentDate}
                      onChange={e => setPaymentDate(e.target.value)}
                      required
                    />
                  </Box>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Payment Method *</Text>
                    <NativeSelect.Root size="sm">
                      <NativeSelect.Field
                        value={paymentMethod}
                        onChange={e => setPaymentMethod(e.target.value as any)}
                      >
                        <option value="Direct Bank Transfer">Direct Bank Transfer</option>
                        <option value="Payroll Deduction">Payroll Deduction</option>
                        <option value="Cash Deposit">Cash Deposit (Cashier)</option>
                        <option value="Cheque">Cheque</option>
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Reference / Receipt #</Text>
                    <Input
                      size="sm"
                      value={paymentReference}
                      onChange={e => setPaymentReference(e.target.value)}
                      placeholder="e.g. REC-892110"
                    />
                  </Box>
                </SimpleGrid>

                <Box>
                  <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Narration / Notes</Text>
                  <Input
                    size="sm"
                    value={paymentNotes}
                    onChange={e => setPaymentNotes(e.target.value)}
                    placeholder="e.g. Direct bank deposit clearance"
                  />
                  <Text fontSize="10px" color="#64748b" mt={1}>
                    Outside Salary Payment: Payments recorded here immediately credit the balance and generate a verifiable payment ledger entry.
                  </Text>
                </Box>

                <Flex justify="flex-end" gap={2} mt={3}>
                  <Button size="sm" variant="outline" onClick={() => setPayingLoan(null)}>
                    Cancel
                  </Button>
                  <Button size="sm" colorPalette="blue" type="submit" fontWeight="bold">
                    Credit Repayment
                  </Button>
                </Flex>
              </Stack>
            </form>
          </Box>
        </Box>
      )}

      {/* Direct Payment Modal (From History Tab) */}
      {showDirectPaymentModal && (
        <Box
          position="fixed"
          top={0}
          left={0}
          right={0}
          bottom={0}
          bg="rgba(15, 23, 42, 0.65)"
          zIndex={1400}
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW="460px" w="100%" p={{ base: 4, sm: 6 }} border="1px solid #e2e8f0" boxShadow="2xl" maxH="90vh" overflowY="auto">
            <Heading size="md" color="#0f172a" mb={1}>
              Record Direct Outside Repayment
            </Heading>
            <Text fontSize="xs" color="#64748b" mb={4}>
              Direct bank transfer or cash deposit applied towards an active employee loan facility.
            </Text>

            <form onSubmit={handleDirectPaymentSubmit}>
              <Stack gap={3}>
                <Box>
                  <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Select Active Staff Loan *</Text>
                  <NativeSelect.Root size="sm">
                    <NativeSelect.Field
                      value={directPayForm.loanId}
                      onChange={e => {
                        const targetL = employeeLoans.find(l => l.id === Number(e.target.value));
                        setDirectPayForm({
                          ...directPayForm,
                          loanId: Number(e.target.value),
                          amount: targetL ? Math.min(targetL.monthlyDeduction, targetL.totalAmount - targetL.repaidAmount) : 200
                        });
                      }}
                    >
                      {employeeLoans
                        .filter(l => l.status === 'Active')
                        .map(loan => (
                          <option key={loan.id} value={loan.id}>
                            {loan.employeeName} (Bal: {activeCompany.currency} {(loan.totalAmount - loan.repaidAmount).toLocaleString()})
                          </option>
                        ))}
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Box>

                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Amount Credited ({activeCompany.currency}) *</Text>
                    <Input
                      size="sm"
                      type="number"
                      value={directPayForm.amount}
                      onChange={e => setDirectPayForm({ ...directPayForm, amount: Number(e.target.value) })}
                      min={1}
                      required
                    />
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Payment Date *</Text>
                    <Input
                      size="sm"
                      type="date"
                      value={directPayForm.paymentDate}
                      onChange={e => setDirectPayForm({ ...directPayForm, paymentDate: e.target.value })}
                      required
                    />
                  </Box>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Payment Method *</Text>
                    <NativeSelect.Root size="sm">
                      <NativeSelect.Field
                        value={directPayForm.paymentMethod}
                        onChange={e => setDirectPayForm({ ...directPayForm, paymentMethod: e.target.value as any })}
                      >
                        <option value="Direct Bank Transfer">Direct Bank Transfer</option>
                        <option value="Cash Deposit">Cash Deposit</option>
                        <option value="Payroll Deduction">Payroll Deduction</option>
                        <option value="Cheque">Cheque</option>
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Receipt / Ref #</Text>
                    <Input
                      size="sm"
                      value={directPayForm.referenceNumber}
                      onChange={e => setDirectPayForm({ ...directPayForm, referenceNumber: e.target.value })}
                      required
                    />
                  </Box>
                </SimpleGrid>

                <Box>
                  <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Notes / Purpose</Text>
                  <Input
                    size="sm"
                    value={directPayForm.notes}
                    onChange={e => setDirectPayForm({ ...directPayForm, notes: e.target.value })}
                    placeholder="e.g. Lump sum salary advance repayment"
                  />
                </Box>

                <Flex justify="flex-end" gap={2} mt={3}>
                  <Button size="sm" variant="outline" onClick={() => setShowDirectPaymentModal(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" colorPalette="blue" type="submit" fontWeight="bold">
                    Confirm & Record Payment
                  </Button>
                </Flex>
              </Stack>
            </form>
          </Box>
        </Box>
      )}

      {/* Loan History Ledger Modal */}
      {selectedLoanForHistory && (
        <Box
          position="fixed"
          top={0}
          left={0}
          right={0}
          bottom={0}
          bg="rgba(15, 23, 42, 0.65)"
          zIndex={1400}
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW="720px" w="100%" p={{ base: 4, sm: 6 }} border="1px solid #e2e8f0" boxShadow="2xl" maxH="90vh" overflowY="auto">
            <Flex justify="space-between" align="center" mb={3}>
              <Box>
                <Flex align="center" gap={2}>
                  <Box p={2} bg="#eff6ff" color="#2563eb" borderRadius="8px">
                    <History size={18} />
                  </Box>
                  <Heading size="md" color="#0f172a">
                    Repayment Ledger: {selectedLoanForHistory.employeeName}
                  </Heading>
                </Flex>
                <Text fontSize="xs" color="#64748b" mt={1}>
                  Total Loan: {activeCompany.currency} {selectedLoanForHistory.totalAmount.toLocaleString()} • Monthly Target: {activeCompany.currency} {selectedLoanForHistory.monthlyDeduction.toLocaleString()}
                </Text>
              </Box>
              <Badge size="sm" colorPalette={selectedLoanForHistory.status === 'Settled' ? 'green' : 'blue'}>
                {selectedLoanForHistory.status}
              </Badge>
            </Flex>

            {/* Progress Bar & Balances */}
            <Card.Root bg="#f8fafc" p={3.5} borderRadius="10px" border="1px solid #e2e8f0" mb={4}>
              <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3} mb={3}>
                <Box>
                  <Text fontSize="10px" color="#64748b" textTransform="uppercase" fontWeight="bold">Total Principal</Text>
                  <Text fontSize="sm" fontWeight="bold" color="#0f172a">
                    {activeCompany.currency} {selectedLoanForHistory.totalAmount.toLocaleString()}
                  </Text>
                </Box>
                <Box>
                  <Text fontSize="10px" color="#64748b" textTransform="uppercase" fontWeight="bold">Repaid To Date</Text>
                  <Text fontSize="sm" fontWeight="bold" color="#0f172a">
                    {activeCompany.currency} {selectedLoanForHistory.repaidAmount.toLocaleString()}
                  </Text>
                </Box>
                <Box>
                  <Text fontSize="10px" color="#64748b" textTransform="uppercase" fontWeight="bold">Outstanding Balance</Text>
                  <Text fontSize="sm" fontWeight="bold" color="#dc2626">
                    {activeCompany.currency} {Math.max(0, selectedLoanForHistory.totalAmount - selectedLoanForHistory.repaidAmount).toLocaleString()}
                  </Text>
                </Box>
              </SimpleGrid>
              <Progress.Root
                value={Math.min(100, Math.round((selectedLoanForHistory.repaidAmount / selectedLoanForHistory.totalAmount) * 100))}
                size="sm"
                colorPalette={selectedLoanForHistory.repaidAmount >= selectedLoanForHistory.totalAmount ? 'green' : 'blue'}
              >
                <Progress.Track bg="#e2e8f0">
                  <Progress.Range />
                </Progress.Track>
              </Progress.Root>
            </Card.Root>

            <Heading size="xs" color="#334155" mb={2}>
              Logged Repayment Transactions
            </Heading>

            <Box overflowX="auto" border="1px solid #e2e8f0" borderRadius="10px">
              <Table.Root size="sm" variant="outline">
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    <Table.ColumnHeader>Date</Table.ColumnHeader>
                    <Table.ColumnHeader>Ref #</Table.ColumnHeader>
                    <Table.ColumnHeader>Method</Table.ColumnHeader>
                    <Table.ColumnHeader>Amount</Table.ColumnHeader>
                    <Table.ColumnHeader>Balance After</Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="right">Receipt</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {loanPayments.filter(p => p.loanId === selectedLoanForHistory.id).length === 0 ? (
                    <Table.Row>
                      <Table.Cell colSpan={6} textAlign="center" py={6} color="#94a3b8">
                        No repayment transactions recorded for this loan facility yet.
                      </Table.Cell>
                    </Table.Row>
                  ) : (
                    loanPayments
                      .filter(p => p.loanId === selectedLoanForHistory.id)
                      .map(p => (
                        <Table.Row key={p.id}>
                          <Table.Cell fontSize="xs">{p.paymentDate || p.createdAt?.slice(0, 10)}</Table.Cell>
                          <Table.Cell fontSize="xs" fontFamily="mono">{p.referenceNumber || p.id}</Table.Cell>
                          <Table.Cell fontSize="xs">
                            <Badge size="xs" colorPalette="blue">{p.paymentMethod}</Badge>
                          </Table.Cell>
                          <Table.Cell fontSize="xs" fontWeight="bold" color="#0f172a">
                            {activeCompany.currency} {p.amount.toLocaleString()}
                          </Table.Cell>
                          <Table.Cell fontSize="xs" fontWeight="semibold">
                            {activeCompany.currency} {(p.remainingBalanceAfter ?? 0).toLocaleString()}
                          </Table.Cell>
                          <Table.Cell textAlign="right">
                            <Button
                              size="xs"
                              variant="ghost"
                              colorPalette="blue"
                              onClick={() => setSelectedReceipt(p)}
                            >
                              <Receipt size={12} /> View
                            </Button>
                          </Table.Cell>
                        </Table.Row>
                      ))
                  )}
                </Table.Body>
              </Table.Root>
            </Box>

            <Flex justify="flex-end" mt={4}>
              <Button size="sm" variant="outline" onClick={() => setSelectedLoanForHistory(null)}>
                Close Ledger
              </Button>
            </Flex>
          </Box>
        </Box>
      )}

      {/* Printable Payment Voucher & Receipt Slip Modal */}
      {selectedReceipt && (
        <Box
          position="fixed"
          top={0}
          left={0}
          right={0}
          bottom={0}
          bg="rgba(15, 23, 42, 0.7)"
          zIndex={1500}
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW="580px" w="100%" p={{ base: 4, sm: 6 }} border="1px solid #cbd5e1" boxShadow="2xl" maxH="95vh" overflowY="auto">
            {/* Printable Receipt Body */}
            <Box id="loan-receipt-printable" p={4} border="1px dashed #cbd5e1" borderRadius="12px" bg="#fafafa">
              {/* Receipt Header */}
              <Flex justify="space-between" align="flex-start" borderBottom="2px solid #0f172a" pb={3} mb={3}>
                <Box>
                  <Text fontSize="sm" fontWeight="black" color="#0f172a" textTransform="uppercase" letterSpacing="wider">
                    {activeCompany.name}
                  </Text>
                  <Text fontSize="10px" color="#64748b">Human Resources & Corporate Treasury Department</Text>
                  <Text fontSize="10px" color="#64748b">{activeCompany.address || 'Corporate Headquarters'}</Text>
                </Box>
                <Box textAlign="right">
                  <Badge size="sm" colorPalette="green" fontWeight="bold">OFFICIAL RECEIPT</Badge>
                  <Text fontSize="11px" fontWeight="bold" fontFamily="mono" color="#0f172a" mt={1}>
                    {selectedReceipt.referenceNumber || selectedReceipt.id}
                  </Text>
                  <Text fontSize="10px" color="#64748b">{selectedReceipt.paymentDate || selectedReceipt.createdAt?.slice(0, 10)}</Text>
                </Box>
              </Flex>

              <Text fontSize="xs" fontWeight="bold" color="#1e293b" mb={3} textAlign="center" textTransform="uppercase">
                Staff Loan Repayment & Clearance Voucher
              </Text>

              {/* Staff Details */}
              <SimpleGrid columns={2} gap={2} fontSize="xs" bg="white" p={3} borderRadius="8px" border="1px solid #e2e8f0" mb={3}>
                <Box>
                  <Text color="#64748b" fontSize="10px">Staff Member Name:</Text>
                  <Text fontWeight="bold" color="#0f172a">{selectedReceipt.employeeName}</Text>
                </Box>
                <Box>
                  <Text color="#64748b" fontSize="10px">Staff Identifier:</Text>
                  <Text fontWeight="semibold" color="#0f172a">EMP-0{selectedReceipt.employeeId}</Text>
                </Box>
                <Box>
                  <Text color="#64748b" fontSize="10px">Payment Mechanism:</Text>
                  <Text fontWeight="bold" color="#2563eb">{selectedReceipt.paymentMethod}</Text>
                </Box>
                <Box>
                  <Text color="#64748b" fontSize="10px">Verification Reference:</Text>
                  <Text fontWeight="mono" color="#0f172a">{selectedReceipt.referenceNumber || 'N/A'}</Text>
                </Box>
              </SimpleGrid>

              {/* Amount Breakdown */}
              <Box bg="white" p={3} borderRadius="8px" border="1px solid #e2e8f0" mb={3}>
                <Flex justify="space-between" align="center" py={1.5} borderBottom="1px solid #f1f5f9">
                  <Text fontSize="xs" color="#64748b">Amount Repaid Today:</Text>
                  <Text fontSize="md" fontWeight="black" color="#0f172a">
                    {activeCompany.currency} {selectedReceipt.amount.toLocaleString()}
                  </Text>
                </Flex>
                <Flex justify="space-between" align="center" py={1.5} borderBottom="1px solid #f1f5f9">
                  <Text fontSize="xs" color="#64748b">Remaining Outstanding Balance:</Text>
                  <Text fontSize="sm" fontWeight="bold" color="#dc2626">
                    {activeCompany.currency} {(selectedReceipt.remainingBalanceAfter ?? 0).toLocaleString()}
                  </Text>
                </Flex>
                {selectedReceipt.notes && (
                  <Flex justify="space-between" align="center" pt={1.5}>
                    <Text fontSize="xs" color="#64748b">Narration / Note:</Text>
                    <Text fontSize="xs" fontWeight="medium" color="#334155">{selectedReceipt.notes}</Text>
                  </Flex>
                )}
              </Box>

              {/* Signatures */}
              <SimpleGrid columns={2} gap={4} pt={4} mt={3} borderTop="1px solid #e2e8f0" fontSize="10px">
                <Box textAlign="center">
                  <Box h="28px" borderBottom="1px dashed #94a3b8" mb={1} />
                  <Text fontWeight="semibold" color="#334155">Authorized Finance / HR Signatory</Text>
                  <Text color="#94a3b8">Processed by {selectedReceipt.recordedBy || currentUserName}</Text>
                </Box>
                <Box textAlign="center">
                  <Box h="28px" borderBottom="1px dashed #94a3b8" mb={1} />
                  <Text fontWeight="semibold" color="#334155">Employee Acknowledgement</Text>
                  <Text color="#94a3b8">Beneficiary Signature</Text>
                </Box>
              </SimpleGrid>
            </Box>

            {/* Modal Controls */}
            <Flex justify="space-between" align="center" mt={4}>
              <Button size="sm" variant="outline" onClick={() => setSelectedReceipt(null)}>
                Close
              </Button>
              <Button
                size="sm"
                colorPalette="blue"
                fontWeight="bold"
                onClick={() => {
                  window.print();
                }}
              >
                <Printer size={14} /> Print Receipt Voucher
              </Button>
            </Flex>
          </Box>
        </Box>
      )}

      {/* Requisition-Style Salary Advance Review & Audit Trail Modal */}
      {selectedAdvance && (() => {
        const applicableStages = loanWorkflowService.getApplicableStages(
          selectedAdvance.amount,
          selectedAdvance.companyId || activeCompany.id
        );
        const currentStageOrder = selectedAdvance.currentStageOrder || applicableStages[0]?.stageOrder || 1;
        const canAct = loanWorkflowService.canUserActOnAdvance(selectedAdvance, {
          userId: currentUser?.id,
          actorName: currentUserName,
          role: activeRole,
          companyId: activeCompany.id
        });
        const canReapproveAdvance =
          selectedAdvance.status === 'Rejected' &&
          loanWorkflowService.canUserApproveAdvance(selectedAdvance, {
            userId: currentUser?.id,
            actorName: currentUserName,
            role: activeRole,
            companyId: activeCompany.id
          });
        const isApplicant =
          (currentUser?.employeeId && Number(selectedAdvance.employeeId) === Number(currentUser.employeeId)) ||
          (currentUser?.id && selectedAdvance.applicantUserId && Number(selectedAdvance.applicantUserId) === Number(currentUser.id));
        const canRespond =
          selectedAdvance.status === 'Info Requested' &&
          (isApplicant || loanWorkflowService.canManageLoanRoles({ userId: currentUser?.id, role: activeRole, companyId: activeCompany.id }));

        const handleAdvanceDecision = (kind: 'approve' | 'info' | 'reject') => {
          setAdvanceFeedback(null);
          if (kind === 'approve') {
            const res = approveSalaryAdvanceStage(selectedAdvance.id, advanceReviewComment);
            if (!res.success) {
              setAdvanceFeedback({ type: 'error', text: res.error || 'Approval failed.' });
              return;
            }
            setAdvanceReviewComment('');
            setAdvanceFeedback({
              type: 'success',
              text: res.isFinalApproval
                ? 'Final approval granted. Advance is ready for payroll recovery.'
                : `Stage approved and forwarded to ${res.advance?.currentStageName} (${res.advance?.currentApproverRole}).`
            });
          } else if (kind === 'info') {
            const res = requestSalaryAdvanceInfo(selectedAdvance.id, advanceReviewComment);
            if (!res.success) {
              setAdvanceFeedback({ type: 'error', text: res.error || 'Could not request info.' });
              return;
            }
            setAdvanceReviewComment('');
            setAdvanceFeedback({ type: 'success', text: 'Additional information requested from applicant.' });
          } else {
            const res = rejectSalaryAdvance(selectedAdvance.id, advanceReviewComment);
            if (!res.success) {
              setAdvanceFeedback({ type: 'error', text: res.error || 'Rejection failed.' });
              return;
            }
            setAdvanceReviewComment('');
            setAdvanceFeedback({ type: 'success', text: 'Salary advance request rejected.' });
          }
        };

        const handleAdvanceClarification = () => {
          setAdvanceFeedback(null);
          const res = submitSalaryAdvanceInfoResponse(selectedAdvance.id, advanceInfoResponse);
          if (!res.success) {
            setAdvanceFeedback({ type: 'error', text: res.error || 'Failed to submit clarification.' });
            return;
          }
          setAdvanceInfoResponse('');
          setAdvanceFeedback({ type: 'success', text: 'Clarification submitted and routed back to the active stage approver.' });
        };

        return (
          <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.65)" zIndex={1450} align="center" justify="center" p={4}>
            <Box bg="white" borderRadius="16px" maxW="720px" w="full" maxH="92vh" overflowY="auto" boxShadow="2xl" border="1px solid #e2e8f0">
              <Flex justify="space-between" align="center" p={5} borderBottom="1px solid #e2e8f0" bg="#f8fafc" borderTopRadius="16px">
                <Box>
                  <Flex align="center" gap={2} mb={1}>
                    <Text fontFamily="mono" fontWeight="bold" fontSize="sm" color="#2563eb">
                      {selectedAdvance.advanceNo || `ADV-${selectedAdvance.id}`}
                    </Text>
                    <Badge
                      size="sm"
                      variant="solid"
                      colorPalette={
                        selectedAdvance.status === 'Approved'
                          ? 'green'
                          : selectedAdvance.status === 'Rejected'
                          ? 'red'
                          : selectedAdvance.status === 'Info Requested'
                          ? 'purple'
                          : 'blue'
                      }
                    >
                      {selectedAdvance.status}
                    </Badge>
                  </Flex>
                  <Heading size="md" color="#0f172a">{selectedAdvance.employeeName}</Heading>
                  <Text fontSize="xs" color="#64748b">
                    Requested on {selectedAdvance.requestDate} · Recovery Month: {selectedAdvance.deductionMonth}
                  </Text>
                </Box>
                <Button size="xs" variant="ghost" onClick={() => setSelectedAdvanceId(null)}>
                  <X size={18} />
                </Button>
              </Flex>

              <Stack gap={4} p={5}>
                {advanceFeedback && (
                  <Flex
                    gap={2}
                    align="center"
                    p={3}
                    bg={advanceFeedback.type === 'error' ? '#fef2f2' : '#eff6ff'}
                    border={`1px solid ${advanceFeedback.type === 'error' ? '#fecaca' : '#bfdbfe'}`}
                    borderRadius="10px"
                    color={advanceFeedback.type === 'error' ? '#b91c1c' : '#1d4ed8'}
                    fontSize="xs"
                  >
                    {advanceFeedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
                    <Text fontWeight="semibold">{advanceFeedback.text}</Text>
                  </Flex>
                )}

                <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3}>
                  <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                    <Text fontSize="10px" color="#64748b" fontWeight="bold">ADVANCE AMOUNT</Text>
                    <Text fontSize="md" fontWeight="black" color="#0f172a" fontFamily="mono">
                      {activeCompany.currency}{selectedAdvance.amount.toLocaleString()}
                    </Text>
                  </Box>
                  <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                    <Text fontSize="10px" color="#64748b" fontWeight="bold">DEDUCTION MONTH</Text>
                    <Text fontSize="sm" fontWeight="bold" color="#0f172a">{selectedAdvance.deductionMonth}</Text>
                  </Box>
                  <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                    <Text fontSize="10px" color="#64748b" fontWeight="bold">CURRENT ROLE GATE</Text>
                    <Text fontSize="xs" fontWeight="bold" color="#2563eb">
                      {selectedAdvance.status === 'Approved'
                        ? 'Completed'
                        : selectedAdvance.status === 'Rejected'
                        ? 'Closed'
                        : selectedAdvance.currentApproverRole || applicableStages[0]?.approverRole}
                    </Text>
                  </Box>
                </SimpleGrid>

                <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                  <Text fontSize="10px" fontWeight="bold" color="#475569" mb={1}>REASON / JUSTIFICATION</Text>
                  <Text fontSize="sm" color="#1e293b">{selectedAdvance.reason}</Text>
                </Box>

                {/* Stage Stepper */}
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={2}>APPROVAL CHAIN PROGRESS</Text>
                  <SimpleGrid columns={{ base: 1, md: Math.min(3, Math.max(1, applicableStages.length)) }} gap={2.5}>
                    {applicableStages.map(stage => {
                      const isDone =
                        selectedAdvance.status === 'Approved' ||
                        (currentStageOrder > stage.stageOrder && selectedAdvance.status !== 'Pending');
                      const isCurrent =
                        ['Pending', 'In Review', 'Info Requested'].includes(selectedAdvance.status) &&
                        currentStageOrder === stage.stageOrder;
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
                            <Badge size="xs" colorPalette={isDone ? 'green' : isCurrent ? 'blue' : 'gray'}>
                              {isDone ? 'Approved' : isCurrent ? selectedAdvance.status : 'Queued'}
                            </Badge>
                          </Flex>
                          <Text fontSize="xs" fontWeight="bold" color="#0f172a">{stage.stageName}</Text>
                          <Text fontSize="11px" color="#475569" mt={0.5}>{stage.approverName || stage.approverRole}</Text>
                        </Box>
                      );
                    })}
                  </SimpleGrid>
                </Box>

                {canRespond && (
                  <Box p={4} bg="#f8fafc" border="1px solid #bfdbfe" borderRadius="12px">
                    <Flex align="center" gap={2} mb={2} color="#1d4ed8">
                      <HelpCircle size={15} />
                      <Text fontSize="xs" fontWeight="bold">CLARIFICATION REQUESTED</Text>
                    </Flex>
                    <Text fontSize="xs" color="#1e3a8a" bg="white" p={2.5} borderRadius="8px" border="1px solid #e2e8f0" mb={2.5}>
                      "{selectedAdvance.infoRequestNote}"
                    </Text>
                    <Textarea
                      size="sm"
                      bg="white"
                      rows={2}
                      placeholder="Enter your clarification response..."
                      value={advanceInfoResponse}
                      onChange={e => setAdvanceInfoResponse(e.target.value)}
                      mb={2.5}
                    />
                    <Flex justify="flex-end">
                      <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={handleAdvanceClarification}>
                        <Send size={14} /> Submit Clarification
                      </Button>
                    </Flex>
                  </Box>
                )}

                {(canAct || canReapproveAdvance) && (
                  <Box p={4} bg="#eff6ff" border="1px solid #93c5fd" borderRadius="12px">
                    <Flex align="center" gap={2} mb={2} color="#1e40af" justify="space-between" wrap="wrap">
                      <Flex align="center" gap={2}>
                        <ShieldCheck size={16} />
                        <Text fontSize="xs" fontWeight="bold">
                          {canReapproveAdvance
                            ? `RECONSIDER REJECTED ADVANCE — ${selectedAdvance.currentStageName || applicableStages[0]?.stageName} (${selectedAdvance.currentApproverRole || activeRole})`
                            : `DEDICATED ROLE DECISION — ${selectedAdvance.currentStageName || applicableStages[0]?.stageName} (${selectedAdvance.currentApproverRole || applicableStages[0]?.approverRole})`}
                        </Text>
                      </Flex>
                      {canReapproveAdvance && (
                        <Badge size="xs" colorPalette="blue" variant="subtle">
                          Re-Approval Enabled
                        </Badge>
                      )}
                    </Flex>
                    {canReapproveAdvance && selectedAdvance.rejectionReason && (
                      <Text fontSize="11px" color="#475569" mb={2.5} bg="white" p={2} borderRadius="6px" border="1px solid #e2e8f0">
                        <strong>Previous Rejection Note{selectedAdvance.rejectedByName ? ` (${selectedAdvance.rejectedByName})` : ''}:</strong> {selectedAdvance.rejectionReason}
                      </Text>
                    )}
                    <Textarea
                      size="sm"
                      bg="white"
                      rows={2}
                      placeholder={
                        canReapproveAdvance
                          ? 'Enter reconsideration or re-approval remarks...'
                          : 'Enter approval remarks, requested clarification, or rejection reason...'
                      }
                      value={advanceReviewComment}
                      onChange={e => setAdvanceReviewComment(e.target.value)}
                      mb={3}
                    />
                    <Flex gap={2} wrap="wrap">
                      <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={() => handleAdvanceDecision('approve')}>
                        <CheckCircle2 size={14} />
                        {currentStageOrder === applicableStages[applicableStages.length - 1]?.stageOrder
                          ? canReapproveAdvance
                            ? 'Re-Approve Advance'
                            : 'Final Approve Advance'
                          : canReapproveAdvance
                          ? 'Re-Approve & Forward Stage'
                          : 'Approve & Forward Stage'}
                      </Button>
                      {!canReapproveAdvance && (
                        <>
                          <Button size="sm" variant="outline" colorPalette="blue" bg="white" onClick={() => handleAdvanceDecision('info')}>
                            <HelpCircle size={14} /> Request Additional Info
                          </Button>
                          <Button size="sm" variant="outline" borderColor="#ef4444" color="#dc2626" bg="white" _hover={{ bg: '#fef2f2' }} onClick={() => handleAdvanceDecision('reject')}>
                            <XCircle size={14} /> Reject Advance
                          </Button>
                        </>
                      )}
                    </Flex>
                  </Box>
                )}

                {(selectedAdvance.approvalHistory || []).length > 0 && (
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#334155" mb={2}>APPROVAL AUDIT TRAIL</Text>
                    <Stack gap={2}>
                      {(selectedAdvance.approvalHistory || []).map(entry => (
                        <Box key={entry.id} p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                          <Flex justify="space-between" align="center" wrap="wrap" gap={1}>
                            <Flex align="center" gap={2}>
                              <Badge
                                size="xs"
                                colorPalette={
                                  entry.action.includes('Approved')
                                    ? 'green'
                                    : entry.action === 'Rejected'
                                    ? 'red'
                                    : entry.action === 'Info Requested'
                                    ? 'purple'
                                    : 'blue'
                                }
                              >
                                {entry.action}
                              </Badge>
                              <Text fontSize="xs" fontWeight="bold" color="#0f172a">{entry.stageName}</Text>
                            </Flex>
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
                )}

                <Flex justify="flex-end" pt={2} borderTop="1px solid #e2e8f0">
                  <Button size="sm" variant="outline" onClick={() => setSelectedAdvanceId(null)}>Close</Button>
                </Flex>
              </Stack>
            </Box>
          </Flex>
        );
      })()}
    </Stack>
  );
};
