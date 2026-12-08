import {
  PayrollRun,
  Payslip,
  PayrollCalculationStructure,
  PayrollCalculationItem,
  PayslipItemBreakdown
} from '../types';
import { erpStorage } from './erpStorage';

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

export function isPayeTaxItem(item: Pick<PayslipItemBreakdown, 'itemId' | 'name'>): boolean {
  const id = (item.itemId || '').toLowerCase();
  const name = (item.name || '').toLowerCase();
  return id === 'paye' || name.includes('paye') || name.includes('income tax');
}

export interface NigerianPayeResult {
  annualGross: number;
  cra: number;
  taxExemptDeductions: number;
  chargeableAnnualIncome: number;
  annualTax: number;
  monthlyTax: number;
  effectiveRate: number;
}

/**
 * Calculates statutory Nigerian Personal Income Tax (PAYE) per PITA & Finance Act progressive brackets:
 * - Annual Gross = Monthly Gross * 12
 * - Minimum wage exemption: Annual Gross <= 360,000 => 0 tax
 * - CRA = max(200,000, 1% of Annual Gross) + 20% of Annual Gross
 * - Tax-Exempt Reliefs = Annual Pension + Annual NHF
 * - Chargeable Income = max(0, Annual Gross - CRA - Tax-Exempt Reliefs)
 * - Bands: 1st 300k @ 7%, Next 300k @ 11%, Next 500k @ 15%, Next 500k @ 19%, Next 1.6M @ 21%, Balance @ 24%
 * - Minimum tax: 1% of Annual Gross when Annual Gross > 360,000
 */
export function calculateNigerianPAYE(params: {
  monthlyGross: number;
  monthlyPension?: number;
  monthlyNhf?: number;
}): NigerianPayeResult {
  const monthlyGross = Math.max(0, round2(params.monthlyGross));
  const annualGross = round2(monthlyGross * 12);
  const annualPension = Math.max(0, round2((params.monthlyPension || 0) * 12));
  const annualNhf = Math.max(0, round2((params.monthlyNhf || 0) * 12));
  const taxExemptDeductions = round2(annualPension + annualNhf);

  if (annualGross <= 0) {
    return {
      annualGross: 0,
      cra: 0,
      taxExemptDeductions: 0,
      chargeableAnnualIncome: 0,
      annualTax: 0,
      monthlyTax: 0,
      effectiveRate: 0
    };
  }

  // Finance Act minimum wage exemption (<= NGN 30,000/month or 360,000/year)
  if (annualGross <= 360000) {
    return {
      annualGross,
      cra: round2(Math.max(200000, annualGross * 0.01) + annualGross * 0.2),
      taxExemptDeductions,
      chargeableAnnualIncome: 0,
      annualTax: 0,
      monthlyTax: 0,
      effectiveRate: 0
    };
  }

  const cra = round2(Math.max(200000, annualGross * 0.01) + annualGross * 0.2);
  const chargeableAnnualIncome = Math.max(0, round2(annualGross - cra - taxExemptDeductions));

  const bands: Array<{ limit: number; rate: number }> = [
    { limit: 300000, rate: 0.07 },
    { limit: 300000, rate: 0.11 },
    { limit: 500000, rate: 0.15 },
    { limit: 500000, rate: 0.19 },
    { limit: 1600000, rate: 0.21 },
    { limit: Infinity, rate: 0.24 }
  ];

  let remaining = chargeableAnnualIncome;
  let progressiveTax = 0;

  for (const band of bands) {
    if (remaining <= 0) break;
    const taxableInBand = Math.min(remaining, band.limit);
    progressiveTax += taxableInBand * band.rate;
    remaining -= taxableInBand;
  }

  const minTax = round2(annualGross * 0.01);
  const annualTax = round2(Math.max(progressiveTax, minTax));
  const monthlyTax = round2(annualTax / 12);
  const effectiveRate = monthlyGross > 0 ? round2((monthlyTax / monthlyGross) * 100) : 0;

  return {
    annualGross,
    cra,
    taxExemptDeductions,
    chargeableAnnualIncome,
    annualTax,
    monthlyTax,
    effectiveRate
  };
}

export interface BulkPayslipUpdateOperation {
  mode:
    | 'set_basic_salary'
    | 'adjust_basic_percent'
    | 'set_loan_deduction'
    | 'upsert_component'
    | 'remove_component'
    | 'set_notes';
  numericValue?: number;
  componentName?: string;
  componentCategory?: 'earning' | 'deduction';
  componentValueMode?: 'fixed' | 'percent';
  componentBasedOn?: 'basic' | 'gross';
  notes?: string;
}

/**
 * Ensures every payslip has an explicit component breakdown array, even for legacy/imported slips.
 */
