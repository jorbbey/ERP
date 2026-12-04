import { erpStorage } from './erpStorage';
import { canPerformAction, normalizeRoleName } from './rbacService';
import { isSafeDataOrHttpUrl } from './loanWorkflowService';
import type {
  ModuleActionPermissions,
  PaymentVoucher,
  PaymentVoucherAttachment,
  PaymentVoucherAuditStep,
  PaymentVoucherMethod,
  PaymentVoucherType
} from '../types';

const nowTimestamp = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
const todayIso = () => new Date().toISOString().split('T')[0];

const isActiveVoucher = (v: PaymentVoucher) => v.status !== 'Rejected' && v.status !== 'Cancelled';

export interface LinkedPaymentSummary {
  totalObligation: number;
  paidAmount: number;
  allocatedActiveAmount: number;
  remainingUnpaid: number;
  remainingAllocatable: number;
  paymentStatus: 'unpaid' | 'partially_paid' | 'paid';
  vouchers: PaymentVoucher[];
}

export const paymentVoucherService = {
  getVouchers(companyId?: number): PaymentVoucher[] {
    const all = erpStorage.getPaymentVouchers();
    const scoped = companyId
      ? all.filter(v => !v.companyId || Number(v.companyId) === Number(companyId))
      : all;
    return [...scoped].sort((a, b) => (b.id || 0) - (a.id || 0));
  },

  canPrepareVoucher(role: string, effectivePermissions?: Record<string, ModuleActionPermissions>): boolean {
    const norm = normalizeRoleName(role);
    if (norm === 'Super Admin' || norm === 'Finance Manager' || norm === 'Accountant' || norm === 'Managing Director') return true;
    const perms = effectivePermissions || {};
    return (
      canPerformAction(norm, perms, 'accounting', 'create') ||
      canPerformAction(norm, perms, 'procurement', 'create')
    );
  },

  canReviewVoucher(role: string, effectivePermissions?: Record<string, ModuleActionPermissions>): boolean {
    const norm = normalizeRoleName(role);
    if (norm === 'Super Admin' || norm === 'Finance Manager' || norm === 'Accountant' || norm === 'Managing Director') return true;
    const perms = effectivePermissions || {};
    return (
      canPerformAction(norm, perms, 'accounting', 'edit') ||
      canPerformAction(norm, perms, 'accounting', 'approve')
    );
  },

  canApproveVoucher(role: string, effectivePermissions?: Record<string, ModuleActionPermissions>): boolean {
    const norm = normalizeRoleName(role);
    if (norm === 'Super Admin' || norm === 'Finance Manager' || norm === 'Managing Director') return true;
    const perms = effectivePermissions || {};
    return (
      canPerformAction(norm, perms, 'accounting', 'approve') ||
      canPerformAction(norm, perms, 'workflow', 'approve')
    );
  },

  canRecordPayment(role: string, effectivePermissions?: Record<string, ModuleActionPermissions>): boolean {
    const norm = normalizeRoleName(role);
    if (norm === 'Super Admin' || norm === 'Finance Manager' || norm === 'Accountant' || norm === 'Managing Director') return true;
    const perms = effectivePermissions || {};
    return (
      canPerformAction(norm, perms, 'accounting', 'approve') ||
      canPerformAction(norm, perms, 'accounting', 'edit')
    );
  },

  getPOPaymentSummary(purchaseOrderId: number, poTotalAmount: number, vouchersList?: PaymentVoucher[]): LinkedPaymentSummary {
    const all = vouchersList || erpStorage.getPaymentVouchers();
    const linked = all.filter(v => Number(v.purchaseOrderId) === Number(purchaseOrderId));
    const active = linked.filter(isActiveVoucher);
    const paid = linked.filter(v => v.status === 'Paid');

    const paidAmount = paid.reduce((sum, v) => sum + Number(v.amount || 0), 0);
    const allocatedActiveAmount = active.reduce((sum, v) => sum + Number(v.amount || 0), 0);
    const remainingUnpaid = Math.max(0, Number(poTotalAmount || 0) - paidAmount);
    const remainingAllocatable = Math.max(0, Number(poTotalAmount || 0) - allocatedActiveAmount);

    let paymentStatus: 'unpaid' | 'partially_paid' | 'paid' = 'unpaid';
    if (paidAmount > 0 && paidAmount >= Number(poTotalAmount || 0) - 0.01) {
      paymentStatus = 'paid';
    } else if (paidAmount > 0) {
      paymentStatus = 'partially_paid';
    }

    return {
      totalObligation: Number(poTotalAmount || 0),
      paidAmount,
      allocatedActiveAmount,
      remainingUnpaid,
      remainingAllocatable,
      paymentStatus,
      vouchers: linked
    };
  },

  getInvoicePaymentSummary(supplierInvoiceId: number, invoiceAmount: number, vouchersList?: PaymentVoucher[]): LinkedPaymentSummary {
    const all = vouchersList || erpStorage.getPaymentVouchers();
    const linked = all.filter(v => Number(v.supplierInvoiceId) === Number(supplierInvoiceId));
    const active = linked.filter(isActiveVoucher);
    const paid = linked.filter(v => v.status === 'Paid');

    const paidAmount = paid.reduce((sum, v) => sum + Number(v.amount || 0), 0);
    const allocatedActiveAmount = active.reduce((sum, v) => sum + Number(v.amount || 0), 0);
    const remainingUnpaid = Math.max(0, Number(invoiceAmount || 0) - paidAmount);
    const remainingAllocatable = Math.max(0, Number(invoiceAmount || 0) - allocatedActiveAmount);

    const paymentStatus: 'unpaid' | 'partially_paid' | 'paid' =
      paidAmount > 0 && paidAmount >= Number(invoiceAmount || 0) - 0.01
        ? 'paid'
        : paidAmount > 0
        ? 'partially_paid'
        : 'unpaid';

    return {
      totalObligation: Number(invoiceAmount || 0),
      paidAmount,
      allocatedActiveAmount,
      remainingUnpaid,
      remainingAllocatable,
      paymentStatus,
      vouchers: linked
    };
  },

  getMaintenancePaymentSummary(maintenanceRecordId: number, cost: number, vouchersList?: PaymentVoucher[]): LinkedPaymentSummary {
    const all = vouchersList || erpStorage.getPaymentVouchers();
    const linked = all.filter(v => Number(v.maintenanceRecordId) === Number(maintenanceRecordId));
    const active = linked.filter(isActiveVoucher);
    const paid = linked.filter(v => v.status === 'Paid');

    const paidAmount = paid.reduce((sum, v) => sum + Number(v.amount || 0), 0);
    const allocatedActiveAmount = active.reduce((sum, v) => sum + Number(v.amount || 0), 0);
    const remainingUnpaid = Math.max(0, Number(cost || 0) - paidAmount);
    const remainingAllocatable = Math.max(0, Number(cost || 0) - allocatedActiveAmount);

    const paymentStatus: 'unpaid' | 'partially_paid' | 'paid' =
      paidAmount > 0 && paidAmount >= Number(cost || 0) - 0.01
        ? 'paid'
        : paidAmount > 0
        ? 'partially_paid'
        : 'unpaid';

    return {
      totalObligation: Number(cost || 0),
      paidAmount,
      allocatedActiveAmount,
      remainingUnpaid,
      remainingAllocatable,
      paymentStatus,
      vouchers: linked
    };
  },

  createVoucher(params: {
    companyId: number;
    voucherType: PaymentVoucherType;
    supplierId?: number;
    vendorName: string;
    vendorContact?: string;
    vendorBankDetails?: string;
    purchaseOrderId?: number;
    poNumber?: string;
    goodsReceivedNoteId?: number;
    grnNumber?: string;
    supplierInvoiceId?: number;
    invoiceNumber?: string;
    maintenanceRecordId?: number;
    serviceReference?: string;
    serviceCategory?: string;
    projectId?: number;
    projectName?: string;
    paymentPurpose: string;
    amount: number;
    currency: string;
    voucherDate?: string;
    paymentMethod: PaymentVoucherMethod | string;
    referenceNumber?: string;
    attachments?: PaymentVoucherAttachment[];
    actorName: string;
    actorRole: string;
    effectivePermissions?: Record<string, ModuleActionPermissions>;
  }): { success: boolean; voucher?: PaymentVoucher; error?: string } {
    if (!this.canPrepareVoucher(params.actorRole, params.effectivePermissions)) {
      return { success: false, error: 'Permission denied: You are not authorized to prepare Payment Vouchers.' };
    }

    const amount = Number(params.amount);
    const vendorName = (params.vendorName || '').trim();
    const purpose = (params.paymentPurpose || '').trim();
    const refNo = (params.referenceNumber || '').trim();

    if (!vendorName) return { success: false, error: 'Vendor / Payee name is required.' };
    if (purpose.length < 4) return { success: false, error: 'Please enter a clear payment purpose.' };
    if (!Number.isFinite(amount) || amount <= 0) return { success: false, error: 'Voucher amount must be greater than zero.' };

    const existing = erpStorage.getPaymentVouchers();
    const companyVouchers = existing.filter(v => !v.companyId || Number(v.companyId) === Number(params.companyId));

    // Duplicate reference number check across active vouchers
    if (refNo) {
      const dupRef = companyVouchers.find(
        v => isActiveVoucher(v) && (v.referenceNumber || '').trim().toLowerCase() === refNo.toLowerCase()
      );
      if (dupRef) {
        return {
          success: false,
          error: `Duplicate reference blocked: Payment reference "${refNo}" is already linked to active voucher ${dupRef.voucherNumber} (${dupRef.status}).`
        };
      }
    }

    // Procurement PO checks: prevent over-payment / duplicate full voucher and ensure PO is not cancelled/rejected
    if (params.purchaseOrderId) {
      const pos = erpStorage.getPurchaseOrders();
      const po = pos.find(p => Number(p.id) === Number(params.purchaseOrderId));
      if (!po) return { success: false, error: 'Selected Purchase Order could not be found.' };
      if (po.status === 'cancelled' || po.status === 'rejected') {
        return { success: false, error: `Cannot raise a Payment Voucher for a ${po.status} Purchase Order.` };
      }
      if (po.accountsStatus === 'accounts_rejected') {
        return { success: false, error: `Purchase Order ${po.poNumber} was rejected by Accounts. Resolve and re-submit to Accounts first.` };
      }

      const poSummary = this.getPOPaymentSummary(po.id, po.totalAmount, companyVouchers);
      if (poSummary.remainingAllocatable <= 0.01) {
        return {
          success: false,
          error: `Duplicate payment prevented: Purchase Order ${po.poNumber} is already 100% allocated across existing active/paid payment vouchers.`
        };
      }
      if (amount > poSummary.remainingAllocatable + 0.01) {
        return {
          success: false,
          error: `Voucher amount (${params.currency}${amount.toLocaleString()}) exceeds remaining unallocated PO balance (${params.currency}${poSummary.remainingAllocatable.toLocaleString()}) for ${po.poNumber}.`
        };
      }
    }

    // Supplier Invoice duplicate/over-payment check
    if (params.supplierInvoiceId) {
      const invoices = erpStorage.getSupplierInvoices();
      const inv = invoices.find(i => Number(i.id) === Number(params.supplierInvoiceId));
      if (inv) {
        if (inv.status === 'Paid') {
          return { success: false, error: `Duplicate payment prevented: Supplier Invoice ${inv.invoiceNumber} is already marked Paid.` };
        }
        const invSummary = this.getInvoicePaymentSummary(inv.id, inv.amount, companyVouchers);
        if (amount > invSummary.remainingAllocatable + 0.01) {
          return {
            success: false,
            error: `Voucher amount exceeds remaining unpaid balance (${params.currency}${invSummary.remainingAllocatable.toLocaleString()}) for Invoice ${inv.invoiceNumber}.`
          };
        }
      }
    }

    // Maintenance / Vendor Service duplicate/over-payment check
    if (params.maintenanceRecordId) {
      const maintRecords = erpStorage.getMaintenanceRecords();
      const rec = maintRecords.find(m => Number(m.id) === Number(params.maintenanceRecordId));
      if (rec) {
        const maintSummary = this.getMaintenancePaymentSummary(rec.id, rec.cost, companyVouchers);
        if (maintSummary.remainingAllocatable <= 0.01) {
          return {
            success: false,
            error: `Duplicate payment prevented: Maintenance record for ${rec.assetName} (${rec.assetCode}) is already fully covered by existing payment voucher(s).`
          };
        }
        if (amount > maintSummary.remainingAllocatable + 0.01) {
          return {
            success: false,
            error: `Voucher amount exceeds remaining unpaid maintenance cost (${params.currency}${maintSummary.remainingAllocatable.toLocaleString()}).`
          };
        }
      }
    }

    // Unique voucher number generation
    const year = new Date().getFullYear();
    const usedNos = new Set(existing.map(v => v.voucherNumber));
    let seq = existing.length + 1;
    let voucherNumber = `PV-${year}-${String(seq).padStart(4, '0')}`;
    while (usedNos.has(voucherNumber)) {
      seq += 1;
      voucherNumber = `PV-${year}-${String(seq).padStart(4, '0')}`;
    }

    const ts = nowTimestamp();
    const normRole = normalizeRoleName(params.actorRole);
    const safeAttachments = (params.attachments || []).filter(att => !att.data || isSafeDataOrHttpUrl(att.data));

    const newVoucher: PaymentVoucher = {
      id: Date.now(),
      companyId: params.companyId,
      voucherNumber,
      voucherType: params.voucherType,
      supplierId: params.supplierId,
      vendorName,
      vendorContact: params.vendorContact,
      vendorBankDetails: params.vendorBankDetails,
      purchaseOrderId: params.purchaseOrderId,
      poNumber: params.poNumber,
      goodsReceivedNoteId: params.goodsReceivedNoteId,
      grnNumber: params.grnNumber,
      supplierInvoiceId: params.supplierInvoiceId,
      invoiceNumber: params.invoiceNumber,
      maintenanceRecordId: params.maintenanceRecordId,
      serviceReference: params.serviceReference,
      serviceCategory: params.serviceCategory,
      projectId: params.projectId,
      projectName: params.projectName,
      paymentPurpose: purpose,
      amount,
      currency: params.currency || '₦',
      voucherDate: params.voucherDate || todayIso(),
      paymentMethod: params.paymentMethod || 'Bank Transfer',
      referenceNumber: refNo || undefined,
      status: 'Prepared',
      preparedBy: params.actorName,
      preparedByRole: normRole,
      preparedAt: ts,
      attachments: safeAttachments,
      auditTrail: [
        {
          id: Date.now(),
          action: 'Prepared',
          actorName: params.actorName,
          actorRole: normRole,
          comments: `Payment voucher prepared for ${vendorName} (${params.currency}${amount.toLocaleString()})${params.poNumber ? ` against ${params.poNumber}` : ''}${params.serviceReference ? ` [Service Ref: ${params.serviceReference}]` : ''}.`,
          timestamp: ts
        }
      ],
      createdAt: ts,
      updatedAt: ts
    };

    erpStorage.savePaymentVouchers([newVoucher, ...existing]);
    return { success: true, voucher: newVoucher };
  },

  reviewVoucher(params: {
    voucherId: number;
    actorName: string;
    actorRole: string;
    effectivePermissions?: Record<string, ModuleActionPermissions>;
    reviewNotes?: string;
  }): { success: boolean; voucher?: PaymentVoucher; error?: string } {
    if (!this.canReviewVoucher(params.actorRole, params.effectivePermissions)) {
      return { success: false, error: 'Permission denied: Only Accounts/Finance personnel can review payment vouchers.' };
    }

    const vouchers = erpStorage.getPaymentVouchers();
    const idx = vouchers.findIndex(v => v.id === params.voucherId);
    if (idx === -1) return { success: false, error: 'Payment voucher not found.' };

    const v = vouchers[idx];
    if (!['Prepared', 'Under Review'].includes(v.status)) {
      return { success: false, error: `Cannot review a voucher in "${v.status}" status.` };
    }

    const ts = nowTimestamp();
    const normRole = normalizeRoleName(params.actorRole);
    const step: PaymentVoucherAuditStep = {
      id: Date.now(),
      action: 'Reviewed & Verified',
      actorName: params.actorName,
      actorRole: normRole,
      comments: (params.reviewNotes || '').trim() || 'Supporting documents, vendor details, and balances verified by Accounts.',
      timestamp: ts
    };

    const updated: PaymentVoucher = {
      ...v,
      status: 'Under Review',
      reviewedBy: params.actorName,
      reviewedByRole: normRole,
      reviewedAt: ts,
      reviewNotes: (params.reviewNotes || '').trim() || v.reviewNotes,
      auditTrail: [...(v.auditTrail || []), step],
      updatedAt: ts
    };

    vouchers[idx] = updated;
    erpStorage.savePaymentVouchers(vouchers);
    return { success: true, voucher: updated };
  },

  approveVoucher(params: {
    voucherId: number;
    actorName: string;
    actorRole: string;
    effectivePermissions?: Record<string, ModuleActionPermissions>;
    approvalNotes?: string;
  }): { success: boolean; voucher?: PaymentVoucher; error?: string } {
    if (!this.canApproveVoucher(params.actorRole, params.effectivePermissions)) {
      return { success: false, error: 'Permission denied: Only Finance Manager, Managing Director, or authorized approvers can approve payment vouchers.' };
    }

    const vouchers = erpStorage.getPaymentVouchers();
    const idx = vouchers.findIndex(v => v.id === params.voucherId);
    if (idx === -1) return { success: false, error: 'Payment voucher not found.' };

    const v = vouchers[idx];
    if (!['Prepared', 'Under Review'].includes(v.status)) {
      return { success: false, error: `Cannot approve a voucher in "${v.status}" status.` };
    }

    // If PO-linked, ensure PO is not rejected/cancelled
    if (v.purchaseOrderId) {
      const po = erpStorage.getPurchaseOrders().find(p => Number(p.id) === Number(v.purchaseOrderId));
      if (po && (po.status === 'cancelled' || po.status === 'rejected' || po.accountsStatus === 'accounts_rejected')) {
        return { success: false, error: `Linked Purchase Order ${po.poNumber} is not eligible for payment approval.` };
      }
    }

    const ts = nowTimestamp();
    const normRole = normalizeRoleName(params.actorRole);
    const step: PaymentVoucherAuditStep = {
      id: Date.now(),
      action: 'Approved',
      actorName: params.actorName,
      actorRole: normRole,
      comments: (params.approvalNotes || '').trim() || 'Payment voucher authorized for disbursement.',
      timestamp: ts
    };

    const updated: PaymentVoucher = {
      ...v,
      status: 'Approved',
      reviewedBy: v.reviewedBy || params.actorName,
      reviewedByRole: v.reviewedByRole || normRole,
      reviewedAt: v.reviewedAt || ts,
      approvedBy: params.actorName,
      approvedByRole: normRole,
      approvedAt: ts,
      approvalNotes: (params.approvalNotes || '').trim() || v.approvalNotes,
      auditTrail: [...(v.auditTrail || []), step],
      updatedAt: ts
    };

    vouchers[idx] = updated;
    erpStorage.savePaymentVouchers(vouchers);
    return { success: true, voucher: updated };
  },

  recordPayment(params: {
    voucherId: number;
    paymentDate: string;
    paymentMethod: PaymentVoucherMethod | string;
    referenceNumber: string;
    paymentNotes?: string;
    receiptAttachment?: PaymentVoucherAttachment;
    actorName: string;
    actorRole: string;
    effectivePermissions?: Record<string, ModuleActionPermissions>;
  }): { success: boolean; voucher?: PaymentVoucher; error?: string } {
    if (!this.canRecordPayment(params.actorRole, params.effectivePermissions)) {
      return { success: false, error: 'Permission denied: Only authorized Accounts/Finance personnel can record payment disbursement.' };
    }

    const refNo = (params.referenceNumber || '').trim();
    if (!refNo) {
      return { success: false, error: 'A bank transfer, cheque, or payment reference number is required to record payment.' };
    }

    const vouchers = erpStorage.getPaymentVouchers();
    const idx = vouchers.findIndex(v => v.id === params.voucherId);
    if (idx === -1) return { success: false, error: 'Payment voucher not found.' };

    const v = vouchers[idx];
    if (v.status === 'Paid') {
      return { success: false, error: `Duplicate disbursement blocked: Voucher ${v.voucherNumber} has already been paid on ${v.paymentDate || v.paidAt}.` };
    }
    if (v.status !== 'Approved') {
      return { success: false, error: `Payment can only be recorded for Approved vouchers (current status: ${v.status}).` };
    }

    // Ensure PO is authorized by Accounts before final payment if PO-linked
    if (v.purchaseOrderId) {
      const pos = erpStorage.getPurchaseOrders();
      const linkedPo = pos.find(p => Number(p.id) === Number(v.purchaseOrderId));
      if (linkedPo) {
        if (linkedPo.accountsStatus === 'accounts_rejected') {
          return { success: false, error: `Linked PO ${linkedPo.poNumber} was rejected by Accounts.` };
        }
        const paidSoFar = vouchers
          .filter(x => x.id !== v.id && Number(x.purchaseOrderId) === Number(linkedPo.id) && x.status === 'Paid')
          .reduce((s, x) => s + Number(x.amount || 0), 0);
        if (paidSoFar + Number(v.amount) > Number(linkedPo.totalAmount) + 0.01) {
          return { success: false, error: `Overpayment blocked: Paying this voucher would exceed PO ${linkedPo.poNumber} total amount.` };
        }
      }
    }

    // Duplicate reference number check across all other active/paid vouchers in the same company
    const dupRef = vouchers.find(
      other =>
        other.id !== v.id &&
        (!v.companyId || !other.companyId || Number(other.companyId) === Number(v.companyId)) &&
        isActiveVoucher(other) &&
        (other.referenceNumber || '').trim().toLowerCase() === refNo.toLowerCase()
    );
    if (dupRef) {
      return {
        success: false,
        error: `Duplicate payment reference blocked: "${refNo}" is already used on voucher ${dupRef.voucherNumber}.`
      };
    }

    const ts = nowTimestamp();
    const normRole = normalizeRoleName(params.actorRole);
    const updatedAttachments = [...(v.attachments || [])];
    if (params.receiptAttachment && (!params.receiptAttachment.data || isSafeDataOrHttpUrl(params.receiptAttachment.data))) {
      updatedAttachments.push(params.receiptAttachment);
    }

    const step: PaymentVoucherAuditStep = {
      id: Date.now(),
      action: 'Payment Recorded',
      actorName: params.actorName,
      actorRole: normRole,
      comments: `Disbursed ${v.currency}${v.amount.toLocaleString()} via ${params.paymentMethod} (Ref: ${refNo}). ${(params.paymentNotes || '').trim()}`.trim(),
      timestamp: ts
    };

    const updatedVoucher: PaymentVoucher = {
      ...v,
      status: 'Paid',
      paymentDate: params.paymentDate || todayIso(),
      paymentMethod: params.paymentMethod || v.paymentMethod,
      referenceNumber: refNo,
      paidBy: params.actorName,
      paidByRole: normRole,
      paidAt: ts,
      paymentNotes: (params.paymentNotes || '').trim() || v.paymentNotes,
      attachments: updatedAttachments,
      auditTrail: [...(v.auditTrail || []), step],
      updatedAt: ts
    };

    vouchers[idx] = updatedVoucher;
    erpStorage.savePaymentVouchers(vouchers);

    // 1. Synchronize linked Purchase Order payment status strictly from Paid vouchers
    if (updatedVoucher.purchaseOrderId) {
      const pos = erpStorage.getPurchaseOrders();
      const pIdx = pos.findIndex(p => Number(p.id) === Number(updatedVoucher.purchaseOrderId));
      if (pIdx !== -1) {
        const po = pos[pIdx];
        const summary = this.getPOPaymentSummary(po.id, po.totalAmount, vouchers);
        pos[pIdx] = {
          ...po,
          totalPaidAmount: summary.paidAmount,
          paymentStatus: summary.paymentStatus,
          accountsStatus: po.accountsStatus === 'not_submitted' ? 'accounts_authorized' : po.accountsStatus,
          approvalHistory: [
            ...(po.approvalHistory || []),
            {
              id: Date.now(),
              action: `Payment Recorded (${updatedVoucher.voucherNumber})`,
              actorName: params.actorName,
              actorRole: normRole,
              comments: `Paid ${updatedVoucher.currency}${updatedVoucher.amount.toLocaleString()} via ${updatedVoucher.paymentMethod} (Ref: ${refNo}). Cumulative paid: ${updatedVoucher.currency}${summary.paidAmount.toLocaleString()} of ${updatedVoucher.currency}${po.totalAmount.toLocaleString()}.`,
              timestamp: ts
            }
          ]
        };
        erpStorage.savePurchaseOrders(pos);
      }
    }

    // 2. Synchronize linked Supplier Invoice status
    if (updatedVoucher.supplierInvoiceId) {
      const invoices = erpStorage.getSupplierInvoices();
      const iIdx = invoices.findIndex(i => Number(i.id) === Number(updatedVoucher.supplierInvoiceId));
      if (iIdx !== -1) {
        const inv = invoices[iIdx];
        const summary = this.getInvoicePaymentSummary(inv.id, inv.amount, vouchers);
        if (summary.paymentStatus === 'paid') {
          invoices[iIdx] = { ...inv, status: 'Paid' };
          erpStorage.saveSupplierInvoices(invoices);
        }
      }
    }

    // 3. Synchronize linked Maintenance / Repair record payment status
    if (updatedVoucher.maintenanceRecordId) {
      const records = erpStorage.getMaintenanceRecords();
      const mIdx = records.findIndex(m => Number(m.id) === Number(updatedVoucher.maintenanceRecordId));
      if (mIdx !== -1) {
        const rec = records[mIdx];
        const summary = this.getMaintenancePaymentSummary(rec.id, rec.cost, vouchers);
        records[mIdx] = {
          ...rec,
          totalPaidAmount: summary.paidAmount,
          paymentStatus: summary.paymentStatus
        };
        erpStorage.saveMaintenanceRecords(records);
      }
    }

    // 4. Synchronize Accounts Ledger (deduct Cash/Bank and reduce Accounts Payable or record expense)
    const ledger = erpStorage.getAccountsLedger();
    if (ledger.length > 0) {
      const updatedLedger = ledger.map(entry => {
        const lowerName = (entry.name || '').toLowerCase();
        if (entry.type === 'Asset' && (lowerName.includes('cash') || lowerName.includes('bank'))) {
          return { ...entry, balance: Math.max(0, Number(entry.balance || 0) - Number(updatedVoucher.amount)) };
        }
        if (entry.type === 'Liability' && lowerName.includes('payable')) {
          return { ...entry, balance: Math.max(0, Number(entry.balance || 0) - Number(updatedVoucher.amount)) };
        }
        return entry;
      });
      erpStorage.saveAccountsLedger(updatedLedger);
    }

    return { success: true, voucher: updatedVoucher };
  },

  rejectVoucher(params: {
    voucherId: number;
    reason: string;
    actorName: string;
    actorRole: string;
    effectivePermissions?: Record<string, ModuleActionPermissions>;
  }): { success: boolean; voucher?: PaymentVoucher; error?: string } {
    if (!this.canReviewVoucher(params.actorRole, params.effectivePermissions) && !this.canApproveVoucher(params.actorRole, params.effectivePermissions)) {
      return { success: false, error: 'Permission denied: You are not authorized to reject payment vouchers.' };
    }
    const reason = (params.reason || '').trim();
    if (reason.length < 4) return { success: false, error: 'Please provide a rejection reason.' };

    const vouchers = erpStorage.getPaymentVouchers();
    const idx = vouchers.findIndex(v => v.id === params.voucherId);
    if (idx === -1) return { success: false, error: 'Payment voucher not found.' };
    const v = vouchers[idx];
    if (v.status === 'Paid') {
      return { success: false, error: 'Paid payment vouchers are finalized financial records and cannot be rejected.' };
    }

    const ts = nowTimestamp();
    const normRole = normalizeRoleName(params.actorRole);
    const updated: PaymentVoucher = {
      ...v,
      status: 'Rejected',
      rejectionReason: reason,
      auditTrail: [
        ...(v.auditTrail || []),
        {
          id: Date.now(),
          action: 'Rejected',
          actorName: params.actorName,
          actorRole: normRole,
          comments: reason,
          timestamp: ts
        }
      ],
      updatedAt: ts
    };
    vouchers[idx] = updated;
    erpStorage.savePaymentVouchers(vouchers);
    return { success: true, voucher: updated };
  },

  cancelVoucher(params: {
    voucherId: number;
    reason?: string;
    actorName: string;
    actorRole: string;
    effectivePermissions?: Record<string, ModuleActionPermissions>;
  }): { success: boolean; voucher?: PaymentVoucher; error?: string } {
    if (!this.canPrepareVoucher(params.actorRole, params.effectivePermissions)) {
      return { success: false, error: 'Permission denied: You are not authorized to cancel payment vouchers.' };
    }
    const vouchers = erpStorage.getPaymentVouchers();
    const idx = vouchers.findIndex(v => v.id === params.voucherId);
    if (idx === -1) return { success: false, error: 'Payment voucher not found.' };
    const v = vouchers[idx];
    if (v.status === 'Paid') {
      return { success: false, error: 'Paid payment vouchers cannot be cancelled.' };
    }

    const ts = nowTimestamp();
    const normRole = normalizeRoleName(params.actorRole);
    const updated: PaymentVoucher = {
      ...v,
      status: 'Cancelled',
      auditTrail: [
        ...(v.auditTrail || []),
        {
          id: Date.now(),
          action: 'Cancelled',
          actorName: params.actorName,
          actorRole: normRole,
          comments: (params.reason || '').trim() || 'Voucher cancelled prior to disbursement.',
          timestamp: ts
        }
      ],
      updatedAt: ts
    };
    vouchers[idx] = updated;
    erpStorage.savePaymentVouchers(vouchers);
    return { success: true, voucher: updated };
  },

  attachDocument(params: {
    voucherId: number;
    attachment: PaymentVoucherAttachment;
    actorName: string;
    actorRole: string;
  }): { success: boolean; voucher?: PaymentVoucher; error?: string } {
    if (params.attachment.data && !isSafeDataOrHttpUrl(params.attachment.data)) {
      return { success: false, error: 'Unsupported or unsafe attachment content.' };
    }
    const vouchers = erpStorage.getPaymentVouchers();
    const idx = vouchers.findIndex(v => v.id === params.voucherId);
    if (idx === -1) return { success: false, error: 'Payment voucher not found.' };
    const v = vouchers[idx];
    const ts = nowTimestamp();
    const normRole = normalizeRoleName(params.actorRole);

    const updated: PaymentVoucher = {
      ...v,
      attachments: [...(v.attachments || []), params.attachment],
      auditTrail: [
        ...(v.auditTrail || []),
        {
          id: Date.now(),
          action: 'Document Attached',
          actorName: params.actorName,
          actorRole: normRole,
          comments: `Attached ${params.attachment.category || 'Supporting Document'}: ${params.attachment.name}`,
          timestamp: ts
        }
      ],
      updatedAt: ts
    };
    vouchers[idx] = updated;
    erpStorage.savePaymentVouchers(vouchers);
    return { success: true, voucher: updated };
  }
};
