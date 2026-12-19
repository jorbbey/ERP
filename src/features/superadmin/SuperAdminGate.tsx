import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Input,
  VStack,
  HStack
} from '@chakra-ui/react';
import {
  Lock,
  LogOut,
  ArrowLeft,
  AlertTriangle,
  Eye,
  EyeOff
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { SuperAdminPortalPage } from './SuperAdminPortalPage';
import civantaLogo from '../../assets/Minimalist Blue Architectural Growth Logo.png';

const CivantaBrandMark: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: 8,
      overflow: 'hidden',
      backgroundColor: '#ffffff',
      border: '1px solid #e2e8f0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
      padding: 3
    }}
  >
    <img
      src={civantaLogo}
      alt="Civanta Logo"
      style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
    />
  </div>
);

export const SuperAdminGate: React.FC = () => {
  const navigate = useNavigate();
  const {
    authLoading,
    supabaseUser,
    currentUser,
    isRealSuperAdmin,
    signInWithSupabase,
    signOutWithSupabase
  } = useERP();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage('Enter your Super Admin email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await signInWithSupabase(email.trim(), password);
      if (!res.success) {
        setErrorMessage(res.error || 'Authentication failed. Please check your credentials.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOutWithSupabase('super_admin_logout');
    setPassword('');
    setErrorMessage(null);
  };

  if (authLoading) {
    return (
      <Box minH="100vh" bg="#f8fafc" display="flex" alignItems="center" justifyContent="center" p={4}>
        <VStack gap={3}>
          <CivantaBrandMark size={44} />
          <Text fontSize="sm" fontWeight="600" color="#0f172a">
            Civanta Platform Administration
          </Text>
          <Text fontSize="xs" color="#64748b">
            Verifying administrator credentials...
          </Text>
        </VStack>
      </Box>
    );
  }

  if (!supabaseUser) {
    return (
      <Box
        minH="100vh"
        bg="#f8fafc"
        display="flex"
        flexDirection="column"
        alignItems="center"
        justifyContent="center"
        p={4}
      >
        <Box w="100%" maxW="420px">
          <Flex align="center" justify="center" gap={3} mb={6}>
            <CivantaBrandMark size={44} />
            <Box>
              <Text
                fontSize="11px"
                fontWeight="700"
                textTransform="uppercase"
                letterSpacing="0.08em"
                color="#2563eb"
                lineHeight="1.2"
              >
                Civanta Platform
              </Text>
              <Heading size="md" color="#0f172a" fontWeight="700" letterSpacing="-0.02em">
                Super Admin Portal
              </Heading>
            </Box>
          </Flex>

          <Box bg="white" border="1px solid #e2e8f0" borderRadius="12px" p={6}>
            <HStack gap={2} mb={1}>
              <Lock size={14} color="#475569" />
              <Text fontSize="sm" fontWeight="600" color="#0f172a">
                Administrator Sign In
              </Text>
            </HStack>
            <Text fontSize="xs" color="#64748b" mb={5}>
              Restricted to authorized Civanta platform administrators. Company user accounts cannot access this portal.
            </Text>

            {errorMessage && (
              <Flex
                p={3}
                mb={4}
                borderRadius="8px"
                bg="#fef2f2"
                border="1px solid #fecaca"
                gap={2}
                align="flex-start"
              >
                <AlertTriangle size={14} color="#b91c1c" style={{ flexShrink: 0, marginTop: 2 }} />
                <Text fontSize="xs" color="#b91c1c" fontWeight="500">
                  {errorMessage}
                </Text>
              </Flex>
            )}

            <form onSubmit={handleLogin}>
              <VStack align="stretch" gap={4}>
                <Box>
                  <Text fontSize="xs" fontWeight="600" color="#334155" mb={1.5}>
                    Super Admin Email
                  </Text>
                  <Input
                    type="email"
                    size="sm"
                    placeholder="admin@civantaconstruction.ng"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    borderColor="#cbd5e1"
                    autoComplete="username"
                    required
                  />
                </Box>

                <Box>
                  <Text fontSize="xs" fontWeight="600" color="#334155" mb={1.5}>
                    Password
                  </Text>
                  <Box position="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      size="sm"
                      pr="36px"
                      placeholder="Enter your password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      borderColor="#cbd5e1"
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#64748b',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                    >
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </Box>
                </Box>

                <Button
                  type="submit"
                  size="sm"
                  bg="#0f172a"
                  color="white"
                  _hover={{ bg: '#1e293b' }}
                  disabled={submitting}
                  w="100%"
                  mt={1}
                >
                  {submitting ? 'Verifying...' : 'Sign In to Super Admin Portal'}
                </Button>
              </VStack>
            </form>
          </Box>

          <Flex justify="center" mt={4}>
            <button
              type="button"
              onClick={() => navigate('/')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                color: '#64748b',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              <ArrowLeft size={13} />
              <span>Back to Civanta Homepage</span>
            </button>
          </Flex>
        </Box>
      </Box>
    );
  }

  if (!isRealSuperAdmin) {
    return (
      <Box minH="100vh" bg="#f8fafc" display="flex" alignItems="center" justifyContent="center" p={4}>
        <Box
          bg="white"
          border="1px solid #e2e8f0"
          borderRadius="12px"
          p={7}
          maxW="460px"
          w="100%"
          textAlign="center"
        >
          <Flex
            w={12}
            h={12}
            borderRadius="12px"
            bg="#fef2f2"
            border="1px solid #fecaca"
            color="#b91c1c"
            align="center"
            justify="center"
            mx="auto"
            mb={4}
          >
            <Lock size={22} />
          </Flex>
          <Heading size="md" color="#0f172a" mb={2}>
            Super Admin Access Required
          </Heading>
          <Text fontSize="sm" color="#64748b" mb={5}>
            You are signed in as <strong>{currentUser?.email || supabaseUser?.email}</strong> ({currentUser?.role || 'Company User'}). This portal is restricted exclusively to authorized Civanta Super Admin accounts.
          </Text>
          <HStack justify="center" gap={2.5} flexWrap="wrap">
            <Button
              size="sm"
              bg="#2563eb"
              color="white"
              _hover={{ bg: '#1d4ed8' }}
              onClick={() => navigate('/dashboard')}
            >
              Go to Company Workspace
            </Button>
            <Button
              size="sm"
              variant="outline"
              borderColor="#e2e8f0"
              color="#0f172a"
              onClick={handleSignOut}
            >
              <LogOut size={14} />
              <Text ml={1.5}>Sign Out</Text>
            </Button>
          </HStack>
        </Box>
      </Box>
    );
  }

  return (
    <Box minH="100vh" bg="#f8fafc">
      <Box as="header" bg="white" borderBottom="1px solid #e2e8f0" position="sticky" top={0} zIndex={100}>
        <Flex
          maxW="1440px"
          mx="auto"
          px={{ base: 4, md: 6 }}
          h="60px"
          align="center"
          justify="space-between"
          gap={4}
        >
          <HStack gap={2.5}>
            <CivantaBrandMark size={34} />
            <Box>
              <Text fontSize="14px" fontWeight="700" color="#0f172a" lineHeight="1.1">
                Civanta
              </Text>
              <Text fontSize="10px" fontWeight="600" color="#2563eb" textTransform="uppercase" letterSpacing="0.06em">
                Super Admin Portal
              </Text>
            </Box>
          </HStack>

          <HStack gap={3}>
            <Box textAlign="right" display={{ base: 'none', sm: 'block' }}>
              <Text fontSize="12px" fontWeight="600" color="#0f172a" lineHeight="1.2">
                {currentUser?.name || 'Super Admin'}
              </Text>
              <Text fontSize="11px" color="#64748b" lineHeight="1.2">
                {currentUser?.email || supabaseUser?.email}
              </Text>
            </Box>
            <Button
              size="xs"
              variant="outline"
              borderColor="#e2e8f0"
              color="#0f172a"
              onClick={handleSignOut}
            >
              <LogOut size={13} />
              <Text ml={1.5}>Sign Out</Text>
            </Button>
          </HStack>
        </Flex>
      </Box>

      <Box px={{ base: 4, md: 6 }} pt={6}>
        <SuperAdminPortalPage />
      </Box>
    </Box>
  );
};
