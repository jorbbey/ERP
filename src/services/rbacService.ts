import {
  Company,
  Employee,
  ModuleAccessPermission,
  ModuleActionPermissions,
  ModuleKey,
  PermissionAction,
  RoleDefinition,
  User,
  UserRole
} from '../types';

export interface ERPModuleDefinition {
  key: ModuleKey;
  label: string;
  category: 'Overview & Sites' | 'Materials & Equipment' | 'People & Salaries' | 'Finance & Legal' | 'Settings & Tools';
  description: string;
  routePrefixes: string[];
  superAdminOnly?: boolean;
}

export const ERP_MODULES: ERPModuleDefinition[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    category: 'Overview & Sites',
    description: 'Dynamic role-based ERP dashboard displaying permitted KPIs, operations, and activity summaries.',
    routePrefixes: ['/dashboard']
  },
  {
    key: 'assistant',
    label: 'ERP Assistant',
    category: 'Overview & Sites',
    description: 'Query operational projects, inventory, and financials.',
    routePrefixes: ['/assistant']
  },
  {
    key: 'projects',
    label: 'Projects & Sites',
    category: 'Overview & Sites',
    description: 'Construction sites, BOQ budgets, schedules, email RFIs, daily logs, and resource transfers.',
    routePrefixes: ['/projects']
  },
  {
    key: 'requisitions',
    label: 'Requisition',
    category: 'Materials & Equipment',
    description: 'Site material requests, multi-level sign-off, and dispatch allocation.',
    routePrefixes: ['/requisitions']
  },
  {
    key: 'inventory',
    label: 'Warehouse & Stock',
    category: 'Materials & Equipment',
    description: 'Central warehouse stock, receipts, stock movements, and waybills.',
    routePrefixes: ['/inventory']
  },
  {
    key: 'procurement',
    label: 'Purchasing & POs',
    category: 'Materials & Equipment',
    description: 'Vendor directory, purchase orders, GRN inspection, and supplier invoices.',
    routePrefixes: ['/procurement']
  },
  {
    key: 'rmc',
    label: 'Concrete Batching (RMC)',
    category: 'Materials & Equipment',
    description: 'Mix designs, batch dispatch tickets, and slump/compressive QA tests.',
    routePrefixes: ['/rmc']
  },
  {
    key: 'equipment',
    label: 'Machinery & Fleet',
    category: 'Materials & Equipment',
    description: 'Heavy plant equipment, commercial vehicles, maintenance, and Fuel Consumption Logs.',
    routePrefixes: ['/equipment']
  },
  {
    key: 'hr',
    label: 'Staff & Team (HR)',
    category: 'People & Salaries',
    description: 'Employee directory, onboarding, biometrics/attendance, leaves, advances, and loans.',
    routePrefixes: ['/hr']
  },
  {
    key: 'payroll',
    label: 'Salaries & Payslips',
    category: 'People & Salaries',
    description: 'Payroll calculation structure, monthly runs, statutory deductions, and payslips.',
    routePrefixes: ['/payroll']
  },
  {
    key: 'contracts',
    label: 'Contracts & Legal (FIDIC)',
    category: 'Finance & Legal',
    description: 'Tender lifecycle, contract awards, variations, claims, and compliance certificates.',
    routePrefixes: ['/contract-admin']
  },
  {
    key: 'accounting',
    label: 'Money & Accounts',
    category: 'Finance & Legal',
    description: 'General ledger chart of accounts, project invoices, and financial statements.',
    routePrefixes: ['/accounting']
  },
  {
    key: 'documents',
    label: 'Company Files & Vault',
    category: 'Finance & Legal',
    description: 'Central repository for drawings, permits, contracts, and compliance documents.',
    routePrefixes: ['/documents']
  },
  {
    key: 'workflow',
    label: 'Approval Workflows',
    category: 'Settings & Tools',
    description: 'Unified multi-tier approval queues across requisitions, POs, leaves, and transfers.',
    routePrefixes: ['/workflow']
  },
  {
    key: 'chat',
    label: 'Team Live Chat',
    category: 'Settings & Tools',
    description: 'Real-time project channels and inter-department messaging.',
    routePrefixes: ['/chat']
  },
  {
    key: 'audit_logs',
    label: 'Audit Logs',
    category: 'Settings & Tools',
    description: 'Compliance audit trail of user actions, approvals, payroll edits, and access changes.',
    routePrefixes: ['/audit-logs']
  },
  {
    key: 'portals',
    label: 'Role Portals Hub',
    category: 'Settings & Tools',
    description: 'Platform-wide multi-role governance console (Super Admin exclusive).',
    routePrefixes: ['/portals'],
    superAdminOnly: true
  },
  {
    key: 'settings',
    label: 'ERP Settings',
    category: 'Settings & Tools',
    description: 'Central company properties, business configuration, and user administration.',
    routePrefixes: ['/settings']
  },
  {
    key: 'users',
    label: 'User Accounts & Access',
    category: 'Settings & Tools',
    description: 'Create employee accounts, assign roles, reset passwords, and manage access status.',
    routePrefixes: []
  },
  {
    key: 'roles',
    label: 'Roles & Permission Policies',
    category: 'Settings & Tools',
    description: 'Configure role definitions and default module permission policies.',
    routePrefixes: [],
    superAdminOnly: true
  }
];

