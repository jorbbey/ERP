import React, { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  Flex,
  Heading,
  HStack,
  Input,
  NativeSelect,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Textarea
} from '@chakra-ui/react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileCheck,
  FileText,
  Paperclip,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Upload,
  Wrench,
  X,
  XCircle
} from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { paymentVoucherService } from '../../../services/paymentVoucherService';
import { isSafeDataOrHttpUrl, validateSupportingFile } from '../../../services/loanWorkflowService';
import { PaymentVoucherPrintModal } from './PaymentVoucherPrintModal';
import type {
  PaymentVoucher,
  PaymentVoucherAttachment,
  PaymentVoucherMethod,
  PaymentVoucherType
} from '../../../types';

const STATUS_COLORS: Record<string, string> = {
  Prepared: 'gray',
  'Under Review': 'orange',
  Approved: 'blue',
  Paid: 'green',
  Rejected: 'red',
  Cancelled: 'gray'
};

const PAYMENT_METHODS: PaymentVoucherMethod[] = [
  'Bank Transfer',
  'Online Banking / NIP',
  'Cheque',
  'Cash',
  'Corporate Card',
  'Letter of Credit'
];

const SERVICE_CATEGORIES = [
  'Equipment Maintenance & Repair',
  'Vehicle Service & Workshop Repair',
  'Plant & Generator Servicing',
  'Site Subcontract / Specialist Service',
  'Calibration & Inspection',
  'Facility / Office Maintenance',
  'Logistics & Haulage Service',
  'Other Vendor Service'
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

// ---------------------------------------------------------------------------
// Create Payment Voucher Modal (Reusable from Accounting, Procurement, Equipment)
// ---------------------------------------------------------------------------
export const CreatePaymentVoucherModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  initialType?: PaymentVoucherType;
  prefillPOId?: number;
  prefillMaintenanceId?: number;
  onCreated?: (voucher: PaymentVoucher) => void;
}> = ({
  isOpen,
  onClose,
  initialType = 'procurement',
  prefillPOId,
  prefillMaintenanceId,
  onCreated
}) => {
  const {
    activeCompany,
    currentUserName,
    purchaseOrders,
    goodsReceivedNotes,
    supplierInvoices,
    suppliers,
    maintenanceRecords,
    projects,
    paymentVouchers,
    createPaymentVoucher
  } = useERP();

  const currency = activeCompany.currency || '₦';
  const [voucherType, setVoucherType] = useState<PaymentVoucherType>(initialType);
  const [selectedPOId, setSelectedPOId] = useState<string>(prefillPOId ? String(prefillPOId) : '');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [selectedMaintenanceId, setSelectedMaintenanceId] = useState<string>(prefillMaintenanceId ? String(prefillMaintenanceId) : '');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  const [vendorName, setVendorName] = useState('');
  const [vendorContact, setVendorContact] = useState('');
  const [vendorBankDetails, setVendorBankDetails] = useState('');
  const [serviceCategory, setServiceCategory] = useState(SERVICE_CATEGORIES[0]);
  const [serviceReference, setServiceReference] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [paymentPurpose, setPaymentPurpose] = useState('');
  const [amount, setAmount] = useState('');
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentVoucherMethod>('Bank Transfer');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [attachmentCategory, setAttachmentCategory] = useState<PaymentVoucherAttachment['category']>('Invoice');
  const [attachments, setAttachments] = useState<PaymentVoucherAttachment[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  // Sync prefill props when opening
  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (prefillMaintenanceId) {
      setVoucherType('vendor_service');
      setSelectedMaintenanceId(String(prefillMaintenanceId));
      setSelectedPOId('');
      const rec = maintenanceRecords.find(m => m.id === prefillMaintenanceId);
      if (rec) {
        const sum = paymentVoucherService.getMaintenancePaymentSummary(rec.id, rec.cost, paymentVouchers);
        setVendorName(rec.vendorName || rec.performedBy || '');
        setServiceCategory(rec.assetType === 'Vehicle' ? 'Vehicle Service & Workshop Repair' : 'Equipment Maintenance & Repair');
        setServiceReference(rec.invoiceReference || `MNT-${rec.id}`);
        setPaymentPurpose(`Maintenance & repair payment for ${rec.assetName} (${rec.assetCode}): ${rec.description}`);
        setAmount(String(sum.remainingAllocatable > 0 ? sum.remainingAllocatable : rec.cost));
      }
    } else if (prefillPOId) {
      setVoucherType('procurement');
      setSelectedPOId(String(prefillPOId));
      setSelectedMaintenanceId('');
      const po = purchaseOrders.find(p => p.id === prefillPOId);
      if (po) {
        const sum = paymentVoucherService.getPOPaymentSummary(po.id, po.totalAmount, paymentVouchers);
        setSelectedSupplierId(po.supplierId ? String(po.supplierId) : '');
        setVendorName(po.supplierName);
        setVendorContact(po.supplierPhone || '');
        setSelectedProjectId(po.projectId ? String(po.projectId) : '');
        setPaymentPurpose(`Procurement payment for ${po.poNumber} (${po.supplierName})${po.projectName ? ` — ${po.projectName}` : ''}`);
        setAmount(String(sum.remainingAllocatable > 0 ? sum.remainingAllocatable : 0));
      }
    } else {
      setVoucherType(initialType);
    }
  }, [isOpen, prefillPOId, prefillMaintenanceId, initialType]);

  const eligiblePOs = useMemo(
    () => purchaseOrders.filter(p => p.status !== 'cancelled' && p.status !== 'rejected'),
    [purchaseOrders]
  );

  const selectedPO = useMemo(
    () => eligiblePOs.find(p => String(p.id) === selectedPOId),
    [eligiblePOs, selectedPOId]
  );

  const selectedPOSummary = useMemo(
    () => (selectedPO ? paymentVoucherService.getPOPaymentSummary(selectedPO.id, selectedPO.totalAmount, paymentVouchers) : null),
    [selectedPO, paymentVouchers]
  );

  const poLinkedInvoices = useMemo(
    () => (selectedPO ? supplierInvoices.filter(i => i.purchaseOrderId === selectedPO.id || i.poNumber === selectedPO.poNumber) : []),
    [selectedPO, supplierInvoices]
  );

  const poLinkedGRN = useMemo(
    () => (selectedPO ? goodsReceivedNotes.find(g => g.purchaseOrderId === selectedPO.id) : undefined),
    [selectedPO, goodsReceivedNotes]
  );

  const selectedMaint = useMemo(
    () => maintenanceRecords.find(m => String(m.id) === selectedMaintenanceId),
    [maintenanceRecords, selectedMaintenanceId]
  );

  const selectedMaintSummary = useMemo(
    () => (selectedMaint ? paymentVoucherService.getMaintenancePaymentSummary(selectedMaint.id, selectedMaint.cost, paymentVouchers) : null),
    [selectedMaint, paymentVouchers]
  );

  if (!isOpen) return null;

  const handlePOChange = (poIdStr: string) => {
    setSelectedPOId(poIdStr);
    setSelectedInvoiceId('');
    const po = eligiblePOs.find(p => String(p.id) === poIdStr);
    if (!po) return;
    const sum = paymentVoucherService.getPOPaymentSummary(po.id, po.totalAmount, paymentVouchers);
    const sup = suppliers.find(s => s.id === po.supplierId);
    setSelectedSupplierId(po.supplierId ? String(po.supplierId) : '');
    setVendorName(po.supplierName);
    setVendorContact(po.supplierPhone || sup?.phone || '');
    setSelectedProjectId(po.projectId ? String(po.projectId) : '');
    setPaymentPurpose(`Procurement payment against ${po.poNumber} (${po.supplierName})${po.projectName ? ` for ${po.projectName}` : ''}`);
    setAmount(String(sum.remainingAllocatable));
  };

  const handleMaintenanceChange = (mIdStr: string) => {
    setSelectedMaintenanceId(mIdStr);
    const rec = maintenanceRecords.find(m => String(m.id) === mIdStr);
    if (!rec) return;
    const sum = paymentVoucherService.getMaintenancePaymentSummary(rec.id, rec.cost, paymentVouchers);
    setVendorName(rec.vendorName || rec.performedBy || '');
    setServiceCategory(rec.assetType === 'Vehicle' ? 'Vehicle Service & Workshop Repair' : 'Equipment Maintenance & Repair');
    setServiceReference(rec.invoiceReference || `MNT-${rec.id}`);
    setPaymentPurpose(`Maintenance & repair service for ${rec.assetName} (${rec.assetCode}) on ${rec.maintenanceDate}: ${rec.description}`);
    setAmount(String(sum.remainingAllocatable));
  };

  const handleSupplierChange = (supIdStr: string) => {
    setSelectedSupplierId(supIdStr);
    const sup = suppliers.find(s => String(s.id) === supIdStr);
    if (sup) {
      setVendorName(sup.companyName);
      setVendorContact(sup.phone || sup.email || '');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    const files = Array.from(e.target.files || []);
    for (const file of files) {
      const check = validateSupportingFile({ name: file.name, size: file.size, type: file.type });
      if (!check.valid) {
        setErrorMsg(check.error || 'Invalid file.');
        continue;
      }
      const dataUrl = await readAsDataUrl(file);
      setAttachments(prev => [
        ...prev,
        {
          id: `pvdoc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          size: formatBytes(file.size),
          type: file.type || 'application/octet-stream',
          category: attachmentCategory,
          data: dataUrl,
          uploadedBy: currentUserName,
          uploadedAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
        }
      ]);
    }
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const inv = poLinkedInvoices.find(i => String(i.id) === selectedInvoiceId);
    const proj = projects.find(p => String(p.id) === selectedProjectId);

    const res = createPaymentVoucher({
      voucherType,
      supplierId: selectedSupplierId ? Number(selectedSupplierId) : selectedPO?.supplierId,
      vendorName,
      vendorContact: vendorContact || undefined,
      vendorBankDetails: vendorBankDetails || undefined,
      purchaseOrderId: voucherType === 'procurement' && selectedPO ? selectedPO.id : undefined,
      poNumber: voucherType === 'procurement' && selectedPO ? selectedPO.poNumber : undefined,
      goodsReceivedNoteId: voucherType === 'procurement' && poLinkedGRN ? poLinkedGRN.id : undefined,
      grnNumber: voucherType === 'procurement' && poLinkedGRN ? poLinkedGRN.grnNumber : undefined,
      supplierInvoiceId: voucherType === 'procurement' && inv ? inv.id : undefined,
      invoiceNumber: voucherType === 'procurement' && inv ? inv.invoiceNumber : undefined,
      maintenanceRecordId: voucherType === 'vendor_service' && selectedMaint ? selectedMaint.id : undefined,
      serviceReference: voucherType === 'vendor_service' ? serviceReference || undefined : undefined,
      serviceCategory: voucherType === 'vendor_service' ? serviceCategory : undefined,
      projectId: proj?.id || selectedPO?.projectId,
      projectName: proj?.name || selectedPO?.projectName,
      paymentPurpose,
      amount: Number(amount),
      voucherDate,
      paymentMethod,
      referenceNumber: referenceNumber || undefined,
      attachments
    });

    if (!res.success) {
      setErrorMsg(res.error || 'Could not create payment voucher.');
      return;
    }

    setAttachments([]);
    setReferenceNumber('');
    if (res.voucher && onCreated) onCreated(res.voucher);
    onClose();
  };

  return (
    <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.65)" zIndex={1450} align="center" justify="center" p={4}>
      <Box bg="white" borderRadius="16px" maxW="740px" w="full" maxH="92vh" overflowY="auto" boxShadow="2xl" border="1px solid #e2e8f0">
        <Flex justify="space-between" align="center" p={5} borderBottom="1px solid #e2e8f0" bg="#f8fafc" borderTopRadius="16px">
          <Box>
            <Heading size="md" color="#0f172a">Generate Payment Voucher</Heading>
            <Text fontSize="xs" color="#64748b">
              Prepare an auditable payment voucher for procurement purchases or vendor maintenance/repair services.
            </Text>
          </Box>
          <Button size="xs" variant="ghost" onClick={onClose}><X size={18} /></Button>
        </Flex>

        <form onSubmit={handleSubmit}>
          <Stack gap={4} p={5}>
            {errorMsg && (
              <Flex gap={2} align="center" p={3} bg="#fef2f2" border="1px solid #fecaca" borderRadius="10px" color="#b91c1c" fontSize="xs">
                <AlertCircle size={16} />
                <Text fontWeight="semibold">{errorMsg}</Text>
              </Flex>
            )}

            {/* Payment Category Switcher */}
            <SimpleGrid columns={2} gap={2.5}>
              <Button
                type="button"
                size="sm"
                variant={voucherType === 'procurement' ? 'solid' : 'outline'}
                colorPalette={voucherType === 'procurement' ? 'blue' : 'gray'}
                onClick={() => setVoucherType('procurement')}
              >
                <FileCheck size={15} /> Procurement Purchase (PO / Invoice)
              </Button>
              <Button
                type="button"
                size="sm"
                variant={voucherType === 'vendor_service' ? 'solid' : 'outline'}
                colorPalette={voucherType === 'vendor_service' ? 'purple' : 'gray'}
                onClick={() => setVoucherType('vendor_service')}
              >
                <Wrench size={15} /> Vendor Service / Maintenance &amp; Repair
              </Button>
            </SimpleGrid>

            {/* Conditional Source Transaction Linking */}
            {voucherType === 'procurement' ? (
              <Box p={3.5} bg="#eff6ff" borderRadius="12px" border="1px solid #bfdbfe">
                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#1e3a8a" mb={1}>Link Purchase Order *</Text>
                    <NativeSelect.Root size="sm" bg="white">
                      <NativeSelect.Field value={selectedPOId} onChange={e => handlePOChange(e.target.value)}>
                        <option value="">— Select Purchase Order —</option>
                        {eligiblePOs.map(po => {
                          const s = paymentVoucherService.getPOPaymentSummary(po.id, po.totalAmount, paymentVouchers);
                          return (
                            <option key={po.id} value={po.id} disabled={s.remainingAllocatable <= 0.01}>
                              {po.poNumber} • {po.supplierName} (Rem: {currency}{s.remainingAllocatable.toLocaleString()})
                              {po.accountsStatus === 'accounts_authorized' ? ' [Accounts Authorized]' : ''}
                            </option>
                          );
                        })}
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#1e3a8a" mb={1}>Linked Supplier Invoice (Optional)</Text>
                    <NativeSelect.Root size="sm" bg="white">
                      <NativeSelect.Field value={selectedInvoiceId} onChange={e => setSelectedInvoiceId(e.target.value)}>
                        <option value="">— Select Matched Invoice —</option>
                        {poLinkedInvoices.map(inv => (
                          <option key={inv.id} value={inv.id}>
                            {inv.invoiceNumber} — {currency}{inv.amount.toLocaleString()} ({inv.status})
                          </option>
                        ))}
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                </SimpleGrid>

                {selectedPO && selectedPOSummary && (
                  <SimpleGrid columns={{ base: 2, sm: 4 }} gap={2} mt={3} p={2.5} bg="white" borderRadius="8px" fontSize="11px">
                    <Box>
                      <Text color="#64748b">PO Total</Text>
                      <Text fontWeight="bold" fontFamily="mono">{currency}{selectedPO.totalAmount.toLocaleString()}</Text>
                    </Box>
                    <Box>
                      <Text color="#64748b">Paid via Vouchers</Text>
                      <Text fontWeight="bold" fontFamily="mono" color="#15803d">{currency}{selectedPOSummary.paidAmount.toLocaleString()}</Text>
                    </Box>
                    <Box>
                      <Text color="#64748b">Remaining Unallocated</Text>
                      <Text fontWeight="bold" fontFamily="mono" color="#dc2626">{currency}{selectedPOSummary.remainingAllocatable.toLocaleString()}</Text>
                    </Box>
                    <Box>
                      <Text color="#64748b">Accounts Review</Text>
                      <Badge size="xs" colorPalette={selectedPO.accountsStatus === 'accounts_authorized' ? 'green' : selectedPO.accountsStatus === 'accounts_verified' ? 'blue' : 'orange'}>
                        {(selectedPO.accountsStatus || 'not_submitted').replace(/_/g, ' ')}
                      </Badge>
                    </Box>
                  </SimpleGrid>
                )}
              </Box>
            ) : (
              <Box p={3.5} bg="#f8fafc" borderRadius="12px" border="1px solid #bfdbfe">
                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#1e3a8a" mb={1}>Link Maintenance / Repair Record (Optional)</Text>
                    <NativeSelect.Root size="sm" bg="white">
                      <NativeSelect.Field value={selectedMaintenanceId} onChange={e => handleMaintenanceChange(e.target.value)}>
                        <option value="">— Direct Vendor Service (No Maintenance Record) —</option>
                        {maintenanceRecords.map(rec => {
                          const s = paymentVoucherService.getMaintenancePaymentSummary(rec.id, rec.cost, paymentVouchers);
                          return (
                            <option key={rec.id} value={rec.id} disabled={s.remainingAllocatable <= 0.01}>
                              {rec.assetCode} {rec.assetName} — {rec.maintenanceDate} (Rem: {currency}{s.remainingAllocatable.toLocaleString()})
                            </option>
                          );
                        })}
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#1e3a8a" mb={1}>Service Category *</Text>
                    <NativeSelect.Root size="sm" bg="white">
                      <NativeSelect.Field value={serviceCategory} onChange={e => setServiceCategory(e.target.value)}>
                        {SERVICE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                </SimpleGrid>
                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3} mt={2.5}>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#1e3a8a" mb={1}>Registered Supplier / Vendor (Optional)</Text>
                    <NativeSelect.Root size="sm" bg="white">
                      <NativeSelect.Field value={selectedSupplierId} onChange={e => handleSupplierChange(e.target.value)}>
                        <option value="">— Select Existing Vendor or Type Below —</option>
                        {suppliers.map(s => <option key={s.id} value={s.id}>{s.companyName} ({s.category})</option>)}
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                  </Box>
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="#1e3a8a" mb={1}>Service Invoice / Job Sheet Ref</Text>
                    <Input size="sm" bg="white" placeholder="e.g. SRV-INV-2026-042" value={serviceReference} onChange={e => setServiceReference(e.target.value)} />
                  </Box>
                </SimpleGrid>
                {selectedMaint && selectedMaintSummary && (
                  <Text fontSize="11px" color="#1d4ed8" mt={2}>
                    Maintenance Cost: <strong>{currency}{selectedMaint.cost.toLocaleString()}</strong> • Already Paid: <strong>{currency}{selectedMaintSummary.paidAmount.toLocaleString()}</strong> • Remaining Allocatable: <strong>{currency}{selectedMaintSummary.remainingAllocatable.toLocaleString()}</strong>
                  </Text>
                )}
              </Box>
            )}

            {/* Payee & Financial Fields */}
            <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Vendor / Payee Name *</Text>
                <Input size="sm" value={vendorName} onChange={e => setVendorName(e.target.value)} placeholder="Vendor or service contractor name" required />
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Vendor Bank / Payment Details</Text>
                <Input size="sm" value={vendorBankDetails} onChange={e => setVendorBankDetails(e.target.value)} placeholder="e.g. Zenith Bank — 1012345678" />
              </Box>
            </SimpleGrid>

            <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3}>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Amount ({currency}) *</Text>
                <Input type="number" min={1} step="any" size="sm" value={amount} onChange={e => setAmount(e.target.value)} required />
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Voucher Date *</Text>
                <Input type="date" size="sm" value={voucherDate} onChange={e => setVoucherDate(e.target.value)} required />
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Payment Method *</Text>
                <NativeSelect.Root size="sm">
                  <NativeSelect.Field value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as PaymentVoucherMethod)}>
                    {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                  </NativeSelect.Field>
                </NativeSelect.Root>
              </Box>
            </SimpleGrid>

            <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Payment Reference / Cheque # (Optional at Prep)</Text>
                <Input size="sm" value={referenceNumber} onChange={e => setReferenceNumber(e.target.value)} placeholder="Unique transfer/cheque ref (duplicate-checked)" />
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Associated Project / Cost Center</Text>
                <NativeSelect.Root size="sm">
                  <NativeSelect.Field value={selectedProjectId} onChange={e => setSelectedProjectId(e.target.value)}>
                    <option value="">Headquarters / General Overhead</option>
                    {projects.map(p => <option key={p.id} value={p.id}>{p.projectNumber} — {p.name}</option>)}
                  </NativeSelect.Field>
                </NativeSelect.Root>
              </Box>
            </SimpleGrid>

            <Box>
              <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Payment Purpose &amp; Description *</Text>
              <Textarea size="sm" rows={2} value={paymentPurpose} onChange={e => setPaymentPurpose(e.target.value)} placeholder="Describe goods supplied or repair/maintenance services performed..." required />
            </Box>

            {/* Supporting Invoice / Receipt Upload */}
            <Box p={3} border="1px dashed #cbd5e1" borderRadius="10px" bg="#f1f5f9">
              <Flex justify="space-between" align="center" wrap="wrap" gap={2}>
                <HStack gap={2}>
                  <Upload size={15} color="#2563eb" />
                  <Text fontSize="xs" fontWeight="bold" color="#334155">Supporting Invoices, Receipts &amp; Service Reports</Text>
                </HStack>
                <HStack gap={2}>
                  <NativeSelect.Root size="xs" w="150px" bg="white">
                    <NativeSelect.Field value={attachmentCategory} onChange={e => setAttachmentCategory(e.target.value as any)}>
                      <option value="Invoice">Supplier Invoice</option>
                      <option value="Receipt">Payment Receipt</option>
                      <option value="Delivery Note">Delivery Note / GRN</option>
                      <option value="Service Report">Workshop / Service Report</option>
                      <option value="Supporting Document">Other Supporting Doc</option>
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                  <label style={{ cursor: 'pointer' }}>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv"
                      style={{ display: 'none' }}
                      onChange={handleFileUpload}
                    />
                    <Box px={3} py={1.5} bg="#2563eb" color="white" fontSize="xs" fontWeight="bold" borderRadius="8px" _hover={{ bg: '#1d4ed8' }}>
                      Attach Files
                    </Box>
                  </label>
                </HStack>
              </Flex>

              {attachments.length > 0 && (
                <Stack gap={1.5} mt={3}>
                  {attachments.map(att => (
                    <Flex key={att.id} justify="space-between" align="center" px={2.5} py={1.5} bg="white" border="1px solid #e2e8f0" borderRadius="8px" fontSize="xs">
                      <HStack gap={2}>
                        <Paperclip size={13} color="#2563eb" />
                        <Badge size="xs" colorPalette="blue">{att.category}</Badge>
                        <Text fontWeight="semibold">{att.name}</Text>
                        <Text fontSize="10px" color="#94a3b8">({att.size})</Text>
                      </HStack>
                      <Button size="xs" variant="ghost" color="#dc2626" onClick={() => setAttachments(prev => prev.filter(a => a.id !== att.id))}>
                        <X size={13} />
                      </Button>
                    </Flex>
                  ))}
                </Stack>
              )}
            </Box>

            <Flex justify="flex-end" gap={2} pt={2} borderTop="1px solid #e2e8f0">
              <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
              <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} type="submit">
                Prepare Payment Voucher
              </Button>
            </Flex>
          </Stack>
        </form>
      </Box>
    </Flex>
  );
};

// ---------------------------------------------------------------------------
// Payment Voucher Detail, Verification, Approval & Disbursement Modal
// ---------------------------------------------------------------------------
export const PaymentVoucherDetailModal: React.FC<{
  voucher: PaymentVoucher | null;
  onClose: () => void;
  onPrint: (v: PaymentVoucher) => void;
}> = ({ voucher, onClose, onPrint }) => {
  const {
    activeRole,
    currentUserName,
    effectivePermissions,
    reviewPaymentVoucher,
    approvePaymentVoucher,
    recordPaymentVoucherDisbursement,
    rejectPaymentVoucher,
    cancelPaymentVoucher,
    attachPaymentVoucherDocument
  } = useERP();

  const [notes, setNotes] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [payMethod, setPayMethod] = useState<string>(voucher?.paymentMethod || 'Bank Transfer');
  const [payRef, setPayRef] = useState<string>(voucher?.referenceNumber || '');
  const [payNotes, setPayNotes] = useState('');
  const [receiptDoc, setReceiptDoc] = useState<PaymentVoucherAttachment | undefined>(undefined);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (voucher) {
      setPayMethod(voucher.paymentMethod || 'Bank Transfer');
      setPayRef(voucher.referenceNumber || '');
      setFeedback(null);
      setNotes('');
      setPayNotes('');
      setReceiptDoc(undefined);
    }
  }, [voucher?.id]);

  if (!voucher) return null;

  const canReview = paymentVoucherService.canReviewVoucher(activeRole, effectivePermissions);
  const canApprove = paymentVoucherService.canApproveVoucher(activeRole, effectivePermissions);
  const canPay = paymentVoucherService.canRecordPayment(activeRole, effectivePermissions);

  const handleReview = () => {
    setFeedback(null);
    const res = reviewPaymentVoucher(voucher.id, notes);
    if (!res.success) return setFeedback({ type: 'error', text: res.error || 'Review failed.' });
    setNotes('');
    setFeedback({ type: 'success', text: 'Voucher verified by Accounts and ready for final approval.' });
  };

  const handleApprove = () => {
    setFeedback(null);
    const res = approvePaymentVoucher(voucher.id, notes);
    if (!res.success) return setFeedback({ type: 'error', text: res.error || 'Approval failed.' });
    setNotes('');
    setFeedback({ type: 'success', text: 'Voucher approved for payment disbursement.' });
  };

  const handleReject = () => {
    setFeedback(null);
    const res = rejectPaymentVoucher(voucher.id, notes);
    if (!res.success) return setFeedback({ type: 'error', text: res.error || 'Rejection failed.' });
    setNotes('');
    setFeedback({ type: 'success', text: 'Payment voucher rejected.' });
  };

  const handleRecordPayment = () => {
    setFeedback(null);
    const res = recordPaymentVoucherDisbursement({
      voucherId: voucher.id,
      paymentDate: payDate,
      paymentMethod: payMethod,
      referenceNumber: payRef,
      paymentNotes: payNotes,
      receiptAttachment: receiptDoc
    });
    if (!res.success) return setFeedback({ type: 'error', text: res.error || 'Disbursement failed.' });
    setReceiptDoc(undefined);
    setPayNotes('');
    setFeedback({ type: 'success', text: `Payment recorded! Linked PO/Invoice/Service payment status has been updated.` });
  };

  const handleQuickAttach = async (e: React.ChangeEvent<HTMLInputElement>, target: 'voucher' | 'receipt') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateSupportingFile({ name: file.name, size: file.size, type: file.type });
    if (!check.valid) {
      setFeedback({ type: 'error', text: check.error || 'Invalid file.' });
      e.target.value = '';
      return;
    }
    const dataUrl = await readAsDataUrl(file);
    const att: PaymentVoucherAttachment = {
      id: `att-${Date.now()}`,
      name: file.name,
      size: formatBytes(file.size),
      type: file.type || 'application/octet-stream',
      category: target === 'receipt' ? 'Payment Proof' : 'Supporting Document',
      data: dataUrl,
      uploadedBy: currentUserName,
      uploadedAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
    };
    if (target === 'receipt') {
      setReceiptDoc(att);
    } else {
      const res = attachPaymentVoucherDocument(voucher.id, att);
      if (!res.success) setFeedback({ type: 'error', text: res.error || 'Upload failed.' });
      else setFeedback({ type: 'success', text: `Document "${file.name}" uploaded and linked to Documents Vault.` });
    }
    e.target.value = '';
  };

  const steps = [
    { label: 'Prepared', done: true, actor: voucher.preparedBy, at: voucher.preparedAt },
    { label: 'Accounts Reviewed', done: Boolean(voucher.reviewedBy), actor: voucher.reviewedBy, at: voucher.reviewedAt },
    { label: 'Approved', done: Boolean(voucher.approvedBy), actor: voucher.approvedBy, at: voucher.approvedAt },
    { label: 'Paid', done: voucher.status === 'Paid', actor: voucher.paidBy, at: voucher.paidAt }
  ];

  return (
    <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.65)" zIndex={1480} align="center" justify="center" p={4}>
      <Box bg="white" borderRadius="16px" maxW="820px" w="full" maxH="92vh" overflowY="auto" boxShadow="2xl" border="1px solid #e2e8f0">
        {/* Header */}
        <Flex justify="space-between" align="center" p={5} borderBottom="1px solid #e2e8f0" bg="#f8fafc" borderTopRadius="16px">
          <Box>
            <HStack gap={2} mb={1}>
              <Text fontFamily="mono" fontWeight="black" fontSize="sm" color="#2563eb">{voucher.voucherNumber}</Text>
              <Badge colorPalette={STATUS_COLORS[voucher.status] || 'gray'} variant="solid">{voucher.status}</Badge>
              <Badge colorPalette={voucher.voucherType === 'procurement' ? 'blue' : 'purple'} variant="subtle">
                {voucher.voucherType === 'procurement' ? 'Procurement' : 'Vendor Service'}
              </Badge>
            </HStack>
            <Heading size="md" color="#0f172a">{voucher.vendorName}</Heading>
            <Text fontSize="xs" color="#64748b">
              Voucher Date: {voucher.voucherDate} • Method: {voucher.paymentMethod}
              {voucher.referenceNumber ? ` • Ref: ${voucher.referenceNumber}` : ''}
            </Text>
          </Box>
          <HStack gap={2}>
            <Button size="xs" variant="outline" colorPalette="blue" onClick={() => onPrint(voucher)}>
              <Printer size={13} /> Print Slip
            </Button>
            <Button size="xs" variant="ghost" onClick={onClose}><X size={18} /></Button>
          </HStack>
        </Flex>

        <Stack gap={5} p={5}>
          {feedback && (
            <Flex
              gap={2}
              align="center"
              p={3}
              bg={feedback.type === 'error' ? '#fef2f2' : '#ecfdf5'}
              border={`1px solid ${feedback.type === 'error' ? '#fecaca' : '#a7f3d0'}`}
              borderRadius="10px"
              color={feedback.type === 'error' ? '#b91c1c' : '#047857'}
              fontSize="xs"
            >
              {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
              <Text fontWeight="semibold">{feedback.text}</Text>
            </Flex>
          )}

          {/* 4-Stage Workflow Stepper */}
          <SimpleGrid columns={{ base: 2, md: 4 }} gap={2.5}>
            {steps.map((st, idx) => (
              <Box
                key={st.label}
                p={3}
                borderRadius="10px"
                border="1px solid"
                borderColor={st.done ? '#86efac' : '#e2e8f0'}
                bg={st.done ? '#eff6ff' : '#f8fafc'}
              >
                <Text fontSize="10px" fontWeight="bold" color={st.done ? '#166534' : '#64748b'}>
                  {idx + 1}. {st.label.toUpperCase()}
                </Text>
                <Text fontSize="xs" fontWeight="bold" color="#0f172a" mt={0.5}>{st.actor || 'Pending'}</Text>
                <Text fontSize="10px" color="#64748b" fontFamily="mono">{st.at || '—'}</Text>
              </Box>
            ))}
          </SimpleGrid>

          {/* Amount & Source Info */}
          <SimpleGrid columns={{ base: 1, md: 3 }} gap={3}>
            <Box p={3.5} bg="#f8fafc" border="1px solid #e2e8f0" borderRadius="10px">
              <Text fontSize="10px" fontWeight="bold" color="#0f172a">VOUCHER AMOUNT</Text>
              <Text fontSize="xl" fontWeight="black" fontFamily="mono" color="#0f172a">
                {voucher.currency}{voucher.amount.toLocaleString()}
              </Text>
            </Box>
            <Box p={3.5} bg="#f8fafc" border="1px solid #e2e8f0" borderRadius="10px">
              <Text fontSize="10px" fontWeight="bold" color="#64748b">ASSOCIATED TRANSACTION</Text>
              <Text fontSize="xs" fontWeight="bold" color="#0f172a" mt={0.5}>
                {voucher.poNumber ? `PO: ${voucher.poNumber}` : voucher.serviceCategory || 'Vendor Service'}
              </Text>
              <Text fontSize="11px" color="#475569">
                {voucher.invoiceNumber ? `Invoice: ${voucher.invoiceNumber}` : voucher.serviceReference ? `Service Ref: ${voucher.serviceReference}` : voucher.grnNumber ? `GRN: ${voucher.grnNumber}` : 'Direct Documented Entry'}
              </Text>
            </Box>
            <Box p={3.5} bg="#f8fafc" border="1px solid #e2e8f0" borderRadius="10px">
              <Text fontSize="10px" fontWeight="bold" color="#64748b">PROJECT / BANK DETAILS</Text>
              <Text fontSize="xs" fontWeight="bold" color="#0f172a" mt={0.5}>{voucher.projectName || 'Headquarters / Overhead'}</Text>
              <Text fontSize="11px" color="#475569">{voucher.vendorBankDetails || 'Bank details on file'}</Text>
            </Box>
          </SimpleGrid>

          <Box p={3.5} bg="#f8fafc" border="1px solid #e2e8f0" borderRadius="10px">
            <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1}>PAYMENT PURPOSE</Text>
            <Text fontSize="sm" color="#1e293b">{voucher.paymentPurpose}</Text>
          </Box>

          {/* Supporting Documents */}
          <Box>
            <Flex justify="space-between" align="center" mb={2}>
              <Text fontSize="xs" fontWeight="bold" color="#334155">
                SUPPORTING DOCUMENTS ({(voucher.attachments || []).length})
              </Text>
              {voucher.status !== 'Cancelled' && (
                <label style={{ cursor: 'pointer' }}>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv"
                    style={{ display: 'none' }}
                    onChange={e => handleQuickAttach(e, 'voucher')}
                  />
                  <Flex align="center" gap={1.5} px={2.5} py={1} bg="#eff6ff" border="1px solid #bfdbfe" borderRadius="8px" fontSize="xs" fontWeight="bold" color="#1d4ed8">
                    <Upload size={12} /> Upload Supporting Doc
                  </Flex>
                </label>
              )}
            </Flex>
            {(voucher.attachments || []).length === 0 ? (
              <Text fontSize="xs" color="#94a3b8" fontStyle="italic">No supporting invoice, receipt, or proof uploaded yet.</Text>
            ) : (
              <Stack gap={1.5}>
                {voucher.attachments.map(att => (
                  <Flex key={att.id} justify="space-between" align="center" p={2.5} bg="#f1f5f9" border="1px solid #e2e8f0" borderRadius="8px">
                    <HStack gap={2}>
                      <FileText size={14} color="#2563eb" />
                      <Badge size="xs" colorPalette="blue">{att.category || 'Document'}</Badge>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#0f172a">{att.name}</Text>
                        <Text fontSize="10px" color="#64748b">{att.size} • {att.uploadedBy} • {att.uploadedAt}</Text>
                      </Box>
                    </HStack>
                    {att.data && isSafeDataOrHttpUrl(att.data) && (
                      <a href={att.data} download={att.name} style={{ textDecoration: 'none' }}>
                        <Button size="xs" variant="outline" colorPalette="blue">
                          <Download size={12} /> Download
                        </Button>
                      </a>
                    )}
                  </Flex>
                ))}
              </Stack>
            )}
          </Box>

          {/* Review & Approval Action Box */}
          {['Prepared', 'Under Review'].includes(voucher.status) && (canReview || canApprove) && (
            <Box p={4} bg="#eff6ff" border="1px solid #93c5fd" borderRadius="12px">
              <Flex align="center" gap={2} mb={2} color="#1e40af">
                <ShieldCheck size={16} />
                <Text fontSize="xs" fontWeight="bold">ACCOUNTS VERIFICATION &amp; AUTHORIZATION</Text>
              </Flex>
              <Textarea
                size="sm"
                bg="white"
                rows={2}
                placeholder="Enter Accounts verification notes, approval remarks, or rejection reason..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                mb={3}
              />
              <Flex gap={2} wrap="wrap">
                {canReview && voucher.status === 'Prepared' && (
                  <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={handleReview}>
                    <FileCheck size={14} /> Mark Reviewed &amp; Verified
                  </Button>
                )}
                {canApprove && (
                  <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={handleApprove}>
                    <CheckCircle2 size={14} /> Approve for Payment
                  </Button>
                )}
                <Button size="sm" variant="outline" borderColor="#ef4444" color="#dc2626" _hover={{ bg: '#fef2f2' }} onClick={handleReject}>
                  <XCircle size={14} /> Reject Voucher
                </Button>
              </Flex>
            </Box>
          )}

          {/* Payment Disbursement Box (ONLY when Approved) */}
          {voucher.status === 'Approved' && canPay && (
            <Box p={4} bg="#f8fafc" border="1px solid #e2e8f0" borderRadius="12px">
              <Flex align="center" gap={2} mb={3} color="#15803d">
                <CreditCard size={16} />
                <Text fontSize="xs" fontWeight="bold">RECORD PAYMENT DISBURSEMENT (FINALIZES PAYMENT)</Text>
              </Flex>
              <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3} mb={3}>
                <Box>
                  <Text fontSize="11px" fontWeight="bold" color="#0f172a" mb={1}>Payment Date *</Text>
                  <Input type="date" size="sm" bg="white" value={payDate} onChange={e => setPayDate(e.target.value)} />
                </Box>
                <Box>
                  <Text fontSize="11px" fontWeight="bold" color="#0f172a" mb={1}>Payment Method *</Text>
                  <NativeSelect.Root size="sm" bg="white">
                    <NativeSelect.Field value={payMethod} onChange={e => setPayMethod(e.target.value)}>
                      {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Box>
                <Box>
                  <Text fontSize="11px" fontWeight="bold" color="#0f172a" mb={1}>Bank / Cheque Ref # *</Text>
                  <Input size="sm" bg="white" placeholder="Unique payment ref #" value={payRef} onChange={e => setPayRef(e.target.value)} />
                </Box>
              </SimpleGrid>
              <Input size="sm" bg="white" placeholder="Disbursement remarks (optional)..." value={payNotes} onChange={e => setPayNotes(e.target.value)} mb={3} />
              <Flex justify="space-between" align="center" wrap="wrap" gap={2}>
                <label style={{ cursor: 'pointer' }}>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    style={{ display: 'none' }}
                    onChange={e => handleQuickAttach(e, 'receipt')}
                  />
                  <Flex align="center" gap={1.5} px={3} py={1.5} bg="white" border="1px solid #e2e8f0" borderRadius="8px" fontSize="xs" fontWeight="semibold" color="#0f172a">
                    <Upload size={13} /> {receiptDoc ? `Receipt: ${receiptDoc.name}` : 'Attach Bank Receipt / Teller (Optional)'}
                  </Flex>
                </label>
                <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={handleRecordPayment}>
                  <CheckCircle2 size={14} /> Confirm &amp; Mark Paid
                </Button>
              </Flex>
            </Box>
          )}

          {/* Complete Audit Trail */}
          <Box>
            <Text fontSize="xs" fontWeight="bold" color="#334155" mb={2}>PAYMENT HISTORY &amp; AUDIT TRAIL</Text>
            <Stack gap={2}>
              {(voucher.auditTrail || []).map(step => (
                <Box key={step.id} p={2.5} bg="#f1f5f9" borderRadius="8px" border="1px solid #e2e8f0">
                  <Flex justify="space-between" align="center" wrap="wrap" gap={1}>
                    <HStack gap={2}>
                      <Badge size="xs" colorPalette={step.action === 'Payment Recorded' ? 'green' : step.action === 'Rejected' ? 'red' : 'blue'}>
                        {step.action}
                      </Badge>
                      <Text fontSize="xs" fontWeight="bold" color="#0f172a">{step.actorName} ({step.actorRole})</Text>
                    </HStack>
                    <Text fontSize="10px" color="#64748b" fontFamily="mono">{step.timestamp}</Text>
                  </Flex>
                  {step.comments && <Text fontSize="xs" color="#475569" mt={1}>{step.comments}</Text>}
                </Box>
              ))}
            </Stack>
          </Box>

          {/* Footer */}
          <Flex justify="space-between" align="center" pt={2} borderTop="1px solid #e2e8f0">
            <Box>
              {voucher.status !== 'Paid' && voucher.status !== 'Cancelled' && canReview && (
                <Button
                  size="xs"
                  variant="outline"
                  colorPalette="gray"
                  onClick={() => {
                    const res = cancelPaymentVoucher(voucher.id);
                    if (!res.success) setFeedback({ type: 'error', text: res.error || 'Unable to cancel.' });
                    else setFeedback({ type: 'success', text: 'Voucher cancelled.' });
                  }}
                >
                  Cancel Voucher
                </Button>
              )}
            </Box>
            <Button size="sm" variant="outline" onClick={onClose}>Close</Button>
          </Flex>
        </Stack>
      </Box>
    </Flex>
  );
};

// ---------------------------------------------------------------------------
// Main Payment Vouchers Tab (Mounted in Accounting & Linked from Procurement)
// ---------------------------------------------------------------------------
export const PaymentVouchersTab: React.FC<{
  defaultTypeFilter?: 'all' | 'procurement' | 'vendor_service';
  initialCreatePOId?: number;
  initialCreateMaintenanceId?: number;
  onClearPrefill?: () => void;
}> = ({
  defaultTypeFilter = 'all',
  initialCreatePOId,
  initialCreateMaintenanceId,
  onClearPrefill
}) => {
  const { activeCompany, activeRole, effectivePermissions, paymentVouchers } = useERP();
  const currency = activeCompany.currency || '₦';

  const [typeFilter, setTypeFilter] = useState<'all' | 'procurement' | 'vendor_service'>(defaultTypeFilter);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(Boolean(initialCreatePOId || initialCreateMaintenanceId));
  const [createType, setCreateType] = useState<PaymentVoucherType>(initialCreateMaintenanceId ? 'vendor_service' : 'procurement');
  const [prefillPOId, setPrefillPOId] = useState<number | undefined>(initialCreatePOId);
  const [prefillMaintId, setPrefillMaintId] = useState<number | undefined>(initialCreateMaintenanceId);
  const [selectedVoucherId, setSelectedVoucherId] = useState<number | null>(null);
  const [printingVoucher, setPrintingVoucher] = useState<PaymentVoucher | null>(null);

  useEffect(() => {
    if (initialCreatePOId) {
      setPrefillPOId(initialCreatePOId);
      setPrefillMaintId(undefined);
      setCreateType('procurement');
      setShowCreateModal(true);
    } else if (initialCreateMaintenanceId) {
      setPrefillMaintId(initialCreateMaintenanceId);
      setPrefillPOId(undefined);
      setCreateType('vendor_service');
      setShowCreateModal(true);
    }
  }, [initialCreatePOId, initialCreateMaintenanceId]);

  const canPrepare = paymentVoucherService.canPrepareVoucher(activeRole, effectivePermissions);

  const selectedVoucher = useMemo(
    () => paymentVouchers.find(v => v.id === selectedVoucherId) || null,
    [paymentVouchers, selectedVoucherId]
  );

  const filteredVouchers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return paymentVouchers.filter(v => {
      if (typeFilter !== 'all' && v.voucherType !== typeFilter) return false;
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.voucherNumber.toLowerCase().includes(q) ||
        v.vendorName.toLowerCase().includes(q) ||
        (v.poNumber || '').toLowerCase().includes(q) ||
        (v.invoiceNumber || '').toLowerCase().includes(q) ||
        (v.serviceReference || '').toLowerCase().includes(q) ||
        (v.referenceNumber || '').toLowerCase().includes(q) ||
        v.paymentPurpose.toLowerCase().includes(q)
      );
    });
  }, [paymentVouchers, typeFilter, statusFilter, searchTerm]);

  const totalPaid = paymentVouchers.filter(v => v.status === 'Paid').reduce((s, v) => s + v.amount, 0);
  const totalApprovedPendingPay = paymentVouchers.filter(v => v.status === 'Approved').reduce((s, v) => s + v.amount, 0);
  const totalAwaitingApproval = paymentVouchers.filter(v => ['Prepared', 'Under Review'].includes(v.status)).reduce((s, v) => s + v.amount, 0);

  return (
    <Stack gap={4}>
      {/* KPI Cards */}
      <SimpleGrid columns={{ base: 2, md: 4 }} gap={3}>
        <Card.Root p={4} bg="white" border="1px solid #e2e8f0" borderRadius="12px">
          <Text fontSize="11px" color="#64748b" fontWeight="bold">TOTAL VOUCHERS</Text>
          <Text fontSize="xl" fontWeight="black" color="#0f172a">{paymentVouchers.length}</Text>
          <Text fontSize="10px" color="#64748b">
            {paymentVouchers.filter(v => v.voucherType === 'procurement').length} Procurement • {paymentVouchers.filter(v => v.voucherType === 'vendor_service').length} Services
          </Text>
        </Card.Root>
        <Card.Root p={4} bg="white" border="1px solid #e2e8f0" borderRadius="12px">
          <Text fontSize="11px" color="#0f172a" fontWeight="bold">AWAITING REVIEW / APPROVAL</Text>
          <Text fontSize="lg" fontWeight="black" color="#0f172a" fontFamily="mono">{currency}{totalAwaitingApproval.toLocaleString()}</Text>
        </Card.Root>
        <Card.Root p={4} bg="white" border="1px solid #e2e8f0" borderRadius="12px">
          <Text fontSize="11px" color="#2563eb" fontWeight="bold">APPROVED FOR DISBURSEMENT</Text>
          <Text fontSize="lg" fontWeight="black" color="#1d4ed8" fontFamily="mono">{currency}{totalApprovedPendingPay.toLocaleString()}</Text>
        </Card.Root>
        <Card.Root p={4} bg="#f8fafc" border="1px solid #e2e8f0" borderRadius="12px">
          <Text fontSize="11px" color="#15803d" fontWeight="bold">VERIFIED PAID DISBURSEMENTS</Text>
          <Text fontSize="lg" fontWeight="black" color="#15803d" fontFamily="mono">{currency}{totalPaid.toLocaleString()}</Text>
        </Card.Root>
      </SimpleGrid>

      {/* Filters & Actions */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <Flex gap={1.5} wrap="wrap">
          {[
            { id: 'all', label: 'All Vouchers' },
            { id: 'procurement', label: 'Procurement (POs)' },
            { id: 'vendor_service', label: 'Vendor Services & Maintenance' }
          ].map(f => (
            <Button
              key={f.id}
              size="xs"
              variant={typeFilter === f.id ? 'solid' : 'outline'}
              colorPalette={typeFilter === f.id ? 'blue' : 'gray'}
              onClick={() => setTypeFilter(f.id as any)}
            >
              {f.label}
            </Button>
          ))}
          <NativeSelect.Root size="xs" w="145px" bg="white">
            <NativeSelect.Field value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="all">All Statuses</option>
              <option value="Prepared">Prepared</option>
              <option value="Under Review">Under Review</option>
              <option value="Approved">Approved</option>
              <option value="Paid">Paid</option>
              <option value="Rejected">Rejected</option>
              <option value="Cancelled">Cancelled</option>
            </NativeSelect.Field>
          </NativeSelect.Root>
        </Flex>

        <HStack gap={2} wrap="wrap">
          <Box position="relative" w={{ base: '180px', sm: '230px' }}>
            <Box position="absolute" left={2.5} top="50%" transform="translateY(-50%)" color="#94a3b8" pointerEvents="none">
              <Search size={14} />
            </Box>
            <Input size="xs" pl={8} bg="white" placeholder="Search PV #, vendor, PO, ref..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          </Box>
          {canPrepare && (
            <>
              <Button
                size="xs"
                bg="#2563eb"
                color="white"
                _hover={{ bg: '#1d4ed8' }}
                onClick={() => {
                  setPrefillPOId(undefined);
                  setPrefillMaintId(undefined);
                  setCreateType('procurement');
                  setShowCreateModal(true);
                }}
              >
                <Plus size={14} /> PO Payment Voucher
              </Button>
              <Button
                size="xs"
                bg="#2563eb"
                color="white"
                _hover={{ bg: '#1d4ed8' }}
                onClick={() => {
                  setPrefillPOId(undefined);
                  setPrefillMaintId(undefined);
                  setCreateType('vendor_service');
                  setShowCreateModal(true);
                }}
              >
                <Wrench size={13} /> Vendor Service Voucher
              </Button>
            </>
          )}
        </HStack>
      </Flex>

      {/* Vouchers Table */}
      <Card.Root bg="white" borderRadius="14px" border="1px solid #e2e8f0" overflowX="auto">
        <Table.Root size="sm" minW="860px">
          <Table.Header bg="#f8fafc">
            <Table.Row>
              <Table.ColumnHeader fontSize="11px">Voucher # &amp; Date</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px">Type &amp; Linked Ref</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px">Vendor / Payee</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px">Method &amp; Ref #</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px" textAlign="right">Amount</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px">Docs</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px">Status</Table.ColumnHeader>
              <Table.ColumnHeader fontSize="11px" textAlign="right">Actions</Table.ColumnHeader>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {filteredVouchers.length === 0 ? (
              <Table.Row>
                <Table.Cell colSpan={8} textAlign="center" py={10} color="#64748b" fontSize="xs">
                  No payment vouchers match the current filter. Generate a Payment Voucher for a Purchase Order or Vendor Service to begin tracking disbursement.
                </Table.Cell>
              </Table.Row>
            ) : (
              filteredVouchers.map(v => (
                <Table.Row key={v.id} _hover={{ bg: '#f8fafc' }}>
                  <Table.Cell>
                    <Text fontFamily="mono" fontWeight="bold" fontSize="xs" color="#2563eb">{v.voucherNumber}</Text>
                    <Text fontSize="10px" color="#64748b">{v.paymentDate || v.voucherDate}</Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge size="xs" colorPalette={v.voucherType === 'procurement' ? 'blue' : 'purple'} variant="subtle">
                      {v.voucherType === 'procurement' ? 'Procurement' : 'Vendor Service'}
                    </Badge>
                    <Text fontSize="11px" fontWeight="semibold" color="#0f172a" mt={0.5}>
                      {v.poNumber || v.serviceReference || v.serviceCategory || 'Direct'}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text fontSize="xs" fontWeight="bold" color="#0f172a">{v.vendorName}</Text>
                    <Text fontSize="10px" color="#64748b" maxW="200px" truncate>{v.paymentPurpose}</Text>
                  </Table.Cell>
                  <Table.Cell>
                    <Text fontSize="xs" color="#334155">{v.paymentMethod}</Text>
                    <Text fontSize="10px" fontFamily="mono" color="#64748b">{v.referenceNumber || 'Pending ref'}</Text>
                  </Table.Cell>
                  <Table.Cell textAlign="right" fontWeight="black" fontFamily="mono" fontSize="xs" color="#0f172a">
                    {v.currency}{v.amount.toLocaleString()}
                  </Table.Cell>
                  <Table.Cell>
                    <Badge size="xs" colorPalette={(v.attachments || []).length > 0 ? 'blue' : 'gray'} variant="subtle">
                      {(v.attachments || []).length}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge size="xs" colorPalette={STATUS_COLORS[v.status] || 'gray'} variant="solid">{v.status}</Badge>
                  </Table.Cell>
                  <Table.Cell textAlign="right">
                    <HStack gap={1} justify="flex-end">
                      <Button size="xs" variant="outline" colorPalette="blue" onClick={() => setSelectedVoucherId(v.id)}>
                        <Eye size={12} /> {v.status === 'Paid' ? 'View' : 'Process'}
                      </Button>
                      <Button size="xs" variant="ghost" onClick={() => setPrintingVoucher(v)} title="Print Payment Voucher">
                        <Printer size={13} />
                      </Button>
                    </HStack>
                  </Table.Cell>
                </Table.Row>
              ))
            )}
          </Table.Body>
        </Table.Root>
      </Card.Root>

      <CreatePaymentVoucherModal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setPrefillPOId(undefined);
          setPrefillMaintId(undefined);
          if (onClearPrefill) onClearPrefill();
        }}
        initialType={createType}
        prefillPOId={prefillPOId}
        prefillMaintenanceId={prefillMaintId}
        onCreated={v => setSelectedVoucherId(v.id)}
      />

      <PaymentVoucherDetailModal
        voucher={selectedVoucher}
        onClose={() => setSelectedVoucherId(null)}
        onPrint={v => setPrintingVoucher(v)}
      />

      <PaymentVoucherPrintModal
        voucher={printingVoucher}
        onClose={() => setPrintingVoucher(null)}
      />
    </Stack>
  );
};
