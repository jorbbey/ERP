import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Input,
  Card,
  Stack,
  NativeSelect,
  SimpleGrid,
  Badge
} from '@chakra-ui/react';
import { useERP } from '../../context/ERPContext';
import {
  Building2,
  Lock,
  Mail,
  User as UserIcon,
  Phone,
  MapPin,
  Globe,
  Briefcase,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Clock,
  KeyRound,
  ArrowLeft,
  Database,
  RefreshCw,
  ShieldAlert
} from 'lucide-react';
import { getDefaultLandingRoute } from '../../services/rbacService';
import {
  clearLocalSupabaseConfig,
  getSupabaseConfig,
  saveSupabaseConfig,
  testSupabaseConnection
} from '../../services/supabaseClient';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { 
    activeCompany,
    activeRole,
    effectivePermissions,
    signInWithSupabase, 
    registerCompanyWorkspace,
    sendPasswordResetEmail,
    completePasswordReset,
    isPasswordRecoveryMode,
    supabaseUser
  } = useERP();

  // Mode: 'signin' | 'signup' (Company Registration only) | 'forgot' | 'recovery'
  const modeParam = searchParams.get('mode');
  const isSignupPath = location.pathname === '/signup';
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'forgot' | 'recovery'>(() => {
    if (isPasswordRecoveryMode || modeParam === 'recovery') return 'recovery';
    if (modeParam === 'forgot') return 'forgot';
    return isSignupPath || modeParam === 'signup' ? 'signup' : 'signin';
  });

  useEffect(() => {
    if (isPasswordRecoveryMode || modeParam === 'recovery') {
      setAuthMode('recovery');
    } else if (modeParam === 'forgot') {
      setAuthMode('forgot');
    } else if (isSignupPath || modeParam === 'signup') {
      setAuthMode('signup');
    } else if (modeParam === 'signin') {
      setAuthMode('signin');
    }
  }, [isSignupPath, modeParam, isPasswordRecoveryMode]);

  // Sign In & Reset Form fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [newRecoveryPassword, setNewRecoveryPassword] = useState('');
  const [confirmRecoveryPassword, setConfirmRecoveryPassword] = useState('');

  // Company Registration Form fields
  const [companyName, setCompanyName] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [country, setCountry] = useState('Nigeria');
  const [businessAddress, setBusinessAddress] = useState('');
  const [industry, setIndustry] = useState('General Civil Contracting');
  const [currency, setCurrency] = useState('₦');
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Status feedback
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Supabase connection diagnostics & browser override recovery (for invalid API key / unconfigured workspace)
  const [sbConfig, setSbConfig] = useState(() => getSupabaseConfig());
  const [showConnectionPanel, setShowConnectionPanel] = useState(() => !getSupabaseConfig().isConfigured);
  const [overrideUrl, setOverrideUrl] = useState(() => getSupabaseConfig().url || '');
  const [overrideKey, setOverrideKey] = useState('');
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionFeedback, setConnectionFeedback] = useState<{ success: boolean; message: string } | null>(null);

  // If already authenticated (and not in password recovery), redirect to role-appropriate route
  useEffect(() => {
    if (supabaseUser && !isPasswordRecoveryMode && authMode !== 'recovery') {
      const target = getDefaultLandingRoute(activeRole, effectivePermissions);
      navigate(target, { replace: true });
    }
  }, [supabaseUser, isPasswordRecoveryMode, authMode, activeRole, effectivePermissions, navigate]);

  // Check URL query parameters for session expiration reasons
  useEffect(() => {
    const reason = searchParams.get('reason');
    if (reason === 'inactivity_timeout') {
      setErrorMessage('Your session has expired due to 24 hours of inactivity. Please log in again to continue.');
    } else if (reason === 'session_expired') {
      setErrorMessage('Your session has expired because the tab or browser was closed. Please log in to continue.');
    } else if (reason === 'account_inactive') {
      setErrorMessage('Your account has been deactivated or suspended by an administrator. Contact your HR or IT administrator.');
    }
  }, [searchParams]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!loginEmail.trim() || !loginPassword) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await signInWithSupabase(loginEmail.trim(), loginPassword);
      if (res.success) {
        setSuccessMessage('Authentication successful! Loading your authorized workspace...');
      } else {
        const errText = res.error || 'Failed to sign in. Please verify your credentials or contact your administrator.';
        setErrorMessage(errText);
        if (/api key|supabase is not configured|project mismatch/i.test(errText)) {
          setSbConfig(getSupabaseConfig());
          setShowConnectionPanel(true);
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'An unexpected error occurred during sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleTestAndSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnectionFeedback(null);
    const targetUrl = overrideUrl.trim() || sbConfig.url;
    const targetKey = overrideKey.trim();

    if (!targetUrl || !targetKey) {
      setConnectionFeedback({
        success: false,
        message: 'Enter both your Supabase Project URL and public anon/publishable API key.'
      });
      return;
    }

    setTestingConnection(true);
    try {
      const testRes = await testSupabaseConnection(targetUrl, targetKey);
      if (!testRes.success) {
        setConnectionFeedback({ success: false, message: testRes.message });
        return;
      }

      saveSupabaseConfig(targetUrl, targetKey);
      const updated = getSupabaseConfig();
      setSbConfig(updated);
      setOverrideKey('');
      setErrorMessage(null);
      setConnectionFeedback({
        success: true,
        message: `${testRes.message} Saved to this browser — you can now sign in.`
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleResetBrowserConnection = () => {
    clearLocalSupabaseConfig();
    const updated = getSupabaseConfig();
    setSbConfig(updated);
    setOverrideUrl(updated.url || '');
    setOverrideKey('');
    setConnectionFeedback({
      success: true,
      message: updated.hasEnvSecrets
        ? 'Cleared browser override. Reverted to AI Studio Environment Secrets.'
        : 'Cleared saved browser Supabase credentials.'
    });
  };

  const handleRegisterCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!companyName.trim() || !companyEmail.trim() || !contactPerson.trim() || !adminPassword) {
      setErrorMessage('Please fill in all mandatory fields (Company Name, Email, Contact Person, and Password).');
      return;
    }

    if (adminPassword.length < 8) {
      setErrorMessage('Administrator password must be at least 8 characters long.');
      return;
    }

    if (adminPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify your confirmation password.');
      return;
    }

    setLoading(true);
    try {
      const res = await registerCompanyWorkspace({
        companyName: companyName.trim(),
        companyEmail: companyEmail.trim().toLowerCase(),
        contactPerson: contactPerson.trim(),
        contactPhone: contactPhone.trim() || '+234 800 000 0000',
        country: country.trim(),
        businessAddress: businessAddress.trim(),
        industry,
        currency,
        password: adminPassword,
        trialDays: 14
      });

      if (res.success) {
        if (res.emailConfirmationRequired) {
          setSuccessMessage(
            `Verification email sent to ${companyEmail.trim().toLowerCase()}. Please click the confirmation link in your inbox, then sign in to finalize your company workspace.`
          );
          setAuthMode('signin');
          setLoginEmail(companyEmail.trim().toLowerCase());
        } else {
          setSuccessMessage(`Company workspace "${res.company?.name}" created! Initializing 14-day enterprise trial...`);
        }
      } else {
        setErrorMessage(res.error || 'Failed to register company. Please try again.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'An error occurred during company workspace onboarding.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!resetEmail.trim()) {
      setErrorMessage('Please enter your corporate email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await sendPasswordResetEmail(resetEmail.trim());
      if (res.success) {
        setSuccessMessage(`If an active account exists for ${resetEmail.trim()}, a password reset link has been sent.`);
      } else {
        setErrorMessage(res.error || 'Unable to send password reset email.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    if (newRecoveryPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }
    if (newRecoveryPassword !== confirmRecoveryPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await completePasswordReset(newRecoveryPassword);
      if (res.success) {
        setSuccessMessage('Password updated successfully! Redirecting to your workspace...');
        setTimeout(() => {
          navigate(getDefaultLandingRoute(activeRole, effectivePermissions), { replace: true });
        }, 500);
      } else {
        setErrorMessage(res.error || 'Failed to update password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (mode: 'signin' | 'signup' | 'forgot' | 'recovery') => {
    setAuthMode(mode);
    setSearchParams({ mode });
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  return (
    <Box minH="100vh" bg="#f8fafc" display="flex" flexDirection="column" alignItems="center" justifyContent="center" p={{ base: 2.5, sm: 4 }} py={{ base: 6, sm: 8 }}>
      {/* Return to Public Site */}
      <Flex justify="center" mb={4}>
        <Button
          size="xs"
          variant="ghost"
          color="#64748b"
          _hover={{ color: '#0f172a', bg: '#e2e8f0' }}
          onClick={() => navigate('/')}
        >
          ← Return to Public Website
        </Button>
      </Flex>

      <Card.Root 
        bg="white" 
        maxW={authMode === 'signup' ? '680px' : '440px'} 
        w="100%" 
        borderRadius={{ base: '14px', sm: '20px' }} 
        p={{ base: 4, sm: 6, md: 8 }} 
        border="1px solid #cbd5e1" 
        boxShadow="0 20px 25px -5px rgba(0, 0, 0, 0.08)"
      >
        {/* Brand Header */}
        <Flex direction="column" align="center" textAlign="center" mb={5}>
          <Box
            w="52px"
            h="52px"
            borderRadius="14px"
            bg={activeCompany?.themeColor || '#2563eb'}
            color="white"
            display="flex"
            alignItems="center"
            justifyContent="center"
            mb={3}
            boxShadow="0 4px 14px rgba(37,99,235,0.25)"
          >
            <Building2 size={28} />
          </Box>
          <Heading size="lg" color="#0f172a">
            {authMode === 'signup' ? 'Register Company Workspace' : activeCompany?.name || 'Commercial Construction ERP'}
          </Heading>
          <Text fontSize="xs" color="#64748b" mt={1}>
            {authMode === 'signup' 
              ? 'Start your 14-day enterprise trial. Staff accounts are administrator-controlled.' 
              : 'Sign in to access your company operations & jobsite records'}
          </Text>
        </Flex>

        {/* Tab Toggle: Sign in vs Register Company */}
        <Flex bg="#f1f5f9" p={1} borderRadius="10px" mb={5} gap={1}>
          <Button
            flex="1"
            size="sm"
            variant="plain"
            bg={authMode === 'signin' ? 'white' : 'transparent'}
            color={authMode === 'signin' ? '#0f172a' : '#64748b'}
            fontWeight={authMode === 'signin' ? 'bold' : 'medium'}
            fontSize={{ base: 'xs', sm: 'sm' }}
            boxShadow={authMode === 'signin' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'}
            borderRadius="8px"
            onClick={() => switchMode('signin')}
          >
            Sign in
          </Button>
          <Button
            flex="1"
            size="sm"
            variant="plain"
            bg={authMode === 'signup' ? 'white' : 'transparent'}
            color={authMode === 'signup' ? '#0f172a' : '#64748b'}
            fontWeight={authMode === 'signup' ? 'bold' : 'medium'}
            fontSize={{ base: 'xs', sm: 'sm' }}
            boxShadow={authMode === 'signup' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'}
            borderRadius="8px"
            onClick={() => switchMode('signup')}
          >
            Register<Box as="span" display={{ base: 'none', sm: 'inline' }}> Company</Box><Box as="span" display={{ base: 'none', md: 'inline' }}> (Free Trial)</Box>
          </Button>
        </Flex>

        {/* Error or Success Alerts */}
        {errorMessage && (
          <Box
            p={3.5}
            mb={4}
            borderRadius="10px"
            bg="#fef2f2"
            border="1px solid #fecaca"
            color="#b91c1c"
            fontSize="xs"
          >
            <Flex align="flex-start" gap={2}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <Box flex="1">
                <Text>{errorMessage}</Text>
                {/api key|supabase is not configured|project mismatch/i.test(errorMessage) && (
                  <Button
                    size="xs"
                    variant="outline"
                    borderColor="#fca5a5"
                    color="#991b1b"
                    bg="white"
                    mt={2}
                    onClick={() => {
                      setSbConfig(getSupabaseConfig());
                      setShowConnectionPanel(true);
                    }}
                  >
                    <Database size={12} /> Open Connection Recovery
                  </Button>
                )}
              </Box>
            </Flex>
          </Box>
        )}

        {successMessage && (
          <Box
            p={3.5}
            mb={4}
            borderRadius="10px"
            bg="#f0fdf4"
            border="1px solid #bbf7d0"
            color="#166534"
            fontSize="xs"
            display="flex"
            alignItems="center"
            gap={2}
          >
            <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
            <Text>{successMessage}</Text>
          </Box>
        )}

        {authMode === 'forgot' ? (
          <form onSubmit={handleForgotPassword}>
            <Stack gap={4}>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                  <Mail size={13} color="#64748b" /> Account Email Address
                </Text>
                <Input
                  size="sm"
                  type="email"
                  placeholder="name@company.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  required
                  autoFocus
                />
              </Box>
              <Button size="md" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} type="submit" w="100%" disabled={loading}>
                Send Password Reset Link
              </Button>
              <Button size="xs" variant="ghost" onClick={() => switchMode('signin')}>
                <ArrowLeft size={14} /> Back to Sign In
              </Button>
            </Stack>
          </form>
        ) : authMode === 'recovery' ? (
          <form onSubmit={handleCompleteRecovery}>
            <Stack gap={4}>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                  <KeyRound size={13} color="#64748b" /> New Password (min. 8 chars)
                </Text>
                <Input
                  size="sm"
                  type="password"
                  placeholder="Enter new password"
                  value={newRecoveryPassword}
                  onChange={(e) => setNewRecoveryPassword(e.target.value)}
                  required
                  autoFocus
                />
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                  Confirm New Password
                </Text>
                <Input
                  size="sm"
                  type="password"
                  placeholder="Repeat new password"
                  value={confirmRecoveryPassword}
                  onChange={(e) => setConfirmRecoveryPassword(e.target.value)}
                  required
                />
              </Box>
              <Button size="md" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} type="submit" w="100%" disabled={loading}>
                Update Account Password
              </Button>
            </Stack>
          </form>
        ) : authMode === 'signin' ? (
          /* FORM: Sign in */
          <form onSubmit={handleSignIn}>
            <Stack gap={4}>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                  <Mail size={13} color="#64748b" /> Corporate / Employee Email
                </Text>
                <Input
                  size="sm"
                  type="email"
                  placeholder="name@company.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                  autoFocus
                />
              </Box>

              <Box>
                <Flex justify="space-between" align="center" mb={1}>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" display="flex" alignItems="center" gap={1.5}>
                    <Lock size={13} color="#64748b" /> Password
                  </Text>
                  <button
                    type="button"
                    style={{
                      fontSize: '11px',
                      color: '#2563eb',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: 'transparent',
                      border: 'none',
                      padding: 0
                    }}
                    onClick={() => {
                      setResetEmail(loginEmail);
                      switchMode('forgot');
                    }}
                  >
                    Forgot password?
                  </button>
                </Flex>
                <Box position="relative">
                  <Input
                    size="sm"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter account password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    pr={9}
                  />
                  <Box
                    position="absolute"
                    right="8px"
                    top="50%"
                    transform="translateY(-50%)"
                    cursor="pointer"
                    color="#94a3b8"
                    _hover={{ color: '#0f172a' }}
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </Box>
                </Box>
              </Box>

              <Button
                size="md"
                bg="#2563eb"
                color="white"
                _hover={{ bg: '#1d4ed8' }}
                type="submit"
                w="100%"
                mt={2}
                disabled={loading}
              >
                Sign in
              </Button>

              <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0" fontSize="11px" color="#64748b" textAlign="center">
                <Text fontWeight="medium" color="#334155">Employee Notice:</Text>
                Public registration is exclusively for companies. Employee accounts are created and managed by your company administrator.
              </Box>

              <Text fontSize="xs" color="#64748b" textAlign="center" mt={1}>
                Registering a new construction firm?{' '}
                <Text
                  as="span"
                  color="#2563eb"
                  fontWeight="bold"
                  cursor="pointer"
                  onClick={() => switchMode('signup')}
                >
                  Start Company Trial
                </Text>
              </Text>
            </Stack>
          </form>
        ) : (
          /* FORM: Company Registration & Onboarding */
          <form onSubmit={handleRegisterCompany}>
            <Stack gap={3.5}>
              <SimpleGrid columns={{ base: 1, md: 2 }} gap={3}>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                    <Building2 size={13} color="#64748b" /> Company Legal Name *
                  </Text>
                  <Input
                    size="sm"
                    placeholder="e.g. Apex Civil & Engineering Ltd"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                    autoFocus
                  />
                </Box>

                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                    <Mail size={13} color="#64748b" /> Official Company Email *
                  </Text>
                  <Input
                    size="sm"
                    type="email"
                    placeholder="admin@company.com"
                    value={companyEmail}
                    onChange={(e) => setCompanyEmail(e.target.value)}
                    required
                  />
                </Box>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, md: 2 }} gap={3}>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                    <UserIcon size={13} color="#64748b" /> Contact Person / Managing Director *
                  </Text>
                  <Input
                    size="sm"
                    placeholder="e.g. Engr. Babatunde Lawal"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    required
                  />
                </Box>

                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                    <Phone size={13} color="#64748b" /> Contact Phone Number *
                  </Text>
                  <Input
                    size="sm"
                    placeholder="+234 803 123 4567"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    required
                  />
                </Box>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, md: 2 }} gap={3}>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                    <Globe size={13} color="#64748b" /> Country
                  </Text>
                  <NativeSelect.Root size="sm">
                    <NativeSelect.Field value={country} onChange={(e) => setCountry(e.target.value)}>
                      <option value="Nigeria">Nigeria</option>
                      <option value="Ghana">Ghana</option>
                      <option value="Kenya">Kenya</option>
                      <option value="South Africa">South Africa</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="United States">United States</option>
                      <option value="United Arab Emirates">United Arab Emirates</option>
                      <option value="Canada">Canada</option>
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Box>

                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                    <Briefcase size={13} color="#64748b" /> Industry / Primary Trade
                  </Text>
                  <NativeSelect.Root size="sm">
                    <NativeSelect.Field value={industry} onChange={(e) => setIndustry(e.target.value)}>
                      <option value="General Civil Contracting">General Civil Contracting</option>
                      <option value="Heavy Infrastructure & Roads">Heavy Infrastructure & Roads</option>
                      <option value="Commercial & Residential Building">Commercial & Residential Building</option>
                      <option value="Specialty Subcontractor">Specialty Subcontractor</option>
                      <option value="Ready-Mix Concrete & Aggregates">Ready-Mix Concrete & Aggregates</option>
                      <option value="Mechanical & Electrical (MEP)">Mechanical & Electrical (MEP)</option>
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Box>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, md: 2 }} gap={3}>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                    <MapPin size={13} color="#64748b" /> Business / Head Office Address
                  </Text>
                  <Input
                    size="sm"
                    placeholder="Plot 10 Industrial Area, Victoria Island"
                    value={businessAddress}
                    onChange={(e) => setBusinessAddress(e.target.value)}
                  />
                </Box>

                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                    Operating Currency
                  </Text>
                  <NativeSelect.Root size="sm">
                    <NativeSelect.Field value={currency} onChange={(e) => setCurrency(e.target.value)}>
                      <option value="₦">₦ - Nigerian Naira (NGN)</option>
                      <option value="$">$ - US Dollar (USD)</option>
                      <option value="£">£ - British Pound (GBP)</option>
                      <option value="€">€ - Euro (EUR)</option>
                      <option value="AED">AED - UAE Dirham</option>
                      <option value="KES">KES - Kenyan Shilling</option>
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Box>
              </SimpleGrid>

              <SimpleGrid columns={{ base: 1, md: 2 }} gap={3}>
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1} display="flex" alignItems="center" gap={1.5}>
                    <Lock size={13} color="#64748b" /> Admin Password (min. 8 chars) *
                  </Text>
                  <Input
                    size="sm"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Create admin password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    required
                  />
                </Box>

                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                    Confirm Password *
                  </Text>
                  <Input
                    size="sm"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Repeat admin password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </Box>
              </SimpleGrid>

              <Button
                size="md"
                bg="#2563eb"
                color="white"
                _hover={{ bg: '#1d4ed8' }}
                type="submit"
                w="100%"
                mt={2}
                disabled={loading}
              >
                Register Company & Start Trial
              </Button>

              <Text fontSize="xs" color="#64748b" textAlign="center" mt={2}>
                Already registered?{' '}
                <Text
                  as="span"
                  color="#2563eb"
                  fontWeight="bold"
                  cursor="pointer"
                  onClick={() => switchMode('signin')}
                >
                  Sign in
                </Text>
              </Text>
            </Stack>
          </form>
        )}
        {/* Collapsible Database Connection Diagnostics & Browser Override */}
        <Box mt={5} pt={4} borderTop="1px solid #e2e8f0">
          <Flex justify="space-between" align="center" gap={2} wrap="wrap">
            <Flex align="center" gap={1.5} fontSize="11px" color="#64748b">
              <Database size={13} color={sbConfig.diagnostic.isValidFormat ? '#16a34a' : '#d97706'} />
              <Text>
                DB:{' '}
                <b>
                  {sbConfig.source === 'local'
                    ? 'Browser Override'
                    : sbConfig.source === 'env'
                    ? 'Environment Secrets'
                    : 'Not Configured'}
                </b>
                {sbConfig.activeHost ? ` (${sbConfig.activeHost})` : ''}
              </Text>
              {!sbConfig.diagnostic.isValidFormat && (
                <Badge size="xs" colorPalette="orange">
                  Key check needed
                </Badge>
              )}
            </Flex>
            <button
              type="button"
              style={{
                fontSize: '11px',
                color: '#2563eb',
                fontWeight: 600,
                cursor: 'pointer',
                background: 'transparent',
                border: 'none',
                padding: 0
              }}
              onClick={() => {
                setSbConfig(getSupabaseConfig());
                setShowConnectionPanel((prev) => !prev);
              }}
            >
              {showConnectionPanel ? 'Hide Connection Settings' : 'Database Connection'}
            </button>
          </Flex>

          {showConnectionPanel && (
            <Box mt={3} p={3.5} bg="#f8fafc" border="1px solid #cbd5e1" borderRadius="10px">
              <Flex align="center" gap={1.5} mb={2}>
                <ShieldAlert size={14} color="#2563eb" />
                <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                  Supabase Connection Diagnostics & Override
                </Text>
              </Flex>

              {sbConfig.diagnostic.warning && (
                <Box p={2.5} mb={3} bg="#fffbeb" border="1px solid #fde68a" borderRadius="8px" fontSize="11px" color="#92400e">
                  <Text fontWeight="semibold">{sbConfig.diagnostic.warning}</Text>
                  <Text mt={1}>
                    Update <b>SUPABASE_ANON_KEY</b> (or <b>VITE_SUPABASE_ANON_KEY</b>) in the Secrets pane, or paste your full public anon/publishable key below to connect this browser immediately.
                  </Text>
                </Box>
              )}

              {connectionFeedback && (
                <Box
                  p={2.5}
                  mb={3}
                  borderRadius="8px"
                  bg={connectionFeedback.success ? '#f0fdf4' : '#fef2f2'}
                  border={`1px solid ${connectionFeedback.success ? '#bbf7d0' : '#fecaca'}`}
                  color={connectionFeedback.success ? '#166534' : '#b91c1c'}
                  fontSize="11px"
                >
                  {connectionFeedback.message}
                </Box>
              )}

              <form onSubmit={handleTestAndSaveConnection}>
                <Stack gap={2.5}>
                  <Box>
                    <Text fontSize="11px" fontWeight="bold" color="#334155" mb={1}>
                      Supabase Project URL
                    </Text>
                    <Input
                      size="xs"
                      bg="white"
                      placeholder="https://your-project-ref.supabase.co"
                      value={overrideUrl}
                      onChange={(e) => setOverrideUrl(e.target.value)}
                    />
                  </Box>
                  <Box>
                    <Text fontSize="11px" fontWeight="bold" color="#334155" mb={1}>
                      Public Anon / Publishable Key (eyJ... or sb_publishable_...)
                    </Text>
                    <Input
                      size="xs"
                      bg="white"
                      type="password"
                      placeholder="Paste full public anon or sb_publishable_ key"
                      value={overrideKey}
                      onChange={(e) => setOverrideKey(e.target.value)}
                    />
                  </Box>
                  <Flex gap={2} justify="space-between" wrap="wrap" pt={1}>
                    {sbConfig.hasLocalConfig ? (
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        color="#64748b"
                        onClick={handleResetBrowserConnection}
                      >
                        Reset Browser Override
                      </Button>
                    ) : (
                      <Box />
                    )}
                    <Button
                      type="submit"
                      size="xs"
                      bg="#0f172a"
                      color="white"
                      _hover={{ bg: '#1e293b' }}
                      disabled={testingConnection || !overrideKey.trim()}
                    >
                      {testingConnection ? <RefreshCw size={12} className="animate-spin" /> : <Database size={12} />}
                      {testingConnection ? 'Verifying...' : 'Test & Save Override'}
                    </Button>
                  </Flex>
                </Stack>
              </form>
            </Box>
          )}
        </Box>
      </Card.Root>
    </Box>
  );
};
