import React from 'react';
import { Badge, Box, Button, Flex, Heading, SimpleGrid, Stack, Text } from '@chakra-ui/react';
import { Printer, X, CheckCircle2, FileText } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import type { PaymentVoucher } from '../../../types';

export const PaymentVoucherPrintModal: React.FC<{
  voucher: PaymentVoucher | null;
  onClose: () => void;
}> = ({ voucher, onClose }) => {
  const { activeCompany } = useERP();
  if (!voucher) return null;

  return (
    <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.72)" zIndex={1550} align="center" justify="center" p={4}>
      <Box bg="white" borderRadius="16px" maxW="780px" w="full" maxH="92vh" overflowY="auto" boxShadow="2xl">
        {/* Toolbar */}
        <Flex justify="space-between" align="center" px={6} py={3.5} bg="#0f172a" color="white" borderTopRadius="16px">
          <Flex align="center" gap={2}>
            <FileText size={16} />
            <Text fontSize="sm" fontWeight="bold">Official Payment Voucher — {voucher.voucherNumber}</Text>
          </Flex>
          <Flex gap={2}>
            <Button size="xs" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={() => window.print()}>
              <Printer size={13} /> Print Voucher
            </Button>
            <Button size="xs" variant="ghost" color="white" _hover={{ bg: 'whiteAlpha.200' }} onClick={onClose}>
              <X size={16} />
            </Button>
          </Flex>
        </Flex>

        {/* Printable Body */}
        <Box p={{ base: 5, md: 8 }} bg="white">
          {/* Header */}
          <Flex justify="space-between" align="start" pb={4} borderBottom="2px solid #0f172a" wrap="wrap" gap={3}>
            <Box>
              <Heading size="md" color="#0f172a">{activeCompany.name}</Heading>
              <Text fontSize="xs" color="#475569">{activeCompany.address}</Text>
              <Text fontSize="xs" color="#64748b">
                {activeCompany.phone} • {activeCompany.email}
                {activeCompany.taxNumber ? ` • TIN: ${activeCompany.taxNumber}` : ''}
              </Text>
            </Box>
            <Box textAlign={{ base: 'left', sm: 'right' }}>
              <Text fontSize="xs" fontWeight="bold" color="#64748b" letterSpacing="wider">PAYMENT VOUCHER</Text>
              <Text fontSize="lg" fontWeight="black" fontFamily="mono" color="#1d4ed8">{voucher.voucherNumber}</Text>
              <Badge
                mt={1}
                colorPalette={
                  voucher.status === 'Paid' ? 'green'
                    : voucher.status === 'Approved' ? 'blue'
                    : voucher.status === 'Rejected' ? 'red'
                    : 'orange'
                }
                variant="solid"
              >
                {voucher.status.toUpperCase()}
              </Badge>
            </Box>
          </Flex>

          {/* Voucher Metadata Grid */}
          <SimpleGrid columns={{ base: 1, sm: 2 }} gap={4} mt={5} p={4} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0" fontSize="xs">
            <Stack gap={1.5}>
              <Flex justify="space-between"><Text color="#64748b">Payee / Vendor:</Text><Text fontWeight="bold" color="#0f172a">{voucher.vendorName}</Text></Flex>
              {voucher.vendorContact && <Flex justify="space-between"><Text color="#64748b">Vendor Contact:</Text><Text color="#334155">{voucher.vendorContact}</Text></Flex>}
              {voucher.vendorBankDetails && <Flex justify="space-between"><Text color="#64748b">Bank Details:</Text><Text color="#334155">{voucher.vendorBankDetails}</Text></Flex>}
              <Flex justify="space-between">
                <Text color="#64748b">Category:</Text>
                <Text fontWeight="semibold">{voucher.voucherType === 'procurement' ? 'Procurement Purchase' : `Vendor Service (${voucher.serviceCategory || 'Maintenance & Repair'})`}</Text>
              </Flex>
            </Stack>
            <Stack gap={1.5}>
              <Flex justify="space-between"><Text color="#64748b">Voucher Date:</Text><Text fontWeight="bold">{voucher.voucherDate}</Text></Flex>
              <Flex justify="space-between"><Text color="#64748b">Payment Date:</Text><Text fontWeight="bold">{voucher.paymentDate || 'Pending Disbursement'}</Text></Flex>
              <Flex justify="space-between"><Text color="#64748b">Payment Method:</Text><Text fontWeight="bold">{voucher.paymentMethod}</Text></Flex>
              <Flex justify="space-between"><Text color="#64748b">Reference #:</Text><Text fontFamily="mono" fontWeight="bold">{voucher.referenceNumber || 'N/A'}</Text></Flex>
            </Stack>
          </SimpleGrid>

          {/* Linked Source Records */}
          <Box mt={4} p={3.5} border="1px solid #e2e8f0" borderRadius="10px" fontSize="xs">
            <Text fontWeight="bold" color="#475569" mb={2} fontSize="11px">LINKED TRANSACTION REFERENCES</Text>
            <SimpleGrid columns={{ base: 2, sm: 4 }} gap={3}>
              <Box>
                <Text color="#64748b" fontSize="10px">Purchase Order</Text>
                <Text fontWeight="bold" fontFamily="mono">{voucher.poNumber || '—'}</Text>
              </Box>
              <Box>
                <Text color="#64748b" fontSize="10px">GRN / Receipt</Text>
                <Text fontWeight="bold" fontFamily="mono">{voucher.grnNumber || '—'}</Text>
              </Box>
              <Box>
                <Text color="#64748b" fontSize="10px">Invoice / Bill Ref</Text>
                <Text fontWeight="bold" fontFamily="mono">{voucher.invoiceNumber || voucher.serviceReference || '—'}</Text>
              </Box>
              <Box>
                <Text color="#64748b" fontSize="10px">Project / Cost Center</Text>
                <Text fontWeight="bold">{voucher.projectName || 'Headquarters / Overhead'}</Text>
              </Box>
            </SimpleGrid>
          </Box>

          {/* Purpose & Amount */}
          <Box mt={4} p={4} border="1px solid #cbd5e1" borderRadius="10px">
            <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1}>PAYMENT PURPOSE &amp; PARTICULARS</Text>
            <Text fontSize="sm" color="#0f172a" mb={4}>{voucher.paymentPurpose}</Text>
            <Flex justify="space-between" align="center" pt={3} borderTop="2px solid #0f172a">
              <Text fontSize="sm" fontWeight="bold" color="#0f172a">TOTAL VOUCHER AMOUNT</Text>
              <Text fontSize="2xl" fontWeight="black" fontFamily="mono" color="#059669">
                {voucher.currency} {voucher.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </Flex>
          </Box>

          {/* Supporting Docs */}
          {(voucher.attachments || []).length > 0 && (
            <Box mt={4} fontSize="xs">
              <Text fontWeight="bold" color="#475569" mb={1.5}>ATTACHED SUPPORTING DOCUMENTATION ({voucher.attachments.length})</Text>
              <Stack gap={1}>
                {voucher.attachments.map(att => (
                  <Text key={att.id} color="#334155">
                    • [{att.category || 'Document'}] {att.name} ({att.size}) — Uploaded by {att.uploadedBy}
                  </Text>
                ))}
              </Stack>
            </Box>
          )}

          {/* 4-Column Authorization Sign-Off Block */}
          <SimpleGrid columns={{ base: 2, md: 4 }} gap={3} mt={6} pt={4} borderTop="1px dashed #cbd5e1" fontSize="xs">
            <Box p={3} bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0">
              <Text fontSize="10px" fontWeight="bold" color="#64748b">PREPARED BY</Text>
              <Text fontWeight="bold" color="#0f172a" mt={1}>{voucher.preparedBy}</Text>
              <Text fontSize="10px" color="#64748b">{voucher.preparedByRole || 'Accounts'}</Text>
              <Text fontSize="10px" color="#94a3b8" fontFamily="mono" mt={1}>{voucher.preparedAt}</Text>
            </Box>
            <Box p={3} bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0">
              <Text fontSize="10px" fontWeight="bold" color="#64748b">REVIEWED &amp; VERIFIED</Text>
              <Text fontWeight="bold" color="#0f172a" mt={1}>{voucher.reviewedBy || 'Pending'}</Text>
              <Text fontSize="10px" color="#64748b">{voucher.reviewedByRole || '—'}</Text>
              <Text fontSize="10px" color="#94a3b8" fontFamily="mono" mt={1}>{voucher.reviewedAt || '—'}</Text>
            </Box>
            <Box p={3} bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0">
              <Text fontSize="10px" fontWeight="bold" color="#64748b">APPROVED BY</Text>
              <Text fontWeight="bold" color="#0f172a" mt={1}>{voucher.approvedBy || 'Pending'}</Text>
              <Text fontSize="10px" color="#64748b">{voucher.approvedByRole || '—'}</Text>
              <Text fontSize="10px" color="#94a3b8" fontFamily="mono" mt={1}>{voucher.approvedAt || '—'}</Text>
            </Box>
            <Box p={3} bg={voucher.status === 'Paid' ? '#f0fdf4' : '#f8fafc'} borderRadius="8px" border="1px solid" borderColor={voucher.status === 'Paid' ? '#86efac' : '#e2e8f0'}>
              <Flex align="center" gap={1}>
                {voucher.status === 'Paid' && <CheckCircle2 size={12} color="#16a34a" />}
                <Text fontSize="10px" fontWeight="bold" color={voucher.status === 'Paid' ? '#166534' : '#64748b'}>DISBURSED / PAID BY</Text>
              </Flex>
              <Text fontWeight="bold" color="#0f172a" mt={1}>{voucher.paidBy || 'Not Yet Paid'}</Text>
              <Text fontSize="10px" color="#64748b">{voucher.paidByRole || '—'}</Text>
              <Text fontSize="10px" color="#94a3b8" fontFamily="mono" mt={1}>{voucher.paidAt || '—'}</Text>
            </Box>
          </SimpleGrid>

          <Text fontSize="10px" color="#64748b" mt={5} textAlign="center">
            This Payment Voucher is the authoritative disbursement record. A Purchase Order alone is not proof of payment.
          </Text>
        </Box>
      </Box>
    </Flex>
  );
};