export const ALL_MODULE_KEYS: ModuleKey[] = ERP_MODULES.map(m => m.key);

export const ALL_USER_ROLES: UserRole[] = [
  'Super Admin',
  'Managing Director',
  'Project Manager',
  'Finance Manager',
  'HR Manager',
  'Procurement Officer',
  'Site Engineer',
  'Site Quantity Surveyor',
  'Storekeeper',
  'Accountant',
  'Department Head',
  'Staff'
];

export const EMPTY_ACTIONS: ModuleActionPermissions = {
  view: false,
  create: false,
  edit: false,
  delete: false,
  approve: false,
  export: false,
  manage: false
};

export const FULL_ACTIONS: ModuleActionPermissions = {
  view: true,
  create: true,
  edit: true,
  delete: true,
  approve: true,
  export: true,
  manage: true
};

export function makeActionPerm(overrides: Partial<ModuleActionPermissions>): ModuleActionPermissions {
  const manage = Boolean(overrides.manage);
  if (manage) {
    return { ...FULL_ACTIONS, ...overrides, view: true };
  }
  return {
    view: overrides.view ?? true,
    create: overrides.create ?? false,
    edit: overrides.edit ?? false,
    delete: overrides.delete ?? false,
    approve: overrides.approve ?? false,
    export: overrides.export ?? false,
    manage: false
  };
}

function buildFullPermissionMap(): Record<string, ModuleActionPermissions> {
  const map: Record<string, ModuleActionPermissions> = {};
  for (const key of ALL_MODULE_KEYS) {
    map[key] = { ...FULL_ACTIONS };
  }
  return map;
}

function buildPermissionMap(spec: Partial<Record<ModuleKey, Partial<ModuleActionPermissions>>>): Record<string, ModuleActionPermissions> {
  const map: Record<string, ModuleActionPermissions> = {};
  for (const [k, v] of Object.entries(spec)) {
    if (v) {
      map[k] = makeActionPerm(v);
    }
  }
  return map;
}

