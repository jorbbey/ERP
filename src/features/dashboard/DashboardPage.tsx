import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Badge,
  SimpleGrid,
  Card,
  Stack,
  HStack
} from '@chakra-ui/react';
import { useERP } from '../../context/ERPContext';
import {
  HardHat,
  ClipboardList,
  Boxes,
  Wallet,
  Clock,
  AlertTriangle,
  Truck,
  PlusCircle,
  CheckCircle2,
  Users,
  Building2,
  Activity,
  Bot,
  Check,
  X,
  ShoppingCart,
  Scale,
  History,
  FileText,
  Globe,
  ShieldCheck,
  CalendarDays,
  MessageSquare
} from 'lucide-react';
import { HelpTip } from '../../components/common/InfoTooltip';
import { normalizeRoleName } from '../../services/rbacService';
import { ensurePayslipBreakdown } from '../../services/payrollService';
import { loanWorkflowService } from '../../services/loanWorkflowService';
import { LoanApplicationDetailModal, LoanApplicationModal } from '../hr/components/LoanApplicationsSubTab';
import type { Payslip } from '../../types';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    activeCompany,
    companies,
    users,
    currentUser,
    currentUserName,
    activeRole,
    canAccessModule,
    canPerform,
    projects,
    requisitions,
    inventory,
    batchRecords,
    updateRequisitionStatus,
    employees,
    equipment,
    purchaseOrders,
    accountsLedger,
    payrollRuns,
    payslips,
    leaves,
    salaryAdvances,
    leaveBalances,
    staffLoanApplications,
    employeeLoans,
    effectivePermissions,
    auditLogs,
    projectActivities,
    authLogs
  } = useERP();

  const [viewingPersonalSlip, setViewingPersonalSlip] = useState<Payslip | null>(null);
  const [showLoanApplyModal, setShowLoanApplyModal] = useState(false);
  const [viewingLoanAppId, setViewingLoanAppId] = useState<number | null>(null);

  const normalizedRole = normalizeRoleName(activeRole);
  const isSuperAdmin = normalizeRoleName(currentUser?.role) === 'Super Admin';
  const currency = activeCompany?.currency || '₦';

  // Permission gates for dynamic visibility
  const showProjects = canAccessModule('projects');
  const showBudgets =
    showProjects &&
    (isSuperAdmin ||
      canAccessModule('accounting') ||
      ['Managing Director', 'Project Manager', 'Quantity Surveyor', 'Site Quantity Surveyor', 'Finance Manager', 'Accountant'].includes(normalizedRole));
  const showRequisitions = canAccessModule('requisitions');
  const canApproveReqs = canPerform('requisitions', 'approve');
  const showInventory = canAccessModule('inventory');
  const showProcurement = canAccessModule('procurement');
  const showEquipment = canAccessModule('equipment');
  const showHR = canAccessModule('hr');
  const showPayroll = canAccessModule('payroll');
  const showAccounting = canAccessModule('accounting');
  const showRmc = canAccessModule('rmc');
  const showAssistant = canAccessModule('assistant');
  const showAuditLogs = isSuperAdmin || canAccessModule('audit_logs');
  const showChat = canAccessModule('chat');

  // Computed metrics (only computed for permitted slices)
  const activeProjectsCount = projects.filter(p => p.status === 'in_progress').length;
  const totalBudget = projects.reduce((acc, p) => acc + (p.budget || 0), 0);
  const totalContract = projects.reduce((acc, p) => acc + (p.contractValue || p.budget || 0), 0);
  const totalSpent = projects.reduce((acc, p) => acc + (p.spent || 0), 0);
  const budgetUtilization = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  const pendingReqs = requisitions.filter(
    r => r.status === 'Pending Review' || String(r.status).includes('Pending')
  );
  const lowStockItems = inventory.filter(i => i.currentStock <= i.minLevel);
  const openPOs = purchaseOrders.filter(po => po.status !== 'received' && po.status !== 'cancelled');
  const pendingLeaves = leaves.filter(l => l.status === 'Pending');
  const pendingAdvances = salaryAdvances.filter(a => a.status === 'Pending');

  const latestPayrollRun = payrollRuns[0];
  const latestRunSlips = latestPayrollRun
    ? payslips.filter(s => s.payrollRunId === latestPayrollRun.id)
    : [];
  const latestRunSentCount = latestRunSlips.filter(s => s.sentToPortal).length;

  const totalLedgerBalance = accountsLedger.reduce((acc, a) => acc + (a.balance || 0), 0);

  // Personal staff data (linked employee payslips delivered to them & leave balance)
  const linkedEmployee = useMemo(() => {
    if (!currentUser) return undefined;
    return employees.find(
      e =>
        (currentUser.employeeId && e.id === currentUser.employeeId) ||
        (e.email && currentUser.email && e.email.toLowerCase() === currentUser.email.toLowerCase())
    );
  }, [currentUser, employees]);

  const myDeliveredPayslips = useMemo(() => {
    if (!linkedEmployee) return [];
    return payslips
      .filter(s => s.employeeId === linkedEmployee.id && s.sentToPortal)
      .slice(0, 4);
  }, [payslips, linkedEmployee]);

  const myLeaveBalance = useMemo(() => {
    if (!linkedEmployee) return undefined;
    return leaveBalances.find(lb => lb.employeeId === linkedEmployee.id);
  }, [leaveBalances, linkedEmployee]);

  const myLoanApplications = useMemo(() => {
    if (!linkedEmployee && !currentUser) return [];
    return staffLoanApplications.filter(
      a =>
        (linkedEmployee && Number(a.employeeId) === Number(linkedEmployee.id)) ||
        (currentUser?.id && a.applicantUserId && Number(a.applicantUserId) === Number(currentUser.id))
    );
  }, [staffLoanApplications, linkedEmployee, currentUser]);

  const myLoanApprovalsQueue = useMemo(() => {
    return staffLoanApplications.filter(a =>
      loanWorkflowService.canUserActOnApplication(a, {
        userId: currentUser?.id,
        role: activeRole,
        effectivePermissions
      })
    );
  }, [staffLoanApplications, currentUser?.id, activeRole, effectivePermissions]);

  const myActiveLoans = useMemo(() => {
    if (!linkedEmployee) return [];
    return employeeLoans.filter(l => Number(l.employeeId) === Number(linkedEmployee.id) && l.status === 'Active');
  }, [employeeLoans, linkedEmployee]);

  const viewingLoanApp = useMemo(
    () => staffLoanApplications.find(a => a.id === viewingLoanAppId) || null,
    [staffLoanApplications, viewingLoanAppId]
  );

  // Role-filtered real live activity feed (no hardcoded mock entries)
  const visibleActivityFeed = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; time: string; color: string; module: string }> = [];

    const isModulePermitted = (modLabel: string): boolean => {
      if (isSuperAdmin) return true;
      const m = (modLabel || '').toLowerCase();
      if (m.includes('project')) return showProjects;
      if (m.includes('requisition')) return showRequisitions;
      if (m.includes('inventory') || m.includes('stock') || m.includes('warehouse')) return showInventory;
      if (m.includes('procurement') || m.includes('purchase')) return showProcurement;
      if (m.includes('payroll') || m.includes('payslip')) return showPayroll;
      if (m.includes('hr') || m.includes('staff') || m.includes('leave')) return showHR;
      if (m.includes('rmc') || m.includes('concrete')) return showRmc;
      if (m.includes('account') || m.includes('finance')) return showAccounting;
      if (m.includes('access') || m.includes('setting')) return showAuditLogs || canAccessModule('settings');
      return true;
    };

    auditLogs.forEach(l => {
      if (isModulePermitted(l.module)) {
        items.push({
          id: `audit-${l.id}`,
          title: `${l.action} (${l.module})`,
          detail: `${l.userName}: ${l.details}`,
          time: l.createdAt || 'Recent',
          color: '#7c3aed',
          module: l.module
        });
      }
    });

    if (showProjects) {
      projectActivities.forEach(pa => {
        items.push({
          id: `proj-${pa.id}`,
          title: pa.activityType || 'Project Update',
          detail: `${pa.user} (${pa.role}): ${pa.description}`,
          time: pa.timestamp || 'Recent',
          color: '#2563eb',
          module: 'Projects'
        });
      });
    }

    return items
      .sort((a, b) => String(b.time).localeCompare(String(a.time)))
      .slice(0, 6);
  }, [
    auditLogs,
    projectActivities,
    isSuperAdmin,
    showProjects,
    showRequisitions,
    showInventory,
    showProcurement,
    showPayroll,
    showHR,
    showRmc,
    showAccounting,
    showAuditLogs,
    canAccessModule
  ]);

  // Dynamic role description
  const roleHeadline = useMemo(() => {
    if (isSuperAdmin) return 'Platform-wide governance, multi-company operations, and live security oversight.';
    switch (normalizedRole) {
      case 'Managing Director':
        return 'Executive KPIs, project delivery progress, approval queues, and financial health.';
      case 'Finance Manager':
      case 'Accountant':
        return 'Payroll runs, budget utilization, pending requisition sign-offs, and ledger activity.';
      case 'HR Manager':
        return 'Workforce overview, pending leave & salary advance requests, and payroll readiness.';
      case 'Procurement Officer':
        return 'Open purchase orders, low-stock alerts, and material requisition fulfillment.';
      case 'Storekeeper':
        return 'Warehouse stock levels, low-stock reorder alerts, and pending material dispatches.';
      case 'Project Manager':
      case 'Site Engineer':
      case 'Site Quantity Surveyor':
        return 'Active construction sites, BOQ/progress tracking, material requisitions, and concrete batching.';
      default:
        return 'Your personalized workspace showing permitted modules, recent activity, and personal records.';
    }
  }, [isSuperAdmin, normalizedRole]);

  // Build role-appropriate KPI cards
  const kpiCards = useMemo(() => {
    const cards: Array<{
      key: string;
      label: string;
      tip: string;
      value: string;
      sub: string;
      badge?: string;
      badgeColor?: string;
      valueColor?: string;
      icon: any;
      iconBg: string;
      iconColor: string;
      onClick?: () => void;
    }> = [];

    if (showProjects) {
      cards.push({
        key: 'sites',
        label: 'Active Job Sites',
        tip: 'Count of construction sites currently under active execution.',
        value: String(activeProjectsCount),
        sub: `of ${projects.length} total projects`,
        badge: 'Active',
        badgeColor: 'green',
        icon: HardHat,
        iconBg: '#eff6ff',
        iconColor: '#2563eb',
        onClick: () => navigate('/projects')
      });
    }

    if (showBudgets) {
      cards.push({
        key: 'budgets',
        label: 'Portfolio Value',
        tip: 'Sum of contract values across active projects compared to recorded spend.',
        value: `${currency} ${(totalContract / 1000000).toFixed(1)}M`,
        sub: `${currency} ${(totalSpent / 1000000).toFixed(1)}M spent (${budgetUtilization}%)`,
        valueColor: '#059669',
        icon: Wallet,
        iconBg: '#ecfdf5',
        iconColor: '#059669',
        onClick: () => navigate('/projects')
      });
    }

    if (showRequisitions) {
      cards.push({
        key: 'reqs',
        label: 'Material Requests',
        tip: 'Site material requisitions awaiting review or approval.',
        value: `${pendingReqs.length} Pending`,
        sub: `${pendingReqs.filter(r => r.priority === 'Urgent').length} marked urgent`,
        badge: pendingReqs.length > 0 ? 'Needs Review' : 'Clear',
        badgeColor: pendingReqs.length > 0 ? 'orange' : 'green',
        valueColor: pendingReqs.length > 0 ? '#d97706' : '#0f172a',
        icon: ClipboardList,
        iconBg: '#fffbeb',
        iconColor: '#d97706',
        onClick: () => navigate('/requisitions')
      });
    }

    if (showInventory) {
      cards.push({
        key: 'inventory',
        label: 'Low Stock Alert',
        tip: 'Inventory items at or below minimum reorder thresholds.',
        value: `${lowStockItems.length} Low`,
        sub: `${inventory.length} materials tracked`,
        badge: lowStockItems.length > 0 ? 'Reorder' : 'Healthy',
        badgeColor: lowStockItems.length > 0 ? 'red' : 'green',
        valueColor: lowStockItems.length > 0 ? '#dc2626' : '#0f172a',
        icon: Boxes,
        iconBg: lowStockItems.length > 0 ? '#fef2f2' : '#f8fafc',
        iconColor: lowStockItems.length > 0 ? '#dc2626' : '#64748b',
        onClick: () => navigate('/inventory')
      });
    }

    if (showProcurement) {
      cards.push({
        key: 'procurement',
        label: 'Open Purchase Orders',
        tip: 'Active supplier purchase orders not yet fully received or closed.',
        value: `${openPOs.length} Open`,
        sub: `${purchaseOrders.length} total POs`,
        icon: ShoppingCart,
        iconBg: '#eff6ff',
        iconColor: '#0284c7',
        onClick: () => navigate('/procurement')
      });
    }

    if (showPayroll) {
      cards.push({
        key: 'payroll',
        label: 'Latest Payroll Run',
        tip: 'Net disbursement total and status for the most recent payroll cycle.',
        value: latestPayrollRun ? `${currency} ${(latestPayrollRun.totalNet / 1000000).toFixed(2)}M` : 'No Runs',
        sub: latestPayrollRun ? `${latestPayrollRun.monthYear} • ${latestPayrollRun.employeeCount} staff` : 'Process payroll to start',
        badge: latestPayrollRun?.status || undefined,
        badgeColor: latestPayrollRun?.status === 'Paid' ? 'green' : latestPayrollRun?.status === 'Finalized' ? 'blue' : 'orange',
        valueColor: '#059669',
        icon: Wallet,
        iconBg: '#ecfdf5',
        iconColor: '#059669',
        onClick: () => navigate('/payroll')
      });
    }

    if (showHR) {
      cards.push({
        key: 'hr',
        label: 'Workforce & HR',
        tip: 'Total registered staff and pending leave/salary advance requests.',
        value: `${employees.length} Staff`,
        sub: `${pendingLeaves.length + pendingAdvances.length} pending HR request(s)`,
        badge: pendingLeaves.length + pendingAdvances.length > 0 ? 'Action Needed' : 'Up to Date',
        badgeColor: pendingLeaves.length + pendingAdvances.length > 0 ? 'purple' : 'green',
        icon: Users,
        iconBg: '#f3e8ff',
        iconColor: '#7c3aed',
        onClick: () => navigate('/hr')
      });
    }

    if (showAccounting && !showBudgets) {
      cards.push({
        key: 'accounting',
        label: 'Ledger Accounts',
        tip: 'Aggregate balance across registered chart of accounts.',
        value: `${currency} ${(totalLedgerBalance / 1000000).toFixed(1)}M`,
        sub: `${accountsLedger.length} accounts tracked`,
        icon: Scale,
        iconBg: '#ecfeff',
        iconColor: '#0891b2',
        onClick: () => navigate('/accounting')
      });
    }

    if (showEquipment) {
      cards.push({
        key: 'equipment',
        label: 'Machinery & Fleet',
        tip: 'Registered heavy plant, cranes, and site vehicles.',
        value: `${equipment.length} Units`,
        sub: 'Plant & fleet register',
        icon: Truck,
        iconBg: '#fef3c7',
        iconColor: '#d97706',
        onClick: () => navigate('/equipment')
      });
    }

    return cards.slice(0, 6);
  }, [
    showProjects,
    showBudgets,
    showRequisitions,
    showInventory,
    showProcurement,
    showPayroll,
    showHR,
    showAccounting,
    showEquipment,
    activeProjectsCount,
    projects.length,
    currency,
    totalContract,
    totalSpent,
    budgetUtilization,
    pendingReqs,
    lowStockItems.length,
    inventory.length,
    openPOs.length,
    purchaseOrders.length,
    latestPayrollRun,
    employees.length,
    pendingLeaves.length,
    pendingAdvances.length,
    totalLedgerBalance,
    accountsLedger.length,
    equipment.length,
    navigate
  ]);

  return (
    <Stack gap={6} pb={8}>
      {/* 1. Dynamic Role-Based Dashboard Header */}
      <Card.Root bg="#ffffff" borderRadius="16px" boxShadow="0 1px 3px 0 rgba(0, 0, 0, 0.05)" border="1px solid #e2e8f0" p={{ base: 4, md: 6 }}>
        <Flex direction={{ base: 'column', lg: 'row' }} justify="space-between" align={{ lg: 'center' }} gap={4}>
          <Box>
            <Flex align="center" gap={2.5} mb={1} wrap="wrap">
              <Box p={1.5} bg="#eff6ff" color="#2563eb" borderRadius="8px">
                <Building2 size={20} />
              </Box>
              <Heading size="lg" color="#0f172a" fontWeight="bold" display="flex" alignItems="center" gap={2}>
                Dashboard
                <HelpTip label="Your personalized ERP Dashboard dynamically adapts KPIs, action queues, and activity logs to match your role and granted module permissions." />
              </Heading>
              <Badge size="sm" colorPalette="blue" variant="solid">
                {activeCompany.code}
              </Badge>
              <Badge size="sm" colorPalette={isSuperAdmin ? 'purple' : 'teal'} variant="subtle">
                {normalizedRole}
              </Badge>
            </Flex>
            <Text fontSize="xs" color="#64748b" maxW="740px">
              Welcome back{currentUserName ? `, ${currentUserName}` : ''}. {roleHeadline}
            </Text>
          </Box>

          {/* Dynamic Quick Action Launchpad (Permission-Gated) */}
          <Flex gap={2} wrap="wrap" align="center" flexShrink={0}>
            {showRequisitions && canPerform('requisitions', 'create') && (
              <Button
                size="sm"
                h="36px"
                px={3.5}
                bg="#2563eb"
                color="white"
                _hover={{ bg: '#1d4ed8' }}
                onClick={() => navigate('/requisitions')}
                fontWeight="semibold"
              >
                <PlusCircle size={15} /> Request Materials
              </Button>
            )}
            {showProjects && (
              <Button size="sm" h="36px" px={3.5} variant="outline" borderColor="#cbd5e1" onClick={() => navigate('/projects')}>
                <HardHat size={15} /> Projects
              </Button>
            )}
            {showInventory && (
              <Button size="sm" h="36px" px={3.5} variant="outline" borderColor="#cbd5e1" onClick={() => navigate('/inventory')}>
                <Boxes size={15} /> Warehouse
              </Button>
            )}
            {showPayroll && (
              <Button size="sm" h="36px" px={3.5} variant="outline" borderColor="#cbd5e1" onClick={() => navigate('/payroll')}>
                <Wallet size={15} /> Payroll
              </Button>
            )}
            {showHR && (
              <Button size="sm" h="36px" px={3.5} variant="outline" borderColor="#cbd5e1" onClick={() => navigate('/hr')}>
                <Users size={15} /> HR &amp; Staff
              </Button>
            )}
            {showAuditLogs && (
              <Button size="sm" h="36px" px={3.5} variant="outline" borderColor="purple.200" color="purple.700" onClick={() => navigate('/audit-logs')}>
                <History size={15} /> Audit Logs
              </Button>
            )}
            {showAssistant && (
              <Button size="sm" h="36px" px={3.5} variant="outline" borderColor="#cbd5e1" color="#2563eb" onClick={() => navigate('/assistant')}>
                <Bot size={15} /> Assistant
              </Button>
            )}
            {!showProjects && !showRequisitions && !showInventory && showChat && (
              <Button size="sm" h="36px" px={3.5} bg="#2563eb" color="white" onClick={() => navigate('/chat')}>
                <MessageSquare size={15} /> Team Chat
              </Button>
            )}
          </Flex>
        </Flex>
      </Card.Root>

      {/* 1B. Super Admin Platform Governance Strip (Super Admin ONLY) */}
      {isSuperAdmin && (
        <Card.Root bg="purple.50" borderRadius="14px" border="1px solid" borderColor="purple.200" p={4}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
            <HStack gap={3} wrap="wrap">
              <Badge colorPalette="purple" variant="solid" size="sm">PLATFORM OVERVIEW</Badge>
              <HStack gap={1.5} fontSize="xs" color="purple.900">
                <Globe size={14} />
                <Text><strong>{companies.length}</strong> Companies</Text>
              </HStack>
              <HStack gap={1.5} fontSize="xs" color="purple.900">
                <ShieldCheck size={14} />
                <Text><strong>{users.filter(u => u.status === 'active').length}</strong> Active Accounts</Text>
              </HStack>
              <HStack gap={1.5} fontSize="xs" color="purple.900">
                <Activity size={14} />
                <Text><strong>{authLogs.length}</strong> Recorded Login Events</Text>
              </HStack>
            </HStack>

            <HStack gap={2}>
              <Button size="xs" bg="white" variant="outline" colorPalette="purple" onClick={() => navigate('/settings?tab=users')}>
                Manage Module Access
              </Button>
              <Button size="xs" colorPalette="purple" onClick={() => navigate('/settings?tab=platform-logins')}>
                Inspect Login Activity
              </Button>
            </HStack>
          </Flex>
        </Card.Root>
      )}

      {/* 2. Dynamic Role-Filtered KPI Tiles */}
      {kpiCards.length > 0 && (
        <SimpleGrid columns={{ base: 1, sm: 2, lg: Math.min(kpiCards.length, 3), xl: Math.min(kpiCards.length, 6) }} gap={3.5}>
          {kpiCards.map(card => {
            const IconComp = card.icon;
            return (
              <Card.Root
                key={card.key}
                bg="#ffffff"
                borderRadius="14px"
                p={4}
                border="1px solid #e2e8f0"
                boxShadow="xs"
                cursor={card.onClick ? 'pointer' : 'default'}
                _hover={card.onClick ? { borderColor: '#93c5fd' } : undefined}
                onClick={card.onClick}
              >
                <Flex justify="space-between" align="center">
                  <Flex align="center" gap={1}>
                    <Text fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase" letterSpacing="0.04em">
                      {card.label}
                    </Text>
                    <HelpTip label={card.tip} />
                  </Flex>
                  <Box p={1.5} bg={card.iconBg} color={card.iconColor} borderRadius="8px">
                    <IconComp size={16} />
                  </Box>
                </Flex>
                <Text fontSize="2xl" fontWeight="black" color={card.valueColor || '#0f172a'} mt={2}>
                  {card.value}
                </Text>
                <Flex align="center" justify="space-between" mt={1} gap={1}>
                  <Text fontSize="11px" color="#64748b" lineClamp={1}>{card.sub}</Text>
                  {card.badge && (
                    <Badge size="xs" colorPalette={card.badgeColor || 'blue'} variant="subtle">
                      {card.badge}
                    </Badge>
                  )}
                </Flex>
              </Card.Root>
            );
          })}
        </SimpleGrid>
      )}

      {/* 3. Primary Role-Specific Operational Row */}
      {(showProjects || showRequisitions) && (
        <SimpleGrid columns={{ base: 1, lg: showProjects && showRequisitions ? 3 : 1 }} gap={6}>
          {showProjects && (
            <Card.Root
              gridColumn={showRequisitions ? { lg: 'span 2' } : undefined}
              bg="#ffffff"
              borderRadius="16px"
              p={{ base: 4, md: 5 }}
              border="1px solid #e2e8f0"
              boxShadow="xs"
            >
              <Flex direction={{ base: 'column', sm: 'row' }} justify="space-between" align={{ base: 'flex-start', sm: 'center' }} gap={2} mb={4}>
                <Box>
                  <Heading size="md" color="#0f172a" fontWeight="bold">
                    Current Construction Projects
                  </Heading>
                  <Text fontSize="xs" color="#64748b">
                    Live site progress{showBudgets ? ' and spend against approved budget' : ' across active job sites'}
                  </Text>
                </Box>
                <Button size="xs" h="30px" px={3} variant="ghost" color="#2563eb" onClick={() => navigate('/projects')} fontWeight="bold">
                  View All Projects →
                </Button>
              </Flex>

              <Stack gap={3}>
                {projects.length === 0 ? (
                  <Box py={8} textAlign="center" color="#64748b" fontSize="xs">
                    No active projects registered for {activeCompany.name} yet.
                  </Box>
                ) : (
                  projects.slice(0, 4).map(project => (
                    <Box
                      key={project.id}
                      p={3.5}
                      borderRadius="12px"
                      bg="#f8fafc"
                      border="1px solid #e2e8f0"
                      cursor="pointer"
                      _hover={{ borderColor: '#93c5fd', bg: '#ffffff' }}
                      transition="all 0.15s ease"
                      onClick={() => navigate(`/projects/${project.id}`)}
                    >
                      <Flex justify="space-between" align="start" mb={2}>
                        <Box>
                          <Flex align="center" gap={2} wrap="wrap">
                            <Text fontWeight="bold" fontSize="sm" color="#0f172a">{project.name}</Text>
                            <Badge size="xs" colorPalette="blue" variant="subtle">{project.projectNumber}</Badge>
                          </Flex>
                          <Text fontSize="xs" color="#64748b" mt={0.5}>
                            {project.siteLocation} • Client: {project.clientName}
                          </Text>
                        </Box>
                        <Box textAlign="right">
                          <Flex align="center" gap={2} justify="flex-end">
                            <Text fontWeight="black" fontSize="sm" color="#0f172a">{project.progressPercent}%</Text>
                            <Badge size="xs" colorPalette={project.status === 'in_progress' ? 'blue' : 'green'}>
                              {project.status.replace('_', ' ')}
                            </Badge>
                          </Flex>
                          {showBudgets && (
                            <Text fontSize="xs" fontFamily="mono" color="#059669" mt={0.5}>
                              {currency} {(project.spent / 1000).toFixed(0)}k / {(project.budget / 1000).toFixed(0)}k
                            </Text>
                          )}
                        </Box>
                      </Flex>
                      <Box w="100%" h="6px" bg="#e2e8f0" borderRadius="full" overflow="hidden">
                        <Box
                          h="100%"
                          w={`${project.progressPercent}%`}
                          bg={project.progressPercent < 45 ? '#ef4444' : '#2563eb'}
                          borderRadius="full"
                        />
                      </Box>
                    </Box>
                  ))
                )}
              </Stack>
            </Card.Root>
          )}

          {showRequisitions && (
            <Card.Root bg="#ffffff" borderRadius="16px" p={{ base: 4, md: 5 }} border="1px solid #e2e8f0" boxShadow="xs" display="flex" flexDirection="column" justifyContent="space-between">
              <Box>
                <Flex justify="space-between" align="center" pb={3} borderBottom="1px solid #e2e8f0">
                  <Flex align="center" gap={2}>
                    <Clock size={16} color="#d97706" />
                    <Heading size="sm" color="#0f172a" fontWeight="bold">Material Requests Queue</Heading>
                  </Flex>
                  <Badge colorPalette="orange" size="sm" variant="solid">{pendingReqs.length}</Badge>
                </Flex>

                <Stack gap={3} mt={3}>
                  {pendingReqs.length === 0 ? (
                    <Box py={8} textAlign="center" color="#64748b" fontSize="xs">
                      <CheckCircle2 size={28} color="#10b981" style={{ margin: '0 auto 8px' }} />
                      All material requests are up to date.
                    </Box>
                  ) : (
                    pendingReqs.slice(0, 3).map(req => (
                      <Box key={req.id} p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                        <Flex justify="space-between" align="center">
                          <Text fontSize="xs" fontWeight="bold" color="#0f172a" fontFamily="mono">{req.requisitionNo}</Text>
                          <Badge size="xs" colorPalette={req.priority === 'Urgent' ? 'red' : 'gray'}>{req.priority}</Badge>
                        </Flex>
                        <Text fontSize="xs" color="#334155" fontWeight="semibold" mt={1} lineClamp={1}>{req.projectName}</Text>
                        <Text fontSize="11px" color="#64748b" mt={0.5}>
                          By: {req.requestedBy}
                          {req.totalEstimatedAmount !== undefined ? ` • ${currency} ${req.totalEstimatedAmount.toLocaleString()}` : ''}
                        </Text>

                        {canApproveReqs && (
                          <Flex gap={2} mt={2.5}>
                            <Button
                              size="xs"
                              h="30px"
                              bg="#10b981"
                              color="white"
                              _hover={{ bg: '#059669' }}
                              flex="1"
                              onClick={() => updateRequisitionStatus(req.id, 'Approved')}
                            >
                              <Check size={13} /> Approve
                            </Button>
                            <Button
                              size="xs"
                              h="30px"
                              variant="outline"
                              borderColor="#fca5a5"
                              color="#dc2626"
                              _hover={{ bg: '#fef2f2' }}
                              flex="1"
                              onClick={() => updateRequisitionStatus(req.id, 'Rejected')}
                            >
                              <X size={13} /> Reject
                            </Button>
                          </Flex>
                        )}
                      </Box>
                    ))
                  )}
                </Stack>
              </Box>

              <Button variant="outline" borderColor="#cbd5e1" size="sm" mt={4} w="100%" onClick={() => navigate('/requisitions')} fontWeight="bold">
                Manage Requisitions →
              </Button>
            </Card.Root>
          )}
        </SimpleGrid>
      )}

      {/* 4. Secondary Role-Relevant Operational Widgets */}
      <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={6}>
        {/* Payroll Summary Panel (Finance / HR / MD / Super Admin) */}
        {showPayroll && (
          <Card.Root bg="#ffffff" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
            <Flex justify="space-between" align="center" pb={3} borderBottom="1px solid #e2e8f0">
              <Flex align="center" gap={2}>
                <Wallet size={17} color="#059669" />
                <Heading size="sm" color="#0f172a" fontWeight="bold">Payroll &amp; Payslips</Heading>
              </Flex>
              <Button size="xs" variant="ghost" color="#2563eb" onClick={() => navigate('/payroll')}>
                Open Payroll →
              </Button>
            </Flex>
            {latestPayrollRun ? (
              <Stack gap={2.5} mt={3}>
                <Flex justify="space-between" align="center">
                  <Text fontSize="sm" fontWeight="bold" color="#0f172a">{latestPayrollRun.monthYear}</Text>
                  <Badge colorPalette={latestPayrollRun.status === 'Paid' ? 'green' : latestPayrollRun.status === 'Finalized' ? 'blue' : 'orange'}>
                    {latestPayrollRun.status}
                  </Badge>
                </Flex>
                <SimpleGrid columns={3} gap={2} p={2.5} bg="#f8fafc" borderRadius="10px" fontSize="xs">
                  <Box>
                    <Text color="#64748b" fontSize="10px">Gross</Text>
                    <Text fontWeight="bold" fontFamily="mono">{currency}{latestPayrollRun.totalGross.toLocaleString()}</Text>
                  </Box>
                  <Box>
                    <Text color="#64748b" fontSize="10px">Deductions</Text>
                    <Text fontWeight="bold" color="#dc2626" fontFamily="mono">-{currency}{latestPayrollRun.totalDeductions.toLocaleString()}</Text>
                  </Box>
                  <Box>
                    <Text color="#64748b" fontSize="10px">Net Pay</Text>
                    <Text fontWeight="bold" color="#059669" fontFamily="mono">{currency}{latestPayrollRun.totalNet.toLocaleString()}</Text>
                  </Box>
                </SimpleGrid>
                <Text fontSize="xs" color="#64748b">
                  Payslips delivered to employees: <strong>{latestRunSentCount} / {latestRunSlips.length}</strong>
                </Text>
              </Stack>
            ) : (
              <Box py={6} textAlign="center" fontSize="xs" color="#64748b">
                No payroll runs generated yet.
              </Box>
            )}
          </Card.Root>
        )}

        {/* HR Pending Requests Panel */}
        {showHR && (
          <Card.Root bg="#ffffff" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
            <Flex justify="space-between" align="center" pb={3} borderBottom="1px solid #e2e8f0">
              <Flex align="center" gap={2}>
                <CalendarDays size={17} color="#7c3aed" />
                <Heading size="sm" color="#0f172a" fontWeight="bold">HR Pending Approvals</Heading>
              </Flex>
              <Button size="xs" variant="ghost" color="#2563eb" onClick={() => navigate('/hr')}>
                Open HR →
              </Button>
            </Flex>
            <Stack gap={2.5} mt={3}>
              {pendingLeaves.length === 0 && pendingAdvances.length === 0 ? (
                <Box py={6} textAlign="center" color="#64748b" fontSize="xs">
                  <CheckCircle2 size={24} color="#10b981" style={{ margin: '0 auto 6px' }} />
                  No pending leave or salary advance approvals.
                </Box>
              ) : (
                <>
                  {pendingLeaves.slice(0, 2).map(lv => (
                    <Box key={lv.id} p={2.5} bg="#faf5ff" borderRadius="10px" border="1px solid #e9d5ff">
                      <Flex justify="space-between" align="center">
                        <Text fontSize="xs" fontWeight="bold" color="#0f172a">{lv.employeeName}</Text>
                        <Badge size="xs" colorPalette="purple">{lv.leaveType} Leave</Badge>
                      </Flex>
                      <Text fontSize="11px" color="#64748b">{lv.startDate} to {lv.endDate} ({lv.daysCount} days)</Text>
                    </Box>
                  ))}
                  {pendingAdvances.slice(0, 2).map(adv => (
                    <Box key={adv.id} p={2.5} bg="#fffbeb" borderRadius="10px" border="1px solid #fde68a">
                      <Flex justify="space-between" align="center">
                        <Text fontSize="xs" fontWeight="bold" color="#0f172a">{adv.employeeName}</Text>
                        <Badge size="xs" colorPalette="orange">Advance</Badge>
                      </Flex>
                      <Text fontSize="11px" color="#64748b">
                        {currency}{adv.amount.toLocaleString()} • {adv.reason}
                      </Text>
                    </Box>
                  ))}
                </>
              )}
            </Stack>
          </Card.Root>
        )}

        {/* Materials Running Low Panel */}
        {showInventory && (
          <Card.Root bg="#ffffff" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
            <Flex justify="space-between" align="center" pb={3} borderBottom="1px solid #e2e8f0">
              <Flex align="center" gap={2}>
                <AlertTriangle size={17} color="#ef4444" />
                <Heading size="sm" color="#0f172a" fontWeight="bold">Materials Running Low</Heading>
              </Flex>
              <Button size="xs" variant="ghost" color="#2563eb" onClick={() => navigate('/inventory')}>
                All Stores →
              </Button>
            </Flex>
            <Stack gap={2.5} mt={3}>
              {lowStockItems.length === 0 ? (
                <Box py={6} textAlign="center" color="#64748b" fontSize="xs">
                  <CheckCircle2 size={24} color="#10b981" style={{ margin: '0 auto 6px' }} />
                  All stock levels are above minimum safety thresholds.
                </Box>
              ) : (
                lowStockItems.slice(0, 3).map(item => (
                  <Box key={item.id} p={2.5} bg="#fef2f2" borderRadius="10px" border="1px solid #fee2e2">
                    <Flex justify="space-between" align="center">
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#991b1b">{item.name}</Text>
                        <Text fontSize="10px" color="#b91c1c">{item.itemCode} • {item.warehouseLocation}</Text>
                      </Box>
                      <Box textAlign="right">
                        <Text fontSize="xs" fontWeight="bold" color="#b91c1c">{item.currentStock} {item.unit}</Text>
                        <Text fontSize="10px" color="#ef4444">Min: {item.minLevel} {item.unit}</Text>
                      </Box>
                    </Flex>
                  </Box>
                ))
              )}
            </Stack>
          </Card.Root>
        )}

        {/* RMC Dispatches Panel */}
        {showRmc && (
          <Card.Root bg="#ffffff" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
            <Flex justify="space-between" align="center" pb={3} borderBottom="1px solid #e2e8f0">
              <Flex align="center" gap={2}>
                <Truck size={17} color="#2563eb" />
                <Heading size="sm" color="#0f172a" fontWeight="bold">Concrete Deliveries (RMC)</Heading>
              </Flex>
              <Button size="xs" variant="ghost" color="#2563eb" onClick={() => navigate('/rmc')}>
                View Batches →
              </Button>
            </Flex>
            <Stack gap={2.5} mt={3}>
              {batchRecords.slice(0, 3).map(batch => (
                <Box key={batch.id} p={2.5} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                  <Flex justify="space-between" align="center">
                    <Box>
                      <HStack gap={1.5}>
                        <Text fontSize="xs" fontWeight="bold" color="#0f172a">{batch.ticketNo}</Text>
                        <Badge size="xs" colorPalette="blue">{batch.mixDesignCode}</Badge>
                        <Text fontSize="xs" color="#64748b">({batch.volumeCuM} m³)</Text>
                      </HStack>
                      <Text fontSize="11px" color="#334155">{batch.clientProject}</Text>
                    </Box>
                    <Badge colorPalette={batch.status === 'Poured' ? 'green' : 'cyan'} size="xs" variant="solid">
                      {batch.status}
                    </Badge>
                  </Flex>
                </Box>
              ))}
            </Stack>
          </Card.Root>
        )}

        {/* My Delivered Payslips & Leave Balance (Personal Staff Panel) */}
        {(myDeliveredPayslips.length > 0 || myLeaveBalance) && (
          <Card.Root bg="#ffffff" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
            <Flex justify="space-between" align="center" pb={3} borderBottom="1px solid #e2e8f0">
              <Flex align="center" gap={2}>
                <FileText size={17} color="#059669" />
                <Heading size="sm" color="#0f172a" fontWeight="bold">My Payslips &amp; Leave</Heading>
              </Flex>
              {myLeaveBalance && (
                <Badge colorPalette="teal" size="xs">
                  {myLeaveBalance.annualRemaining}d Leave Left
                </Badge>
              )}
            </Flex>
            <Stack gap={2.5} mt={3}>
              {myDeliveredPayslips.length === 0 ? (
                <Text fontSize="xs" color="#64748b" py={4} textAlign="center">
                  Delivered monthly payslips will appear here once issued by Payroll.
                </Text>
              ) : (
                myDeliveredPayslips.map(slip => {
                  const run = payrollRuns.find(r => r.id === slip.payrollRunId);
                  return (
                    <Flex key={slip.id} p={2.5} bg="#f0fdf4" borderRadius="10px" border="1px solid #bbf7d0" justify="space-between" align="center">
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#0f172a">{run?.monthYear || `Voucher #${slip.id}`}</Text>
                        <Text fontSize="11px" color="#047857" fontFamily="mono" fontWeight="bold">
                          Net: {currency}{slip.netPay.toLocaleString()}
                        </Text>
                      </Box>
                      <Button size="xs" colorPalette="green" variant="subtle" onClick={() => setViewingPersonalSlip(slip)}>
                        View Slip
                      </Button>
                    </Flex>
                  );
                })
              )}
            </Stack>
          </Card.Root>
        )}

        {/* Employee Self-Service: Staff Loans & Applications */}
        <Card.Root bg="#ffffff" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center" pb={3} borderBottom="1px solid #e2e8f0">
            <Flex align="center" gap={2}>
              <Wallet size={17} color="#2563eb" />
              <Heading size="sm" color="#0f172a" fontWeight="bold">Staff Loans &amp; Self-Service</Heading>
            </Flex>
            <Button size="xs" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={() => setShowLoanApplyModal(true)}>
              + Apply for Loan
            </Button>
          </Flex>
          <Stack gap={2.5} mt={3}>
            {myLoanApprovalsQueue.length > 0 && (
              <Box p={2.5} bg="#eff6ff" borderRadius="10px" border="1px solid #bfdbfe">
                <Flex justify="space-between" align="center" mb={1}>
                  <Text fontSize="11px" fontWeight="bold" color="#1d4ed8">
                    {myLoanApprovalsQueue.length} Loan Application{myLoanApprovalsQueue.length > 1 ? 's' : ''} Awaiting Your Approval
                  </Text>
                  <Button size="xs" variant="ghost" color="#1d4ed8" onClick={() => setViewingLoanAppId(myLoanApprovalsQueue[0].id)}>
                    Review →
                  </Button>
                </Flex>
                <Text fontSize="11px" color="#334155" lineClamp={1}>
                  Next: {myLoanApprovalsQueue[0].employeeName} — {currency}{myLoanApprovalsQueue[0].requestedAmount.toLocaleString()} ({myLoanApprovalsQueue[0].currentStageName})
                </Text>
              </Box>
            )}

            {myActiveLoans.length > 0 && (
              <Box p={2.5} bg="#f0fdf4" borderRadius="10px" border="1px solid #bbf7d0">
                <Text fontSize="10px" fontWeight="bold" color="#166534" mb={1}>MY ACTIVE PAYROLL LOANS ({myActiveLoans.length})</Text>
                {myActiveLoans.slice(0, 2).map(loan => (
                  <Flex key={loan.id} justify="space-between" align="center" fontSize="xs" py={0.5}>
                    <Text color="#0f172a" fontWeight="semibold">{loan.applicationNo || `Loan #${loan.id}`}</Text>
                    <Text color="#047857" fontFamily="mono" fontWeight="bold">
                      Bal: {currency}{Math.max(0, loan.totalAmount - loan.repaidAmount).toLocaleString()}
                    </Text>
                  </Flex>
                ))}
              </Box>
            )}

            {myLoanApplications.length === 0 ? (
              <Text fontSize="xs" color="#64748b" py={3} textAlign="center">
                Submit a staff loan request directly from your account and track approval progress in real time.
              </Text>
            ) : (
              myLoanApplications.slice(0, 3).map(app => (
                <Flex
                  key={app.id}
                  p={2.5}
                  bg={app.status === 'Info Requested' ? '#faf5ff' : '#f8fafc'}
                  borderRadius="10px"
                  border="1px solid"
                  borderColor={app.status === 'Info Requested' ? '#d8b4fe' : '#e2e8f0'}
                  justify="space-between"
                  align="center"
                  cursor="pointer"
                  onClick={() => setViewingLoanAppId(app.id)}
                  _hover={{ borderColor: '#93c5fd' }}
                >
                  <Box>
                    <HStack gap={1.5}>
                      <Text fontSize="xs" fontWeight="bold" fontFamily="mono" color="#2563eb">{app.applicationNo}</Text>
                      <Badge
                        size="xs"
                        colorPalette={
                          app.status === 'Approved' ? 'green'
                            : app.status === 'Rejected' ? 'red'
                            : app.status === 'Info Requested' ? 'purple'
                            : 'orange'
                        }
                      >
                        {app.status}
                      </Badge>
                    </HStack>
                    <Text fontSize="11px" color="#334155" fontFamily="mono">
                      {currency}{app.requestedAmount.toLocaleString()} ({app.repaymentMonths}m)
                      {app.status === 'Info Requested' ? ' • Action Needed' : ''}
                    </Text>
                  </Box>
                  <Button size="xs" variant="ghost" color="#2563eb">View</Button>
                </Flex>
              ))
            )}
          </Stack>
        </Card.Root>

        {/* Live Role-Filtered Activity Feed */}
        <Card.Root bg="#ffffff" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center" pb={3} borderBottom="1px solid #e2e8f0">
            <Flex align="center" gap={2}>
              <Activity size={17} color="#2563eb" />
              <Heading size="sm" color="#0f172a" fontWeight="bold">Recent Activity</Heading>
            </Flex>
            {showAuditLogs && (
              <Button size="xs" variant="ghost" color="#7c3aed" onClick={() => navigate('/audit-logs')}>
                Full Audit →
              </Button>
            )}
          </Flex>
          <Stack gap={3} mt={3}>
            {visibleActivityFeed.length === 0 ? (
              <Text fontSize="xs" color="#64748b" py={6} textAlign="center">
                Recent activity within your permitted modules will appear here automatically.
              </Text>
            ) : (
              visibleActivityFeed.map(item => (
                <Flex key={item.id} gap={2.5} align="start">
                  <Box w="8px" h="8px" borderRadius="full" bg={item.color} mt={1.5} flexShrink={0} />
                  <Box flex="1">
                    <Text fontSize="xs" fontWeight="bold" color="#0f172a">{item.title}</Text>
                    <Text fontSize="11px" color="#64748b" lineClamp={2}>{item.detail}</Text>
                    <Text fontSize="10px" color="#94a3b8" fontFamily="mono">{item.time}</Text>
                  </Box>
                </Flex>
              ))
            )}
          </Stack>
        </Card.Root>
      </SimpleGrid>

      {/* Personal Delivered Payslip Viewer Modal */}
      {viewingPersonalSlip && (() => {
        const breakdown = ensurePayslipBreakdown(viewingPersonalSlip);
        const earnings = breakdown.filter(i => i.category === 'earning');
        const deductions = breakdown.filter(i => i.category === 'deduction');
        return (
          <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.65)" zIndex={1400} align="center" justify="center" p={4}>
            <Box bg="white" borderRadius="16px" maxW="520px" w="full" p={6} boxShadow="2xl" maxH="88vh" overflowY="auto">
              <Flex justify="space-between" align="center" borderBottom="2px solid #0f172a" pb={3} mb={4}>
                <Box>
                  <Heading size="md" color="#0f172a">{activeCompany.name}</Heading>
                  <Text fontSize="xs" color="#64748b">PERSONAL SALARY PAYSLIP</Text>
                </Box>
                <Badge colorPalette="green">VOUCHER #{viewingPersonalSlip.id}</Badge>
              </Flex>

              <Stack gap={2.5} fontSize="xs">
                <Flex justify="space-between"><Text color="#64748b">Employee:</Text><Text fontWeight="bold">{viewingPersonalSlip.employeeName} ({viewingPersonalSlip.employeeCode})</Text></Flex>
                <Box p={3} bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0">
                  <Text fontSize="11px" fontWeight="bold" color="#2563eb" mb={1.5}>EARNINGS &amp; ALLOWANCES</Text>
                  <Flex justify="space-between" py={0.5}><Text color="#64748b">Basic Salary</Text><Text fontWeight="semibold">{currency}{viewingPersonalSlip.basicSalary.toLocaleString()}</Text></Flex>
                  {earnings.map((item, idx) => (
                    <Flex key={idx} justify="space-between" py={0.5}>
                      <Text color="#64748b">{item.name}</Text>
                      <Text fontWeight="semibold">{currency}{item.amount.toLocaleString()}</Text>
                    </Flex>
                  ))}
                  <Flex justify="space-between" py={1} mt={1} borderTop="1px solid #e2e8f0">
                    <Text fontWeight="bold">Total Gross Pay</Text>
                    <Text fontWeight="bold">{currency}{viewingPersonalSlip.grossPay.toLocaleString()}</Text>
                  </Flex>
                </Box>

                <Box p={3} bg="#fff1f2" borderRadius="8px" border="1px solid #fecdd3">
                  <Text fontSize="11px" fontWeight="bold" color="#e11d48" mb={1.5}>DEDUCTIONS</Text>
                  {deductions.map((item, idx) => (
                    <Flex key={idx} justify="space-between" py={0.5}>
                      <Text color="#64748b">{item.name}</Text>
                      <Text fontWeight="semibold" color="#e11d48">-{currency}{item.amount.toLocaleString()}</Text>
                    </Flex>
                  ))}
                  {viewingPersonalSlip.loanDeduction > 0 && (
                    <Flex justify="space-between" py={0.5}>
                      <Text color="#64748b">Loan / Advance Recovery</Text>
                      <Text fontWeight="semibold" color="#e11d48">-{currency}{viewingPersonalSlip.loanDeduction.toLocaleString()}</Text>
                    </Flex>
                  )}
                  <Flex justify="space-between" py={1} mt={1} borderTop="1px solid #fecdd3">
                    <Text fontWeight="bold" color="#9f1239">Total Deductions</Text>
                    <Text fontWeight="bold" color="#9f1239">-{currency}{viewingPersonalSlip.totalDeductions.toLocaleString()}</Text>
                  </Flex>
                </Box>

                <Flex justify="space-between" p={3} bg="#ecfdf5" borderRadius="8px" border="1px solid #a7f3d0" align="center">
                  <Text fontWeight="bold" color="#065f46" fontSize="sm">NET TAKE-HOME PAY</Text>
                  <Text fontWeight="bold" color="#047857" fontSize="md" fontFamily="mono">{currency}{viewingPersonalSlip.netPay.toLocaleString()}</Text>
                </Flex>
              </Stack>

              <Flex justify="flex-end" mt={4}>
                <Button size="sm" variant="outline" onClick={() => setViewingPersonalSlip(null)}>Close</Button>
              </Flex>
            </Box>
          </Flex>
        );
      })()}

      {/* Self-Service Staff Loan Application & Tracking Modals */}
      <LoanApplicationModal
        isOpen={showLoanApplyModal}
        onClose={() => setShowLoanApplyModal(false)}
        allowSelectEmployee={false}
        onSubmitted={app => setViewingLoanAppId(app.id)}
      />
      <LoanApplicationDetailModal
        application={viewingLoanApp}
        onClose={() => setViewingLoanAppId(null)}
      />
    </Stack>
  );
};
