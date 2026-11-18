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
import { Project, Requisition } from '../../../types';
import { ShoppingCart, Clock, Truck, Plus, Eye, X, Search, Printer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { HelpTip } from '../../../components/common/InfoTooltip';
import { RequisitionCreateModal } from '../../requisitions/components/RequisitionCreateModal';
import { RequisitionDetailModal } from '../../requisitions/components/RequisitionDetailModal';
import { RequisitionVoucherModal } from '../../requisitions/components/RequisitionVoucherModal';

interface SiteProcurementTabProps {
  project: Project;
}

export const SiteProcurementTab: React.FC<SiteProcurementTabProps> = ({ project }) => {
  const navigate = useNavigate();
  const { requisitions, purchaseOrders, activeCompany } = useERP();
  const currency = activeCompany?.currency || '₦';

  const currentRequisitions = requisitions.filter(
    r => r?.projectId === project?.id || (project?.name && r?.projectName === project?.name)
  );
  const currentPOs = purchaseOrders.filter(
    p => p?.projectId === project?.id || (project?.name && p?.projectName === project?.name)
  );

  const totalReqValue = currentRequisitions.reduce((sum, r) => sum + (Number(r?.totalEstimatedAmount) || 0), 0);
  const totalPOValue = currentPOs.reduce((sum, p) => sum + (Number(p?.totalAmount) || 0), 0);

  const [activeSubTab, setActiveSubTab] = useState<'requisitions' | 'purchaseOrders'>('requisitions');

  // Pop-up modal states (in-place instead of redirecting to /requisitions)
  const [showRequisitionPopup, setShowRequisitionPopup] = useState(false);
  const [showAllSitesInPopup, setShowAllSitesInPopup] = useState(false);
  const [popupSearch, setPopupSearch] = useState('');
  const [popupStatusFilter, setPopupStatusFilter] = useState<string>('ALL');
  const [showCreateReqModal, setShowCreateReqModal] = useState(false);
  const [selectedReq, setSelectedReq] = useState<Requisition | null>(null);
  const [voucherReq, setVoucherReq] = useState<Requisition | null>(null);

  const popupRequisitions = (showAllSitesInPopup ? requisitions : currentRequisitions).filter(req => {
    const matchesStatus = popupStatusFilter === 'ALL' || req.status === popupStatusFilter;
    const q = popupSearch.toLowerCase().trim();
    const matchesQuery =
      !q ||
      req.requisitionNo.toLowerCase().includes(q) ||
      req.title.toLowerCase().includes(q) ||
      req.requestedBy.toLowerCase().includes(q) ||
      req.projectName.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const liveSelectedReq = selectedReq
    ? requisitions.find(r => r.id === selectedReq.id) || selectedReq
    : null;

  return (
    <Stack gap={5}>
      {/* Top Banner KPI Cards */}
      <SimpleGrid columns={{ base: 1, sm: 3 }} gap={4}>
        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center">
            <Box>
              <Flex align="center">
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Site Requisitions
                </Text>
                <HelpTip text="Total estimated value of material, service, and equipment requisitions submitted for this construction site." />
              </Flex>
              <Text fontSize="xl" fontWeight="black" color="#2563eb" mt={1}>
                {currency} {(totalReqValue ?? 0).toLocaleString()}
              </Text>
            </Box>
            <Box p={2.5} bg="#eff6ff" color="#2563eb" borderRadius="10px">
              <ShoppingCart size={20} />
            </Box>
          </Flex>
          <Text fontSize="11px" color="#64748b" mt={2}>
            {currentRequisitions.length} Requisitions filed for this site
          </Text>
        </Card.Root>

        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center">
            <Box>
              <Flex align="center">
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Committed Purchase Orders
                </Text>
                <HelpTip text="Approved and active vendor Purchase Orders (POs) directly tied to this project's procurement pipeline." />
              </Flex>
              <Text fontSize="xl" fontWeight="black" color="#16a34a" mt={1}>
                {currency} {(totalPOValue ?? 0).toLocaleString()}
              </Text>
            </Box>
            <Box p={2.5} bg="#f0fdf4" color="#16a34a" borderRadius="10px">
              <Truck size={20} />
            </Box>
          </Flex>
          <Text fontSize="11px" color="#16a34a" fontWeight="medium" mt={2}>
            {currentPOs.length} Purchase orders issued
          </Text>
        </Card.Root>

        <Card.Root bg="white" borderRadius="14px" p={4} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center">
            <Box>
              <Flex align="center">
                <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#64748b">
                  Pending Delivery / Dispatched
                </Text>
                <HelpTip text="Count of requisitions currently under approval review or dispatched from stores in transit to site." />
              </Flex>
              <Text fontSize="xl" fontWeight="black" color="#d97706" mt={1}>
                {currentRequisitions.filter(r => r.status === 'Dispatched' || r.status === 'Pending Review').length} In Pipeline
              </Text>
            </Box>
            <Box p={2.5} bg="#fffbeb" color="#d97706" borderRadius="10px">
              <Clock size={20} />
            </Box>
          </Flex>
          <Text fontSize="11px" color="#64748b" mt={2}>
            Store materials in transit to site
          </Text>
        </Card.Root>
      </SimpleGrid>

      {/* Sub-Tabs Toggle */}
      <Flex bg="#f1f5f9" p={1} borderRadius="10px" gap={1} maxW="400px">
        <Button
          size="xs"
          flex="1"
          bg={activeSubTab === 'requisitions' ? 'white' : 'transparent'}
          color={activeSubTab === 'requisitions' ? '#2563eb' : '#64748b'}
          boxShadow={activeSubTab === 'requisitions' ? 'xs' : 'none'}
          fontWeight={activeSubTab === 'requisitions' ? 'bold' : 'medium'}
          onClick={() => setActiveSubTab('requisitions')}
        >
          <ShoppingCart size={14} /> Requisitions ({currentRequisitions.length})
        </Button>
        <Button
          size="xs"
          flex="1"
          bg={activeSubTab === 'purchaseOrders' ? 'white' : 'transparent'}
          color={activeSubTab === 'purchaseOrders' ? '#2563eb' : '#64748b'}
          boxShadow={activeSubTab === 'purchaseOrders' ? 'xs' : 'none'}
          fontWeight={activeSubTab === 'purchaseOrders' ? 'bold' : 'medium'}
          onClick={() => setActiveSubTab('purchaseOrders')}
        >
          <Truck size={14} /> Purchase Orders ({currentPOs.length})
        </Button>
      </Flex>

      {/* VIEW 1: REQUISITIONS */}
      {activeSubTab === 'requisitions' && (
        <Card.Root bg="white" borderRadius="14px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={3}>
            <Box>
              <Flex align="center">
                <Heading size="sm" color="#0f172a">Site Requisitions</Heading>
                <HelpTip text="Manage site requisitions directly inside this project workspace without navigating away." />
              </Flex>
              <Text fontSize="xs" color="#64748b">
                Quantity surveyor &amp; site engineer submissions linked directly to this project site.
              </Text>
            </Box>
            <Flex gap={2} wrap="wrap">
              <Button
                size="sm"
                variant="outline"
                colorPalette="blue"
                onClick={() => setShowCreateReqModal(true)}
              >
                <Plus size={14} /> New Requisition
              </Button>
              <Button size="sm" bg="#2563eb" color="white" onClick={() => setShowRequisitionPopup(true)}>
                Open Requisition Module
              </Button>
            </Flex>
          </Flex>

          {currentRequisitions.length === 0 ? (
            <Box py={8} textAlign="center" color="#94a3b8" fontSize="xs">
              No store requisitions raised for this site yet.
            </Box>
          ) : (
            <Box overflowX="auto" mx={{ base: -5, sm: 0 }} px={{ base: 5, sm: 0 }}>
              <Table.Root size="sm" striped minW="700px">
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    <Table.ColumnHeader color="#475569">Req No</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Date</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Requisition Title</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Requested By</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569" textAlign="right">Estimated Value</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Priority</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Status</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569" textAlign="right">Actions</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {currentRequisitions.map((req) => (
                    <Table.Row key={req.id}>
                      <Table.Cell fontSize="xs" fontWeight="bold" color="#0f172a">
                        {req.requisitionNo}
                      </Table.Cell>
                      <Table.Cell fontSize="xs" color="#64748b">
                        {req.requisitionDate}
                      </Table.Cell>
                      <Table.Cell fontSize="xs" fontWeight="medium" color="#0f172a">
                        {req.title}
                      </Table.Cell>
                      <Table.Cell fontSize="xs" color="#334155">
                        {req.requestedBy}
                      </Table.Cell>
                      <Table.Cell fontSize="xs" fontWeight="bold" color="#2563eb" textAlign="right">
                        {req.totalEstimatedAmount !== undefined ? `${currency} ${(Number(req.totalEstimatedAmount) || 0).toLocaleString()}` : 'Unpriced'}
                      </Table.Cell>
                      <Table.Cell>
                        <Badge size="xs" colorPalette={req.priority === 'Urgent' ? 'red' : req.priority === 'High' ? 'orange' : 'gray'}>
                          {req.priority}
                        </Badge>
                      </Table.Cell>
                      <Table.Cell>
                        <Flex align="center" gap={1.5} wrap="wrap">
                          <Badge
                            size="xs"
                            colorPalette={
                              req.status === 'Delivered' ? 'green' :
                              req.status === 'Dispatched' ? 'purple' :
                              req.status === 'Approved' ? 'blue' :
                              req.status === 'Rejected' ? 'red' : 'yellow'
                            }
                          >
                            {req.status}
                          </Badge>
                          {req.purchaseOrderNo && (
                            <Badge size="xs" colorPalette="purple" variant="subtle">
                              PO: {req.purchaseOrderNo}
                            </Badge>
                          )}
                        </Flex>
                      </Table.Cell>
                      <Table.Cell textAlign="right">
                        <Flex justify="flex-end" gap={1}>
                          {!req.purchaseOrderNo && (req.status === 'Approved' || req.status === 'Ready for Dispatch' || req.status === 'Pending Review') && (
                            <Button
                              size="xs"
                              colorPalette="purple"
                              variant="subtle"
                              onClick={() => navigate('/procurement', { state: { prefillRequisitionId: req.id } })}
                              title="Generate PO in Procurement"
                            >
                              <ShoppingCart size={11} style={{ marginRight: 2 }} /> Raise PO
                            </Button>
                          )}
                          <Button
                            size="xs"
                            variant="ghost"
                            colorPalette="blue"
                            onClick={() => setSelectedReq(req)}
                          >
                            <Eye size={12} /> View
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
      )}

      {/* VIEW 2: PURCHASE ORDERS */}
      {activeSubTab === 'purchaseOrders' && (
        <Card.Root bg="white" borderRadius="14px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
          <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={3}>
            <Box>
              <Heading size="sm" color="#0f172a">Site Vendor Purchase Orders (POs)</Heading>
              <Text fontSize="xs" color="#64748b">
                Vendor purchase orders allocated and dispatched to this project site.
              </Text>
            </Box>
            <Button size="sm" bg="#2563eb" color="white" onClick={() => navigate('/procurement')}>
              Open Procurement Module
            </Button>
          </Flex>

          {currentPOs.length === 0 ? (
            <Box py={8} textAlign="center" color="#94a3b8" fontSize="xs">
              No purchase orders committed specifically for this site yet.
            </Box>
          ) : (
            <Box overflowX="auto" mx={{ base: -5, sm: 0 }} px={{ base: 5, sm: 0 }}>
              <Table.Root size="sm" striped minW="700px">
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    <Table.ColumnHeader color="#475569">PO Number</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Supplier</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Order Date</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Expected Delivery</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569" textAlign="right">Total Sum</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569">Status</Table.ColumnHeader>
                    <Table.ColumnHeader color="#475569" textAlign="right">Actions</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {currentPOs.map((po) => (
                    <Table.Row key={po.id}>
                      <Table.Cell fontSize="xs" fontWeight="bold" color="#0f172a">
                        <Text>{po.poNumber}</Text>
                        {po.requisitionNo && (
                          <Badge size="xs" colorPalette="purple" variant="subtle" mt={0.5}>
                            Req: {po.requisitionNo}
                          </Badge>
                        )}
                      </Table.Cell>
                      <Table.Cell fontSize="xs" color="#0f172a">
                        {po.supplierName}
                      </Table.Cell>
                      <Table.Cell fontSize="xs" color="#64748b">
                        {po.orderDate}
                      </Table.Cell>
                      <Table.Cell fontSize="xs" color="#64748b">
                        {po.expectedDelivery}
                      </Table.Cell>
                      <Table.Cell fontSize="xs" fontWeight="bold" color="#2563eb" textAlign="right">
                        {currency} {(Number(po?.totalAmount) || 0).toLocaleString()}
                      </Table.Cell>
                      <Table.Cell>
                        <Badge
                          size="xs"
                          colorPalette={
                            po.status === 'received' ? 'green' :
                            po.status === 'approved' ? 'blue' :
                            po.status === 'pending_approval' ? 'yellow' : 'gray'
                          }
                        >
                          {po.status.replace('_', ' ')}
                        </Badge>
                      </Table.Cell>
                      <Table.Cell textAlign="right">
                        <Button
                          size="xs"
                          variant="ghost"
                          colorPalette="blue"
                          onClick={() => navigate('/procurement')}
                        >
                          View PO
                        </Button>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Root>
            </Box>
          )}
        </Card.Root>
      )}

      {/* POP-UP MODAL: Site Requisition Module Workspace */}
      {showRequisitionPopup && (
        <Box
          position="fixed"
          inset="0"
          bg="rgba(15, 23, 42, 0.65)"
          zIndex="950"
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 5 }}
          backdropFilter="blur(2px)"
        >
          <Box
            bg="white"
            borderRadius="18px"
            maxW="1040px"
            w="100%"
            maxH="90vh"
            display="flex"
            flexDirection="column"
            overflow="hidden"
            boxShadow="2xl"
            border="1px solid #cbd5e1"
          >
            {/* Popup Header */}
            <Flex
              bg="#0f172a"
              color="white"
              px={6}
              py={4}
              justify="space-between"
              align="center"
              gap={3}
              wrap="wrap"
            >
              <Box>
                <Flex align="center" gap={2}>
                  <ShoppingCart size={18} color="#38bdf8" />
                  <Heading size="md" color="white">Requisition Module — {project.name}</Heading>
                </Flex>
                <Text fontSize="xs" color="#94a3b8" mt={0.5}>
                  Raise, review, approve, discuss, and print requisitions directly inside the project workspace.
                </Text>
              </Box>
              <Flex gap={2} align="center">
                <Button
                  size="sm"
                  bg="#0284c7"
                  color="white"
                  onClick={() => setShowCreateReqModal(true)}
                >
                  <Plus size={14} /> Raise Requisition
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  color="#cbd5e1"
                  onClick={() => setShowRequisitionPopup(false)}
                >
                  <X size={18} />
                </Button>
              </Flex>
            </Flex>

            {/* Filters Bar */}
            <Flex
              px={6}
              py={3}
              bg="#f8fafc"
              borderBottom="1px solid #e2e8f0"
              justify="space-between"
              align="center"
              wrap="wrap"
              gap={3}
            >
              <Flex align="center" gap={2} flex="1" minW="240px">
                <Search size={14} color="#64748b" />
                <Input
                  size="xs"
                  bg="white"
                  placeholder="Search requisition no, title, or requester..."
                  value={popupSearch}
                  onChange={(e) => setPopupSearch(e.target.value)}
                  maxW="280px"
                />
                <select
                  value={popupStatusFilter}
                  onChange={(e) => setPopupStatusFilter(e.target.value)}
                  className="text-xs px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-slate-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Pending Review">Pending Review</option>
                  <option value="Approved">Approved</option>
                  <option value="Flagged for Clarification">Flagged for Clarification</option>
                  <option value="Dispatched">Dispatched</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </Flex>

              <Flex align="center" gap={2}>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAllSitesInPopup}
                    onChange={(e) => setShowAllSitesInPopup(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Show All Company Projects ({requisitions.length})
                </label>
              </Flex>
            </Flex>

            {/* Table Body */}
            <Box p={5} overflowY="auto" flex="1">
              {popupRequisitions.length === 0 ? (
                <Box py={10} textAlign="center" color="#64748b" fontSize="sm">
                  No requisitions match the current filter. Click &ldquo;Raise Requisition&rdquo; to submit a new request.
                </Box>
              ) : (
                <Table.Root size="sm" striped>
                  <Table.Header bg="#f1f5f9">
                    <Table.Row>
                      <Table.ColumnHeader>Req No</Table.ColumnHeader>
                      <Table.ColumnHeader>Project</Table.ColumnHeader>
                      <Table.ColumnHeader>Title</Table.ColumnHeader>
                      <Table.ColumnHeader>Items</Table.ColumnHeader>
                      <Table.ColumnHeader textAlign="right">Est. Value</Table.ColumnHeader>
                      <Table.ColumnHeader>Status</Table.ColumnHeader>
                      <Table.ColumnHeader textAlign="right">Actions</Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {popupRequisitions.map((req) => (
                      <Table.Row key={req.id}>
                        <Table.Cell fontSize="xs" fontWeight="bold">{req.requisitionNo}</Table.Cell>
                        <Table.Cell fontSize="xs" color="#475569">{req.projectName}</Table.Cell>
                        <Table.Cell fontSize="xs" fontWeight="medium">
                          <Text>{req.title}</Text>
                          <Text fontSize="10px" color="#64748b">By {req.requestedBy} • {req.requisitionDate}</Text>
                        </Table.Cell>
                        <Table.Cell fontSize="xs">{(req.items || []).length} lines</Table.Cell>
                        <Table.Cell fontSize="xs" fontWeight="bold" color="#2563eb" textAlign="right">
                          {req.totalEstimatedAmount !== undefined
                            ? `${currency} ${(Number(req.totalEstimatedAmount) || 0).toLocaleString()}`
                            : 'Unpriced'}
                        </Table.Cell>
                        <Table.Cell>
                          <Badge
                            size="xs"
                            colorPalette={
                              req.status === 'Delivered' ? 'green' :
                              req.status === 'Dispatched' ? 'purple' :
                              req.status === 'Approved' ? 'blue' :
                              req.status === 'Rejected' ? 'red' : 'yellow'
                            }
                          >
                            {req.status}
                          </Badge>
                        </Table.Cell>
                        <Table.Cell textAlign="right">
                          <Flex justify="flex-end" gap={1.5}>
                            <Button
                              size="xs"
                              colorPalette="blue"
                              variant="subtle"
                              onClick={() => setSelectedReq(req)}
                            >
                              <Eye size={12} /> Inspect
                            </Button>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => setVoucherReq(req)}
                              title="Print Voucher"
                            >
                              <Printer size={12} />
                            </Button>
                          </Flex>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Root>
              )}
            </Box>

            <Flex px={6} py={3} bg="#f8fafc" borderTop="1px solid #e2e8f0" justify="space-between" align="center">
              <Text fontSize="xs" color="#64748b">
                Showing {popupRequisitions.length} requisition record(s)
              </Text>
              <Button size="sm" variant="outline" onClick={() => setShowRequisitionPopup(false)}>
                Close Pop-Up
              </Button>
            </Flex>
          </Box>
        </Box>
      )}

      {/* Nested Pop-Ups */}
      {showCreateReqModal && (
        <RequisitionCreateModal
          defaultProjectId={project.id}
          onClose={() => setShowCreateReqModal(false)}
        />
      )}

      {liveSelectedReq && (
        <RequisitionDetailModal
          requisition={liveSelectedReq}
          onClose={() => setSelectedReq(null)}
          onOpenPrintVoucher={(req) => setVoucherReq(req)}
          onOpenDispatch={() => {
            setSelectedReq(null);
            navigate('/inventory');
          }}
        />
      )}

      {voucherReq && (
        <RequisitionVoucherModal
          requisition={voucherReq}
          onClose={() => setVoucherReq(null)}
        />
      )}
    </Stack>
  );
};