export const DEFAULT_ROLE_DEFINITIONS: RoleDefinition[] = [
  {
    id: 1,
    name: 'Super Admin',
    description: 'Platform-wide governance role with unrestricted access to all modules, user roles, and all tenant workspaces.',
    department: 'IT & Platform Governance',
    privilegeLevel: 'Executive',
    moduleKeys: [...ALL_MODULE_KEYS],
    permissions: buildFullPermissionMap()
  },
  {
    id: 2,
    name: 'Managing Director',
    description: 'Company executive administrator with full operational & user management access scoped strictly to their own company.',
    department: 'Executive Directorate',
    privilegeLevel: 'Executive',
    moduleKeys: [
      'dashboard', 'assistant', 'projects', 'requisitions', 'inventory', 'procurement',
      'rmc', 'equipment', 'hr', 'payroll', 'contracts', 'accounting',
      'documents', 'workflow', 'chat', 'audit_logs', 'settings', 'users'
    ],
    permissions: buildPermissionMap({
      dashboard: { view: true, export: true, manage: true },
      assistant: { view: true, create: true },
      projects: { manage: true },
      requisitions: { manage: true },
      inventory: { manage: true },
      procurement: { manage: true },
      rmc: { manage: true },
      equipment: { manage: true },
      hr: { manage: true },
      payroll: { manage: true },
      contracts: { manage: true },
      accounting: { manage: true },
      documents: { manage: true },
      workflow: { manage: true },
      chat: { view: true, create: true, edit: true, delete: true },
      audit_logs: { view: true, export: true },
      settings: { view: true, edit: true, manage: true },
      users: { view: true, create: true, edit: true, approve: true, manage: true }
    })
  },
  {
    id: 3,
    name: 'Project Manager',
    description: 'Leads construction site execution, BOQ schedules, requisitions, resource transfers, and contract progress.',
    department: 'Project Management & Engineering',
    privilegeLevel: 'Management',
    moduleKeys: [
      'dashboard', 'assistant', 'projects', 'requisitions', 'inventory',
      'procurement', 'rmc', 'equipment', 'contracts', 'documents', 'workflow', 'chat'
    ],
    permissions: buildPermissionMap({
      dashboard: { view: true, export: true },
      assistant: { view: true, create: true },
      projects: { view: true, create: true, edit: true, delete: true, approve: true, export: true, manage: true },
      requisitions: { view: true, create: true, edit: true, approve: true, export: true },
      inventory: { view: true, export: true },
      procurement: { view: true, approve: true, export: true },
      rmc: { view: true, create: true, edit: true, export: true },
      equipment: { view: true, create: true, edit: true, export: true },
      contracts: { view: true, create: true, edit: true, export: true },
      documents: { view: true, create: true, edit: true, export: true },
      workflow: { view: true, approve: true },
      chat: { view: true, create: true }
    })
  },
  {
    id: 4,
    name: 'Finance Manager',
    description: 'Treasury operations, accounts ledger, vendor payments, payroll approvals, and financial compliance.',
    department: 'Finance & Accounts',
    privilegeLevel: 'Management',
    moduleKeys: [
      'dashboard', 'assistant', 'accounting', 'payroll', 'procurement',
      'requisitions', 'contracts', 'documents', 'workflow', 'chat', 'audit_logs'
    ],
    permissions: buildPermissionMap({
      dashboard: { view: true, export: true },
      assistant: { view: true, create: true },
      accounting: { manage: true },
      payroll: { manage: true },
      procurement: { view: true, approve: true, export: true },
      requisitions: { view: true, approve: true, export: true },
      contracts: { view: true, approve: true, export: true },
      documents: { view: true, create: true, export: true },
      workflow: { view: true, approve: true },
      chat: { view: true, create: true },
      audit_logs: { view: true, export: true }
    })
  },
  {
    id: 5,
    name: 'HR Manager',
    description: 'Workforce directory, attendance, leaves, salary advances, loans, payroll preparation, and staff account provisioning.',
    department: 'Human Resources & Admin',
    privilegeLevel: 'Management',
    moduleKeys: ['dashboard', 'hr', 'payroll', 'documents', 'workflow', 'users', 'chat'],
    permissions: buildPermissionMap({
      dashboard: { view: true, export: true },
      hr: { manage: true },
      payroll: { view: true, create: true, edit: true, export: true },
      documents: { view: true, create: true, edit: true, export: true },
      workflow: { view: true, approve: true },
      users: { view: true, create: true, edit: true },
      chat: { view: true, create: true }
    })
  },
  {
    id: 6,
    name: 'Procurement Officer',
    description: 'Vendor quotations, Purchase Order lifecycle, requisition sourcing, and goods receipt tracking.',
    department: 'Procurement & Supply Chain',
    privilegeLevel: 'Operational',
    moduleKeys: ['dashboard', 'procurement', 'inventory', 'requisitions', 'documents', 'chat'],
    permissions: buildPermissionMap({
      dashboard: { view: true },
      procurement: { manage: true },
      inventory: { view: true, create: true, edit: true, export: true },
      requisitions: { view: true, create: true, edit: true, approve: true, export: true },
      documents: { view: true, create: true, export: true },
      chat: { view: true, create: true }
    })
  },
  {
    id: 7,
    name: 'Site Engineer',
    description: 'Field construction execution, daily progress logs, RFIs, QA inspections, and RMC batch verification.',
    department: 'Civil Engineering & Construction',
    privilegeLevel: 'Operational',
    moduleKeys: ['dashboard', 'projects', 'requisitions', 'rmc', 'equipment', 'documents', 'chat'],
    permissions: buildPermissionMap({
      dashboard: { view: true },
      projects: { view: true, create: true, edit: true, export: true },
      requisitions: { view: true, create: true, edit: true },
      rmc: { view: true, create: true, edit: true },
      equipment: { view: true, create: true },
      documents: { view: true, create: true },
      chat: { view: true, create: true }
    })
  },
  {
    id: 8,
    name: 'Site Quantity Surveyor',
    description: 'BOQ budget measurement, change orders, valuation claims, and requisition estimation.',
    department: 'Commercial & Cost Management',
    privilegeLevel: 'Operational',
    moduleKeys: ['dashboard', 'projects', 'requisitions', 'inventory', 'contracts', 'documents', 'chat'],
    permissions: buildPermissionMap({
      dashboard: { view: true, export: true },
      projects: { view: true, create: true, edit: true, export: true },
      requisitions: { view: true, create: true, edit: true, approve: true, export: true },
      inventory: { view: true, export: true },
      contracts: { view: true, create: true, edit: true, export: true },
      documents: { view: true, create: true, export: true },
      chat: { view: true, create: true }
    })
  },
  {
    id: 9,
    name: 'Storekeeper',
    description: 'Central store and warehouse control, GRN receiving, waybills, and dispatch execution.',
    department: 'Stores & Warehousing',
    privilegeLevel: 'Operational',
    moduleKeys: ['dashboard', 'inventory', 'requisitions', 'procurement', 'equipment', 'chat'],
    permissions: buildPermissionMap({
      dashboard: { view: true },
      inventory: { view: true, create: true, edit: true, approve: true, export: true },
      requisitions: { view: true, edit: true, approve: true },
      procurement: { view: true, create: true, edit: true },
      equipment: { view: true },
      chat: { view: true, create: true }
    })
  },
  {
    id: 10,
    name: 'Accountant',
    description: 'General ledger postings, supplier invoice verification, payroll accounting, and project billing.',
    department: 'Finance & Accounts',
    privilegeLevel: 'Operational',
    moduleKeys: ['dashboard', 'accounting', 'payroll', 'procurement', 'contracts', 'documents', 'chat'],
    permissions: buildPermissionMap({
      dashboard: { view: true, export: true },
      accounting: { view: true, create: true, edit: true, export: true },
      payroll: { view: true, create: true, export: true },
      procurement: { view: true, export: true },
      contracts: { view: true, export: true },
      documents: { view: true, create: true },
      chat: { view: true, create: true }
    })
  },
  {
    id: 11,
    name: 'Department Head',
    description: 'Departmental coordination, requisition reviews, and workflow approvals.',
    department: 'Operations',
    privilegeLevel: 'Management',
    moduleKeys: ['dashboard', 'projects', 'requisitions', 'hr', 'workflow', 'chat'],
    permissions: buildPermissionMap({
      dashboard: { view: true },
      projects: { view: true },
      requisitions: { view: true, create: true, edit: true, approve: true },
      hr: { view: true },
      workflow: { view: true, approve: true },
      chat: { view: true, create: true }
    })
  },
  {
    id: 12,
    name: 'Staff',
    description: 'Standard staff access for personal overview and team communications.',
    department: 'General Staff',
    privilegeLevel: 'Standard',
    moduleKeys: ['dashboard', 'chat'],
    permissions: buildPermissionMap({
      dashboard: { view: true },
      chat: { view: true, create: true }
    })
  }
];

