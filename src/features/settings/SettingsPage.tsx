import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Badge,
  SimpleGrid,
  Card,
  Input,
  Stack,
  Table,
  NativeSelect,
  HStack
} from '@chakra-ui/react';
import { useERP } from '../../context/ERPContext';
import {
  Sliders,
  Building2,
  Shield,
  CheckCircle2,
  Lock,
  Plus,
  Save,
  History,
  Activity,
  ShieldCheck,
  Terminal,
  ExternalLink,
  CalendarDays,
  Briefcase,
  Globe,
  Power,
  Ban,
  Upload,
  Trash2,
  Image as ImageIcon
} from 'lucide-react';
import { UserAccessManagementTab } from './components/UserAccessManagementTab';
import { HelpTip } from '../../components/common/InfoTooltip';
import { normalizeRoleName } from '../../services/rbacService';
import logoImg from '../../assets/Minimalist Blue Architectural Growth Logo.png';

type SettingsTabKey =
  | 'company'
  | 'users'
  | 'modules'
  | 'platform-tenants'
  | 'platform-logins'
  | 'system';

export const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    activeCompany,
    companies,
    setActiveCompanyId,
    updateCompany,
    systemLogs,
    authLogs,
    departments,
    warehouses,
    projects,
    employees,
    currentUser,
    activeRole,
    canAccessModule,
    canPerform,
    mandatoryRequisitionOffices,
    updateMandatoryRequisitionOffices,
    mandatoryLoanOffices,
    updateMandatoryLoanOffices,
    companyLeavePolicy,
    updateCompanyLeavePolicy
  } = useERP();

  const isSuperAdmin = normalizeRoleName(currentUser?.role) === 'Super Admin';
  const canViewUserManagement = isSuperAdmin || canAccessModule('users') || canAccessModule('roles');
  const canViewGeneralSettings = isSuperAdmin || canAccessModule('settings');
  const canViewAuditLogs = isSuperAdmin || canAccessModule('audit_logs') || canAccessModule('settings');
  const canEditCompany = isSuperAdmin || canPerform('settings', 'edit');

  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');

  const allowedTabs = React.useMemo(() => {
    const tabs: SettingsTabKey[] = [];
    if (canViewGeneralSettings) tabs.push('company');
    if (canViewUserManagement) tabs.push('users');
    if (canViewGeneralSettings || canViewUserManagement) tabs.push('modules');
    if (isSuperAdmin) {
      tabs.push('platform-tenants', 'platform-logins', 'system');
    }
    return tabs;
  }, [canViewGeneralSettings, canViewUserManagement, isSuperAdmin]);

  const [activeTab, setActiveTab] = useState<SettingsTabKey>(() => {
    if (urlTab && allowedTabs.includes(urlTab as SettingsTabKey)) {
      return urlTab as SettingsTabKey;
    }
    if (!canViewGeneralSettings && canViewUserManagement) return 'users';
    return 'company';
  });

  useEffect(() => {
    if (urlTab === 'audit' && canViewAuditLogs) {
      navigate('/audit-logs', { replace: true });
      return;
    }
    if (urlTab && allowedTabs.includes(urlTab as SettingsTabKey)) {
      setActiveTab(urlTab as SettingsTabKey);
    } else if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
  }, [urlTab, allowedTabs, activeTab, canViewAuditLogs, navigate]);

  const switchTab = (tab: SettingsTabKey) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  // Company Properties Form
  const [formData, setFormData] = useState({
    name: activeCompany.name || '',
    code: activeCompany.code || '',
    currency: activeCompany.currency || '₦',
    themeColor: activeCompany.themeColor || '#2563eb',
    logoPath: activeCompany.logoPath || '',
    address: activeCompany.address || '',
    taxNumber: activeCompany.taxNumber || '',
    phone: activeCompany.phone || '',
    email: activeCompany.email || '',
    website: activeCompany.website || '',
    contactPerson: activeCompany.contactPerson || '',
    country: activeCompany.country || 'Nigeria',
    industry: activeCompany.industry || 'Construction & Civil Engineering'
  });

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [logoSavedNote, setLogoSavedNote] = useState('');
  const logoFileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Business Policies: Mandatory Requisition Offices
  const [selectedOffices, setSelectedOffices] = useState<string[]>(
    () => mandatoryRequisitionOffices || ['Finance Manager', 'Project Manager']
  );
  const [newOfficeInput, setNewOfficeInput] = useState('');
  const [policySavedToast, setPolicySavedToast] = useState(false);

  // Business Policies: Mandatory Loan Approver Offices
  const [selectedLoanOffices, setSelectedLoanOffices] = useState<string[]>(
    () => mandatoryLoanOffices || ['HR Manager', 'Finance Manager']
  );
  const [newLoanOfficeInput, setNewLoanOfficeInput] = useState('');
  const [loanPolicySavedToast, setLoanPolicySavedToast] = useState(false);

  // Business Policies: Leave Policy
  const [leaveDays, setLeaveDays] = useState<number>(companyLeavePolicy?.defaultAnnualDays ?? 21);
  const [leaveUnit, setLeaveUnit] = useState<'working_days' | 'calendar_days'>(
    companyLeavePolicy?.leaveUnit || 'working_days'
  );
  const [allowUnpaidOverflow, setAllowUnpaidOverflow] = useState<boolean>(
    companyLeavePolicy?.allowUnpaidOverflow ?? true
  );
  const [leavePolicyToast, setLeavePolicyToast] = useState(false);

  useEffect(() => {
    if (mandatoryRequisitionOffices) {
      setSelectedOffices(mandatoryRequisitionOffices);
    }
  }, [mandatoryRequisitionOffices]);

  useEffect(() => {
    if (mandatoryLoanOffices) {
      setSelectedLoanOffices(mandatoryLoanOffices);
    }
  }, [mandatoryLoanOffices]);

  useEffect(() => {
    if (companyLeavePolicy) {
      setLeaveDays(companyLeavePolicy.defaultAnnualDays ?? 21);
      setLeaveUnit(companyLeavePolicy.leaveUnit || 'working_days');
      setAllowUnpaidOverflow(companyLeavePolicy.allowUnpaidOverflow ?? true);
    }
  }, [companyLeavePolicy]);

  useEffect(() => {
    setFormData({
      name: activeCompany.name || '',
      code: activeCompany.code || '',
      currency: activeCompany.currency || '₦',
      themeColor: activeCompany.themeColor || '#2563eb',
      logoPath: activeCompany.logoPath || '',
      address: activeCompany.address || '',
      taxNumber: activeCompany.taxNumber || '',
      phone: activeCompany.phone || '',
      email: activeCompany.email || '',
      website: activeCompany.website || '',
      contactPerson: activeCompany.contactPerson || '',
      country: activeCompany.country || 'Nigeria',
      industry: activeCompany.industry || 'Construction & Civil Engineering'
    });
    setLogoError('');
  }, [activeCompany.id]);

  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      logoPath: activeCompany.logoPath || ''
    }));
  }, [activeCompany.logoPath]);

  const canManagePolicy = isSuperAdmin || activeRole === 'Managing Director' || canPerform('settings', 'edit');

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLogo = (formData.logoPath || '').trim();
    if (trimmedLogo && !/^(data:image\/|https?:\/\/|\/)/i.test(trimmedLogo)) {
      setLogoError('Logo URL must start with https://, http://, /, or be an uploaded image.');
      return;
    }
    setLogoError('');
    updateCompany(activeCompany.id, { ...formData, logoPath: trimmedLogo });
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLogoError('');
    if (!file.type.startsWith('image/')) {
      setLogoError('Please select a valid image file (PNG, JPG, WebP, or SVG).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLogoError('Logo image must be smaller than 5 MB.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      try {
        const maxDim = 360;
        const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
        const width = Math.max(1, Math.round((img.width || maxDim) * scale));
        const height = Math.max(1, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setLogoError('Unable to process logo image in this browser.');
          URL.revokeObjectURL(objectUrl);
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/png');
        setFormData(prev => ({ ...prev, logoPath: dataUrl }));
        updateCompany(activeCompany.id, { logoPath: dataUrl });
        setLogoSavedNote('Company logo updated and applied across the workspace.');
        setTimeout(() => setLogoSavedNote(''), 3500);
      } catch {
        setLogoError('Failed to process the selected image. Try another PNG or JPG file.');
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setLogoError('Could not read the selected image file.');
    };
    img.src = objectUrl;
  };

  const handleRemoveLogo = () => {
    setLogoError('');
    setFormData(prev => ({ ...prev, logoPath: '' }));
    updateCompany(activeCompany.id, { logoPath: '' });
    setLogoSavedNote('Custom logo removed. Default emblem restored.');
    setTimeout(() => setLogoSavedNote(''), 3500);
  };

  const handleSaveOfficesPolicy = () => {
    updateMandatoryRequisitionOffices(selectedOffices);
    setPolicySavedToast(true);
    setTimeout(() => setPolicySavedToast(false), 3500);
  };

  const handleSaveLoanOfficesPolicy = () => {
    updateMandatoryLoanOffices(selectedLoanOffices);
    setLoanPolicySavedToast(true);
    setTimeout(() => setLoanPolicySavedToast(false), 3500);
  };

  const handleSaveLeavePolicy = () => {
    updateCompanyLeavePolicy({
      defaultAnnualDays: Math.max(1, Number(leaveDays) || 21),
      leaveUnit,
      allowUnpaidOverflow
    });
    setLeavePolicyToast(true);
    setTimeout(() => setLeavePolicyToast(false), 3500);
  };

  const modulesList = [
    { key: 'projects', label: 'Projects & Sites', desc: 'Civil progress tracking, daily logs & RFIs' },
    { key: 'requisitions', label: 'Requisitions', desc: 'Site material requests and approval chain' },
    { key: 'inventory', label: 'Stores & Inventory', desc: 'Central stock control, SKU catalog & reorder alerts' },
    { key: 'procurement', label: 'Procurement & PO', desc: 'Vendor orders and Goods Receipt Notes' },
    { key: 'hr', label: 'HR & Personnel', desc: 'Staff directory, attendance, leaves & loans' },
    { key: 'payroll', label: 'Payroll & Payslips', desc: 'Monthly salary runs, component editing & payslip delivery' },
    { key: 'rmc', label: 'Ready-Mix Concrete', desc: 'Batching yard ticket tracking & QA cylinder tests' },
    { key: 'contracts', label: 'Contract Admin', desc: 'Tender lifecycle, claims, legal variations' },
    { key: 'accounting', label: 'Accounting & Ledger', desc: 'Chart of accounts and financial statements' },
    { key: 'audit_logs', label: 'Audit Logs', desc: 'Compliance trail separated from system integrity diagnostics' },
    { key: 'chat', label: 'Team Live Chat', desc: 'Inter-department field and HQ messaging' }
  ];

  const activeStaffCount = employees.filter(e => e.status === 'Active' || !e.status).length;

  return (
    <Box pb={10}>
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
              <Sliders size={22} />
            </Box>
            <Box>
              <Heading size="lg" color="#0f172a" display="flex" alignItems="center" gap={1.5}>
                <span>ERP Settings</span>
                <HelpTip
                  title="Company vs Platform Settings"
                  text="Manage your active company's properties, operational policies, and staff permissions here. Platform-wide Super Admin controls are isolated in their own section."
                />
              </Heading>
              <Text fontSize="xs" color="#64748b" mt={0.5}>
                Central management hub for <strong>{activeCompany.name}</strong> ({activeCompany.code}) properties, business policies, and access governance.
              </Text>
            </Box>
          </Flex>
        </Box>

        <HStack gap={2} wrap="wrap">
          {canViewAuditLogs && (
            <Button
              size="sm"
              variant="outline"
              bg="white"
              borderColor="blue.200"
              color="blue.700"
              onClick={() => navigate('/audit-logs')}
            >
              <History size={14} />
              Open Audit Logs
              <ExternalLink size={12} />
            </Button>
          )}
          {saveSuccess && (
            <Badge colorPalette="green" size="md" p={2} borderRadius="8px">
              <CheckCircle2 size={15} /> Company Settings Saved
            </Badge>
          )}
        </HStack>
      </Flex>

      {/* Structured Navigation: Company Settings vs Platform Administration (Super Admin Only) */}
      <Box bg="white" borderRadius="14px" border="1px solid #e2e8f0" p={3} mb={6}>
        <Flex direction={{ base: 'column', '2xl': 'row' }} gap={4} justify="space-between" align={{ base: 'stretch', '2xl': 'center' }}>
          {/* Company-Level Settings Group */}
          <Box minW="0" flexShrink={0}>
            <Text fontSize="10px" fontWeight="800" color="#64748b" textTransform="uppercase" letterSpacing="0.06em" mb={2} px={1}>
              Company Settings — {activeCompany.code}
            </Text>
            <Flex gap={1.5} flexWrap="nowrap" overflowX="auto" className="scrollbar-none" align="center">
              {canViewGeneralSettings && (
                <Button
                  size="sm"
                  variant={activeTab === 'company' ? 'solid' : 'ghost'}
                  colorPalette={activeTab === 'company' ? 'blue' : 'gray'}
                  onClick={() => switchTab('company')}
                  whiteSpace="nowrap"
                  flexShrink={0}
                  px={3}
                >
                  <Building2 size={14} />
                  Company & Business Config
                </Button>
              )}
              {canViewUserManagement && (
                <Button
                  size="sm"
                  variant={activeTab === 'users' ? 'solid' : 'ghost'}
                  colorPalette={activeTab === 'users' ? 'blue' : 'gray'}
                  onClick={() => switchTab('users')}
                  whiteSpace="nowrap"
                  flexShrink={0}
                  px={3}
                >
                  <Shield size={14} />
                  Staff Accounts & Access
                </Button>
              )}
              {(canViewGeneralSettings || canViewUserManagement) && (
                <Button
                  size="sm"
                  variant={activeTab === 'modules' ? 'solid' : 'ghost'}
                  colorPalette={activeTab === 'modules' ? 'blue' : 'gray'}
                  onClick={() => switchTab('modules')}
                  whiteSpace="nowrap"
                  flexShrink={0}
                  px={3}
                >
                  <ShieldCheck size={14} />
                  Role Access Matrix
                </Button>
              )}
            </Flex>
          </Box>

          {/* Platform-Wide Administration Group (Super Admin ONLY) */}
          {isSuperAdmin && (
            <Box
              minW="0"
              pl={{ '2xl': 4 }}
              pt={{ base: 3, '2xl': 0 }}
              borderTop={{ base: '1px solid #e2e8f0', '2xl': 'none' }}
              borderLeft={{ base: 'none', '2xl': '1px solid #e2e8f0' }}
            >
              <HStack gap={1.5} mb={2} px={1}>
                <Badge colorPalette="blue" size="xs" variant="solid">SUPER ADMIN</Badge>
                <Text fontSize="10px" fontWeight="800" color="blue.700" textTransform="uppercase" letterSpacing="0.06em">
                  Platform Administration
                </Text>
              </HStack>
              <Flex gap={1.5} flexWrap="nowrap" overflowX="auto" className="scrollbar-none" align="center">
                <Button
                  size="sm"
                  variant={activeTab === 'platform-tenants' ? 'solid' : 'ghost'}
                  colorPalette={activeTab === 'platform-tenants' ? 'blue' : 'gray'}
                  onClick={() => switchTab('platform-tenants')}
                  whiteSpace="nowrap"
                  flexShrink={0}
                  px={3}
                >
                  <Globe size={14} />
                  Companies ({companies.length})
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'platform-logins' ? 'solid' : 'ghost'}
                  colorPalette={activeTab === 'platform-logins' ? 'blue' : 'gray'}
                  onClick={() => switchTab('platform-logins')}
                  whiteSpace="nowrap"
                  flexShrink={0}
                  px={3}
                >
                  <Activity size={14} />
                  Login Activity ({authLogs.length})
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'system' ? 'solid' : 'ghost'}
                  colorPalette={activeTab === 'system' ? 'blue' : 'gray'}
                  onClick={() => switchTab('system')}
                  whiteSpace="nowrap"
                  flexShrink={0}
                  px={3}
                >
                  <Terminal size={14} />
                  Integrity Logs ({systemLogs.length})
                </Button>
              </Flex>
            </Box>
          )}
        </Flex>
      </Box>

      {/* TAB 1: COMPANY PROFILE & BUSINESS CONFIGURATION */}
      {activeTab === 'company' && (
        <Stack gap={6}>
          <SimpleGrid columns={{ base: 1, lg: 3 }} gap={6}>
            {/* Active Company Properties Editor */}
            <Box gridColumn={{ lg: 'span 2' }}>
              <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={6}>
                <Flex align="center" gap={3} pb={4} borderBottom="1px solid #e2e8f0" mb={4}>
                  <Box
                    w="44px"
                    h="44px"
                    borderRadius="10px"
                    bg={formData.logoPath ? '#ffffff' : formData.themeColor}
                    border={formData.logoPath ? '1px solid #e2e8f0' : 'none'}
                    color="white"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    overflow="hidden"
                    flexShrink={0}
                    p={formData.logoPath ? 1 : 0}
                  >
                    {formData.logoPath ? (
                      <img
                        src={formData.logoPath}
                        alt={`${formData.name || 'Company'} Logo`}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.src = logoImg;
                        }}
                        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                      />
                    ) : (
                      <Building2 size={22} />
                    )}
                  </Box>
                  <Box>
                    <Heading size="md" color="#0f172a">
                      Company Properties & Branding
                    </Heading>
                    <Text fontSize="xs" color="#64748b">
                      Legal identity, company logo, financial currency, tax credentials, and contact metadata for {activeCompany.name}.
                    </Text>
                  </Box>
                </Flex>

                {saveSuccess && (
                  <Box p={3} mb={4} borderRadius="8px" bg="#f1f5f9" border="1px solid #e2e8f0" color="#0f172a" fontSize="xs" display="flex" alignItems="center" gap={2}>
                    <CheckCircle2 size={16} color="#16a34a" />
                    <Text fontWeight="medium">Company properties saved for {activeCompany.name}.</Text>
                  </Box>
                )}

                <form onSubmit={handleSaveCompany}>
                  <Stack gap={4}>
                    {/* Company Logo Upload & Branding */}
                    <Box p={4} bg="#f8fafc" border="1px solid #e2e8f0" borderRadius="12px">
                      <Flex
                        direction={{ base: 'column', sm: 'row' }}
                        align={{ base: 'flex-start', sm: 'center' }}
                        justify="space-between"
                        gap={4}
                      >
                        <Flex align="center" gap={3.5}>
                          <Box
                            w="64px"
                            h="64px"
                            borderRadius="12px"
                            bg="#ffffff"
                            border="1px solid #cbd5e1"
                            display="flex"
                            alignItems="center"
                            justifyContent="center"
                            overflow="hidden"
                            flexShrink={0}
                            p={1.5}
                          >
                            {formData.logoPath ? (
                              <img
                                src={formData.logoPath}
                                alt={`${formData.name || 'Company'} Logo Preview`}
                                referrerPolicy="no-referrer"
                                onError={() => setLogoError('The current logo URL could not be loaded.')}
                                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                              />
                            ) : (
                              <ImageIcon size={24} color="#94a3b8" />
                            )}
                          </Box>
                          <Box>
                            <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                              Company Logo
                            </Text>
                            <Text fontSize="11px" color="#64748b" mt={0.5}>
                              Displayed in the workspace header, dashboard, purchase orders, and staff payslips.
                            </Text>
                            <Text fontSize="11px" color="#64748b" mt={0.5}>
                              PNG, JPG, WebP, or SVG · Max 5 MB
                            </Text>
                          </Box>
                        </Flex>

                        {canEditCompany && (
                          <Flex gap={2} wrap="wrap" flexShrink={0}>
                            <input
                              ref={logoFileInputRef}
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                              onChange={handleLogoFileChange}
                              style={{ display: 'none' }}
                            />
                            <Button
                              type="button"
                              size="xs"
                              bg="#2563eb"
                              color="white"
                              _hover={{ bg: '#1d4ed8' }}
                              onClick={() => logoFileInputRef.current?.click()}
                              px={3}
                            >
                              <Upload size={13} />
                              {formData.logoPath ? 'Replace Logo' : 'Upload Logo'}
                            </Button>
                            {formData.logoPath && (
                              <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                borderColor="#cbd5e1"
                                bg="#ffffff"
                                color="#475569"
                                _hover={{ bg: '#fef2f2', color: '#b91c1c', borderColor: '#fecaca' }}
                                onClick={handleRemoveLogo}
                                px={3}
                              >
                                <Trash2 size={13} />
                                Remove
                              </Button>
                            )}
                          </Flex>
                        )}
                      </Flex>

                      <Box mt={3} pt={3} borderTop="1px solid #e2e8f0">
                        <Text fontSize="11px" fontWeight="semibold" color="#475569" mb={1}>
                          Or paste a hosted logo URL
                        </Text>
                        <Input
                          size="xs"
                          bg="#ffffff"
                          value={formData.logoPath.startsWith('data:') ? '' : formData.logoPath}
                          onChange={(e) => {
                            setLogoError('');
                            setFormData({ ...formData, logoPath: e.target.value });
                          }}
                          placeholder={formData.logoPath.startsWith('data:') ? 'Uploaded image stored (paste an https:// URL to replace)' : 'https://your-company.com/logo.png'}
                          disabled={!canEditCompany}
                        />
                      </Box>

                      {logoError && (
                        <Text fontSize="xs" color="#dc2626" mt={2} fontWeight="medium">
                          {logoError}
                        </Text>
                      )}
                      {logoSavedNote && (
                        <Text fontSize="xs" color="#16a34a" mt={2} fontWeight="medium">
                          {logoSavedNote}
                        </Text>
                      )}
                    </Box>
                    <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Company Legal Name *</Text>
                        <Input
                          size="sm"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          disabled={!canEditCompany}
                          required
                        />
                      </Box>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Company Code *</Text>
                        <Input
                          size="sm"
                          value={formData.code}
                          onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                          disabled={!canEditCompany}
                          required
                        />
                      </Box>
                    </SimpleGrid>

                    <SimpleGrid columns={{ base: 1, md: 3 }} gap={4}>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Operating Currency</Text>
                        <NativeSelect.Root size="sm" disabled={!canEditCompany}>
                          <NativeSelect.Field
                            value={formData.currency}
                            onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                          >
                            <option value="₦">₦ (NGN — Nigerian Naira)</option>
                            <option value="$">$ (USD — US Dollar)</option>
                            <option value="£">£ (GBP — British Pound)</option>
                            <option value="€">€ (EUR — Euro)</option>
                            <option value="GH₵">GH₵ (GHS — Ghanaian Cedi)</option>
                          </NativeSelect.Field>
                        </NativeSelect.Root>
                      </Box>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Industry Sector</Text>
                        <Input
                          size="sm"
                          value={formData.industry}
                          onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                          disabled={!canEditCompany}
                        />
                      </Box>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Country / Jurisdiction</Text>
                        <Input
                          size="sm"
                          value={formData.country}
                          onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                          disabled={!canEditCompany}
                        />
                      </Box>
                    </SimpleGrid>

                    <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Primary Contact Person</Text>
                        <Input
                          size="sm"
                          value={formData.contactPerson}
                          onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                          placeholder="Managing Director / Operations Lead"
                          disabled={!canEditCompany}
                        />
                      </Box>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Brand Accent Color</Text>
                        <Flex gap={2}>
                          <Input
                            size="sm"
                            type="color"
                            w="50px"
                            p={1}
                            value={formData.themeColor}
                            onChange={(e) => setFormData({ ...formData, themeColor: e.target.value })}
                            disabled={!canEditCompany}
                          />
                          <Input
                            size="sm"
                            value={formData.themeColor}
                            onChange={(e) => setFormData({ ...formData, themeColor: e.target.value })}
                            disabled={!canEditCompany}
                          />
                        </Flex>
                      </Box>
                    </SimpleGrid>

                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Registered Head Office Address</Text>
                      <Input
                        size="sm"
                        value={formData.address}
                        onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                        disabled={!canEditCompany}
                      />
                    </Box>

                    <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Tax ID / TIN Number</Text>
                        <Input
                          size="sm"
                          value={formData.taxNumber}
                          onChange={(e) => setFormData({ ...formData, taxNumber: e.target.value })}
                          disabled={!canEditCompany}
                        />
                      </Box>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Corporate Website</Text>
                        <Input
                          size="sm"
                          value={formData.website}
                          onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                          placeholder="https://company.com"
                          disabled={!canEditCompany}
                        />
                      </Box>
                    </SimpleGrid>

                    <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Corporate Phone</Text>
                        <Input
                          size="sm"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          disabled={!canEditCompany}
                        />
                      </Box>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Corporate Email</Text>
                        <Input
                          size="sm"
                          type="email"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          disabled={!canEditCompany}
                        />
                      </Box>
                    </SimpleGrid>

                    <Flex justify="flex-end" mt={2}>
                      <Button size="sm" bg="#2563eb" color="white" type="submit" px={5} disabled={!canEditCompany}>
                        <Save size={15} /> Save Company Properties
                      </Button>
                    </Flex>
                  </Stack>
                </form>
              </Card.Root>
            </Box>

            {/* Right Column: Business Structure Summary + Tenant Isolation Badge */}
            <Stack gap={4}>
              <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
                <Flex align="center" gap={2} mb={3}>
                  <Briefcase size={16} color="#2563eb" />
                  <Heading size="sm" color="#0f172a">Business Snapshot</Heading>
                </Flex>
                <SimpleGrid columns={2} gap={3}>
                  <Box p={3} bg="slate.50" borderRadius="10px" border="1px solid #e2e8f0">
                    <Text fontSize="10px" fontWeight="700" color="#64748b" textTransform="uppercase">Departments</Text>
                    <Text fontSize="xl" fontWeight="900" color="#0f172a">{departments.length}</Text>
                  </Box>
                  <Box p={3} bg="slate.50" borderRadius="10px" border="1px solid #e2e8f0">
                    <Text fontSize="10px" fontWeight="700" color="#64748b" textTransform="uppercase">Active Staff</Text>
                    <Text fontSize="xl" fontWeight="900" color="#0f172a">{activeStaffCount}</Text>
                  </Box>
                  <Box p={3} bg="slate.50" borderRadius="10px" border="1px solid #e2e8f0">
                    <Text fontSize="10px" fontWeight="700" color="#64748b" textTransform="uppercase">Projects</Text>
                    <Text fontSize="xl" fontWeight="900" color="#0f172a">{projects.length}</Text>
                  </Box>
                  <Box p={3} bg="slate.50" borderRadius="10px" border="1px solid #e2e8f0">
                    <Text fontSize="10px" fontWeight="700" color="#64748b" textTransform="uppercase">Warehouses</Text>
                    <Text fontSize="xl" fontWeight="900" color="#0f172a">{warehouses.length}</Text>
                  </Box>
                </SimpleGrid>
              </Card.Root>

              <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5}>
                <Flex align="center" gap={2} mb={2}>
                  <CalendarDays size={16} color="#2563eb" />
                  <Heading size="sm" color="#0f172a">Company Leave Policy</Heading>
                </Flex>
                <Text fontSize="xs" color="#64748b" mb={3}>
                  Default annual leave entitlement applied to employees in {activeCompany.name}.
                </Text>

                {leavePolicyToast && (
                  <Box p={2} mb={3} borderRadius="8px" bg="#f1f5f9" border="1px solid #e2e8f0" color="#0f172a" fontSize="xs">
                    Company leave policy saved.
                  </Box>
                )}

                <Stack gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Annual Leave Entitlement (Days)</Text>
                    <Input
                      size="sm"
                      type="number"
                      min={1}
                      max={90}
                      value={leaveDays}
                      onChange={e => setLeaveDays(Number(e.target.value))}
                      disabled={!canManagePolicy}
                    />
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Counting Basis</Text>
                    <NativeSelect.Root size="sm" disabled={!canManagePolicy}>
                      <NativeSelect.Field
                        value={leaveUnit}
                        onChange={e => setLeaveUnit(e.target.value as 'working_days' | 'calendar_days')}
                      >
                        <option value="working_days">Working Days (Mon–Fri)</option>
                        <option value="calendar_days">Calendar Days</option>
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Flex align="center" justify="space-between" pt={1}>
                    <Text fontSize="xs" color="#334155" fontWeight="600">Allow Unpaid Overflow</Text>
                    <input
                      type="checkbox"
                      checked={allowUnpaidOverflow}
                      onChange={e => setAllowUnpaidOverflow(e.target.checked)}
                      disabled={!canManagePolicy}
                    />
                  </Flex>
                  {canManagePolicy && (
                    <Button size="xs" colorPalette="blue" onClick={handleSaveLeavePolicy}>
                      <Save size={13} /> Save Leave Policy
                    </Button>
                  )}
                </Stack>
              </Card.Root>

              <Card.Root bg="slate.50" border="1px solid #e2e8f0" borderRadius="14px" p={4}>
                <Flex align="center" gap={2} mb={1.5}>
                  <Lock size={15} color="#2563eb" />
                  <Text fontSize="xs" fontWeight="800" color="#0f172a">
                    Company Boundary Enforced
                  </Text>
                </Flex>
                <Text fontSize="xs" color="#64748b">
                  Settings on this page apply solely to <strong>{activeCompany.name}</strong>.
                  {isSuperAdmin
                    ? ' Use Platform Administration tabs above to manage multi-company tenants, login history, or system integrity logs.'
                    : ' Cross-company records are isolated by database Row-Level Security.'}
                </Text>
              </Card.Root>
            </Stack>
          </SimpleGrid>

          {/* Company Operational Governance: Mandatory Requisition Approver Offices */}
          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={6}>
            <Flex justify="space-between" align={{ sm: 'center' }} direction={{ base: 'column', sm: 'row' }} gap={2} mb={2}>
              <Flex align="center" gap={2}>
                <Box p={2} bg="#eff6ff" color="#2563eb" borderRadius="8px">
                  <ShieldCheck size={20} />
                </Box>
                <Box>
                  <Heading size="sm" color="#0f172a">
                    Mandatory Requisition Approver Offices
                  </Heading>
                  <Text fontSize="xs" color="#64748b">
                    Designate compulsory company offices that must sign off every material requisition raised across {activeCompany.name}.
                  </Text>
                </Box>
              </Flex>
              <Badge colorPalette="blue" size="sm">Company Approval Policy</Badge>
            </Flex>

            {policySavedToast && (
              <Box p={3} mb={4} borderRadius="8px" bg="#f1f5f9" border="1px solid #e2e8f0" color="#0f172a" fontSize="xs" display="flex" alignItems="center" gap={2}>
                <CheckCircle2 size={16} />
                <Text fontWeight="medium">Mandatory requisition approval offices updated for {activeCompany.name}.</Text>
              </Box>
            )}

            <SimpleGrid columns={{ base: 1, sm: 2, lg: 3 }} gap={3} my={4}>
              {[
                'Finance Manager',
                'Project Manager',
                'Managing Director',
                'Department Head',
                'Site Quantity Surveyor',
                'Procurement Officer',
                ...selectedOffices.filter(o => ![
                  'Finance Manager',
                  'Project Manager',
                  'Managing Director',
                  'Department Head',
                  'Site Quantity Surveyor',
                  'Procurement Officer'
                ].includes(o))
              ].map(office => {
                const isMandatory = selectedOffices.includes(office);
                return (
                  <Box
                    key={office}
                    p={3}
                    borderRadius="10px"
                    border={`1.5px solid ${isMandatory ? '#2563eb' : '#e2e8f0'}`}
                    bg={isMandatory ? '#eff6ff' : '#f8fafc'}
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                    cursor={canManagePolicy ? 'pointer' : 'default'}
                    onClick={() => {
                      if (!canManagePolicy) return;
                      if (isMandatory) {
                        setSelectedOffices(prev => prev.filter(o => o !== office));
                      } else {
                        setSelectedOffices(prev => [...prev, office]);
                      }
                    }}
                    transition="all 0.15s"
                  >
                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color="#0f172a">{office}</Text>
                      <Text fontSize="10px" color="#64748b">
                        {isMandatory ? 'Compulsory Review Gate' : 'Optional Approver'}
                      </Text>
                    </Box>
                    <Badge colorPalette={isMandatory ? 'blue' : 'gray'} size="xs">
                      {isMandatory ? 'Mandatory' : 'Optional'}
                    </Badge>
                  </Box>
                );
              })}
            </SimpleGrid>

            {canManagePolicy && (
              <Flex gap={2} align="center" wrap="wrap" pt={2} borderTop="1px solid #f1f5f9">
                <Input
                  size="sm"
                  maxW="300px"
                  placeholder="Add custom office (e.g. Internal Auditor, HSE Lead)"
                  value={newOfficeInput}
                  onChange={e => setNewOfficeInput(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (newOfficeInput.trim() && !selectedOffices.includes(newOfficeInput.trim())) {
                      setSelectedOffices(prev => [...prev, newOfficeInput.trim()]);
                      setNewOfficeInput('');
                    }
                  }}
                >
                  <Plus size={14} /> Add Office
                </Button>
                <Button
                  size="sm"
                  colorPalette="blue"
                  onClick={handleSaveOfficesPolicy}
                  fontWeight="bold"
                  ml="auto"
                >
                  <Save size={14} /> Save Approver Policy
                </Button>
              </Flex>
            )}
          </Card.Root>

          {/* Company Operational Governance: Mandatory Loan Approver Offices */}
          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={6}>
            <Flex justify="space-between" align={{ sm: 'center' }} direction={{ base: 'column', sm: 'row' }} gap={2} mb={2}>
              <Flex align="center" gap={2}>
                <Box p={2} bg="#eff6ff" color="#2563eb" borderRadius="8px">
                  <ShieldCheck size={20} />
                </Box>
                <Box>
                  <Heading size="sm" color="#0f172a">
                    Mandatory Loan Approver Offices
                  </Heading>
                  <Text fontSize="xs" color="#64748b">
                    Designate compulsory company offices that must sign off every staff loan and salary advance request across {activeCompany.name}.
                  </Text>
                </Box>
              </Flex>
              <Badge colorPalette="blue" size="sm">Loan Approval Policy</Badge>
            </Flex>

            {loanPolicySavedToast && (
              <Box p={3} mb={4} borderRadius="8px" bg="#f1f5f9" border="1px solid #e2e8f0" color="#0f172a" fontSize="xs" display="flex" alignItems="center" gap={2}>
                <CheckCircle2 size={16} />
                <Text fontWeight="medium">Mandatory loan approver offices updated for {activeCompany.name}.</Text>
              </Box>
            )}

            <SimpleGrid columns={{ base: 1, sm: 2, lg: 3 }} gap={3} my={4}>
              {[
                'HR Manager',
                'Finance Manager',
                'Managing Director',
                'Accountant',
                'Department Head',
                'Internal Auditor',
                ...selectedLoanOffices.filter(o => ![
                  'HR Manager',
                  'Finance Manager',
                  'Managing Director',
                  'Accountant',
                  'Department Head',
                  'Internal Auditor'
                ].includes(o))
              ].map(office => {
                const isMandatory = selectedLoanOffices.includes(office);
                return (
                  <Box
                    key={office}
                    p={3}
                    borderRadius="10px"
                    border={`1.5px solid ${isMandatory ? '#2563eb' : '#e2e8f0'}`}
                    bg={isMandatory ? '#eff6ff' : '#f8fafc'}
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                    cursor={canManagePolicy ? 'pointer' : 'default'}
                    onClick={() => {
                      if (!canManagePolicy) return;
                      if (isMandatory) {
                        setSelectedLoanOffices(prev => prev.filter(o => o !== office));
                      } else {
                        setSelectedLoanOffices(prev => [...prev, office]);
                      }
                    }}
                    transition="all 0.15s"
                  >
                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color="#0f172a">{office}</Text>
                      <Text fontSize="10px" color="#64748b">
                        {isMandatory ? 'Compulsory Review Gate' : 'Optional Approver'}
                      </Text>
                    </Box>
                    <Badge colorPalette={isMandatory ? 'blue' : 'gray'} size="xs">
                      {isMandatory ? 'Mandatory' : 'Optional'}
                    </Badge>
                  </Box>
                );
              })}
            </SimpleGrid>

            {canManagePolicy && (
              <Flex gap={2} align="center" wrap="wrap" pt={2} borderTop="1px solid #f1f5f9">
                <Input
                  size="sm"
                  maxW="300px"
                  placeholder="Add custom office (e.g. Payroll Officer, Credit Lead)"
                  value={newLoanOfficeInput}
                  onChange={e => setNewLoanOfficeInput(e.target.value)}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (newLoanOfficeInput.trim() && !selectedLoanOffices.includes(newLoanOfficeInput.trim())) {
                      setSelectedLoanOffices(prev => [...prev, newLoanOfficeInput.trim()]);
                      setNewLoanOfficeInput('');
                    }
                  }}
                >
                  <Plus size={14} /> Add Office
                </Button>
                <Button
                  size="sm"
                  colorPalette="blue"
                  onClick={handleSaveLoanOfficesPolicy}
                  fontWeight="bold"
                  ml="auto"
                >
                  <Save size={14} /> Save Loan Approver Policy
                </Button>
              </Flex>
            )}
          </Card.Root>
        </Stack>
      )}

      {/* TAB 2: STAFF ACCOUNTS & ACCESS MANAGEMENT */}
      {activeTab === 'users' && canViewUserManagement && (
        <UserAccessManagementTab initialSubView="users" />
      )}

      {/* TAB 3: ROLE ACCESS MATRIX REFERENCE */}
      {activeTab === 'modules' && (
        <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={6}>
          <Flex justify="space-between" align={{ base: 'flex-start', sm: 'center' }} direction={{ base: 'column', sm: 'row' }} gap={3} mb={4}>
            <Box>
              <Heading size="sm" color="#0f172a" mb={1}>
                Role-Based Module Authorization Reference
              </Heading>
              <Text fontSize="xs" color="#64748b">
                Baseline module permissions by corporate role. Super Admin and authorized administrators can grant or revoke individual staff access in Staff Accounts &amp; Access.
              </Text>
            </Box>
            {canViewUserManagement && (
              <Button size="xs" colorPalette="blue" onClick={() => switchTab('users')}>
                Open Live User &amp; Module Editor
              </Button>
            )}
          </Flex>

          <Box overflowX="auto">
            <Table.Root size="sm" striped minW="750px">
              <Table.Header bg="#f8fafc">
                <Table.Row>
                  <Table.ColumnHeader color="#475569">Functional Module</Table.ColumnHeader>
                  <Table.ColumnHeader color="#475569">Super Admin</Table.ColumnHeader>
                  <Table.ColumnHeader color="#475569">Managing Director</Table.ColumnHeader>
                  <Table.ColumnHeader color="#475569">Site Engineer</Table.ColumnHeader>
                  <Table.ColumnHeader color="#475569">Site QS</Table.ColumnHeader>
                  <Table.ColumnHeader color="#475569">Procurement</Table.ColumnHeader>
                  <Table.ColumnHeader color="#475569">HR / Finance</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {[
                  ...modulesList,
                  { key: 'portals', label: 'Role Portals & Switcher', desc: 'Cross-role persona switching & platform console' }
                ].map(mod => (
                  <Table.Row key={mod.key}>
                    <Table.Cell>
                      <Text fontSize="xs" fontWeight="bold" color="#0f172a">{mod.label}</Text>
                      <Text fontSize="10px" color="#64748b">{mod.desc}</Text>
                    </Table.Cell>
                    <Table.Cell><Badge colorPalette="green" size="xs">Full Platform</Badge></Table.Cell>
                    <Table.Cell>
                      {mod.key === 'portals' ? (
                        <Badge colorPalette="gray" size="xs">Super Admin Only</Badge>
                      ) : (
                        <Badge colorPalette="blue" size="xs">Company Scoped</Badge>
                      )}
                    </Table.Cell>
                    <Table.Cell>
                      {['projects', 'requisitions', 'rmc', 'chat'].includes(mod.key) ? (
                        <Badge colorPalette="blue" size="xs">Authorized</Badge>
                      ) : (
                        <Badge colorPalette="gray" size="xs">Restricted</Badge>
                      )}
                    </Table.Cell>
                    <Table.Cell>
                      {['projects', 'requisitions', 'inventory', 'contracts', 'chat'].includes(mod.key) ? (
                        <Badge colorPalette="blue" size="xs">Authorized</Badge>
                      ) : (
                        <Badge colorPalette="gray" size="xs">Restricted</Badge>
                      )}
                    </Table.Cell>
                    <Table.Cell>
                      {['procurement', 'inventory', 'requisitions', 'chat'].includes(mod.key) ? (
                        <Badge colorPalette="blue" size="xs">Authorized</Badge>
                      ) : (
                        <Badge colorPalette="gray" size="xs">Restricted</Badge>
                      )}
                    </Table.Cell>
                    <Table.Cell>
                      {['hr', 'payroll', 'accounting', 'audit_logs', 'chat'].includes(mod.key) ? (
                        <Badge colorPalette="blue" size="xs">Authorized</Badge>
                      ) : (
                        <Badge colorPalette="gray" size="xs">Restricted</Badge>
                      )}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>
        </Card.Root>
      )}

      {/* PLATFORM ADMIN TAB 1: COMPANIES & SUBSIDIARIES (SUPER ADMIN ONLY) */}
      {activeTab === 'platform-tenants' && isSuperAdmin && (
        <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={6}>
          <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={2}>
            <Box>
              <HStack gap={2} mb={1}>
                <Badge colorPalette="blue" variant="solid" size="xs">PLATFORM ADMINISTRATION</Badge>
                <Heading size="sm" color="#0f172a">Registered Companies & Subsidiaries</Heading>
              </HStack>
              <Text fontSize="xs" color="#64748b">
                Switch active workspace context or activate/suspend company tenants across the platform.
              </Text>
            </Box>
          </Flex>

          <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
            {companies.map(c => {
              const isSelected = c.id === activeCompany.id;
              return (
                <Box
                  key={c.id}
                  p={4}
                  borderRadius="12px"
                  border="1.5px solid"
                  borderColor={isSelected ? '#2563eb' : '#e2e8f0'}
                  bg={isSelected ? '#f8fafc' : 'white'}
                >
                  <Flex justify="space-between" align="flex-start" gap={3}>
                    <Flex align="center" gap={3}>
                      <Box
                        w="40px"
                        h="40px"
                        borderRadius="10px"
                        bg={c.logoPath ? '#ffffff' : (c.themeColor || '#2563eb')}
                        border={c.logoPath ? '1px solid #e2e8f0' : 'none'}
                        color="white"
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                        fontSize="xs"
                        fontWeight="bold"
                        overflow="hidden"
                        flexShrink={0}
                        p={c.logoPath ? 1 : 0}
                      >
                        {c.logoPath ? (
                          <img
                            src={c.logoPath}
                            alt={`${c.name} Logo`}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.src = logoImg;
                            }}
                            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                          />
                        ) : (
                          (c.code || 'CO').slice(0, 3)
                        )}
                      </Box>
                      <Box>
                        <HStack gap={2}>
                          <Text fontSize="sm" fontWeight="bold" color="#0f172a">{c.name}</Text>
                          {isSelected && <Badge colorPalette="blue" size="xs">Active Workspace</Badge>}
                        </HStack>
                        <Text fontSize="xs" color="#64748b">
                          {c.code} • Currency: {c.currency} • {c.country || 'Nigeria'}
                        </Text>
                        <HStack gap={2} mt={1}>
                          <Badge colorPalette={c.isActive !== false ? 'green' : 'red'} size="xs">
                            {c.isActive !== false ? 'ACTIVE' : 'SUSPENDED'}
                          </Badge>
                          {c.subscriptionPlan && (
                            <Badge colorPalette="blue" variant="subtle" size="xs">{c.subscriptionPlan}</Badge>
                          )}
                        </HStack>
                      </Box>
                    </Flex>

                    <Stack gap={1.5} align="flex-end">
                      {!isSelected && (
                        <Button size="xs" colorPalette="blue" onClick={() => setActiveCompanyId(c.id)}>
                          Switch To
                        </Button>
                      )}
                      {companies.length > 1 && (
                        <Button
                          size="xs"
                          variant="outline"
                          colorPalette={c.isActive !== false ? 'red' : 'green'}
                          onClick={() => updateCompany(c.id, { isActive: c.isActive === false })}
                        >
                          {c.isActive !== false ? <Ban size={12} /> : <Power size={12} />}
                          {c.isActive !== false ? 'Suspend' : 'Activate'}
                        </Button>
                      )}
                    </Stack>
                  </Flex>
                </Box>
              );
            })}
          </SimpleGrid>
        </Card.Root>
      )}

      {/* PLATFORM ADMIN TAB 2: USER LOGIN ACTIVITY (SUPER ADMIN ONLY) */}
      {activeTab === 'platform-logins' && isSuperAdmin && (
        <UserAccessManagementTab initialSubView="logins" />
      )}

      {/* PLATFORM ADMIN TAB 3: SYSTEM INTEGRITY LOGS (SUPER ADMIN ONLY — SEPARATE FROM AUDIT LOGS) */}
      {activeTab === 'system' && isSuperAdmin && (
        <Stack gap={4}>
          <Flex
            p={3.5}
            bg="slate.50"
            borderRadius="12px"
            border="1px solid #e2e8f0"
            justify="space-between"
            align="center"
            wrap="wrap"
            gap={2}
          >
            <Box>
              <HStack gap={2}>
                <Badge colorPalette="blue" variant="solid" size="xs">TECHNICAL DIAGNOSTICS</Badge>
                <Text fontSize="xs" fontWeight="700" color="#0f172a">
                  System Integrity Logs (Separated from Compliance Audit Logs)
                </Text>
              </HStack>
              <Text fontSize="xs" color="#64748b" mt={0.5}>
                Captures platform sync events, storage health, security blocks, and technical diagnostics. Business compliance records live in the dedicated Audit Logs module.
              </Text>
            </Box>
            <Button size="xs" variant="outline" bg="white" colorPalette="blue" onClick={() => navigate('/audit-logs')}>
              <History size={12} /> View Business Audit Logs
            </Button>
          </Flex>

          <SimpleGrid columns={{ base: 2, lg: 4 }} gap={4}>
            <Card.Root bg="white" p={4} borderRadius="12px" border="1px solid #e2e8f0">
              <Text fontSize="10px" textTransform="uppercase" fontWeight="bold" color="#64748b">Integrity Events</Text>
              <Text fontSize="2xl" fontWeight="black" color="#0f172a" mt={1}>{systemLogs.length}</Text>
              <Text fontSize="10px" color="#64748b" mt={0.5}>Technical diagnostics logged</Text>
            </Card.Root>

            <Card.Root bg="white" p={4} borderRadius="12px" border="1px solid #e2e8f0">
              <Text fontSize="10px" textTransform="uppercase" fontWeight="bold" color="#64748b">Security Alerts</Text>
              <Text fontSize="2xl" fontWeight="black" color="#dc2626" mt={1}>
                {systemLogs.filter(s => s.logType === 'security' || s.severity === 'security' || s.logType === 'error').length}
              </Text>
              <Text fontSize="10px" color="#64748b" mt={0.5}>Blocked or error events</Text>
            </Card.Root>

            <Card.Root bg="white" p={4} borderRadius="12px" border="1px solid #e2e8f0">
              <Text fontSize="10px" textTransform="uppercase" fontWeight="bold" color="#64748b">Active Companies</Text>
              <Text fontSize="2xl" fontWeight="black" color="#2563eb" mt={1}>{companies.filter(c => c.isActive !== false).length}</Text>
              <Text fontSize="10px" color="#64748b" mt={0.5}>Multi-tenant workspaces</Text>
            </Card.Root>

            <Card.Root bg="white" p={4} borderRadius="12px" border="1px solid #e2e8f0">
              <Text fontSize="10px" textTransform="uppercase" fontWeight="bold" color="#64748b">System Health</Text>
              <Text fontSize="2xl" fontWeight="black" color="#15803d" mt={1}>Healthy</Text>
              <Text fontSize="10px" color="#64748b" mt={0.5}>RLS & Cache Sync Ready</Text>
            </Card.Root>
          </SimpleGrid>

          <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" overflow="hidden">
            <Box p={4} borderBottom="1px solid #e2e8f0" bg="#f8fafc">
              <Heading size="xs" color="#0f172a" display="flex" alignItems="center" gap={2}>
                <Terminal size={15} color="#2563eb" /> System Event &amp; Integrity Stream
              </Heading>
            </Box>
            <Box overflowX="auto">
              <Table.Root size="sm" striped minW="650px">
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    <Table.ColumnHeader color="#475569">Timestamp</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Severity</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Subsystem / Module</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Diagnostic Message</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {systemLogs.map(log => (
                    <Table.Row key={log.id}>
                      <Table.Cell fontSize="xs" fontFamily="mono" color="#64748b">{log.createdAt}</Table.Cell>
                      <Table.Cell>
                        <Badge size="xs" colorPalette={log.logType === 'info' ? 'blue' : log.logType === 'warning' ? 'orange' : 'red'}>
                          {(log.logType || 'info').toUpperCase()}
                        </Badge>
                      </Table.Cell>
                      <Table.Cell fontSize="xs" fontWeight="bold" color="#0f172a">{log.module}</Table.Cell>
                      <Table.Cell fontSize="xs" color="#334155">{log.message}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Root>
            </Box>
          </Card.Root>
        </Stack>
      )}
    </Box>
  );
};
