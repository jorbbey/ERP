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
  Stack,
  NativeSelect,
  Input,
  Textarea
} from '@chakra-ui/react';
import { useERP } from '../../context/ERPContext';
import { Payslip, PayrollCalculationItem, PayslipItemBreakdown } from '../../types';
import { ensurePayslipBreakdown, isPayeTaxItem, BulkPayslipUpdateOperation } from '../../services/payrollService';
import { PayrollStructureTab } from './components/PayrollStructureTab';
import { PayslipEditorModal } from './components/PayslipEditorModal';
import { BulkPayslipEditModal } from './components/BulkPayslipEditModal';
import { SimplifiedTaxFormulaCard } from './components/SimplifiedTaxFormulaCard';
import {
  MonthCalendarFilter,
  formatMonthYearKey,
  normalizePeriodToKey
} from './components/MonthCalendarFilter';
import {
  MonthlyPayrollPieCard,
  PayrollHistorySummaryTab
} from './components/PayrollAnalyticsSection';
import { HelpTip } from '../../components/common/InfoTooltip';
import {
  Wallet,
  Play,
  FileText,
  Printer,
  CheckCircle2,
  Building2,
  Download,
  Upload,
  DollarSign,
  Search,
  Filter,
  Check,
  Send,
  X,
  Sliders,
  Plus,
  Trash2,
  RotateCcw,
  AlertCircle,
  Save,
  Info,
  Edit2,
  Lock,
  MailCheck,
  Layers,
  CheckSquare,
  Square
} from 'lucide-react';