export function normalizeRoleName(role?: string | null): UserRole {
  const clean = (role || '').trim();
  if (clean === 'Quantity Surveyor') return 'Site Quantity Surveyor';
  if ((ALL_USER_ROLES as string[]).includes(clean)) {
    return clean as UserRole;
  }
  return 'Staff';
}

export function getModuleForPath(pathname: string): ModuleKey | null {
  const cleanPath = (pathname || '').split('?')[0];
  for (const mod of ERP_MODULES) {
    for (const prefix of mod.routePrefixes) {
      if (cleanPath === prefix || cleanPath.startsWith(prefix + '/')) {
        return mod.key;
      }
    }
  }
  return null;
}

export function getInactiveAccountReason(
  user?: User | null,
  employee?: Employee | null,
  company?: Company | null
): string | null {
  if (!user) {
    return 'No active ERP user account is linked to these credentials.';
  }
  if (user.status === 'inactive') {
    return 'Your user account has been deactivated. Contact your company administrator.';
  }
  if (user.status === 'locked') {
    return 'Your user account is locked/suspended by the company administrator.';
  }
  if (employee) {
    if (employee.loginStatus === 'Deactivated') {
      return 'Your login access has been deactivated by the administrator.';
    }
    if (employee.loginStatus === 'Suspended') {
      return 'Your login access is currently suspended. Contact HR or your administrator.';
    }
    if (employee.status === 'Terminated' || employee.status === 'Archived') {
      return `Your employment status is "${employee.status}". ERP access is disabled.`;
    }
  }
  if (normalizeRoleName(user.role) !== 'Super Admin' && company) {
    if (company.isActive === false) {
      return `Workspace "${company.name}" is currently inactive. Contact platform support.`;
    }
    if (company.trialStatus === 'expired') {
      return `Subscription for "${company.name}" has expired. Contact your administrator to renew.`;
    }
  }
  return null;
}

