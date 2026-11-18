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
  Stack,
  NativeSelect
} from '@chakra-ui/react';
import { useERP } from '../../context/ERPContext';
import { Requisition } from '../../types';
import { DispatchRequestsTab } from './components/DispatchRequestsTab';
import { WaybillsTab } from './components/WaybillsTab';
import { RequisitionCreateModal } from './components/RequisitionCreateModal';
import { RequisitionDetailModal } from './components/RequisitionDetailModal';
import { RequisitionVoucherModal } from './components/RequisitionVoucherModal';
import { PageActionGuide } from '../../components/common/PageActionGuide';
import { HelpTip } from '../../components/common/InfoTooltip';
import { 
  ClipboardList, 
  Plus, 
  Truck, 
  PackageCheck, 
  Printer, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Filter,
  Search,
  MessageSquare,
  FileText,
  AlertTriangle,
  Building2
} from 'lucide-react';

export const RequisitionsPage: React.FC = () => {
  const { 
    requisitions, 
    projects, 
    activeCompany, 
    currentUserName, 
    activeRole,
    dispatchRequests,
    waybills
  } = useERP();

  const [mainTab, setMainTab] = useState<'requisitions' | 'dispatch' | 'waybills'>('requisitions');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [projectFilter, setProjectFilter] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedReq, setSelectedReq] = useState<Requisition | null>(null);
  const [voucherReq, setVoucherReq] = useState<Requisition | null>(null);

  const pendingCount = requisitions.filter(r => r.status === 'Pending Review').length;
  const flaggedCount = requisitions.filter(r => r.status === 'Flagged for Clarification').length;
  const approvedCount = requisitions.filter(r => r.status === 'Approved').length;
  const dispatchedCount = requisitions.filter(r => r.status === 'Dispatched' || r.status === 'Delivered').length;
  const totalRequisitionValue = requisitions.reduce((acc, r) => acc + (r.totalEstimatedAmount || 0), 0);

  const activeSelectedReq = selectedReq
    ? (requisitions.find(r => r.id === selectedReq.id) || selectedReq)
    : null;

  const filteredRequisitions = requisitions.filter(r => {
    if (!r) return false;
    const matchesStatus = filterStatus === 'All' || r.status === filterStatus;
    const matchesProject = projectFilter === 'All' || String(r.projectId) === projectFilter;
    const q = (searchTerm || '').trim().toLowerCase();
    const matchesSearch =
      !q ||
      (r.requisitionNo || '').toLowerCase().includes(q) ||
      (r.title || '').toLowerCase().includes(q) ||
      (r.projectName || '').toLowerCase().includes(q) ||
      (r.requestedBy || '').toLowerCase().includes(q);

    return matchesStatus && matchesProject && matchesSearch;
  });

  const getStatusBadge = (status: Requisition['status']) => {
    switch (status) {
      case 'Approved':
        return <Badge size="xs" colorPalette="green">APPROVED</Badge>;
      case 'Flagged for Clarification':
        return <Badge size="xs" colorPalette="yellow">FLAGGED FOR CLARIFICATION</Badge>;
      case 'Pending Review':
        return <Badge size="xs" colorPalette="orange">PENDING REVIEW</Badge>;
      case 'Dispatched':
        return <Badge size="xs" colorPalette="purple">DISPATCHED</Badge>;
      case 'Delivered':
        return <Badge size="xs" colorPalette="teal">DELIVERED AT SITE</Badge>;
      case 'Rejected':
        return <Badge size="xs" colorPalette="red">REJECTED</Badge>;
      case 'Cancelled':
        return <Badge size="xs" colorPalette="gray">CANCELLED</Badge>;
      default:
        return <Badge size="xs">{status}</Badge>;
    }
  };

  return (
    <Stack gap={6}>
      {/* Top Banner */}
      <Card.Root bg="white" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
        <Flex direction={{ base: 'column', sm: 'row' }} justify="space-between" align={{ sm: 'center' }} gap={4}>
          <Box>
            <Flex align="center" gap={3}>
              <Box p={2.5} bg="#2563eb" color="white" borderRadius="12px">
                <ClipboardList size={26} />
              </Box>
              <Box>
                <Flex align="center" gap={2}>
                  <Heading size="lg" color="#0f172a" fontWeight="bold">
                    Requisition & Site Dispatches
                  </Heading>
                  <HelpTip label="Formal material request lifecycle from site submission and approval through store reservation, PO conversion, and delivery waybills." />
                </Flex>
                <Text fontSize="xs" color="#64748b" mt={0.5}>
                  Site engineer material requests, management review workflow, warehouse stock allocations, and transport waybills.
                </Text>
              </Box>
            </Flex>
          </Box>
          <Button size="sm" colorPalette="blue" onClick={() => setShowCreateModal(true)} fontWeight="semibold">
            <Plus size={16} /> Request Materials
          </Button>
        </Flex>
      </Card.Root>

      {/* Plain-English Guided Workflow */}
      <PageActionGuide
        storageKey="requisitions_page_guide"
        title="How Material Requests & Dispatches Work"
        goalDescription="When job sites need cement, rebar, gravel, or equipment, site engineers submit a Material Request here. Once approved by management, the warehouse reserves the stock and arranges truck dispatch."
        steps={[
          {
            stepNumber: 1,
            title: "Submit Material Request",
            description: "Click 'Request Materials' above. Select your project, required items, quantity, and urgency (Normal or Urgent)."
          },
          {
            stepNumber: 2,
            title: "Management Approval",
            description: "Department heads and managers review the request against project budget. Upon approval, items are allocated from store stock."
          },
          {
            stepNumber: 3,
            title: "Dispatch Truck & Issue Waybill",
            description: "The warehouse prepares the materials, assigns a driver and truck, and generates a formal delivery waybill (Gate Pass)."
          },
          {
            stepNumber: 4,
            title: "Site Receives Delivery",
            description: "The site foreman checks physical quantities upon arrival, signs the delivery note, and marks the request as delivered."
          }
        ]}
        tip="Looking to dispatch stock that has already been approved? Switch to the 'Dispatch Requests Queue' tab below to load trucks and print waybills."
      />

      {/* KPI Cards */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={4}>
        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex align="center" gap={1}>
            <Text fontSize="xs" fontWeight="bold" color="#64748b" textTransform="uppercase">Total Requisitioned Value</Text>
            <HelpTip label="Estimated total monetary value of all site material requests submitted across projects." />
          </Flex>
          <Text fontSize="xl" fontWeight="black" color="#0f172a" mt={1}>
            {activeCompany.currency} {totalRequisitionValue.toLocaleString()}
          </Text>
          <Text fontSize="11px" color="#16a34a" mt={0.5}>{requisitions.length} total site submissions</Text>
        </Card.Root>

        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex align="center" gap={1}>
            <Text fontSize="xs" fontWeight="bold" color="#64748b" textTransform="uppercase">Awaiting Approval</Text>
            <HelpTip label="Requests pending verification or executive sign-off by mandatory office approvers." />
          </Flex>
          <Flex align="center" gap={1.5} mt={1}>
            <Clock size={20} color="#d97706" />
            <Text fontSize="xl" fontWeight="black" color="#d97706">{pendingCount} Pending</Text>
          </Flex>
          <Text fontSize="11px" color="#94a3b8" mt={0.5}>Executive authorization required</Text>
        </Card.Root>

        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex align="center" gap={1}>
            <Text fontSize="xs" fontWeight="bold" color="#64748b" textTransform="uppercase">Ready for Dispatch</Text>
            <HelpTip label="Approved requests ready to reserve stock in Warehouse & Stock or convert into Purchase Orders." />
          </Flex>
          <Flex align="center" gap={1.5} mt={1}>
            <CheckCircle2 size={20} color="#16a34a" />
            <Text fontSize="xl" fontWeight="black" color="#16a34a">{approvedCount} Approved</Text>
          </Flex>
          <Text fontSize="11px" color="#94a3b8" mt={0.5}>Queued in warehouse stores</Text>
        </Card.Root>

        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex align="center" gap={1}>
            <Text fontSize="xs" fontWeight="bold" color="#64748b" textTransform="uppercase">Active Site Waybills</Text>
            <HelpTip label="Truck gate passes and delivery waybills confirming goods dispatched to construction sites." />
          </Flex>
          <Flex align="center" gap={1.5} mt={1}>
            <Truck size={20} color="#2563eb" />
            <Text fontSize="xl" fontWeight="black" color="#2563eb">{waybills.length} Delivery Notes</Text>
          </Flex>
          <Text fontSize="11px" color="#94a3b8" mt={0.5}>{dispatchedCount} fulfilled requests</Text>
        </Card.Root>
      </SimpleGrid>

      {/* Main Tabs Navigation */}
      <Flex borderBottom="2px solid #e2e8f0" gap={4} overflowX="auto" pb="1px">
        {[
          { id: 'requisitions', label: `Requisitions Register (${requisitions.length})`, tip: 'Full register of all material requests with approvals, comments, and voucher printing.' },
          { id: 'dispatch', label: `Dispatch Requests Queue (${dispatchRequests.length})`, tip: 'Warehouse truck loading queue for approved site requisitions.' },
          { id: 'waybills', label: `Waybills & Delivery Notes (${waybills.length})`, tip: 'Signed transport gate passes and site receipt confirmations.' }
        ].map((tab) => (
          <Flex
            key={tab.id}
            as="button"
            align="center"
            gap={1}
            pb={3}
            fontSize="sm"
            fontWeight={mainTab === tab.id ? 'bold' : 'medium'}
            color={mainTab === tab.id ? '#2563eb' : '#64748b'}
            borderBottom={mainTab === tab.id ? '2px solid #2563eb' : '2px solid transparent'}
            cursor="pointer"
            whiteSpace="nowrap"
            onClick={() => setMainTab(tab.id as any)}
          >
            <Text>{tab.label}</Text>
            <HelpTip label={tab.tip} />
          </Flex>
        ))}
      </Flex>

      {/* TAB 1: REQUISITIONS REGISTER */}
      {mainTab === 'requisitions' && (
        <Stack gap={4}>
          {/* Search & Filters */}
          <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
            <Flex direction={{ base: 'column', md: 'row' }} justify="space-between" align={{ md: 'center' }} gap={3}>
              <Box maxW="380px" w="100%">
                <Flex align="center" bg="#f8fafc" px={3} py={1.5} borderRadius="10px" border="1px solid #cbd5e1">
                  <Search size={16} color="#94a3b8" style={{ marginRight: '8px' }} />
                  <input
                    placeholder="Search requisition #, project, title, or requester..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ width: '100%', fontSize: '13px', background: 'transparent', border: 'none', outline: 'none' }}
                  />
                </Flex>
              </Box>

              <Flex gap={2} flexWrap="wrap" align="center">
                <Flex align="center" gap={1.5}>
                  <Text fontSize="xs" color="#64748b" fontWeight="medium">Status:</Text>
                  <NativeSelect.Root size="sm">
                    <NativeSelect.Field
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      bg="white"
                      borderColor="#cbd5e1"
                    >
                      <option value="All">All Statuses</option>
                      <option value="Pending Review">Pending Review</option>
                      <option value="Flagged for Clarification">Flagged for Clarification</option>
                      <option value="Approved">Approved</option>
                      <option value="Dispatched">Dispatched</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Rejected">Rejected</option>
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Flex>

                <Flex align="center" gap={1.5}>
                  <Text fontSize="xs" color="#64748b" fontWeight="medium">Project:</Text>
                  <NativeSelect.Root size="sm">
                    <NativeSelect.Field
                      value={projectFilter}
                      onChange={(e) => setProjectFilter(e.target.value)}
                      bg="white"
                      borderColor="#cbd5e1"
                    >
                      <option value="All">All Projects</option>
                      {projects.map(p => (
                        <option key={p.id} value={String(p.id)}>{p.name}</option>
                      ))}
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Flex>
              </Flex>
            </Flex>
          </Card.Root>

          {/* Table */}
          <Card.Root bg="white" borderRadius="16px" border="1px solid #e2e8f0" overflow="hidden" boxShadow="xs">
            <Box overflowX="auto">
              <Table.Root size="sm" variant="outline" minW="900px">
                <Table.Header>
                  <Table.Row bg="#f8fafc">
                    <Table.ColumnHeader fontSize="10px">Requisition # & Date</Table.ColumnHeader>
                    <Table.ColumnHeader fontSize="10px">Project & Work Package</Table.ColumnHeader>
                    <Table.ColumnHeader fontSize="10px">Requested By</Table.ColumnHeader>
                    <Table.ColumnHeader fontSize="10px">Priority</Table.ColumnHeader>
                    <Table.ColumnHeader fontSize="10px">Items Breakdown</Table.ColumnHeader>
                    <Table.ColumnHeader fontSize="10px">Estimated Total</Table.ColumnHeader>
                    <Table.ColumnHeader fontSize="10px">Status</Table.ColumnHeader>
                    <Table.ColumnHeader fontSize="10px" textAlign="right">Actions</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {filteredRequisitions.length === 0 ? (
                    <Table.Row>
                      <Table.Cell colSpan={8} textAlign="center" py={8} color="#64748b" fontSize="xs">
                        No material requisitions found matching current criteria.
                      </Table.Cell>
                    </Table.Row>
                  ) : (
                    filteredRequisitions.map((req) => (
                      <Table.Row key={req.id} _hover={{ bg: '#f8fafc' }}>
                        <Table.Cell fontSize="xs">
                          <Text fontWeight="bold" fontFamily="mono" color="#2563eb">{req.requisitionNo}</Text>
                          <Text fontSize="10px" color="#94a3b8">{req.requisitionDate}</Text>
                        </Table.Cell>
                        <Table.Cell fontSize="xs">
                          <Text fontWeight="semibold" color="#0f172a">{req.title}</Text>
                          <Text fontSize="10px" color="#64748b">{req.projectName}</Text>
                        </Table.Cell>
                        <Table.Cell fontSize="xs">
                          <Text fontWeight="medium" color="#334155">{req.requestedBy}</Text>
                          <Text fontSize="10px" color="#94a3b8">{req.department}</Text>
                        </Table.Cell>
                        <Table.Cell fontSize="xs">
                          <Badge size="xs" colorPalette={req.priority === 'Urgent' ? 'red' : req.priority === 'High' ? 'orange' : 'gray'}>
                            {req.priority}
                          </Badge>
                        </Table.Cell>
                        <Table.Cell fontSize="xs">
                          {(() => {
                            const reqItems = Array.isArray(req.items) ? req.items : [];
                            return (
                              <>
                                <Text color="#475569">{reqItems.length} item{reqItems.length !== 1 ? 's' : ''}</Text>
                                <Text fontSize="10px" color="#94a3b8" truncate maxW="150px">
                                  {reqItems.map(i => `${i.itemName} (${i.quantityRequired} ${i.unit})`).join(', ')}
                                </Text>
                              </>
                            );
                          })()}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" fontWeight="bold" color={req.totalEstimatedAmount ? '#16a34a' : '#64748b'}>
                          {req.totalEstimatedAmount !== undefined && req.totalEstimatedAmount !== null
                            ? `${activeCompany.currency} ${req.totalEstimatedAmount.toLocaleString()}`
                            : <Badge size="xs" colorPalette="gray" variant="subtle">Unpriced</Badge>}
                        </Table.Cell>
                        <Table.Cell fontSize="xs">
                          {getStatusBadge(req.status)}
                          {req.purchaseOrderNo && (
                            <Box mt={1}>
                              <Badge size="xs" colorPalette="purple" variant="subtle">
                                PO: {req.purchaseOrderNo}
                              </Badge>
                            </Box>
                          )}
                        </Table.Cell>
                        <Table.Cell fontSize="xs" textAlign="right">
                          <Flex justify="flex-end" gap={1}>
                            <Button size="xs" variant="ghost" colorPalette="blue" onClick={() => setSelectedReq(req)} title="Review Requisition">
                              Review
                            </Button>
                            <Button size="xs" variant="ghost" colorPalette="gray" onClick={() => setVoucherReq(req)} title="Print Voucher">
                              <Printer size={13} />
                            </Button>
                          </Flex>
                        </Table.Cell>
                      </Table.Row>
                    ))
                  )}
                </Table.Body>
              </Table.Root>
            </Box>
          </Card.Root>
        </Stack>
      )}

      {/* TAB 2: DISPATCH REQUESTS */}
      {mainTab === 'dispatch' && (
        <DispatchRequestsTab />
      )}

      {/* TAB 3: WAYBILLS & DELIVERY NOTES */}
      {mainTab === 'waybills' && (
        <WaybillsTab />
      )}

      {/* CREATE REQUISITION MODAL */}
      {showCreateModal && (
        <RequisitionCreateModal onClose={() => setShowCreateModal(false)} />
      )}

      {/* REQUISITION DETAIL & APPROVAL MODAL */}
      {activeSelectedReq && (
        <RequisitionDetailModal
          requisition={activeSelectedReq}
          onClose={() => setSelectedReq(null)}
          onOpenPrintVoucher={(req) => { setSelectedReq(null); setVoucherReq(req); }}
          onOpenDispatch={() => { setSelectedReq(null); setMainTab('dispatch'); }}
        />
      )}

      {/* PRINT VOUCHER MODAL */}
      {voucherReq && (
        <RequisitionVoucherModal
          requisition={voucherReq}
          onClose={() => setVoucherReq(null)}
        />
      )}
    </Stack>
  );
};
