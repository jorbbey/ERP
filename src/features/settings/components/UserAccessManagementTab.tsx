import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Flex,
  Heading,
  Text,
  Button,
  Input,
  VStack,
  HStack,
  Badge,
  Icon,
  SimpleGrid,
  Separator,
} from '@chakra-ui/react';
import {
  Users,
  UserPlus,
  ShieldCheck,
  KeyRound,
  Mail,
  Search,
  Sliders,
  Ban,
  Power,
  X,
  Check,
  Building2,
  Clock,
  Activity,
  RefreshCw,
  RotateCcw,
  Lock,
  CheckCircle2,
  XCircle,
  LogOut as LogOutIcon
} from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import {
  ERP_MODULES,
  ALL_USER_ROLES,
  DEFAULT_ROLE_DEFINITIONS,
  canAssignRole,
  canEditRoleMatrix,
  canManageUserRecord,
  normalizeRoleName,
  resolveRolePermissions,
  resolveEffectivePermissions,
} from '../../../services/rbacService';
import type { ModuleActionPermissions, ModuleKey, User, UserRole } from '../../../types';

const ACTION_KEYS: Array<{ key: keyof ModuleActionPermissions; label: string }> = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'delete', label: 'Delete' },
  { key: 'approve', label: 'Approve' },
  { key: 'export', label: 'Export' },
  { key: 'manage', label: 'Manage' },
];

interface UserAccessManagementTabProps {
  initialSubView?: 'users' | 'roles' | 'logins';
}