export function ensurePayslipBreakdown(slip: Payslip): PayslipItemBreakdown[] {
  if (Array.isArray(slip.itemBreakdown) && slip.itemBreakdown.length > 0) {
    return slip.itemBreakdown.map(item => ({
      ...item,
      amount: round2(item.amount),
      percentage: Number(item.percentage) || 0
    }));
  }

  const fallback: PayslipItemBreakdown[] = [];
  if (slip.allowances > 0) {
    fallback.push({
      itemId: 'allowances_summary',
      name: 'Allowances & Earnings',
      category: 'earning',
      percentage: slip.basicSalary > 0 ? round2((slip.allowances / slip.basicSalary) * 100) : 0,
      basedOn: 'basic',
      amount: round2(slip.allowances),
      isFixed: true
    });
  }
  if (slip.tax > 0) {
    fallback.push({
      itemId: 'paye',
      name: 'PAYE Income Tax',
      category: 'deduction',
      percentage: slip.grossPay > 0 ? round2((slip.tax / slip.grossPay) * 100) : 0,
      basedOn: 'gross',
      amount: round2(slip.tax),
      isFixed: true
    });
  }
  if (slip.pension > 0) {
    fallback.push({
      itemId: 'pension',
      name: 'Statutory Pension Contribution',
      category: 'deduction',
      percentage: slip.basicSalary > 0 ? round2((slip.pension / slip.basicSalary) * 100) : 0,
      basedOn: 'basic',
      amount: round2(slip.pension),
      isFixed: true
    });
  }
  const otherStatutory = round2(
    Math.max(0, slip.totalDeductions - slip.tax - slip.pension - (slip.loanDeduction || 0))
  );
  if (otherStatutory > 0) {
    fallback.push({
      itemId: 'other_statutory',
      name: 'Other Statutory Deductions (e.g. NHF)',
      category: 'deduction',
      percentage: slip.basicSalary > 0 ? round2((otherStatutory / slip.basicSalary) * 100) : 0,
      basedOn: 'basic',
      amount: otherStatutory,
      isFixed: true
    });
  }
  return fallback;
}

/**
 * Builds an individual payslip item breakdown from a company's configured payroll structure.
 */
export function buildBreakdownFromStructure(
  basicSalary: number,
  structureItems: PayrollCalculationItem[]
): PayslipItemBreakdown[] {
  const activeItems = (structureItems || []).filter(i => i.isActive);
  const seed: PayslipItemBreakdown[] = activeItems.map(item => ({
    itemId: item.id,
    name: item.name,
    category: item.category,
    percentage: Number(item.percentage) || 0,
    basedOn: item.basedOn || 'basic',
    amount: 0,
    isFixed: false
  }));
  return recalculatePayslipTotals({
    basicSalary,
    itemBreakdown: seed,
    loanDeduction: 0,
    recomputePercentageItems: true
  }).itemBreakdown;
}

/**
 * Authoritative gross pay, deductions, and net pay computation from individual components.
 * - Gross Pay = Basic Salary + sum(all earning/allowance components)
 * - Total Deductions = sum(all deduction components) + Loan/Advance Recovery
 * - Net Pay = Gross Pay - Total Deductions
 */
export function recalculatePayslipTotals(params: {
  basicSalary: number;
  itemBreakdown: PayslipItemBreakdown[];
  loanDeduction: number;
  recomputePercentageItems?: boolean;
}): {
  basicSalary: number;
  allowances: number;
  grossPay: number;
  tax: number;
  pension: number;
  otherStatutoryDeductions: number;
  loanDeduction: number;
  totalDeductions: number;
  netPay: number;
  itemBreakdown: PayslipItemBreakdown[];
} {
  const basic = Math.max(0, round2(params.basicSalary));
  const loanDeduction = Math.max(0, round2(params.loanDeduction));
  const rawItems = Array.isArray(params.itemBreakdown) ? params.itemBreakdown : [];
  const shouldRecomputePct = Boolean(params.recomputePercentageItems);

  const earningItems = rawItems.filter(i => i.category === 'earning');
  const deductionItems = rawItems.filter(i => i.category === 'deduction');

  // 1. Compute basic-based and fixed earnings first
  const computedEarnings: PayslipItemBreakdown[] = earningItems.map(item => {
    const pct = Math.max(0, Number(item.percentage) || 0);
    if (shouldRecomputePct && !item.isFixed && item.basedOn === 'basic') {
      return { ...item, percentage: pct, amount: round2(basic * (pct / 100)) };
    }
    return { ...item, percentage: pct, amount: Math.max(0, round2(item.amount)) };
  });

  // 2. If any earning is percentage-based on gross (rare), resolve against provisional subtotal
  const baseEarningsSum = computedEarnings
    .filter(i => !(shouldRecomputePct && !i.isFixed && i.basedOn === 'gross'))
    .reduce((sum, i) => sum + i.amount, 0);
  const provisionalGross = round2(basic + baseEarningsSum);

  const finalizedEarnings: PayslipItemBreakdown[] = computedEarnings.map(item => {
    if (shouldRecomputePct && !item.isFixed && item.basedOn === 'gross') {
      return { ...item, amount: round2(provisionalGross * (item.percentage / 100)) };
    }
    return item;
  });

  const allowances = round2(finalizedEarnings.reduce((sum, item) => sum + item.amount, 0));
  const grossPay = round2(basic + allowances);

  // 3. Compute all non-PAYE deductions first so statutory Pension & NHF reliefs feed into Nigerian PAYE
  let pension = 0;
  let nhf = 0;
  let otherStatutoryDeductions = 0;

  const existingPayeItem = deductionItems.find(item => isPayeTaxItem(item));
  const nonPayeDeductions = deductionItems.filter(item => !isPayeTaxItem(item));

  const finalizedNonPayeDeductions: PayslipItemBreakdown[] = nonPayeDeductions.map(item => {
    const pct = Math.max(0, Number(item.percentage) || 0);
    const baseVal = item.basedOn === 'gross' ? grossPay : basic;
    const amt =
      shouldRecomputePct && !item.isFixed
        ? round2(baseVal * (pct / 100))
        : Math.max(0, round2(item.amount));

    const lower = (item.name || '').toLowerCase();
    if (lower.includes('pension')) {
      pension = round2(pension + amt);
    } else {
      if (lower.includes('nhf') || lower.includes('housing fund')) {
        nhf = round2(nhf + amt);
      }
      otherStatutoryDeductions = round2(otherStatutoryDeductions + amt);
    }

    return {
      ...item,
      percentage: pct,
      amount: amt
    };
  });

  // 4. Auto-calculate Nigerian PITA PAYE Income Tax (always fixed statutory rate — never manually overridden)
  const payeCalc = calculateNigerianPAYE({
    monthlyGross: grossPay,
    monthlyPension: pension,
    monthlyNhf: nhf
  });
  const tax = payeCalc.monthlyTax;

  const finalizedDeductions: PayslipItemBreakdown[] = [];
  if (grossPay > 0 || existingPayeItem) {
    finalizedDeductions.push({
      itemId: 'paye',
      name: existingPayeItem?.name || 'PAYE Personal Income Tax',
      category: 'deduction',
      percentage: payeCalc.effectiveRate,
      basedOn: 'gross',
      amount: tax,
      isFixed: false
    });
  }
  finalizedDeductions.push(...finalizedNonPayeDeductions);

  const statutorySum = round2(finalizedDeductions.reduce((sum, item) => sum + item.amount, 0));
  const totalDeductions = round2(statutorySum + loanDeduction);
  const netPay = round2(grossPay - totalDeductions);

  return {
    basicSalary: basic,
    allowances,
    grossPay,
    tax,
    pension,
    otherStatutoryDeductions,
    loanDeduction,
    totalDeductions,
    netPay,
    itemBreakdown: [...finalizedEarnings, ...finalizedDeductions]
  };
}

