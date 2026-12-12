import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Badge,
  SimpleGrid,
  Stack,
  Input,
  NativeSelect,
  Textarea
} from '@chakra-ui/react';
import {
  X,
  Save,
  Plus,
  Trash2,
  RotateCcw,
  Sliders,
  AlertCircle,
  Lock
} from 'lucide-react';
import type {
  Payslip,
  PayrollRun,
  PayslipItemBreakdown,
  PayrollCalculationItem
} from '../../../types';
import {
  buildBreakdownFromStructure,
  calculateNigerianPAYE,
  ensurePayslipBreakdown,
  isPayeTaxItem,
  recalculatePayslipTotals
} from '../../../services/payrollService';
import { SimplifiedTaxFormulaCard } from './SimplifiedTaxFormulaCard';

interface PayslipEditorModalProps {
  payslip: Payslip | null;
  parentRun?: PayrollRun | null;
  currency: string;
  structureItems?: PayrollCalculationItem[];
  onClose: () => void;
  onSave: (payload: {
    payslipId: number;
    basicSalary: number;
    itemBreakdown: PayslipItemBreakdown[];
    loanDeduction: number;
    notes: string;
  }) => { success: boolean; payslip?: Payslip; error?: string };
}

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

export const PayslipEditorModal: React.FC<PayslipEditorModalProps> = ({
  payslip,
  parentRun,
  currency,
  structureItems = [],
  onClose,
  onSave
}) => {
  const [basicSalary, setBasicSalary] = useState<number>(0);
  const [loanDeduction, setLoanDeduction] = useState<number>(0);
  const [items, setItems] = useState<PayslipItemBreakdown[]>([]);
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [showPayeFormula, setShowPayeFormula] = useState<boolean>(false);

  // Quick-add custom line state
  const [newCompName, setNewCompName] = useState('');
  const [newCompType, setNewCompType] = useState<'earning' | 'deduction'>('earning');
  const [newCompMode, setNewCompMode] = useState<'fixed' | 'percent'>('fixed');
  const [newCompValue, setNewCompValue] = useState<string>('');
  const [newCompBase, setNewCompBase] = useState<'basic' | 'gross'>('basic');

  useEffect(() => {
    if (!payslip) return;
    setBasicSalary(Number(payslip.basicSalary) || 0);
    setLoanDeduction(Number(payslip.loanDeduction) || 0);
    setItems(ensurePayslipBreakdown(payslip).map((it) => ({ ...it })));
    setNotes(payslip.notes || '');
    setErrorMsg('');
    setShowPayeFormula(false);
    setNewCompName('');
    setNewCompValue('');
    setNewCompMode('fixed');
  }, [payslip]);

  const previewTotals = useMemo(() => {
    return recalculatePayslipTotals({
      basicSalary,
      itemBreakdown: items,
      loanDeduction,
      recomputePercentageItems: false
    });
  }, [basicSalary, items, loanDeduction]);

  const payeDetails = useMemo(() => {
    const nhfAmt = previewTotals.itemBreakdown
      .filter(i => i.category === 'deduction' && (i.name.toLowerCase().includes('nhf') || i.name.toLowerCase().includes('housing fund')))
      .reduce((s, i) => s + i.amount, 0);
    return calculateNigerianPAYE({
      monthlyGross: previewTotals.grossPay,
      monthlyPension: previewTotals.pension,
      monthlyNhf: nhfAmt
    });
  }, [previewTotals]);

  if (!payslip) return null;

  const runStatus = parentRun?.status || 'Draft';
  const periodLabel = parentRun?.monthYear || 'Pay Period';
  const isPostFinalized = runStatus !== 'Draft';

  const handleRecalculatePercentages = () => {
    // Recompute every item that has a percentage > 0 against current Basic / Gross
    const unlocked = items.map((it) =>
      (Number(it.percentage) || 0) > 0 ? { ...it, isFixed: false } : it
    );
    const recomputed = recalculatePayslipTotals({
      basicSalary,
      itemBreakdown: unlocked,
      loanDeduction,
      recomputePercentageItems: true
    });
    setItems(recomputed.itemBreakdown);
  };

  const handleApplyCompanyStructure = () => {
    if (!structureItems || structureItems.length === 0) return;
    const rebuilt = buildBreakdownFromStructure(basicSalary, structureItems);
    setItems(rebuilt);
  };

  const handlePercentageChange = (idx: number, pctVal: number) => {
    const pct = Math.max(0, pctVal);
    setItems((prev) => {
      const updated = prev.map((it, i) =>
        i === idx ? { ...it, percentage: pct, isFixed: false } : it
      );
      const calc = recalculatePayslipTotals({
        basicSalary,
        itemBreakdown: updated,
        loanDeduction,
        recomputePercentageItems: true
      });
      // Preserve fixed amounts on all other rows, only refresh the modified percentage row
      return updated.map((it, i) =>
        i === idx ? { ...calc.itemBreakdown[i], isFixed: false } : prev[i]
      );
    });
  };

  const handleAmountChange = (idx: number, amtVal: number) => {
    const amt = Math.max(0, round2(amtVal));
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, amount: amt, isFixed: true } : it))
    );
  };

  const handleAddComponent = () => {
    const trimmed = newCompName.trim();
    const numericVal = Math.max(0, Number(newCompValue) || 0);
    if (!trimmed) {
      setErrorMsg('Enter a component name before adding.');
      return;
    }
    if (isPayeTaxItem({ itemId: '', name: trimmed })) {
      setErrorMsg('PAYE Income Tax is automatically calculated using fixed Nigerian statutory PITA brackets and cannot be added or edited manually.');
      return;
    }
    setErrorMsg('');

    let amount = round2(numericVal);
    let percentage = 0;
    let isFixed = true;

    if (newCompMode === 'percent') {
      percentage = numericVal;
      isFixed = false;
      const baseAmount = newCompBase === 'gross' ? previewTotals.grossPay : basicSalary;
      amount = round2(baseAmount * (percentage / 100));
    }

    setItems((prev) => [
      ...prev,
      {
        itemId: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        category: newCompType,
        basedOn: newCompBase,
        percentage,
        amount,
        isCustom: true,
        isFixed
      }
    ]);
    setNewCompName('');
    setNewCompValue('');
  };

  const handleSubmit = () => {
    setErrorMsg('');
    const cleanedItems = items
      .filter((it) => it.name.trim().length > 0)
      .map((it) => ({
        ...it,
        name: it.name.trim(),
        amount: Math.max(0, round2(it.amount)),
        percentage: Math.max(0, Number(it.percentage) || 0)
      }));

    const res = onSave({
      payslipId: payslip.id,
      basicSalary: Math.max(0, round2(basicSalary)),
      itemBreakdown: cleanedItems,
      loanDeduction: Math.max(0, round2(loanDeduction)),
      notes: notes.trim()
    });

    if (!res.success) {
      setErrorMsg(res.error || 'Unable to save payslip changes.');
      return;
    }
    onClose();
  };

  const earningsIndices = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.category === 'earning');

  const editableDeductionIndices = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.category === 'deduction' && !isPayeTaxItem(item));

  return (
    <Box
      position="fixed"
      inset="0"
      zIndex="1500"
      bg="rgba(15, 23, 42, 0.65)"
      display="flex"
      alignItems="center"
      justifyContent="center"
      p={{ base: 2, sm: 4 }}
      onClick={onClose}
    >
      <Box
        bg="white"
        borderRadius="16px"
        maxW={showPayeFormula ? '1060px' : '780px'}
        w="100%"
        p={{ base: 4, sm: 6 }}
        border="1px solid #e2e8f0"
        boxShadow="2xl"
        maxH="92vh"
        overflowY="auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <Flex justify="space-between" align="flex-start" borderBottom="1px solid #e2e8f0" pb={3} mb={4} gap={3}>
          <Box>
            <Flex align="center" gap={2} wrap="wrap">
              <Heading size="md" color="#0f172a">
                Edit Payslip — {payslip.employeeName}
              </Heading>
              <Badge
                size="xs"
                colorPalette={runStatus === 'Paid' ? 'green' : runStatus === 'Finalized' ? 'blue' : 'orange'}
              >
                {runStatus}
              </Badge>
            </Flex>
            <Text fontSize="xs" color="#64748b" mt={0.5}>
              {payslip.employeeCode} • {payslip.department} • {periodLabel} • Voucher #{payslip.id}
            </Text>
            {payslip.lastEditedAt && (
              <Text fontSize="10px" color="#64748b" mt={0.5}>
                Last edited {new Date(payslip.lastEditedAt).toLocaleString()}
                {payslip.lastEditedBy ? ` by ${payslip.lastEditedBy}` : ''}
              </Text>
            )}
          </Box>
          <Button size="xs" variant="ghost" onClick={onClose} aria-label="Close editor">
            <X size={16} />
          </Button>
        </Flex>

        <Stack gap={4}>
          {isPostFinalized && (
            <Flex
              align="flex-start"
              gap={2.5}
              p={3}
              bg="#eff6ff"
              border="1px solid #bfdbfe"
              borderRadius="10px"
              fontSize="xs"
              color="#1e3a8a"
            >
              <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <Text>
                This payslip belongs to a <strong>{runStatus}</strong> payroll run. Saving adjustments will automatically recalculate the parent payroll run totals and log your change in Audit Logs.
              </Text>
            </Flex>
          )}

          {errorMsg && (
            <Box p={3} bg="#fef2f2" border="1px solid #fecaca" borderRadius="10px" fontSize="xs" color="#b91c1c" fontWeight="medium">
              {errorMsg}
            </Box>
          )}

          {/* Core Numeric Inputs: Basic Salary & Loan Recovery */}
          <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
            <Box>
              <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                Basic Salary ({currency})
              </Text>
              <Input
                size="sm"
                type="number"
                min={0}
                step="0.01"
                value={basicSalary}
                onChange={(e) => setBasicSalary(Math.max(0, Number(e.target.value) || 0))}
              />
            </Box>
            <Box>
              <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                Loan / Salary Advance Recovery ({currency})
              </Text>
              <Input
                size="sm"
                type="number"
                min={0}
                step="0.01"
                value={loanDeduction}
                onChange={(e) => setLoanDeduction(Math.max(0, Number(e.target.value) || 0))}
              />
            </Box>
          </SimpleGrid>

          {/* Earnings & Allowances */}
          <Box p={3.5} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
            <Flex justify="space-between" align="center" mb={2.5} wrap="wrap" gap={2}>
              <Text fontSize="xs" fontWeight="bold" color="#2563eb" textTransform="uppercase">
                Earnings &amp; Allowances ({earningsIndices.length})
              </Text>
              <Flex gap={1.5} wrap="wrap">
                {structureItems.length > 0 && (
                  <Button
                    size="xs"
                    variant="outline"
                    bg="white"
                    onClick={handleApplyCompanyStructure}
                    title="Rebuild lines from company payroll structure using current Basic Salary"
                  >
                    <Sliders size={11} /> Apply Structure
                  </Button>
                )}
                <Button
                  size="xs"
                  variant="outline"
                  bg="white"
                  onClick={handleRecalculatePercentages}
                  title="Recalculate all percentage-based lines from current Basic/Gross"
                >
                  <RotateCcw size={11} /> Recalculate %
                </Button>
              </Flex>
            </Flex>

            {earningsIndices.length === 0 ? (
              <Text fontSize="xs" color="#64748b" py={2}>
                No earning/allowance components yet. Use "Add Custom Payslip Component" below to add bonuses, overtime, or allowances.
              </Text>
            ) : (
              <Stack gap={2}>
                <Flex gap={2} px={1} fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase">
                  <Box flex="1">Component Name</Box>
                  <Box w="78px" textAlign="right">Rate %</Box>
                  <Box w="125px" textAlign="right">Amount ({currency})</Box>
                  <Box w="30px" />
                </Flex>
                {earningsIndices.map(({ item, index }) => (
                  <Flex key={`earn-${item.itemId}-${index}`} gap={2} align="center">
                    <Input
                      size="xs"
                      bg="white"
                      flex="1"
                      value={item.name}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, i) => (i === index ? { ...it, name: e.target.value } : it))
                        )
                      }
                    />
                    <Input
                      size="xs"
                      bg="white"
                      w="78px"
                      type="number"
                      min={0}
                      max={200}
                      step="0.5"
                      textAlign="right"
                      value={item.percentage || 0}
                      onChange={(e) => handlePercentageChange(index, Number(e.target.value) || 0)}
                      title={`Percentage of ${item.basedOn === 'gross' ? 'Gross Pay' : 'Basic Salary'}`}
                    />
                    <Input
                      size="xs"
                      bg="white"
                      w="125px"
                      type="number"
                      min={0}
                      step="0.01"
                      textAlign="right"
                      fontFamily="mono"
                      value={item.amount}
                      onChange={(e) => handleAmountChange(index, Number(e.target.value) || 0)}
                    />
                    <Button
                      size="xs"
                      variant="ghost"
                      colorPalette="red"
                      w="30px"
                      px={0}
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 size={13} />
                    </Button>
                  </Flex>
                ))}
              </Stack>
            )}
          </Box>

          {/* Statutory & Other Deductions */}
          <Box p={3.5} bg="#fef2f2" borderRadius="10px" border="1px solid #fecaca">
            <Flex justify="space-between" align="center" mb={2.5} wrap="wrap" gap={2}>
              <Text fontSize="xs" fontWeight="bold" color="#dc2626" textTransform="uppercase">
                Statutory &amp; Other Deductions ({editableDeductionIndices.length + 1})
              </Text>
              <Badge size="xs" colorPalette="gray" variant="subtle">
                <Lock size={10} style={{ display: 'inline', marginRight: 3 }} />
                PAYE Auto-Calculated (NG PITA)
              </Badge>
            </Flex>

            {/* Locked Nigerian Statutory PAYE Income Tax Row */}
            <Box
              p={2.5}
              mb={3}
              bg="white"
              borderRadius="8px"
              border="1px solid #e2e8f0"
            >
              <Flex justify="space-between" align="center" gap={2} wrap="wrap">
                <Flex align="center" gap={2} minW="0" flex="1">
                  <Flex
                    w="24px"
                    h="24px"
                    borderRadius="6px"
                    bg="#f1f5f9"
                    color="#475569"
                    align="center"
                    justify="center"
                    flexShrink={0}
                  >
                    <Lock size={12} />
                  </Flex>
                  <Box minW="0">
                    <Flex align="center" gap={1.5} wrap="wrap">
                      <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                        PAYE Personal Income Tax
                      </Text>
                      <Badge size="xs" colorPalette="blue" variant="subtle" fontSize="9px">
                        Locked • Statutory NG Rate
                      </Badge>
                    </Flex>
                    <Text fontSize="10px" color="#64748b">
                      Auto-computed per Nigerian PITA (CRA {currency}{payeDetails.cra.toLocaleString()}/yr, Taxable {currency}{payeDetails.chargeableAnnualIncome.toLocaleString()}/yr, 7%–24% bands)
                    </Text>
                  </Box>
                </Flex>
                <Flex align="center" gap={3} flexShrink={0}>
                  <Button
                    size="2xs"
                    variant="outline"
                    colorPalette="blue"
                    onClick={() => setShowPayeFormula(prev => !prev)}
                  >
                    {showPayeFormula ? 'Hide Formula' : 'View Formula'}
                  </Button>
                  <Box textAlign="right">
                    <Text fontSize="10px" color="#64748b">Eff. Rate</Text>
                    <Text fontSize="xs" fontWeight="bold" fontFamily="mono" color="#334155">
                      {payeDetails.effectiveRate.toFixed(2)}%
                    </Text>
                  </Box>
                  <Box textAlign="right" minW="100px">
                    <Text fontSize="10px" color="#64748b">Monthly PAYE</Text>
                    <Text fontSize="xs" fontWeight="black" fontFamily="mono" color="#dc2626">
                      -{currency} {previewTotals.tax.toLocaleString()}
                    </Text>
                  </Box>
                </Flex>
              </Flex>
              {showPayeFormula && (
                <Box mt={3}>
                  <SimplifiedTaxFormulaCard
                    compact
                    currency={currency}
                    defaultMonthlyGross={Math.round(previewTotals.grossPay)}
                  />
                </Box>
              )}
            </Box>

            {editableDeductionIndices.length === 0 ? (
              <Text fontSize="xs" color="#991b1b" py={1}>
                No additional editable deductions. Add pension, NHF, or custom deductions below if needed.
              </Text>
            ) : (
              <Stack gap={2}>
                <Flex gap={2} px={1} fontSize="10px" fontWeight="bold" color="#991b1b" textTransform="uppercase">
                  <Box flex="1">Editable Deduction Name</Box>
                  <Box w="78px" textAlign="right">Rate %</Box>
                  <Box w="125px" textAlign="right">Amount ({currency})</Box>
                  <Box w="30px" />
                </Flex>
                {editableDeductionIndices.map(({ item, index }) => (
                  <Flex key={`ded-${item.itemId}-${index}`} gap={2} align="center">
                    <Input
                      size="xs"
                      bg="white"
                      flex="1"
                      value={item.name}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, i) => (i === index ? { ...it, name: e.target.value } : it))
                        )
                      }
                    />
                    <Input
                      size="xs"
                      bg="white"
                      w="78px"
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      textAlign="right"
                      value={item.percentage || 0}
                      onChange={(e) => handlePercentageChange(index, Number(e.target.value) || 0)}
                      title={`Percentage of ${item.basedOn === 'gross' ? 'Gross Pay' : 'Basic Salary'}`}
                    />
                    <Input
                      size="xs"
                      bg="white"
                      w="125px"
                      type="number"
                      min={0}
                      step="0.01"
                      textAlign="right"
                      fontFamily="mono"
                      value={item.amount}
                      onChange={(e) => handleAmountChange(index, Number(e.target.value) || 0)}
                    />
                    <Button
                      size="xs"
                      variant="ghost"
                      colorPalette="red"
                      w="30px"
                      px={0}
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 size={13} />
                    </Button>
                  </Flex>
                ))}
              </Stack>
            )}
          </Box>

          {/* Add Custom Payslip Component */}
          <Box p={3.5} bg="white" borderRadius="10px" border="1px dashed #cbd5e1">
            <Text fontSize="11px" fontWeight="bold" color="#334155" mb={2}>
              Add Custom Payslip Component (Bonus, Overtime, Reimbursement, Penalty, etc.)
            </Text>
            <Flex gap={2} wrap="wrap" align="center">
              <Input
                size="xs"
                flex="1"
                minW="150px"
                placeholder="Component name"
                value={newCompName}
                onChange={(e) => setNewCompName(e.target.value)}
              />
              <NativeSelect.Root size="xs" w="122px">
                <NativeSelect.Field
                  value={newCompType}
                  onChange={(e) => setNewCompType(e.target.value as 'earning' | 'deduction')}
                >
                  <option value="earning">Earning (+)</option>
                  <option value="deduction">Deduction (-)</option>
                </NativeSelect.Field>
              </NativeSelect.Root>
              <NativeSelect.Root size="xs" w="105px">
                <NativeSelect.Field
                  value={newCompMode}
                  onChange={(e) => setNewCompMode(e.target.value as 'fixed' | 'percent')}
                >
                  <option value="fixed">Fixed ({currency})</option>
                  <option value="percent">% Rate</option>
                </NativeSelect.Field>
              </NativeSelect.Root>
              {newCompMode === 'percent' && (
                <NativeSelect.Root size="xs" w="95px">
                  <NativeSelect.Field
                    value={newCompBase}
                    onChange={(e) => setNewCompBase(e.target.value as 'basic' | 'gross')}
                  >
                    <option value="basic">of Basic</option>
                    <option value="gross">of Gross</option>
                  </NativeSelect.Field>
                </NativeSelect.Root>
              )}
              <Input
                size="xs"
                w="105px"
                type="number"
                min={0}
                step="0.01"
                placeholder={newCompMode === 'percent' ? 'Rate %' : 'Amount'}
                value={newCompValue}
                onChange={(e) => setNewCompValue(e.target.value)}
              />
              <Button size="xs" colorPalette="blue" variant="outline" onClick={handleAddComponent}>
                <Plus size={12} /> Add
              </Button>
            </Flex>
          </Box>

          {/* Adjustment Notes / Remarks */}
          <Box>
            <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
              Adjustment Reason / Payslip Remarks (Optional)
            </Text>
            <Textarea
              size="xs"
              rows={2}
              placeholder="e.g. Added weekend site overtime allowance / Corrected PAYE tax withholding..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Box>

          {/* Live Reconciled Totals */}
          <SimpleGrid columns={{ base: 2, sm: 4 }} gap={2.5} p={3.5} bg="#0f172a" color="white" borderRadius="12px">
            <Box>
              <Text fontSize="10px" color="#94a3b8" textTransform="uppercase">Allowances</Text>
              <Text fontSize="sm" fontWeight="bold" fontFamily="mono" color="white">
                +{currency} {previewTotals.allowances.toLocaleString()}
              </Text>
            </Box>
            <Box>
              <Text fontSize="10px" color="#94a3b8" textTransform="uppercase">Gross Pay</Text>
              <Text fontSize="sm" fontWeight="bold" fontFamily="mono" color="#93c5fd">
                {currency} {previewTotals.grossPay.toLocaleString()}
              </Text>
            </Box>
            <Box>
              <Text fontSize="10px" color="#94a3b8" textTransform="uppercase">Total Deductions</Text>
              <Text fontSize="sm" fontWeight="bold" fontFamily="mono" color="#fca5a5">
                -{currency} {previewTotals.totalDeductions.toLocaleString()}
              </Text>
            </Box>
            <Box>
              <Text fontSize="10px" color="#94a3b8" textTransform="uppercase">Net Take-Home</Text>
              <Text fontSize="sm" fontWeight="black" fontFamily="mono" color="#60a5fa">
                {currency} {previewTotals.netPay.toLocaleString()}
              </Text>
            </Box>
          </SimpleGrid>

          {/* Actions */}
          <Flex justify="flex-end" gap={2} pt={1}>
            <Button size="sm" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" colorPalette="blue" onClick={handleSubmit} fontWeight="bold">
              <Save size={14} /> Save Payslip Changes
            </Button>
          </Flex>
        </Stack>
      </Box>
    </Box>
  );
};
