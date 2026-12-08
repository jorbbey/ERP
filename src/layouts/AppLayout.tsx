import React, { useState, useEffect, useRef } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Box, Flex, Text, Button, Badge, Stack, NativeSelect } from '@chakra-ui/react';
import { useERP } from '../context/ERPContext';
import { 
  Building2, 
  LayoutDashboard, 
  HardHat, 
  ClipboardList, 
  Boxes, 
  ShoppingCart, 
  Users, 
  Wallet, 
  Truck, 
  FileText, 
  MessageSquare, 
  Sliders, 
  ChevronLeft, 
  ChevronRight,
  ShieldAlert,
  Bell,
  Workflow,
  Scale,
  FolderKanban,
  Bot,
  Home,
  CheckCircle2,
  Search,
  Menu,
  X,
  ExternalLink,
  LogOut,
  Compass,
  BookOpen,
  HelpCircle,
  Info,
  Calculator,
  History
} from 'lucide-react';
import { FloatingAIAssistant } from '../features/assistant/components/FloatingAIAssistant';
import { EnterpriseSearchModal } from '../components/common/EnterpriseSearchModal';
import { NotificationsPopover } from '../components/common/NotificationsPopover';
import { QSCalculatorModal } from '../components/common/QSCalculatorModal';
import { InfoTooltip } from '../components/common/InfoTooltip';
import { getDefaultLandingRoute, normalizeRoleName } from '../services/rbacService';
import type { ModuleKey } from '../types';