export function isPayrollRunEditableStatus(status?: string): boolean {
  if (!status) return true;
  const normalized = status.trim().toLowerCase();
  return normalized === 'draft' || normalized === 'processed';
}

function recalculateParentRun(runId: number, runs: PayrollRun[], slips: Payslip[]): PayrollRun[] {
  const runSlips = slips.filter(s => s.payrollRunId === runId);
  const totalGross = round2(runSlips.reduce((sum, s) => sum + (Number(s.grossPay) || 0), 0));
  const totalDeductions = round2(runSlips.reduce((sum, s) => sum + (Number(s.totalDeductions) || 0), 0));
  const totalNet = round2(runSlips.reduce((sum, s) => sum + (Number(s.netPay) || 0), 0));

  return runs.map(r =>
    r.id === runId
      ? {
          ...r,
          totalGross,
          totalDeductions,
          totalNet,
          employeeCount: runSlips.length
        }
      : r
  );
}

export const payrollService = {
  getPayrollRuns: (): PayrollRun[] => {
    return erpStorage.getPayrollRuns();
  },

  getPayslips: (payrollRunId?: number): Payslip[] => {
    const list = erpStorage.getPayslips();
    if (payrollRunId) {
      return list.filter(p => p.payrollRunId === payrollRunId);
    }
    return list;
  },

  getPayrollStructure: (): PayrollCalculationStructure => {
    return erpStorage.getPayrollStructure();
  },

  savePayrollStructure: (structure: PayrollCalculationStructure): void => {
    erpStorage.savePayrollStructure(structure);
  },

  processPayrollMonth: (
    monthYear: string,
    customItems?: PayrollCalculationItem[],
    companyId?: number
  ): PayrollRun => {
    const activeCompanyId = companyId ?? erpStorage.getActiveCompanyId();
    const employees = erpStorage
      .getEmployees()
      .filter(
        e =>
          e.status === 'Active' &&
          (!activeCompanyId || !e.companyId || Number(e.companyId) === Number(activeCompanyId))
      );
    const loans = erpStorage.getEmployeeLoans();
    const advances = erpStorage.getSalaryAdvances();

    const currentStructure = erpStorage.getPayrollStructure();
    const itemsToUse = customItems && customItems.length > 0 ? customItems : currentStructure.items;

    const activeEarnings = itemsToUse.filter(i => i.category === 'earning' && i.isActive);
    const activeDeductions = itemsToUse.filter(i => i.category === 'deduction' && i.isActive);

    const runs = erpStorage.getPayrollRuns();
    const newRunId = runs.length > 0 ? Math.max(...runs.map(r => r.id)) + 1 : 1;

    const allPayslips = erpStorage.getPayslips();
    let nextSlipId = allPayslips.length > 0 ? Math.max(...allPayslips.map(s => s.id)) + 1 : 1;

    const newPayslips: Payslip[] = [];

    employees.forEach(emp => {
      const basic = round2(emp.salary || 0);
      const seedBreakdown: PayslipItemBreakdown[] = [
        ...activeEarnings.map(item => ({
          itemId: item.id,
          name: item.name,
          category: 'earning' as const,
          percentage: item.percentage,
          basedOn: item.basedOn,
          amount: 0,
          isFixed: false
        })),
        ...activeDeductions.map(item => ({
          itemId: item.id,
          name: item.name,
          category: 'deduction' as const,
          percentage: item.percentage,
          basedOn: item.basedOn,
          amount: 0,
          isFixed: false
        }))
      ];

      // Active loan deduction across all active loans for this employee (including approved staff loan applications)
      let loanDeduction = 0;
      const existingPayments = erpStorage.getLoanPayments();
      const payrollLoanPaymentsToAppend: any[] = [];
      const activeLoans = loans.filter(l => l.employeeId === emp.id && l.status === 'Active');
      for (const activeLoan of activeLoans) {
        const payRef = `PAYROLL-${monthYear.replace(/\s+/g, '-').toUpperCase()}-L${activeLoan.id}`;
        const existingLog =
          existingPayments.find(p => p.loanId === activeLoan.id && p.referenceNumber === payRef) ||
          (activeLoan.paymentHistory || []).find(p => p.referenceNumber === payRef);

        if (existingLog) {
          // Already deducted from loan balance for this payroll month; include on payslip without double-deducting the loan
          loanDeduction = round2(loanDeduction + (existingLog.amount || 0));
          continue;
        }

        const remainingLoan = Math.max(0, activeLoan.totalAmount - (activeLoan.repaidAmount || 0));
        if (remainingLoan > 0) {
          const deductAmt = round2(Math.min(activeLoan.monthlyDeduction, remainingLoan));
          loanDeduction = round2(loanDeduction + deductAmt);
          activeLoan.repaidAmount = round2((activeLoan.repaidAmount || 0) + deductAmt);
          const remainingAfter = round2(Math.max(0, activeLoan.totalAmount - activeLoan.repaidAmount));
          if (remainingAfter <= 0.01) {
            activeLoan.repaidAmount = activeLoan.totalAmount;
            activeLoan.status = 'Settled';
          }
          if (deductAmt > 0) {
            const payRec = {
              id: `LP-${Date.now()}-${activeLoan.id}`,
              loanId: activeLoan.id,
              type: 'loan_repayment' as const,
              employeeId: emp.id,
              employeeName: emp.name,
              paymentDate: new Date().toISOString().split('T')[0],
              amount: deductAmt,
              paymentMethod: 'Payroll Deduction' as const,
              referenceNumber: payRef,
              remainingBalanceAfter: remainingAfter,
              recordedBy: 'Payroll Engine',
              notes: `Automated payroll deduction for ${monthYear}${activeLoan.applicationNo ? ` (${activeLoan.applicationNo})` : ''}`,
              createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19)
            };
            payrollLoanPaymentsToAppend.push(payRec);
            activeLoan.paymentHistory = [payRec, ...(activeLoan.paymentHistory || [])];
          }
        } else {
          activeLoan.status = 'Settled';
        }
      }
      if (payrollLoanPaymentsToAppend.length > 0) {
        erpStorage.saveLoanPayments([...payrollLoanPaymentsToAppend, ...existingPayments]);
      }

      // Approved salary advance deduction for this month
      const activeAdvance = advances.find(
        a =>
          a.employeeId === emp.id &&
          a.status === 'Approved' &&
          a.deductionMonth.toLowerCase() === monthYear.toLowerCase()
      );
      const advanceDeduction = activeAdvance ? activeAdvance.amount : 0;
      const otherDeductions = round2(loanDeduction + advanceDeduction);

      const calc = recalculatePayslipTotals({
        basicSalary: basic,
        itemBreakdown: seedBreakdown,
        loanDeduction: otherDeductions,
        recomputePercentageItems: true
      });

      newPayslips.push({
        id: nextSlipId++,
        companyId: emp.companyId ?? activeCompanyId,
        payrollRunId: newRunId,
        employeeId: emp.id,
        employeeName: emp.name,
        employeeCode: emp.code,
        department: emp.department,
        basicSalary: calc.basicSalary,
        allowances: calc.allowances,
        grossPay: calc.grossPay,
        tax: calc.tax,
        pension: calc.pension,
        loanDeduction: calc.loanDeduction,
        totalDeductions: calc.totalDeductions,
        netPay: calc.netPay,
        sentToPortal: false,
        deliveryEmail: emp.email,
        itemBreakdown: calc.itemBreakdown
      });
    });

    const totalGross = round2(newPayslips.reduce((sum, p) => sum + p.grossPay, 0));
    const totalDeductions = round2(newPayslips.reduce((sum, p) => sum + p.totalDeductions, 0));
    const totalNet = round2(newPayslips.reduce((sum, p) => sum + p.netPay, 0));

    // Create payroll run in 'Draft' status so authorized users can review & edit payslip components before finalizing
    const newRun: PayrollRun = {
      id: newRunId,
      companyId: activeCompanyId,
      monthYear,
      totalGross,
      totalDeductions,
      totalNet,
      employeeCount: newPayslips.length,
      processedDate: new Date().toISOString().split('T')[0],
      status: 'Draft'
    };

    const nextRuns = [newRun, ...runs];
    const nextPayslips = [...newPayslips, ...allPayslips];

    erpStorage.savePayrollRuns(nextRuns);
    erpStorage.savePayslips(nextPayslips);
    erpStorage.saveEmployeeLoans(loans);

    return newRun;
  },

  updatePayslipComponents: (
    payslipId: number,
    updates: {
      basicSalary: number;
      itemBreakdown: PayslipItemBreakdown[];
      loanDeduction: number;
      recomputePercentageItems?: boolean;
      notes?: string;
      editedBy?: string;
      allowPostFinalizationEdit?: boolean;
    }
  ): { success: boolean; payslip?: Payslip; run?: PayrollRun; error?: string } => {
    const slips = erpStorage.getPayslips();
    const runs = erpStorage.getPayrollRuns();
    const target = slips.find(s => s.id === payslipId);
    if (!target) {
      return { success: false, error: 'Payslip not found.' };
    }

    const parentRun = runs.find(r => r.id === target.payrollRunId);
    if (parentRun && parentRun.status !== 'Draft' && updates.allowPostFinalizationEdit === false) {
      return {
        success: false,
        error: `Cannot edit payslip components because payroll run "${parentRun.monthYear}" is already ${parentRun.status}.`
      };
    }

    const calc = recalculatePayslipTotals({
      basicSalary: updates.basicSalary,
      itemBreakdown: updates.itemBreakdown,
      loanDeduction: updates.loanDeduction,
      recomputePercentageItems: updates.recomputePercentageItems ?? false
    });

    const trimmedNotes = typeof updates.notes === 'string' ? updates.notes.trim() : target.notes;

    const updatedSlip: Payslip = {
      ...target,
      basicSalary: calc.basicSalary,
      allowances: calc.allowances,
      grossPay: calc.grossPay,
      tax: calc.tax,
      pension: calc.pension,
      loanDeduction: calc.loanDeduction,
      totalDeductions: calc.totalDeductions,
      netPay: calc.netPay,
      itemBreakdown: calc.itemBreakdown,
      notes: trimmedNotes || undefined,
      lastEditedAt: new Date().toISOString(),
      lastEditedBy: updates.editedBy || target.lastEditedBy
    };

    const nextSlips = slips.map(s => (s.id === payslipId ? updatedSlip : s));
    const nextRuns = recalculateParentRun(target.payrollRunId, runs, nextSlips);

    erpStorage.savePayslips(nextSlips);
    erpStorage.savePayrollRuns(nextRuns);

    return {
      success: true,
      payslip: updatedSlip,
      run: nextRuns.find(r => r.id === target.payrollRunId)
    };
  },

  bulkUpdatePayslipComponents: (
    payslipIds: number[],
    operation: BulkPayslipUpdateOperation,
    meta?: { editedBy?: string }
  ): { success: boolean; updatedCount: number; updatedPayslips?: Payslip[]; error?: string } => {
    const uniqueIds = Array.from(new Set(payslipIds));
    if (uniqueIds.length === 0) {
      return { success: false, updatedCount: 0, error: 'Select at least one payslip to bulk edit.' };
    }

    if (
      (operation.mode === 'upsert_component' || operation.mode === 'remove_component') &&
      operation.componentName &&
      isPayeTaxItem({ itemId: '', name: operation.componentName })
    ) {
      return {
        success: false,
        updatedCount: 0,
        error: 'PAYE Income Tax is automatically calculated under Nigerian PITA statutory rates and cannot be manually modified.'
      };
    }

    const slips = erpStorage.getPayslips();
    let runs = erpStorage.getPayrollRuns();
    const idSet = new Set(uniqueIds);
    const touchedRunIds = new Set<number>();
    const updatedPayslips: Payslip[] = [];
    const nowIso = new Date().toISOString();

    const nextSlips = slips.map(slip => {
      if (!idSet.has(slip.id)) return slip;

      let basicSalary = Number(slip.basicSalary) || 0;
      let loanDeduction = Number(slip.loanDeduction) || 0;
      let breakdown = ensurePayslipBreakdown(slip).map(it => ({ ...it }));
      let notes = slip.notes || '';
      let recomputePercentages = false;

      switch (operation.mode) {
        case 'set_basic_salary': {
          basicSalary = Math.max(0, round2(operation.numericValue ?? basicSalary));
          recomputePercentages = true;
          break;
        }
        case 'adjust_basic_percent': {
          const pctDelta = Number(operation.numericValue) || 0;
          basicSalary = Math.max(0, round2(basicSalary * (1 + pctDelta / 100)));
          recomputePercentages = true;
          break;
        }
        case 'set_loan_deduction': {
          loanDeduction = Math.max(0, round2(operation.numericValue ?? 0));
          break;
        }
        case 'upsert_component': {
          const targetName = (operation.componentName || '').trim();
          if (!targetName) break;
          const cat = operation.componentCategory || 'earning';
          const valMode = operation.componentValueMode || 'fixed';
          const basedOn = operation.componentBasedOn || 'basic';
          const val = Math.max(0, Number(operation.numericValue) || 0);

          const matchIdx = breakdown.findIndex(
            it => it.category === cat && it.name.trim().toLowerCase() === targetName.toLowerCase()
          );

          const baseCalc = recalculatePayslipTotals({
            basicSalary,
            itemBreakdown: breakdown,
            loanDeduction,
            recomputePercentageItems: false
          });
          const computedAmount =
            valMode === 'percent'
              ? round2((basedOn === 'gross' ? baseCalc.grossPay : basicSalary) * (val / 100))
              : round2(val);

          const nextComponent: PayslipItemBreakdown = {
            itemId: matchIdx >= 0 ? breakdown[matchIdx].itemId : `bulk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: targetName,
            category: cat,
            basedOn,
            percentage: valMode === 'percent' ? val : 0,
            amount: computedAmount,
            isCustom: matchIdx >= 0 ? breakdown[matchIdx].isCustom : true,
            isFixed: valMode === 'fixed'
          };

          if (matchIdx >= 0) {
            breakdown[matchIdx] = nextComponent;
          } else {
            breakdown.push(nextComponent);
          }
          break;
        }
        case 'remove_component': {
          const targetName = (operation.componentName || '').trim().toLowerCase();
          if (!targetName) break;
          breakdown = breakdown.filter(it => {
            if (isPayeTaxItem(it)) return true;
            return it.name.trim().toLowerCase() !== targetName;
          });
          break;
        }
        case 'set_notes': {
          notes = (operation.notes || '').trim();
          break;
        }
      }

      if (operation.mode !== 'set_notes' && operation.notes?.trim()) {
        notes = operation.notes.trim();
      }

      const calc = recalculatePayslipTotals({
        basicSalary,
        itemBreakdown: breakdown,
        loanDeduction,
        recomputePercentageItems: recomputePercentages
      });

      const updatedSlip: Payslip = {
        ...slip,
        basicSalary: calc.basicSalary,
        allowances: calc.allowances,
        grossPay: calc.grossPay,
        tax: calc.tax,
        pension: calc.pension,
        loanDeduction: calc.loanDeduction,
        totalDeductions: calc.totalDeductions,
        netPay: calc.netPay,
        itemBreakdown: calc.itemBreakdown,
        notes: notes || undefined,
        lastEditedAt: nowIso,
        lastEditedBy: meta?.editedBy || slip.lastEditedBy
      };

      touchedRunIds.add(slip.payrollRunId);
      updatedPayslips.push(updatedSlip);
      return updatedSlip;
    });

    if (updatedPayslips.length === 0) {
      return { success: false, updatedCount: 0, error: 'No matching payslips found.' };
    }

    touchedRunIds.forEach(runId => {
      runs = recalculateParentRun(runId, runs, nextSlips);
    });

    erpStorage.savePayslips(nextSlips);
    erpStorage.savePayrollRuns(runs);

    return {
      success: true,
      updatedCount: updatedPayslips.length,
      updatedPayslips
    };
  },

  sendPayslipToEmployee: (
    payslipId: number,
    sentBy: string,
    deliveryEmail?: string
  ): { success: boolean; payslip?: Payslip; error?: string } => {
    const slips = erpStorage.getPayslips();
    const target = slips.find(s => s.id === payslipId);
    if (!target) {
      return { success: false, error: 'Payslip not found.' };
    }

    const employees = erpStorage.getEmployees();
    const emp = employees.find(
      e => e.id === target.employeeId || e.code.toLowerCase() === target.employeeCode.toLowerCase()
    );
    const resolvedEmail = deliveryEmail || target.deliveryEmail || emp?.email || emp?.loginEmail;
    const nowIso = new Date().toISOString();

    const updatedSlip: Payslip = {
      ...target,
      sentToPortal: true,
      sentAt: nowIso,
      sentBy,
      deliveryEmail: resolvedEmail
    };

    const nextSlips = slips.map(s => (s.id === payslipId ? updatedSlip : s));
    erpStorage.savePayslips(nextSlips);

    return { success: true, payslip: updatedSlip };
  },

  sendRunPayslipsToEmployees: (
    runId: number,
    sentBy: string
  ): { success: boolean; count: number; error?: string } => {
    const slips = erpStorage.getPayslips();
    const employees = erpStorage.getEmployees();
    const nowIso = new Date().toISOString();
    let count = 0;

    const nextSlips = slips.map(s => {
      if (s.payrollRunId !== runId) return s;
      count += 1;
      const emp = employees.find(
        e => e.id === s.employeeId || e.code.toLowerCase() === s.employeeCode.toLowerCase()
      );
      return {
        ...s,
        sentToPortal: true,
        sentAt: nowIso,
        sentBy,
        deliveryEmail: s.deliveryEmail || emp?.email || emp?.loginEmail
      };
    });

    if (count === 0) {
      return { success: false, count: 0, error: 'No payslips found for this payroll run.' };
    }

    erpStorage.savePayslips(nextSlips);
    return { success: true, count };
  },

  finalizePayrollRun: (runId: number): boolean => {
    const runs = erpStorage.getPayrollRuns();
    const slips = erpStorage.getPayslips();
    const run = runs.find(r => r.id === runId);
    if (!run) return false;

    const recalculatedRuns = recalculateParentRun(runId, runs, slips).map(r =>
      r.id === runId ? { ...r, status: 'Finalized' as const } : r
    );
    erpStorage.savePayrollRuns(recalculatedRuns);
    return true;
  },

  reopenPayrollRun: (runId: number): boolean => {
    const runs = erpStorage.getPayrollRuns();
    const run = runs.find(r => r.id === runId);
    if (!run) return false;

    const updatedRuns = runs.map(r => (r.id === runId ? { ...r, status: 'Draft' as const } : r));
    erpStorage.savePayrollRuns(updatedRuns);
    return true;
  },

  markPayrollPaid: (runId: number): boolean => {
    const runs = erpStorage.getPayrollRuns();
    const run = runs.find(r => r.id === runId);
    if (!run) return false;

    const updatedRuns = runs.map(r => (r.id === runId ? { ...r, status: 'Paid' as const } : r));
    erpStorage.savePayrollRuns(updatedRuns);
    return true;
  },

  importPayrollCSV: (
    csvContent: string,
    companyId?: number
  ): { success: boolean; run?: PayrollRun; error?: string } => {
    try {
      const lines = csvContent.trim().split('\n');
      if (lines.length < 2) {
        return { success: false, error: 'CSV file contains no data rows.' };
      }

      const activeCompanyId = companyId ?? erpStorage.getActiveCompanyId();
      const employees = erpStorage.getEmployees();
      const runs = erpStorage.getPayrollRuns();
      const allPayslips = erpStorage.getPayslips();

      const newRunId = runs.length > 0 ? Math.max(...runs.map(r => r.id)) + 1 : 1;
      let nextSlipId = allPayslips.length > 0 ? Math.max(...allPayslips.map(s => s.id)) + 1 : 1;

      let month = 'Imported Month';
      const importedPayslips: Payslip[] = [];

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const [code, pMonth, basicStr, allowStr, dedStr] = line.split(',').map(s => s?.trim());
        if (!code) continue;

        if (pMonth) month = pMonth;

        const basic = round2(Number(basicStr) || 0);
        const allowance = round2(Number(allowStr) || 0);
        const deductions = round2(Number(dedStr) || 0);
        const taxAmt = round2(deductions * 0.65);
        const pensionAmt = round2(deductions - taxAmt);

        const itemBreakdown: PayslipItemBreakdown[] = [];
        if (allowance > 0) {
          itemBreakdown.push({
            itemId: 'csv_allowances',
            name: 'Imported Allowances',
            category: 'earning',
            percentage: basic > 0 ? round2((allowance / basic) * 100) : 0,
            basedOn: 'basic',
            amount: allowance,
            isFixed: true
          });
        }
        if (taxAmt > 0) {
          itemBreakdown.push({
            itemId: 'paye',
            name: 'PAYE Income Tax',
            category: 'deduction',
            percentage: basic + allowance > 0 ? round2((taxAmt / (basic + allowance)) * 100) : 0,
            basedOn: 'gross',
            amount: taxAmt,
            isFixed: true
          });
        }
        if (pensionAmt > 0) {
          itemBreakdown.push({
            itemId: 'pension',
            name: 'Statutory Pension Contribution',
            category: 'deduction',
            percentage: basic > 0 ? round2((pensionAmt / basic) * 100) : 0,
            basedOn: 'basic',
            amount: pensionAmt,
            isFixed: true
          });
        }

        const calc = recalculatePayslipTotals({
          basicSalary: basic,
          itemBreakdown,
          loanDeduction: 0,
          recomputePercentageItems: false
        });

        const emp = employees.find(e => e.code.toLowerCase() === code.toLowerCase());

        importedPayslips.push({
          id: nextSlipId++,
          companyId: emp?.companyId ?? activeCompanyId,
          payrollRunId: newRunId,
          employeeId: emp?.id || 999,
          employeeName: emp?.name || `Employee (${code})`,
          employeeCode: code,
          department: emp?.department || 'Operations',
          basicSalary: calc.basicSalary,
          allowances: calc.allowances,
          grossPay: calc.grossPay,
          tax: calc.tax,
          pension: calc.pension,
          loanDeduction: calc.loanDeduction,
          totalDeductions: calc.totalDeductions,
          netPay: calc.netPay,
          sentToPortal: false,
          deliveryEmail: emp?.email || emp?.loginEmail,
          itemBreakdown: calc.itemBreakdown
        });
      }

      const totalGross = round2(importedPayslips.reduce((sum, p) => sum + p.grossPay, 0));
      const totalDeductions = round2(importedPayslips.reduce((sum, p) => sum + p.totalDeductions, 0));
      const totalNet = round2(importedPayslips.reduce((sum, p) => sum + p.netPay, 0));

      const newRun: PayrollRun = {
        id: newRunId,
        companyId: activeCompanyId,
        monthYear: month,
        totalGross,
        totalDeductions,
        totalNet,
        employeeCount: importedPayslips.length,
        processedDate: new Date().toISOString().split('T')[0],
        status: 'Draft'
      };

      runs.unshift(newRun);
      erpStorage.savePayrollRuns(runs);
      erpStorage.savePayslips([...importedPayslips, ...allPayslips]);

      return { success: true, run: newRun };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to parse CSV file.' };
    }
  },

  calculateEmployeePay: (params: {
    employeeId: number;
    monthYear: string;
    customBasic?: number;
    customAllowances?: number;
    customItems?: PayrollCalculationItem[];
  }) => {
    const employees = erpStorage.getEmployees();
    const emp = employees.find(e => e.id === params.employeeId);
    if (!emp) return null;

    const loans = erpStorage.getEmployeeLoans();
    const advances = erpStorage.getSalaryAdvances();

    const structure = erpStorage.getPayrollStructure();
    const itemsToUse = params.customItems && params.customItems.length > 0 ? params.customItems : structure.items;

    const activeEarnings = itemsToUse.filter(i => i.category === 'earning' && i.isActive);
    const activeDeductions = itemsToUse.filter(i => i.category === 'deduction' && i.isActive);

    const basic = params.customBasic !== undefined ? round2(params.customBasic) : round2(emp.salary || 0);
    const seedBreakdown: PayslipItemBreakdown[] = [];

    if (params.customAllowances !== undefined) {
      seedBreakdown.push({
        itemId: 'custom_allowances',
        name: 'Custom Allowances',
        category: 'earning',
        percentage: basic > 0 ? round2((params.customAllowances / basic) * 100) : 0,
        basedOn: 'basic',
        amount: round2(params.customAllowances),
        isFixed: true
      });
    } else {
      activeEarnings.forEach(item => {
        seedBreakdown.push({
          itemId: item.id,
          name: item.name,
          category: 'earning',
          percentage: item.percentage,
          basedOn: item.basedOn,
          amount: 0,
          isFixed: false
        });
      });
    }

    activeDeductions.forEach(item => {
      seedBreakdown.push({
        itemId: item.id,
        name: item.name,
        category: 'deduction',
        percentage: item.percentage,
        basedOn: item.basedOn,
        amount: 0,
        isFixed: false
      });
    });

    let loanDeduction = 0;
    const activeLoans = loans.filter(l => l.employeeId === emp.id && l.status === 'Active');
    for (const activeLoan of activeLoans) {
      const remainingLoan = Math.max(0, activeLoan.totalAmount - (activeLoan.repaidAmount || 0));
      if (remainingLoan > 0) {
        loanDeduction = round2(loanDeduction + Math.min(activeLoan.monthlyDeduction, remainingLoan));
      }
    }

    const activeAdvance = advances.find(
      a =>
        a.employeeId === emp.id &&
        a.status === 'Approved' &&
        a.deductionMonth.toLowerCase() === params.monthYear.toLowerCase()
    );
    const advanceDeduction = activeAdvance ? activeAdvance.amount : 0;

    const calc = recalculatePayslipTotals({
      basicSalary: basic,
      itemBreakdown: seedBreakdown,
      loanDeduction: round2(loanDeduction + advanceDeduction),
      recomputePercentageItems: true
    });

    return {
      employee: emp,
      basicSalary: calc.basicSalary,
      allowances: calc.allowances,
      grossPay: calc.grossPay,
      tax: calc.tax,
      pension: calc.pension,
      loanDeduction: calc.loanDeduction,
      statutoryDeductions: round2(calc.totalDeductions - calc.loanDeduction),
      totalDeductions: calc.totalDeductions,
      netPay: calc.netPay,
      itemBreakdown: calc.itemBreakdown
    };
  },

  createIndividualPayrollEntry: (params: {
    employeeId: number;
    monthYear: string;
    basicSalary?: number;
    allowances?: number;
    createdBy?: string;
    notes?: string;
  }): { success: boolean; payslip?: Payslip; run?: PayrollRun; error?: string } => {
    const employees = erpStorage.getEmployees();
    const emp = employees.find(e => e.id === params.employeeId);
    if (!emp) {
      return { success: false, error: 'Employee not found.' };
    }

    const allPayslips = erpStorage.getPayslips();
    const runs = erpStorage.getPayrollRuns();

    const existingSlip = allPayslips.find(
      p =>
        p.employeeId === emp.id &&
        runs.find(r => r.id === p.payrollRunId)?.monthYear.toLowerCase() === params.monthYear.toLowerCase()
    );

    if (existingSlip) {
      return {
        success: false,
        error: `A payroll entry for ${emp.name} (${emp.code}) already exists in period ${params.monthYear}. Duplicate pay entries are prohibited.`
      };
    }

    const calc = payrollService.calculateEmployeePay({
      employeeId: emp.id,
      monthYear: params.monthYear,
      customBasic: params.basicSalary,
      customAllowances: params.allowances
    });

    if (!calc) {
      return { success: false, error: 'Failed to calculate payroll deductions.' };
    }

    let run = runs.find(r => r.monthYear.toLowerCase() === params.monthYear.toLowerCase());
    let runId: number;

    if (!run) {
      runId = runs.length > 0 ? Math.max(...runs.map(r => r.id)) + 1 : 1;
      run = {
        id: runId,
        companyId: emp.companyId ?? erpStorage.getActiveCompanyId(),
        monthYear: params.monthYear,
        totalGross: calc.grossPay,
        totalDeductions: calc.totalDeductions,
        totalNet: calc.netPay,
        employeeCount: 1,
        processedDate: new Date().toISOString().split('T')[0],
        status: 'Draft'
      };
      runs.unshift(run);
    } else {
      runId = run.id;
    }

    const nextSlipId = allPayslips.length > 0 ? Math.max(...allPayslips.map(s => s.id)) + 1 : 1;
    const newPayslip: Payslip = {
      id: nextSlipId,
      companyId: emp.companyId ?? erpStorage.getActiveCompanyId(),
      payrollRunId: runId,
      employeeId: emp.id,
      employeeName: emp.name,
      employeeCode: emp.code,
      department: emp.department,
      basicSalary: calc.basicSalary,
      allowances: calc.allowances,
      grossPay: calc.grossPay,
      tax: calc.tax,
      pension: calc.pension,
      loanDeduction: calc.loanDeduction,
      totalDeductions: calc.totalDeductions,
      netPay: calc.netPay,
      sentToPortal: false,
      deliveryEmail: emp.email || emp.loginEmail,
      itemBreakdown: calc.itemBreakdown
    };

    const nextSlips = [newPayslip, ...allPayslips];
    const nextRuns = recalculateParentRun(runId, runs, nextSlips);

    erpStorage.savePayrollRuns(nextRuns);
    erpStorage.savePayslips(nextSlips);

    return {
      success: true,
      payslip: newPayslip,
      run: nextRuns.find(r => r.id === runId)
    };
  }
};