export const PayrollPage: React.FC = () => {
  const {
    payrollRuns,
    payslips,
    payrollStructure,
    updatePayrollStructure,
    processPayrollMonth,
    finalizePayrollRun,
    reopenPayrollRun,
    markPayrollPaid,
    importPayrollCSV,
    updatePayslipComponents,
    bulkUpdatePayslipComponents,
    sendPayslipToEmployee,
    bulkSendPayslips,
    accountsLedger,
    activeCompany,
    activeRole,
    canPerform,
    employees
  } = useERP();

  const [activeTab, setActiveTab] = useState<'payroll' | 'history' | 'ledger' | 'structure'>('payroll');
  const [selectedPayslip, setSelectedPayslip] = useState<Payslip | null>(null);
  const [selectedMonth, setSelectedMonth] = useState('October 2026');
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [calendarMonthFilter, setCalendarMonthFilter] = useState<string>('All');

  // Monthly Pie Chart selected month (YYYY-MM), defaults to most recent payroll run month or current month
  const availableRunMonthKeys = React.useMemo(() => {
    const keys = payrollRuns
      .map(r => normalizePeriodToKey(r.monthYear))
      .filter((k): k is string => Boolean(k));
    return Array.from(new Set(keys)).sort().reverse();
  }, [payrollRuns]);

  const [chartMonthKey, setChartMonthKey] = useState<string>(() => {
    const latest = payrollRuns
      .map(r => normalizePeriodToKey(r.monthYear))
      .filter((k): k is string => Boolean(k))
      .sort()
      .reverse()[0];
    if (latest) return latest;
    const now = new Date();
    return formatMonthYearKey(now.getFullYear(), now.getMonth());
  });

  // Auto-switch the monthly pie chart whenever a newly processed payroll run becomes the latest period
  React.useEffect(() => {
    if (availableRunMonthKeys.length > 0 && !availableRunMonthKeys.includes(chartMonthKey)) {
      setChartMonthKey(availableRunMonthKeys[0]);
    }
  }, [availableRunMonthKeys]);

  // Individual & Bulk Payslip Editor Modal State
  const [editingPayslip, setEditingPayslip] = useState<Payslip | null>(null);
  const [selectedPayslipIds, setSelectedPayslipIds] = useState<number[]>([]);
  const [showBulkEditModal, setShowBulkEditModal] = useState(false);

  // Formula & Calculation Configuration Modal State
  const [showFormulaModal, setShowFormulaModal] = useState(false);
  const [showTaxFormulaModal, setShowTaxFormulaModal] = useState(false);
  const [formulaItems, setFormulaItems] = useState<PayrollCalculationItem[]>(() => payrollStructure?.items || []);
  const [isEditingInRunModal, setIsEditingInRunModal] = useState(false);
  const [saveFormulaForFuture, setSaveFormulaForFuture] = useState(true);

  // New item form state
  const [newItemName, setNewItemName] = useState('');
  const [newItemType, setNewItemType] = useState<'earning' | 'deduction'>('earning');
  const [newItemPct, setNewItemPct] = useState<number>(5);
  const [newItemBase, setNewItemBase] = useState<'basic' | 'gross'>('basic');

  React.useEffect(() => {
    if (payrollStructure?.items && payrollStructure.items.length > 0) {
      setFormulaItems(payrollStructure.items);
    }
  }, [payrollStructure]);

  const handleUpdateItemPct = (id: string, pct: number) => {
    setFormulaItems(prev => prev.map(item => item.id === id ? { ...item, percentage: Math.max(0, pct) } : item));
  };

  const handleToggleItemStatus = (id: string) => {
    setFormulaItems(prev => prev.map(item => item.id === id ? { ...item, isActive: !item.isActive } : item));
  };

  const handleRemoveFormulaItem = (id: string) => {
    setFormulaItems(prev => prev.filter(item => item.id !== id));
  };

  const handleAddFormulaItem = () => {
    if (!newItemName.trim() || isNaN(newItemPct) || newItemPct <= 0) return;
    const created: PayrollCalculationItem = {
      id: `item-${Date.now()}`,
      name: newItemName.trim(),
      category: newItemType,
      percentage: Number(newItemPct),
      basedOn: newItemBase,
      isActive: true,
      isSystem: false
    };
    const updated = [...formulaItems, created];
    setFormulaItems(updated);
    setNewItemName('');
    setNewItemPct(5);
  };

  const handleSaveFormula = () => {
    if (payrollStructure) {
      updatePayrollStructure({
        ...payrollStructure,
        items: formulaItems,
        updatedAt: new Date().toISOString().split('T')[0]
      });
    }
    setShowFormulaModal(false);
    setPayrollToast({ message: 'Payroll calculation formula and percentages saved for current & future runs.', type: 'success' });
  };

  // CSV Import Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [showConfirmRunModal, setShowConfirmRunModal] = useState(false);
  const [payrollToast, setPayrollToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [csvContent, setCsvContent] = useState(
`employee_code,payroll_month,basic_salary,allowances,deductions
EMP-001,2026-10,5000,600,1200
EMP-002,2026-10,4800,550,1100
EMP-003,2026-10,4200,500,950
EMP-004,2026-10,3800,450,850`
  );
  const [importError, setImportError] = useState('');

  const canRunPayroll =
    canPerform('payroll', 'create') ||
    ['Managing Director', 'Finance Manager', 'Accountant', 'Super Admin'].includes(activeRole);
  const canEditPayroll =
    canPerform('payroll', 'edit') ||
    canPerform('payroll', 'manage') ||
    canRunPayroll ||
    activeRole === 'HR Manager';
  const canApprovePayroll =
    canPerform('payroll', 'approve') ||
    canPerform('payroll', 'manage') ||
    ['Managing Director', 'Finance Manager', 'Super Admin'].includes(activeRole);

  const openPayslipEditor = (slip: Payslip) => {
    setEditingPayslip(slip);
  };

  const handleSaveEditedPayslip = (payload: {
    payslipId: number;
    basicSalary: number;
    itemBreakdown: PayslipItemBreakdown[];
    loanDeduction: number;
    notes: string;
  }) => {
    const res = updatePayslipComponents(payload.payslipId, {
      basicSalary: payload.basicSalary,
      itemBreakdown: payload.itemBreakdown,
      loanDeduction: payload.loanDeduction,
      recomputePercentageItems: false,
      notes: payload.notes
    });
    if (!res.success) {
      setPayrollToast({ message: res.error || 'Unable to update payslip components.', type: 'error' });
      return res;
    }
    if (selectedPayslip && res.payslip && selectedPayslip.id === res.payslip.id) {
      setSelectedPayslip(res.payslip);
    }
    setPayrollToast({
      message: `Updated payslip #${res.payslip?.id} for ${res.payslip?.employeeName}. Gross: ${activeCompany.currency}${res.payslip?.grossPay.toLocaleString()}, Net: ${activeCompany.currency}${res.payslip?.netPay.toLocaleString()}.`,
      type: 'success'
    });
    return res;
  };

  const handleApplyBulkPayslipEdit = (
    payslipIds: number[],
    operation: BulkPayslipUpdateOperation
  ) => {
    const res = bulkUpdatePayslipComponents(payslipIds, operation);
    if (!res.success) {
      setPayrollToast({ message: res.error || 'Bulk payslip edit failed.', type: 'error' });
      return res;
    }
    setSelectedPayslipIds([]);
    setPayrollToast({
      message: `Successfully bulk updated ${res.updatedCount} staff payslip(s). Nigerian PAYE tax and payroll run totals recalculated automatically.`,
      type: 'success'
    });
    return res;
  };

  const toggleSelectPayslip = (slipId: number) => {
    setSelectedPayslipIds(prev =>
      prev.includes(slipId) ? prev.filter(id => id !== slipId) : [...prev, slipId]
    );
  };

  const handleSendSinglePayslip = (slip: Payslip) => {
    const emp = employees.find(e => e.id === slip.employeeId || e.code.toLowerCase() === slip.employeeCode.toLowerCase());
    const res = sendPayslipToEmployee(slip.id, emp?.email);
    if (!res.success) {
      setPayrollToast({ message: res.error || 'Failed to send payslip.', type: 'error' });
      return;
    }
    if (selectedPayslip && res.payslip && selectedPayslip.id === res.payslip.id) {
      setSelectedPayslip(res.payslip);
    }
    setPayrollToast({
      message: `Payslip #${slip.id} sent directly to ${slip.employeeName}${emp?.email ? ` (${emp.email})` : ''}.`,
      type: 'success'
    });
  };

  const handleBulkSendRunPayslips = (runId: number) => {
    const res = bulkSendPayslips(runId);
    if (!res.success) {
      setPayrollToast({ message: res.error || 'Failed to send payslips.', type: 'error' });
      return;
    }
    const run = payrollRuns.find(r => r.id === runId);
    setPayrollToast({
      message: `Dispatched ${res.sentCount} payslip(s) directly to employees for ${run?.monthYear || `Run #${runId}`}.`,
      type: 'success'
    });
  };

  const handleRunPayroll = () => {
    setShowConfirmRunModal(true);
  };

  const handleConfirmRunPayroll = () => {
    if (saveFormulaForFuture && payrollStructure) {
      updatePayrollStructure({
        ...payrollStructure,
        items: formulaItems,
        updatedAt: new Date().toISOString().split('T')[0]
      });
    }
    processPayrollMonth(selectedMonth, formulaItems);
    const nextMonthKey = normalizePeriodToKey(selectedMonth);
    if (nextMonthKey) setChartMonthKey(nextMonthKey);
    setShowConfirmRunModal(false);
    setIsEditingInRunModal(false);
    setPayrollToast({
      message: `Draft payroll generated for ${selectedMonth}. Monthly pie chart switched to ${selectedMonth}.`,
      type: 'success'
    });
  };

  const handleImportCSVSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setImportError('');
    const res = importPayrollCSV(csvContent);
    if (res.success) {
      setShowImportModal(false);
      setPayrollToast({ message: `Payroll successfully imported for ${res.run?.monthYear} with ${res.run?.employeeCount} employees!`, type: 'success' });
    } else {
      setImportError(res.error || 'Failed to import payroll CSV.');
    }
  };

  const handleDownloadTemplate = () => {
    const template = 'employee_code,payroll_month,basic_salary,allowances,deductions\nEMP-001,2026-10,5000,600,1200\nEMP-002,2026-10,4500,500,1050\n';
    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'payroll_template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBankSchedule = (runId: number) => {
    const runSlips = payslips.filter(p => p.payrollRunId === runId);
    const headers = ['StaffCode', 'StaffName', 'Department', 'BankName', 'AccountNumber', 'AccountName', 'PFA', 'GrossPay', 'Deductions', 'NetSalary', 'DisbursementStatus'];
    const rows = runSlips.map(s => {
      const emp = employees.find(e => e.id === s.employeeId || e.code.toLowerCase() === s.employeeCode.toLowerCase());
      return [
        s.employeeCode,
        `"${s.employeeName}"`,
        `"${s.department}"`,
        `"${emp?.bankName || 'Zenith Bank PLC'}"`,
        `"${emp?.accountNumber || '1029384756'}"`,
        `"${emp?.accountName || emp?.name || s.employeeName}"`,
        `"${emp?.pfa || 'Civanta Pension Trust'}"`,
        s.grossPay,
        s.totalDeductions,
        s.netPay,
        'Direct Bank Transfer'
      ];
    });
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bank_payment_schedule_run_${runId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getPayslipMonth = (slip: Payslip) => {
    return payrollRuns.find(r => r.id === slip.payrollRunId)?.monthYear || selectedMonth || 'October 2026';
  };

  const escapeHtml = (value: unknown): string => {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  const generatePayslipPrintHtml = (slip: Payslip) => {
    const companyName = escapeHtml(activeCompany?.name || 'Civanta Construction & Civil Works Ltd');
    const rawLogo = (activeCompany?.logoPath || '').trim();
    const safeLogoSrc = /^(data:image\/|https?:\/\/|\/)/i.test(rawLogo) ? escapeHtml(rawLogo) : '';
    const currency = escapeHtml(activeCompany?.currency || '₦');
    const month = escapeHtml(getPayslipMonth(slip));
    const emp = employees.find(e => e.id === slip.employeeId || e.code.toLowerCase() === slip.employeeCode.toLowerCase());
    const breakdown = ensurePayslipBreakdown(slip);
    const earningsItems = breakdown.filter(b => b.category === 'earning');
    const deductionItems = breakdown.filter(b => b.category === 'deduction');

    const earningsRowsHtml = earningsItems
      .map(
        it => `<div class="row">
      <span style="color: #64748b;">${escapeHtml(it.name)}${it.percentage ? ` (${it.percentage}%)` : ''}:</span>
      <span style="font-weight: 600;">${currency} ${Number(it.amount || 0).toLocaleString()}</span>
    </div>`
      )
      .join('');

    const deductionRowsHtml = deductionItems
      .map(
        it => `<div class="row">
      <span style="color: #64748b;">${escapeHtml(it.name)}${it.percentage ? ` (${it.percentage}%)` : ''}:</span>
      <span style="font-weight: 600; color: #dc2626;">-${currency} ${Number(it.amount || 0).toLocaleString()}</span>
    </div>`
      )
      .join('');

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Payslip - ${escapeHtml(slip.employeeName)} (${month})</title>
  <style>
    @page { size: A4 portrait; margin: 12mm 15mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      padding: 24px;
      font-size: 13px;
      line-height: 1.4;
    }
    .header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }
    .company-title {
      font-size: 18px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.01em;
    }
    .sub-title {
      font-size: 11px;
      font-weight: 600;
      color: #64748b;
      margin-top: 2px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .voucher-pill {
      font-size: 11px;
      font-weight: 700;
      background: #f8fafc;
      color: #0f172a;
      border: 1px solid #e2e8f0;
      padding: 4px 10px;
      border-radius: 9999px;
    }
    .meta-table {
      width: 100%;
      margin-bottom: 16px;
      border-collapse: collapse;
    }
    .meta-table td {
      padding: 4px 0;
      font-size: 12px;
    }
    .meta-label {
      color: #64748b;
      width: 25%;
    }
    .meta-val {
      font-weight: 600;
      color: #0f172a;
      width: 25%;
    }
    .section-card {
      border-radius: 8px;
      padding: 12px 14px;
      margin-bottom: 12px;
    }
    .earnings-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }
    .deductions-card {
      background: #fef2f2;
      border: 1px solid #fecaca;
    }
    .net-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 16px;
      margin-bottom: 16px;
    }
    .card-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 8px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 3px 0;
      font-size: 12px;
    }
    .row.total {
      margin-top: 6px;
      padding-top: 6px;
      font-weight: 700;
      font-size: 12.5px;
    }
    .signatures-block {
      margin-top: 36px;
      padding-top: 18px;
      border-top: 1px dashed #94a3b8;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 36px;
    }
    .sig-line {
      border-bottom: 1.5px solid #0f172a;
      height: 38px;
      margin-bottom: 8px;
    }
    .sig-role {
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
    }
    .sig-meta {
      font-size: 10px;
      color: #64748b;
      margin-top: 4px;
    }
    .footer-note {
      text-align: center;
      font-size: 10px;
      color: #94a3b8;
      margin-top: 24px;
    }
  </style>
</head>
<body>
  <div class="header">
    <div style="display: flex; align-items: center; gap: 12px;">
      ${safeLogoSrc ? `<img src="${safeLogoSrc}" alt="${companyName} Logo" style="width: 44px; height: 44px; object-fit: contain; border-radius: 6px; border: 1px solid #e2e8f0; padding: 3px; background: #fff;" />` : ''}
      <div>
        <div class="company-title">${companyName}</div>
        <div class="sub-title">Official Monthly Salary Payslip • ${month}</div>
      </div>
    </div>
    <div class="voucher-pill">VOUCHER #${slip.id}</div>
  </div>

  <table class="meta-table">
    <tr>
      <td class="meta-label">Staff Name:</td>
      <td class="meta-val">${escapeHtml(slip.employeeName)}</td>
      <td class="meta-label">Department:</td>
      <td class="meta-val">${escapeHtml(slip.department)}</td>
    </tr>
    <tr>
      <td class="meta-label">Staff Code:</td>
      <td class="meta-val" style="font-family: monospace;">${escapeHtml(slip.employeeCode)}</td>
      <td class="meta-label">Pay Period:</td>
      <td class="meta-val">${month}</td>
    </tr>
  </table>

  <div class="section-card earnings-card">
    <div class="card-title" style="color: #2563eb;">Earnings & Allowances</div>
    <div class="row">
      <span style="color: #64748b;">Basic Salary:</span>
      <span style="font-weight: 600;">${currency} ${Number(slip.basicSalary || 0).toLocaleString()}</span>
    </div>
    ${earningsRowsHtml}
    <div class="row" style="border-top: 1px dashed #cbd5e1; margin-top: 4px; padding-top: 4px;">
      <span style="color: #475569; font-weight: 600;">Total Allowances / Earnings Components:</span>
      <span style="font-weight: 600; color: #0f172a;">${currency} ${Number(slip.allowances || 0).toLocaleString()}</span>
    </div>
    <div class="row total" style="border-top: 1px solid #e2e8f0;">
      <span>Total Gross Pay (Basic + Allowances):</span>
      <span>${currency} ${Number(slip.grossPay || 0).toLocaleString()}</span>
    </div>
  </div>

  <div class="section-card deductions-card">
    <div class="card-title" style="color: #dc2626;">Statutory & Payroll Deductions</div>
    ${deductionRowsHtml}
    ${slip.loanDeduction > 0 ? `
    <div class="row">
      <span style="color: #64748b;">Advance / Loan Recovery:</span>
      <span style="font-weight: 600; color: #dc2626;">-${currency} ${Number(slip.loanDeduction || 0).toLocaleString()}</span>
    </div>` : ''}
    <div class="row total" style="border-top: 1px solid #fecaca; color: #991b1b;">
      <span>Total Deductions:</span>
      <span>-${currency} ${Number(slip.totalDeductions || 0).toLocaleString()}</span>
    </div>
  </div>

  <div class="net-card">
    <span style="font-size: 13px; font-weight: 700; color: #0f172a; text-transform: uppercase;">Net Take-Home Pay:</span>
    <span style="font-size: 17px; font-weight: 800; font-family: monospace; color: #0f172a;">${currency} ${Number(slip.netPay || 0).toLocaleString()}</span>
  </div>
  ${slip.notes ? `
  <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; font-size: 12px;">
    <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #475569; margin-bottom: 3px;">Payroll Remarks / Adjustment Note</div>
    <div style="color: #0f172a;">${escapeHtml(slip.notes)}</div>
  </div>` : ''}

  <!-- Staff Bank Account & Remittance Details fetched from HR -->
  <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; margin-top: 12px; margin-bottom: 12px;">
    <div style="color: #334155; font-size: 10.5px; font-weight: 700; text-transform: uppercase; margin-bottom: 6px;">
      Direct Bank Disbursement & Remittance Particulars (HR Personnel Record)
    </div>
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; font-size: 12px;">
      <div><span style="color: #64748b;">Bank Institution:</span> <strong>${escapeHtml(emp?.bankName || 'Zenith Bank PLC')}</strong></div>
      <div><span style="color: #64748b;">NUBAN Account Number:</span> <strong style="font-family: monospace;">${escapeHtml(emp?.accountNumber || '1029384756')}</strong></div>
      <div><span style="color: #64748b;">Account Beneficiary:</span> <strong>${escapeHtml(emp?.accountName || emp?.name || slip.employeeName)}</strong></div>
      <div><span style="color: #64748b;">Pension Administrator (PFA):</span> <strong>${escapeHtml(emp?.pfa || 'Civanta Pension Trust')}</strong></div>
    </div>
  </div>

  <!-- Space for Payroll Officer and Head of Finance Signing (Printed Slip Only) -->
  <div class="signatures-block">
    <div>
      <div class="sig-line"></div>
      <div class="sig-role">Payroll Officer Signature</div>
      <div class="sig-meta">Name: _______________________________</div>
      <div class="sig-meta">Date: _______________________________</div>
    </div>
    <div>
      <div class="sig-line"></div>
      <div class="sig-role">Head of Finance Signing</div>
      <div class="sig-meta">Name: _______________________________</div>
      <div class="sig-meta">Date: _______________________________</div>
    </div>
  </div>

  <div class="footer-note">
    Corporate Electronic Payroll Voucher • Authorized by Corporate Finance & Accounts
  </div>
</body>
</html>`;
  };

  const handlePrintPayslip = () => {
    if (!selectedPayslip) return;

    setPayrollToast({
      message: `Preparing print voucher for ${selectedPayslip.employeeName}...`,
      type: 'success'
    });

    const printHtml = generatePayslipPrintHtml(selectedPayslip);

    // Try isolated hidden iframe print
    try {
      let printFrame = document.getElementById('payslip-isolated-frame') as HTMLIFrameElement | null;
      if (!printFrame) {
        printFrame = document.createElement('iframe');
        printFrame.id = 'payslip-isolated-frame';
        printFrame.style.position = 'fixed';
        printFrame.style.right = '0';
        printFrame.style.bottom = '0';
        printFrame.style.width = '0';
        printFrame.style.height = '0';
        printFrame.style.border = '0';
        document.body.appendChild(printFrame);
      }
      const frameDoc = printFrame.contentWindow?.document;
      if (frameDoc) {
        frameDoc.open();
        frameDoc.write(printHtml);
        frameDoc.close();
        setTimeout(() => {
          try {
            printFrame?.contentWindow?.focus();
            printFrame?.contentWindow?.print();
          } catch (iframeErr) {
            console.warn('Iframe print intercepted, falling back to window.print():', iframeErr);
            window.print();
          }
        }, 150);
        return;
      }
    } catch (e) {
      console.warn('Error setting up print iframe:', e);
    }

    // Direct fallback
    try {
      window.print();
    } catch (err) {
      console.warn('Direct window.print() failed:', err);
    }
  };

  const handleDownloadPayslipDocument = () => {
    if (!selectedPayslip) return;
    const printHtml = generatePayslipPrintHtml(selectedPayslip);
    const blob = new Blob([printHtml], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const month = getPayslipMonth(selectedPayslip);
    link.href = url;
    link.download = `Payslip_${selectedPayslip.employeeCode}_${month.replace(/\s+/g, '_')}.html`;
    link.click();
    URL.revokeObjectURL(url);
    setPayrollToast({
      message: `Payslip document downloaded for ${selectedPayslip.employeeName}. Open in any browser to print or save as PDF.`,
      type: 'success'
    });
  };

  const filteredPayslips = payslips.filter(s => {
    const matchesSearch =
      !searchTerm ||
      s.employeeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.employeeCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.department.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = deptFilter === 'All' || s.department === deptFilter;
    const parentRun = payrollRuns.find(r => r.id === s.payrollRunId);
    const slipMonthKey = normalizePeriodToKey(parentRun?.monthYear);
    const matchesCalendar =
      calendarMonthFilter === 'All' ||
      slipMonthKey === calendarMonthFilter ||
      parentRun?.monthYear === calendarMonthFilter;
    return matchesSearch && matchesDept && matchesCalendar;
  });

  const allFilteredSelected =
    filteredPayslips.length > 0 &&
    filteredPayslips.every(s => selectedPayslipIds.includes(s.id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredPayslips.map(s => s.id));
      setSelectedPayslipIds(prev => prev.filter(id => !filteredSet.has(id)));
    } else {
      const merged = new Set([...selectedPayslipIds, ...filteredPayslips.map(s => s.id)]);
      setSelectedPayslipIds(Array.from(merged));
    }
  };

  const selectedPayslipObjects = payslips.filter(s => selectedPayslipIds.includes(s.id));

  const getRunBadgeColor = (status: string) => {
    switch (status) {
      case 'Paid': return 'green';
      case 'Finalized': return 'blue';
      case 'Draft': return 'yellow';
      default: return 'gray';
    }
  };

  return (
    <Stack gap={6}>
      {payrollToast && (
        <Box p={3.5} borderRadius="10px" bg={payrollToast.type === 'error' ? '#fef2f2' : '#f0fdf4'} border={payrollToast.type === 'error' ? '1px solid #fecaca' : '1px solid #bbf7d0'} color={payrollToast.type === 'error' ? '#b91c1c' : '#166534'} fontSize="xs" display="flex" justifyContent="space-between" alignItems="center">
          <Text fontWeight="medium">{payrollToast.message}</Text>
          <Button size="xs" variant="ghost" onClick={() => setPayrollToast(null)}>Dismiss</Button>
        </Box>
      )}

      {/* Top Banner */}
      <Card.Root bg="white" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
        <Flex direction={{ base: 'column', md: 'row' }} justify="space-between" align={{ md: 'center' }} gap={4}>
          <Box>
            <Heading size="lg" color="#0f172a" fontWeight="bold" display="flex" alignItems="center" gap={1.5}>
              <span>Corporate Accounting & Monthly Payroll</span>
              <HelpTip
                title="Payroll & Statutory Engine"
                text="Calculate monthly gross pay, PAYE income tax, pension contributions, and automatic salary loan/advance deductions for active staff."
              />
            </Heading>
            <Text fontSize="sm" color="#64748b" mt={1}>
              Statutory tax withholdings (PAYE), pension contributions, loan deductions, CSV batch import, and electronic payslips.
            </Text>
          </Box>

          <Flex gap={2} align="center" wrap="wrap">
            <Button size="sm" variant="outline" onClick={() => setShowTaxFormulaModal(true)}>
              <Info size={14} /> Tax Formula
            </Button>
            <Flex align="center" gap={0.5}>
              <Button size="sm" variant="outline" onClick={handleDownloadTemplate}>
                <Download size={14} /> CSV Template
              </Button>
              <HelpTip text="Download a sample CSV spreadsheet template for bulk monthly payroll overrides or bonus uploads." />
            </Flex>
            {canRunPayroll && (
              <>
                <Flex align="center" gap={0.5}>
                  <Button size="sm" variant="outline" colorPalette="blue" onClick={() => setShowImportModal(true)}>
                    <Upload size={14} /> Import CSV
                  </Button>
                  <HelpTip text="Upload a populated CSV file to batch-process attendance bonuses, overtime, or custom deductions." />
                </Flex>
                <Flex gap={1} align="center">
                  <NativeSelect.Root size="sm" maxW="150px">
                    <NativeSelect.Field
                      aria-label="Payroll Month"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                    >
                      <option value="October 2026">October 2026</option>
                      <option value="November 2026">November 2026</option>
                      <option value="December 2026">December 2026</option>
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                  <Button size="sm" variant="outline" onClick={() => setShowFormulaModal(true)}>
                    <Sliders size={14} /> Formula & Rates
                  </Button>
                  <HelpTip text="Configure PAYE tax brackets, employee/employer pension percentages, and NHF deduction formulas." />
                  <Button size="sm" colorPalette="blue" onClick={handleRunPayroll} fontWeight="bold">
                    <Play size={14} fill="currentColor" /> Run Payroll
                  </Button>
                  <HelpTip text="Compute monthly payroll across active staff for the selected period and generate downloadable payslips." />
                </Flex>
              </>
            )}
          </Flex>
        </Flex>
      </Card.Root>

      {/* Tabs */}
      <Box overflowX="auto" borderBottom="2px solid #e2e8f0">
        <Flex gap={6} minW="max-content">
          <Box
            as="button"
            pb={3}
            fontSize="sm"
            fontWeight="bold"
            color={activeTab === 'payroll' ? '#2563eb' : '#64748b'}
            borderBottom={activeTab === 'payroll' ? '2px solid #2563eb' : 'none'}
            mb="-2px"
            cursor="pointer"
            onClick={() => setActiveTab('payroll')}
          >
            Payroll Runs &amp; Employee Payslips ({payrollRuns.length} Runs)
            <HelpTip text="View processed monthly payroll batches, monthly disbursement pie chart, bank schedules, and individual or bulk payslip editing." size={12} />
          </Box>
          <Box
            as="button"
            pb={3}
            fontSize="sm"
            fontWeight="bold"
            color={activeTab === 'history' ? '#2563eb' : '#64748b'}
            borderBottom={activeTab === 'history' ? '2px solid #2563eb' : 'none'}
            mb="-2px"
            cursor="pointer"
            onClick={() => setActiveTab('history')}
          >
            Summary &amp; History ({availableRunMonthKeys.length || payrollRuns.length} Months)
            <HelpTip text="Historical month-by-month summary of salaries, PAYE tax, pension, deductions, loan recoveries, and net disbursements." size={12} />
          </Box>
          <Box
            as="button"
            pb={3}
            fontSize="sm"
            fontWeight="bold"
            color={activeTab === 'ledger' ? '#2563eb' : '#64748b'}
            borderBottom={activeTab === 'ledger' ? '2px solid #2563eb' : 'none'}
            mb="-2px"
            cursor="pointer"
            onClick={() => setActiveTab('ledger')}
          >
            Chart of Accounts &amp; General Ledger ({accountsLedger.length})
            <HelpTip text="Double-entry corporate ledger accounts linked to salary disbursements, tax payables, and project expenses." size={12} />
          </Box>
          <Box
            as="button"
            pb={3}
            fontSize="sm"
            fontWeight="bold"
            color={activeTab === 'structure' ? '#2563eb' : '#64748b'}
            borderBottom={activeTab === 'structure' ? '2px solid #2563eb' : 'none'}
            mb="-2px"
            cursor="pointer"
            onClick={() => setActiveTab('structure')}
          >
            Statutory Structure &amp; Allowances
            <HelpTip text="Define housing, transport, hazard allowances, and statutory payroll deduction rules." size={12} />
          </Box>
        </Flex>
      </Box>

      {/* Tab: Payroll */}
      {activeTab === 'payroll' && (
        <Stack gap={6}>
          {/* Payroll Runs */}
          <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
            {payrollRuns.map((run) => {
              const runSlips = payslips.filter(p => p.payrollRunId === run.id);
              const sentCount = runSlips.filter(p => p.sentToPortal).length;
              const allSent = runSlips.length > 0 && sentCount === runSlips.length;

              return (
                <Card.Root key={run.id} bg="white" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
                  <Flex justify="space-between" align="center">
                    <Box>
                      <Heading size="md" color="#0f172a">{run.monthYear}</Heading>
                      <Text fontSize="11px" color="#94a3b8">
                        Processed on {run.processedDate}
                        {run.status === 'Draft' ? ' • Draft run' : ' • Individual payslip edits logged to audit'}
                      </Text>
                    </Box>
                    <Badge colorPalette={getRunBadgeColor(run.status)} size="sm">
                      {run.status.toUpperCase()}
                    </Badge>
                  </Flex>

                  <SimpleGrid columns={{ base: 1, sm: 3 }} gap={2} my={3} p={3} bg="#f1f5f9" borderRadius="10px" fontSize="xs">
                    <Box>
                      <Text color="#64748b">Total Gross Pay:</Text>
                      <Text fontWeight="bold" fontFamily="mono">{activeCompany.currency} {run.totalGross.toLocaleString()}</Text>
                    </Box>
                    <Box>
                      <Text color="#64748b">Total Deductions:</Text>
                      <Text fontWeight="bold" color="#dc2626" fontFamily="mono">-{activeCompany.currency} {run.totalDeductions.toLocaleString()}</Text>
                    </Box>
                    <Box>
                      <Text color="#64748b">Net Payable:</Text>
                      <Text fontWeight="bold" color="#0f172a" fontFamily="mono">{activeCompany.currency} {run.totalNet.toLocaleString()}</Text>
                    </Box>
                  </SimpleGrid>

                  <Flex justify="space-between" align="center" mt={2} pt={2} borderTop="1px solid #f1f5f9" fontSize="xs" wrap="wrap" gap={2}>
                    <Text color="#64748b">
                      {run.employeeCount} staff • <strong>{sentCount}/{runSlips.length}</strong> payslips sent
                    </Text>
                    <Flex gap={2} wrap="wrap">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => handleExportBankSchedule(run.id)}
                      >
                        <Download size={12} /> Bank Schedule
                      </Button>

                      {run.status === 'Draft' && canApprovePayroll && (
                        <Button
                          size="xs"
                          colorPalette="blue"
                          onClick={() => {
                            finalizePayrollRun(run.id);
                            setPayrollToast({ message: `Payroll run ${run.monthYear} finalized.`, type: 'success' });
                          }}
                          fontWeight="bold"
                        >
                          <Lock size={12} /> Finalize Run
                        </Button>
                      )}

                      {run.status === 'Finalized' && canApprovePayroll && (
                        <>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              reopenPayrollRun(run.id);
                              setPayrollToast({ message: `Payroll run ${run.monthYear} reopened to Draft.`, type: 'success' });
                            }}
                          >
                            <RotateCcw size={12} /> Reopen Draft
                          </Button>
                          <Button
                            size="xs"
                            colorPalette="blue"
                            onClick={() => {
                              markPayrollPaid(run.id);
                              setPayrollToast({ message: `Payroll run ${run.monthYear} marked as Paid.`, type: 'success' });
                            }}
                            fontWeight="bold"
                          >
                            <Check size={12} /> Mark Paid
                          </Button>
                        </>
                      )}

                      {canEditPayroll && runSlips.length > 0 && (
                        <Button
                          size="xs"
                          variant={allSent ? 'outline' : 'solid'}
                          colorPalette="blue"
                          onClick={() => handleBulkSendRunPayslips(run.id)}
                        >
                          <Send size={12} /> {allSent ? 'Re-send Payslips' : `Send Payslips (${sentCount}/${runSlips.length})`}
                        </Button>
                      )}
                    </Flex>
                  </Flex>
                </Card.Root>
              );
            })}
          </SimpleGrid>

          {/* Monthly Disbursements & Deductions Pie Chart Section (One Chart Per Month) */}
          <MonthlyPayrollPieCard
            payrollRuns={payrollRuns}
            payslips={payslips}
            currency={activeCompany.currency}
            selectedMonthKey={chartMonthKey}
            onChangeMonthKey={setChartMonthKey}
            onOpenHistoryTab={() => setActiveTab('history')}
          />

          {/* Payslips Table Header & Filters */}
          <Card.Root bg="white" borderRadius="16px" border="1px solid #e2e8f0" overflow="visible">
            <Box p={4} borderBottom="1px solid #f1f5f9">
              <Flex direction={{ base: 'column', md: 'row' }} justify="space-between" align={{ md: 'center' }} gap={3}>
                <Box>
                  <Heading size="sm" color="#0f172a">Individual Staff Payslips ({filteredPayslips.length})</Heading>
                  <Text fontSize="11px" color="#64748b">
                    Edit single payslips or select 2+ payslips using checkboxes for bulk updates. Nigerian PITA PAYE tax recalculates automatically.
                  </Text>
                </Box>

                <Flex gap={2} align="center" wrap="wrap">
                  <Box position="relative" minW="190px">
                    <Input
                      size="xs"
                      placeholder="Search employee..."
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      pl={7}
                    />
                    <Box position="absolute" left={2} top="50%" transform="translateY(-50%)" color="#94a3b8">
                      <Search size={12} />
                    </Box>
                  </Box>

                  {/* Calendar Month Filter (replaces All Pay Periods dropdown) */}
                  <MonthCalendarFilter
                    value={calendarMonthFilter}
                    onChange={(nextMonth) => {
                      setCalendarMonthFilter(nextMonth);
                      if (nextMonth !== 'All') {
                        setChartMonthKey(nextMonth);
                      }
                    }}
                    highlightedMonthKeys={availableRunMonthKeys}
                    allowAll={true}
                    allLabel="All Pay Periods"
                    size="xs"
                    align="right"
                  />

                  <NativeSelect.Root size="xs" minW="145px">
                    <NativeSelect.Field
                      value={deptFilter}
                      onChange={e => setDeptFilter(e.target.value)}
                    >
                      <option value="All">All Departments</option>
                      {Array.from(new Set(payslips.map(s => s.department))).map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </NativeSelect.Field>
                  </NativeSelect.Root>
                </Flex>
              </Flex>

              {/* Bulk Selection Toolbar */}
              {canEditPayroll && selectedPayslipIds.length > 0 && (
                <Flex
                  mt={3}
                  px={3.5}
                  py={2.5}
                  bg="#eff6ff"
                  border="1px solid #bfdbfe"
                  borderRadius="10px"
                  justify="space-between"
                  align="center"
                  wrap="wrap"
                  gap={2}
                >
                  <Flex align="center" gap={2}>
                    <Layers size={15} color="#2563eb" />
                    <Text fontSize="xs" fontWeight="bold" color="#1e3a8a">
                      {selectedPayslipIds.length} payslip{selectedPayslipIds.length === 1 ? '' : 's'} selected
                    </Text>
                    {selectedPayslipIds.length < 2 && (
                      <Text fontSize="11px" color="#475569">
                        (Select 2 or more payslips for multi-staff bulk editing)
                      </Text>
                    )}
                  </Flex>
                  <Flex gap={2}>
                    <Button
                      size="xs"
                      variant="outline"
                      bg="white"
                      onClick={() => setSelectedPayslipIds([])}
                    >
                      Clear Selection
                    </Button>
                    <Button
                      size="xs"
                      bg="#2563eb"
                      color="white"
                      _hover={{ bg: '#1d4ed8' }}
                      fontWeight="bold"
                      onClick={() => setShowBulkEditModal(true)}
                    >
                      <Layers size={12} /> Bulk Edit Selected ({selectedPayslipIds.length})
                    </Button>
                  </Flex>
                </Flex>
              )}
            </Box>

            <Box overflowX="auto" w="100%">
              <Table.Root size="sm" striped minW="980px">
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    {canEditPayroll && (
                      <Table.ColumnHeader w="38px" px={3}>
                        <Box
                          as="button"
                          display="flex"
                          alignItems="center"
                          color={allFilteredSelected ? '#2563eb' : '#64748b'}
                          cursor="pointer"
                          onClick={toggleSelectAllFiltered}
                          title={allFilteredSelected ? 'Deselect all visible payslips' : 'Select all visible payslips for bulk edit'}
                          aria-label="Select all payslips"
                        >
                          {allFilteredSelected ? <CheckSquare size={15} /> : <Square size={15} />}
                        </Box>
                      </Table.ColumnHeader>
                    )}
                    <Table.ColumnHeader color="#64748b" fontWeight="bold">Employee</Table.ColumnHeader>
                    <Table.ColumnHeader color="#64748b" fontWeight="bold">Period / Status</Table.ColumnHeader>
                    <Table.ColumnHeader color="#64748b" fontWeight="bold" textAlign="right">Basic Salary</Table.ColumnHeader>
                    <Table.ColumnHeader color="#64748b" fontWeight="bold" textAlign="right">Allowances</Table.ColumnHeader>
                    <Table.ColumnHeader color="#64748b" fontWeight="bold" textAlign="right">Gross Pay</Table.ColumnHeader>
                    <Table.ColumnHeader color="#64748b" fontWeight="bold" textAlign="right">Total Deductions</Table.ColumnHeader>
                    <Table.ColumnHeader color="#64748b" fontWeight="bold" textAlign="right">Net Salary</Table.ColumnHeader>
                    <Table.ColumnHeader color="#64748b" fontWeight="bold">Delivery</Table.ColumnHeader>
                    <Table.ColumnHeader color="#64748b" fontWeight="bold" textAlign="right">Actions</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {filteredPayslips.length === 0 ? (
                    <Table.Row>
                      <Table.Cell colSpan={canEditPayroll ? 10 : 9} textAlign="center" py={8} color="#94a3b8">
                        No payslips match your calendar or search filter.
                      </Table.Cell>
                    </Table.Row>
                  ) : (
                    filteredPayslips.map((slip) => {
                      const parentRun = payrollRuns.find(r => r.id === slip.payrollRunId);
                      const isChecked = selectedPayslipIds.includes(slip.id);
                      return (
                        <Table.Row key={slip.id} bg={isChecked ? '#eff6ff' : undefined}>
                          {canEditPayroll && (
                            <Table.Cell px={3}>
                              <Box
                                as="button"
                                display="flex"
                                alignItems="center"
                                color={isChecked ? '#2563eb' : '#94a3b8'}
                                cursor="pointer"
                                onClick={() => toggleSelectPayslip(slip.id)}
                                aria-label={`Select payslip for ${slip.employeeName}`}
                              >
                                {isChecked ? <CheckSquare size={15} /> : <Square size={15} />}
                              </Box>
                            </Table.Cell>
                          )}
                          <Table.Cell>
                            <Flex align="center" gap={1.5}>
                              <Text fontWeight="bold" color="#0f172a">{slip.employeeName}</Text>
                              {slip.lastEditedAt && (
                                <Badge size="xs" colorPalette="blue" variant="outline" title={`Edited ${new Date(slip.lastEditedAt).toLocaleString()}`}>
                                  Edited
                                </Badge>
                              )}
                            </Flex>
                            <Text fontSize="10px" color="#64748b">{slip.employeeCode} • {slip.department}</Text>
                          </Table.Cell>
                          <Table.Cell>
                            <Text fontSize="xs" fontWeight="semibold" color="#334155">{parentRun?.monthYear || '—'}</Text>
                            <Badge size="xs" colorPalette={getRunBadgeColor(parentRun?.status || 'Draft')}>
                              {parentRun?.status || 'Draft'}
                            </Badge>
                          </Table.Cell>
                          <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono">
                            {activeCompany.currency} {slip.basicSalary.toLocaleString()}
                          </Table.Cell>
                          <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" color="#0f172a">
                            +{activeCompany.currency} {slip.allowances.toLocaleString()}
                          </Table.Cell>
                          <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" fontWeight="bold" color="#1e40af">
                            {activeCompany.currency} {slip.grossPay.toLocaleString()}
                          </Table.Cell>
                          <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" color="#dc2626">
                            -{activeCompany.currency} {slip.totalDeductions.toLocaleString()}
                          </Table.Cell>
                          <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" fontWeight="bold" color="#0f172a">
                            {activeCompany.currency} {slip.netPay.toLocaleString()}
                          </Table.Cell>
                          <Table.Cell>
                            {slip.sentToPortal ? (
                              <Box>
                                <Badge size="xs" colorPalette="green" variant="subtle">
                                  <MailCheck size={10} style={{ display: 'inline', marginRight: 3 }} />
                                  Sent
                                </Badge>
                                {slip.sentAt && (
                                  <Text fontSize="9px" color="#64748b" mt={0.5}>
                                    {new Date(slip.sentAt).toLocaleDateString()}
                                  </Text>
                                )}
                              </Box>
                            ) : (
                              <Badge size="xs" colorPalette="gray" variant="outline">Not Sent</Badge>
                            )}
                          </Table.Cell>
                          <Table.Cell textAlign="right">
                            <Flex justify="flex-end" gap={1.5}>
                              {canEditPayroll && (
                                <Button
                                  size="xs"
                                  colorPalette="blue"
                                  variant="outline"
                                  onClick={() => openPayslipEditor(slip)}
                                  title="Edit individual payslip salary, allowances, deductions & notes"
                                >
                                  <Edit2 size={11} /> Edit
                                </Button>
                              )}
                              <Button size="xs" colorPalette="blue" variant="subtle" onClick={() => setSelectedPayslip(slip)}>
                                <FileText size={11} /> Slip
                              </Button>
                              {canEditPayroll && (
                                <Button
                                  size="xs"
                                  colorPalette="blue"
                                  variant={slip.sentToPortal ? 'outline' : 'solid'}
                                  onClick={() => handleSendSinglePayslip(slip)}
                                  title="Send payslip directly to employee"
                                >
                                  <Send size={11} /> {slip.sentToPortal ? 'Resend' : 'Send'}
                                </Button>
                              )}
                            </Flex>
                          </Table.Cell>
                        </Table.Row>
                      );
                    })
                  )}
                </Table.Body>
              </Table.Root>
            </Box>
          </Card.Root>
        </Stack>
      )}

      {/* Tab: Payroll History & Disbursement Summary */}
      {activeTab === 'history' && (
        <PayrollHistorySummaryTab
          payrollRuns={payrollRuns}
          payslips={payslips}
          currency={activeCompany.currency}
          onInspectMonthChart={(monthKey) => {
            setChartMonthKey(monthKey);
            setCalendarMonthFilter(monthKey);
            setActiveTab('payroll');
          }}
        />
      )}

      {/* Tab: Chart of Accounts */}
      {activeTab === 'ledger' && (
        <Card.Root bg="white" borderRadius="16px" border="1px solid #e2e8f0" overflow="hidden">
          <Box overflowX="auto">
            <Table.Root size="sm" striped minW="600px">
              <Table.Header bg="#f8fafc">
                <Table.Row>
                  <Table.ColumnHeader color="#64748b" fontWeight="bold">Account Code</Table.ColumnHeader>
                  <Table.ColumnHeader color="#64748b" fontWeight="bold">Account Title</Table.ColumnHeader>
                  <Table.ColumnHeader color="#64748b" fontWeight="bold">Classification</Table.ColumnHeader>
                  <Table.ColumnHeader color="#64748b" fontWeight="bold" textAlign="right">Current Balance</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {accountsLedger.map((acc) => (
                  <Table.Row key={acc.id}>
                    <Table.Cell fontFamily="mono" fontWeight="bold" fontSize="xs">{acc.accountCode}</Table.Cell>
                    <Table.Cell fontWeight="bold" color="#0f172a">{acc.name}</Table.Cell>
                    <Table.Cell>
                      <Badge size="xs" colorPalette={acc.type === 'Asset' ? 'green' : acc.type === 'Liability' ? 'red' : 'blue'}>
                        {acc.type}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontWeight="bold" fontSize="xs">
                      {activeCompany.currency} {acc.balance.toLocaleString()}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>
        </Card.Root>
      )}

      {/* Tab: Statutory Structure & Allowances */}
      {activeTab === 'structure' && <PayrollStructureTab />}

      {/* Modal: View Official Payslip */}
      {selectedPayslip && (() => {
        const slipBreakdown = ensurePayslipBreakdown(selectedPayslip);
        const earningComponents = slipBreakdown.filter(b => b.category === 'earning');
        const deductionComponents = slipBreakdown.filter(b => b.category === 'deduction');

        return (
          <Box
            id="printable-payslip-portal"
            className="payslip-modal-backdrop"
            position="fixed"
            inset="0"
            zIndex="1400"
            bg="rgba(15, 23, 42, 0.65)"
            display="flex"
            alignItems="center"
            justifyContent="center"
            p={{ base: 2, sm: 4 }}
          >
            <Box className="payslip-print-card" bg="white" borderRadius="16px" maxW="580px" w="100%" p={{ base: 4, sm: 6 }} border="1px solid #e2e8f0" boxShadow="2xl" maxH="90vh" overflowY="auto">
              <Flex justify="space-between" align="center" borderBottom="2px solid #0f172a" pb={3} mb={4}>
                <Box>
                  <Heading size="md" color="#0f172a">{activeCompany.name}</Heading>
                  <Text fontSize="xs" color="#64748b">OFFICIAL MONTHLY SALARY PAYSLIP • {getPayslipMonth(selectedPayslip)}</Text>
                </Box>
                <Badge colorPalette="green" size="md">VOUCHER #{selectedPayslip.id}</Badge>
              </Flex>

              <Stack gap={3} fontSize="xs">
                <Flex justify="space-between">
                  <Text color="#64748b">Staff Name:</Text>
                  <Text fontWeight="bold" color="#0f172a">{selectedPayslip.employeeName}</Text>
                </Flex>
                <Flex justify="space-between">
                  <Text color="#64748b">Employee Code:</Text>
                  <Text fontFamily="mono" fontWeight="bold">{selectedPayslip.employeeCode}</Text>
                </Flex>
                <Flex justify="space-between">
                  <Text color="#64748b">Department:</Text>
                  <Text fontWeight="semibold">{selectedPayslip.department}</Text>
                </Flex>
                <Flex justify="space-between">
                  <Text color="#64748b">Delivery Status:</Text>
                  <Badge colorPalette={selectedPayslip.sentToPortal ? 'green' : 'gray'} size="xs">
                    {selectedPayslip.sentToPortal
                      ? `Sent to Employee${selectedPayslip.deliveryEmail ? ` (${selectedPayslip.deliveryEmail})` : ''}`
                      : 'Not Yet Sent'}
                  </Badge>
                </Flex>

                <Box my={2} p={3} bg="#f1f5f9" borderRadius="8px" border="1px solid #e2e8f0">
                  <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#2563eb" mb={2}>
                    Earnings &amp; Allowances
                  </Text>
                  <Flex justify="space-between" py={0.5}>
                    <Text color="#64748b">Basic Salary:</Text>
                    <Text fontWeight="semibold" fontFamily="mono">{activeCompany.currency} {selectedPayslip.basicSalary.toLocaleString()}</Text>
                  </Flex>
                  {earningComponents.map((comp, idx) => (
                    <Flex key={`${comp.name}-${idx}`} justify="space-between" py={0.5}>
                      <Text color="#64748b">
                        {comp.name}{comp.percentage ? ` (${comp.percentage}%)` : ''}:
                      </Text>
                      <Text fontWeight="semibold" fontFamily="mono">{activeCompany.currency} {Number(comp.amount || 0).toLocaleString()}</Text>
                    </Flex>
                  ))}
                  <Flex justify="space-between" py={0.5} borderTop="1px dashed #cbd5e1" mt={1} pt={1}>
                    <Text color="#475569" fontWeight="semibold">Total Allowances / Components:</Text>
                    <Text fontWeight="semibold" color="#0f172a" fontFamily="mono">{activeCompany.currency} {selectedPayslip.allowances.toLocaleString()}</Text>
                  </Flex>
                  <Flex justify="space-between" py={1} borderTop="1px solid #e2e8f0" mt={1}>
                    <Text fontWeight="bold">Total Gross Pay (Basic + Allowances):</Text>
                    <Text fontWeight="bold" fontFamily="mono">{activeCompany.currency} {selectedPayslip.grossPay.toLocaleString()}</Text>
                  </Flex>
                </Box>

                <Box my={1} p={3} bg="#fef2f2" borderRadius="8px" border="1px solid #fecaca">
                  <Text fontSize="11px" fontWeight="bold" textTransform="uppercase" color="#dc2626" mb={2}>
                    Statutory &amp; Other Deductions
                  </Text>
                  {deductionComponents.map((comp, idx) => (
                    <Flex key={`${comp.name}-${idx}`} justify="space-between" py={0.5}>
                      <Text color="#64748b">
                        {comp.name}{comp.percentage ? ` (${comp.percentage}%)` : ''}:
                      </Text>
                      <Text fontWeight="semibold" color="#dc2626" fontFamily="mono">
                        -{activeCompany.currency} {Number(comp.amount || 0).toLocaleString()}
                      </Text>
                    </Flex>
                  ))}
                  {selectedPayslip.loanDeduction > 0 && (
                    <Flex justify="space-between" py={0.5}>
                      <Text color="#64748b">Advance / Loan Recovery:</Text>
                      <Text fontWeight="semibold" color="#dc2626" fontFamily="mono">
                        -{activeCompany.currency} {selectedPayslip.loanDeduction.toLocaleString()}
                      </Text>
                    </Flex>
                  )}
                  <Flex justify="space-between" py={1} borderTop="1px solid #fecaca" mt={1}>
                    <Text fontWeight="bold" color="#991b1b">Total Deductions:</Text>
                    <Text fontWeight="bold" color="#991b1b" fontFamily="mono">-{activeCompany.currency} {selectedPayslip.totalDeductions.toLocaleString()}</Text>
                  </Flex>
                </Box>

                <Flex justify="space-between" p={3} bg="#f1f5f9" borderRadius="8px" border="1px solid #e2e8f0" align="center">
                  <Text fontWeight="bold" color="#0f172a" fontSize="sm">NET TAKE-HOME PAY:</Text>
                  <Text fontWeight="bold" color="#0f172a" fontSize="md" fontFamily="mono">
                    {activeCompany.currency} {selectedPayslip.netPay.toLocaleString()}
                  </Text>
                </Flex>

                {selectedPayslip.notes && (
                  <Box p={3} bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0">
                    <Text fontSize="10px" fontWeight="bold" textTransform="uppercase" color="#475569" mb={1}>
                      Payroll Remarks / Adjustment Note
                    </Text>
                    <Text fontSize="xs" color="#0f172a">{selectedPayslip.notes}</Text>
                  </Box>
                )}

                {/* Staff Bank Account & Remittance Details from HR */}
                {(() => {
                  const emp = employees.find(e => e.id === selectedPayslip.employeeId || e.code.toLowerCase() === selectedPayslip.employeeCode.toLowerCase());
                  return (
                    <Box p={3} bg="#f1f5f9" borderRadius="8px" border="1px solid #e2e8f0">
                      <Text fontSize="10px" fontWeight="bold" textTransform="uppercase" color="#475569" mb={1.5}>
                        Bank Account &amp; Remittance Details (HR Personnel Record)
                      </Text>
                      <SimpleGrid columns={{ base: 1, sm: 2 }} gap={2}>
                        <Flex justify="space-between">
                          <Text color="#64748b">Bank Institution:</Text>
                          <Text fontWeight="semibold" color="#0f172a">{emp?.bankName || 'Zenith Bank PLC'}</Text>
                        </Flex>
                        <Flex justify="space-between">
                          <Text color="#64748b">NUBAN Account #:</Text>
                          <Text fontFamily="mono" fontWeight="bold" color="#0f172a">{emp?.accountNumber || '1029384756'}</Text>
                        </Flex>
                        <Flex justify="space-between">
                          <Text color="#64748b">Beneficiary Name:</Text>
                          <Text fontWeight="medium">{emp?.accountName || emp?.name || selectedPayslip.employeeName}</Text>
                        </Flex>
                        <Flex justify="space-between">
                          <Text color="#64748b">Pension PFA:</Text>
                          <Text fontWeight="medium">{emp?.pfa || 'Civanta Pension Trust'}</Text>
                        </Flex>
                      </SimpleGrid>
                    </Box>
                  );
                })()}
              </Stack>

              {/* Space for Payroll Officer & Head of Finance signing - designated to show on printed slip */}
              <Box className="print-only" mt={8} pt={4} borderTop="1px dashed #94a3b8">
                <SimpleGrid columns={2} gap={8} pt={2}>
                  <Box>
                    <Box borderBottom="1.5px solid #0f172a" h="38px" mb={2} />
                    <Text fontSize="xs" fontWeight="bold" color="#0f172a">Payroll Officer Signature</Text>
                    <Text fontSize="10px" color="#64748b" mt={1}>Name: _______________________________</Text>
                    <Text fontSize="10px" color="#64748b" mt={0.5}>Date: _______________________________</Text>
                  </Box>
                  <Box>
                    <Box borderBottom="1.5px solid #0f172a" h="38px" mb={2} />
                    <Text fontSize="xs" fontWeight="bold" color="#0f172a">Head of Finance Signing</Text>
                    <Text fontSize="10px" color="#64748b" mt={1}>Name: _______________________________</Text>
                    <Text fontSize="10px" color="#64748b" mt={0.5}>Date: _______________________________</Text>
                  </Box>
                </SimpleGrid>
                <Text fontSize="9px" color="#94a3b8" textAlign="center" mt={4}>
                  Corporate Electronic Payroll Voucher • Authorized by Corporate Finance &amp; Accounts
                </Text>
              </Box>

              <Flex justify="space-between" align="center" gap={2} mt={5} wrap="wrap" className="no-print">
                <Flex gap={1.5}>
                  <Button size="xs" variant="ghost" onClick={handleDownloadPayslipDocument}>
                    <Download size={13} /> Download
                  </Button>
                  {canEditPayroll && (
                    <Button
                      size="xs"
                      variant="outline"
                      colorPalette="blue"
                      onClick={() => openPayslipEditor(selectedPayslip)}
                    >
                      <Edit2 size={13} /> Edit Payslip
                    </Button>
                  )}
                </Flex>
                <Flex gap={2}>
                  {canEditPayroll && (
                    <Button
                      size="xs"
                      colorPalette="blue"
                      onClick={() => handleSendSinglePayslip(selectedPayslip)}
                    >
                      <Send size={13} /> {selectedPayslip.sentToPortal ? 'Resend to Employee' : 'Send to Employee'}
                    </Button>
                  )}
                  <Button size="xs" colorPalette="blue" onClick={handlePrintPayslip}>
                    <Printer size={13} /> Print
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => setSelectedPayslip(null)}>
                    Close
                  </Button>
                </Flex>
              </Flex>
            </Box>
          </Box>
        );
      })()}

      {/* Modal: Edit Individual Payslip */}
      <PayslipEditorModal
        payslip={editingPayslip}
        parentRun={editingPayslip ? payrollRuns.find(r => r.id === editingPayslip.payrollRunId) : null}
        currency={activeCompany.currency}
        structureItems={payrollStructure?.items || []}
        onClose={() => setEditingPayslip(null)}
        onSave={handleSaveEditedPayslip}
      />

      {/* Modal: Bulk Edit Multiple Payslips */}
      <BulkPayslipEditModal
        isOpen={showBulkEditModal}
        selectedPayslips={selectedPayslipObjects}
        payrollRuns={payrollRuns}
        currency={activeCompany.currency}
        structureItems={payrollStructure?.items || []}
        onClose={() => setShowBulkEditModal(false)}
        onApply={handleApplyBulkPayslipEdit}
      />

      {/* CSV Import Modal */}
      {showImportModal && (
        <Box
          position="fixed"
          inset="0"
          zIndex="1400"
          bg="rgba(15, 23, 42, 0.65)"
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW="600px" w="100%" p={{ base: 4, sm: 6 }} border="1px solid #e2e8f0" boxShadow="2xl" maxH="90vh" overflowY="auto">
            <Flex justify="space-between" align="center" mb={2}>
              <Heading size="md" color="#0f172a">
                Import Monthly Payroll CSV
              </Heading>
              <Button size="xs" variant="ghost" onClick={() => setShowImportModal(false)}>
                <X size={16} />
              </Button>
            </Flex>
            <Text fontSize="xs" color="#64748b" mb={3}>
              Format: <code>employee_code,payroll_month,basic_salary,allowances,deductions</code> (matching original PHP ERP schema & payroll_template.csv).
            </Text>

            {importError && (
              <Box p={3} mb={3} bg="#fef2f2" border="1px solid #fecaca" borderRadius="8px" color="#991b1b" fontSize="xs" fontWeight="semibold">
                {importError}
              </Box>
            )}

            <form onSubmit={handleImportCSVSubmit}>
              <Textarea
                rows={8}
                value={csvContent}
                onChange={e => setCsvContent(e.target.value)}
                fontFamily="mono"
                fontSize="xs"
                mb={4}
                required
              />

              <Flex justify="space-between" align="center" direction={{ base: 'column', sm: 'row' }} gap={3}>
                <Button size="xs" variant="outline" onClick={handleDownloadTemplate} w={{ base: '100%', sm: 'auto' }}>
                  <Download size={12} /> Download Template
                </Button>
                <Flex gap={2} w={{ base: '100%', sm: 'auto' }} justify={{ base: 'flex-end', sm: 'flex-end' }}>
                  <Button size="sm" variant="outline" onClick={() => setShowImportModal(false)}>
                    Cancel
                  </Button>
                  <Button size="sm" colorPalette="blue" type="submit" fontWeight="bold">
                    Process & Import
                  </Button>
                </Flex>
              </Flex>
            </form>
          </Box>
        </Box>
      )}
      {/* Automated Payroll Run Confirmation Modal */}
      {showConfirmRunModal && (
        <Box
          position="fixed"
          inset="0"
          zIndex="1450"
          bg="rgba(15, 23, 42, 0.65)"
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW={isEditingInRunModal ? "680px" : "480px"} w="100%" p={{ base: 4, sm: 6 }} border="1px solid #e2e8f0" boxShadow="2xl" maxH="90vh" overflowY="auto">
            <Flex justify="space-between" align="center" mb={2}>
              <Heading size="md" color="#0f172a">Run Monthly Payroll</Heading>
              <Badge colorPalette="green" size="sm">{selectedMonth}</Badge>
            </Flex>
            <Text fontSize="xs" color="#64748b" mb={3}>
              Calculates wages, allowances, statutory PAYE tax, pension, and creates payslips for all active personnel.
            </Text>

            {/* Active Formula Summary */}
            <Box p={3} mb={3} bg="#f1f5f9" borderRadius="10px" border="1px solid #e2e8f0">
              <Flex justify="space-between" align="center" mb={1.5}>
                <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                  Active Calculation Formula ({formulaItems.filter(i => i.isActive).length} Components)
                </Text>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => setIsEditingInRunModal(!isEditingInRunModal)}
                >
                  <Sliders size={12} /> {isEditingInRunModal ? 'Collapse Rates' : 'Edit Rates & Items'}
                </Button>
              </Flex>

              {!isEditingInRunModal ? (
                <Stack gap={1.5} fontSize="xs">
                  <Flex wrap="wrap" gap={1.5} pt={1}>
                    {formulaItems.filter(i => i.isActive).map(item => (
                      <Badge
                        key={item.id}
                        colorPalette={item.category === 'earning' ? 'green' : 'red'}
                        size="xs"
                        px={1.5}
                        py={0.5}
                      >
                        {item.name}: {item.percentage}% ({item.basedOn === 'gross' ? 'Gross' : 'Basic'})
                      </Badge>
                    ))}
                  </Flex>
                  <Text fontSize="10px" color="#94a3b8" mt={1}>
                    Calculation uses saved persistent formula. Click "Edit Rates & Items" if adjustments are needed.
                  </Text>
                </Stack>
              ) : (
                <Stack gap={2.5} pt={2}>
                  <Box overflowX="auto">
                    <Table.Root size="sm" striped>
                      <Table.Header>
                        <Table.Row>
                          <Table.ColumnHeader fontSize="10px">Item Name</Table.ColumnHeader>
                          <Table.ColumnHeader fontSize="10px">Type</Table.ColumnHeader>
                          <Table.ColumnHeader fontSize="10px">Rate (%)</Table.ColumnHeader>
                          <Table.ColumnHeader fontSize="10px">Active</Table.ColumnHeader>
                          <Table.ColumnHeader textAlign="right" fontSize="10px">Remove</Table.ColumnHeader>
                        </Table.Row>
                      </Table.Header>
                      <Table.Body>
                        {formulaItems.map(item => (
                          <Table.Row key={item.id}>
                            <Table.Cell fontSize="xs" fontWeight="medium">{item.name}</Table.Cell>
                            <Table.Cell>
                              <Badge size="xs" colorPalette={item.category === 'earning' ? 'green' : 'red'}>
                                {item.category === 'earning' ? '+' : '-'} {item.category}
                              </Badge>
                            </Table.Cell>
                            <Table.Cell>
                              <Input
                                size="xs"
                                type="number"
                                step="0.1"
                                min={0}
                                max={100}
                                w="70px"
                                value={item.percentage}
                                onChange={(e) => handleUpdateItemPct(item.id, Number(e.target.value))}
                              />
                            </Table.Cell>
                            <Table.Cell>
                              <Button
                                size="xs"
                                variant={item.isActive ? 'solid' : 'outline'}
                                colorPalette={item.isActive ? 'green' : 'gray'}
                                onClick={() => handleToggleItemStatus(item.id)}
                              >
                                {item.isActive ? 'Active' : 'Off'}
                              </Button>
                            </Table.Cell>
                            <Table.Cell textAlign="right">
                              {!item.isSystem && (
                                <Button size="xs" variant="ghost" colorPalette="red" onClick={() => handleRemoveFormulaItem(item.id)}>
                                  <Trash2 size={12} />
                                </Button>
                              )}
                            </Table.Cell>
                          </Table.Row>
                        ))}
                      </Table.Body>
                    </Table.Root>
                  </Box>

                  {/* Quick Add Row */}
                  <Flex gap={2} align="center" wrap="wrap" p={2} bg="white" borderRadius="8px" border="1px solid #e2e8f0">
                    <Input
                      size="xs"
                      placeholder="New allowance / deduction name"
                      value={newItemName}
                      onChange={e => setNewItemName(e.target.value)}
                      flex="2"
                      minW="140px"
                    />
                    <NativeSelect.Root size="xs" w="100px">
                      <NativeSelect.Field value={newItemType} onChange={e => setNewItemType(e.target.value as any)}>
                        <option value="earning">Allowance (+)</option>
                        <option value="deduction">Deduction (-)</option>
                      </NativeSelect.Field>
                    </NativeSelect.Root>
                    <Input
                      size="xs"
                      type="number"
                      step="0.5"
                      placeholder="Rate %"
                      value={newItemPct}
                      onChange={e => setNewItemPct(Number(e.target.value))}
                      w="70px"
                    />
                    <Button size="xs" colorPalette="blue" onClick={handleAddFormulaItem}>
                      <Plus size={12} /> Add
                    </Button>
                  </Flex>
                </Stack>
              )}
            </Box>

            {isEditingInRunModal && (
              <Flex align="center" gap={2} mb={4} p={2} bg="#eff6ff" borderRadius="8px" fontSize="xs" color="#1d4ed8">
                <input
                  type="checkbox"
                  id="saveFutureCheck"
                  checked={saveFormulaForFuture}
                  onChange={e => setSaveFormulaForFuture(e.target.checked)}
                />
                <label htmlFor="saveFutureCheck" style={{ cursor: 'pointer' }}>
                  Save and use these updated percentages for future payroll calculations
                </label>
              </Flex>
            )}

            <Flex justify="flex-end" gap={2}>
              <Button size="sm" variant="outline" onClick={() => { setShowConfirmRunModal(false); setIsEditingInRunModal(false); }}>
                Cancel
              </Button>
              <Button size="sm" colorPalette="blue" onClick={handleConfirmRunPayroll} fontWeight="bold">
                Run Calculations
              </Button>
            </Flex>
          </Box>
        </Box>
      )}

      {/* Standalone Formula & Rates Configuration Modal */}
      {showFormulaModal && (
        <Box
          position="fixed"
          inset="0"
          zIndex="1450"
          bg="rgba(15, 23, 42, 0.65)"
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box bg="white" borderRadius="16px" maxW="1120px" w="100%" p={{ base: 4, sm: 6 }} border="1px solid #e2e8f0" boxShadow="2xl" maxH="90vh" overflowY="auto">
            <Flex justify="space-between" align="center" mb={1}>
              <Flex align="center" gap={2}>
                <Sliders size={18} color="#2563eb" />
                <Heading size="md" color="#0f172a">Payroll Calculation Formula &amp; Rates</Heading>
              </Flex>
              <Button size="xs" variant="ghost" onClick={() => setShowFormulaModal(false)}>
                <X size={16} />
              </Button>
            </Flex>
            <Text fontSize="xs" color="#64748b" mb={4}>
              Edit payroll allowance and deduction rates below. PAYE tax uses fixed Nigerian statutory bands.
            </Text>

            <Box overflowX="auto" mb={4}>
              <Table.Root size="sm" striped>
                <Table.Header bg="#f8fafc">
                  <Table.Row>
                    <Table.ColumnHeader>Component Name</Table.ColumnHeader>
                    <Table.ColumnHeader>Classification</Table.ColumnHeader>
                    <Table.ColumnHeader>Rate (%)</Table.ColumnHeader>
                    <Table.ColumnHeader>Base</Table.ColumnHeader>
                    <Table.ColumnHeader>Status</Table.ColumnHeader>
                    <Table.ColumnHeader textAlign="right">Action</Table.ColumnHeader>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {formulaItems.map(item => {
                    const isPaye = isPayeTaxItem({ itemId: item.id, name: item.name });
                    return (
                    <Table.Row key={item.id}>
                      <Table.Cell fontSize="xs" fontWeight="bold" color="#0f172a">{item.name}</Table.Cell>
                      <Table.Cell>
                        <Badge size="xs" colorPalette={item.category === 'earning' ? 'green' : 'red'}>
                          {item.category === 'earning' ? 'Allowance (+)' : 'Deduction (-)'}
                        </Badge>
                      </Table.Cell>
                      <Table.Cell>
                        {isPaye ? (
                          <Badge size="xs" colorPalette="blue" variant="subtle">
                            <Lock size={10} style={{ display: 'inline', marginRight: 3 }} /> NG PITA Auto
                          </Badge>
                        ) : (
                          <Input
                            size="xs"
                            type="number"
                            step="0.1"
                            min={0}
                            max={100}
                            w="75px"
                            value={item.percentage}
                            onChange={(e) => handleUpdateItemPct(item.id, Number(e.target.value))}
                          />
                        )}
                      </Table.Cell>
                      <Table.Cell fontSize="11px" color="#64748b">
                        {isPaye ? 'NG PITA Bands' : item.basedOn === 'gross' ? 'Gross' : 'Basic'}
                      </Table.Cell>
                      <Table.Cell>
                        {isPaye ? (
                          <Badge size="xs" colorPalette="blue" variant="outline">Mandatory</Badge>
                        ) : (
                          <Button
                            size="xs"
                            variant={item.isActive ? 'solid' : 'outline'}
                            colorPalette={item.isActive ? 'green' : 'gray'}
                            onClick={() => handleToggleItemStatus(item.id)}
                          >
                            {item.isActive ? 'Active' : 'Off'}
                          </Button>
                        )}
                      </Table.Cell>
                      <Table.Cell textAlign="right">
                        {!item.isSystem && !isPaye && (
                          <Button size="xs" variant="ghost" colorPalette="red" onClick={() => handleRemoveFormulaItem(item.id)}>
                            <Trash2 size={12} />
                          </Button>
                        )}
                      </Table.Cell>
                    </Table.Row>
                    );
                  })}
                </Table.Body>
              </Table.Root>
            </Box>

            {/* Add New Item Section */}
            <Box p={3.5} mb={4} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
              <Text fontSize="xs" fontWeight="bold" color="#334155" mb={2}>Add New Payroll Item</Text>
              <SimpleGrid columns={{ base: 1, sm: 4 }} gap={2}>
                <Box gridColumn={{ sm: 'span 2' }}>
                  <Input
                    size="xs"
                    placeholder="e.g. Site Hazard Subsidy, Union Levy"
                    value={newItemName}
                    onChange={e => setNewItemName(e.target.value)}
                  />
                </Box>
                <NativeSelect.Root size="xs">
                  <NativeSelect.Field value={newItemType} onChange={e => setNewItemType(e.target.value as any)}>
                    <option value="earning">Allowance (+)</option>
                    <option value="deduction">Deduction (-)</option>
                  </NativeSelect.Field>
                </NativeSelect.Root>
                <Flex gap={1.5}>
                  <Input
                    size="xs"
                    type="number"
                    step="0.5"
                    placeholder="Rate %"
                    value={newItemPct}
                    onChange={e => setNewItemPct(Number(e.target.value))}
                    w="70px"
                  />
                  <Button size="xs" colorPalette="blue" onClick={handleAddFormulaItem}>
                    <Plus size={12} /> Add
                  </Button>
                </Flex>
              </SimpleGrid>
            </Box>

            {/* Simplified PAYE Formula Preview */}
            <Box mb={4}>
              <SimplifiedTaxFormulaCard
                compact
                currency={activeCompany.currency || '₦'}
                pensionRatePct={formulaItems.find(i => i.id === 'pension')?.percentage || 8}
                nhfRatePct={formulaItems.find(i => i.id === 'nhf')?.percentage || 2.5}
              />
            </Box>

            <Flex justify="space-between" align="center">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setFormulaItems(payrollStructure?.items || []);
                  setShowFormulaModal(false);
                }}
              >
                Cancel
              </Button>
              <Button size="sm" colorPalette="blue" onClick={handleSaveFormula} fontWeight="bold">
                <Save size={14} /> Save Formula for Future
              </Button>
            </Flex>
          </Box>
        </Box>
      )}

      {/* Standalone Simplified Tax Formula Modal */}
      {showTaxFormulaModal && (
        <Box
          position="fixed"
          inset="0"
          zIndex="1460"
          bg="rgba(15, 23, 42, 0.65)"
          display="flex"
          alignItems="center"
          justifyContent="center"
          p={{ base: 2, sm: 4 }}
        >
          <Box
            bg="white"
            borderRadius="16px"
            maxW="1120px"
            w="100%"
            p={{ base: 4, sm: 6 }}
            border="1px solid #e2e8f0"
            boxShadow="2xl"
            maxH="92vh"
            overflowY="auto"
          >
            <Flex justify="space-between" align="center" mb={4}>
              <Heading size="md" color="#0f172a">Simple Tax Formula</Heading>
              <Button size="xs" variant="ghost" onClick={() => setShowTaxFormulaModal(false)}>
                <X size={16} />
              </Button>
            </Flex>
            <SimplifiedTaxFormulaCard
              currency={activeCompany.currency || '₦'}
              pensionRatePct={formulaItems.find(i => i.id === 'pension')?.percentage || 8}
              nhfRatePct={formulaItems.find(i => i.id === 'nhf')?.percentage || 2.5}
            />
            <Flex justify="flex-end" mt={4}>
              <Button size="sm" variant="outline" onClick={() => setShowTaxFormulaModal(false)}>
                Close
              </Button>
            </Flex>
          </Box>
        </Box>
      )}
    </Stack>
  );
};
