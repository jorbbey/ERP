import React, { useEffect, useState } from 'react';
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
  Stack
} from '@chakra-ui/react';
import {
  Database,
  CheckCircle2,
  AlertTriangle,
  Copy,
  ExternalLink,
  Download,
  RefreshCw,
  Server,
  Key,
  Layers,
  ArrowRight,
  ShieldCheck
} from 'lucide-react';
import {
  clearLocalSupabaseConfig,
  getSupabaseConfig,
  saveSupabaseConfig,
  testSupabaseConnection
} from '../../../services/supabaseClient';
import { supabaseService, SyncStatusState } from '../../../services/supabaseService';
import { SUPABASE_SQL_SCHEMA } from '../../../services/supabaseSchema';
import { useERP } from '../../../context/ERPContext';
import { normalizeRoleName } from '../../../services/rbacService';
import rbacMigrationSql from '../../../../supabase/rbac_migration.sql?raw';

export const SupabaseSettingsTab: React.FC = () => {
  const { currentUser, canPerform, supabaseSession } = useERP();
  const isSuperAdmin = normalizeRoleName(currentUser?.role) === 'Super Admin';
  const canManageDatabase = Boolean(supabaseSession) && (isSuperAdmin || canPerform('settings', 'manage'));

  const [config, setConfig] = useState(() => getSupabaseConfig());
  const [urlInput, setUrlInput] = useState(() => (config.source === 'local' ? config.url : ''));
  const [keyInput, setKeyInput] = useState(() => (config.source === 'local' ? config.anonKey : ''));
  const [copiedMigration, setCopiedMigration] = useState(false);

  const [testResult, setTestResult] = useState<{
    success?: boolean;
    message?: string;
    tablesVerified?: string[];
    missingTables?: string[];
  } | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<{
    success?: boolean;
    message?: string;
    counts?: Record<string, number>;
    errors?: Record<string, string>;
  } | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatusState>(() => supabaseService.getSyncStatus());

  useEffect(() => {
    const unsub = supabaseService.subscribeSyncStatus(setSyncStatus);
    return unsub;
  }, []);

  // Automatically verify live connection on mount if credentials exist (either via Secrets or local config)
  useEffect(() => {
    let active = true;
    if (config.isConfigured) {
      setIsTesting(true);
      testSupabaseConnection().then((res) => {
        if (!active) return;
        setTestResult(res);
        setIsTesting(false);
      });
    }
    return () => {
      active = false;
    };
  }, [config.isConfigured, config.source]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    saveSupabaseConfig(urlInput.trim() || config.url, keyInput);
    const updated = getSupabaseConfig();
    setConfig(updated);
    setIsSaving(false);
    setTestResult(null);
    if (updated.isConfigured) {
      setIsTesting(true);
      testSupabaseConnection().then((res) => {
        setTestResult(res);
        setIsTesting(false);
      });
    }
  };

  const handleClearLocal = () => {
    clearLocalSupabaseConfig();
    setUrlInput('');
    setKeyInput('');
    const updated = getSupabaseConfig();
    setConfig(updated);
    setTestResult(null);
  };

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    const res = await testSupabaseConnection(
      urlInput.trim() || undefined,
      keyInput.trim() || undefined
    );
    setTestResult(res);
    setIsTesting(false);
  };

  const handleCopySchema = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleDownloadSchema = () => {
    const blob = new Blob([SUPABASE_SQL_SCHEMA], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'supabase-schema.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyMigration = () => {
    navigator.clipboard.writeText(rbacMigrationSql);
    setCopiedMigration(true);
    setTimeout(() => setCopiedMigration(false), 3000);
  };

  const handleDownloadMigration = () => {
    const blob = new Blob([rbacMigrationSql], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rbac_migration.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSeedData = async () => {
    setIsSeeding(true);
    setSeedResult(null);
    const res = await supabaseService.seedFromLocal();
    setSeedResult(res);
    setIsSeeding(false);
  };

  return (
    <Stack gap={6}>
      {/* 1. Header & Live Connection Status */}
      <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5} boxShadow="xs">
        <Flex justify="space-between" align={{ base: 'flex-start', md: 'center' }} direction={{ base: 'column', md: 'row' }} gap={3}>
          <Box>
            <Flex align="center" gap={2.5}>
              <Box p={2} bg="#ecfdf5" color="#059669" borderRadius="10px">
                <Database size={22} />
              </Box>
              <Box>
                <Heading size="md" color="#0f172a">
                  Supabase PostgreSQL Cloud Integration
                </Heading>
                <Text fontSize="xs" color="#64748b">
                  Automatic bi-directional database hydration & real-time mutation sync across all ERP modules.
                </Text>
              </Box>
            </Flex>
          </Box>

          <Flex align="center" gap={2} wrap="wrap">
            {config.isConfigured ? (
              <Badge colorPalette={config.diagnostic.isValidFormat ? 'green' : 'orange'} size="md" px={3} py={1} borderRadius="full">
                {config.diagnostic.isValidFormat ? (
                  <CheckCircle2 size={14} style={{ marginRight: '4px' }} />
                ) : (
                  <AlertTriangle size={14} style={{ marginRight: '4px' }} />
                )}
                {config.source === 'env'
                  ? 'Connected via Secrets'
                  : config.hasEnvSecrets
                  ? 'Browser Override Active'
                  : 'Configured Locally'}
              </Badge>
            ) : (
              <Badge colorPalette="yellow" size="md" px={3} py={1} borderRadius="full">
                <AlertTriangle size={14} style={{ marginRight: '4px' }} /> Setup Required
              </Badge>
            )}

            {config.isConfigured && syncStatus.state !== 'idle' && (
              <Badge
                colorPalette={
                  syncStatus.state === 'error'
                    ? 'red'
                    : syncStatus.state === 'syncing'
                    ? 'blue'
                    : 'teal'
                }
                size="sm"
                px={2.5}
                py={1}
                borderRadius="full"
              >
                {syncStatus.state === 'syncing'
                  ? `Syncing (${syncStatus.pendingCount})...`
                  : syncStatus.state === 'synced'
                  ? 'Auto-Sync Active'
                  : 'Sync Attention Needed'}
              </Badge>
            )}

            <a
              href="https://supabase.com/dashboard"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '12px',
                fontWeight: 500,
                padding: '5px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                color: '#334155',
                textDecoration: 'none',
                background: '#ffffff'
              }}
            >
              Open Supabase Console <ExternalLink size={12} />
            </a>
          </Flex>
        </Flex>
      </Card.Root>

      {/* 2. Credentials & Environment Secrets Status */}
      <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5} boxShadow="xs">
        <Heading size="sm" color="#0f172a" mb={1} display="flex" alignItems="center" gap={2}>
          <Key size={18} color="#2563eb" /> Project Connection Credentials
        </Heading>
        <Text fontSize="xs" color="#64748b" mb={4}>
          Reads <b>VITE_SUPABASE_URL</b> / <b>SUPABASE_URL</b> and <b>VITE_SUPABASE_ANON_KEY</b> / <b>SUPABASE_ANON_KEY</b> from Environment Secrets automatically, or uses browser credentials saved below.
        </Text>

        {config.hasEnvSecrets && (
          <Box
            mb={4}
            p={3}
            borderRadius="10px"
            bg={config.source === 'local' ? '#eff6ff' : '#ecfdf5'}
            border={config.source === 'local' ? '1px solid #bfdbfe' : '1px solid #a7f3d0'}
            color={config.source === 'local' ? '#1e40af' : '#065f46'}
            fontSize="xs"
          >
            <Flex align="center" gap={2}>
              <ShieldCheck size={16} />
              <Text fontWeight="semibold">
                {config.source === 'local'
                  ? `Browser Override Active (Host: ${config.activeHost || 'custom'}) — Using credentials saved in this browser instead of Environment Secrets.`
                  : `Environment Secrets Detected (Host: ${config.envHost || 'configured'}) — Your Supabase URL and Anon Key are loaded securely from environment variables. Raw keys remain hidden.`}
              </Text>
            </Flex>
          </Box>
        )}

        {config.isConfigured && config.diagnostic.warning && (
          <Box
            mb={4}
            p={3}
            borderRadius="10px"
            bg="#fffbeb"
            border="1px solid #fde68a"
            color="#92400e"
            fontSize="xs"
          >
            <Flex align="flex-start" gap={2}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <Box>
                <Text fontWeight="semibold">{config.diagnostic.warning}</Text>
                <Text mt={1}>
                  Update <b>SUPABASE_ANON_KEY</b> in Environment Secrets or enter a valid public key override below and click Save.
                </Text>
              </Box>
            </Flex>
          </Box>
        )}

        {!config.isConfigured && (
          <Box
            mb={4}
            p={3}
            borderRadius="10px"
            bg="#fffbeb"
            border="1px solid #fde68a"
            color="#92400e"
            fontSize="xs"
          >
            <Text fontWeight="semibold" mb={1}>
              No active Supabase secrets detected in the Vite runtime yet.
            </Text>
            <Text>
              If you added secrets in the Secrets pane, make sure they are named <b>VITE_SUPABASE_URL</b> (or <b>SUPABASE_URL</b>) and <b>VITE_SUPABASE_ANON_KEY</b> (or <b>SUPABASE_ANON_KEY</b>), or enter them directly below to connect right away.
            </Text>
          </Box>
        )}

        <form onSubmit={handleSave}>
          <Stack gap={4}>
            <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                  Project URL {config.hasEnvSecrets ? '(Optional Override)' : '*'}
                </Text>
                <Input
                  size="sm"
                  placeholder={config.hasEnvSecrets ? 'Managed by Environment Secrets' : 'https://xyzcompany.supabase.co'}
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  required={!config.hasEnvSecrets}
                />
                <Text fontSize="10px" color="#94a3b8" mt={1}>
                  Found in Supabase Dashboard → Project Settings → API → Project URL
                </Text>
              </Box>

              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                  Anon / Public API Key {config.hasEnvSecrets ? '(Optional Override)' : '*'}
                </Text>
                <Input
                  size="sm"
                  type="password"
                  placeholder={config.hasEnvSecrets ? 'Managed by Environment Secrets' : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  required={!config.hasEnvSecrets}
                />
                <Text fontSize="10px" color="#94a3b8" mt={1}>
                  Client-safe anon/publishable key (Project Settings → API → Project API Keys)
                </Text>
              </Box>
            </SimpleGrid>

            {testResult && (
              <Box
                p={3}
                borderRadius="8px"
                bg={testResult.success ? '#f0fdf4' : '#fef2f2'}
                border={`1px solid ${testResult.success ? '#bbf7d0' : '#fecaca'}`}
                color={testResult.success ? '#15803d' : '#b91c1c'}
                fontSize="xs"
              >
                <Flex align="center" gap={2}>
                  {testResult.success ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                  <Text fontWeight="medium">{testResult.message}</Text>
                </Flex>
                {testResult.tablesVerified && testResult.tablesVerified.length > 0 && (
                  <Flex gap={1.5} flexWrap="wrap" mt={2}>
                    {testResult.tablesVerified.map((tbl) => (
                      <Badge key={tbl} size="xs" colorPalette="green" variant="subtle">
                        {tbl} ✓
                      </Badge>
                    ))}
                  </Flex>
                )}
              </Box>
            )}

            <Flex justify="space-between" align="center" pt={2} borderTop="1px solid #f1f5f9" wrap="wrap" gap={2}>
              <Flex gap={2} wrap="wrap">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  borderColor="#cbd5e1"
                  color="#0f172a"
                  onClick={handleTest}
                  disabled={(!config.isConfigured && (!urlInput || !keyInput)) || isTesting}
                >
                  {isTesting ? <RefreshCw size={14} className="animate-spin" /> : <Server size={14} />}
                  {isTesting ? 'Testing Connection...' : 'Test Database Connection'}
                </Button>

                {config.source === 'local' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    color="#64748b"
                    onClick={handleClearLocal}
                  >
                    Clear Saved Credentials
                  </Button>
                )}
              </Flex>

              <Button
                type="submit"
                size="sm"
                bg="#2563eb"
                color="white"
                _hover={{ bg: '#1d4ed8' }}
                disabled={isSaving || (!urlInput && !keyInput)}
              >
                Save Credentials to Browser
              </Button>
            </Flex>
          </Stack>
        </form>
      </Card.Root>

      {/* 3. Data Seeding & Synchronization */}
      <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5} boxShadow="xs">
        <Flex justify="space-between" align={{ base: 'flex-start', sm: 'center' }} direction={{ base: 'column', sm: 'row' }} gap={3}>
          <Box>
            <Heading size="sm" color="#0f172a" display="flex" alignItems="center" gap={2}>
              <RefreshCw size={18} color="#2563eb" /> Push & Sync ERP State to Supabase
            </Heading>
            <Text fontSize="xs" color="#64748b" mt={0.5}>
              All new edits sync automatically in the background. Use this button to push existing local records (projects, BOQ, RFIs, transfers, requisitions, POs, inventory, fleet, HR & payroll) into your Supabase tables.
            </Text>
          </Box>

          <Button
            size="sm"
            colorPalette="blue"
            onClick={handleSeedData}
            disabled={!config.isConfigured || isSeeding || !canManageDatabase}
            title={!canManageDatabase ? 'Requires authenticated session with Settings Manage permission or Super Admin role' : undefined}
          >
            {isSeeding ? <RefreshCw size={14} className="animate-spin" /> : <ArrowRight size={14} />}
            {isSeeding ? 'Syncing All Tables...' : 'Seed / Push Data to Supabase'}
          </Button>
        </Flex>
        {!canManageDatabase && (
          <Text fontSize="11px" color="#b45309" mt={2}>
            Database push is locked: sign in with an active Super Admin or authorized Settings Manager account to sync workspace records.
          </Text>
        )}

        {seedResult && (
          <Box
            mt={4}
            p={3.5}
            borderRadius="8px"
            bg={seedResult.success ? '#f0fdf4' : '#fef2f2'}
            border={`1px solid ${seedResult.success ? '#bbf7d0' : '#fecaca'}`}
            color={seedResult.success ? '#15803d' : '#b91c1c'}
            fontSize="xs"
          >
            <Flex align="center" gap={2} mb={seedResult.counts ? 2 : 0}>
              {seedResult.success ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
              <Text fontWeight="bold">{seedResult.message}</Text>
            </Flex>

            {seedResult.counts && Object.keys(seedResult.counts).length > 0 && (
              <Flex gap={2} flexWrap="wrap" mt={1}>
                {Object.entries(seedResult.counts).map(([tbl, count]) => (
                  <Badge key={tbl} size="xs" colorPalette="green" variant="subtle">
                    {tbl}: {count} records
                  </Badge>
                ))}
              </Flex>
            )}

            {seedResult.errors && Object.keys(seedResult.errors).length > 0 && (
              <Box mt={2} pt={2} borderTop="1px solid #fecaca" color="#991b1b">
                <Text fontWeight="bold" mb={1}>Table Notices:</Text>
                <Stack gap={0.5}>
                  {Object.entries(seedResult.errors).map(([tbl, errMsg]) => (
                    <Text key={tbl} fontSize="11px">
                      • <b>{tbl}</b>: {errMsg}
                    </Text>
                  ))}
                </Stack>
              </Box>
            )}
          </Box>
        )}
      </Card.Root>

      {/* 4. RBAC & Multi-Tenant RLS Migration Script */}
      <Card.Root bg="white" border="1px solid #bfdbfe" borderRadius="14px" p={5} boxShadow="xs">
        <Flex justify="space-between" align={{ base: 'flex-start', sm: 'center' }} direction={{ base: 'column', sm: 'row' }} gap={3} mb={3}>
          <Box>
            <Heading size="sm" color="#0f172a" display="flex" alignItems="center" gap={2}>
              <ShieldCheck size={18} color="#2563eb" /> RBAC & Multi-Company RLS Migration (rbac_migration.sql)
            </Heading>
            <Text fontSize="xs" color="#64748b" mt={0.5}>
              Non-destructive SQL migration adding Auth linking, granular module permissions, tenant isolation (<code style={{ fontSize: '11px' }}>company_id</code>), RPCs, and PostgreSQL Row-Level Security policies to existing Supabase tables.
            </Text>
          </Box>

          <Flex gap={2}>
            <Button
              size="xs"
              variant="outline"
              borderColor="#cbd5e1"
              color="#334155"
              onClick={handleDownloadMigration}
              title="Download rbac_migration.sql"
            >
              <Download size={14} /> Download Migration
            </Button>
            <Button
              size="xs"
              bg={copiedMigration ? '#16a34a' : '#2563eb'}
              color="white"
              onClick={handleCopyMigration}
            >
              {copiedMigration ? <CheckCircle2 size={14} /> : <Copy size={14} />}
              {copiedMigration ? 'Migration Copied!' : 'Copy RBAC Migration SQL'}
            </Button>
          </Flex>
        </Flex>

        <Box
          bg="#0f172a"
          color="#e2e8f0"
          p={4}
          borderRadius="10px"
          maxH="220px"
          overflowY="auto"
          fontFamily="mono"
          fontSize="11px"
          lineHeight="1.5"
          border="1px solid #334155"
        >
          <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
            {rbacMigrationSql.slice(0, 3000)}
            {'\n\n-- ... [Remaining RBAC functions, RPCs & RLS policies truncated in preview. Click Copy RBAC Migration SQL for complete script] ...'}
          </pre>
        </Box>
      </Card.Root>

      {/* 5. SQL Console Schema Reference */}
      <Card.Root bg="white" border="1px solid #e2e8f0" borderRadius="14px" p={5} boxShadow="xs">
        <Flex justify="space-between" align={{ base: 'flex-start', sm: 'center' }} direction={{ base: 'column', sm: 'row' }} gap={3} mb={3}>
          <Box>
            <Heading size="sm" color="#0f172a" display="flex" alignItems="center" gap={2}>
              <Layers size={18} color="#2563eb" /> Supabase Database Schema (SQL Console)
            </Heading>
            <Text fontSize="xs" color="#64748b" mt={0.5}>
              Complete DDL script creating all relational tables, indexes, Row Level Security policies, and master schema definitions.
            </Text>
          </Box>

          <Flex gap={2}>
            <Button
              size="xs"
              variant="outline"
              borderColor="#cbd5e1"
              color="#334155"
              onClick={handleDownloadSchema}
              title="Download schema as .sql file"
            >
              <Download size={14} /> Download .sql
            </Button>
            <Button
              size="xs"
              bg={copied ? '#16a34a' : '#0f172a'}
              color="white"
              onClick={handleCopySchema}
            >
              {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
              {copied ? 'Copied to Clipboard!' : 'Copy SQL Schema'}
            </Button>
          </Flex>
        </Flex>

        {/* Scrollable SQL Code Preview */}
        <Box
          bg="#0f172a"
          color="#e2e8f0"
          p={4}
          borderRadius="10px"
          maxH="260px"
          overflowY="auto"
          fontFamily="mono"
          fontSize="11px"
          lineHeight="1.5"
          border="1px solid #334155"
        >
          <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
            {SUPABASE_SQL_SCHEMA.slice(0, 3500)}
            {'\n\n-- ... [Remaining tables and seed data truncated in preview. Click Copy SQL Schema for full script] ...'}
          </pre>
        </Box>
      </Card.Root>
    </Stack>
  );
};
