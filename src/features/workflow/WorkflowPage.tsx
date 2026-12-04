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
  Stack
} from '@chakra-ui/react';
import { useERP } from '../../context/ERPContext';
import { loanWorkflowService } from '../../services/loanWorkflowService';
import { paymentVoucherService } from '../../services/paymentVoucherService';
import { LoanApplicationDetailModal } from '../hr/components/LoanApplicationsSubTab';
import { PaymentVoucherDetailModal } from '../accounting/components/PaymentVouchersTab';
import { PaymentVoucherPrintModal } from '../accounting/components/PaymentVoucherPrintModal';
import type { PaymentVoucher } from '../../types';
import {
  Workflow,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  ClipboardList,
  ShoppingCart,
  DollarSign,
  Receipt,
  Landmark,
  Eye
} from 'lucide-react';
import { HelpTip } from '../../components/common/InfoTooltip';

export const WorkflowPage: React.FC = () => {
  const {
    requisitions,
    updateRequisitionStatus,
    purchaseOrders,
    updatePOStatus,
    salaryAdvances,
    decideSalaryAdvance,
    staffLoanApplications,
    loanApprovalStages,
    paymentVouchers,
    activeRole,
    currentUser,
    effectivePermissions,
    activeCompany
  } = useERP();

  const [activeTab, setActiveTab] = useState<'pending' | 'matrix'>('pending');
  const [selectedLoanAppId, setSelectedLoanAppId] = useState<number | null>(null);
  const [selectedVoucherId, setSelectedVoucherId] = useState<number | null>(null);
  const [printingVoucher, setPrintingVoucher] = useState<PaymentVoucher | null>(null);

  const pendingReqs = requisitions.filter(r => r.status === 'Pending Review');
  const pendingPOs = purchaseOrders.filter(p => p.status === 'pending_approval');
  const pendingAdvances = salaryAdvances.filter(a => a.status === 'Pending');
  const pendingLoanApps = staffLoanApplications.filter(
    app => app.status === 'Submitted' || app.status === 'In Review' || app.status === 'Info Requested'
  );
  const pendingVouchers = paymentVouchers.filter(v =>
    ['Prepared', 'Under Review', 'Approved'].includes(v.status)
  );

  const actionableLoanCount = pendingLoanApps.filter(app =>
    loanWorkflowService.canUserActOnApplication(app, {
      userId: currentUser?.id,
      role: activeRole,
      effectivePermissions
    })
  ).length;

  const canReviewVoucher = paymentVoucherService.canReviewVoucher(activeRole, effectivePermissions);
  const canApproveVoucher = paymentVoucherService.canApproveVoucher(activeRole, effectivePermissions);
  const canPayVoucher = paymentVoucherService.canRecordPayment(activeRole, effectivePermissions);

  const totalPendingActions =
    pendingReqs.length +
    pendingPOs.length +
    pendingAdvances.length +
    pendingLoanApps.length +
    pendingVouchers.length;

  const selectedLoanApp = staffLoanApplications.find(a => a.id === selectedLoanAppId) || null;
  const selectedVoucher = paymentVouchers.find(v => v.id === selectedVoucherId) || null;
  const activeStages = loanApprovalStages
    .filter(s => s.isActive)
    .sort((a, b) => a.stageOrder - b.stageOrder);

  return (
    <Box>
      {/* Header Banner */}
      <Flex
        direction={{ base: 'column', md: 'row' }}
        justify="space-between"
        align={{ base: 'flex-start', md: 'center' }}
        gap={4}
        mb={6}
      >
        <Box>
          <Flex align="center" gap={3}>
            <Box p={2.5} bg="#2563eb" color="white" borderRadius="12px">
              <Workflow size={24} />
            </Box>
            <Box>
              <Heading size="lg" color="#0f172a" display="flex" alignItems="center" gap={1.5}>
                <span>Enterprise Approval Workflows</span>
                <HelpTip
                  title="Central Sign-Off Hub"
                  text="Approve or review pending site requisitions, purchase orders, staff loan applications, payment vouchers, and salary advances from one unified queue."
                />
              </Heading>
              <Text fontSize="xs" color="#64748b" mt={0.5}>
                Multi-tier sign-off queues for requisitions, purchase orders, staff loans, payment vouchers, and salary advances.
              </Text>
            </Box>
          </Flex>
        </Box>

        <Flex align="center" gap={2} bg="#eff6ff" px={3.5} py={2} borderRadius="12px" border="1px solid #bfdbfe">
          <Clock size={16} color="#2563eb" />
          <Text fontSize="xs" fontWeight="bold" color="#1e40af">
            {totalPendingActions} Actions Requiring Review
          </Text>
          <HelpTip text="Total count of requisitions, purchase orders, staff loan applications, payment vouchers, and salary advances awaiting review." size={12} />
        </Flex>
      </Flex>

      {/* Tabs */}
      <Box overflowX="auto" borderBottom="1px solid #e2e8f0" mb={6}>
        <Flex gap={4} minW="max-content">
          <Button
            variant="plain"
            pb={3}
            pt={1}
            px={2}
            borderBottom="2px solid"
            borderColor={activeTab === 'pending' ? '#2563eb' : 'transparent'}
            color={activeTab === 'pending' ? '#2563eb' : '#64748b'}
            fontWeight={activeTab === 'pending' ? 'bold' : 'medium'}
            fontSize="sm"
            onClick={() => setActiveTab('pending')}
          >
            Pending My Approval ({totalPendingActions})
            <HelpTip text="Live queue of requests requiring sign-off before funds or materials are released." size={12} />
          </Button>
          <Button
            variant="plain"
            pb={3}
            pt={1}
            px={2}
            borderBottom="2px solid"
            borderColor={activeTab === 'matrix' ? '#2563eb' : 'transparent'}
            color={activeTab === 'matrix' ? '#2563eb' : '#64748b'}
            fontWeight={activeTab === 'matrix' ? 'bold' : 'medium'}
            fontSize="sm"
            onClick={() => setActiveTab('matrix')}
          >
            Authorization Matrices
            <HelpTip text="View company spending thresholds, loan approval stages, and which roles authorize each transaction tier." size={12} />
          </Button>
        </Flex>
      </Box>

      {/* Pending Items Tab */}
      {activeTab === 'pending' && (
        <Stack gap={6}>
          {/* Staff Loan Applications Pending */}
          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
            <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={2}>
              <Flex align="center" gap={2}>
                <Landmark size={20} color="#2563eb" />
                <Heading size="sm" color="#0f172a">
                  Staff Loan Applications ({pendingLoanApps.length})
                </Heading>
                {actionableLoanCount > 0 && (
                  <Badge size="xs" colorPalette="green">{actionableLoanCount} awaiting your stage</Badge>
                )}
              </Flex>
              <Badge colorPalette="blue" variant="subtle">Configurable Multi-Stage Chain</Badge>
            </Flex>

            {pendingLoanApps.length === 0 ? (
              <Box py={6} textAlign="center" color="#94a3b8" fontSize="xs">
                No staff loan applications currently awaiting review.
              </Box>
            ) : (
              <Box overflowX="auto">
                <Table.Root size="sm" striped minW="760px">
                  <Table.Header bg="#f8fafc">
                    <Table.Row>
                      <Table.ColumnHeader color="#475569">Application #</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Employee</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Current Stage</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Status</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569" textAlign="right">Amount</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569" textAlign="right">Action</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {pendingLoanApps.map(app => {
                      const canAct = loanWorkflowService.canUserActOnApplication(app, {
                        userId: currentUser?.id,
                        role: activeRole,
                        effectivePermissions
                      });
                      return (
                        <Table.Row key={app.id}>
                          <Table.Cell fontSize="xs" fontWeight="bold" fontFamily="mono" color="#2563eb">
                            {app.applicationNo}
                          </Table.Cell>
                          <Table.Cell fontSize="xs">
                            <Text fontWeight="bold" color="#0f172a">{app.employeeName}</Text>
                            <Text fontSize="11px" color="#64748b">{app.department} • {app.repaymentMonths} mos</Text>
                          </Table.Cell>
                          <Table.Cell fontSize="xs" color="#334155">
                            Stage {app.currentStageOrder}: {app.currentStageName || 'Approval Stage'}
                          </Table.Cell>
                          <Table.Cell>
                            <Badge size="xs" colorPalette={app.status === 'Info Requested' ? 'orange' : 'blue'}>
                              {app.status}
                            </Badge>
                          </Table.Cell>
                          <Table.Cell fontSize="xs" textAlign="right" fontWeight="bold" fontFamily="mono" color="#0f172a">
                            {activeCompany.currency} {app.requestedAmount.toLocaleString()}
                          </Table.Cell>
                          <Table.Cell textAlign="right">
                            <Button
                              size="xs"
                              colorPalette={canAct ? 'green' : 'blue'}
                              variant={canAct ? 'solid' : 'outline'}
                              onClick={() => setSelectedLoanAppId(app.id)}
                            >
                              <Eye size={13} /> {canAct ? 'Review & Decide' : 'Inspect'}
                            </Button>
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Root>
              </Box>
            )}
          </Card.Root>

          {/* Payment Vouchers Pending Review / Approval / Disbursement */}
          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
            <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={2}>
              <Flex align="center" gap={2}>
                <Receipt size={20} color="#0f766e" />
                <Heading size="sm" color="#0f172a">
                  Payment Vouchers ({pendingVouchers.length})
                </Heading>
              </Flex>
              <Badge colorPalette="teal" variant="subtle">Accounts Review → Approval → Payment</Badge>
            </Flex>

            {pendingVouchers.length === 0 ? (
              <Box py={6} textAlign="center" color="#94a3b8" fontSize="xs">
                No payment vouchers awaiting review, approval, or disbursement.
              </Box>
            ) : (
              <Box overflowX="auto">
                <Table.Root size="sm" striped minW="760px">
                  <Table.Header bg="#f8fafc">
                    <Table.Row>
                      <Table.ColumnHeader color="#475569">Voucher #</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Vendor &amp; Purpose</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Source</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Stage</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569" textAlign="right">Amount</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569" textAlign="right">Action</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {pendingVouchers.map(v => {
                      const canAct =
                        (v.status === 'Prepared' && canReviewVoucher) ||
                        (v.status === 'Under Review' && canApproveVoucher) ||
                        (v.status === 'Approved' && canPayVoucher);
                      return (
                        <Table.Row key={v.id}>
                          <Table.Cell fontSize="xs" fontWeight="bold" fontFamily="mono" color="#0f766e">
                            {v.voucherNumber}
                          </Table.Cell>
                          <Table.Cell fontSize="xs">
                            <Text fontWeight="bold" color="#0f172a">{v.vendorName}</Text>
                            <Text fontSize="11px" color="#64748b" lineClamp={1}>{v.paymentPurpose}</Text>
                          </Table.Cell>
                          <Table.Cell fontSize="xs">
                            <Badge size="xs" colorPalette={v.voucherType === 'vendor_service' ? 'purple' : 'blue'} variant="subtle">
                              {v.voucherType === 'vendor_service' ? 'Vendor Service' : 'Procurement'}
                            </Badge>
                            {v.poNumber && (
                              <Text fontSize="10px" fontFamily="mono" color="#475569" mt={0.5}>{v.poNumber}</Text>
                            )}
                          </Table.Cell>
                          <Table.Cell>
                            <Badge size="xs" colorPalette={v.status === 'Approved' ? 'blue' : v.status === 'Under Review' ? 'orange' : 'gray'}>
                              {v.status}
                            </Badge>
                          </Table.Cell>
                          <Table.Cell fontSize="xs" textAlign="right" fontWeight="bold" fontFamily="mono" color="#0f172a">
                            {activeCompany.currency} {v.amount.toLocaleString()}
                          </Table.Cell>
                          <Table.Cell textAlign="right">
                            <Button
                              size="xs"
                              colorPalette={canAct ? 'teal' : 'gray'}
                              variant={canAct ? 'solid' : 'outline'}
                              onClick={() => setSelectedVoucherId(v.id)}
                            >
                              <Eye size={13} /> {canAct ? 'Process Voucher' : 'Inspect'}
                            </Button>
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Root>
              </Box>
            )}
          </Card.Root>

          {/* Requisitions Pending */}
          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
            <Flex justify="space-between" align="center" mb={4}>
              <Flex align="center" gap={2}>
                <ClipboardList size={20} color="#2563eb" />
                <Heading size="sm" color="#0f172a">
                  Site Material Requisitions ({pendingReqs.length})
                </Heading>
              </Flex>
              <Badge colorPalette="orange" variant="subtle">Tier 1: MD / QS Approval</Badge>
            </Flex>

            {pendingReqs.length === 0 ? (
              <Box py={6} textAlign="center" color="#94a3b8" fontSize="xs">
                All site requisitions have been approved or dispatched.
              </Box>
            ) : (
              <Box overflowX="auto">
                <Table.Root size="sm" striped minW="750px">
                  <Table.Header bg="#f8fafc">
                    <Table.Row>
                      <Table.ColumnHeader color="#475569">Req Code</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Project / Site</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Requester</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Materials Scope</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569" textAlign="right">Est. Cost</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569" textAlign="right">Actions</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {pendingReqs.map(r => (
                      <Table.Row key={r.id}>
                        <Table.Cell fontSize="xs" fontWeight="bold" color="#2563eb">
                          {r.requisitionNo}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" color="#0f172a" fontWeight="medium">
                          {r.projectName}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" color="#64748b">
                          {r.requestedBy} ({r.department})
                        </Table.Cell>
                        <Table.Cell fontSize="xs" color="#334155">
                          {r.title} ({(r.items || []).length} line items)
                        </Table.Cell>
                        <Table.Cell fontSize="xs" textAlign="right" fontWeight="bold" color="#0f172a">
                          {r.totalEstimatedAmount !== undefined ? `${activeCompany.currency} ${r.totalEstimatedAmount.toLocaleString()}` : 'Unpriced'}
                        </Table.Cell>
                        <Table.Cell textAlign="right">
                          <Flex justify="flex-end" gap={2}>
                            <Button
                              size="xs"
                              colorPalette="green"
                              onClick={() => updateRequisitionStatus(r.id, 'Approved')}
                            >
                              <CheckCircle2 size={13} /> Approve
                            </Button>
                            <Button
                              size="xs"
                              colorPalette="red"
                              variant="subtle"
                              onClick={() => updateRequisitionStatus(r.id, 'Rejected')}
                            >
                              <XCircle size={13} /> Reject
                            </Button>
                          </Flex>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Root>
              </Box>
            )}
          </Card.Root>

          {/* Purchase Orders Pending */}
          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
            <Flex justify="space-between" align="center" mb={4}>
              <Flex align="center" gap={2}>
                <ShoppingCart size={20} color="#7c3aed" />
                <Heading size="sm" color="#0f172a">
                  Purchase Orders ({pendingPOs.length})
                </Heading>
              </Flex>
              <Badge colorPalette="purple" variant="subtle">Tier 2: Finance &amp; MD Signoff</Badge>
            </Flex>

            {pendingPOs.length === 0 ? (
              <Box py={6} textAlign="center" color="#94a3b8" fontSize="xs">
                No purchase orders pending approval.
              </Box>
            ) : (
              <Box overflowX="auto">
                <Table.Root size="sm" striped minW="750px">
                  <Table.Header bg="#f8fafc">
                    <Table.Row>
                      <Table.ColumnHeader color="#475569">PO Number</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Vendor / Supplier</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Delivery Date</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Payment Terms</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569" textAlign="right">Total Value</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569" textAlign="right">Actions</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {pendingPOs.map(po => (
                      <Table.Row key={po.id}>
                        <Table.Cell fontSize="xs" fontWeight="bold" color="#7c3aed">
                          {po.poNumber}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" color="#0f172a" fontWeight="medium">
                          {po.supplierName}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" color="#64748b">
                          {po.expectedDelivery}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" color="#334155">
                          {po.paymentTerms}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" textAlign="right" fontWeight="bold" color="#0f172a">
                          {activeCompany.currency} {po.totalAmount.toLocaleString()}
                        </Table.Cell>
                        <Table.Cell textAlign="right">
                          <Flex justify="flex-end" gap={2}>
                            <Button
                              size="xs"
                              colorPalette="green"
                              onClick={() => updatePOStatus(po.id, 'approved')}
                            >
                              <CheckCircle2 size={13} /> Authorize PO
                            </Button>
                            <Button
                              size="xs"
                              colorPalette="red"
                              variant="subtle"
                              onClick={() => updatePOStatus(po.id, 'cancelled')}
                            >
                              <XCircle size={13} /> Decline
                            </Button>
                          </Flex>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Root>
              </Box>
            )}
          </Card.Root>

          {/* Salary Advances Pending */}
          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
            <Flex justify="space-between" align="center" mb={4}>
              <Flex align="center" gap={2}>
                <DollarSign size={20} color="#16a34a" />
                <Heading size="sm" color="#0f172a">
                  Staff Salary Advances ({pendingAdvances.length})
                </Heading>
              </Flex>
              <Badge colorPalette="green" variant="subtle">Tier 3: HR &amp; Accounts Approval</Badge>
            </Flex>

            {pendingAdvances.length === 0 ? (
              <Box py={6} textAlign="center" color="#94a3b8" fontSize="xs">
                No employee salary advances pending review.
              </Box>
            ) : (
              <Box overflowX="auto">
                <Table.Root size="sm" striped minW="650px">
                  <Table.Header bg="#f8fafc">
                    <Table.Row>
                      <Table.ColumnHeader color="#475569">Employee</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Reason</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569">Deduction Month</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569" textAlign="right">Amount</Table.ColumnHeader>
                      <Table.ColumnHeader color="#475569" textAlign="right">Actions</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {pendingAdvances.map(adv => (
                      <Table.Row key={adv.id}>
                        <Table.Cell fontSize="xs" fontWeight="bold" color="#0f172a">
                          {adv.employeeName}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" color="#334155">
                          {adv.reason}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" color="#64748b">
                          {adv.deductionMonth}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" textAlign="right" fontWeight="bold" color="#16a34a">
                          {activeCompany.currency} {adv.amount.toLocaleString()}
                        </Table.Cell>
                        <Table.Cell textAlign="right">
                          <Flex justify="flex-end" gap={2}>
                            <Button
                              size="xs"
                              colorPalette="green"
                              onClick={() => decideSalaryAdvance(adv.id, 'Approved')}
                            >
                              <CheckCircle2 size={13} /> Approve
                            </Button>
                            <Button
                              size="xs"
                              colorPalette="red"
                              variant="subtle"
                              onClick={() => decideSalaryAdvance(adv.id, 'Rejected')}
                            >
                              <XCircle size={13} /> Reject
                            </Button>
                          </Flex>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Root>
              </Box>
            )}
          </Card.Root>
        </Stack>
      )}

      {/* Approval Matrix Tab */}
      {activeTab === 'matrix' && (
        <SimpleGrid columns={{ base: 1, md: 2 }} gap={5}>
          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
            <Heading size="sm" color="#0f172a" mb={3} display="flex" alignItems="center" gap={2}>
              <Landmark size={18} color="#2563eb" /> Active Staff Loan Approval Chain
            </Heading>
            <Stack gap={2.5} fontSize="xs">
              {activeStages.map((stage, idx) => (
                <React.Fragment key={stage.id}>
                  <Box p={3} bg={idx === activeStages.length - 1 ? '#eff6ff' : '#f8fafc'} borderRadius="10px" border="1px solid" borderColor={idx === activeStages.length - 1 ? '#bfdbfe' : '#edf2f7'}>
                    <Flex justify="space-between" align="center" gap={2}>
                      <Text fontWeight="bold" color={idx === activeStages.length - 1 ? '#1e40af' : '#0f172a'}>
                        Stage {stage.stageOrder}: {stage.stageName}
                      </Text>
                      {stage.minAmount ? (
                        <Badge size="xs" colorPalette="purple">≥ {activeCompany.currency}{stage.minAmount.toLocaleString()}</Badge>
                      ) : null}
                    </Flex>
                    <Text color="#64748b" mt={0.5}>
                      Approver Role: {stage.approverRole}{stage.approverName ? ` (${stage.approverName})` : ''}
                    </Text>
                  </Box>
                  {idx < activeStages.length - 1 && (
                    <Flex justify="center"><ArrowRight size={15} color="#94a3b8" /></Flex>
                  )}
                </React.Fragment>
              ))}
            </Stack>
          </Card.Root>

          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
            <Heading size="sm" color="#0f172a" mb={3} display="flex" alignItems="center" gap={2}>
              <Receipt size={18} color="#0f766e" /> PO Accounts Review &amp; Payment Voucher Chain
            </Heading>
            <Stack gap={2.5} fontSize="xs">
              <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #edf2f7">
                <Text fontWeight="bold" color="#0f172a">Step 1: Purchase Order / Service Record</Text>
                <Text color="#64748b" mt={0.5}>Issued by Procurement or Workshop; routed into Accounts verification queue (not proof of payment).</Text>
              </Box>
              <Flex justify="center"><ArrowRight size={15} color="#94a3b8" /></Flex>
              <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #edf2f7">
                <Text fontWeight="bold" color="#0f172a">Step 2: Accounts Review &amp; Payment Voucher Prep</Text>
                <Text color="#64748b" mt={0.5}>Accounts verifies GRN/invoice, prevents duplicate references/overpayments, and prepares voucher.</Text>
              </Box>
              <Flex justify="center"><ArrowRight size={15} color="#94a3b8" /></Flex>
              <Box p={3} bg="#f0fdfa" borderRadius="10px" border="1px solid #99f6e4">
                <Text fontWeight="bold" color="#115e59">Step 3: Finance / MD Approval &amp; Paid Settlement</Text>
                <Text color="#0f766e" mt={0.5}>Final signoff and disbursement recording updates PO/Service status to Paid and posts to General Ledger.</Text>
              </Box>
            </Stack>
          </Card.Root>

          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
            <Heading size="sm" color="#0f172a" mb={3} display="flex" alignItems="center" gap={2}>
              <ClipboardList size={18} color="#2563eb" /> Requisition Authorization Chain
            </Heading>
            <Stack gap={3} fontSize="xs">
              <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #edf2f7">
                <Text fontWeight="bold" color="#0f172a">Step 1: Site Quantity Surveyor / Site Engineer</Text>
                <Text color="#64748b" mt={0.5}>Initiates BOQ-checked requisition with required quantities and specifications.</Text>
              </Box>
              <Flex justify="center"><ArrowRight size={16} color="#94a3b8" /></Flex>
              <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #edf2f7">
                <Text fontWeight="bold" color="#0f172a">Step 2: Stores &amp; Inventory Controller</Text>
                <Text color="#64748b" mt={0.5}>Validates stock on hand at main warehouse; marks items to dispatch or purchase.</Text>
              </Box>
              <Flex justify="center"><ArrowRight size={16} color="#94a3b8" /></Flex>
              <Box p={3} bg="#eff6ff" borderRadius="10px" border="1px solid #bfdbfe">
                <Text fontWeight="bold" color="#1e40af">Step 3: Managing Director / Project Director</Text>
                <Text color="#3b82f6" mt={0.5}>Final financial release authorization before dispatch waybill or vendor PO issue.</Text>
              </Box>
            </Stack>
          </Card.Root>

          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
            <Heading size="sm" color="#0f172a" mb={3} display="flex" alignItems="center" gap={2}>
              <ShoppingCart size={18} color="#7c3aed" /> Procurement &amp; PO Signoff Limits
            </Heading>
            <Stack gap={3} fontSize="xs">
              <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #edf2f7">
                <Text fontWeight="bold" color="#0f172a">Up to ₦500,000</Text>
                <Text color="#64748b" mt={0.5}>Procurement Officer approval with verified supplier quotation.</Text>
              </Box>
              <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #edf2f7">
                <Text fontWeight="bold" color="#0f172a">₦500,000 – ₦5,000,000</Text>
                <Text color="#64748b" mt={0.5}>Requires Finance Manager and Procurement Head joint clearance.</Text>
              </Box>
              <Box p={3} bg="#faf5ff" borderRadius="10px" border="1px solid #e9d5ff">
                <Text fontWeight="bold" color="#6b21a8">Above ₦5,000,000 (Major Subcontracts &amp; CapEx)</Text>
                <Text color="#7c3aed" mt={0.5}>Managing Director and Board approval required.</Text>
              </Box>
            </Stack>
          </Card.Root>
        </SimpleGrid>
      )}

      {/* Detail Modals */}
      <LoanApplicationDetailModal
        application={selectedLoanApp}
        onClose={() => setSelectedLoanAppId(null)}
      />

      <PaymentVoucherDetailModal
        voucher={selectedVoucher}
        onClose={() => setSelectedVoucherId(null)}
        onPrint={v => setPrintingVoucher(v)}
      />

      {printingVoucher && (
        <PaymentVoucherPrintModal
          voucher={printingVoucher}
          onClose={() => setPrintingVoucher(null)}
        />
      )}
    </Box>
  );
};