export const UserAccessManagementTab: React.FC<UserAccessManagementTabProps> = ({
  initialSubView = 'users'
}) => {
  const {
    users,
    employees,
    companies,
    activeCompany,
    roles,
    modulePermissions,
    effectivePermissions,
    currentUser,
    activeRole,
    canPerform,
    createOrLinkUserAccount,
    updateUserRoleAndStatus,
    saveUserModulePermissions,
    resetUserModulePermissions,
    sendPasswordResetEmail,
    updateRoleDefinition,
    authLogs,
    refreshAuthLogs
  } = useERP();

  const realRole = currentUser ? normalizeRoleName(currentUser.role) : activeRole;
  const isSuperAdmin = realRole === 'Super Admin';
  const canEditRoles = isSuperAdmin || canEditRoleMatrix(realRole, effectivePermissions);
  const canCreateUsers = isSuperAdmin || canPerform('users', 'create');
  const canEditUsers = isSuperAdmin || canPerform('users', 'edit');

  const [subView, setSubView] = useState<'users' | 'roles' | 'logins'>(() =>
    initialSubView === 'logins' && !isSuperAdmin ? 'users' : initialSubView
  );

  useEffect(() => {
    if (initialSubView === 'logins' && !isSuperAdmin) {
      setSubView('users');
    } else {
      setSubView(initialSubView);
    }
  }, [initialSubView, isSuperAdmin]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'locked'>('all');

  // Login Activity Filters (Super Admin)
  const [loginSearch, setLoginSearch] = useState('');
  const [loginUserFilter, setLoginUserFilter] = useState<string>('all');
  const [loginEventFilter, setLoginEventFilter] = useState<string>('all');
  const [loginDateFrom, setLoginDateFrom] = useState('');
  const [loginDateTo, setLoginDateTo] = useState('');
  const [refreshingLogins, setRefreshingLogins] = useState(false);

  // Provision / Create User Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
  const [formCompanyId, setFormCompanyId] = useState<number>(activeCompany.id);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('Staff');
  const [formPassword, setFormPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Granular Module Permission Modal State
  const [permTargetUser, setPermTargetUser] = useState<User | null>(null);
  const [permDraft, setPermDraft] = useState<Record<string, ModuleActionPermissions>>({});

  // Role Template Editor State (Super Admin)
  const [selectedRoleId, setSelectedRoleId] = useState<number>(() => roles[1]?.id || roles[0]?.id || 1);
  const [feedback, setFeedback] = useState<{ title: string; description?: string; type: 'success' | 'error' | 'warning' | 'info' } | null>(null);

  const notify = (msg: { title: string; description?: string; type: 'success' | 'error' | 'warning' | 'info' }) => {
    setFeedback(msg);
  };

  const assignableRoles = useMemo(
    () => ALL_USER_ROLES.filter(r => canAssignRole(realRole, r)),
    [realRole]
  );

  const assignableModules = useMemo(
    () =>
      ERP_MODULES.filter(m => {
        if (m.superAdminOnly && !isSuperAdmin) return false;
        return true;
      }),
    [isSuperAdmin]
  );

  const unlinkedEmployees = useMemo(() => {
    const linkedIds = new Set(users.map(u => u.employeeId).filter(Boolean));
    return employees.filter(e => {
      if (e.status === 'Archived' || e.status === 'Terminated') return false;
      if (linkedIds.has(e.id)) return false;
      if (!isSuperAdmin && e.companyId && Number(e.companyId) !== Number(activeCompany.id)) return false;
      return true;
    });
  }, [employees, users, isSuperAdmin, activeCompany.id]);

  // Compute latest successful login timestamp per user (combining user.lastLogin & authLogs)
  const lastLoginByEmail = useMemo(() => {
    const map = new Map<string, string>();
    authLogs.forEach(log => {
      if (log.eventType === 'successful_login' && log.userEmail && log.timestamp) {
        const key = log.userEmail.toLowerCase();
        const existing = map.get(key);
        if (!existing || String(log.timestamp) > existing) {
          map.set(key, String(log.timestamp));
        }
      }
    });
    return map;
  }, [authLogs]);

  const formatTimestamp = (ts?: string) => {
    if (!ts) return 'Never signed in';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return ts;
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      if (!isSuperAdmin && Number(u.companyId) !== Number(activeCompany.id)) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, isSuperAdmin, activeCompany.id, statusFilter, searchQuery]);

  // Filtered Login Activity (Super Admin)
  const filteredLoginLogs = useMemo(() => {
    const q = loginSearch.trim().toLowerCase();
    return authLogs.filter(log => {
      if (loginUserFilter !== 'all') {
        const emailLower = (log.userEmail || '').toLowerCase();
        if (emailLower !== loginUserFilter.toLowerCase()) return false;
      }
      if (loginEventFilter !== 'all' && log.eventType !== loginEventFilter) return false;
      const datePart = String(log.timestamp || '').slice(0, 10);
      if (loginDateFrom && datePart && datePart < loginDateFrom) return false;
      if (loginDateTo && datePart && datePart > loginDateTo) return false;
      if (q) {
        const hay = `${log.userName || ''} ${log.userEmail || ''} ${log.userRole || ''} ${log.deviceInfo || ''} ${log.ipAddress || ''} ${log.notes || ''} ${log.failureReason || ''} ${log.sessionId || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [authLogs, loginUserFilter, loginEventFilter, loginDateFrom, loginDateTo, loginSearch]);

  const loginStats = useMemo(() => {
    const successful = authLogs.filter(l => l.eventType === 'successful_login').length;
    const failed = authLogs.filter(l => l.eventType === 'failed_login').length;
    const logouts = authLogs.filter(l => ['logout', 'session_expired', 'admin_terminated'].includes(l.eventType)).length;
    return { total: authLogs.length, successful, failed, logouts };
  }, [authLogs]);

  const uniqueLoginUsers = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach(u => {
      if (u.email) map.set(u.email.toLowerCase(), `${u.name} (${u.email})`);
    });
    authLogs.forEach(l => {
      if (l.userEmail && !map.has(l.userEmail.toLowerCase())) {
        map.set(l.userEmail.toLowerCase(), l.userName ? `${l.userName} (${l.userEmail})` : l.userEmail);
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [users, authLogs]);

  const handleSelectEmployee = (empIdStr: string) => {
    setSelectedEmployeeId(empIdStr);
    if (!empIdStr) return;
    const emp = employees.find(e => String(e.id) === empIdStr);
    if (emp) {
      setFormName(emp.name);
      setFormEmail(emp.loginEmail || emp.email || '');
      const normalized = normalizeRoleName(emp.role);
      setFormRole(canAssignRole(realRole, normalized) ? normalized : 'Staff');
      setFormCompanyId(emp.companyId || activeCompany.id);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim()) {
      notify({ title: 'Name and corporate email are required.', type: 'warning' });
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await createOrLinkUserAccount({
        employeeId: selectedEmployeeId ? Number(selectedEmployeeId) : undefined,
        companyId: isSuperAdmin ? formCompanyId : activeCompany.id,
        name: formName.trim(),
        email: formEmail.trim().toLowerCase(),
        role: formRole,
        password: formPassword.trim() || undefined,
        status: 'active',
      });
      if (!res.success) {
        notify({ title: 'Account Provisioning Failed', description: res.error, type: 'error' });
      } else {
        notify({
          title: 'User Account Provisioned',
          description: formPassword.trim()
            ? `${formName} can now sign in with their credentials.`
            : `${formName} provisioned and password setup email dispatched.`,
          type: 'success',
        });
        setShowCreateModal(false);
        setSelectedEmployeeId('');
        setFormName('');
        setFormEmail('');
        setFormPassword('');
        setFormRole('Staff');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const openPermEditor = (user: User) => {
    const resolved = resolveEffectivePermissions(user, roles, modulePermissions);
    setPermDraft(JSON.parse(JSON.stringify(resolved)));
    setPermTargetUser(user);
  };

  const toggleModuleGrant = (modKey: ModuleKey) => {
    setPermDraft(prev => {
      const cur = prev[modKey] || { view: false };
      const currentlyGranted = Boolean(cur.view || cur.manage);
      if (currentlyGranted) {
        return {
          ...prev,
          [modKey]: { view: false, create: false, edit: false, delete: false, approve: false, export: false, manage: false }
        };
      }
      return {
        ...prev,
        [modKey]: { view: true, create: true, edit: true, delete: false, approve: false, export: true, manage: false }
      };
    });
  };

  const togglePermAction = (modKey: ModuleKey, actionKey: keyof ModuleActionPermissions) => {
    setPermDraft(prev => {
      const cur = prev[modKey] || { view: false, create: false, edit: false, delete: false, approve: false, export: false, manage: false };
      const nextVal = !cur[actionKey];
      const next: ModuleActionPermissions = { ...cur, [actionKey]: nextVal };
      if (actionKey !== 'view' && nextVal) {
        next.view = true;
      }
      if (actionKey === 'view' && !nextVal) {
        next.create = false;
        next.edit = false;
        next.delete = false;
        next.approve = false;
        next.export = false;
        next.manage = false;
      }
      if (actionKey === 'manage' && nextVal) {
        next.view = true;
        next.create = true;
        next.edit = true;
        next.delete = true;
        next.approve = true;
        next.export = true;
      }
      return { ...prev, [modKey]: next };
    });
  };

  const handleGrantAllDraft = () => {
    const next: Record<string, ModuleActionPermissions> = {};
    assignableModules.forEach(mod => {
      next[mod.key] = { view: true, create: true, edit: true, delete: false, approve: true, export: true, manage: false };
    });
    setPermDraft(next);
  };

  const handleRevokeAllDraft = () => {
    const next: Record<string, ModuleActionPermissions> = {};
    assignableModules.forEach(mod => {
      next[mod.key] = {
        view: mod.key === 'dashboard',
        create: false,
        edit: false,
        delete: false,
        approve: false,
        export: false,
        manage: false
      };
    });
    setPermDraft(next);
  };

  const handleResetToRoleDefaults = () => {
    if (!permTargetUser) return;
    const res = resetUserModulePermissions(permTargetUser.id);
    if (!res.success) {
      notify({ title: 'Reset Failed', description: res.error, type: 'error' });
    } else {
      const baseline = resolveRolePermissions(permTargetUser.role, roles);
      setPermDraft(JSON.parse(JSON.stringify(baseline)));
      notify({
        title: 'Permissions Reset to Role Defaults',
        description: `${permTargetUser.name} now inherits standard ${permTargetUser.role} module permissions.`,
        type: 'info'
      });
    }
  };

  const handleSavePermMatrix = () => {
    if (!permTargetUser) return;
    const entries = assignableModules.map(mod => {
      const actions = permDraft[mod.key] || { view: false };
      return {
        moduleKey: mod.key,
        hasAccess: Boolean(actions.view || actions.manage),
        actions,
      };
    });
    const res = saveUserModulePermissions(permTargetUser.id, entries);
    if (!res.success) {
      notify({ title: 'Update Failed', description: res.error, type: 'error' });
    } else {
      notify({
        title: 'Permissions Updated',
        description: `Module access changes saved for ${permTargetUser.name} and applied immediately across navigation and routes.`,
        type: 'success',
      });
      setPermTargetUser(null);
    }
  };

  const handleRefreshLoginLogs = async () => {
    setRefreshingLogins(true);
    try {
      await refreshAuthLogs();
    } finally {
      setRefreshingLogins(false);
    }
  };

  const selectedRoleTemplate = roles.find(r => r.id === selectedRoleId) || roles[0];
  const selectedRolePerms = useMemo(
    () => (selectedRoleTemplate ? resolveRolePermissions(selectedRoleTemplate.name, roles) : {}),
    [selectedRoleTemplate, roles]
  );

  const toggleRoleTemplateAction = (modKey: ModuleKey, actionKey: keyof ModuleActionPermissions) => {
    if (!canEditRoles || !selectedRoleTemplate || normalizeRoleName(selectedRoleTemplate.name) === 'Super Admin') return;
    if (!isSuperAdmin && (modKey === 'portals' || modKey === 'roles')) return;
    const current = selectedRolePerms[modKey] || { view: false };
    const nextVal = !current[actionKey];
    const nextActions: ModuleActionPermissions = { ...current, [actionKey]: nextVal };
    if (actionKey !== 'view' && nextVal) nextActions.view = true;
    if (actionKey === 'view' && !nextVal) {
      nextActions.create = false;
      nextActions.edit = false;
      nextActions.delete = false;
      nextActions.approve = false;
      nextActions.export = false;
      nextActions.manage = false;
    }
    if (actionKey === 'manage' && nextVal) {
      nextActions.view = true;
      nextActions.create = true;
      nextActions.edit = true;
      nextActions.delete = true;
      nextActions.approve = true;
      nextActions.export = true;
    }

    const updatedPermissions = { ...selectedRolePerms, [modKey]: nextActions };
    const updatedKeys = Object.entries(updatedPermissions)
      .filter(([, p]) => p.view || p.manage)
      .map(([k]) => k);

    const res = updateRoleDefinition(selectedRoleTemplate.id, {
      permissions: updatedPermissions,
      moduleKeys: updatedKeys,
    });
    if (!res.success) {
      notify({ title: 'Role Update Rejected', description: res.error, type: 'error' });
    } else {
      notify({
        title: 'Role Access Updated',
        description: `Updated ${selectedRoleTemplate.name} permissions immediately.`,
        type: 'success',
      });
    }
  };

  const handleResetSelectedRoleDefaults = () => {
    if (!canEditRoles || !selectedRoleTemplate || normalizeRoleName(selectedRoleTemplate.name) === 'Super Admin') return;
    const normalized = normalizeRoleName(selectedRoleTemplate.name);
    const defaultDef = DEFAULT_ROLE_DEFINITIONS.find(r => r.name === normalized);
    if (!defaultDef) return;
    const res = updateRoleDefinition(selectedRoleTemplate.id, {
      moduleKeys: [...defaultDef.moduleKeys],
      permissions: JSON.parse(JSON.stringify(defaultDef.permissions)),
    });
    if (!res.success) {
      notify({ title: 'Reset Failed', description: res.error, type: 'error' });
    } else {
      notify({
        title: 'Role Reset to Defaults',
        description: `${selectedRoleTemplate.name} restored to baseline policy permissions.`,
        type: 'info',
      });
    }
  };

  const eventLabel = (evt: string) => {
    switch (evt) {
      case 'successful_login':
        return { text: 'Successful Login', color: 'green' };
      case 'failed_login':
        return { text: 'Failed Attempt', color: 'red' };
      case 'logout':
        return { text: 'Signed Out', color: 'gray' };
      case 'session_expired':
        return { text: 'Session Expired', color: 'orange' };
      case 'admin_terminated':
        return { text: 'Admin Revoked', color: 'red' };
      default:
        return { text: evt, color: 'blue' };
    }
  };

  return (
    <VStack align="stretch" gap={5}>
      {/* Sub-header */}
      <Flex
        justify="space-between"
        align={{ base: 'flex-start', md: 'center' }}
        direction={{ base: 'column', md: 'row' }}
        gap={3}
        bg="slate.50"
        p={4}
        borderRadius="xl"
        borderWidth="1px"
        borderColor="slate.200"
      >
        <Box>
          <HStack gap={2} mb={1}>
            <Icon as={ShieldCheck} boxSize={5} color="blue.600" />
            <Heading size="sm" color="slate.900">
              {subView === 'logins'
                ? 'User Login Activity & Session History (Super Admin)'
                : 'User Accounts, Role Assignment & Module Access Control'}
            </Heading>
          </HStack>
          <Text fontSize="xs" color="slate.600">
            {subView === 'logins'
              ? 'Inspect authenticated user login history, timestamps, devices, and failed sign-in attempts across the platform. Passwords and credentials are never exposed.'
              : 'Grant, manage, or revoke staff access to specific ERP modules. Changes take effect immediately across navigation, routes, and protected operations.'}
          </Text>
        </Box>

        <HStack gap={2} wrap="wrap">
          <Button
            size="sm"
            variant={subView === 'users' ? 'solid' : 'outline'}
            colorPalette={subView === 'users' ? 'blue' : 'gray'}
            onClick={() => setSubView('users')}
          >
            <Users size={15} />
            Users ({filteredUsers.length})
          </Button>
          <Button
            size="sm"
            variant={subView === 'roles' ? 'solid' : 'outline'}
            colorPalette={subView === 'roles' ? 'blue' : 'gray'}
            onClick={() => setSubView('roles')}
          >
            <Sliders size={15} />
            Role Policy Matrix
          </Button>
          {isSuperAdmin && (
            <Button
              size="sm"
              variant={subView === 'logins' ? 'solid' : 'outline'}
              colorPalette={subView === 'logins' ? 'purple' : 'gray'}
              onClick={() => setSubView('logins')}
            >
              <Activity size={15} />
              Login Activity ({authLogs.length})
            </Button>
          )}
          {canCreateUsers && subView !== 'logins' && (
            <Button
              size="sm"
              colorPalette="blue"
              onClick={() => {
                setFormCompanyId(activeCompany.id);
                setShowCreateModal(true);
              }}
            >
              <UserPlus size={15} />
              Create User Account
            </Button>
          )}
        </HStack>
      </Flex>

      {feedback && (
        <Flex
          justify="space-between"
          align="center"
          p={3}
          borderRadius="lg"
          borderWidth="1px"
          bg={
            feedback.type === 'error'
              ? 'red.50'
              : feedback.type === 'warning'
              ? 'orange.50'
              : feedback.type === 'info'
              ? 'blue.50'
              : 'green.50'
          }
          borderColor={
            feedback.type === 'error'
              ? 'red.200'
              : feedback.type === 'warning'
              ? 'orange.200'
              : feedback.type === 'info'
              ? 'blue.200'
              : 'green.200'
          }
          color={
            feedback.type === 'error'
              ? 'red.800'
              : feedback.type === 'warning'
              ? 'orange.800'
              : feedback.type === 'info'
              ? 'blue.800'
              : 'green.800'
          }
        >
          <Box>
            <Text fontSize="xs" fontWeight="700">{feedback.title}</Text>
            {feedback.description && <Text fontSize="xs">{feedback.description}</Text>}
          </Box>
          <Button size="2xs" variant="ghost" onClick={() => setFeedback(null)} aria-label="Dismiss notice">
            <X size={13} />
          </Button>
        </Flex>
      )}

      {/* USERS VIEW */}
      {subView === 'users' && (
        <VStack align="stretch" gap={4}>
          {/* Search & Filters */}
          <Flex gap={3} wrap="wrap" align="center">
            <Flex position="relative" flex="1" minW="240px">
              <Box position="absolute" left={3} top="50%" transform="translateY(-50%)" color="slate.400" pointerEvents="none">
                <Search size={15} />
              </Box>
              <Input
                pl={9}
                size="sm"
                bg="white"
                placeholder="Search users by name, email, or assigned role..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </Flex>
            <HStack gap={1.5}>
              {(['all', 'active', 'inactive', 'locked'] as const).map(st => (
                <Button
                  key={st}
                  size="xs"
                  variant={statusFilter === st ? 'solid' : 'outline'}
                  colorPalette={statusFilter === st ? 'blue' : 'gray'}
                  onClick={() => setStatusFilter(st)}
                  textTransform="capitalize"
                >
                  {st}
                </Button>
              ))}
            </HStack>
          </Flex>

          {/* User Cards */}
          {filteredUsers.length === 0 ? (
            <Box p={8} textAlign="center" bg="white" borderRadius="xl" borderWidth="1px" borderColor="slate.200">
              <Text fontSize="sm" fontWeight="600" color="slate.700">
                No user accounts match your filter.
              </Text>
              <Text fontSize="xs" color="slate.500" mt={1}>
                Provision employee login accounts or create an account using the button above.
              </Text>
            </Box>
          ) : (
            <SimpleGrid columns={{ base: 1 }} gap={3}>
              {filteredUsers.map(u => {
                const linkedEmp = u.employeeId ? employees.find(e => e.id === u.employeeId) : undefined;
                const companyObj = companies.find(c => Number(c.id) === Number(u.companyId));
                const manageable = canManageUserRecord(realRole, currentUser?.companyId, u);
                const userRoleNormalized = normalizeRoleName(u.role);
                const resolvedCount = Object.values(resolveEffectivePermissions(u, roles, modulePermissions)).filter(
                  p => p.view || p.manage
                ).length;
                const customOverrideCount = modulePermissions.filter(mp => mp.userId === u.id).length;
                const latestLogin = u.lastLogin || lastLoginByEmail.get(u.email.toLowerCase()) || linkedEmp?.lastLoginAt;

                return (
                  <Box
                    key={u.id}
                    bg="white"
                    borderRadius="xl"
                    borderWidth="1px"
                    borderColor={u.status === 'active' ? 'slate.200' : 'red.200'}
                    p={4}
                    _hover={{ borderColor: 'blue.300' }}
                  >
                    <Flex
                      justify="space-between"
                      align={{ base: 'flex-start', lg: 'center' }}
                      direction={{ base: 'column', lg: 'row' }}
                      gap={4}
                    >
                      <Box flex="1">
                        <HStack gap={2} wrap="wrap">
                          <Text fontSize="sm" fontWeight="700" color="slate.900">
                            {u.name}
                          </Text>
                          <Badge
                            colorPalette={
                              u.status === 'active' ? 'green' : u.status === 'locked' ? 'orange' : 'red'
                            }
                            size="sm"
                          >
                            {u.status.toUpperCase()}
                          </Badge>
                          <Badge colorPalette={userRoleNormalized === 'Super Admin' ? 'purple' : 'blue'} size="sm">
                            {userRoleNormalized}
                          </Badge>
                          {customOverrideCount > 0 && userRoleNormalized !== 'Super Admin' && (
                            <Badge colorPalette="orange" variant="subtle" size="sm">
                              Custom Module Access
                            </Badge>
                          )}
                          {currentUser?.id === u.id && (
                            <Badge colorPalette="blue" size="sm">
                              YOU
                            </Badge>
                          )}
                        </HStack>

                        <HStack gap={4} mt={1.5} wrap="wrap" fontSize="xs" color="slate.600">
                          <Text>{u.email}</Text>
                          {linkedEmp && (
                            <Text color="slate.500">
                              Employee: <strong>{linkedEmp.code}</strong> ({linkedEmp.department})
                            </Text>
                          )}
                          {companyObj && (
                            <HStack gap={1} color="slate.500">
                              <Icon as={Building2} boxSize={3.5} />
                              <Text>{companyObj.name}</Text>
                            </HStack>
                          )}
                          <Text color="blue.600" fontWeight="600">
                            {userRoleNormalized === 'Super Admin'
                              ? 'All Modules (Platform-Wide)'
                              : `${resolvedCount} Module${resolvedCount === 1 ? '' : 's'} Accessible`}
                          </Text>
                          <HStack gap={1} color="slate.500">
                            <Clock size={12} />
                            <Text>Last Login: <strong>{formatTimestamp(latestLogin)}</strong></Text>
                          </HStack>
                        </HStack>
                      </Box>

                      <HStack gap={2} wrap="wrap">
                        {manageable && canEditUsers && (
                          <select
                            aria-label={`Role for ${u.name}`}
                            value={userRoleNormalized}
                            onChange={e => {
                              const nextRole = e.target.value as UserRole;
                              const res = updateUserRoleAndStatus(u.id, { role: nextRole });
                              if (!res.success) {
                                notify({ title: 'Role Change Blocked', description: res.error, type: 'error' });
                              } else {
                                notify({ title: 'Role Assigned', description: `${u.name} is now ${nextRole}.`, type: 'success' });
                              }
                            }}
                            style={{
                              fontSize: '12px',
                              padding: '6px 10px',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              background: '#fff',
                              fontWeight: 600,
                            }}
                          >
                            {assignableRoles.map(r => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        )}

                        {manageable && canEditUsers && userRoleNormalized !== 'Super Admin' && (
                          <Button size="xs" variant="outline" colorPalette="blue" onClick={() => openPermEditor(u)}>
                            <KeyRound size={13} />
                            Module Access
                          </Button>
                        )}

                        {isSuperAdmin && (
                          <Button
                            size="xs"
                            variant="outline"
                            colorPalette="blue"
                            onClick={() => {
                              setLoginUserFilter(u.email.toLowerCase());
                              setSubView('logins');
                            }}
                          >
                            <Activity size={13} />
                            Login History
                          </Button>
                        )}

                        {manageable && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={async () => {
                              const res = await sendPasswordResetEmail(u.email);
                              if (res.success) {
                                notify({ title: 'Password Reset Sent', description: `Reset link dispatched to ${u.email}.`, type: 'success' });
                              } else {
                                notify({ title: 'Reset Failed', description: res.error, type: 'error' });
                              }
                            }}
                          >
                            <Mail size={13} />
                            Reset Password
                          </Button>
                        )}

                        {manageable && canEditUsers && currentUser?.id !== u.id && (
                          <Button
                            size="xs"
                            variant="outline"
                            colorPalette={u.status === 'active' ? 'red' : 'green'}
                            onClick={() => {
                              const nextStatus = u.status === 'active' ? 'inactive' : 'active';
                              const res = updateUserRoleAndStatus(u.id, { status: nextStatus });
                              if (!res.success) {
                                notify({ title: 'Status Update Failed', description: res.error, type: 'error' });
                              } else {
                                notify({
                                  title: nextStatus === 'active' ? 'User Reactivated' : 'User Deactivated',
                                  description: `${u.name} is now ${nextStatus}.`,
                                  type: 'info',
                                });
                              }
                            }}
                          >
                            {u.status === 'active' ? <Ban size={13} /> : <Power size={13} />}
                            {u.status === 'active' ? 'Deactivate' : 'Reactivate'}
                          </Button>
                        )}
                      </HStack>
                    </Flex>
                  </Box>
                );
              })}
            </SimpleGrid>
          )}
        </VStack>
      )}

      {/* ROLE POLICY MATRIX VIEW */}
      {subView === 'roles' && (
        <Box bg="white" borderRadius="xl" borderWidth="1px" borderColor="slate.200" p={5}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={3} mb={4}>
            <Box>
              <Heading size="sm" color="slate.900">
                Role Baseline Permission Templates
              </Heading>
              <Text fontSize="xs" color="slate.500">
                {canEditRoles
                  ? 'Select a role to view or customize default module permissions across the workspace.'
                  : 'Inspect the modules assigned to each role.'}
              </Text>
            </Box>

            <HStack gap={2} wrap="wrap">
              <select
                aria-label="Select Role Template"
                value={selectedRoleTemplate?.id || ''}
                onChange={e => setSelectedRoleId(Number(e.target.value))}
                style={{
                  fontSize: '13px',
                  padding: '7px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  fontWeight: 600,
                }}
              >
                {roles.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              {canEditRoles && selectedRoleTemplate && normalizeRoleName(selectedRoleTemplate.name) !== 'Super Admin' && (
                <Button size="xs" variant="outline" onClick={handleResetSelectedRoleDefaults}>
                  <RotateCcw size={13} /> Reset Defaults
                </Button>
              )}
            </HStack>
          </Flex>

          {selectedRoleTemplate && (
            <Box overflowX="auto">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ textAlign: 'left', padding: '10px' }}>Module</th>
                    {ACTION_KEYS.map(ak => (
                      <th key={ak.key} style={{ textAlign: 'center', padding: '10px' }}>
                        {ak.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ERP_MODULES.filter(m => isSuperAdmin || !m.superAdminOnly).map(mod => {
                    const p = selectedRolePerms[mod.key] || {};
                    const editable = canEditRoles && normalizeRoleName(selectedRoleTemplate.name) !== 'Super Admin';
                    return (
                      <tr key={mod.key} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px', fontWeight: 600, color: '#0f172a' }}>
                          {mod.label}
                          {mod.superAdminOnly && (
                            <Badge ml={2} size="xs" colorPalette="blue">
                              Super Admin Only
                            </Badge>
                          )}
                        </td>
                        {ACTION_KEYS.map(ak => {
                          const enabled = Boolean(p[ak.key] || p.manage);
                          return (
                            <td key={ak.key} style={{ textAlign: 'center', padding: '8px' }}>
                              <button
                                type="button"
                                disabled={!editable}
                                onClick={() => toggleRoleTemplateAction(mod.key, ak.key)}
                                style={{
                                  width: '24px',
                                  height: '24px',
                                  borderRadius: '6px',
                                  border: enabled ? '1px solid #2563eb' : '1px solid #cbd5e1',
                                  background: enabled ? '#2563eb' : '#ffffff',
                                  color: enabled ? '#ffffff' : '#94a3b8',
                                  cursor: editable ? 'pointer' : 'default',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {enabled ? <Check size={13} /> : <X size={11} />}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Box>
          )}
        </Box>
      )}

      {/* SUPER ADMIN LOGIN ACTIVITY VIEW */}
      {subView === 'logins' && isSuperAdmin && (
        <VStack align="stretch" gap={4}>
          {/* Privacy/Security Notice */}
          <Flex
            p={3}
            bg="blue.50"
            borderRadius="xl"
            border="1px solid"
            borderColor="blue.200"
            align="center"
            justify="space-between"
            wrap="wrap"
            gap={2}
          >
            <HStack gap={2} color="blue.900">
              <Lock size={15} />
              <Text fontSize="xs" fontWeight="600">
                Credential Protection Active: Only authentication timestamps, account metadata, device/browser, IP, and session status are recorded. Passwords, hashes, and tokens are never stored or displayed.
              </Text>
            </HStack>
            <Button
              size="xs"
              variant="outline"
              bg="white"
              colorPalette="blue"
              onClick={handleRefreshLoginLogs}
              loading={refreshingLogins}
            >
              <RefreshCw size={12} />
              Sync from Database
            </Button>
          </Flex>

          {/* Login Summary Cards */}
          <SimpleGrid columns={{ base: 2, md: 4 }} gap={3}>
            <Box bg="white" p={3.5} borderRadius="xl" border="1px solid" borderColor="slate.200">
              <HStack justify="space-between" mb={1}>
                <Text fontSize="11px" fontWeight="700" color="slate.500" textTransform="uppercase">Total Events</Text>
                <Activity size={14} color="#2563eb" />
              </HStack>
              <Text fontSize="xl" fontWeight="900" color="slate.900">{loginStats.total}</Text>
            </Box>
            <Box bg="white" p={3.5} borderRadius="xl" border="1px solid" borderColor="slate.200">
              <HStack justify="space-between" mb={1}>
                <Text fontSize="11px" fontWeight="700" color="slate.500" textTransform="uppercase">Successful Logins</Text>
                <CheckCircle2 size={14} color="#0f172a" />
              </HStack>
              <Text fontSize="xl" fontWeight="900" color="green.700">{loginStats.successful}</Text>
            </Box>
            <Box bg="white" p={3.5} borderRadius="xl" border="1px solid" borderColor="slate.200">
              <HStack justify="space-between" mb={1}>
                <Text fontSize="11px" fontWeight="700" color="slate.500" textTransform="uppercase">Failed Attempts</Text>
                <XCircle size={14} color="#dc2626" />
              </HStack>
              <Text fontSize="xl" fontWeight="900" color="red.600">{loginStats.failed}</Text>
            </Box>
            <Box bg="white" p={3.5} borderRadius="xl" border="1px solid" borderColor="slate.200">
              <HStack justify="space-between" mb={1}>
                <Text fontSize="11px" fontWeight="700" color="slate.500" textTransform="uppercase">Logouts / Expired</Text>
                <LogOutIcon size={14} color="#64748b" />
              </HStack>
              <Text fontSize="xl" fontWeight="900" color="slate.700">{loginStats.logouts}</Text>
            </Box>
          </SimpleGrid>

          {/* Filters */}
          <Flex gap={2.5} wrap="wrap" align="center" bg="white" p={3.5} borderRadius="xl" border="1px solid" borderColor="slate.200">
            <Flex position="relative" flex="1" minW="200px">
              <Box position="absolute" left={3} top="50%" transform="translateY(-50%)" color="slate.400" pointerEvents="none">
                <Search size={14} />
              </Box>
              <Input
                pl={9}
                size="sm"
                bg="slate.50"
                placeholder="Search user, IP, device, session, or notes..."
                value={loginSearch}
                onChange={e => setLoginSearch(e.target.value)}
              />
            </Flex>

            <select
              aria-label="Filter by user"
              value={loginUserFilter}
              onChange={e => setLoginUserFilter(e.target.value)}
              style={{ fontSize: '12px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 600 }}
            >
              <option value="all">All Users</option>
              {uniqueLoginUsers.map(([email, label]) => (
                <option key={email} value={email}>{label}</option>
              ))}
            </select>

            <select
              aria-label="Filter by event type"
              value={loginEventFilter}
              onChange={e => setLoginEventFilter(e.target.value)}
              style={{ fontSize: '12px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: 600 }}
            >
              <option value="all">All Events</option>
              <option value="successful_login">Successful Logins</option>
              <option value="failed_login">Failed Attempts</option>
              <option value="logout">Logouts</option>
              <option value="session_expired">Session Expired</option>
              <option value="admin_terminated">Admin Revoked</option>
            </select>

            <Input type="date" size="sm" w="135px" bg="slate.50" value={loginDateFrom} onChange={e => setLoginDateFrom(e.target.value)} />
            <Input type="date" size="sm" w="135px" bg="slate.50" value={loginDateTo} onChange={e => setLoginDateTo(e.target.value)} />

            {(loginSearch || loginUserFilter !== 'all' || loginEventFilter !== 'all' || loginDateFrom || loginDateTo) && (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  setLoginSearch('');
                  setLoginUserFilter('all');
                  setLoginEventFilter('all');
                  setLoginDateFrom('');
                  setLoginDateTo('');
                }}
              >
                Reset Filters
              </Button>
            )}
          </Flex>

          {/* Login History Table */}
          <Box bg="white" borderRadius="xl" border="1px solid" borderColor="slate.200" overflow="hidden">
            {filteredLoginLogs.length === 0 ? (
              <VStack py={12} gap={2}>
                <Activity size={24} color="#94a3b8" />
                <Text fontSize="sm" fontWeight="700" color="slate.700">No login activity found</Text>
                <Text fontSize="xs" color="slate.500">Sign-ins, failed attempts, and logouts will appear here automatically.</Text>
              </VStack>
            ) : (
              <Box overflowX="auto">
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                      <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Timestamp</th>
                      <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>User Account</th>
                      <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Company & Role</th>
                      <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Event / Status</th>
                      <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Device & IP</th>
                      <th style={{ padding: '10px 14px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Session & Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLoginLogs.map(log => {
                      const badge = eventLabel(log.eventType);
                      const comp = companies.find(c => Number(c.id) === Number(log.companyId));
                      return (
                        <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '10px 14px', whiteSpace: 'nowrap', fontFamily: 'monospace', color: '#334155' }}>
                            {formatTimestamp(log.timestamp)}
                          </td>
                          <td style={{ padding: '10px 14px' }}>
                            <Text fontWeight="700" color="slate.900" fontSize="xs">{log.userName || 'Unidentified User'}</Text>
                            <Text fontSize="11px" color="slate.500">{log.userEmail || '—'}</Text>
                          </td>
                          <td style={{ padding: '10px 14px' }}>
                            <Badge colorPalette={log.userRole === 'Super Admin' ? 'purple' : 'blue'} size="xs">
                              {log.userRole || 'Staff'}
                            </Badge>
                            {comp && (
                              <Text fontSize="10px" color="slate.500" mt={0.5}>{comp.name}</Text>
                            )}
                          </td>
                          <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                            <Badge colorPalette={badge.color} variant="subtle" size="xs">
                              {badge.text}
                            </Badge>
                          </td>
                          <td style={{ padding: '10px 14px' }}>
                            <Text fontSize="11px" color="slate.700" fontWeight="600">{log.deviceInfo || 'Web Browser'}</Text>
                            <Text fontSize="10px" fontFamily="monospace" color="slate.500">{log.ipAddress || '—'}</Text>
                          </td>
                          <td style={{ padding: '10px 14px', maxWidth: '280px' }}>
                            <Text fontSize="10px" fontFamily="monospace" color="slate.400">{log.sessionId}</Text>
                            <Text fontSize="11px" color={log.failureReason ? 'red.600' : 'slate.600'}>
                              {log.failureReason || log.notes || '—'}
                            </Text>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Box>
            )}
          </Box>
        </VStack>
      )}

      {/* Create / Link User Account Modal */}
      {showCreateModal && (
        <Flex
          position="fixed"
          inset={0}
          bg="blackAlpha.600"
          zIndex={1200}
          align="center"
          justify="center"
          p={4}
        >
          <Box
            as="form"
            onSubmit={handleCreateAccount}
            bg="white"
            borderRadius="2xl"
            maxW="520px"
            w="full"
            p={6}
            boxShadow="2xl"
          >
            <Flex justify="space-between" align="center" mb={4}>
              <Heading size="md" color="slate.900">
                Create ERP User Account
              </Heading>
              <Button size="xs" variant="ghost" onClick={() => setShowCreateModal(false)}>
                <X size={16} />
              </Button>
            </Flex>

            <VStack gap={3.5} align="stretch">
              {isSuperAdmin && (
                <Box>
                  <Text fontSize="xs" fontWeight="600" color="slate.700" mb={1}>
                    Company Workspace
                  </Text>
                  <select
                    value={formCompanyId}
                    onChange={e => setFormCompanyId(Number(e.target.value))}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                  >
                    {companies.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </Box>
              )}

              <Box>
                <Text fontSize="xs" fontWeight="600" color="slate.700" mb={1}>
                  Link Employee Record (Optional)
                </Text>
                <select
                  value={selectedEmployeeId}
                  onChange={e => handleSelectEmployee(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                >
                  <option value="">-- Create / link manually --</option>
                  {unlinkedEmployees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.code} • {emp.department})
                    </option>
                  ))}
                </select>
              </Box>

              <Box>
                <Text fontSize="xs" fontWeight="600" color="slate.700" mb={1}>
                  Full Name *
                </Text>
                <Input size="sm" value={formName} onChange={e => setFormName(e.target.value)} required />
              </Box>

              <Box>
                <Text fontSize="xs" fontWeight="600" color="slate.700" mb={1}>
                  Corporate Login Email *
                </Text>
                <Input size="sm" type="email" value={formEmail} onChange={e => setFormEmail(e.target.value)} required />
              </Box>

              <Box>
                <Text fontSize="xs" fontWeight="600" color="slate.700" mb={1}>
                  Assigned Role *
                </Text>
                <select
                  value={formRole}
                  onChange={e => setFormRole(e.target.value as UserRole)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                >
                  {assignableRoles.map(r => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </Box>

              <Box>
                <Text fontSize="xs" fontWeight="600" color="slate.700" mb={1}>
                  Initial Password (leave blank to email password-setup invite)
                </Text>
                <Input
                  size="sm"
                  type="password"
                  placeholder="Min 8 characters or blank for email reset link"
                  value={formPassword}
                  onChange={e => setFormPassword(e.target.value)}
                />
              </Box>

              <Separator />

              <HStack justify="flex-end" gap={2}>
                <Button size="sm" variant="outline" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </Button>
                <Button size="sm" colorPalette="blue" type="submit" loading={isSubmitting}>
                  <UserPlus size={15} />
                  Provision Account
                </Button>
              </HStack>
            </VStack>
          </Box>
        </Flex>
      )}

      {/* Granular Per-User Module Permission Matrix Modal */}
      {permTargetUser && (
        <Flex
          position="fixed"
          inset={0}
          bg="blackAlpha.600"
          zIndex={1200}
          align="center"
          justify="center"
          p={4}
        >
          <Box
            bg="white"
            borderRadius="2xl"
            maxW="900px"
            w="full"
            maxH="88vh"
            display="flex"
            flexDirection="column"
            overflow="hidden"
            boxShadow="2xl"
          >
            <Flex justify="space-between" align="center" p={5} borderBottomWidth="1px" borderColor="slate.200">
              <Box>
                <Heading size="md" color="slate.900">
                  Module Access Control — {permTargetUser.name}
                </Heading>
                <Text fontSize="xs" color="slate.500">
                  Base Role: {permTargetUser.role} • Grant, fine-tune, or revoke access to specific ERP modules
                </Text>
              </Box>
              <Button size="xs" variant="ghost" onClick={() => setPermTargetUser(null)}>
                <X size={16} />
              </Button>
            </Flex>

            {/* Quick Bulk Actions Bar */}
            <Flex px={5} py={3} bg="slate.50" borderBottomWidth="1px" borderColor="slate.200" justify="space-between" align="center" wrap="wrap" gap={2}>
              <Text fontSize="xs" color="slate.600" fontWeight="600">
                Toggle module status or customize individual actions below:
              </Text>
              <HStack gap={2} wrap="wrap">
                <Button size="xs" variant="outline" colorPalette="blue" onClick={handleGrantAllDraft}>
                  Grant All Permitted
                </Button>
                <Button size="xs" variant="outline" colorPalette="red" onClick={handleRevokeAllDraft}>
                  Revoke All Modules
                </Button>
                <Button size="xs" variant="outline" colorPalette="gray" onClick={handleResetToRoleDefaults}>
                  <RotateCcw size={12} />
                  Reset to Role Defaults
                </Button>
              </HStack>
            </Flex>

            <Box p={5} overflowY="auto" flex="1">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ textAlign: 'left', padding: '10px' }}>ERP Module</th>
                    <th style={{ textAlign: 'center', padding: '10px' }}>Access</th>
                    {ACTION_KEYS.map(ak => (
                      <th key={ak.key} style={{ textAlign: 'center', padding: '10px' }}>
                        {ak.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {assignableModules.map(mod => {
                    const p = permDraft[mod.key] || {};
                    const isGranted = Boolean(p.view || p.manage);
                    return (
                      <tr key={mod.key} style={{ borderBottom: '1px solid #f1f5f9', backgroundColor: isGranted ? '#ffffff' : '#fafafa' }}>
                        <td style={{ padding: '10px' }}>
                          <Text fontWeight="600" color={isGranted ? 'slate.900' : 'slate.500'} fontSize="xs">
                            {mod.label}
                          </Text>
                          <Text fontSize="11px" color="slate.500">
                            {mod.description}
                          </Text>
                        </td>
                        <td style={{ textAlign: 'center', padding: '8px' }}>
                          <button
                            type="button"
                            onClick={() => toggleModuleGrant(mod.key)}
                            style={{
                              padding: '4px 10px',
                              borderRadius: '999px',
                              fontSize: '11px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              border: isGranted ? '1px solid #16a34a' : '1px solid #fca5a5',
                              background: isGranted ? '#dcfce7' : '#fee2e2',
                              color: isGranted ? '#15803d' : '#b91c1c',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {isGranted ? 'Granted' : 'Revoked'}
                          </button>
                        </td>
                        {ACTION_KEYS.map(ak => {
                          const active = Boolean(p[ak.key] || p.manage);
                          return (
                            <td key={ak.key} style={{ textAlign: 'center', padding: '8px' }}>
                              <button
                                type="button"
                                onClick={() => togglePermAction(mod.key, ak.key)}
                                style={{
                                  width: '24px',
                                  height: '24px',
                                  borderRadius: '6px',
                                  border: active ? '1px solid #2563eb' : '1px solid #cbd5e1',
                                  background: active ? '#2563eb' : '#ffffff',
                                  color: active ? '#ffffff' : '#94a3b8',
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {active ? <Check size={13} /> : <X size={11} />}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Box>

            <Flex justify="flex-end" gap={2} p={4} borderTopWidth="1px" borderColor="slate.200" bg="slate.50">
              <Button size="sm" variant="outline" onClick={() => setPermTargetUser(null)}>
                Cancel
              </Button>
              <Button size="sm" colorPalette="blue" onClick={handleSavePermMatrix}>
                Save Module Access
              </Button>
            </Flex>
          </Box>
        </Flex>
      )}
    </VStack>
  );
};
