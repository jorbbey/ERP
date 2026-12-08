import React, { useMemo, useState } from 'react';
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
import { X, Layers, Lock, Save, AlertCircle } from 'lucide-react';
import type { Payslip, PayrollRun, PayrollCalculationItem } from '../../../types';
import {
  BulkPayslipUpdateOperation,
  isPayeTaxItem
} from '../../../services/payrollService';

interface BulkPayslipEditModalProps {
  isOpen: boolean;
  selectedPayslips: Payslip[];
  payrollRuns: PayrollRun[];
  currency: string;
  structureItems?: PayrollCalculationItem[];
  onClose: () => void;
  onApply: (
    payslipIds: number[],
    operation: BulkPayslipUpdateOperation
  ) => { success: boolean; updatedCount: number; error?: string };
}

export const BulkPayslipEditModal: React.FC<BulkPayslipEditModalProps> = ({
  isOpen,
  selectedPayslips,
  payrollRuns,
  currency,
  structureItems = [],
  onClose,
  onApply
}) => {
  const [mode, setMode] = useState<BulkPayslipUpdateOperation['mode']>('upsert_component');
  const [componentCategory, setComponentCategory] = useState<'earning' | 'deduction'>('earning');
  const [componentName, setComponentName] = useState<string>('');
  const [componentValueMode, setComponentValueMode] = useState<'fixed' | 'percent'>('fixed');
  const [componentBasedOn, setComponentBasedOn] = useState<'basic' | 'gross'>('basic');
  const [numericValue, setNumericValue] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const suggestedComponents = useMemo(() => {
    const names = new Set<string>();
    structureItems
      .filter(i => i.category === componentCategory && !isPayeTaxItem({ itemId: i.id, name: i.name }))
      .forEach(i => names.add(i.name));
    selectedPayslips.forEach(slip => {
      (slip.itemBreakdown || [])
        .filter(b => b.category === componentCategory && !isPayeTaxItem(b))
        .forEach(b => names.add(b.name));
    });
    return Array.from(names);
  }, [structureItems, selectedPayslips, componentCategory]);

  if (!isOpen || selectedPayslips.length === 0) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (mode === 'upsert_component' || mode === 'remove_component') {
      const trimmed = componentName.trim();
      if (!trimmed) {
        setErrorMsg('Please select or enter the payslip component name to update.');
        return;
      }
      if (isPayeTaxItem({ itemId: '', name: trimmed })) {
        setErrorMsg('PAYE Income Tax is automatically calculated under Nigerian PITA rates and cannot be manually edited.');
        return;
      }
    }

    if (mode !== 'remove_component' && mode !== 'set_notes') {
      if (numericValue.trim() === '' || Number.isNaN(Number(numericValue))) {
        setErrorMsg('Please enter a valid numeric value.');
        return;
      }
      if (mode !== 'adjust_basic_percent' && Number(numericValue) < 0) {
        setErrorMsg('Amount or rate cannot be negative.');
        return;
      }
    }

    if (mode === 'set_notes' && !notes.trim()) {
      setErrorMsg('Enter an adjustment note/remark to apply to the selected payslips.');
      return;
    }

    const res = onApply(
      selectedPayslips.map(s => s.id),
      {
        mode,
        numericValue: numericValue.trim() !== '' ? Number(numericValue) : undefined,
        componentName: componentName.trim() || undefined,
        componentCategory,
        componentValueMode,
        componentBasedOn,
        notes: notes.trim() || undefined
      }
    );

    if (!res.success) {
      setErrorMsg(res.error || 'Bulk payslip update failed.');
      return;
    }

    setComponentName('');
    setNumericValue('');
    setNotes('');
    onClose();
  };

  return (
    <Box
      position="fixed"
      inset="0"
      zIndex="1550"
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
        maxW="680px"
        w="100%"
        p={{ base: 4, sm: 6 }}
        border="1px solid #e2e8f0"
        boxShadow="2xl"
        maxH="92vh"
        overflowY="auto"
        onClick={e => e.stopPropagation()}
      >
        <Flex justify="space-between" align="flex-start" borderBottom="1px solid #e2e8f0" pb={3} mb={4}>
          <Box>
            <Flex align="center" gap={2}>
              <Flex w="30px" h="30px" borderRadius="8px" bg="#eff6ff" color="#2563eb" align="center" justify="center">
                <Layers size={16} />
              </Flex>
              <Heading size="md" color="#0f172a">
                Bulk Edit Payslips ({selectedPayslips.length} Selected)
              </Heading>
            </Flex>
            <Text fontSize="xs" color="#64748b" mt={1}>
              Update a single element across all selected staff payslips at once. Nigerian PITA PAYE tax and payroll run totals recalculate automatically.
            </Text>
          </Box>
          <Button size="xs" variant="ghost" onClick={onClose} aria-label="Close bulk editor">
            <X size={16} />
          </Button>
        </Flex>

        <form onSubmit={handleSubmit}>
          <Stack gap={4}>
            {errorMsg && (
              <Flex gap={2} align="center" p={3} bg="#fef2f2" border="1px solid #fecaca" borderRadius="10px" fontSize="xs" color="#b91c1c">
                <AlertCircle size={15} />
                <Text fontWeight="semibold">{errorMsg}</Text>
              </Flex>
            )}

            {/* Locked PAYE Notice */}
            <Flex
              align="center"
              gap={2.5}
              p={3}
              bg="#f8fafc"
              border="1px solid #e2e8f0"
              borderRadius="10px"
              fontSize="xs"
              color="#334155"
            >
              <Lock size={14} color="#2563eb" style={{ flexShrink: 0 }} />
              <Text>
                <strong>PAYE Income Tax is locked</strong> and will automatically recompute for each staff member using official Nigerian PITA progressive tax brackets (7%–24%) after your bulk adjustment.
              </Text>
            </Flex>

            {/* Operation Selector */}
            <Box>
              <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                What element would you like to update across all {selectedPayslips.length} payslips?
              </Text>
              <NativeSelect.Root size="sm">
                <NativeSelect.Field
                  value={mode}
                  onChange={e => {
                    setMode(e.target.value as BulkPayslipUpdateOperation['mode']);
                    setErrorMsg('');
                  }}
                >
                  <option value="upsert_component">Add or Update an Allowance / Deduction Component</option>
                  <option value="remove_component">Remove an Allowance / Non-PAYE Deduction Component</option>
                  <option value="adjust_basic_percent">Adjust Basic Salary by Percentage (+/- %)</option>
                  <option value="set_basic_salary">Set Fixed Basic Salary ({currency})</option>
                  <option value="set_loan_deduction">Set Loan / Advance Recovery ({currency})</option>
                  <option value="set_notes">Set Payslip Remarks / Adjustment Note</option>
                </NativeSelect.Field>
              </NativeSelect.Root>
            </Box>

            {/* Dynamic Controls per Mode */}
            {(mode === 'upsert_component' || mode === 'remove_component') && (
              <Box p={3.5} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                <Stack gap={3}>
                  <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Component Type</Text>
                      <NativeSelect.Root size="sm">
                        <NativeSelect.Field
                          value={componentCategory}
                          onChange={e => setComponentCategory(e.target.value as 'earning' | 'deduction')}
                        >
                          <option value="earning">Earning / Allowance (+)</option>
                          <option value="deduction">Deduction (-) — Non-PAYE</option>
                        </NativeSelect.Field>
                      </NativeSelect.Root>
                    </Box>
                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Component Name *</Text>
                      <Input
                        size="sm"
                        bg="white"
                        placeholder={componentCategory === 'earning' ? 'e.g. Site Overtime Bonus, Housing Allowance' : 'e.g. Welfare Levy, Union Dues'}
                        value={componentName}
                        onChange={e => setComponentName(e.target.value)}
                      />
                    </Box>
                  </SimpleGrid>

                  {suggestedComponents.length > 0 && (
                    <Box>
                      <Text fontSize="10px" fontWeight="bold" color="#64748b" mb={1} textTransform="uppercase">
                        Quick-Pick Existing Component
                      </Text>
                      <Flex gap={1.5} wrap="wrap">
                        {suggestedComponents.map(name => (
                          <Button
                            key={name}
                            type="button"
                            size="xs"
                            variant={componentName.toLowerCase() === name.toLowerCase() ? 'solid' : 'outline'}
                            colorPalette={componentName.toLowerCase() === name.toLowerCase() ? 'blue' : 'gray'}
                            bg={componentName.toLowerCase() === name.toLowerCase() ? '#2563eb' : 'white'}
                            onClick={() => setComponentName(name)}
                          >
                            {name}
                          </Button>
                        ))}
                      </Flex>
                    </Box>
                  )}

                  {mode === 'upsert_component' && (
                    <SimpleGrid columns={{ base: 1, sm: 3 }} gap={3}>
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Value Mode</Text>
                        <NativeSelect.Root size="sm">
                          <NativeSelect.Field
                            value={componentValueMode}
                            onChange={e => setComponentValueMode(e.target.value as 'fixed' | 'percent')}
                          >
                            <option value="fixed">Fixed Amount ({currency})</option>
                            <option value="percent">Percentage (%)</option>
                          </NativeSelect.Field>
                        </NativeSelect.Root>
                      </Box>
                      {componentValueMode === 'percent' && (
                        <Box>
                          <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>Based On</Text>
                          <NativeSelect.Root size="sm">
                            <NativeSelect.Field
                              value={componentBasedOn}
                              onChange={e => setComponentBasedOn(e.target.value as 'basic' | 'gross')}
                            >
                              <option value="basic">Basic Salary</option>
                              <option value="gross">Gross Pay</option>
                            </NativeSelect.Field>
                          </NativeSelect.Root>
                        </Box>
                      )}
                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                          {componentValueMode === 'percent' ? 'Rate (%)' : `Amount (${currency})`} *
                        </Text>
                        <Input
                          size="sm"
                          bg="white"
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder={componentValueMode === 'percent' ? 'e.g. 10' : 'e.g. 25000'}
                          value={numericValue}
                          onChange={e => setNumericValue(e.target.value)}
                        />
                      </Box>
                    </SimpleGrid>
                  )}
                </Stack>
              </Box>
            )}

            {(mode === 'set_basic_salary' || mode === 'adjust_basic_percent' || mode === 'set_loan_deduction') && (
              <Box p={3.5} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                  {mode === 'adjust_basic_percent'
                    ? 'Percentage Adjustment (e.g. 10 for +10% raise, -5 for -5% reduction)'
                    : mode === 'set_basic_salary'
                    ? `New Basic Salary (${currency})`
                    : `Loan / Salary Advance Recovery (${currency})`}
                </Text>
                <Input
                  size="sm"
                  bg="white"
                  type="number"
                  step="0.01"
                  min={mode === 'adjust_basic_percent' ? -90 : 0}
                  placeholder={mode === 'adjust_basic_percent' ? 'e.g. 5' : 'e.g. 150000'}
                  value={numericValue}
                  onChange={e => setNumericValue(e.target.value)}
                />
                {mode !== 'set_loan_deduction' && (
                  <Text fontSize="11px" color="#64748b" mt={1.5}>
                    Percentage-based allowances, pension, and Nigerian PITA PAYE tax will automatically recalculate from the updated Basic Salary.
                  </Text>
                )}
              </Box>
            )}

            {/* Notes / Audit Reason */}
            <Box>
              <Text fontSize="xs" fontWeight="bold" color="#334155" mb={1}>
                {mode === 'set_notes' ? 'Payslip Remarks *' : 'Bulk Adjustment Reason / Audit Note (Optional)'}
              </Text>
              <Textarea
                size="xs"
                rows={2}
                placeholder="e.g. Applied Q4 site hazard bonus to field engineers..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
              />
            </Box>

            {/* Selected Staff Preview */}
            <Box>
              <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1.5} textTransform="uppercase">
                Affected Staff Payslips ({selectedPayslips.length})
              </Text>
              <Box maxH="145px" overflowY="auto" border="1px solid #e2e8f0" borderRadius="10px" p={2} bg="#ffffff">
                <Stack gap={1}>
                  {selectedPayslips.map(slip => {
                    const run = payrollRuns.find(r => r.id === slip.payrollRunId);
                    return (
                      <Flex key={slip.id} justify="space-between" align="center" px={2} py={1} borderRadius="6px" bg="#f8fafc" fontSize="xs">
                        <Box>
                          <Text fontWeight="semibold" color="#0f172a">
                            {slip.employeeName} <Text as="span" color="#64748b" fontWeight="normal">({slip.employeeCode})</Text>
                          </Text>
                        </Box>
                        <Flex align="center" gap={2}>
                          <Badge size="xs" colorPalette="gray" variant="subtle">{run?.monthYear || 'Period'}</Badge>
                          <Text fontFamily="mono" fontSize="11px" color="#334155">
                            Net {currency}{slip.netPay.toLocaleString()}
                          </Text>
                        </Flex>
                      </Flex>
                    );
                  })}
                </Stack>
              </Box>
            </Box>

            {/* Actions */}
            <Flex justify="flex-end" gap={2} pt={2} borderTop="1px solid #e2e8f0">
              <Button size="sm" variant="outline" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} type="submit" fontWeight="bold">
                <Save size={14} /> Apply to {selectedPayslips.length} Payslips
              </Button>
            </Flex>
          </Stack>
        </form>
      </Box>
    </Box>
  );
};