export const AppLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [qsCalcOpen, setQsCalcOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const mainContentRef = useRef<HTMLDivElement>(null);

  // Always start every page from the very top on route changes
  useEffect(() => {
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      mainContentRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname, location.search]);

  const { 
    companies, 
    activeCompany,
    setActiveCompanyId,
    activeRole, 
    currentUser,
    currentUserName,
    effectivePermissions,
    canAccessModule,
    isPasswordRecoveryMode,
    isImpersonating,
    stopImpersonation,
    requisitions,
    inventory,
    leaves,
    salaryAdvances,
    projects,
    supabaseUser,
    authLoading,
    signOutWithSupabase
  } = useERP();

  const isSuperAdmin = Boolean(
    currentUser && normalizeRoleName(currentUser.role) === 'Super Admin'
  );
  const safeHomeRoute = getDefaultLandingRoute(activeRole, effectivePermissions);

  // Enforce authentication & recovery flow on all protected ERP routes
  useEffect(() => {
    if (isPasswordRecoveryMode) {
      navigate('/login?mode=recovery', { replace: true });
      return;
    }
    if (!authLoading && !supabaseUser) {
      navigate('/login?mode=signin', { replace: true });
    }
  }, [authLoading, supabaseUser, isPasswordRecoveryMode, navigate]);

  const pendingReqsCount = canAccessModule('requisitions')
    ? requisitions.filter(r => r.status === 'Pending Review' || (r.status as string).includes('Pending')).length
    : 0;
  const lowStockCount = canAccessModule('inventory')
    ? inventory.filter(i => i.currentStock <= i.minLevel).length
    : 0;
  const pendingHRActionsCount = (canAccessModule('hr') || canAccessModule('employees'))
    ? leaves.filter(l => l.status === 'Pending').length + salaryAdvances.filter(a => a.status === 'Pending').length
    : 0;

  // Global keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchModalOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  interface NavItem {
    path: string;
    moduleKey: ModuleKey | ModuleKey[];
    label: string;
    subtitle?: string;
    tip: string;
    icon: any;
    badge?: string;
    badgeColor?: string;
  }

  interface NavGroup {
    group: string;
    items: NavItem[];
  }

  const allNavGroups: NavGroup[] = [
    {
      group: 'Overview & Sites',
      items: [
        { path: '/dashboard', moduleKey: 'dashboard', label: 'Dashboard', subtitle: 'Role-based workspace & insights', tip: 'Dynamic role-based dashboard displaying KPIs, queues, and activity tailored to your permitted modules.', icon: LayoutDashboard },
        { 
          path: '/assistant', 
          moduleKey: 'assistant',
          label: 'ERP Assistant', 
          subtitle: 'Ask questions in plain English',
          tip: 'Query project financials, requisitions, staff rosters, and stock metrics across your ERP workspace.',
          icon: Bot,
          badge: 'AI',
          badgeColor: 'blue'
        },
        { path: '/projects', moduleKey: 'projects', label: 'Projects & Sites', subtitle: 'Active construction sites & BOQ', tip: 'Manage civil/building construction sites, BOQ & Earned Value, email RFIs, schedules, and Staff/Consultant/Property transfers.', icon: HardHat }
      ]
    },
    {
      group: 'Materials & Equipment',
      items: [
        { 
          path: '/requisitions', 
          moduleKey: 'requisitions',
          label: 'Requisition', 
          subtitle: 'Site material requests & dispatches',
          tip: 'Raise, approve, allocate from store, or convert site material requests into Purchase Orders.',
          icon: ClipboardList,
          badge: pendingReqsCount > 0 ? String(pendingReqsCount) : undefined,
          badgeColor: 'blue'
        },
        { 
          path: '/inventory', 
          moduleKey: 'inventory',
          label: 'Warehouse & Stock', 
          subtitle: 'Stock levels, allocation & dispatch',
          tip: 'Track central store & site yard stock levels, inter-warehouse transfers, receipts, and reorder thresholds.',
          icon: Boxes,
          badge: lowStockCount > 0 ? `${lowStockCount} Low` : undefined,
          badgeColor: 'red'
        },
        { path: '/procurement', moduleKey: 'procurement', label: 'Purchasing & POs', subtitle: 'Buy from vendors & log GRNs', tip: 'Manage supplier purchase orders, Goods Received Notes (GRNs), and vendor quotes linked to requisitions.', icon: ShoppingCart },
        { path: '/rmc', moduleKey: 'rmc', label: 'Concrete Batching (RMC)', subtitle: 'Mix designs, tickets & tests', tip: 'Batching plant mix designs, delivery tickets, slump/cube compressive strength testing, and dispatch logs.', icon: Truck },
        { path: '/equipment', moduleKey: 'equipment', label: 'Machinery & Fleet', subtitle: 'Excavators, trucks, fuel & repairs', tip: 'Track heavy machinery, fleet vehicles, Fuel Consumption Logs, operator assignments, and maintenance.', icon: Truck }
      ]
    },
    {
      group: 'People & Salaries',
      items: [
        { 
          path: '/hr', 
          moduleKey: 'hr',
          label: 'Staff & Team (HR)', 
          subtitle: 'Employees, clock-in, leaves & loans',
          tip: 'Manage employee records, biometric attendance, leave approvals, salary advances, and disciplinary records.',
          icon: Users,
          badge: pendingHRActionsCount > 0 ? String(pendingHRActionsCount) : undefined,
          badgeColor: 'blue'
        },
        { path: '/payroll', moduleKey: 'payroll', label: 'Salaries & Payslips', subtitle: 'Monthly payroll & staff slips', tip: 'Compute monthly Nigerian PAYE/pension/NHF deductions, approve payroll runs, and issue staff payslips.', icon: Wallet }
      ]
    },
    {
      group: 'Finance & Legal',
      items: [
        { path: '/contract-admin', moduleKey: 'contracts', label: 'Contracts & Legal (FIDIC)', subtitle: 'Client contracts, variations & claims', tip: 'Administer FIDIC Red/Yellow Book notices, variation claims, retention, and dispute timelines.', icon: FileText },
        { path: '/accounting', moduleKey: 'accounting', label: 'Money & Accounts', subtitle: 'Invoices, supplier bills & cash flow', tip: 'General ledger vouchers, client progress invoices, vendor payables, and profit & loss cashflow.', icon: Scale },
        { path: '/documents', moduleKey: 'documents', label: 'Company Files & Vault', subtitle: 'Drawings, permits & certificates', tip: 'Centralized repository for CAD drawings, statutory permits, method statements, and compliance certificates.', icon: FolderKanban }
      ]
    },
    {
      group: 'Settings & Tools',
      items: [
        { path: '/workflow', moduleKey: 'workflow', label: 'Approval Workflows', subtitle: 'Multi-level sign-off rules', tip: 'Configure multi-tier approval chains for Requisitions, Purchase Orders, Leaves, and Transfers.', icon: Workflow },
        { path: '/chat', moduleKey: 'chat', label: 'Team Live Chat', subtitle: 'Internal office & site chat', tip: 'Real-time project channels and direct messaging between site engineers, QS, and head office.', icon: MessageSquare },
        { path: '/portals', moduleKey: 'portals', label: 'Role Portals Hub', subtitle: 'Engineer & storekeeper views', tip: 'Quick-action workspaces tailored for Site Engineers, Storekeepers, HR Managers, and Accountants.', icon: Compass },
        { path: '/audit-logs', moduleKey: ['audit_logs', 'settings'], label: 'Audit Logs', subtitle: 'Compliance & activity trail', tip: 'Dedicated compliance audit trail capturing business transactions, approvals, payroll edits, and access changes.', icon: History },
        { path: '/settings', moduleKey: ['settings', 'users', 'roles'], label: 'ERP Settings', subtitle: 'Company config, users & access', tip: 'Central company properties, business policies, staff access management, and platform controls.', icon: Sliders }
      ]
    }
  ];

  // Dynamically filter visible sidebar modules by authenticated RBAC permissions
  const navGroups: NavGroup[] = allNavGroups
    .map(g => ({
      ...g,
      items: g.items.filter(item => {
        const keys = Array.isArray(item.moduleKey) ? item.moduleKey : [item.moduleKey];
        return keys.some(k => canAccessModule(k));
      })
    }))
    .filter(g => g.items.length > 0);

  // Helper for current page title
  const allNavItems = navGroups.flatMap(g => g.items);
  const currentNav = allNavItems.find(i => 
    location.pathname === i.path || (i.path !== '/' && location.pathname.startsWith(i.path + '/'))
  );
  const currentTitle = currentNav?.label || 'Overview';

  if (authLoading) {
    return (
      <Box minH="100vh" display="flex" alignItems="center" justifyContent="center" bg="#f8fafc">
        <Flex direction="column" align="center" gap={3}>
          <Box 
            w="48px" 
            h="48px" 
            borderRadius="12px" 
            bg="#2563eb" 
            color="white" 
            display="flex" 
            alignItems="center" 
            justifyContent="center"
            boxShadow="0 4px 12px rgba(37,99,235,0.25)"
          >
            <Building2 size={24} />
          </Box>
          <Text fontSize="sm" color="#64748b" fontWeight="medium">
            Verifying account credentials...
          </Text>
        </Flex>
      </Box>
    );
  }

  if (!supabaseUser) {
    return null;
  }

  return (
    <Box h="100vh" overflow="hidden" bg="#f8fafc" display="flex" flexDirection="column" color="#0f172a">
      {/* Light Enterprise Topbar */}
      <Box 
        as="header" 
        flexShrink={0}
        zIndex="100" 
        bg="#ffffff" 
        color="#0f172a" 
        px={{ base: 3, md: 5 }} 
        py={2.5}
        boxShadow="0 1px 3px 0 rgba(0, 0, 0, 0.05)"
        borderBottom="1px solid #e2e8f0"
      >
        <Flex align="center" justify="space-between" gap={3}>
          {/* Left: Mobile Toggle & Company Brand */}
          <Flex align="center" gap={{ base: 2, sm: 3 }}>
            {/* Mobile Hamburger Menu (STRICTLY HIDDEN ON DESKTOP) */}
            <Box 
              as="button"
              className="app-mobile-menu-toggle md:hidden"
              display={{ base: 'flex', md: 'none' }}
              p={1.5}
              borderRadius="6px"
              color="#64748b"
              _hover={{ bg: '#f1f5f9', color: '#0f172a' }}
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open Navigation Menu"
            >
              <Menu size={20} />
            </Box>

            <Box 
              w="36px" 
              h="36px" 
              borderRadius="10px" 
              display="flex" 
              alignItems="center" 
              justifyContent="center" 
              bg="#2563eb"
              color="white"
              boxShadow="0 2px 6px rgba(37, 99, 235, 0.2)"
              flexShrink={0}
              cursor="pointer"
              onClick={() => navigate(safeHomeRoute)}
            >
              <Building2 size={19} />
            </Box>
            <Box minW="0">
              <Flex align="center" gap={1.5}>
                <Text fontWeight="bold" fontSize="sm" lineHeight="shorter" color="#0f172a" truncate maxW={{ base: '120px', sm: '180px', md: '260px', lg: 'none' }}>
                  {activeCompany.name}
                </Text>
                <Badge size="xs" colorPalette="blue" variant="subtle" fontSize="10px" flexShrink={0}>
                  {activeCompany.code}
                </Badge>
                {isSuperAdmin && companies.length > 1 && (
                  <NativeSelect.Root size="xs" ml={1} display={{ base: 'none', lg: 'block' }}>
                    <NativeSelect.Field
                      aria-label="Switch Company Workspace"
                      value={activeCompany.id}
                      onChange={e => setActiveCompanyId(Number(e.target.value))}
                      bg="#eff6ff"
                      color="#1d4ed8"
                      borderColor="#bfdbfe"
                      fontSize="11px"
                      fontWeight="semibold"
                      maxW="180px"
                    >
                      {companies.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                )}
              </Flex>
              <Text fontSize="11px" color="#64748b" mt="1px" display={{ base: 'none', sm: 'block' }}>
                {activeRole} Workspace
              </Text>
            </Box>

            {/* Active Project Quick Switcher (only shown if user has projects access) */}
            {canAccessModule('projects') && (
              <Box ml={2} pl={3} borderLeft="1px solid #e2e8f0" display={{ base: 'none', xl: 'block' }}>
                <Flex align="center" gap={1.5}>
                  <HardHat size={14} color="#475569" />
                  <NativeSelect.Root size="xs">
                    <NativeSelect.Field 
                      aria-label="Active Construction Project Workspace"
                      value={location.pathname.startsWith('/projects/') ? location.pathname.split('/')[2] : ''}
                      onChange={(e) => {
                        if (e.target.value) {
                          navigate(`/projects/${e.target.value}`);
                        }
                      }}
                      bg="#f8fafc" 
                      color="#0f172a" 
                      borderColor="#cbd5e1"
                      fontSize="xs"
                      cursor="pointer"
                      px={2}
                      py={1}
                      fontWeight="semibold"
                      maxW="220px"
                    >
                      <option value="">Project: Select Workspace...</option>
                      {projects.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.projectNumber}: {p.name}
                        </option>
                      ))}
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Flex>
              </Box>
            )}
          </Flex>

          {/* Middle: Universal Search Bar Trigger */}
          <Box display={{ base: 'none', md: 'block' }} flex="1" maxW="360px" mx={2}>
            <Button
              variant="outline"
              size="xs"
              w="100%"
              justifyContent="space-between"
              bg="#f8fafc"
              borderColor="#e2e8f0"
              color="#64748b"
              _hover={{ borderColor: '#94a3b8', bg: '#ffffff', color: '#0f172a' }}
              onClick={() => setSearchModalOpen(true)}
              px={3}
              h="32px"
              borderRadius="8px"
            >
              <Flex align="center" gap={2}>
                <Search size={14} color="#64748b" />
                <Text fontSize="xs" fontWeight="normal">Quick Search ERP...</Text>
              </Flex>
              <Badge size="xs" variant="subtle" color="#64748b" fontSize="10px" px={1.5} py={0.5} borderRadius="4px">
                Ctrl+K
              </Badge>
            </Button>
          </Box>

          {/* Right Controls: Impersonation, Role Switcher, Search (mobile), Notifications, Profile */}
          <Flex align="center" gap={2}>

            {/* Mobile Search Button */}
            <Box 
              as="button"
              display={{ base: 'flex', md: 'none' }}
              p={2}
              borderRadius="8px"
              color="#64748b"
              _hover={{ bg: '#f1f5f9', color: '#0f172a' }}
              onClick={() => setSearchModalOpen(true)}
              aria-label="Search ERP"
            >
              <Search size={18} />
            </Box>

            {/* Impersonation Stop Alert */}
            {isImpersonating && (
              <Button 
                size="xs" 
                bg="#0f172a"
                color="white"
                _hover={{ bg: '#1e293b' }}
                onClick={stopImpersonation}
                fontWeight="bold"
              >
                Return to Admin
              </Button>
            )}

            {/* QS Calculator Quick Launch Button */}
            <InfoTooltip label="Open the static Quantity Surveying (QS) Calculator for Concrete, Blockwork, Rebar & Excavation takeoffs." placement="bottom">
              <Button
                size="xs"
                variant="outline"
                borderColor="#cbd5e1"
                bg="#ffffff"
                color="#0f172a"
                _hover={{ bg: '#f8fafc', borderColor: '#94a3b8' }}
                onClick={() => setQsCalcOpen(true)}
                px={{ base: 2, sm: 2.5 }}
              >
                <Calculator size={14} />
                <Text fontSize="11px" fontWeight="semibold" display={{ base: 'none', sm: 'inline' }}>
                  QS Calculator
                </Text>
              </Button>
            </InfoTooltip>

            {/* ERP Assistant Topbar Trigger (moved out of bottom-right to avoid obstructing content) */}
            {canAccessModule('assistant') && (
              <InfoTooltip label="Open the ERP Assistant to query projects, stock, requisitions, and payroll." placement="bottom">
                <Button
                  size="xs"
                  variant={assistantOpen ? 'solid' : 'outline'}
                  borderColor={assistantOpen ? '#2563eb' : '#cbd5e1'}
                  bg={assistantOpen ? '#2563eb' : '#ffffff'}
                  color={assistantOpen ? '#ffffff' : '#0f172a'}
                  _hover={{
                    bg: assistantOpen ? '#1d4ed8' : '#f8fafc',
                    borderColor: assistantOpen ? '#1d4ed8' : '#94a3b8'
                  }}
                  onClick={() => setAssistantOpen((prev) => !prev)}
                  px={{ base: 2, sm: 2.5 }}
                >
                  <Bot size={14} />
                  <Text fontSize="11px" fontWeight="semibold" display={{ base: 'none', sm: 'inline' }}>
                    ERP Assistant
                  </Text>
                </Button>
              </InfoTooltip>
            )}

            {/* Notifications Alert Bell */}
            <InfoTooltip label="View operational alerts for pending Requisitions, low Warehouse stock, and approvals." placement="bottom">
              <Box 
                position="relative" 
                cursor="pointer" 
                p={2} 
                borderRadius="8px" 
                color="#64748b"
                _hover={{ bg: '#f1f5f9', color: '#0f172a' }}
                onClick={() => setNotificationsOpen(true)}
                aria-label="Notifications"
              >
                <Bell size={18} />
                {(pendingReqsCount > 0 || lowStockCount > 0) && (
                  <Box 
                    position="absolute" 
                    top="2px" 
                    right="2px" 
                    bg="#2563eb" 
                    color="white" 
                    fontSize="10px" 
                    fontWeight="bold"
                    w="16px" 
                    h="16px" 
                    borderRadius="full" 
                    display="flex" 
                    alignItems="center" 
                    justifyContent="center"
                    boxShadow="0 1px 3px rgba(0,0,0,0.15)"
                  >
                    {pendingReqsCount + (lowStockCount > 0 ? 1 : 0)}
                  </Box>
                )}
              </Box>
            </InfoTooltip>

            {/* Public Landing Site Link */}
            <InfoTooltip label="Preview the public company landing portal and overview." placement="bottom">
              <Button
                size="xs"
                variant="outline"
                borderColor="#e2e8f0"
                color="#475569"
                _hover={{ color: '#0f172a', bg: '#f1f5f9', borderColor: '#cbd5e1' }}
                display={{ base: 'none', lg: 'inline-flex' }}
                onClick={() => navigate('/landing')}
              >
                Public Site
              </Button>
            </InfoTooltip>

            {/* User Profile Capsule */}
            <Flex align="center" gap={2} pl={2} borderLeft="1px solid #e2e8f0">
              <Box 
                w="32px" 
                h="32px" 
                borderRadius="full" 
                bg="#2563eb" 
                color="white" 
                display="flex" 
                alignItems="center" 
                justifyContent="center" 
                fontWeight="bold" 
                fontSize="xs"
                boxShadow="0 1px 3px rgba(37,99,235,0.2)"
              >
                {currentUserName.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </Box>
              <Box display={{ base: 'none', xl: 'block' }}>
                <Text fontSize="xs" fontWeight="semibold" color="#0f172a" lineHeight="1.1">
                  {currentUserName}
                </Text>
                <Text fontSize="10px" color="#64748b">
                  {supabaseUser?.email || activeRole}
                </Text>
              </Box>

              <Button
                size="xs"
                variant="ghost"
                color="#64748b"
                _hover={{ bg: '#fef2f2', color: '#b91c1c' }}
                onClick={async () => {
                  await signOutWithSupabase();
                  navigate('/login');
                }}
                title="Sign out of ERP account"
                px={2}
                h="28px"
              >
                <LogOut size={14} style={{ marginRight: '4px' }} />
                <Text fontSize="11px" display={{ base: 'none', lg: 'inline' }}>Sign Out</Text>
              </Button>
            </Flex>
          </Flex>
        </Flex>
      </Box>

      {/* Main Layout Area */}
      <Flex flex="1" minH="0" overflow="hidden" minW="0" w="100%">
        {/* Desktop Light Enterprise Sidebar */}
        <Box 
          as="aside" 
          w={collapsed ? '68px' : '255px'} 
          h="100%"
          bg="#ffffff" 
          border="none"
          borderRight="none"
          transition="width 0.2s cubic-bezier(0.4, 0, 0.2, 1)"
          display={{ base: 'none', md: 'flex' }}
          flexDirection="column"
          flexShrink={0}
          overflow="hidden"
        >
          {/* Collapse Header */}
          <Flex 
            align="center" 
            justify={collapsed ? "center" : "space-between"} 
            px={3.5} 
            py={2.5} 
            borderBottom="1px solid #f1f5f9"
          >
            {!collapsed && (
              <Text fontSize="10px" fontWeight="bold" textTransform="uppercase" color="#94a3b8" letterSpacing="0.06em">
                Navigation Modules
              </Text>
            )}
            <Box 
              as="button" 
              onClick={() => setCollapsed(!collapsed)} 
              p={1.5} 
              borderRadius="6px" 
              color="#64748b" 
              _hover={{ bg: '#f1f5f9', color: '#0f172a' }}
              cursor="pointer"
              title={collapsed ? "Expand navigation" : "Collapse navigation"}
            >
              {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            </Box>
          </Flex>

          {/* Navigation Groups List */}
          <Box flex="1" overflowY="auto" className="scrollbar-none" px={2} py={3}>
            <Stack gap={4}>
              {navGroups.map((group, gIdx) => (
                <Box key={gIdx}>
                  {!collapsed && (
                    <Text 
                      fontSize="10px" 
                      fontWeight="bold" 
                      textTransform="uppercase" 
                      color="#94a3b8" 
                      letterSpacing="0.05em" 
                      px={3} 
                      mb={1.5}
                    >
                      {group.group}
                    </Text>
                  )}

                  <Stack gap={0.5}>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path + '/'));
                      return (
                        <InfoTooltip key={item.path} label={item.tip} placement="right" fullWidth>
                          <Box
                            as="button"
                            onClick={() => navigate(item.path)}
                            display="flex"
                            alignItems="center"
                            gap={2.5}
                            w="100%"
                            px={3}
                            py={2}
                            borderRadius="8px"
                            fontSize="xs"
                            fontWeight={isActive ? "bold" : "medium"}
                            color={isActive ? "#1d4ed8" : "#475569"}
                            bg={isActive ? "#eff6ff" : "transparent"}
                            _hover={{ 
                              bg: isActive ? "#eff6ff" : "#f8fafc", 
                              color: isActive ? "#1d4ed8" : "#0f172a" 
                            }}
                            transition="all 0.15s ease"
                            textAlign="left"
                            cursor="pointer"
                          >
                            <Icon size={16} style={{ flexShrink: 0, color: isActive ? '#2563eb' : '#64748b' }} />
                            {!collapsed && (
                              <Flex justify="space-between" align="center" flex="1" overflow="hidden">
                                <Box minW="0" pr={1}>
                                  <Text truncate fontWeight={isActive ? "bold" : "medium"}>{item.label}</Text>
                                  {item.subtitle && (
                                    <Text fontSize="10px" color={isActive ? "#2563eb" : "#94a3b8"} truncate fontWeight="normal">
                                      {item.subtitle}
                                    </Text>
                                  )}
                                </Box>
                                {item.badge && (
                                  <Badge 
                                    size="xs" 
                                    colorPalette={item.badgeColor as any} 
                                    variant="solid" 
                                    fontSize="9px" 
                                    px={1.5}
                                    flexShrink={0}
                                    ml={1.5}
                                  >
                                    {item.badge}
                                  </Badge>
                                )}
                              </Flex>
                            )}
                          </Box>
                        </InfoTooltip>
                      );
                    })}
                  </Stack>
                </Box>
              ))}
            </Stack>
          </Box>
        </Box>

        {/* Mobile Slide-Over Drawer Navigation */}
        {mobileNavOpen && (
          <Box
            position="fixed"
            top="0"
            left="0"
            right="0"
            bottom="0"
            bg="rgba(15, 23, 42, 0.45)"
            backdropFilter="blur(2px)"
            zIndex="200"
            onClick={() => setMobileNavOpen(false)}
          >
            <Box
              w="280px"
              maxW="85vw"
              h="100%"
              bg="#ffffff"
              boxShadow="0 25px 50px -12px rgba(0, 0, 0, 0.25)"
              display="flex"
              flexDirection="column"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drawer Top */}
              <Flex justify="space-between" align="center" p={4} borderBottom="1px solid #e2e8f0">
                <Flex align="center" gap={2}>
                  <Box w="30px" h="30px" borderRadius="8px" bg="#2563eb" color="white" display="flex" alignItems="center" justifyContent="center">
                    <Building2 size={16} />
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#0f172a">{activeCompany.name}</Text>
                    <Text fontSize="10px" color="#64748b">Navigation Menu</Text>
                  </Box>
                </Flex>
                <Box as="button" onClick={() => setMobileNavOpen(false)} p={1} color="#64748b">
                  <X size={18} />
                </Box>
              </Flex>

              {/* Navigation list */}
              <Box flex="1" overflowY="auto" p={3}>
                <Stack gap={4}>
                  {navGroups.map((group, gIdx) => (
                    <Box key={gIdx}>
                      <Text fontSize="10px" fontWeight="bold" textTransform="uppercase" color="#94a3b8" px={2} mb={1}>
                        {group.group}
                      </Text>
                      <Stack gap={1}>
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path + '/'));
                          return (
                            <Box
                              key={item.path}
                              as="button"
                              onClick={() => {
                                navigate(item.path);
                                setMobileNavOpen(false);
                              }}
                              display="flex"
                              alignItems="center"
                              justifyContent="space-between"
                              w="100%"
                              px={3}
                              py={2.5}
                              borderRadius="8px"
                              fontSize="xs"
                              fontWeight={isActive ? "bold" : "medium"}
                              color={isActive ? "#1d4ed8" : "#475569"}
                              bg={isActive ? "#eff6ff" : "transparent"}
                            >
                              <Flex align="center" gap={2.5} minW="0" pr={2}>
                                <Icon size={16} color={isActive ? '#2563eb' : '#64748b'} style={{ flexShrink: 0 }} />
                                <Box textAlign="left" minW="0">
                                  <Text truncate fontWeight={isActive ? "bold" : "medium"}>{item.label}</Text>
                                  {item.subtitle && (
                                    <Text fontSize="10px" color={isActive ? "#2563eb" : "#94a3b8"} truncate fontWeight="normal">
                                      {item.subtitle}
                                    </Text>
                                  )}
                                </Box>
                              </Flex>
                              {item.badge && (
                                <Badge size="xs" colorPalette={item.badgeColor as any} variant="solid">
                                  {item.badge}
                                </Badge>
                              )}
                            </Box>
                          );
                        })}
                      </Stack>
                    </Box>
                  ))}
                </Stack>
              </Box>

              {/* Drawer Bottom */}
              <Box p={3} borderTop="1px solid #e2e8f0" bg="#f8fafc">
                <Button 
                  size="xs" 
                  w="100%" 
                  variant="outline" 
                  borderColor="#cbd5e1" 
                  onClick={() => {
                    navigate('/landing');
                    setMobileNavOpen(false);
                  }}
                >
                  Visit Public Landing Page <ExternalLink size={12} style={{ marginLeft: '4px' }} />
                </Button>
              </Box>
            </Box>
          </Box>
        )}

        {/* Content Area */}
        <Box ref={mainContentRef} as="main" flex="1" h="100%" minW="0" overflowY="auto" overflowX="hidden" p={{ base: 2.5, sm: 4, md: 5, lg: 6 }} bg="#f8fafc" w="100%">
          <Box maxW="1520px" mx="auto" w="100%" minW="0">
            {/* Elegant Breadcrumb Header */}
            <Flex align="center" justify="space-between" mb={4} pb={2.5} borderBottom="1px solid #e2e8f0" flexWrap="wrap" gap={2}>
              <Flex align="center" gap={2} fontSize="xs" color="#64748b" flexWrap="wrap">
                <Box as="button" onClick={() => navigate(safeHomeRoute)} display="flex" alignItems="center" _hover={{ color: '#0f172a' }}>
                  <Home size={14} style={{ marginRight: '4px' }} />
                  ERP
                </Box>
                <Text color="#cbd5e1">/</Text>
                <Text color="#0f172a" fontWeight="semibold">
                  {currentTitle}
                </Text>
                {currentNav?.subtitle && (
                  <Badge size="xs" colorPalette="gray" variant="subtle" display={{ base: 'none', md: 'inline-flex' }} fontSize="10px">
                    {currentNav.subtitle}
                  </Badge>
                )}
              </Flex>
            </Flex>

            {/* Active Route Content */}
            <Outlet />
          </Box>
        </Box>
      </Flex>

      {/* ERP Assistant Drawer Panel (launched from Topbar, RBAC-gated) */}
      {canAccessModule('assistant') && (
        <FloatingAIAssistant
          isOpen={assistantOpen}
          onClose={() => setAssistantOpen(false)}
          hideFloatingTrigger
        />
      )}

      {/* Enterprise Search & Command Palette Modal */}
      <EnterpriseSearchModal 
        isOpen={searchModalOpen} 
        onClose={() => setSearchModalOpen(false)} 
      />

      {/* Operations Notifications Popover */}
      <NotificationsPopover 
        isOpen={notificationsOpen} 
        onClose={() => setNotificationsOpen(false)} 
      />

      {/* Global Static QS Calculator Modal */}
      <QSCalculatorModal
        isOpen={qsCalcOpen}
        onClose={() => setQsCalcOpen(false)}
        currency={activeCompany?.currency || '₦'}
      />
    </Box>
  );
};