export function isUserAccountActive(
  user?: User | null,
  employee?: Employee | null,
  company?: Company | null
): boolean {
  return getInactiveAccountReason(user, employee, company) === null;
}

export function resolveRolePermissions(
  roleName: UserRole | string,
  roles: RoleDefinition[]
): Record<string, ModuleActionPermissions> {
  const normalized = normalizeRoleName(roleName);
  if (normalized === 'Super Admin') {
    return buildFullPermissionMap();
  }

  const defaultDef = DEFAULT_ROLE_DEFINITIONS.find(r => r.name === normalized) || DEFAULT_ROLE_DEFINITIONS.find(r => r.name === 'Staff')!;
  const dbDef = (roles || []).find(r => normalizeRoleName(r.name) === normalized);

  const result: Record<string, ModuleActionPermissions> = {};
  const allowedKeys = new Set<string>(
    dbDef && Array.isArray(dbDef.moduleKeys)
      ? dbDef.moduleKeys
      : defaultDef.moduleKeys
  );

  // Enforce: ONLY Super Admin gets portals & roles
  allowedKeys.delete('portals');
  allowedKeys.delete('roles');

  for (const modKey of ALL_MODULE_KEYS) {
    if (modKey === 'portals' || modKey === 'roles') {
      result[modKey] = { ...EMPTY_ACTIONS };
      continue;
    }

    if (!allowedKeys.has(modKey)) {
      result[modKey] = { ...EMPTY_ACTIONS };
      continue;
    }

    const explicitDbPerm = dbDef?.permissions?.[modKey];
    const fallbackPerm = defaultDef.permissions?.[modKey];
    if (explicitDbPerm) {
      result[modKey] = makeActionPerm(explicitDbPerm);
    } else if (fallbackPerm) {
      result[modKey] = { ...fallbackPerm };
    } else {
      result[modKey] = makeActionPerm({ view: true });
    }
  }

  return result;
}

