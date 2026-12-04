import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Card,
  Stack
} from '@chakra-ui/react';
import { useERP } from '../../context/ERPContext';
import { PurchaseOrder } from '../../types';
import { PurchaseOrdersTab } from './components/PurchaseOrdersTab';
import { GoodsReceivedNotesTab } from './components/GoodsReceivedNotesTab';
import { SuppliersTab } from './components/SuppliersTab';
import { ProcurementAnalyticsTab } from './components/ProcurementAnalyticsTab';
import { PaymentVouchersTab } from '../accounting/components/PaymentVouchersTab';
import { PageActionGuide } from '../../components/common/PageActionGuide';
import { HelpTip } from '../../components/common/InfoTooltip';
import {
  ShoppingCart,
  PackageCheck,
  Building2,
  BarChart3,
  Download,
  Receipt
} from 'lucide-react';

export const ProcurementPage: React.FC = () => {
  const location = useLocation();
  const prefillRequisitionId = (location.state as any)?.prefillRequisitionId;
  const { purchaseOrders, goodsReceivedNotes, suppliers, paymentVouchers } = useERP();

  const [activeTab, setActiveTab] = useState<'pos' | 'grn' | 'vouchers' | 'suppliers' | 'analytics'>('pos');
  const [grnTargetPO, setGrnTargetPO] = useState<PurchaseOrder | null>(null);
  const [voucherTargetPOId, setVoucherTargetPOId] = useState<number | undefined>(undefined);

  const handleOpenCreateGRNForPO = (po: PurchaseOrder) => {
    setGrnTargetPO(po);
    setActiveTab('grn');
  };

  const handleOpenCreateVoucherForPO = (po: PurchaseOrder) => {
    setVoucherTargetPOId(po.id);
    setActiveTab('vouchers');
  };

  const procurementVouchersCount = paymentVouchers.filter(v => v.voucherType === 'procurement').length;

  return (
    <Stack gap={6}>
      {/* Top Banner */}
      <Card.Root bg="white" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
        <Flex direction={{ base: 'column', sm: 'row' }} justify="space-between" align={{ sm: 'center' }} gap={4}>
          <Box>
            <Flex align="center" gap={3}>
              <Box p={2.5} bg="#2563eb" color="white" borderRadius="12px">
                <ShoppingCart size={26} />
              </Box>
              <Box>
                <Flex align="center" gap={2}>
                  <Heading size="lg" color="#0f172a" fontWeight="bold">
                    Procurement &amp; Materials Supply Chain
                  </Heading>
                  <HelpTip label="End-to-end vendor purchasing lifecycle linked directly to approved Site Requisitions, Warehouse Stock GRNs, Accounts PO review, and Payment Vouchers." />
                </Flex>
                <Text fontSize="xs" color="#64748b" mt={0.5}>
                  Vendor purchase orders, Accounts verification, Goods Received Notes (GRN), linked payment vouchers, and supplier registries.
                </Text>
              </Box>
            </Flex>
          </Box>

          <Flex gap={2} align="center">
            <Button
              size="sm"
              variant="outline"
              borderColor="#cbd5e1"
              color="#334155"
              onClick={() => {
                const blob = new Blob([
                  "Item Code,Description,Quantity,Unit,Unit Price,Tax %,Discount %\nMAT-101,Standard Portland Cement Type 1,100,Bags,28.5,5,0\nMAT-201,High-Tensile TMT Deformed Rebar 16mm,10,Tonnes,940,5,0"
                ], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = "PO_Import_Template.csv";
                a.click();
              }}
            >
              <Download size={14} /> Download PO Template
            </Button>
          </Flex>
        </Flex>

        {/* Tab Navigation */}
        <Flex gap={2} mt={6} pt={4} borderTop="1px solid #f1f5f9" wrap="wrap">
          <Button
            size="sm"
            variant={activeTab === 'pos' ? 'solid' : 'ghost'}
            colorPalette={activeTab === 'pos' ? 'blue' : 'gray'}
            onClick={() => setActiveTab('pos')}
          >
            <ShoppingCart size={15} /> Purchase Orders ({purchaseOrders.length})
            <HelpTip label="Create, review, route to Accounts, approve, or print supplier Purchase Orders linked to site projects or requisitions." />
          </Button>

          <Button
            size="sm"
            variant={activeTab === 'grn' ? 'solid' : 'ghost'}
            colorPalette={activeTab === 'grn' ? 'blue' : 'gray'}
            onClick={() => setActiveTab('grn')}
          >
            <PackageCheck size={15} /> Goods Received Notes ({goodsReceivedNotes.length})
            <HelpTip label="Inspect and log physical vendor deliveries against open POs, automatically updating Warehouse inventory." />
          </Button>

          <Button
            size="sm"
            variant={activeTab === 'vouchers' ? 'solid' : 'ghost'}
            colorPalette={activeTab === 'vouchers' ? 'blue' : 'gray'}
            onClick={() => setActiveTab('vouchers')}
          >
            <Receipt size={15} /> Payment Vouchers ({procurementVouchersCount})
            <HelpTip label="Unified Payment Vouchers shared directly with Accounting. A PO is never proof of payment—only a Paid Payment Voucher confirms settlement." />
          </Button>

          <Button
            size="sm"
            variant={activeTab === 'suppliers' ? 'solid' : 'ghost'}
            colorPalette={activeTab === 'suppliers' ? 'blue' : 'gray'}
            onClick={() => setActiveTab('suppliers')}
          >
            <Building2 size={15} /> Suppliers Directory ({suppliers.length})
            <HelpTip label="Pre-qualified material suppliers, contact details, trade categories, and payment terms." />
          </Button>

          <Button
            size="sm"
            variant={activeTab === 'analytics' ? 'solid' : 'ghost'}
            colorPalette={activeTab === 'analytics' ? 'blue' : 'gray'}
            onClick={() => setActiveTab('analytics')}
          >
            <BarChart3 size={15} /> Spend &amp; Compliance Analytics
            <HelpTip label="Vendor spend concentration, PO approval turnaround, and fulfillment rate metrics." />
          </Button>
        </Flex>
      </Card.Root>

      {/* Plain-English Guided Workflow */}
      <PageActionGuide
        storageKey="procurement_page_guide"
        title="How Purchasing, Accounts Verification & Payments Work"
        goalDescription="Procurement manages material orders and vendor services. Purchase Orders pass through Accounts verification and authorization, and actual settlement is documented exclusively via Payment Vouchers."
        steps={[
          {
            stepNumber: 1,
            title: "Create Purchase Order (PO)",
            description: "Issue a Purchase Order for materials or vendor maintenance/repair services with agreed pricing and terms."
          },
          {
            stepNumber: 2,
            title: "Accounts Review & Authorization",
            description: "Route the PO to the Accounts department to verify pricing, budget allocation, and payment authorization."
          },
          {
            stepNumber: 3,
            title: "Record Delivery (GRN) or Service Completion",
            description: "Inspect delivered goods via GRN (or verify vendor service completion) to confirm receipt."
          },
          {
            stepNumber: 4,
            title: "Generate & Disburse Payment Voucher",
            description: "Accounts prepares, reviews, approves, and marks the Payment Voucher as Paid with supporting invoice and receipt."
          }
        ]}
        tip="A Purchase Order is an order commitment only—never proof of payment. Track verified disbursements in the Payment Vouchers tab."
      />

      {/* Tab Panels */}
      {activeTab === 'pos' && (
        <PurchaseOrdersTab
          onOpenCreateGRNForPO={handleOpenCreateGRNForPO}
          onOpenCreateVoucherForPO={handleOpenCreateVoucherForPO}
          prefillRequisitionId={prefillRequisitionId}
        />
      )}

      {activeTab === 'grn' && (
        <GoodsReceivedNotesTab
          preSelectedPO={grnTargetPO}
          onClearPreSelectedPO={() => setGrnTargetPO(null)}
        />
      )}

      {activeTab === 'vouchers' && (
        <PaymentVouchersTab
          defaultTypeFilter="procurement"
          initialCreatePOId={voucherTargetPOId}
          onClearPrefill={() => setVoucherTargetPOId(undefined)}
        />
      )}

      {activeTab === 'suppliers' && (
        <SuppliersTab />
      )}

      {activeTab === 'analytics' && (
        <ProcurementAnalyticsTab />
      )}
    </Stack>
  );
};
