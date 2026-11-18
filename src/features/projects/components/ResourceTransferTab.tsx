import React, { useState } from 'react';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Badge,
  SimpleGrid,
  Card,
  Table,
  Input,
  Stack
} from '@chakra-ui/react';
import { useERP } from '../../../context/ERPContext';
import { Project, ResourceTransferRequisition } from '../../../types';
import {
  ArrowLeftRight,
  Users,
  Briefcase,
  Building2,
  Plus,
  CheckCircle2,
  XCircle,
  Truck,
  Eye,
  Printer,
  Clock,
  X
} from 'lucide-react';
import { HelpTip } from '../../../components/common/InfoTooltip';

interface ResourceTransferTabProps {
  project: Project;
}

export const ResourceTransferTab: React.FC<ResourceTransferTabProps> = ({ project }) => {
  const {
    projects,
    employees,
    equipment,
    vehicles,
    projectStaff,
    resourceTransfers,
    createResourceTransfer,
    updateResourceTransferStatus,
    activeCompany
  } = useERP();

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'Staff' | 'Consultant' | 'Property'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState<ResourceTransferRequisition | null>(null);
  const [actionNotes, setActionNotes] = useState('');

  // Create form state
  const [category, setCategory] = useState<'Staff' | 'Consultant' | 'Property'>('Staff');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(employees[0]?.id ? String(employees[0].id) : '');
  const [consultantName, setConsultantName] = useState('');
  const [consultantCompany, setConsultantCompany] = useState('');
  const [consultantSpecialty, setConsultantSpecialty] = useState('Structural & Civil Advisory');
  const [propertyMode, setPropertyMode] = useState<'fleet' | 'custom'>('fleet');
  const [selectedAssetRef, setSelectedAssetRef] = useState<string>('');
  const [customPropertyName, setCustomPropertyName] = useState('');
  const [customPropertyCode, setCustomPropertyCode] = useState('');
  const [propertyCondition, setPropertyCondition] = useState<'Excellent' | 'Good' | 'Fair' | 'Needs Maintenance'>('Good');

  const otherProjects = projects.filter(p => p.id !== project.id);
  const [toProjectSelection, setToProjectSelection] = useState<string>(
    otherProjects[0]?.id ? String(otherProjects[0].id) : 'HQ_YARD'
  );
  const [toLocationCustom, setToLocationCustom] = useState('');
  const [transferType, setTransferType] = useState<'Permanent' | 'Temporary'>('Temporary');
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().split('T')[0]);
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [priority, setPriority] = useState<'Normal' | 'High' | 'Urgent'>('Normal');
  const [justification, setJustification] = useState('');

  // Relevant transfers (either outgoing from or incoming to this project)
  const projectTransfers = resourceTransfers.filter(
    t => t.fromProjectId === project.id || t.toProjectId === project.id
  );

  const filteredTransfers = projectTransfers.filter(t => {
    const matchCat = categoryFilter === 'ALL' || t.resourceCategory === categoryFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchSearch =
      !q ||
      t.transferNo.toLowerCase().includes(q) ||
      t.resourceName.toLowerCase().includes(q) ||
      t.fromProjectName.toLowerCase().includes(q) ||
      t.toProjectName.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const pendingCount = projectTransfers.filter(t => t.status === 'Pending Approval').length;
  const activeTransitCount = projectTransfers.filter(t => t.status === 'Approved' || t.status === 'In Transit').length;
  const completedCount = projectTransfers.filter(t => t.status === 'Completed').length;

  const assignedStaffIds = new Set(
    projectStaff.filter(s => s.projectId === project.id && s.status === 'Active').map(s => s.employeeId)
  );

  const combinedProperties = [
    ...equipment.map(eq => ({
      key: `EQ-${eq.id}`,
      id: eq.id,
      name: eq.name,
      identifier: `${eq.equipmentCode}${eq.serialNumber ? ` • SN: ${eq.serialNumber}` : ''}`
    })),
    ...vehicles.map(v => ({
      key: `VH-${v.id}`,
      id: v.id,
      name: `${v.model} (${v.type})`,
      identifier: `${v.vehicleCode} • Plate: ${v.plateNumber}`
    }))
  ];

  const handleOpenCreate = () => {
    setCategory('Staff');
    setSelectedEmployeeId(employees[0]?.id ? String(employees[0].id) : '');
    setConsultantName('');
    setConsultantCompany('');
    setConsultantSpecialty('Structural & Civil Advisory');
    setPropertyMode('fleet');
    setSelectedAssetRef(combinedProperties[0]?.key || '');
    setCustomPropertyName('');
    setCustomPropertyCode('');
    setPropertyCondition('Good');
    setToProjectSelection(otherProjects[0]?.id ? String(otherProjects[0].id) : 'HQ_YARD');
    setToLocationCustom('');
    setTransferType('Temporary');
    setEffectiveDate(new Date().toISOString().split('T')[0]);
    setExpectedReturnDate('');
    setPriority('Normal');
    setJustification('');
    setShowCreateModal(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!justification.trim()) return;

    const targetProj = projects.find(p => String(p.id) === toProjectSelection);
    const toProjectName = targetProj
      ? targetProj.name
      : toProjectSelection === 'HQ_YARD'
      ? 'Head Office / Central Equipment Yard'
      : 'External Site / Client Facility';
    const toLocation = targetProj ? targetProj.siteLocation : (toLocationCustom.trim() || 'Central Operations Yard');

    let resourceId: number | undefined;
    let resourceName = '';
    let resourceIdentifier = '';

    if (category === 'Staff') {
      const emp = employees.find(em => String(em.id) === selectedEmployeeId) || employees[0];
      if (!emp) return;
      resourceId = emp.id;
      resourceName = emp.name;
      resourceIdentifier = `${emp.code} • ${emp.position}`;
    } else if (category === 'Consultant') {
      if (!consultantName.trim()) return;
      resourceName = consultantName.trim();
      resourceIdentifier = consultantSpecialty.trim() || 'Project Consultant';
    } else {
      if (propertyMode === 'fleet' && selectedAssetRef) {
        const asset = combinedProperties.find(a => a.key === selectedAssetRef);
        if (!asset) return;
        resourceId = asset.key.startsWith('EQ-') ? asset.id : undefined;
        resourceName = asset.name;
        resourceIdentifier = asset.identifier;
      } else {
        if (!customPropertyName.trim()) return;
        resourceName = customPropertyName.trim();
        resourceIdentifier = customPropertyCode.trim() || 'Site Asset / Equipment';
      }
    }

    createResourceTransfer({
      resourceCategory: category,
      resourceId,
      resourceName,
      resourceIdentifier,
      consultantCompany: category === 'Consultant' ? consultantCompany.trim() : undefined,
      consultantSpecialty: category === 'Consultant' ? consultantSpecialty.trim() : undefined,
      propertyCondition: category === 'Property' ? propertyCondition : undefined,
      fromProjectId: project.id,
      fromProjectName: project.name,
      fromLocation: project.siteLocation,
      toProjectId: targetProj?.id,
      toProjectName,
      toLocation,
      transferType,
      effectiveDate,
      expectedReturnDate: transferType === 'Temporary' ? expectedReturnDate || undefined : undefined,
      justification: justification.trim(),
      priority
    });

    setShowCreateModal(false);
  };

  const liveSelected = selectedTransfer
    ? resourceTransfers.find(t => t.id === selectedTransfer.id) || selectedTransfer
    : null;

  return (
    <Stack gap={5}>
      {/* KPI Cards */}
      <SimpleGrid columns={{ base: 1, sm: 3 }} gap={4}>
        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center">
            <Box>
              <Flex align="center">
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Pending Authorization
                </Text>
                <HelpTip text="Transfer requisitions awaiting Project Manager or Executive Director sign-off before resource mobilization." />
              </Flex>
              <Text fontSize="2xl" fontWeight="black" color="#d97706" mt={1}>
                {pendingCount}
              </Text>
            </Box>
            <Box p={2.5} bg="#fffbeb" color="#d97706" borderRadius="10px">
              <Clock size={20} />
            </Box>
          </Flex>
          <Text fontSize="11px" color="#64748b" mt={2}>
            Awaiting transfer release sign-off
          </Text>
        </Card.Root>

        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center">
            <Box>
              <Flex align="center">
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Approved &amp; In Transit
                </Text>
                <HelpTip text="Staff, consultants, or site properties approved for deployment and currently mobilizing between project sites." />
              </Flex>
              <Text fontSize="2xl" fontWeight="black" color="#2563eb" mt={1}>
                {activeTransitCount}
              </Text>
            </Box>
            <Box p={2.5} bg="#eff6ff" color="#2563eb" borderRadius="10px">
              <Truck size={20} />
            </Box>
          </Flex>
          <Text fontSize="11px" color="#2563eb" mt={2}>
            Active inter-site mobilizations
          </Text>
        </Card.Root>

        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center">
            <Box>
              <Flex align="center">
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Completed Handovers
                </Text>
                <HelpTip text="Confirmed inter-site transfers that automatically updated project staff rosters and fleet allocation records." />
              </Flex>
              <Text fontSize="2xl" fontWeight="black" color="#16a34a" mt={1}>
                {completedCount}
              </Text>
            </Box>
            <Box p={2.5} bg="#f0fdf4" color="#16a34a" borderRadius="10px">
              <CheckCircle2 size={20} />
            </Box>
          </Flex>
          <Text fontSize="11px" color="#16a34a" mt={2}>
            Site rosters &amp; asset logs updated
          </Text>
        </Card.Root>
      </SimpleGrid>

      {/* Main Ledger Card */}
      <Card.Root bg="white" borderRadius="14px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
        <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={3}>
          <Box>
            <Flex align="center">
              <Heading size="sm" color="#0f172a">
                Staff, Consultant &amp; Property Transfer Requisitions
              </Heading>
              <HelpTip text="Formal requisition workflow to redeploy company personnel, external consultants, machinery, vehicles, and site properties between projects." />
            </Flex>
            <Text fontSize="xs" color="#64748b">
              Controlled inter-site redeployment with approval tracking and automatic roster/asset updates.
            </Text>
          </Box>
          <Button size="sm" bg="#0284c7" color="white" onClick={handleOpenCreate}>
            <Plus size={15} /> Raise Transfer Requisition
          </Button>
        </Flex>

        {/* Filter Bar */}
        <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={3}>
          <Flex gap={1.5} wrap="wrap">
            {(['ALL', 'Staff', 'Consultant', 'Property'] as const).map(cat => (
              <Button
                key={cat}
                size="xs"
                variant={categoryFilter === cat ? 'solid' : 'outline'}
                bg={categoryFilter === cat ? '#0f172a' : 'white'}
                color={categoryFilter === cat ? 'white' : '#475569'}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat === 'ALL' ? 'All Categories' : cat}
              </Button>
            ))}
          </Flex>
          <Input
            size="xs"
            maxW="260px"
            placeholder="Filter by transfer no, resource, or site..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </Flex>

        {filteredTransfers.length === 0 ? (
          <Box py={10} textAlign="center" color="#94a3b8" fontSize="xs">
            No resource transfer requisitions found for this project. Click &ldquo;Raise Transfer Requisition&rdquo; to initiate a movement.
          </Box>
        ) : (
          <Box overflowX="auto">
            <Table.Root size="sm" striped minW="820px">
              <Table.Header bg="#f8fafc">
                <Table.Row>
                  <Table.ColumnHeader>Transfer No</Table.ColumnHeader>
                  <Table.ColumnHeader>Category</Table.ColumnHeader>
                  <Table.ColumnHeader>Resource / Asset</Table.ColumnHeader>
                  <Table.ColumnHeader>Transfer Route</Table.ColumnHeader>
                  <Table.ColumnHeader>Type &amp; Effective</Table.ColumnHeader>
                  <Table.ColumnHeader>Priority</Table.ColumnHeader>
                  <Table.ColumnHeader>Status</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right">Workflow Actions</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {filteredTransfers.map(tr => (
                  <Table.Row key={tr.id}>
                    <Table.Cell fontSize="xs" fontWeight="bold" fontFamily="mono" color="#0f172a">
                      {tr.transferNo}
                    </Table.Cell>
                    <Table.Cell>
                      <Badge
                        size="xs"
                        colorPalette={
                          tr.resourceCategory === 'Staff'
                            ? 'blue'
                            : tr.resourceCategory === 'Consultant'
                            ? 'purple'
                            : 'teal'
                        }
                      >
                        <Flex align="center" gap={1}>
                          {tr.resourceCategory === 'Staff' && <Users size={11} />}
                          {tr.resourceCategory === 'Consultant' && <Briefcase size={11} />}
                          {tr.resourceCategory === 'Property' && <Building2 size={11} />}
                          {tr.resourceCategory}
                        </Flex>
                      </Badge>
                    </Table.Cell>
                    <Table.Cell fontSize="xs">
                      <Text fontWeight="bold" color="#0f172a">{tr.resourceName}</Text>
                      <Text fontSize="10px" color="#64748b">
                        {tr.resourceIdentifier || tr.consultantCompany || ''}
                      </Text>
                    </Table.Cell>
                    <Table.Cell fontSize="xs">
                      <Flex align="center" gap={1.5} wrap="wrap">
                        <Badge size="xs" variant="subtle" colorPalette={tr.fromProjectId === project.id ? 'orange' : 'gray'}>
                          {tr.fromProjectName}
                        </Badge>
                        <ArrowLeftRight size={11} color="#64748b" />
                        <Badge size="xs" variant="subtle" colorPalette={tr.toProjectId === project.id ? 'green' : 'blue'}>
                          {tr.toProjectName}
                        </Badge>
                      </Flex>
                    </Table.Cell>
                    <Table.Cell fontSize="xs">
                      <Text fontWeight="semibold" color="#334155">{tr.transferType}</Text>
                      <Text fontSize="10px" color="#64748b">
                        Eff: {tr.effectiveDate}
                        {tr.expectedReturnDate ? ` • Ret: ${tr.expectedReturnDate}` : ''}
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge
                        size="xs"
                        colorPalette={tr.priority === 'Urgent' ? 'red' : tr.priority === 'High' ? 'orange' : 'gray'}
                      >
                        {tr.priority}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge
                        size="xs"
                        colorPalette={
                          tr.status === 'Completed'
                            ? 'green'
                            : tr.status === 'In Transit'
                            ? 'purple'
                            : tr.status === 'Approved'
                            ? 'blue'
                            : tr.status === 'Rejected'
                            ? 'red'
                            : 'yellow'
                        }
                      >
                        {tr.status}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell textAlign="right">
                      <Flex justify="flex-end" gap={1} wrap="wrap">
                        {tr.status === 'Pending Approval' && (
                          <>
                            <Button
                              size="xs"
                              colorPalette="green"
                              variant="subtle"
                              onClick={() => updateResourceTransferStatus(tr.id, 'Approved', 'Approved for site mobilization.')}
                              title="Approve Transfer"
                            >
                              <CheckCircle2 size={12} /> Approve
                            </Button>
                            <Button
                              size="xs"
                              colorPalette="red"
                              variant="subtle"
                              onClick={() => updateResourceTransferStatus(tr.id, 'Rejected', 'Declined due to current site schedule priority.')}
                              title="Reject Transfer"
                            >
                              <XCircle size={12} />
                            </Button>
                          </>
                        )}
                        {tr.status === 'Approved' && (
                          <Button
                            size="xs"
                            colorPalette="purple"
                            variant="subtle"
                            onClick={() => updateResourceTransferStatus(tr.id, 'In Transit', 'Resource released and currently mobilizing to destination site.')}
                          >
                            <Truck size={12} /> Dispatch
                          </Button>
                        )}
                        {tr.status === 'In Transit' && (
                          <Button
                            size="xs"
                            colorPalette="green"
                            onClick={() => updateResourceTransferStatus(tr.id, 'Completed', 'Received and signed off at destination project site.')}
                          >
                            <CheckCircle2 size={12} /> Complete Handover
                          </Button>
                        )}
                        <Button
                          size="xs"
                          variant="ghost"
                          colorPalette="blue"
                          onClick={() => {
                            setActionNotes('');
                            setSelectedTransfer(tr);
                          }}
                        >
                          <Eye size={12} /> Voucher
                        </Button>
                      </Flex>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>
        )}
      </Card.Root>

      {/* Modal: Create Resource Transfer Requisition */}
      {showCreateModal && (
        <Box
          position="fixed"
          inset="0"
          bg="rgba(15, 23, 42, 0.65)"
          zIndex="1000"
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW="620px" w="100%" p={{ base: 4, sm: 6 }} boxShadow="2xl" maxH="92vh" overflowY="auto">
            <Flex justify="space-between" align="center" mb={1}>
              <Heading size="md" color="#0f172a">Raise Resource Transfer Requisition</Heading>
              <Button size="xs" variant="ghost" onClick={() => setShowCreateModal(false)}><X size={16} /></Button>
            </Flex>
            <Text fontSize="xs" color="#64748b" mb={4}>
              Formally transfer Staff, External Consultants, or Site Properties/Machinery from {project.name}.
            </Text>

            <form onSubmit={handleCreateSubmit}>
              <Stack gap={3.5}>
                {/* Category Picker */}
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1.5}>Resource Category *</Text>
                  <SimpleGrid columns={3} gap={2}>
                    {(['Staff', 'Consultant', 'Property'] as const).map(cat => (
                      <Button
                        key={cat}
                        type="button"
                        size="sm"
                        variant={category === cat ? 'solid' : 'outline'}
                        bg={category === cat ? '#0284c7' : 'white'}
                        color={category === cat ? 'white' : '#334155'}
                        onClick={() => setCategory(cat)}
                      >
                        {cat === 'Staff' && <Users size={14} />}
                        {cat === 'Consultant' && <Briefcase size={14} />}
                        {cat === 'Property' && <Building2 size={14} />}
                        {cat}
                      </Button>
                    ))}
                  </SimpleGrid>
                </Box>

                {/* Dynamic Category Inputs */}
                {category === 'Staff' && (
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Select Staff Member *</Text>
                    <select
                      value={selectedEmployeeId}
                      onChange={(e) => setSelectedEmployeeId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                      required
                    >
                      {employees.map(emp => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} — {emp.position} ({emp.code}) {assignedStaffIds.has(emp.id) ? '[Currently On Site]' : ''}
                        </option>
                      ))}
                    </select>
                  </Box>
                )}

                {category === 'Consultant' && (
                  <Stack gap={2.5} p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Consultant Name *</Text>
                      <Input
                        size="sm"
                        bg="white"
                        placeholder="e.g. Engr. D. Kalu / QS Tunde Balogun"
                        value={consultantName}
                        onChange={(e) => setConsultantName(e.target.value)}
                        required
                      />
                    </Box>
                    <SimpleGrid columns={{ base: 1, sm: 2 }} gap={2.5}>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Consulting Firm / Practice</Text>
                        <Input
                          size="sm"
                          bg="white"
                          placeholder="e.g. Arup Consulting Engineers"
                          value={consultantCompany}
                          onChange={(e) => setConsultantCompany(e.target.value)}
                        />
                      </Box>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Advisory Discipline</Text>
                        <Input
                          size="sm"
                          bg="white"
                          placeholder="e.g. Structural / MEP / Geotech"
                          value={consultantSpecialty}
                          onChange={(e) => setConsultantSpecialty(e.target.value)}
                        />
                      </Box>
                    </SimpleGrid>
                  </Stack>
                )}

                {category === 'Property' && (
                  <Stack gap={2.5} p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                    <Flex justify="space-between" align="center">
                      <Text fontSize="xs" fontWeight="bold" color="#334155">Property / Asset Source</Text>
                      <Flex gap={1}>
                        <Button
                          type="button"
                          size="xs"
                          variant={propertyMode === 'fleet' ? 'solid' : 'outline'}
                          onClick={() => setPropertyMode('fleet')}
                        >
                          Fleet / Plant Register
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant={propertyMode === 'custom' ? 'solid' : 'outline'}
                          onClick={() => setPropertyMode('custom')}
                        >
                          Custom Site Property
                        </Button>
                      </Flex>
                    </Flex>

                    {propertyMode === 'fleet' ? (
                      <select
                        value={selectedAssetRef}
                        onChange={(e) => setSelectedAssetRef(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                      >
                        {combinedProperties.map(p => (
                          <option key={p.key} value={p.key}>
                            {p.name} ({p.identifier})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <SimpleGrid columns={{ base: 1, sm: 2 }} gap={2.5}>
                        <Input
                          size="sm"
                          bg="white"
                          placeholder="Property name (e.g. Site Porta-Cabin 20ft)"
                          value={customPropertyName}
                          onChange={(e) => setCustomPropertyName(e.target.value)}
                          required
                        />
                        <Input
                          size="sm"
                          bg="white"
                          placeholder="Asset Tag / Serial No."
                          value={customPropertyCode}
                          onChange={(e) => setCustomPropertyCode(e.target.value)}
                        />
                      </SimpleGrid>
                    )}

                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Handover Condition</Text>
                      <select
                        value={propertyCondition}
                        onChange={(e) => setPropertyCondition(e.target.value as any)}
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="Excellent">Excellent</option>
                        <option value="Good">Good (Working Order)</option>
                        <option value="Fair">Fair (Minor Wear)</option>
                        <option value="Needs Maintenance">Needs Maintenance</option>
                      </select>
                    </Box>
                  </Stack>
                )}

                {/* Destination & Schedule */}
                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Receiving Project / Destination *</Text>
                    <select
                      value={toProjectSelection}
                      onChange={(e) => setToProjectSelection(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                    >
                      {otherProjects.map(p => (
                        <option key={p.id} value={String(p.id)}>
                          {p.name} ({p.projectNumber})
                        </option>
                      ))}
                      <option value="HQ_YARD">Head Office / Central Equipment Yard</option>
                      <option value="EXTERNAL">External Facility / Client Location</option>
                    </select>
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Transfer Nature *</Text>
                    <select
                      value={transferType}
                      onChange={(e) => setTransferType(e.target.value as any)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="Temporary">Temporary Secondment / Loan</option>
                      <option value="Permanent">Permanent Reassignment</option>
                    </select>
                  </Box>
                </SimpleGrid>

                {(toProjectSelection === 'HQ_YARD' || toProjectSelection === 'EXTERNAL') && (
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Destination Site Address</Text>
                    <Input
                      size="sm"
                      placeholder="Specify receiving depot or address..."
                      value={toLocationCustom}
                      onChange={(e) => setToLocationCustom(e.target.value)}
                    />
                  </Box>
                )}

                <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Effective Date *</Text>
                    <Input
                      size="sm"
                      type="date"
                      value={effectiveDate}
                      onChange={(e) => setEffectiveDate(e.target.value)}
                      required
                    />
                  </Box>
                  {transferType === 'Temporary' && (
                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Expected Return Date</Text>
                      <Input
                        size="sm"
                        type="date"
                        value={expectedReturnDate}
                        onChange={(e) => setExpectedReturnDate(e.target.value)}
                      />
                    </Box>
                  )}
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Priority</Text>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as any)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="Normal">Normal</option>
                      <option value="High">High</option>
                      <option value="Urgent">Urgent</option>
                    </select>
                  </Box>
                </SimpleGrid>

                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Operational Justification *</Text>
                  <textarea
                    rows={3}
                    placeholder="Explain why this staff member, consultant, or property is being redeployed..."
                    value={justification}
                    onChange={(e) => setJustification(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-sky-500"
                    required
                  />
                </Box>

                <Flex justify="flex-end" gap={2} mt={2}>
                  <Button size="sm" variant="outline" onClick={() => setShowCreateModal(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" bg="#0284c7" color="white" type="submit">
                    Submit Transfer Requisition
                  </Button>
                </Flex>
              </Stack>
            </form>
          </Box>
        </Box>
      )}

      {/* Modal: Printable Transfer Requisition Voucher & Audit History */}
      {liveSelected && (
        <Box
          position="fixed"
          inset="0"
          bg="rgba(15, 23, 42, 0.65)"
          zIndex="1000"
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW="720px" w="100%" p={{ base: 4, sm: 6 }} boxShadow="2xl" maxH="92vh" overflowY="auto">
            <Flex justify="space-between" align="flex-start" borderBottom="2px solid #0f172a" pb={4} mb={4}>
              <Box>
                <Heading size="md" color="#0f172a" textTransform="uppercase">{activeCompany.name}</Heading>
                <Text fontSize="xs" fontWeight="bold" color="#0284c7">
                  INTER-SITE RESOURCE TRANSFER VOUCHER ({liveSelected.resourceCategory.toUpperCase()})
                </Text>
                <Text fontSize="10px" color="#64748b">Mobilization, Custody Transfer &amp; Site Handover Authorization</Text>
              </Box>
              <Box textAlign="right">
                <Badge size="sm" colorPalette="blue" fontFamily="mono">{liveSelected.transferNo}</Badge>
                <Text fontSize="10px" color="#64748b" mt={1}>Requested: {liveSelected.requestedDate}</Text>
                <Badge
                  size="xs"
                  mt={1}
                  colorPalette={
                    liveSelected.status === 'Completed' ? 'green' :
                    liveSelected.status === 'Approved' ? 'blue' :
                    liveSelected.status === 'In Transit' ? 'purple' :
                    liveSelected.status === 'Rejected' ? 'red' : 'yellow'
                  }
                >
                  {liveSelected.status}
                </Badge>
              </Box>
            </Flex>

            <SimpleGrid columns={{ base: 1, sm: 2 }} gap={4} fontSize="xs" p={3.5} bg="#f8fafc" borderRadius="10px" mb={4}>
              <Box>
                <Text color="#64748b">Resource Name:</Text>
                <Text fontWeight="bold" color="#0f172a" fontSize="sm">{liveSelected.resourceName}</Text>
                <Text color="#475569" mt={0.5}>{liveSelected.resourceIdentifier}</Text>
                {liveSelected.consultantCompany && (
                  <Text color="#475569" mt={0.5}>Firm: {liveSelected.consultantCompany}</Text>
                )}
                {liveSelected.propertyCondition && (
                  <Text color="#475569" mt={0.5}>Condition at Dispatch: {liveSelected.propertyCondition}</Text>
                )}
              </Box>
              <Box>
                <Text color="#64748b">Transfer Type &amp; Dates:</Text>
                <Text fontWeight="bold" color="#0f172a">{liveSelected.transferType} Reassignment</Text>
                <Text color="#475569" mt={0.5}>Effective: {liveSelected.effectiveDate}</Text>
                {liveSelected.expectedReturnDate && (
                  <Text color="#475569">Expected Return: {liveSelected.expectedReturnDate}</Text>
                )}
                <Text color="#475569" mt={0.5}>Requested By: {liveSelected.requestedBy}</Text>
              </Box>
              <Box>
                <Text color="#64748b">Releasing Site (From):</Text>
                <Text fontWeight="bold" color="#0f172a">{liveSelected.fromProjectName}</Text>
                <Text color="#64748b">{liveSelected.fromLocation}</Text>
              </Box>
              <Box>
                <Text color="#64748b">Receiving Site (To):</Text>
                <Text fontWeight="bold" color="#0284c7">{liveSelected.toProjectName}</Text>
                <Text color="#64748b">{liveSelected.toLocation}</Text>
              </Box>
            </SimpleGrid>

            <Box mb={4}>
              <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Operational Justification</Text>
              <Box p={3} bg="#f1f5f9" borderRadius="8px" fontSize="xs" color="#0f172a">
                {liveSelected.justification}
              </Box>
            </Box>

            {liveSelected.approvalHistory && liveSelected.approvalHistory.length > 0 && (
              <Box mb={4}>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={2}>Approval &amp; Custody Audit Trail</Text>
                <Stack gap={2}>
                  {liveSelected.approvalHistory.map(step => (
                    <Flex key={step.id} p={2.5} bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0" justify="space-between" align="center" gap={2}>
                      <Box>
                        <Flex align="center" gap={2}>
                          <Badge size="xs" colorPalette={step.action === 'Rejected' ? 'red' : step.action === 'Completed' ? 'green' : 'blue'}>
                            {step.action}
                          </Badge>
                          <Text fontSize="xs" fontWeight="bold" color="#0f172a">{step.actorName}</Text>
                          <Text fontSize="10px" color="#64748b">({step.actorRole})</Text>
                        </Flex>
                        {step.comments && <Text fontSize="11px" color="#475569" mt={1}>{step.comments}</Text>}
                      </Box>
                      <Text fontSize="10px" color="#64748b" fontFamily="mono">{step.timestamp}</Text>
                    </Flex>
                  ))}
                </Stack>
              </Box>
            )}

            {liveSelected.status !== 'Completed' && liveSelected.status !== 'Rejected' && (
              <Box mb={4} p={3} bg="#eff6ff" borderRadius="10px" border="1px solid #bfdbfe">
                <Text fontSize="xs" fontWeight="bold" color="#1e40af" mb={1.5}>Process Workflow Step</Text>
                <Input
                  size="xs"
                  bg="white"
                  placeholder="Optional handover remarks or authorization note..."
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  mb={2}
                />
                <Flex gap={2} wrap="wrap">
                  {liveSelected.status === 'Pending Approval' && (
                    <>
                      <Button
                        size="xs"
                        colorPalette="green"
                        onClick={() => updateResourceTransferStatus(liveSelected.id, 'Approved', actionNotes || 'Authorized for mobilization')}
                      >
                        Approve Transfer
                      </Button>
                      <Button
                        size="xs"
                        colorPalette="red"
                        variant="outline"
                        onClick={() => updateResourceTransferStatus(liveSelected.id, 'Rejected', actionNotes || 'Transfer request declined')}
                      >
                        Reject Request
                      </Button>
                    </>
                  )}
                  {liveSelected.status === 'Approved' && (
                    <Button
                      size="xs"
                      colorPalette="purple"
                      onClick={() => updateResourceTransferStatus(liveSelected.id, 'In Transit', actionNotes || 'Dispatched to receiving site')}
                    >
                      Mark In Transit / Mobilizing
                    </Button>
                  )}
                  {liveSelected.status === 'In Transit' && (
                    <Button
                      size="xs"
                      colorPalette="green"
                      onClick={() => updateResourceTransferStatus(liveSelected.id, 'Completed', actionNotes || 'Received on site & custody transferred')}
                    >
                      Confirm Receipt &amp; Complete Handover
                    </Button>
                  )}
                </Flex>
              </Box>
            )}

            <Flex justify="flex-end" gap={2} className="no-print">
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer size={14} /> Print Voucher
              </Button>
              <Button size="sm" bg="#0f172a" color="white" onClick={() => setSelectedTransfer(null)}>
                Close
              </Button>
            </Flex>
          </Box>
        </Box>
      )}
    </Stack>
  );
};
