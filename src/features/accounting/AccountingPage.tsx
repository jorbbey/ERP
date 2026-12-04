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
  Stack,
  NativeSelect,
  Textarea
} from '@chakra-ui/react';
import { useERP } from '../../context/ERPContext';
import { paymentVoucherService } from '../../services/paymentVoucherService';
import { PaymentVouchersTab } from './components/PaymentVouchersTab';
import type { PurchaseOrder } from '../../types';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Building2,
  FileSpreadsheet,
  Scale,
  ShoppingCart,
  PackageCheck,
  Receipt,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Wrench,
  CreditCard,
  Send,
  X
} from 'lucide-react';
import { HelpTip } from '../../components/common/InfoTooltip';

const ACCOUNTS_STATUS_META: Record<string, { label: string; color: string }> = {
  not_submitted: { label: 'Not Sent to Accounts', color: 'gray' },
  pending_accounts_review: { label: 'Pending Accounts Review', color: 'orange' },
  accounts_verified: { label: 'Accounts Verified', color: 'blue' },
  accounts_authorized: { label: 'Authorized for Payment', color: 'green' },
  info_requested: { label: 'Clarification Needed', color: 'yellow' },
  accounts_rejected: { label: 'Accounts Rejected', color: 'red' }
};

export const AccountingPage: React.FC = () => {
  const {
    accountsLedger,
    activeCompany,
    activeRole,
    effectivePermissions,
    purchaseOrders,
    maintenanceRecords,
    paymentVouchers,
    submitPOToAccounts,
    reviewPOByAccounts
  } = useERP();

  const [activeTab, setActiveTab] = useState<'chart' | 'pnl' | 'balancesheet' | 'payables' | 'vouchers'>('chart');
  const [filterType, setFilterType] = useState('all');

  // Prefill state when launching Payment Voucher from Payables / Maintenance
  const [prefillPOId, setPrefillPOId] = useState<number | undefined>(undefined);
  const [prefillMaintId, setPrefillMaintId] = useState<number | undefined>(undefined);

  // PO Accounts Review Modal
  const [reviewingPO, setReviewingPO] = useState<PurchaseOrder | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const canReviewAccounts = paymentVoucherService.canReviewVoucher(activeRole, effectivePermissions);
  const canAuthorizeAccounts = paymentVoucherService.canApproveVoucher(activeRole, effectivePermissions);
  const canPrepareVoucher = paymentVoucherService.canPrepareVoucher(activeRole, effectivePermissions);

  const filteredAccounts = accountsLedger.filter(acc => {
    return filterType === 'all' || acc.type.toLowerCase() === filterType.toLowerCase();
  });

  const totalAssets = accountsLedger.filter(a => a.type === 'Asset').reduce((sum, a) => sum + a.balance, 0);
  const totalLiabilities = accountsLedger.filter(a => a.type === 'Liability').reduce((sum, a) => sum + a.balance, 0);
  const totalEquity = accountsLedger.filter(a => a.type === 'Equity').reduce((sum, a) => sum + a.balance, 0);
  const totalRevenue = accountsLedger.filter(a => a.type === 'Revenue').reduce((sum, a) => sum + a.balance, 0);
  const totalExpenses = accountsLedger.filter(a => a.type === 'Expense').reduce((sum, a) => sum + a.balance, 0);

  const netOperatingProfit = totalRevenue - totalExpenses;
  const openVouchersCount = paymentVouchers.filter(v => !['Paid', 'Rejected', 'Cancelled'].includes(v.status)).length;

  const openVoucherForPO = (poId: number) => {
    setPrefillMaintId(undefined);
    setPrefillPOId(poId);
    setActiveTab('vouchers');
  };

  const openVoucherForMaintenance = (maintId: number) => {
    setPrefillPOId(undefined);
    setPrefillMaintId(maintId);
    setActiveTab('vouchers');
  };

  const handleAccountsDecision = (decision: 'verify' | 'authorize' | 'info_requested' | 'reject') => {
    if (!reviewingPO) return;
    setReviewFeedback(null);
    const res = reviewPOByAccounts(reviewingPO.id, decision, reviewNotes);
    if (!res.success) {
      setReviewFeedback({ type: 'error', text: res.error || 'Could not record Accounts decision.' });
      return;
    }
    setReviewNotes('');
    setReviewingPO(res.po || null);
    setReviewFeedback({
      type: 'success',
      text:
        decision === 'verify'
          ? 'PO verified by Accounts. Ready for payment authorization.'
          : decision === 'authorize'
          ? 'PO authorized by Accounts for Payment Voucher preparation (still unpaid until voucher is disbursed).'
          : decision === 'info_requested'
          ? 'Clarification requested from Procurement.'
          : 'PO rejected by Accounts.'
    });
  };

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
              <Wallet size={24} />
            </Box>
            <Box>
              <Flex align="center" gap={2}>
                <Heading size="lg" color="#0f172a">
                  General Ledger &amp; Financial Accounting
                </Heading>
                <HelpTip label="Corporate Chart of Accounts, real-time Profit & Loss, Balance Sheet, PO Accounts verification, and Payment Vouchers." />
              </Flex>
              <Text fontSize="xs" color="#64748b" mt={0.5}>
                Chart of accounts, PO verification &amp; authorization, vendor service payables, and payment voucher disbursements.
              </Text>
            </Box>
          </Flex>
        </Box>

        <Flex gap={2} wrap="wrap">
          {canPrepareVoucher && (
            <Button
              size="sm"
              bg="#2563eb"
              color="white"
              _hover={{ bg: '#1d4ed8' }}
              onClick={() => {
                setPrefillPOId(undefined);
                setPrefillMaintId(undefined);
                setActiveTab('vouchers');
              }}
            >
              <Receipt size={15} /> Payment Vouchers ({paymentVouchers.length})
            </Button>
          )}
          <Button size="sm" variant="outline" borderColor="#cbd5e1" color="#334155">
            <FileSpreadsheet size={16} /> Export Trial Balance
          </Button>
        </Flex>
      </Flex>

      {/* KPI Cards */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={4} mb={6}>
        <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={4}>
          <Flex justify="space-between" align="center">
            <Box>
              <Flex align="center" gap={1}>
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Total Corporate Assets
                </Text>
                <HelpTip label="Sum of bank balances, accounts receivable, warehouse stock valuation, and plant equipment." />
              </Flex>
              <Text fontSize="xl" fontWeight="black" color="#0f172a" mt={1}>
                {activeCompany.currency} {(totalAssets / 1000000).toFixed(2)}M
              </Text>
            </Box>
            <Box p={2.5} bg="#eff6ff" color="#2563eb" borderRadius="10px">
              <Building2 size={20} />
            </Box>
          </Flex>
          <Text fontSize="11px" color="#16a34a" fontWeight="medium" mt={2}>
            Cash, inventory, plant &amp; site equipment
          </Text>
        </Card.Root>

        <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={4}>
          <Flex justify="space-between" align="center">
            <Box>
              <Flex align="center" gap={1}>
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Current Liabilities
                </Text>
                <HelpTip label="Open vendor invoices, accrued subcontractor retention, and statutory tax/pension payables." />
              </Flex>
              <Text fontSize="xl" fontWeight="black" color="#dc2626" mt={1}>
                {activeCompany.currency} {(totalLiabilities / 1000000).toFixed(2)}M
              </Text>
            </Box>
            <Box p={2.5} bg="#fef2f2" color="#dc2626" borderRadius="10px">
              <TrendingDown size={20} />
            </Box>
          </Flex>
          <Text fontSize="11px" color="#64748b" mt={2}>
            Trade payables &amp; subcontractor retentions
          </Text>
        </Card.Root>

        <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={4}>
          <Flex justify="space-between" align="center">
            <Box>
              <Flex align="center" gap={1}>
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Total Operating Revenue
                </Text>
                <HelpTip label="Recognized revenue from certified project IPCs, progress billings, and RMC concrete sales." />
              </Flex>
              <Text fontSize="xl" fontWeight="black" color="#16a34a" mt={1}>
                {activeCompany.currency} {(totalRevenue / 1000000).toFixed(2)}M
              </Text>
            </Box>
            <Box p={2.5} bg="#f0fdf4" color="#16a34a" borderRadius="10px">
              <TrendingUp size={20} />
            </Box>
          </Flex>
          <Text fontSize="11px" color="#64748b" mt={2}>
            Site billings &amp; concrete sales
          </Text>
        </Card.Root>

        <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={4}>
          <Flex justify="space-between" align="center">
            <Box>
              <Flex align="center" gap={1}>
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Net Operating Profit
                </Text>
                <HelpTip label="Total Operating Revenue minus Total Operating & Project Direct Expenses." />
              </Flex>
              <Text fontSize="xl" fontWeight="black" color={netOperatingProfit >= 0 ? '#16a34a' : '#dc2626'} mt={1}>
                {activeCompany.currency} {(netOperatingProfit / 1000000).toFixed(2)}M
              </Text>
            </Box>
            <Box p={2.5} bg="#f8fafc" color="#0f172a" borderRadius="10px">
              <Scale size={20} />
            </Box>
          </Flex>
          <Text fontSize="11px" color={netOperatingProfit >= 0 ? '#16a34a' : '#dc2626'} fontWeight="bold" mt={2}>
            {((netOperatingProfit / (totalRevenue || 1)) * 100).toFixed(1)}% Operating Margin
          </Text>
        </Card.Root>
      </SimpleGrid>

      {/* Tabs */}
      <Box overflowX="auto" borderBottom="1px solid #e2e8f0" mb={6}>
        <Flex gap={4} minW="max-content">
          <Button
            variant="plain"
            pb={3}
            pt={1}
            px={2}
            borderBottom="2px solid"
            borderColor={activeTab === 'chart' ? '#2563eb' : 'transparent'}
            color={activeTab === 'chart' ? '#2563eb' : '#64748b'}
            fontWeight={activeTab === 'chart' ? 'bold' : 'medium'}
            fontSize="sm"
            onClick={() => setActiveTab('chart')}
          >
            Chart of Accounts ({accountsLedger.length})
          </Button>
          <Button
            variant="plain"
            pb={3}
            pt={1}
            px={2}
            borderBottom="2px solid"
            borderColor={activeTab === 'pnl' ? '#2563eb' : 'transparent'}
            color={activeTab === 'pnl' ? '#2563eb' : '#64748b'}
            fontWeight={activeTab === 'pnl' ? 'bold' : 'medium'}
            fontSize="sm"
            onClick={() => setActiveTab('pnl')}
          >
            Profit &amp; Loss Statement
          </Button>
          <Button
            variant="plain"
            pb={3}
            pt={1}
            px={2}
            borderBottom="2px solid"
            borderColor={activeTab === 'balancesheet' ? '#2563eb' : 'transparent'}
            color={activeTab === 'balancesheet' ? '#2563eb' : '#64748b'}
            fontWeight={activeTab === 'balancesheet' ? 'bold' : 'medium'}
            fontSize="sm"
            onClick={() => setActiveTab('balancesheet')}
          >
            Balance Sheet Statement
          </Button>
          <Button
            variant="plain"
            pb={3}
            pt={1}
            px={2}
            borderBottom="2px solid"
            borderColor={activeTab === 'payables' ? '#2563eb' : 'transparent'}
            color={activeTab === 'payables' ? '#2563eb' : '#64748b'}
            fontWeight={activeTab === 'payables' ? 'bold' : 'medium'}
            fontSize="sm"
            onClick={() => setActiveTab('payables')}
          >
            <ShoppingCart size={14} style={{ marginRight: 4, display: 'inline' }} /> PO Accounts Review &amp; Payables ({purchaseOrders.length})
          </Button>
          <Button
            variant="plain"
            pb={3}
            pt={1}
            px={2}
            borderBottom="2px solid"
            borderColor={activeTab === 'vouchers' ? '#2563eb' : 'transparent'}
            color={activeTab === 'vouchers' ? '#2563eb' : '#64748b'}
            fontWeight={activeTab === 'vouchers' ? 'bold' : 'medium'}
            fontSize="sm"
            onClick={() => setActiveTab('vouchers')}
          >
            <Receipt size={14} style={{ marginRight: 4, display: 'inline' }} /> Payment Vouchers ({paymentVouchers.length})
            {openVouchersCount > 0 && (
              <Badge size="xs" colorPalette="orange" ml={1.5}>{openVouchersCount} open</Badge>
            )}
          </Button>
        </Flex>
      </Box>

      {/* Chart of Accounts */}
      {activeTab === 'chart' && (
        <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={{ base: 4, sm: 5 }}>
          <Flex justify="space-between" align={{ base: 'flex-start', sm: 'center' }} direction={{ base: 'column', sm: 'row' }} gap={3} mb={4}>
            <Heading size="sm" color="#0f172a">
              General Ledger Accounts
            </Heading>
            <Flex gap={2} align="center" wrap="wrap">
              <Text fontSize="xs" color="#64748b">Filter Classification:</Text>
              <NativeSelect.Root size="sm">
                <NativeSelect.Field
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  fontSize="xs"
                >
                  <option value="all">All Classifications</option>
                  <option value="asset">Assets</option>
                  <option value="liability">Liabilities</option>
                  <option value="equity">Equity</option>
                  <option value="revenue">Revenue</option>
                  <option value="expense">Operating Expenses</option>
                </NativeSelect.Field>
              </NativeSelect.Root>
            </Flex>
          </Flex>

          <Box overflowX="auto">
            <Table.Root size="sm" striped minW="600px">
              <Table.Header bg="#f8fafc">
                <Table.Row>
                  <Table.ColumnHeader color="#475569">Account Code</Table.ColumnHeader>
                  <Table.ColumnHeader color="#475569">Account Name</Table.ColumnHeader>
                  <Table.ColumnHeader color="#475569">Classification</Table.ColumnHeader>
                  <Table.ColumnHeader color="#475569" textAlign="right">Current Balance</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {filteredAccounts.map((acc) => (
                  <Table.Row key={acc.id}>
                    <Table.Cell fontSize="xs" fontFamily="mono" fontWeight="bold" color="#2563eb">
                      {acc.accountCode}
                    </Table.Cell>
                    <Table.Cell fontSize="xs" fontWeight="semibold" color="#0f172a">
                      {acc.name}
                    </Table.Cell>
                    <Table.Cell>
                      <Badge
                        size="xs"
                        colorPalette={
                          acc.type === 'Asset' ? 'blue' :
                          acc.type === 'Liability' ? 'red' :
                          acc.type === 'Equity' ? 'purple' :
                          acc.type === 'Revenue' ? 'green' : 'orange'
                        }
                        variant="subtle"
                      >
                        {acc.type}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell fontSize="xs" textAlign="right" fontWeight="bold" color="#0f172a">
                      {activeCompany.currency} {acc.balance.toLocaleString()}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>
        </Card.Root>
      )}

      {/* P&L View */}
      {activeTab === 'pnl' && (
        <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={{ base: 4, sm: 6 }} maxW="800px" mx="auto">
          <Box textAlign="center" pb={4} borderBottom="1px solid #e2e8f0" mb={4}>
            <Text fontSize="xs" fontWeight="bold" color="#64748b" textTransform="uppercase">
              {activeCompany.name}
            </Text>
            <Heading size="md" color="#0f172a" mt={1}>
              Statement of Profit or Loss
            </Heading>
            <Text fontSize="xs" color="#94a3b8">For Current Operating Period (Expressed in {activeCompany.currency})</Text>
          </Box>

          <Stack gap={4} fontSize="xs">
            <Box>
              <Text fontWeight="bold" color="#0f172a" fontSize="sm" mb={2}>1. Operational Revenue</Text>
              {accountsLedger.filter(a => a.type === 'Revenue').map(r => (
                <Flex key={r.id} justify="space-between" py={1.5} borderBottom="1px dashed #e2e8f0">
                  <Text color="#475569">{r.name}</Text>
                  <Text fontWeight="bold" color="#16a34a">{r.balance.toLocaleString()}</Text>
                </Flex>
              ))}
              <Flex justify="space-between" pt={2} fontWeight="bold" color="#0f172a">
                <Text>Total Operating Revenue</Text>
                <Text>{totalRevenue.toLocaleString()}</Text>
              </Flex>
            </Box>

            <Box pt={2}>
              <Text fontWeight="bold" color="#0f172a" fontSize="sm" mb={2}>2. Operating Expenses &amp; Cost of Sales</Text>
              {accountsLedger.filter(a => a.type === 'Expense').map(e => (
                <Flex key={e.id} justify="space-between" py={1.5} borderBottom="1px dashed #e2e8f0">
                  <Text color="#475569">{e.name}</Text>
                  <Text fontWeight="medium" color="#dc2626">({e.balance.toLocaleString()})</Text>
                </Flex>
              ))}
              <Flex justify="space-between" pt={2} fontWeight="bold" color="#0f172a">
                <Text>Total Expenses</Text>
                <Text>({totalExpenses.toLocaleString()})</Text>
              </Flex>
            </Box>

            <Box p={4} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
              <Flex justify="space-between" fontSize="sm" fontWeight="black" color={netOperatingProfit >= 0 ? '#16a34a' : '#dc2626'}>
                <Text>NET OPERATING SURPLUS / (DEFICIT)</Text>
                <Text>{activeCompany.currency} {netOperatingProfit.toLocaleString()}</Text>
              </Flex>
            </Box>
          </Stack>
        </Card.Root>
      )}

      {/* Balance Sheet View */}
      {activeTab === 'balancesheet' && (
        <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={6} maxW="800px" mx="auto">
          <Box textAlign="center" pb={4} borderBottom="1px solid #e2e8f0" mb={4}>
            <Heading size="md" color="#0f172a">
              Statement of Financial Position (Balance Sheet)
            </Heading>
            <Text fontSize="xs" color="#64748b" mt={1}>
              {activeCompany.name} • As at Current Date ({activeCompany.currency})
            </Text>
          </Box>

          <Stack gap={4} fontSize="xs">
            <Box>
              <Text fontWeight="bold" color="#0f172a" fontSize="sm" mb={2}>Assets</Text>
              {accountsLedger.filter(a => a.type === 'Asset').map(a => (
                <Flex key={a.id} justify="space-between" py={1.5} borderBottom="1px dashed #e2e8f0">
                  <Text color="#475569">{a.name}</Text>
                  <Text fontWeight="bold" color="#0f172a">{a.balance.toLocaleString()}</Text>
                </Flex>
              ))}
              <Flex justify="space-between" pt={2} fontWeight="bold" color="#2563eb" fontSize="sm">
                <Text>Total Assets</Text>
                <Text>{totalAssets.toLocaleString()}</Text>
              </Flex>
            </Box>

            <Box pt={2}>
              <Text fontWeight="bold" color="#0f172a" fontSize="sm" mb={2}>Liabilities</Text>
              {accountsLedger.filter(a => a.type === 'Liability').map(l => (
                <Flex key={l.id} justify="space-between" py={1.5} borderBottom="1px dashed #e2e8f0">
                  <Text color="#475569">{l.name}</Text>
                  <Text fontWeight="medium" color="#dc2626">{l.balance.toLocaleString()}</Text>
                </Flex>
              ))}
              <Flex justify="space-between" pt={2} fontWeight="bold" color="#dc2626">
                <Text>Total Liabilities</Text>
                <Text>{totalLiabilities.toLocaleString()}</Text>
              </Flex>
            </Box>

            <Box pt={2}>
              <Text fontWeight="bold" color="#0f172a" fontSize="sm" mb={2}>Equity</Text>
              {accountsLedger.filter(a => a.type === 'Equity').map(eq => (
                <Flex key={eq.id} justify="space-between" py={1.5} borderBottom="1px dashed #e2e8f0">
                  <Text color="#475569">{eq.name}</Text>
                  <Text fontWeight="medium" color="#7c3aed">{eq.balance.toLocaleString()}</Text>
                </Flex>
              ))}
              <Flex justify="space-between" pt={2} fontWeight="bold" color="#7c3aed">
                <Text>Total Equity &amp; Reserves</Text>
                <Text>{totalEquity.toLocaleString()}</Text>
              </Flex>
            </Box>
          </Stack>
        </Card.Root>
      )}

      {/* PO Accounts Review, Procurement Payables & Vendor Maintenance Services */}
      {activeTab === 'payables' && (() => {
        const totalPOCommitted = purchaseOrders.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
        const totalPaidAcrossPOs = purchaseOrders.reduce(
          (sum, po) => sum + paymentVoucherService.getPOPaymentSummary(po.id, po.totalAmount, paymentVouchers).paidAmount,
          0
        );
        const pendingAccountsReviewCount = purchaseOrders.filter(
          p => p.accountsStatus === 'pending_accounts_review' || p.accountsStatus === 'accounts_verified'
        ).length;
        const unpaidMaintenanceTotal = maintenanceRecords.reduce(
          (sum, m) => sum + paymentVoucherService.getMaintenancePaymentSummary(m.id, m.cost, paymentVouchers).remainingUnpaid,
          0
        );

        return (
          <Stack gap={5}>
            {/* Governance Banner */}
            <Flex align="center" gap={2.5} p={3.5} bg="#eff6ff" border="1px solid #bfdbfe" borderRadius="12px" fontSize="xs" color="#1e40af">
              <ShieldCheck size={18} />
              <Text>
                <strong>Payment Control Policy:</strong> Purchase Order approval or GRN delivery is <strong>not proof of payment</strong>.
                Every PO must pass Accounts review &amp; authorization, and payment is recognized exclusively when a linked <strong>Payment Voucher</strong> is marked <strong>Paid</strong>.
              </Text>
            </Flex>

            {/* Payables KPIs */}
            <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={4}>
              <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={4}>
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Committed Purchase Orders
                </Text>
                <Text fontSize="xl" fontWeight="black" color="#0f172a" mt={1}>
                  {activeCompany.currency} {totalPOCommitted.toLocaleString()}
                </Text>
                <Text fontSize="11px" color="#64748b" mt={1}>{purchaseOrders.length} Total Issued Orders</Text>
              </Card.Root>

              <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={4}>
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Verified Paid (Via Vouchers)
                </Text>
                <Text fontSize="xl" fontWeight="black" color="#16a34a" mt={1}>
                  {activeCompany.currency} {totalPaidAcrossPOs.toLocaleString()}
                </Text>
                <Text fontSize="11px" color="#16a34a" mt={1}>Disbursed against POs</Text>
              </Card.Root>

              <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={4}>
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  In Accounts Review Queue
                </Text>
                <Text fontSize="xl" fontWeight="black" color="#d97706" mt={1}>
                  {pendingAccountsReviewCount}
                </Text>
                <Text fontSize="11px" color="#d97706" mt={1}>POs awaiting verify / authorize</Text>
              </Card.Root>

              <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={4}>
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Unpaid Maintenance / Services
                </Text>
                <Text fontSize="xl" fontWeight="black" color="#7c3aed" mt={1}>
                  {activeCompany.currency} {unpaidMaintenanceTotal.toLocaleString()}
                </Text>
                <Text fontSize="11px" color="#7c3aed" mt={1}>{maintenanceRecords.length} vendor service records</Text>
              </Card.Root>
            </SimpleGrid>

            {/* PO Accounts Review & Payment Status Table */}
            <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={{ base: 4, sm: 5 }}>
              <Flex justify="space-between" align={{ base: 'flex-start', sm: 'center' }} direction={{ base: 'column', sm: 'row' }} gap={2} mb={4}>
                <Box>
                  <Heading size="sm" color="#0f172a">
                    Purchase Orders — Accounts Review, Authorization &amp; Payment Schedule
                  </Heading>
                  <Text fontSize="xs" color="#64748b" mt={0.5}>
                    Verify POs against delivery/GRN terms, authorize for payment, and generate linked Payment Vouchers without duplicate payouts.
                  </Text>
                </Box>
              </Flex>

              <Box overflowX="auto">
                <Table.Root size="sm" variant="outline" minW="1020px">
                  <Table.Header bg="#f8fafc">
                    <Table.Row>
                      <Table.ColumnHeader fontSize="10px">PO # / TYPE</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px">VENDOR / SUPPLIER</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px">ORDER / GRN STATE</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px">ACCOUNTS REVIEW</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px" textAlign="right">PO VALUE ({activeCompany.currency})</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px" textAlign="center">PAYMENT STATUS</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px" textAlign="right">ACTIONS</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {purchaseOrders.length === 0 ? (
                      <Table.Row>
                        <Table.Cell colSpan={7} textAlign="center" py={8} color="#94a3b8" fontSize="xs">
                          No procurement purchase orders on file.
                        </Table.Cell>
                      </Table.Row>
                    ) : (
                      purchaseOrders.map(po => {
                        const summary = paymentVoucherService.getPOPaymentSummary(po.id, po.totalAmount, paymentVouchers);
                        const pendingVoucherAmount = Math.max(0, summary.allocatedActiveAmount - summary.paidAmount);
                        const accState = po.accountsStatus || 'not_submitted';
                        const accMeta = ACCOUNTS_STATUS_META[accState] || ACCOUNTS_STATUS_META.not_submitted;
                        const canRaiseVoucher =
                          canPrepareVoucher &&
                          po.status !== 'rejected' &&
                          po.status !== 'cancelled' &&
                          summary.remainingAllocatable > 0.01;

                        return (
                          <Table.Row key={po.id} _hover={{ bg: '#fbfcfd' }}>
                            <Table.Cell fontSize="xs">
                              <Text fontWeight="bold" fontFamily="mono" color="#2563eb">{po.poNumber}</Text>
                              <Badge size="xs" colorPalette={po.purchaseType === 'vendor_service' ? 'purple' : 'blue'} variant="subtle" mt={0.5}>
                                {po.purchaseType === 'vendor_service' ? 'Vendor Service' : 'Procurement'}
                              </Badge>
                            </Table.Cell>
                            <Table.Cell fontSize="xs">
                              <Text fontWeight="semibold" color="#0f172a">{po.supplierName}</Text>
                              <Text fontSize="10px" color="#64748b">
                                {po.projectName || 'Central Warehouse'} • {po.orderDate}
                              </Text>
                            </Table.Cell>
                            <Table.Cell fontSize="xs">
                              <Badge
                                size="xs"
                                colorPalette={
                                  po.status === 'received' ? 'green' :
                                  po.status === 'approved' ? 'teal' :
                                  po.status === 'partially_received' ? 'blue' :
                                  po.status === 'rejected' || po.status === 'cancelled' ? 'red' : 'orange'
                                }
                              >
                                {po.status === 'received' && <PackageCheck size={10} style={{ marginRight: 2 }} />}
                                {po.status.replace('_', ' ').toUpperCase()}
                              </Badge>
                            </Table.Cell>
                            <Table.Cell fontSize="xs">
                              <Badge size="xs" colorPalette={accMeta.color} variant="subtle">
                                {accMeta.label}
                              </Badge>
                              {po.accountsAuthorizedBy ? (
                                <Text fontSize="10px" color="#16a34a" mt={0.5}>Auth: {po.accountsAuthorizedBy}</Text>
                              ) : po.accountsReviewedBy ? (
                                <Text fontSize="10px" color="#2563eb" mt={0.5}>Rev: {po.accountsReviewedBy}</Text>
                              ) : null}
                            </Table.Cell>
                            <Table.Cell fontSize="xs" textAlign="right" fontFamily="mono">
                              <Text fontWeight="bold" color="#0f172a">{po.totalAmount.toLocaleString()}</Text>
                              {summary.paidAmount > 0 && (
                                <Text fontSize="10px" color="#16a34a">Paid: {summary.paidAmount.toLocaleString()}</Text>
                              )}
                            </Table.Cell>
                            <Table.Cell fontSize="xs" textAlign="center">
                              <Badge
                                size="xs"
                                colorPalette={
                                  summary.paymentStatus === 'paid' ? 'green' :
                                  summary.paymentStatus === 'partially_paid' ? 'blue' : 'gray'
                                }
                              >
                                {summary.paymentStatus === 'paid'
                                  ? 'PAID'
                                  : summary.paymentStatus === 'partially_paid'
                                  ? 'PARTIALLY PAID'
                                  : 'UNPAID'}
                              </Badge>
                              {pendingVoucherAmount > 0 && (
                                <Text fontSize="10px" color="#d97706" mt={0.5}>
                                  In voucher: {pendingVoucherAmount.toLocaleString()}
                                </Text>
                              )}
                            </Table.Cell>
                            <Table.Cell textAlign="right">
                              <Flex justify="flex-end" gap={1.5} wrap="wrap">
                                {canReviewAccounts && po.status !== 'rejected' && po.status !== 'cancelled' && (
                                  <Button
                                    size="xs"
                                    variant="outline"
                                    colorPalette="blue"
                                    onClick={() => {
                                      setReviewFeedback(null);
                                      setReviewNotes(po.accountsReviewNotes || '');
                                      setReviewingPO(po);
                                    }}
                                  >
                                    <ShieldCheck size={12} /> Accounts Review
                                  </Button>
                                )}
                                {canRaiseVoucher && (
                                  <Button
                                    size="xs"
                                    bg="#0f172a"
                                    color="white"
                                    _hover={{ bg: '#1e293b' }}
                                    onClick={() => openVoucherForPO(po.id)}
                                  >
                                    <Receipt size={12} /> Create Voucher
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

            {/* Vendor Services & Maintenance / Repair Payables */}
            <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={{ base: 4, sm: 5 }}>
              <Flex justify="space-between" align={{ base: 'flex-start', sm: 'center' }} direction={{ base: 'column', sm: 'row' }} gap={2} mb={4}>
                <Box>
                  <Flex align="center" gap={2}>
                    <Wrench size={17} color="#7c3aed" />
                    <Heading size="sm" color="#0f172a">
                      Vendor Services, Maintenance &amp; Repair Payables ({maintenanceRecords.length})
                    </Heading>
                  </Flex>
                  <Text fontSize="xs" color="#64748b" mt={0.5}>
                    Issue verified Payment Vouchers for equipment maintenance, vehicle repairs, and external workshop contractors.
                  </Text>
                </Box>
                {canPrepareVoucher && (
                  <Button
                    size="xs"
                    colorPalette="purple"
                    onClick={() => {
                      setPrefillPOId(undefined);
                      setPrefillMaintId(undefined);
                      setActiveTab('vouchers');
                    }}
                  >
                    <CreditCard size={13} /> New Vendor Service Voucher
                  </Button>
                )}
              </Flex>

              <Box overflowX="auto">
                <Table.Root size="sm" variant="outline" minW="880px">
                  <Table.Header bg="#f8fafc">
                    <Table.Row>
                      <Table.ColumnHeader fontSize="10px">ASSET / SERVICE</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px">VENDOR / WORKSHOP</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px">DATE</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px" textAlign="right">COST ({activeCompany.currency})</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px" textAlign="center">PAYMENT STATUS</Table.ColumnHeader>
                      <Table.ColumnHeader fontSize="10px" textAlign="right">ACTION</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {maintenanceRecords.length === 0 ? (
                      <Table.Row>
                        <Table.Cell colSpan={6} textAlign="center" py={6} color="#94a3b8" fontSize="xs">
                          No maintenance or repair records logged yet.
                        </Table.Cell>
                      </Table.Row>
                    ) : (
                      maintenanceRecords.map(m => {
                        const summary = paymentVoucherService.getMaintenancePaymentSummary(m.id, m.cost, paymentVouchers);
                        return (
                          <Table.Row key={m.id} _hover={{ bg: '#fbfcfd' }}>
                            <Table.Cell fontSize="xs">
                              <Text fontWeight="bold" color="#0f172a">{m.assetName} ({m.assetCode})</Text>
                              <Text fontSize="11px" color="#64748b">{m.description}</Text>
                            </Table.Cell>
                            <Table.Cell fontSize="xs" fontWeight="medium" color="#334155">
                              {m.vendorName || m.performedBy}
                            </Table.Cell>
                            <Table.Cell fontSize="xs" color="#64748b">{m.maintenanceDate}</Table.Cell>
                            <Table.Cell fontSize="xs" textAlign="right" fontFamily="mono">
                              <Text fontWeight="bold">{m.cost.toLocaleString()}</Text>
                              {summary.paidAmount > 0 && (
                                <Text fontSize="10px" color="#16a34a">Paid: {summary.paidAmount.toLocaleString()}</Text>
                              )}
                            </Table.Cell>
                            <Table.Cell textAlign="center">
                              <Badge
                                size="xs"
                                colorPalette={
                                  summary.paymentStatus === 'paid' ? 'green' :
                                  summary.paymentStatus === 'partially_paid' ? 'blue' : 'gray'
                                }
                              >
                                {summary.paymentStatus === 'paid'
                                  ? 'PAID'
                                  : summary.paymentStatus === 'partially_paid'
                                  ? 'PARTIALLY PAID'
                                  : 'UNPAID'}
                              </Badge>
                            </Table.Cell>
                            <Table.Cell textAlign="right">
                              {canPrepareVoucher && summary.remainingAllocatable > 0.01 ? (
                                <Button
                                  size="xs"
                                  colorPalette="purple"
                                  variant="outline"
                                  onClick={() => openVoucherForMaintenance(m.id)}
                                >
                                  <Receipt size={12} /> Raise Service Voucher
                                </Button>
                              ) : (
                                <Text fontSize="10px" color="#94a3b8">
                                  {summary.paymentStatus === 'paid' ? 'Settled' : 'Voucher Pending'}
                                </Text>
                              )}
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
        );
      })()}

      {/* Payment Vouchers Tab */}
      {activeTab === 'vouchers' && (
        <PaymentVouchersTab
          defaultTypeFilter="all"
          initialCreatePOId={prefillPOId}
          initialCreateMaintenanceId={prefillMaintId}
          onClearPrefill={() => {
            setPrefillPOId(undefined);
            setPrefillMaintId(undefined);
          }}
        />
      )}

      {/* Modal: Accounts Review & Authorization for Purchase Order */}
      {reviewingPO && (() => {
        const livePO = purchaseOrders.find(p => p.id === reviewingPO.id) || reviewingPO;
        const summary = paymentVoucherService.getPOPaymentSummary(livePO.id, livePO.totalAmount, paymentVouchers);
        const accMeta = ACCOUNTS_STATUS_META[livePO.accountsStatus || 'not_submitted'] || ACCOUNTS_STATUS_META.not_submitted;
        return (
          <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.65)" zIndex={1300} align="center" justify="center" p={4}>
            <Box bg="white" borderRadius="16px" maxW="620px" w="full" maxH="90vh" overflowY="auto" boxShadow="2xl" border="1px solid #e2e8f0">
              <Flex justify="space-between" align="center" p={5} borderBottom="1px solid #e2e8f0" bg="#f8fafc" borderTopRadius="16px">
                <Box>
                  <Flex align="center" gap={2}>
                    <Heading size="sm" color="#0f172a">Accounts Review — {livePO.poNumber}</Heading>
                    <Badge size="xs" colorPalette={accMeta.color}>{accMeta.label}</Badge>
                  </Flex>
                  <Text fontSize="xs" color="#64748b" mt={0.5}>
                    {livePO.supplierName} • PO Value: {activeCompany.currency}{livePO.totalAmount.toLocaleString()}
                  </Text>
                </Box>
                <Button size="xs" variant="ghost" onClick={() => setReviewingPO(null)}><X size={16} /></Button>
              </Flex>

              <Stack gap={4} p={5}>
                {reviewFeedback && (
                  <Flex
                    gap={2}
                    align="center"
                    p={3}
                    bg={reviewFeedback.type === 'error' ? '#fef2f2' : '#f0fdf4'}
                    border="1px solid"
                    borderColor={reviewFeedback.type === 'error' ? '#fecaca' : '#bbf7d0'}
                    borderRadius="10px"
                    color={reviewFeedback.type === 'error' ? '#b91c1c' : '#166534'}
                    fontSize="xs"
                  >
                    <AlertCircle size={15} />
                    <Text fontWeight="semibold">{reviewFeedback.text}</Text>
                  </Flex>
                )}

                <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3} p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0" fontSize="xs">
                  <Box>
                    <Text fontSize="10px" color="#64748b" textTransform="uppercase">PO Status</Text>
                    <Text fontWeight="bold" color="#0f172a">{livePO.status.replace('_', ' ').toUpperCase()}</Text>
                  </Box>
                  <Box>
                    <Text fontSize="10px" color="#64748b" textTransform="uppercase">Paid via Vouchers</Text>
                    <Text fontWeight="bold" color="#16a34a" fontFamily="mono">
                      {activeCompany.currency}{summary.paidAmount.toLocaleString()}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="10px" color="#64748b" textTransform="uppercase">Remaining Balance</Text>
                    <Text fontWeight="bold" color="#dc2626" fontFamily="mono">
                      {activeCompany.currency}{summary.remainingUnpaid.toLocaleString()}
                    </Text>
                  </Box>
                </SimpleGrid>

                {livePO.accountsStatus === 'not_submitted' || !livePO.accountsStatus ? (
                  <Flex justify="space-between" align="center" p={3} bg="#fffbeb" border="1px solid #fde68a" borderRadius="10px" fontSize="xs">
                    <Text color="#92400e">This PO has not yet been formally routed into Accounts review.</Text>
                    <Button
                      size="xs"
                      colorPalette="orange"
                      onClick={() => {
                        const res = submitPOToAccounts(livePO.id, reviewNotes || 'Routed into Accounts verification queue.');
                        if (!res.success) setReviewFeedback({ type: 'error', text: res.error || 'Unable to route PO.' });
                        else {
                          setReviewingPO(res.po || livePO);
                          setReviewFeedback({ type: 'success', text: 'PO logged into Accounts review queue.' });
                        }
                      }}
                    >
                      <Send size={12} /> Log Into Queue
                    </Button>
                  </Flex>
                ) : null}

                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                    Accounts Verification / Authorization Remarks
                  </Text>
                  <Textarea
                    size="sm"
                    rows={3}
                    value={reviewNotes}
                    onChange={e => setReviewNotes(e.target.value)}
                    placeholder="Record budget check, 3-way match verification, tax check, or clarification details..."
                  />
                </Box>

                <Flex gap={2} wrap="wrap">
                  {canReviewAccounts && (
                    <Button size="sm" colorPalette="blue" onClick={() => handleAccountsDecision('verify')}>
                      <CheckCircle2 size={14} /> Verify (Accounts)
                    </Button>
                  )}
                  {canAuthorizeAccounts && (
                    <Button size="sm" colorPalette="green" onClick={() => handleAccountsDecision('authorize')}>
                      <ShieldCheck size={14} /> Authorize for Payment
                    </Button>
                  )}
                  {canReviewAccounts && (
                    <>
                      <Button size="sm" colorPalette="orange" variant="outline" onClick={() => handleAccountsDecision('info_requested')}>
                        <AlertCircle size={14} /> Request Info
                      </Button>
                      <Button size="sm" colorPalette="red" variant="outline" onClick={() => handleAccountsDecision('reject')}>
                        <XCircle size={14} /> Reject
                      </Button>
                    </>
                  )}
                </Flex>

                {livePO.approvalHistory && livePO.approvalHistory.length > 0 && (
                  <Box pt={2} borderTop="1px solid #e2e8f0">
                    <Text fontSize="11px" fontWeight="bold" color="#475569" mb={2}>PO &amp; Accounts Audit History</Text>
                    <Stack gap={1.5} maxH="170px" overflowY="auto">
                      {livePO.approvalHistory.map((h, i) => (
                        <Box key={i} p={2} bg="#f8fafc" borderRadius="8px" fontSize="11px" border="1px solid #e2e8f0">
                          <Flex justify="space-between" gap={2}>
                            <Text fontWeight="bold" color="#0f172a">{h.action}</Text>
                            <Text color="#94a3b8" fontSize="10px">{h.timestamp}</Text>
                          </Flex>
                          <Text color="#475569">By {h.actorName} ({h.actorRole})</Text>
                          {h.comments && <Text color="#64748b" mt={0.5}>{h.comments}</Text>}
                        </Box>
                      ))}
                    </Stack>
                  </Box>
                )}

                <Flex justify="space-between" align="center" pt={2} borderTop="1px solid #e2e8f0">
                  {canPrepareVoucher && summary.remainingAllocatable > 0.01 ? (
                    <Button
                      size="sm"
                      bg="#0f172a"
                      color="white"
                      _hover={{ bg: '#1e293b' }}
                      onClick={() => {
                        setReviewingPO(null);
                        openVoucherForPO(livePO.id);
                      }}
                    >
                      <Receipt size={14} /> Proceed to Payment Voucher
                    </Button>
                  ) : <Box />}
                  <Button size="sm" variant="outline" onClick={() => setReviewingPO(null)}>Close</Button>
                </Flex>
              </Stack>
            </Box>
          </Flex>
        );
      })()}
    </Box>
  );
};