export function resolveEffectivePermissions(
  user: { id?: number; companyId?: number; role: UserRole | string; status?: User['status'] } | null | undefined,
  roles: RoleDefinition[],
  moduleOverrides: ModuleAccessPermission[]
): Record<string, ModuleActionPermissions> {
  if (!user || (user.status !== undefined && user.status !== 'active')) {
    const denied: Record<string, ModuleActionPermissions> = {};
    for (const k of ALL_MODULE_KEYS) denied[k] = { ...EMPTY_ACTIONS };
    return denied;
  }

  const normalizedRole = normalizeRoleName(user.role);
  if (normalizedRole === 'Super Admin') {
    return buildFullPermissionMap();
  }

  const base = resolveRolePermissions(normalizedRole, roles);
  const userOverrides = user.id
    ? (moduleOverrides || []).filter(
        p => p.userId === user.id && (!user.companyId || !p.companyId || p.companyId === user.companyId)
      )
    : [];

  for (const ov of userOverrides) {
    // Non-Super Admin can never be elevated into Super Admin-exclusive portals/roles modules
    if (ov.moduleKey === 'portals' || ov.moduleKey === 'roles') {
      continue;
    }
    if (!ov.hasAccess) {
      base[ov.moduleKey] = { ...EMPTY_ACTIONS };
    } else {
      const existing = base[ov.moduleKey] || makeActionPerm({ view: true });
      const hasGranularFlags =
        ov.canView !== undefined ||
        ov.canCreate !== undefined ||
        ov.canEdit !== undefined ||
        ov.canDelete !== undefined ||
        ov.canApprove !== undefined ||
        ov.canExport !== undefined ||
        ov.canManage !== undefined;

      if (hasGranularFlags) {
        base[ov.moduleKey] = makeActionPerm({
          view: ov.canView ?? true,
          create: ov.canCreate ?? existing.create,
          edit: ov.canEdit ?? existing.edit,
          delete: ov.canDelete ?? existing.delete,
          approve: ov.canApprove ?? existing.approve,
          export: ov.canExport ?? existing.export,
          manage: ov.canManage ?? existing.manage
        });
      } else {
        base[ov.moduleKey] = existing.view ? existing : makeActionPerm({ view: true });
      }
    }
  }

  return base;
}

export function hasModuleAccess(
  role: UserRole | string,
  effectivePermissions: Record<string, ModuleActionPermissions>,
  moduleKey: ModuleKey | string
): boolean {
  if (normalizeRoleName(role) === 'Super Admin') return true;
  if (moduleKey === 'portals' || moduleKey === 'roles') return false;
  const perm = effectivePermissions?.[moduleKey];
  return Boolean(perm && (perm.view || perm.manage));
}

export function canPerformAction(
  role: UserRole | string,
  effectivePermissions: Record<string, ModuleActionPermissions>,
  moduleKey: ModuleKey | string,
  action: PermissionAction
): boolean {
  if (normalizeRoleName(role) === 'Super Admin') return true;
  if (moduleKey === 'portals' || moduleKey === 'roles') return false;
  const perm = effectivePermissions?.[moduleKey];
  if (!perm) return false;
  if (perm.manage) return true;
  return Boolean(perm[action]);
}

