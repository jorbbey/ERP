import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Badge,
  SimpleGrid,
  Input,
  Table,
  NativeSelect,
  HStack,
  VStack,
  Textarea
} from '@chakra-ui/react';
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  ListChecks,
  HardDrive,
  Server,
  Megaphone,
  LifeBuoy,
  RefreshCw,
  Search,
  Plus,
  Power,
  Ban,
  CheckCircle2,
  AlertTriangle,
  X,
  Edit3,
  Lock,
  Database,
  ShieldCheck,
  Trash2,
  PauseCircle,
  PlayCircle,
  Clock,
  Mail,
  Phone,
  Globe,
  MapPin,
  Briefcase,
  UserCheck
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { AccessDeniedPage } from '../../components/common/AccessDeniedPage';
import { supabaseService } from '../../services/supabaseService';
import type { Company, PlatformAnnouncement, SupportRequest } from '../../types';
import civantaLogo from '../../assets/Minimalist Blue Architectural Growth Logo.png';

type PortalTab =
  | 'overview'
  | 'companies'
  | 'subscriptions'
  | 'onboarding'
  | 'usage'
  | 'health'
  | 'announcements'
  | 'support';

interface ApiHealthState {
  status: 'ok' | 'degraded' | 'error' | 'checking';
  checkedAt?: string;
  latencyMs?: number;
  uptimeSeconds?: number;
  nodeVersion?: string;
  memoryUsageMb?: number;
  assistantConfigured?: boolean;
  message?: string;
}

interface DbHealthState {
  status: 'connected' | 'local' | 'error' | 'checking';
  latencyMs?: number;
  companyCount?: number;
  message?: string;
}

const getCompanyStatus = (
  c: Company
): { label: string; bg: string; color: string; border: string; key: 'active' | 'trial' | 'expired' | 'suspended' } => {
  if (c.isActive === false) {
    return { label: 'Suspended', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', key: 'suspended' };
  }
  if (c.trialStatus === 'expired') {
    return { label: 'Trial Expired', bg: '#fff7ed', color: '#c2410c', border: '#fed7aa', key: 'expired' };
  }
  if (c.trialStatus === 'active') {
    return { label: 'On Trial', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', key: 'trial' };
  }
  return { label: 'Active', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0', key: 'active' };
};

const formatDate = (value?: string): string => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: '2-digit' });
};

const formatDateTime = (value?: string): string => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const formatBytes = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const formatUptime = (seconds?: number): string => {
  if (seconds === undefined) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
};

const daysUntil = (dateStr?: string): number | null => {
  if (!dateStr) return null;
  const target = new Date(dateStr).getTime();
  if (Number.isNaN(target)) return null;
  return Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
};

