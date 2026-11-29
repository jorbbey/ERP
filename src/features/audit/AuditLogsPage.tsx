import React, { useMemo, useState } from 'react';
import {
  Box,
  Flex,
  Heading,
  Text,
  Badge,
  HStack,
  VStack,
  Button,
  Input,
  SimpleGrid
} from '@chakra-ui/react';
import {
  History,
  Search,
  Download,
  RefreshCw,
  ShieldCheck,
  Users,
  Layers,
  Calendar,
  Filter
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { HelpTip } from '../../components/common/InfoTooltip';

export const AuditLogsPage: React.FC = () => {
  const {
    auditLogs,
    activeCompany,
    activeRole,
    canPerform,
    refreshAuditLogs
  } = useERP();

  const isSuperAdmin = activeRole === 'Super Admin';
  const canExport = isSuperAdmin || canPerform('audit_logs', 'export') || canPerform('settings', 'export');

  const [searchQuery, setSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const uniqueModules = useMemo(() => {
    const set = new Set<string>();
    auditLogs.forEach(l => {
      if (l.module) set.add(l.module);
    });
    return Array.from(set).sort();
  }, [auditLogs]);

  const uniqueRoles = useMemo(() => {
    const set = new Set<string>();
    auditLogs.forEach(l => {
      if (l.userRole) set.add(l.userRole);
    });
    return Array.from(set).sort();
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return auditLogs.filter(log => {
      if (moduleFilter !== 'all' && log.module !== moduleFilter) return false;
      if (roleFilter !== 'all' && log.userRole !== roleFilter) return false;
      const datePart = String(log.createdAt || '').slice(0, 10);
      if (dateFrom && datePart && datePart < dateFrom) return false;
      if (dateTo && datePart && datePart > dateTo) return false;
      if (q) {
        const hay = `${log.userName || ''} ${log.userRole || ''} ${log.module || ''} ${log.action || ''} ${log.details || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLogs, searchQuery, moduleFilter, roleFilter, dateFrom, dateTo]);

  const stats = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const todayCount = auditLogs.filter(l => String(l.createdAt || '').startsWith(today)).length;
    const actors = new Set(auditLogs.map(l => l.userName).filter(Boolean)).size;
    return {
      total: auditLogs.length,
      todayCount,
      modules: uniqueModules.length,
      actors
    };
  }, [auditLogs, uniqueModules]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAuditLogs();
    } finally {
      setRefreshing(false);
    }
  };

  const handleExportCsv = () => {
    if (!canExport) return;
    const headers = ['Timestamp', 'Actor', 'Role', 'Module', 'Action', 'Details'];
    const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredLogs.map(l =>
      [l.createdAt, l.userName, l.userRole, l.module, l.action, l.details].map(escapeCsv).join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Audit_Logs_${(activeCompany?.code || 'ERP').replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const moduleBadgeColor = (mod: string) => {
    const m = (mod || '').toLowerCase();
    if (m.includes('payroll')) return 'green';
    if (m.includes('access') || m.includes('security') || m.includes('setting')) return 'purple';
    if (m.includes('procurement') || m.includes('requisition')) return 'orange';
    if (m.includes('project')) return 'blue';
    if (m.includes('hr') || m.includes('staff')) return 'teal';
    return 'gray';
  };

  return (
    <Box pb={10} maxW="1400px" mx="auto">
      {/* Header */}
      <Flex justify="space-between" align="center" mb={6} wrap="wrap" gap={4}>
        <Box>
          <HStack gap={2} mb={1}>
            <Heading size="xl" fontWeight="900" color="slate.900" letterSpacing="-0.02em">
              Audit Logs
            </Heading>
            <Badge colorPalette="purple" variant="subtle" fontSize="xs" fontWeight="800" px={2.5} py={0.5} borderRadius="full">
              Compliance Trail
            </Badge>
            <HelpTip label="Compliance Audit Logs record business actions, approvals, payroll edits, and access changes. Technical system integrity diagnostics are maintained separately in Platform Administration." />
          </HStack>
          <Text color="slate.500" fontSize="sm">
            {isSuperAdmin
              ? 'Cross-company compliance ledger of user governance, payroll, procurement, and business configuration events.'
              : `Operational & governance audit trail for ${activeCompany.name}.`}
          </Text>
        </Box>

        <HStack gap={2}>
          <Button
            size="sm"
            variant="outline"
            bg="white"
            borderColor="slate.200"
            onClick={handleRefresh}
            loading={refreshing}
          >
            <RefreshCw size={14} style={{ marginRight: 6 }} />
            Refresh
          </Button>
          {canExport && (
            <Button
              size="sm"
              bg="slate.900"
              color="white"
              _hover={{ bg: 'slate.800' }}
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
            >
              <Download size={14} style={{ marginRight: 6 }} />
              Export CSV
            </Button>
          )}
        </HStack>
      </Flex>

      {/* Summary KPIs */}
      <SimpleGrid columns={{ base: 2, md: 4 }} gap={4} mb={6}>
        <Box bg="white" p={4} borderRadius="xl" border="1px solid" borderColor="slate.200">
          <Flex justify="space-between" align="center" mb={1}>
            <Text fontSize="xs" fontWeight="700" color="slate.500" textTransform="uppercase">Total Audit Events</Text>
            <Box p={1.5} bg="purple.50" color="purple.600" borderRadius="lg"><History size={15} /></Box>
          </Flex>
          <Text fontSize="2xl" fontWeight="900" color="slate.900">{stats.total}</Text>
          <Text fontSize="xs" color="slate.500">Recorded compliance entries</Text>
        </Box>

        <Box bg="white" p={4} borderRadius="xl" border="1px solid" borderColor="slate.200">
          <Flex justify="space-between" align="center" mb={1}>
            <Text fontSize="xs" fontWeight="700" color="slate.500" textTransform="uppercase">Events Today</Text>
            <Box p={1.5} bg="blue.50" color="blue.600" borderRadius="lg"><Calendar size={15} /></Box>
          </Flex>
          <Text fontSize="2xl" fontWeight="900" color="blue.700">{stats.todayCount}</Text>
          <Text fontSize="xs" color="slate.500">Actions logged today</Text>
        </Box>

        <Box bg="white" p={4} borderRadius="xl" border="1px solid" borderColor="slate.200">
          <Flex justify="space-between" align="center" mb={1}>
            <Text fontSize="xs" fontWeight="700" color="slate.500" textTransform="uppercase">Modules Audited</Text>
            <Box p={1.5} bg="teal.50" color="teal.600" borderRadius="lg"><Layers size={15} /></Box>
          </Flex>
          <Text fontSize="2xl" fontWeight="900" color="slate.900">{stats.modules}</Text>
          <Text fontSize="xs" color="slate.500">Active ERP domains</Text>
        </Box>

        <Box bg="white" p={4} borderRadius="xl" border="1px solid" borderColor="slate.200">
          <Flex justify="space-between" align="center" mb={1}>
            <Text fontSize="xs" fontWeight="700" color="slate.500" textTransform="uppercase">Distinct Actors</Text>
            <Box p={1.5} bg="emerald.50" color="emerald.600" borderRadius="lg"><Users size={15} /></Box>
          </Flex>
          <Text fontSize="2xl" fontWeight="900" color="slate.900">{stats.actors}</Text>
          <Text fontSize="xs" color="slate.500">Staff members recorded</Text>
        </Box>
      </SimpleGrid>

      {/* Filter Bar */}
      <Box bg="white" p={4} borderRadius="xl" border="1px solid" borderColor="slate.200" mb={5}>
        <Flex gap={3} wrap="wrap" align="center">
          <HStack flex="1" minW="220px" position="relative">
            <Box position="absolute" left={3} color="slate.400" pointerEvents="none">
              <Search size={15} />
            </Box>
            <Input
              pl={9}
              size="sm"
              bg="slate.50"
              borderRadius="lg"
              placeholder="Search actor, action, module, or details..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </HStack>

          <HStack gap={2} wrap="wrap">
            <HStack gap={1} color="slate.500">
              <Filter size={13} />
              <Text fontSize="xs" fontWeight="700">Module:</Text>
            </HStack>
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                fontSize: '12px',
                backgroundColor: '#f8fafc',
                color: '#1e293b',
                fontWeight: 600
              }}
            >
              <option value="all">All Modules</option>
              {uniqueModules.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                fontSize: '12px',
                backgroundColor: '#f8fafc',
                color: '#1e293b',
                fontWeight: 600
              }}
            >
              <option value="all">All Roles</option>
              {uniqueRoles.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>

            <Input
              type="date"
              size="sm"
              w="135px"
              bg="slate.50"
              borderRadius="lg"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="From date"
            />
            <Input
              type="date"
              size="sm"
              w="135px"
              bg="slate.50"
              borderRadius="lg"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="To date"
            />

            {(searchQuery || moduleFilter !== 'all' || roleFilter !== 'all' || dateFrom || dateTo) && (
              <Button
                size="xs"
                variant="ghost"
                color="slate.600"
                onClick={() => {
                  setSearchQuery('');
                  setModuleFilter('all');
                  setRoleFilter('all');
                  setDateFrom('');
                  setDateTo('');
                }}
              >
                Clear
              </Button>
            )}
          </HStack>
        </Flex>
      </Box>

      {/* Audit Ledger Table */}
      <Box bg="white" borderRadius="xl" border="1px solid" borderColor="slate.200" overflow="hidden">
        <Flex px={5} py={3.5} borderBottom="1px solid" borderColor="slate.100" justify="space-between" align="center" bg="slate.50">
          <HStack gap={2}>
            <ShieldCheck size={16} color="#6b21a8" />
            <Text fontSize="sm" fontWeight="800" color="slate.800">
              Compliance Audit Trail
            </Text>
          </HStack>
          <Text fontSize="xs" color="slate.500" fontWeight="600">
            Showing {filteredLogs.length} of {auditLogs.length} record(s)
          </Text>
        </Flex>

        {filteredLogs.length === 0 ? (
          <VStack py={14} gap={2}>
            <History size={28} color="#94a3b8" />
            <Text fontWeight="700" color="slate.700" fontSize="sm">No audit records match your filters</Text>
            <Text fontSize="xs" color="slate.500">
              Audit events are recorded automatically when authorized staff perform ERP transactions or configuration updates.
            </Text>
          </VStack>
        ) : (
          <Box overflowX="auto">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '11px 16px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Timestamp</th>
                  <th style={{ padding: '11px 16px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Actor & Role</th>
                  <th style={{ padding: '11px 16px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Module</th>
                  <th style={{ padding: '11px 16px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Action</th>
                  <th style={{ padding: '11px 16px', fontSize: '11px', fontWeight: 800, color: '#475569', textTransform: 'uppercase' }}>Activity Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map(log => (
                  <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 16px', whiteSpace: 'nowrap', fontFamily: 'monospace', fontSize: '12px', color: '#475569' }}>
                      {log.createdAt || '—'}
                    </td>
                    <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                      <Text fontWeight="700" color="slate.900" fontSize="13px">{log.userName || 'System'}</Text>
                      <Text fontSize="11px" color="slate.500">{log.userRole || 'Staff'}</Text>
                    </td>
                    <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                      <Badge colorPalette={moduleBadgeColor(log.module)} variant="subtle" fontSize="10px" px={2} py={0.5} borderRadius="md">
                        {log.module || 'ERP'}
                      </Badge>
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                      {log.action}
                    </td>
                    <td style={{ padding: '12px 16px', color: '#475569', maxWidth: '480px' }}>
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Box>
        )}
      </Box>
    </Box>
  );
};
