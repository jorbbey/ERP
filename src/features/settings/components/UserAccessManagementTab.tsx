import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import {
  ERP_MODULES,
  ALL_USER_ROLES,
  canAssignRole,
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

export const UserAccessManagementTab: React.FC = () => {
  const {
    users,
    employees,
    companies,
    activeCompany,
    roles,
    modulePermissions,
    currentUser,
    activeRole,
    canPerform,
    createOrLinkUserAccount,
    updateUserRoleAndStatus,
    saveUserModulePermissions,
    sendPasswordResetEmail,
    updateRoleDefinition,
  } = useERP();

  const realRole = currentUser ? normalizeRoleName(currentUser.role) : activeRole;
  const isSuperAdmin = realRole === 'Super Admin';
  const canCreateUsers = isSuperAdmin || canPerform('users', 'create');
  const canEditUsers = isSuperAdmin || canPerform('users', 'edit');

  const [subView, setSubView] = useState<'users' | 'roles'>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'locked'>('all');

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
        description: `Granular module access saved for ${permTargetUser.name}.`,
        type: 'success',
      });
      setPermTargetUser(null);
    }
  };

  const selectedRoleTemplate = roles.find(r => r.id === selectedRoleId) || roles[0];
  const selectedRolePerms = useMemo(
    () => (selectedRoleTemplate ? resolveRolePermissions(selectedRoleTemplate.name, roles) : {}),
    [selectedRoleTemplate, roles]
  );

  const toggleRoleTemplateAction = (modKey: ModuleKey, actionKey: keyof ModuleActionPermissions) => {
    if (!isSuperAdmin || !selectedRoleTemplate || normalizeRoleName(selectedRoleTemplate.name) === 'Super Admin') return;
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
              User Accounts, Role Assignment & Module Access Control
            </Heading>
          </HStack>
          <Text fontSize="xs" color="slate.600">
            Manage authenticated ERP accounts, link employee records, enforce least-privilege module access, and trigger password resets.
          </Text>
        </Box>

        <HStack gap={2}>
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
          {canCreateUsers && (
            <Button
              size="sm"
              colorPalette="green"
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

          {/* User Cards / Table */}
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
                          {currentUser?.id === u.id && (
                            <Badge colorPalette="teal" size="sm">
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
                            Permissions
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

      {subView === 'roles' && (
        <Box bg="white" borderRadius="xl" borderWidth="1px" borderColor="slate.200" p={5}>
          <Flex justify="space-between" align="center" wrap="wrap" gap={3} mb={4}>
            <Box>
              <Heading size="sm" color="slate.900">
                Role Baseline Permission Templates
              </Heading>
              <Text fontSize="xs" color="slate.500">
                {isSuperAdmin
                  ? 'Select a role to view or customize default module permissions across the platform.'
                  : 'Inspect the modules assigned to each role. Only Super Admin can alter platform role templates.'}
              </Text>
            </Box>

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
                    const editable = isSuperAdmin && normalizeRoleName(selectedRoleTemplate.name) !== 'Super Admin';
                    return (
                      <tr key={mod.key} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px', fontWeight: 600, color: '#0f172a' }}>
                          {mod.label}
                          {mod.superAdminOnly && (
                            <Badge ml={2} size="xs" colorPalette="purple">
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
            maxW="820px"
            w="full"
            maxH="86vh"
            display="flex"
            flexDirection="column"
            overflow="hidden"
            boxShadow="2xl"
          >
            <Flex justify="space-between" align="center" p={5} borderBottomWidth="1px" borderColor="slate.200">
              <Box>
                <Heading size="md" color="slate.900">
                  Module Permissions — {permTargetUser.name}
                </Heading>
                <Text fontSize="xs" color="slate.500">
                  Base Role: {permTargetUser.role} • Grant or revoke individual module actions
                </Text>
              </Box>
              <Button size="xs" variant="ghost" onClick={() => setPermTargetUser(null)}>
                <X size={16} />
              </Button>
            </Flex>

            <Box p={5} overflowY="auto" flex="1">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ textAlign: 'left', padding: '10px' }}>ERP Module</th>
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
                    return (
                      <tr key={mod.key} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '10px' }}>
                          <Text fontWeight="600" color="slate.800" fontSize="xs">
                            {mod.label}
                          </Text>
                          <Text fontSize="11px" color="slate.500">
                            {mod.description}
                          </Text>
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
                                  border: active ? '1px solid #16a34a' : '1px solid #cbd5e1',
                                  background: active ? '#16a34a' : '#ffffff',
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
                Save Permission Overrides
              </Button>
            </Flex>
          </Box>
        </Flex>
      )}
    </VStack>
  );
};