export const SuperAdminPortalPage: React.FC = () => {
  const {
    isRealSuperAdmin,
    platformCompanies,
    platformSystemLogs,
    platformAuthLogs,
    platformUsageByCompany,
    platformAnnouncements,
    platformSupportRequests,
    superAdminCreateCompany,
    superAdminUpdateCompany,
    createPlatformAnnouncement,
    togglePlatformAnnouncement,
    deletePlatformAnnouncement,
    updateSupportRequest,
    refreshPlatformData
  } = useERP();

  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const [refreshing, setRefreshing] = useState(false);

  // Company Management state
  const [companySearch, setCompanySearch] = useState('');
  const [companyStatusFilter, setCompanyStatusFilter] = useState<'all' | 'active' | 'trial' | 'expired' | 'suspended'>('all');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Edit Company form state
  const [editForm, setEditForm] = useState({
    name: '',
    code: '',
    email: '',
    phone: '',
    address: '',
    country: 'Nigeria',
    industry: '',
    contactPerson: '',
    currency: '₦',
    taxNumber: '',
    subscriptionPlan: 'Enterprise',
    trialStatus: 'converted' as 'active' | 'expired' | 'converted',
    trialEndDate: '',
    reason: ''
  });

  // Create Company form state
  const [createForm, setCreateForm] = useState({
    name: '',
    code: '',
    email: '',
    phone: '',
    address: '',
    country: 'Nigeria',
    industry: 'Construction & Civil Engineering',
    currency: '₦',
    taxNumber: '',
    contactPerson: '',
    adminName: '',
    adminEmail: '',
    adminPassword: '',
    isActive: true,
    trialStatus: 'active' as 'active' | 'expired' | 'converted',
    subscriptionPlan: '14-Day Enterprise Trial',
    trialEndDate: (() => {
      const d = new Date();
      d.setDate(d.getDate() + 14);
      return d.toISOString().split('T')[0];
    })()
  });
  const [createFeedback, setCreateFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Backend Health state
  const [apiHealth, setApiHealth] = useState<ApiHealthState>({ status: 'checking' });
  const [dbHealth, setDbHealth] = useState<DbHealthState>({ status: 'checking' });
  const [eventFilter, setEventFilter] = useState<'all' | 'failed_auth' | 'security' | 'error' | 'super_admin'>('all');

  // Announcements state
  const [annForm, setAnnForm] = useState<{
    title: string;
    message: string;
    severity: PlatformAnnouncement['severity'];
    targetAudience: PlatformAnnouncement['targetAudience'];
    expiresAt: string;
  }>({
    title: '',
    message: '',
    severity: 'info',
    targetAudience: 'all_companies',
    expiresAt: ''
  });
  const [annFeedback, setAnnFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Support Management state
  const [supportSearch, setSupportSearch] = useState('');
  const [supportStatusFilter, setSupportStatusFilter] = useState<'all' | SupportRequest['status']>('all');
  const [selectedTicket, setSelectedTicket] = useState<SupportRequest | null>(null);
  const [ticketNotes, setTicketNotes] = useState('');
  const [ticketStatus, setTicketStatus] = useState<SupportRequest['status']>('open');

  const runHealthChecks = useCallback(async () => {
    setApiHealth({ status: 'checking' });
    setDbHealth({ status: 'checking' });

    // Backend API Health
    const started = performance.now();
    try {
      const res = await fetch('/api/health');
      const latencyMs = Math.round(performance.now() - started);
      if (!res.ok) {
        setApiHealth({
          status: 'error',
          checkedAt: new Date().toISOString(),
          latencyMs,
          message: `API responded with HTTP ${res.status}`
        });
      } else {
        const data = await res.json().catch(() => ({}));
        const healthy = Boolean(data?.ok || data?.status === 'ok');
        setApiHealth({
          status: healthy ? 'ok' : 'degraded',
          checkedAt: data?.timestamp || new Date().toISOString(),
          latencyMs,
          uptimeSeconds: data?.uptimeSeconds,
          nodeVersion: data?.nodeVersion,
          memoryUsageMb: data?.memoryUsageMb,
          assistantConfigured: Boolean(data?.assistantConfigured),
          message: healthy ? 'Core API endpoints responding normally.' : 'API reachable with warnings.'
        });
      }
    } catch {
      setApiHealth({
        status: 'error',
        checkedAt: new Date().toISOString(),
        message: 'Could not reach /api/health endpoint.'
      });
    }

    // Database Connection Health
    const dbRes = await supabaseService.checkDatabaseHealth();
    if (!dbRes.configured) {
      setDbHealth({
        status: 'local',
        message: 'Operating in local browser persistence mode. Connect Supabase credentials to enable live cloud database sync & RLS.'
      });
    } else if (dbRes.connected) {
      setDbHealth({
        status: 'connected',
        latencyMs: dbRes.latencyMs,
        companyCount: dbRes.companyCount,
        message: 'Connected to Supabase PostgreSQL with Row Level Security enforced.'
      });
    } else {
      setDbHealth({
        status: 'error',
        latencyMs: dbRes.latencyMs,
        message: dbRes.error || 'Database health probe failed.'
      });
    }
  }, []);

  useEffect(() => {
    if (isRealSuperAdmin) {
      runHealthChecks();
      refreshPlatformData();
    }
  }, [isRealSuperAdmin, runHealthChecks]); // eslint-disable-line react-hooks/exhaustive-deps

  const liveSelectedCompany = useMemo(() => {
    if (!selectedCompany) return null;
    return platformCompanies.find(c => c.id === selectedCompany.id) || selectedCompany;
  }, [selectedCompany, platformCompanies]);

  useEffect(() => {
    if (!liveSelectedCompany) return;
    setEditForm({
      name: liveSelectedCompany.name || '',
      code: liveSelectedCompany.code || '',
      email: liveSelectedCompany.email || '',
      phone: liveSelectedCompany.phone || '',
      address: liveSelectedCompany.address || '',
      country: liveSelectedCompany.country || 'Nigeria',
      industry: liveSelectedCompany.industry || '',
      contactPerson: liveSelectedCompany.contactPerson || '',
      currency: liveSelectedCompany.currency || '₦',
      taxNumber: liveSelectedCompany.taxNumber || '',
      subscriptionPlan: liveSelectedCompany.subscriptionPlan || 'Enterprise',
      trialStatus: liveSelectedCompany.trialStatus || 'converted',
      trialEndDate: liveSelectedCompany.trialEndDate ? liveSelectedCompany.trialEndDate.slice(0, 10) : '',
      reason: ''
    });
    setActionFeedback(null);
  }, [liveSelectedCompany?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedTicket) return;
    setTicketNotes(selectedTicket.adminNotes || '');
    setTicketStatus(selectedTicket.status);
  }, [selectedTicket?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const usageById = useMemo(() => {
    const map = new Map<number, (typeof platformUsageByCompany)[number]>();
    platformUsageByCompany.forEach(u => map.set(u.companyId, u));
    return map;
  }, [platformUsageByCompany]);

  const kpis = useMemo(() => {
    let active = 0;
    let trial = 0;
    let suspended = 0;
    let expired = 0;
    let totalStorageBytes = 0;
    platformCompanies.forEach(c => {
      const st = getCompanyStatus(c).key;
      if (st === 'suspended') suspended += 1;
      else if (st === 'expired') expired += 1;
      else if (st === 'trial') trial += 1;
      else active += 1;
    });
    platformUsageByCompany.forEach(u => {
      totalStorageBytes += u.estimatedStorageBytes;
    });
    return {
      total: platformCompanies.length,
      active,
      trial,
      suspended,
      expired,
      totalStorageBytes,
      openTickets: platformSupportRequests.filter(t => t.status === 'open' || t.status === 'in_progress').length,
      activeAnnouncements: platformAnnouncements.filter(a => a.isActive).length
    };
  }, [platformCompanies, platformUsageByCompany, platformSupportRequests, platformAnnouncements]);

  const recentlyRegistered = useMemo(() => {
    return [...platformCompanies]
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || b.id - a.id)
      .slice(0, 6);
  }, [platformCompanies]);

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    return platformCompanies
      .filter(c => {
        if (companyStatusFilter !== 'all' && getCompanyStatus(c).key !== companyStatusFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.code || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.country || '').toLowerCase().includes(q) ||
          (c.contactPerson || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.id - b.id);
  }, [platformCompanies, companySearch, companyStatusFilter]);

  const onboardingRows = useMemo(() => {
    return platformCompanies.map(c => {
      const usage = usageById.get(c.id);
      const hasAdmin = Boolean(usage?.hasAdminAccount);
      const hasDetails = Boolean(c.name?.trim() && c.email?.trim() && c.phone?.trim() && c.address?.trim());
      const hasLogo = Boolean(usage?.hasLogo);
      const isWorkspaceActive = c.isActive !== false;
      const steps = [hasAdmin, hasDetails, hasLogo, isWorkspaceActive];
      const completed = steps.filter(Boolean).length;
      const pct = Math.round((completed / steps.length) * 100);
      return {
        company: c,
        hasAdmin,
        hasDetails,
        hasLogo,
        isWorkspaceActive,
        completed,
        total: steps.length,
        pct
      };
    });
  }, [platformCompanies, usageById]);

  // Essential platform-level security & operational events ONLY (no routine employee logins or business audit trails)
  const platformSecurityEvents = useMemo(() => {
    type UnifiedEvent = {
      id: string;
      timestamp: string;
      category: 'failed_auth' | 'security' | 'error' | 'super_admin';
      source: string;
      summary: string;
      severity: 'info' | 'warning' | 'error' | 'security';
    };
    const items: UnifiedEvent[] = [];

    platformAuthLogs.forEach(log => {
      if (log.eventType === 'failed_login' || log.status === 'Failed' || log.eventType === 'admin_terminated') {
        items.push({
          id: `auth-${log.id}`,
          timestamp: log.timestamp,
          category: 'failed_auth',
          source: 'Authentication',
          summary: `${log.eventType.replace(/_/g, ' ')} — ${log.userEmail || 'Unknown'} (${log.failureReason || 'Rejected'})${log.ipAddress ? ` • ${log.ipAddress}` : ''}`,
          severity: 'security'
        });
      }
    });

    platformSystemLogs.forEach(log => {
      const sev = (log.severity || log.logType || 'info').toLowerCase();
      const mod = (log.module || '').toLowerCase();
      const isSA = mod.includes('super admin') || mod.includes('platform');
      const isErr = sev === 'error' || sev === 'warning';
      const isSec = sev === 'security';
      if (isSec || isErr || isSA) {
        items.push({
          id: `sys-${log.id}`,
          timestamp: log.createdAt,
          category: isSec ? 'security' : isErr ? 'error' : 'super_admin',
          source: log.module || 'Platform',
          summary: log.message || log.description || log.action || 'Platform event',
          severity: isSec ? 'security' : sev === 'error' ? 'error' : sev === 'warning' ? 'warning' : 'info'
        });
      }
    });

    return items
      .filter(ev => eventFilter === 'all' || ev.category === eventFilter)
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
      .slice(0, 150);
  }, [platformAuthLogs, platformSystemLogs, eventFilter]);

  const filteredTickets = useMemo(() => {
    const q = supportSearch.trim().toLowerCase();
    return platformSupportRequests.filter(t => {
      if (supportStatusFilter !== 'all' && t.status !== supportStatusFilter) return false;
      if (!q) return true;
      return (
        t.subject.toLowerCase().includes(q) ||
        t.companyName.toLowerCase().includes(q) ||
        t.submittedByEmail.toLowerCase().includes(q) ||
        t.message.toLowerCase().includes(q)
      );
    });
  }, [platformSupportRequests, supportSearch, supportStatusFilter]);

  // Strict RBAC gate — after all hooks
  if (!isRealSuperAdmin) {
    return <AccessDeniedPage moduleName="Super Admin Platform Portal" />;
  }

  const handleRefreshAll = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshPlatformData(), runHealthChecks()]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateFeedback(null);
    setActionBusy(true);
    try {
      const res = await superAdminCreateCompany({
        name: createForm.name,
        code: createForm.code || undefined,
        email: createForm.email,
        phone: createForm.phone,
        address: createForm.address,
        country: createForm.country,
        industry: createForm.industry,
        currency: createForm.currency,
        taxNumber: createForm.taxNumber,
        contactPerson: createForm.contactPerson || createForm.adminName,
        adminName: createForm.adminName || createForm.contactPerson,
        adminEmail: createForm.adminEmail || createForm.email,
        adminPassword: createForm.adminPassword || undefined,
        isActive: createForm.isActive,
        trialStatus: createForm.trialStatus,
        subscriptionPlan: createForm.subscriptionPlan,
        trialEndDate: createForm.trialEndDate || undefined
      });
      if (res.success && res.company) {
        const note = res.authProvisioned
          ? res.emailConfirmationRequired
            ? ' Administrator Auth account created (email verification required before first sign-in).'
            : ' Administrator can sign in immediately.'
          : ' Link or create the administrator password in Supabase Auth to activate login.';
        setCreateFeedback({
          type: 'success',
          text: `Created isolated workspace for "${res.company.name}" (${res.company.code}). Zero data copied from any other company.${note}`
        });
        setCreateForm(prev => ({
          ...prev,
          name: '',
          code: '',
          email: '',
          phone: '',
          address: '',
          taxNumber: '',
          contactPerson: '',
          adminName: '',
          adminEmail: '',
          adminPassword: ''
        }));
      } else {
        setCreateFeedback({ type: 'error', text: res.error || 'Could not create company workspace.' });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveCompanyEdit = async (company: Company) => {
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const res = await superAdminUpdateCompany(
        company.id,
        {
          name: editForm.name,
          code: editForm.code,
          email: editForm.email,
          phone: editForm.phone,
          address: editForm.address,
          country: editForm.country,
          industry: editForm.industry,
          contactPerson: editForm.contactPerson,
          currency: editForm.currency,
          taxNumber: editForm.taxNumber,
          subscriptionPlan: editForm.subscriptionPlan,
          trialStatus: editForm.trialStatus,
          trialEndDate: editForm.trialEndDate || undefined
        },
        editForm.reason.trim() || 'Updated company details and subscription via Super Admin Portal'
      );
      if (res.success) {
        setActionFeedback({ type: 'success', text: `Saved changes for ${editForm.name || company.name}. Recorded in platform logs.` });
        setEditForm(prev => ({ ...prev, reason: '' }));
      } else {
        setActionFeedback({ type: 'error', text: res.error || 'Failed to update company.' });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleActive = async (company: Company, targetActive: boolean) => {
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const res = await superAdminUpdateCompany(
        company.id,
        { isActive: targetActive },
        editForm.reason.trim() || (targetActive ? 'Activated via Super Admin Portal' : 'Suspended via Super Admin Portal')
      );
      if (res.success) {
        setActionFeedback({
          type: 'success',
          text: `${company.name} is now ${targetActive ? 'active' : 'suspended'}. Recorded in platform logs.`
        });
      } else {
        setActionFeedback({ type: 'error', text: res.error || 'Failed to update account status.' });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnnFeedback(null);
    setActionBusy(true);
    try {
      const res = await createPlatformAnnouncement({
        title: annForm.title,
        message: annForm.message,
        severity: annForm.severity,
        targetAudience: annForm.targetAudience,
        isActive: true,
        expiresAt: annForm.expiresAt || undefined
      });
      if (res.success) {
        setAnnFeedback({ type: 'success', text: 'Announcement published to selected company administrators.' });
        setAnnForm({ title: '', message: '', severity: 'info', targetAudience: 'all_companies', expiresAt: '' });
      } else {
        setAnnFeedback({ type: 'error', text: res.error || 'Failed to publish announcement.' });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveTicketUpdate = async () => {
    if (!selectedTicket) return;
    setActionBusy(true);
    try {
      const res = await updateSupportRequest(selectedTicket.id, {
        status: ticketStatus,
        adminNotes: ticketNotes
      });
      if (res.success) {
        setSelectedTicket({ ...selectedTicket, status: ticketStatus, adminNotes: ticketNotes });
      }
    } finally {
      setActionBusy(false);
    }
  };

  const tabs: Array<{ key: PortalTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { key: 'overview', label: 'Platform Overview', icon: <LayoutDashboard size={14} /> },
    { key: 'companies', label: 'Companies', icon: <Building2 size={14} />, badge: kpis.total },
    { key: 'subscriptions', label: 'Subscriptions', icon: <CreditCard size={14} /> },
    { key: 'onboarding', label: 'Onboarding', icon: <ListChecks size={14} /> },
    { key: 'usage', label: 'Usage Monitoring', icon: <HardDrive size={14} /> },
    { key: 'health', label: 'Backend Health', icon: <Server size={14} /> },
    { key: 'announcements', label: 'Announcements', icon: <Megaphone size={14} />, badge: kpis.activeAnnouncements || undefined },
    { key: 'support', label: 'Support', icon: <LifeBuoy size={14} />, badge: kpis.openTickets || undefined }
  ];

  return (
    <Box maxW="1400px" mx="auto" pb={12}>
      {/* Civanta Platform Header (never displays customer company logos) */}
      <Flex
        justify="space-between"
        align={{ base: 'flex-start', md: 'center' }}
        direction={{ base: 'column', md: 'row' }}
        gap={4}
        mb={5}
      >
        <HStack gap={3}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              overflow: 'hidden',
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              padding: 4
            }}
          >
            <img
              src={civantaLogo}
              alt="Civanta Logo"
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
            />
          </div>
          <Box>
            <Text fontSize="11px" fontWeight="700" textTransform="uppercase" letterSpacing="0.08em" color="#2563eb">
              Civanta Parent Platform
            </Text>
            <Heading size="lg" color="#0f172a" letterSpacing="-0.02em" fontWeight="700">
              Super Admin Dashboard
            </Heading>
          </Box>
        </HStack>

        <HStack gap={2.5} flexWrap="wrap">
          <Button
            size="sm"
            bg="#2563eb"
            color="white"
            _hover={{ bg: '#1d4ed8' }}
            onClick={() => {
              setCreateFeedback(null);
              setShowCreateModal(true);
            }}
          >
            <Plus size={14} />
            <Text ml={1.5}>Create Company</Text>
          </Button>
          <Button
            size="sm"
            variant="outline"
            borderColor="#e2e8f0"
            bg="white"
            color="#0f172a"
            _hover={{ bg: '#f8fafc' }}
            onClick={handleRefreshAll}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <Text ml={1.5}>Refresh</Text>
          </Button>
        </HStack>
      </Flex>

      {/* Navigation Tabs */}
      <Flex borderBottom="1px solid #e2e8f0" mb={6} gap={0.5} overflowX="auto">
        {tabs.map(t => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 12px',
                fontSize: '12.5px',
                fontWeight: active ? 600 : 500,
                color: active ? '#2563eb' : '#475569',
                borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
                marginBottom: '-1px',
                background: 'transparent',
                borderTop: 'none',
                borderLeft: 'none',
                borderRight: 'none',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.badge !== undefined && (
                <span
                  style={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: '10.5px',
                    fontWeight: 600,
                    padding: '1px 5px',
                    borderRadius: '4px',
                    backgroundColor: active ? '#eff6ff' : '#f1f5f9',
                    color: active ? '#1d4ed8' : '#64748b'
                  }}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </Flex>

      {/* ==================== A. PLATFORM OVERVIEW ==================== */}
      {activeTab === 'overview' && (
        <VStack align="stretch" gap={6}>
          <SimpleGrid columns={{ base: 2, md: 3, lg: 5 }} gap={4}>
            {[
              { label: 'Total Companies', value: kpis.total, sub: 'Registered workspaces' },
              { label: 'Active Companies', value: kpis.active, sub: 'Standard / paid access' },
              { label: 'On Trial', value: kpis.trial, sub: 'Active trial period' },
              { label: 'Suspended / Expired', value: kpis.suspended + kpis.expired, sub: `${kpis.suspended} suspended, ${kpis.expired} expired`, alert: kpis.suspended + kpis.expired > 0 },
              { label: 'Open Support', value: kpis.openTickets, sub: `${kpis.activeAnnouncements} active notices` }
            ].map(card => (
              <Box
                key={card.label}
                bg="white"
                border="1px solid"
                borderColor={card.alert ? '#fecaca' : '#e2e8f0'}
                borderRadius="10px"
                p={4}
              >
                <Text fontSize="11px" fontWeight="600" color="#64748b" textTransform="uppercase" letterSpacing="0.04em" mb={2}>
                  {card.label}
                </Text>
                <Text
                  fontSize="26px"
                  fontWeight="700"
                  color={card.alert ? '#b91c1c' : '#0f172a'}
                  fontFamily="'JetBrains Mono', monospace"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                  lineHeight="1.1"
                >
                  {card.value}
                </Text>
                <Text fontSize="11px" color="#94a3b8" mt={1.5}>{card.sub}</Text>
              </Box>
            ))}
          </SimpleGrid>

          <SimpleGrid columns={{ base: 1, lg: 3 }} gap={5}>
            {/* Recently Registered Companies */}
            <Box gridColumn={{ lg: 'span 2' }} bg="white" border="1px solid #e2e8f0" borderRadius="10px" overflow="hidden">
              <Flex justify="space-between" align="center" px={5} py={4} borderBottom="1px solid #e2e8f0">
                <Box>
                  <Heading size="sm" color="#0f172a" fontWeight="600">Recently Registered Companies</Heading>
                  <Text fontSize="xs" color="#64748b" mt={0.5}>Latest workspaces provisioned on Civanta (isolated, no business data exposed).</Text>
                </Box>
                <Button size="xs" variant="outline" borderColor="#e2e8f0" onClick={() => setActiveTab('companies')}>
                  View All
                </Button>
              </Flex>
              <Box overflowX="auto">
                <Table.Root size="sm">
                  <Table.Header bg="#f8fafc">
                    <Table.Row>
                      <Table.ColumnHeader py={2.5} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Company</Table.ColumnHeader>
                      <Table.ColumnHeader py={2.5} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Plan</Table.ColumnHeader>
                      <Table.ColumnHeader py={2.5} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Status</Table.ColumnHeader>
                      <Table.ColumnHeader py={2.5} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Registered</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {recentlyRegistered.map(c => {
                      const st = getCompanyStatus(c);
                      return (
                        <Table.Row key={c.id} _hover={{ bg: '#f8fafc' }} cursor="pointer" onClick={() => setSelectedCompany(c)}>
                          <Table.Cell py={3} px={4}>
                            <Text fontSize="13px" fontWeight="600" color="#0f172a">{c.name}</Text>
                            <Text fontSize="11px" color="#64748b" fontFamily="'JetBrains Mono', monospace">{c.code}</Text>
                          </Table.Cell>
                          <Table.Cell py={3} px={4} fontSize="12px" color="#334155">
                            {c.subscriptionPlan || 'Enterprise'}
                          </Table.Cell>
                          <Table.Cell py={3} px={4}>
                            <Badge bg={st.bg} color={st.color} border={`1px solid ${st.border}`} fontSize="11px">{st.label}</Badge>
                          </Table.Cell>
                          <Table.Cell py={3} px={4} fontSize="12px" color="#64748b" fontFamily="'JetBrains Mono', monospace">
                            {formatDate(c.createdAt)}
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                    {recentlyRegistered.length === 0 && (
                      <Table.Row>
                        <Table.Cell colSpan={4} py={8} textAlign="center" color="#64748b" fontSize="sm">
                          No companies registered yet.
                        </Table.Cell>
                      </Table.Row>
                    )}
                  </Table.Body>
                </Table.Root>
              </Box>
            </Box>

            {/* Platform Snapshot */}
            <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" p={5}>
              <Heading size="sm" color="#0f172a" fontWeight="600" mb={4}>Platform Snapshot</Heading>
              <VStack align="stretch" gap={3}>
                <Flex justify="space-between" align="center" py={2} borderBottom="1px solid #f1f5f9">
                  <Text fontSize="xs" color="#475569">Backend API</Text>
                  <Badge
                    bg={apiHealth.status === 'ok' ? '#f0fdf4' : '#fff7ed'}
                    color={apiHealth.status === 'ok' ? '#15803d' : '#c2410c'}
                    fontSize="11px"
                  >
                    {apiHealth.status === 'ok' ? 'Operational' : apiHealth.status === 'checking' ? 'Checking' : 'Attention'}
                  </Badge>
                </Flex>
                <Flex justify="space-between" align="center" py={2} borderBottom="1px solid #f1f5f9">
                  <Text fontSize="xs" color="#475569">Database</Text>
                  <Badge
                    bg={dbHealth.status === 'connected' ? '#f0fdf4' : dbHealth.status === 'local' ? '#eff6ff' : '#fef2f2'}
                    color={dbHealth.status === 'connected' ? '#15803d' : dbHealth.status === 'local' ? '#1d4ed8' : '#b91c1c'}
                    fontSize="11px"
                  >
                    {dbHealth.status === 'connected' ? 'Connected' : dbHealth.status === 'local' ? 'Local Mode' : dbHealth.status === 'checking' ? 'Checking' : 'Error'}
                  </Badge>
                </Flex>
                <Flex justify="space-between" align="center" py={2} borderBottom="1px solid #f1f5f9">
                  <Text fontSize="xs" color="#475569">Estimated Platform Storage</Text>
                  <Text fontSize="xs" fontWeight="600" color="#0f172a" fontFamily="'JetBrains Mono', monospace">
                    {formatBytes(kpis.totalStorageBytes)}
                  </Text>
                </Flex>
                <Flex justify="space-between" align="center" py={2} borderBottom="1px solid #f1f5f9">
                  <Text fontSize="xs" color="#475569">Active Announcements</Text>
                  <Text fontSize="xs" fontWeight="600" color="#0f172a" fontFamily="'JetBrains Mono', monospace">
                    {kpis.activeAnnouncements}
                  </Text>
                </Flex>
                <Flex justify="space-between" align="center" py={2}>
                  <Text fontSize="xs" color="#475569">Security Events Logged</Text>
                  <Text fontSize="xs" fontWeight="600" color="#0f172a" fontFamily="'JetBrains Mono', monospace">
                    {platformSecurityEvents.length}
                  </Text>
                </Flex>
              </VStack>
              <VStack align="stretch" gap={2} mt={5}>
                <Button size="xs" variant="outline" borderColor="#e2e8f0" onClick={() => setActiveTab('health')}>
                  Open Backend Health
                </Button>
                <Button size="xs" variant="outline" borderColor="#e2e8f0" onClick={() => setActiveTab('announcements')}>
                  Publish Announcement
                </Button>
              </VStack>
            </Box>
          </SimpleGrid>
        </VStack>
      )}

      {/* ==================== B. COMPANY MANAGEMENT ==================== */}
      {activeTab === 'companies' && (
        <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" overflow="hidden">
          <Flex
            px={5}
            py={4}
            borderBottom="1px solid #e2e8f0"
            justify="space-between"
            align={{ base: 'stretch', md: 'center' }}
            direction={{ base: 'column', md: 'row' }}
            gap={3}
          >
            <Box position="relative" flex={1} maxW={{ md: '380px' }}>
              <Box position="absolute" left="10px" top="50%" transform="translateY(-50%)" color="#94a3b8" pointerEvents="none">
                <Search size={14} />
              </Box>
              <Input
                size="sm"
                pl="32px"
                placeholder="Search company name, alias, email, country..."
                value={companySearch}
                onChange={e => setCompanySearch(e.target.value)}
                borderColor="#e2e8f0"
              />
            </Box>
            <HStack gap={2} flexWrap="wrap">
              <NativeSelect.Root size="sm" w="170px">
                <NativeSelect.Field value={companyStatusFilter} onChange={e => setCompanyStatusFilter(e.target.value as any)} borderColor="#e2e8f0">
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="trial">On Trial</option>
                  <option value="expired">Trial Expired</option>
                  <option value="suspended">Suspended</option>
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
              <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={() => { setCreateFeedback(null); setShowCreateModal(true); }}>
                <Plus size={14} />
                <Text ml={1}>New Company</Text>
              </Button>
            </HStack>
          </Flex>

          <Box overflowX="auto">
            <Table.Root size="sm">
              <Table.Header bg="#f8fafc">
                <Table.Row>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Company / Alias</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Primary Contact</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Country / Industry</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Status</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Created</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase" textAlign="right">Actions</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {filteredCompanies.map(c => {
                  const st = getCompanyStatus(c);
                  return (
                    <Table.Row key={c.id} _hover={{ bg: '#f8fafc' }}>
                      <Table.Cell py={3} px={4}>
                        <Text fontSize="13px" fontWeight="600" color="#0f172a">{c.name}</Text>
                        <Text fontSize="11px" color="#64748b" fontFamily="'JetBrains Mono', monospace">ID #{c.id} • {c.code}</Text>
                      </Table.Cell>
                      <Table.Cell py={3} px={4}>
                        <Text fontSize="12px" color="#0f172a">{c.contactPerson || '—'}</Text>
                        <Text fontSize="11px" color="#64748b">{c.email || '—'}</Text>
                      </Table.Cell>
                      <Table.Cell py={3} px={4}>
                        <Text fontSize="12px" color="#0f172a">{c.country || '—'}</Text>
                        <Text fontSize="11px" color="#64748b">{c.industry || '—'}</Text>
                      </Table.Cell>
                      <Table.Cell py={3} px={4}>
                        <Badge bg={st.bg} color={st.color} border={`1px solid ${st.border}`} fontSize="11px">{st.label}</Badge>
                      </Table.Cell>
                      <Table.Cell py={3} px={4} fontSize="12px" color="#475569" fontFamily="'JetBrains Mono', monospace">
                        {formatDate(c.createdAt)}
                      </Table.Cell>
                      <Table.Cell py={3} px={4} textAlign="right">
                        <Button size="xs" variant="outline" borderColor="#e2e8f0" onClick={() => setSelectedCompany(c)}>
                          <Edit3 size={12} />
                          <Text ml={1}>Manage</Text>
                        </Button>
                      </Table.Cell>
                    </Table.Row>
                  );
                })}
                {filteredCompanies.length === 0 && (
                  <Table.Row>
                    <Table.Cell colSpan={6} py={10} textAlign="center" color="#64748b" fontSize="sm">
                      No companies match your search criteria.
                    </Table.Cell>
                  </Table.Row>
                )}
              </Table.Body>
            </Table.Root>
          </Box>
        </Box>
      )}

      {/* ==================== C. SUBSCRIPTION MANAGEMENT ==================== */}
      {activeTab === 'subscriptions' && (
        <VStack align="stretch" gap={4}>
          <SimpleGrid columns={{ base: 2, md: 4 }} gap={4}>
            {[
              { label: 'Paid / Converted', value: kpis.active },
              { label: 'Active Trials', value: kpis.trial },
              { label: 'Expired Trials', value: kpis.expired, alert: kpis.expired > 0 },
              { label: 'Suspended Accounts', value: kpis.suspended, alert: kpis.suspended > 0 }
            ].map(item => (
              <Box key={item.label} bg="white" border="1px solid" borderColor={item.alert ? '#fecaca' : '#e2e8f0'} borderRadius="10px" p={4}>
                <Text fontSize="11px" fontWeight="600" color="#64748b" textTransform="uppercase">{item.label}</Text>
                <Text fontSize="24px" fontWeight="700" color={item.alert ? '#b91c1c' : '#0f172a'} fontFamily="'JetBrains Mono', monospace" mt={1}>
                  {item.value}
                </Text>
              </Box>
            ))}
          </SimpleGrid>

          <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" overflow="hidden">
            <Flex px={5} py={4} borderBottom="1px solid #e2e8f0" justify="space-between" align="center">
              <Box>
                <Heading size="sm" color="#0f172a">Plans & Trial Tracking</Heading>
                <Text fontSize="xs" color="#64748b" mt={0.5}>Manage company subscription tiers, trial windows, and expiry dates. No external billing processor is required.</Text>
              </Box>
            </Flex>
            <Box overflowX="auto">
              <Table.Root size="sm">
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Company</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Subscription Plan</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Trial Status</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Start Date</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Expiry Date</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Days Left</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase" textAlign="right">Action</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {platformCompanies.map(c => {
                    const st = getCompanyStatus(c);
                    const days = c.trialStatus === 'active' ? daysUntil(c.trialEndDate) : null;
                    return (
                      <Table.Row key={c.id} _hover={{ bg: '#f8fafc' }}>
                        <Table.Cell py={3} px={4}>
                          <Text fontSize="13px" fontWeight="600" color="#0f172a">{c.name}</Text>
                          <Text fontSize="11px" color="#64748b" fontFamily="'JetBrains Mono', monospace">{c.code}</Text>
                        </Table.Cell>
                        <Table.Cell py={3} px={4} fontSize="12px" color="#0f172a" fontWeight="500">
                          {c.subscriptionPlan || 'Enterprise'}
                        </Table.Cell>
                        <Table.Cell py={3} px={4}>
                          <Badge bg={st.bg} color={st.color} border={`1px solid ${st.border}`} fontSize="11px">{st.label}</Badge>
                        </Table.Cell>
                        <Table.Cell py={3} px={4} fontSize="12px" color="#475569" fontFamily="'JetBrains Mono', monospace">
                          {formatDate(c.trialStartDate || c.createdAt)}
                        </Table.Cell>
                        <Table.Cell py={3} px={4} fontSize="12px" color="#475569" fontFamily="'JetBrains Mono', monospace">
                          {formatDate(c.trialEndDate)}
                        </Table.Cell>
                        <Table.Cell py={3} px={4} fontSize="12px" fontFamily="'JetBrains Mono', monospace">
                          {days === null ? '—' : days < 0 ? (
                            <Text color="#b91c1c" fontWeight="600">Expired</Text>
                          ) : (
                            <Text color={days <= 3 ? '#c2410c' : '#0f172a'} fontWeight="600">{days}d</Text>
                          )}
                        </Table.Cell>
                        <Table.Cell py={3} px={4} textAlign="right">
                          <Button size="xs" variant="outline" borderColor="#e2e8f0" onClick={() => setSelectedCompany(c)}>
                            Update Plan
                          </Button>
                        </Table.Cell>
                      </Table.Row>
                    );
                  })}
                </Table.Body>
              </Table.Root>
            </Box>
          </Box>
        </VStack>
      )}

      {/* ==================== D. COMPANY ONBOARDING ==================== */}
      {activeTab === 'onboarding' && (
        <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" overflow="hidden">
          <Box px={5} py={4} borderBottom="1px solid #e2e8f0">
            <Heading size="sm" color="#0f172a">Workspace Onboarding Milestones</Heading>
            <Text fontSize="xs" color="#64748b" mt={0.5}>
              Track whether registered companies have completed initial setup (without viewing private company records or logos).
            </Text>
          </Box>
          <Box overflowX="auto">
            <Table.Root size="sm">
              <Table.Header bg="#f8fafc">
                <Table.Row>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Company</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Admin Account</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Company Details</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Logo Uploaded</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Workspace Active</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Progress</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {onboardingRows.map(row => {
                  const statusBadge =
                    row.completed === row.total
                      ? { label: 'Complete', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' }
                      : row.completed >= 2
                      ? { label: 'In Progress', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' }
                      : { label: 'Action Needed', bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' };
                  const mark = (ok: boolean, yesLabel: string, noLabel: string) => (
                    <HStack gap={1.5} color={ok ? '#15803d' : '#94a3b8'}>
                      {ok ? <CheckCircle2 size={14} /> : <Clock size={14} />}
                      <Text fontSize="xs" fontWeight={ok ? '600' : '500'}>{ok ? yesLabel : noLabel}</Text>
                    </HStack>
                  );
                  return (
                    <Table.Row key={row.company.id} _hover={{ bg: '#f8fafc' }}>
                      <Table.Cell py={3} px={4}>
                        <Text fontSize="13px" fontWeight="600" color="#0f172a">{row.company.name}</Text>
                        <Text fontSize="11px" color="#64748b" fontFamily="'JetBrains Mono', monospace">{row.company.code}</Text>
                      </Table.Cell>
                      <Table.Cell py={3} px={4}>{mark(row.hasAdmin, 'Provisioned', 'Pending')}</Table.Cell>
                      <Table.Cell py={3} px={4}>{mark(row.hasDetails, 'Complete', 'Incomplete')}</Table.Cell>
                      <Table.Cell py={3} px={4}>{mark(row.hasLogo, 'Uploaded', 'Pending')}</Table.Cell>
                      <Table.Cell py={3} px={4}>{mark(row.isWorkspaceActive, 'Active', 'Suspended')}</Table.Cell>
                      <Table.Cell py={3} px={4}>
                        <HStack gap={2.5}>
                          <Box w="72px" h="6px" bg="#e2e8f0" borderRadius="999px" overflow="hidden">
                            <Box h="100%" w={`${row.pct}%`} bg={row.pct === 100 ? '#15803d' : '#2563eb'} />
                          </Box>
                          <Badge bg={statusBadge.bg} color={statusBadge.color} border={`1px solid ${statusBadge.border}`} fontSize="10.5px">
                            {statusBadge.label} ({row.pct}%)
                          </Badge>
                        </HStack>
                      </Table.Cell>
                    </Table.Row>
                  );
                })}
              </Table.Body>
            </Table.Root>
          </Box>
        </Box>
      )}

      {/* ==================== E. USAGE MONITORING ==================== */}
      {activeTab === 'usage' && (
        <VStack align="stretch" gap={4}>
          <SimpleGrid columns={{ base: 2, md: 4 }} gap={4}>
            {[
              { label: 'Total Storage Footprint', value: formatBytes(kpis.totalStorageBytes) },
              { label: 'Total Active Workspaces', value: platformCompanies.filter(c => c.isActive !== false).length },
              { label: 'Total Records Across Platform', value: platformUsageByCompany.reduce((sum, u) => sum + u.recordCount, 0) },
              { label: 'Total Vault Documents', value: platformUsageByCompany.reduce((sum, u) => sum + u.documentCount, 0) }
            ].map(stat => (
              <Box key={stat.label} bg="white" border="1px solid #e2e8f0" borderRadius="10px" p={4}>
                <Text fontSize="11px" fontWeight="600" color="#64748b" textTransform="uppercase">{stat.label}</Text>
                <Text fontSize="22px" fontWeight="700" color="#0f172a" fontFamily="'JetBrains Mono', monospace" mt={1}>
                  {stat.value}
                </Text>
              </Box>
            ))}
          </SimpleGrid>

          <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" overflow="hidden">
            <Box px={5} py={4} borderBottom="1px solid #e2e8f0">
              <Heading size="sm" color="#0f172a">Resource Usage per Company</Heading>
              <Text fontSize="xs" color="#64748b" mt={0.5}>
                Aggregate storage and resource metrics computed from connected platform data. Individual business records remain isolated.
              </Text>
            </Box>
            <Box overflowX="auto">
              <Table.Root size="sm">
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Company</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase" textAlign="right">Users</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase" textAlign="right">Staff Profiles</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase" textAlign="right">Projects</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase" textAlign="right">Documents</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase" textAlign="right">Total Records</Table.ColumnHeader>
                    <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase" textAlign="right">Est. Storage</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {platformCompanies.map(c => {
                    const u = usageById.get(c.id);
                    const pctShare = kpis.totalStorageBytes > 0 && u ? Math.round((u.estimatedStorageBytes / kpis.totalStorageBytes) * 100) : 0;
                    return (
                      <Table.Row key={c.id} _hover={{ bg: '#f8fafc' }}>
                        <Table.Cell py={3} px={4}>
                          <Text fontSize="13px" fontWeight="600" color="#0f172a">{c.name}</Text>
                          <Text fontSize="11px" color="#64748b" fontFamily="'JetBrains Mono', monospace">{c.code}</Text>
                        </Table.Cell>
                        <Table.Cell py={3} px={4} textAlign="right" fontFamily="'JetBrains Mono', monospace" fontSize="12px">{u?.userCount ?? 0}</Table.Cell>
                        <Table.Cell py={3} px={4} textAlign="right" fontFamily="'JetBrains Mono', monospace" fontSize="12px">{u?.employeeCount ?? 0}</Table.Cell>
                        <Table.Cell py={3} px={4} textAlign="right" fontFamily="'JetBrains Mono', monospace" fontSize="12px">{u?.projectCount ?? 0}</Table.Cell>
                        <Table.Cell py={3} px={4} textAlign="right" fontFamily="'JetBrains Mono', monospace" fontSize="12px">{u?.documentCount ?? 0}</Table.Cell>
                        <Table.Cell py={3} px={4} textAlign="right" fontFamily="'JetBrains Mono', monospace" fontSize="12px">{u?.recordCount ?? 0}</Table.Cell>
                        <Table.Cell py={3} px={4} textAlign="right">
                          <Text fontFamily="'JetBrains Mono', monospace" fontSize="12px" fontWeight="600" color="#0f172a">
                            {formatBytes(u?.estimatedStorageBytes ?? 0)}
                          </Text>
                          <Text fontSize="10.5px" color="#94a3b8">{pctShare}% of platform</Text>
                        </Table.Cell>
                      </Table.Row>
                    );
                  })}
                </Table.Body>
              </Table.Root>
            </Box>
          </Box>
        </VStack>
      )}

      {/* ==================== F. BACKEND HEALTH ==================== */}
      {activeTab === 'health' && (
        <VStack align="stretch" gap={5}>
          <SimpleGrid columns={{ base: 1, lg: 3 }} gap={4}>
            {/* Backend API Health */}
            <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" p={5}>
              <Flex justify="space-between" align="center" mb={3}>
                <HStack gap={2}>
                  <Server size={16} color="#0f172a" />
                  <Text fontSize="14px" fontWeight="600" color="#0f172a">Backend API Health</Text>
                </HStack>
                <Badge
                  bg={apiHealth.status === 'ok' ? '#f0fdf4' : apiHealth.status === 'checking' ? '#f8fafc' : '#fef2f2'}
                  color={apiHealth.status === 'ok' ? '#15803d' : apiHealth.status === 'checking' ? '#475569' : '#b91c1c'}
                  border="1px solid"
                  borderColor={apiHealth.status === 'ok' ? '#bbf7d0' : apiHealth.status === 'checking' ? '#e2e8f0' : '#fecaca'}
                  fontSize="11px"
                >
                  {apiHealth.status === 'ok' ? 'Operational' : apiHealth.status === 'checking' ? 'Checking' : 'Error'}
                </Badge>
              </Flex>
              <Text fontSize="xs" color="#64748b" mb={3}>{apiHealth.message || 'Probing API endpoint...'}</Text>
              <VStack align="stretch" gap={1.5} fontSize="11.5px" fontFamily="'JetBrains Mono', monospace" color="#334155">
                <Flex justify="space-between"><Text color="#64748b">Latency</Text><Text>{apiHealth.latencyMs !== undefined ? `${apiHealth.latencyMs} ms` : '—'}</Text></Flex>
                <Flex justify="space-between"><Text color="#64748b">Uptime</Text><Text>{formatUptime(apiHealth.uptimeSeconds)}</Text></Flex>
                <Flex justify="space-between"><Text color="#64748b">Runtime</Text><Text>{apiHealth.nodeVersion || '—'}</Text></Flex>
                <Flex justify="space-between"><Text color="#64748b">Memory (RSS)</Text><Text>{apiHealth.memoryUsageMb ? `${apiHealth.memoryUsageMb} MB` : '—'}</Text></Flex>
                <Flex justify="space-between"><Text color="#64748b">Assistant Key</Text><Text>{apiHealth.assistantConfigured ? 'Configured' : 'Not set'}</Text></Flex>
              </VStack>
            </Box>

            {/* Database Connection */}
            <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" p={5}>
              <Flex justify="space-between" align="center" mb={3}>
                <HStack gap={2}>
                  <Database size={16} color="#0f172a" />
                  <Text fontSize="14px" fontWeight="600" color="#0f172a">Database Connection</Text>
                </HStack>
                <Badge
                  bg={dbHealth.status === 'connected' ? '#f0fdf4' : dbHealth.status === 'local' ? '#eff6ff' : dbHealth.status === 'checking' ? '#f8fafc' : '#fef2f2'}
                  color={dbHealth.status === 'connected' ? '#15803d' : dbHealth.status === 'local' ? '#1d4ed8' : dbHealth.status === 'checking' ? '#475569' : '#b91c1c'}
                  border="1px solid"
                  borderColor={dbHealth.status === 'connected' ? '#bbf7d0' : dbHealth.status === 'local' ? '#bfdbfe' : dbHealth.status === 'checking' ? '#e2e8f0' : '#fecaca'}
                  fontSize="11px"
                >
                  {dbHealth.status === 'connected' ? 'Connected' : dbHealth.status === 'local' ? 'Local Mode' : dbHealth.status === 'checking' ? 'Checking' : 'Error'}
                </Badge>
              </Flex>
              <Text fontSize="xs" color="#64748b" mb={3}>{dbHealth.message || 'Checking connectivity...'}</Text>
              <VStack align="stretch" gap={1.5} fontSize="11.5px" fontFamily="'JetBrains Mono', monospace" color="#334155">
                <Flex justify="space-between"><Text color="#64748b">Probe Latency</Text><Text>{dbHealth.latencyMs !== undefined ? `${dbHealth.latencyMs} ms` : '—'}</Text></Flex>
                <Flex justify="space-between"><Text color="#64748b">Tenant Tables</Text><Text>{dbHealth.companyCount !== undefined ? `${dbHealth.companyCount} companies` : `${platformCompanies.length} local`}</Text></Flex>
                <Flex justify="space-between"><Text color="#64748b">RLS Mode</Text><Text>{dbHealth.status === 'connected' ? 'Active' : 'Local Guard'}</Text></Flex>
              </VStack>
            </Box>

            {/* Security Posture */}
            <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" p={5}>
              <Flex justify="space-between" align="center" mb={3}>
                <HStack gap={2}>
                  <ShieldCheck size={16} color="#0f172a" />
                  <Text fontSize="14px" fontWeight="600" color="#0f172a">Security Posture</Text>
                </HStack>
                <Badge bg="#f0fdf4" color="#15803d" border="1px solid #bbf7d0" fontSize="11px">
                  Enforced
                </Badge>
              </Flex>
              <VStack align="stretch" gap={2} fontSize="xs" color="#334155">
                <HStack gap={2}><Lock size={13} color="#15803d" /><Text>Strict company data isolation enabled</Text></HStack>
                <HStack gap={2}><Lock size={13} color="#15803d" /><Text>Company switching removed for standard users</Text></HStack>
                <HStack gap={2}><Lock size={13} color="#15803d" /><Text>Per-company storage path prefixes enforced</Text></HStack>
                <HStack gap={2}><Lock size={13} color="#15803d" /><Text>Super Admin portal isolated at /super-admin</Text></HStack>
                <HStack gap={2}><Lock size={13} color="#15803d" /><Text>Privilege-escalation guards active</Text></HStack>
              </VStack>
            </Box>
          </SimpleGrid>

          {/* Essential Platform-Level Security & System Events ONLY */}
          <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" overflow="hidden">
            <Flex px={5} py={4} borderBottom="1px solid #e2e8f0" justify="space-between" align="center" flexWrap="wrap" gap={3}>
              <Box>
                <Heading size="sm" color="#0f172a">Platform Security & System Events</Heading>
                <Text fontSize="xs" color="#64748b" mt={0.5}>
                  Retains failed authentication attempts, suspicious/blocked access, Super Admin actions, and system errors. Routine employee logins and company business audit trails stay inside each company.
                </Text>
              </Box>
              <NativeSelect.Root size="sm" w="200px">
                <NativeSelect.Field value={eventFilter} onChange={e => setEventFilter(e.target.value as any)} borderColor="#e2e8f0">
                  <option value="all">All platform events</option>
                  <option value="failed_auth">Failed auth attempts</option>
                  <option value="security">Suspicious / blocked access</option>
                  <option value="super_admin">Super Admin actions</option>
                  <option value="error">System errors & warnings</option>
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Flex>
            <Box overflowX="auto">
              <Table.Root size="sm">
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    <Table.ColumnHeader py={2.5} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Timestamp</Table.ColumnHeader>
                    <Table.ColumnHeader py={2.5} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Severity</Table.ColumnHeader>
                    <Table.ColumnHeader py={2.5} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Source</Table.ColumnHeader>
                    <Table.ColumnHeader py={2.5} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Summary</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {platformSecurityEvents.map(ev => {
                    const styles: Record<string, { bg: string; color: string; border: string }> = {
                      security: { bg: '#fef2f2', color: '#991b1b', border: '#fecaca' },
                      error: { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
                      warning: { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' },
                      info: { bg: '#f8fafc', color: '#334155', border: '#e2e8f0' }
                    };
                    const s = styles[ev.severity] || styles.info;
                    return (
                      <Table.Row key={ev.id} _hover={{ bg: '#f8fafc' }}>
                        <Table.Cell py={2.5} px={4} fontSize="11px" fontFamily="'JetBrains Mono', monospace" color="#475569" whiteSpace="nowrap">
                          {formatDateTime(ev.timestamp)}
                        </Table.Cell>
                        <Table.Cell py={2.5} px={4}>
                          <Badge bg={s.bg} color={s.color} border={`1px solid ${s.border}`} fontSize="10px" textTransform="uppercase">
                            {ev.severity}
                          </Badge>
                        </Table.Cell>
                        <Table.Cell py={2.5} px={4} fontSize="12px" fontWeight="500" color="#0f172a" whiteSpace="nowrap">
                          {ev.source}
                        </Table.Cell>
                        <Table.Cell py={2.5} px={4} fontSize="12px" color="#334155">
                          {ev.summary}
                        </Table.Cell>
                      </Table.Row>
                    );
                  })}
                  {platformSecurityEvents.length === 0 && (
                    <Table.Row>
                      <Table.Cell colSpan={4} py={10} textAlign="center" color="#64748b" fontSize="sm">
                        No platform security events or system errors recorded.
                      </Table.Cell>
                    </Table.Row>
                  )}
                </Table.Body>
              </Table.Root>
            </Box>
          </Box>
        </VStack>
      )}

      {/* ==================== G. PLATFORM ANNOUNCEMENTS ==================== */}
      {activeTab === 'announcements' && (
        <SimpleGrid columns={{ base: 1, lg: 3 }} gap={5}>
          <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" p={5}>
            <Heading size="sm" color="#0f172a" mb={1}>Publish Announcement</Heading>
            <Text fontSize="xs" color="#64748b" mb={4}>Send platform notices or scheduled maintenance alerts to company administrators.</Text>

            {annFeedback && (
              <Flex
                p={2.5}
                mb={3}
                borderRadius="8px"
                bg={annFeedback.type === 'success' ? '#f0fdf4' : '#fef2f2'}
                border={`1px solid ${annFeedback.type === 'success' ? '#bbf7d0' : '#fecaca'}`}
                gap={2}
                align="center"
              >
                <Text fontSize="xs" color={annFeedback.type === 'success' ? '#15803d' : '#b91c1c'}>{annFeedback.text}</Text>
              </Flex>
            )}

            <form onSubmit={handlePublishAnnouncement}>
              <VStack align="stretch" gap={3}>
                <Box>
                  <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Title *</Text>
                  <Input
                    size="sm"
                    placeholder="e.g. Scheduled Sunday Maintenance"
                    value={annForm.title}
                    onChange={e => setAnnForm({ ...annForm, title: e.target.value })}
                    required
                    borderColor="#e2e8f0"
                  />
                </Box>
                <Box>
                  <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Message *</Text>
                  <Textarea
                    size="sm"
                    rows={4}
                    placeholder="Write clear details for company administrators..."
                    value={annForm.message}
                    onChange={e => setAnnForm({ ...annForm, message: e.target.value })}
                    required
                    borderColor="#e2e8f0"
                  />
                </Box>
                <SimpleGrid columns={2} gap={2.5}>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Type</Text>
                    <NativeSelect.Root size="sm">
                      <NativeSelect.Field value={annForm.severity} onChange={e => setAnnForm({ ...annForm, severity: e.target.value as any })} borderColor="#e2e8f0">
                        <option value="info">Information</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="warning">Warning</option>
                        <option value="critical">Critical</option>
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Audience</Text>
                    <NativeSelect.Root size="sm">
                      <NativeSelect.Field value={annForm.targetAudience} onChange={e => setAnnForm({ ...annForm, targetAudience: e.target.value as any })} borderColor="#e2e8f0">
                        <option value="all_companies">All Companies</option>
                        <option value="active_only">Active Only</option>
                        <option value="trial_only">Trial Only</option>
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                  </Box>
                </SimpleGrid>
                <Box>
                  <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Optional Expiry Date</Text>
                  <Input
                    size="sm"
                    type="date"
                    value={annForm.expiresAt}
                    onChange={e => setAnnForm({ ...annForm, expiresAt: e.target.value })}
                    borderColor="#e2e8f0"
                  />
                </Box>
                <Button type="submit" size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} disabled={actionBusy}>
                  <Megaphone size={14} />
                  <Text ml={1.5}>Publish Notice</Text>
                </Button>
              </VStack>
            </form>
          </Box>

          <Box gridColumn={{ lg: 'span 2' }} bg="white" border="1px solid #e2e8f0" borderRadius="10px" overflow="hidden">
            <Box px={5} py={4} borderBottom="1px solid #e2e8f0">
              <Heading size="sm" color="#0f172a">Published Announcements</Heading>
              <Text fontSize="xs" color="#64748b" mt={0.5}>Active notices appear at the top of targeted company workspaces.</Text>
            </Box>
            <VStack align="stretch" gap={0}>
              {platformAnnouncements.map(a => {
                const sevColor: Record<string, { bg: string; color: string; border: string }> = {
                  critical: { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
                  warning: { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' },
                  maintenance: { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
                  info: { bg: '#f8fafc', color: '#334155', border: '#e2e8f0' }
                };
                const s = sevColor[a.severity] || sevColor.info;
                return (
                  <Box key={a.id} px={5} py={4} borderBottom="1px solid #f1f5f9">
                    <Flex justify="space-between" align="flex-start" gap={3}>
                      <Box>
                        <HStack gap={2} mb={1} flexWrap="wrap">
                          <Badge bg={s.bg} color={s.color} border={`1px solid ${s.border}`} fontSize="10px" textTransform="uppercase">
                            {a.severity}
                          </Badge>
                          <Badge bg="#f1f5f9" color="#475569" fontSize="10px">
                            {a.targetAudience.replace(/_/g, ' ')}
                          </Badge>
                          <Badge bg={a.isActive ? '#f0fdf4' : '#f1f5f9'} color={a.isActive ? '#15803d' : '#64748b'} fontSize="10px">
                            {a.isActive ? 'Live' : 'Paused'}
                          </Badge>
                        </HStack>
                        <Text fontSize="sm" fontWeight="600" color="#0f172a">{a.title}</Text>
                        <Text fontSize="xs" color="#475569" mt={1}>{a.message}</Text>
                        <Text fontSize="11px" color="#94a3b8" mt={2} fontFamily="'JetBrains Mono', monospace">
                          Published {formatDateTime(a.publishedAt)} by {a.createdBy}
                          {a.expiresAt ? ` • Expires ${formatDate(a.expiresAt)}` : ''}
                        </Text>
                      </Box>
                      <HStack gap={1.5} flexShrink={0}>
                        <Button
                          size="xs"
                          variant="outline"
                          borderColor="#e2e8f0"
                          onClick={() => togglePlatformAnnouncement(a.id, !a.isActive)}
                          title={a.isActive ? 'Pause' : 'Reactivate'}
                        >
                          {a.isActive ? <PauseCircle size={13} /> : <PlayCircle size={13} />}
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          borderColor="#fecaca"
                          color="#b91c1c"
                          onClick={() => deletePlatformAnnouncement(a.id)}
                          title="Delete"
                        >
                          <Trash2 size={13} />
                        </Button>
                      </HStack>
                    </Flex>
                  </Box>
                );
              })}
              {platformAnnouncements.length === 0 && (
                <Box py={12} textAlign="center" color="#64748b" fontSize="sm">
                  No platform announcements published yet.
                </Box>
              )}
            </VStack>
          </Box>
        </SimpleGrid>
      )}

      {/* ==================== H. SUPPORT MANAGEMENT ==================== */}
      {activeTab === 'support' && (
        <Box bg="white" border="1px solid #e2e8f0" borderRadius="10px" overflow="hidden">
          <Flex px={5} py={4} borderBottom="1px solid #e2e8f0" gap={3} flexWrap="wrap" justify="space-between" align="center">
            <Box position="relative" flex={1} minW="220px" maxW="360px">
              <Box position="absolute" left="10px" top="50%" transform="translateY(-50%)" color="#94a3b8" pointerEvents="none">
                <Search size={14} />
              </Box>
              <Input
                size="sm"
                pl="32px"
                placeholder="Search subject, company, requester..."
                value={supportSearch}
                onChange={e => setSupportSearch(e.target.value)}
                borderColor="#e2e8f0"
              />
            </Box>
            <NativeSelect.Root size="sm" w="170px">
              <NativeSelect.Field value={supportStatusFilter} onChange={e => setSupportStatusFilter(e.target.value as any)} borderColor="#e2e8f0">
                <option value="all">All statuses</option>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </NativeSelect.Field>
              <NativeSelect.Indicator />
            </NativeSelect.Root>
          </Flex>
          <Box overflowX="auto">
            <Table.Root size="sm">
              <Table.Header bg="#f8fafc">
                <Table.Row>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Ticket</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Company</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Priority</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Status</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase">Submitted</Table.ColumnHeader>
                  <Table.ColumnHeader py={3} px={4} fontSize="11px" color="#475569" textTransform="uppercase" textAlign="right">Action</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {filteredTickets.map(t => (
                  <Table.Row key={t.id} _hover={{ bg: '#f8fafc' }}>
                    <Table.Cell py={3} px={4}>
                      <Text fontSize="13px" fontWeight="600" color="#0f172a">{t.subject}</Text>
                      <Text fontSize="11px" color="#64748b">{t.category} • {t.submittedByName}</Text>
                    </Table.Cell>
                    <Table.Cell py={3} px={4} fontSize="12px" color="#0f172a">{t.companyName}</Table.Cell>
                    <Table.Cell py={3} px={4}>
                      <Badge
                        bg={t.priority === 'urgent' || t.priority === 'high' ? '#fef2f2' : '#f1f5f9'}
                        color={t.priority === 'urgent' || t.priority === 'high' ? '#b91c1c' : '#334155'}
                        fontSize="10.5px"
                        textTransform="uppercase"
                      >
                        {t.priority}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell py={3} px={4}>
                      <Badge
                        bg={t.status === 'resolved' || t.status === 'closed' ? '#f0fdf4' : t.status === 'in_progress' ? '#eff6ff' : '#fff7ed'}
                        color={t.status === 'resolved' || t.status === 'closed' ? '#15803d' : t.status === 'in_progress' ? '#1d4ed8' : '#c2410c'}
                        fontSize="10.5px"
                      >
                        {t.status.replace(/_/g, ' ')}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell py={3} px={4} fontSize="11.5px" color="#64748b" fontFamily="'JetBrains Mono', monospace">
                      {formatDateTime(t.createdAt)}
                    </Table.Cell>
                    <Table.Cell py={3} px={4} textAlign="right">
                      <Button size="xs" variant="outline" borderColor="#e2e8f0" onClick={() => setSelectedTicket(t)}>
                        Review
                      </Button>
                    </Table.Cell>
                  </Table.Row>
                ))}
                {filteredTickets.length === 0 && (
                  <Table.Row>
                    <Table.Cell colSpan={6} py={12} textAlign="center" color="#64748b" fontSize="sm">
                      No support requests submitted by companies yet.
                    </Table.Cell>
                  </Table.Row>
                )}
              </Table.Body>
            </Table.Root>
          </Box>
        </Box>
      )}

      {/* ==================== CREATE COMPANY MODAL ==================== */}
      {showCreateModal && (
        <Box
          position="fixed"
          inset={0}
          bg="rgba(15, 23, 42, 0.45)"
          zIndex={1000}
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={4}
          onClick={() => setShowCreateModal(false)}
        >
          <Box
            bg="white"
            borderRadius="12px"
            border="1px solid #e2e8f0"
            maxW="720px"
            w="100%"
            maxH="92vh"
            overflowY="auto"
            onClick={e => e.stopPropagation()}
          >
            <Flex justify="space-between" align="center" px={6} py={4} borderBottom="1px solid #e2e8f0">
              <Box>
                <Heading size="sm" color="#0f172a">Create Isolated Company Workspace</Heading>
                <Text fontSize="xs" color="#64748b">Provisions a clean environment with zero copied business data, logo, staff, or projects.</Text>
              </Box>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close"
                style={{ border: '1px solid #e2e8f0', background: '#fff', borderRadius: 6, width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}
              >
                <X size={16} />
              </button>
            </Flex>

            <form onSubmit={handleCreateCompany}>
              <VStack align="stretch" gap={4} p={6}>
                {createFeedback && (
                  <Flex
                    p={3}
                    borderRadius="8px"
                    bg={createFeedback.type === 'success' ? '#f0fdf4' : '#fef2f2'}
                    border={`1px solid ${createFeedback.type === 'success' ? '#bbf7d0' : '#fecaca'}`}
                    gap={2}
                    align="flex-start"
                  >
                    {createFeedback.type === 'success' ? <CheckCircle2 size={15} color="#15803d" /> : <AlertTriangle size={15} color="#b91c1c" />}
                    <Text fontSize="xs" color={createFeedback.type === 'success' ? '#15803d' : '#b91c1c'}>{createFeedback.text}</Text>
                  </Flex>
                )}

                <Text fontSize="xs" fontWeight="700" color="#0f172a" textTransform="uppercase" letterSpacing="0.05em">
                  Company Information
                </Text>
                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Company Name *</Text>
                    <Input size="sm" value={createForm.name} onChange={e => setCreateForm({ ...createForm, name: e.target.value })} placeholder="e.g. Horizon Civil Engineering Ltd" required borderColor="#e2e8f0" />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Registered Alias / Code</Text>
                    <Input size="sm" value={createForm.code} onChange={e => setCreateForm({ ...createForm, code: e.target.value })} placeholder="Auto-generated if empty" borderColor="#e2e8f0" />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Company Email *</Text>
                    <Input size="sm" type="email" value={createForm.email} onChange={e => setCreateForm({ ...createForm, email: e.target.value })} placeholder="info@company.com" required borderColor="#e2e8f0" />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Phone</Text>
                    <Input size="sm" value={createForm.phone} onChange={e => setCreateForm({ ...createForm, phone: e.target.value })} placeholder="+234 ..." borderColor="#e2e8f0" />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Country</Text>
                    <Input size="sm" value={createForm.country} onChange={e => setCreateForm({ ...createForm, country: e.target.value })} borderColor="#e2e8f0" />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Industry</Text>
                    <Input size="sm" value={createForm.industry} onChange={e => setCreateForm({ ...createForm, industry: e.target.value })} borderColor="#e2e8f0" />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Business Address</Text>
                    <Input size="sm" value={createForm.address} onChange={e => setCreateForm({ ...createForm, address: e.target.value })} borderColor="#e2e8f0" />
                  </Box>
                  <SimpleGrid columns={2} gap={2}>
                    <Box>
                      <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Currency</Text>
                      <Input size="sm" value={createForm.currency} onChange={e => setCreateForm({ ...createForm, currency: e.target.value })} borderColor="#e2e8f0" />
                    </Box>
                    <Box>
                      <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Tax ID / TIN</Text>
                      <Input size="sm" value={createForm.taxNumber} onChange={e => setCreateForm({ ...createForm, taxNumber: e.target.value })} borderColor="#e2e8f0" />
                    </Box>
                  </SimpleGrid>
                </SimpleGrid>

                <Text fontSize="xs" fontWeight="700" color="#0f172a" textTransform="uppercase" letterSpacing="0.05em" pt={2} borderTop="1px solid #f1f5f9">
                  Initial Company Administrator (Managing Director)
                </Text>
                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Admin Full Name *</Text>
                    <Input size="sm" value={createForm.adminName} onChange={e => setCreateForm({ ...createForm, adminName: e.target.value, contactPerson: e.target.value })} required borderColor="#e2e8f0" />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Admin Login Email *</Text>
                    <Input size="sm" type="email" value={createForm.adminEmail} onChange={e => setCreateForm({ ...createForm, adminEmail: e.target.value })} required borderColor="#e2e8f0" />
                  </Box>
                  <Box gridColumn={{ sm: 'span 2' }}>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Initial Password (optional — min 8 chars to create Auth login immediately)</Text>
                    <Input size="sm" type="password" value={createForm.adminPassword} onChange={e => setCreateForm({ ...createForm, adminPassword: e.target.value })} placeholder="Leave blank if admin already has a Supabase Auth account" borderColor="#e2e8f0" />
                  </Box>
                </SimpleGrid>

                <Text fontSize="xs" fontWeight="700" color="#0f172a" textTransform="uppercase" letterSpacing="0.05em" pt={2} borderTop="1px solid #f1f5f9">
                  Account Status & Subscription
                </Text>
                <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3}>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Plan</Text>
                    <Input size="sm" value={createForm.subscriptionPlan} onChange={e => setCreateForm({ ...createForm, subscriptionPlan: e.target.value })} borderColor="#e2e8f0" />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Trial / Plan State</Text>
                    <NativeSelect.Root size="sm">
                      <NativeSelect.Field value={createForm.trialStatus} onChange={e => setCreateForm({ ...createForm, trialStatus: e.target.value as any })} borderColor="#e2e8f0">
                        <option value="active">Trial Active</option>
                        <option value="converted">Converted (Paid)</option>
                        <option value="expired">Expired</option>
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Trial End Date</Text>
                    <Input size="sm" type="date" value={createForm.trialEndDate} onChange={e => setCreateForm({ ...createForm, trialEndDate: e.target.value })} borderColor="#e2e8f0" />
                  </Box>
                </SimpleGrid>

                <Flex justify="flex-end" gap={2.5} pt={3} borderTop="1px solid #f1f5f9">
                  <Button size="sm" variant="outline" borderColor="#e2e8f0" onClick={() => setShowCreateModal(false)}>
                    Close
                  </Button>
                  <Button type="submit" size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} disabled={actionBusy}>
                    <UserCheck size={14} />
                    <Text ml={1.5}>{actionBusy ? 'Creating...' : 'Create Company Workspace'}</Text>
                  </Button>
                </Flex>
              </VStack>
            </form>
          </Box>
        </Box>
      )}

      {/* ==================== MANAGE / EDIT COMPANY MODAL ==================== */}
      {liveSelectedCompany && (
        <Box
          position="fixed"
          inset={0}
          bg="rgba(15, 23, 42, 0.45)"
          zIndex={1000}
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={4}
          onClick={() => setSelectedCompany(null)}
        >
          <Box
            bg="white"
            borderRadius="12px"
            border="1px solid #e2e8f0"
            maxW="720px"
            w="100%"
            maxH="92vh"
            overflowY="auto"
            onClick={e => e.stopPropagation()}
          >
            <Flex justify="space-between" align="center" px={6} py={4} borderBottom="1px solid #e2e8f0">
              <Box>
                <Heading size="sm" color="#0f172a">{liveSelectedCompany.name}</Heading>
                <Text fontSize="xs" color="#64748b" fontFamily="'JetBrains Mono', monospace">
                  Company ID #{liveSelectedCompany.id} • Alias: {liveSelectedCompany.code}
                </Text>
              </Box>
              <button
                type="button"
                onClick={() => setSelectedCompany(null)}
                aria-label="Close"
                style={{ border: '1px solid #e2e8f0', background: '#fff', borderRadius: 6, width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}
              >
                <X size={16} />
              </button>
            </Flex>

            <VStack align="stretch" gap={4} p={6}>
              {actionFeedback && (
                <Flex
                  p={3}
                  borderRadius="8px"
                  bg={actionFeedback.type === 'success' ? '#f0fdf4' : '#fef2f2'}
                  border={`1px solid ${actionFeedback.type === 'success' ? '#bbf7d0' : '#fecaca'}`}
                  gap={2}
                  align="center"
                >
                  {actionFeedback.type === 'success' ? <CheckCircle2 size={15} color="#15803d" /> : <AlertTriangle size={15} color="#b91c1c" />}
                  <Text fontSize="xs" color={actionFeedback.type === 'success' ? '#15803d' : '#b91c1c'}>{actionFeedback.text}</Text>
                </Flex>
              )}

              <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                <Box>
                  <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Company Name</Text>
                  <Input size="sm" value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} borderColor="#e2e8f0" />
                </Box>
                <Box>
                  <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Alias / Code</Text>
                  <Input size="sm" value={editForm.code} onChange={e => setEditForm({ ...editForm, code: e.target.value })} borderColor="#e2e8f0" />
                </Box>
                <Box>
                  <HStack gap={1} mb={1}><Mail size={11} color="#64748b" /><Text fontSize="11px" fontWeight="600" color="#475569">Email</Text></HStack>
                  <Input size="sm" value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} borderColor="#e2e8f0" />
                </Box>
                <Box>
                  <HStack gap={1} mb={1}><Phone size={11} color="#64748b" /><Text fontSize="11px" fontWeight="600" color="#475569">Phone</Text></HStack>
                  <Input size="sm" value={editForm.phone} onChange={e => setEditForm({ ...editForm, phone: e.target.value })} borderColor="#e2e8f0" />
                </Box>
                <Box>
                  <HStack gap={1} mb={1}><Globe size={11} color="#64748b" /><Text fontSize="11px" fontWeight="600" color="#475569">Country</Text></HStack>
                  <Input size="sm" value={editForm.country} onChange={e => setEditForm({ ...editForm, country: e.target.value })} borderColor="#e2e8f0" />
                </Box>
                <Box>
                  <HStack gap={1} mb={1}><Briefcase size={11} color="#64748b" /><Text fontSize="11px" fontWeight="600" color="#475569">Industry</Text></HStack>
                  <Input size="sm" value={editForm.industry} onChange={e => setEditForm({ ...editForm, industry: e.target.value })} borderColor="#e2e8f0" />
                </Box>
                <Box>
                  <HStack gap={1} mb={1}><MapPin size={11} color="#64748b" /><Text fontSize="11px" fontWeight="600" color="#475569">Address</Text></HStack>
                  <Input size="sm" value={editForm.address} onChange={e => setEditForm({ ...editForm, address: e.target.value })} borderColor="#e2e8f0" />
                </Box>
                <Box>
                  <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Contact Person</Text>
                  <Input size="sm" value={editForm.contactPerson} onChange={e => setEditForm({ ...editForm, contactPerson: e.target.value })} borderColor="#e2e8f0" />
                </Box>
              </SimpleGrid>

              <Box borderTop="1px solid #f1f5f9" pt={3}>
                <Text fontSize="xs" fontWeight="700" color="#0f172a" textTransform="uppercase" letterSpacing="0.05em" mb={2.5}>
                  Subscription & Trial
                </Text>
                <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3}>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Plan Name</Text>
                    <Input size="sm" value={editForm.subscriptionPlan} onChange={e => setEditForm({ ...editForm, subscriptionPlan: e.target.value })} borderColor="#e2e8f0" />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>State</Text>
                    <NativeSelect.Root size="sm">
                      <NativeSelect.Field value={editForm.trialStatus} onChange={e => setEditForm({ ...editForm, trialStatus: e.target.value as any })} borderColor="#e2e8f0">
                        <option value="converted">Converted (Paid)</option>
                        <option value="active">Trial Active</option>
                        <option value="expired">Trial Expired</option>
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Trial End Date</Text>
                    <Input size="sm" type="date" value={editForm.trialEndDate} onChange={e => setEditForm({ ...editForm, trialEndDate: e.target.value })} borderColor="#e2e8f0" />
                  </Box>
                </SimpleGrid>
              </Box>

              <Box>
                <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Reason (recorded in platform log)</Text>
                <Textarea size="sm" rows={2} value={editForm.reason} onChange={e => setEditForm({ ...editForm, reason: e.target.value })} placeholder="Optional administrative note..." borderColor="#e2e8f0" />
              </Box>

              <Flex justify="space-between" align="center" flexWrap="wrap" gap={2.5} pt={2}>
                <Button
                  size="sm"
                  bg={liveSelectedCompany.isActive === false ? '#15803d' : '#b91c1c'}
                  color="white"
                  _hover={{ opacity: 0.92 }}
                  disabled={actionBusy}
                  onClick={() => handleToggleActive(liveSelectedCompany, liveSelectedCompany.isActive === false)}
                >
                  {liveSelectedCompany.isActive === false ? <Power size={14} /> : <Ban size={14} />}
                  <Text ml={1.5}>{liveSelectedCompany.isActive === false ? 'Activate Account' : 'Suspend Account'}</Text>
                </Button>
                <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} disabled={actionBusy} onClick={() => handleSaveCompanyEdit(liveSelectedCompany)}>
                  <CheckCircle2 size={14} />
                  <Text ml={1.5}>Save Company Changes</Text>
                </Button>
              </Flex>
            </VStack>
          </Box>
        </Box>
      )}

      {/* ==================== SUPPORT TICKET MODAL ==================== */}
      {selectedTicket && (
        <Box
          position="fixed"
          inset={0}
          bg="rgba(15, 23, 42, 0.45)"
          zIndex={1000}
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={4}
          onClick={() => setSelectedTicket(null)}
        >
          <Box
            bg="white"
            borderRadius="12px"
            border="1px solid #e2e8f0"
            maxW="580px"
            w="100%"
            onClick={e => e.stopPropagation()}
          >
            <Flex justify="space-between" align="center" px={6} py={4} borderBottom="1px solid #e2e8f0">
              <Box>
                <Heading size="sm" color="#0f172a">{selectedTicket.subject}</Heading>
                <Text fontSize="xs" color="#64748b">{selectedTicket.companyName} • {selectedTicket.submittedByEmail}</Text>
              </Box>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                aria-label="Close"
                style={{ border: '1px solid #e2e8f0', background: '#fff', borderRadius: 6, width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}
              >
                <X size={16} />
              </button>
            </Flex>
            <VStack align="stretch" gap={4} p={6}>
              <Box bg="#f8fafc" border="1px solid #e2e8f0" borderRadius="8px" p={4}>
                <Text fontSize="xs" color="#334155" whiteSpace="pre-wrap">{selectedTicket.message}</Text>
              </Box>
              <Box>
                <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Status</Text>
                <NativeSelect.Root size="sm">
                  <NativeSelect.Field value={ticketStatus} onChange={e => setTicketStatus(e.target.value as any)} borderColor="#e2e8f0">
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
              </Box>
              <Box>
                <Text fontSize="11px" fontWeight="600" color="#475569" mb={1}>Super Admin Notes / Response</Text>
                <Textarea size="sm" rows={3} value={ticketNotes} onChange={e => setTicketNotes(e.target.value)} borderColor="#e2e8f0" />
              </Box>
              <Flex justify="flex-end" gap={2}>
                <Button size="sm" variant="outline" borderColor="#e2e8f0" onClick={() => setSelectedTicket(null)}>Close</Button>
                <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} disabled={actionBusy} onClick={handleSaveTicketUpdate}>
                  Save Update
                </Button>
              </Flex>
            </VStack>
          </Box>
        </Box>
      )}
    </Box>
  );
};