export function canEditRoleMatrix(
  actorRole: UserRole | string,
  effectivePermissions: Record<string, ModuleActionPermissions>
): boolean {
  const actor = normalizeRoleName(actorRole);
  if (actor === 'Super Admin' || actor === 'Managing Director') return true;
  return (
    canPerformAction(actor, effectivePermissions, 'roles', 'edit') ||
    canPerformAction(actor, effectivePermissions, 'roles', 'manage') ||
    canPerformAction(actor, effectivePermissions, 'users', 'edit') ||
    canPerformAction(actor, effectivePermissions, 'settings', 'edit')
  );
}

export function canAssignRole(actorRole: UserRole | string, targetRole: UserRole | string): boolean {
  const actor = normalizeRoleName(actorRole);
  const target = normalizeRoleName(targetRole);
  if (actor === 'Super Admin') return true;
  if (target === 'Super Admin') return false;
  if (actor === 'Managing Director') return true;
  if (actor === 'HR Manager') {
    return target !== 'Managing Director';
  }
  return false;
}

export function canManageUserRecord(
  actorRole: UserRole | string,
  actorCompanyId: number | undefined,
  targetUser: User | null | undefined
): boolean {
  const actor = normalizeRoleName(actorRole);
  if (actor === 'Super Admin') return true;
  if (!['Managing Director', 'HR Manager'].includes(actor)) {
    return false;
  }
  if (!targetUser) return true;
  if (!actorCompanyId || Number(targetUser.companyId) !== Number(actorCompanyId)) return false;
  const targetRole = normalizeRoleName(targetUser.role);
  if (targetRole === 'Super Admin') return false;
  if (actor === 'HR Manager' && targetRole === 'Managing Director') {
    return false;
  }
  return true;
}

export function getDefaultLandingRoute(
  role: UserRole | string,
  effectivePermissions: Record<string, ModuleActionPermissions>
): string {
  if (hasModuleAccess(role, effectivePermissions, 'dashboard')) return '/dashboard';
  for (const mod of ERP_MODULES) {
    if (mod.routePrefixes.length > 0 && hasModuleAccess(role, effectivePermissions, mod.key)) {
      return mod.routePrefixes[0];
    }
  }
  return '/dashboard';
}

export function filterRecordsByCompany<T extends { companyId?: number }>(
  rows: T[],
  activeCompanyId: number | undefined | null,
  isSuperAdmin: boolean = false
): T[] {
  if (!Array.isArray(rows)) return [];
  if (isSuperAdmin && !activeCompanyId) return rows;
  if (!activeCompanyId) return [];
  const targetId = Number(activeCompanyId);
  return rows.filter(
    r => r && r.companyId !== undefined && r.companyId !== null && Number(r.companyId) === targetId
  );
}

/**
 * Filter child records whose parent table carries companyId (e.g. project sub-records,
 * requisition child records, employee-linked HR records, contract events).
 * Records lacking both a matching companyId and a matching parent ID are denied.
 */
export function filterChildRecordsByParentIds<T extends { companyId?: number }>(
  rows: T[],
  activeCompanyId: number | undefined | null,
  allowedParentIds: Set<number>,
  getParentId: (row: T) => number | undefined | null,
  isSuperAdmin: boolean = false
): T[] {
  if (!Array.isArray(rows)) return [];
  if (isSuperAdmin && !activeCompanyId) return rows;
  if (!activeCompanyId) return [];
  const targetId = Number(activeCompanyId);
  return rows.filter(r => {
    if (!r) return false;
    if (r.companyId !== undefined && r.companyId !== null) {
      return Number(r.companyId) === targetId;
    }
    const pid = getParentId(r);
    return pid !== undefined && pid !== null && allowedParentIds.has(Number(pid));
  });
}
