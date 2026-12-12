import React, { useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Card,
  Flex,
  Heading,
  Input,
  SimpleGrid,
  Stack,
  Table,
  Text
} from '@chakra-ui/react';
import { Calculator, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { calculateNigerianPAYE } from '../../../services/payrollService';

const TAX_BANDS = [
  { band: 'First 300,000', limit: 300000, rate: 0.07, label: '7%' },
  { band: 'Next 300,000', limit: 300000, rate: 0.11, label: '11%' },
  { band: 'Next 500,000', limit: 500000, rate: 0.15, label: '15%' },
  { band: 'Next 500,000', limit: 500000, rate: 0.19, label: '19%' },
  { band: 'Next 1,600,000', limit: 1600000, rate: 0.21, label: '21%' },
  { band: 'Above 3,200,000', limit: Infinity, rate: 0.24, label: '24%' }
];

export interface SimplifiedTaxFormulaCardProps {
  currency?: string;
  compact?: boolean;
  defaultMonthlyGross?: number;
  pensionRatePct?: number;
  nhfRatePct?: number;
}

export const SimplifiedTaxFormulaCard: React.FC<SimplifiedTaxFormulaCardProps> = ({
  currency = '₦',
  compact = false,
  defaultMonthlyGross = 450000,
  pensionRatePct = 8,
  nhfRatePct = 2.5
}) => {
  const [sampleMonthlyGross, setSampleMonthlyGross] = useState<string>(String(defaultMonthlyGross));
  const [includePension, setIncludePension] = useState(true);
  const [includeNhf, setIncludeNhf] = useState(true);

  const numericGross = Math.max(0, Number(sampleMonthlyGross) || 0);
  // Estimate Basic at ~72.7% of Gross when allowances = 37.5% of Basic
  const estimatedBasic = numericGross > 0 ? Math.round((numericGross / 1.375) * 100) / 100 : 0;
  const samplePension = includePension ? Math.round(estimatedBasic * (pensionRatePct / 100) * 100) / 100 : 0;
  const sampleNhf = includeNhf ? Math.round(estimatedBasic * (nhfRatePct / 100) * 100) / 100 : 0;

  const result = useMemo(
    () =>
      calculateNigerianPAYE({
        monthlyGross: numericGross,
        monthlyPension: samplePension,
        monthlyNhf: sampleNhf
      }),
    [numericGross, samplePension, sampleNhf]
  );

  const bandBreakdown = useMemo(() => {
    let remaining = result.chargeableAnnualIncome;
    return TAX_BANDS.map((b) => {
      const slice = Math.max(0, Math.min(remaining, b.limit));
      remaining = Math.max(0, remaining - slice);
      return {
        ...b,
        taxableSlice: slice,
        taxAmount: Math.round(slice * b.rate * 100) / 100
      };
    });
  }, [result.chargeableAnnualIncome]);

  return (
    <Card.Root bg="white" borderRadius="16px" border="1px solid #e2e8f0" boxShadow="xs" overflow="hidden">
      <Box p={compact ? 3.5 : 4.5} borderBottom="1px solid #e2e8f0" bg="#f8fafc">
        <Flex justify="space-between" align="center" wrap="wrap" gap={2}>
          <Flex align="center" gap={2.5}>
            <Box p={2} bg="#eff6ff" color="#2563eb" borderRadius="10px">
              <ShieldCheck size={18} />
            </Box>
            <Box>
              <Heading size={compact ? 'xs' : 'sm'} color="#0f172a">
                Simple PAYE Tax Formula
              </Heading>
              <Text fontSize="xs" color="#64748b">
                Nigerian PITA (Auto-calculated)
              </Text>
            </Box>
          </Flex>
          <Badge size="xs" colorPalette="blue" variant="subtle">
            7% – 24% Bands
          </Badge>
        </Flex>
      </Box>

      <Stack gap={compact ? 3.5 : 4} p={compact ? 3.5 : 4.5}>
        {/* 4-Step Simplified Equation */}
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={3}>
          <Box p={3} bg="#f8fafc" borderRadius="12px" border="1px solid #e2e8f0">
            <Text fontSize="10px" fontWeight="bold" color="#2563eb" textTransform="uppercase">
              1. Annual Pay
            </Text>
            <Text fontSize="sm" fontWeight="bold" color="#0f172a" mt={0.5}>
              Monthly Gross × 12
            </Text>
            <Text fontSize="11px" color="#64748b" mt={0.5}>
              Basic + Allowances
            </Text>
          </Box>

          <Box p={3} bg="#f8fafc" borderRadius="12px" border="1px solid #e2e8f0">
            <Text fontSize="10px" fontWeight="bold" color="#2563eb" textTransform="uppercase">
              2. Reliefs
            </Text>
            <Text fontSize="sm" fontWeight="bold" color="#0f172a" mt={0.5}>
              CRA + Pension + NHF
            </Text>
            <Text fontSize="11px" color="#64748b" mt={0.5}>
              CRA: {currency}200k + 20% Gross
            </Text>
          </Box>

          <Box p={3} bg="#f8fafc" borderRadius="12px" border="1px solid #e2e8f0">
            <Text fontSize="10px" fontWeight="bold" color="#2563eb" textTransform="uppercase">
              3. Taxable Pay
            </Text>
            <Text fontSize="sm" fontWeight="bold" color="#0f172a" mt={0.5}>
              Annual Pay − Reliefs
            </Text>
            <Text fontSize="11px" color="#64748b" mt={0.5}>
              {currency}0 tax if ≤ {currency}360k/yr
            </Text>
          </Box>

          <Box p={3} bg="#eff6ff" borderRadius="12px" border="1px solid #bfdbfe">
            <Text fontSize="10px" fontWeight="bold" color="#1d4ed8" textTransform="uppercase">
              4. Monthly Tax
            </Text>
            <Text fontSize="sm" fontWeight="bold" color="#0f172a" mt={0.5}>
              Band Tax ÷ 12
            </Text>
            <Text fontSize="11px" color="#475569" mt={0.5}>
              Or 1% Gross min
            </Text>
          </Box>
        </SimpleGrid>

        {/* Interactive Estimator + Tax Band Table */}
        <SimpleGrid columns={{ base: 1, lg: 2 }} gap={4}>
          <Box p={3.5} bg="#f8fafc" borderRadius="12px" border="1px solid #e2e8f0">
            <Flex align="center" gap={2} mb={2.5}>
              <Calculator size={15} color="#2563eb" />
              <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                Quick Estimator
              </Text>
            </Flex>

            <Flex gap={3} align="flex-end" wrap="wrap" mb={3}>
              <Box flex="1" minW="150px">
                <Text fontSize="11px" fontWeight="bold" color="#475569" mb={1}>
                  Monthly Gross ({currency})
                </Text>
                <Input
                  size="sm"
                  type="number"
                  min={0}
                  bg="white"
                  value={sampleMonthlyGross}
                  onChange={(e) => setSampleMonthlyGross(e.target.value)}
                />
              </Box>
              <Flex gap={3} pb={1.5} fontSize="xs" color="#334155">
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={includePension}
                    onChange={(e) => setIncludePension(e.target.checked)}
                  />
                  Pension ({pensionRatePct}%)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={includeNhf}
                    onChange={(e) => setIncludeNhf(e.target.checked)}
                  />
                  NHF ({nhfRatePct}%)
                </label>
              </Flex>
            </Flex>

            <Stack gap={1.5} bg="white" p={3} borderRadius="10px" border="1px solid #e2e8f0" fontSize="xs">
              <Flex justify="space-between">
                <Text color="#64748b">Annual Pay</Text>
                <Text fontWeight="bold" fontFamily="mono" color="#0f172a">
                  {currency}{result.annualGross.toLocaleString()}
                </Text>
              </Flex>
              <Flex justify="space-between">
                <Text color="#64748b">CRA Relief</Text>
                <Text fontWeight="semibold" fontFamily="mono" color="#334155">
                  -{currency}{result.cra.toLocaleString()}
                </Text>
              </Flex>
              <Flex justify="space-between">
                <Text color="#64748b">Pension &amp; NHF</Text>
                <Text fontWeight="semibold" fontFamily="mono" color="#334155">
                  -{currency}{result.taxExemptDeductions.toLocaleString()}
                </Text>
              </Flex>
              <Flex justify="space-between" pt={1.5} borderTop="1px dashed #e2e8f0">
                <Text fontWeight="bold" color="#0f172a">Taxable Pay</Text>
                <Text fontWeight="bold" fontFamily="mono" color="#2563eb">
                  {currency}{result.chargeableAnnualIncome.toLocaleString()}
                </Text>
              </Flex>
              <Flex justify="space-between" pt={1.5} borderTop="1px solid #e2e8f0" align="center">
                <Box>
                  <Text fontWeight="bold" color="#0f172a">Monthly PAYE</Text>
                  <Text fontSize="10px" color="#64748b">
                    {result.effectiveRate.toFixed(2)}% rate ({currency}{result.annualTax.toLocaleString()}/yr)
                  </Text>
                </Box>
                <Text fontSize="md" fontWeight="black" fontFamily="mono" color="#0f172a">
                  {currency}{result.monthlyTax.toLocaleString()}
                </Text>
              </Flex>
            </Stack>
          </Box>

          {/* Tax Bands Table */}
          <Box bg="white" borderRadius="12px" border="1px solid #e2e8f0" overflow="hidden">
            <Flex justify="space-between" align="center" px={3.5} py={2.5} bg="#f8fafc" borderBottom="1px solid #e2e8f0">
              <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                Tax Bands
              </Text>
              <Text fontSize="10px" color="#64748b">Annual Rates</Text>
            </Flex>
            <Table.Root size="sm" striped>
              <Table.Header bg="#ffffff">
                <Table.Row>
                  <Table.ColumnHeader fontSize="10px">Band</Table.ColumnHeader>
                  <Table.ColumnHeader fontSize="10px" textAlign="center">Rate</Table.ColumnHeader>
                  <Table.ColumnHeader fontSize="10px" textAlign="right">Slice</Table.ColumnHeader>
                  <Table.ColumnHeader fontSize="10px" textAlign="right">Tax</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {bandBreakdown.map((b, idx) => (
                  <Table.Row key={`${b.band}-${b.label}-${idx}`}>
                    <Table.Cell fontSize="11px" color="#0f172a" fontWeight={b.taxableSlice > 0 ? 'semibold' : 'normal'}>
                      {b.band.replace(/\d[\d,]*/g, (m) => `${currency}${m}`)}
                    </Table.Cell>
                    <Table.Cell textAlign="center">
                      <Badge size="xs" colorPalette={b.taxableSlice > 0 ? 'blue' : 'gray'} variant="subtle">
                        {b.label}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="11px" fontFamily="mono" color="#475569">
                      {currency}{b.taxableSlice.toLocaleString()}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="11px" fontFamily="mono" fontWeight="bold" color="#0f172a">
                      {currency}{b.taxAmount.toLocaleString()}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
            <Flex align="center" gap={1.5} px={3.5} py={2} bg="#f8fafc" borderTop="1px solid #e2e8f0" fontSize="10px" color="#64748b">
              <CheckCircle2 size={12} color="#2563eb" />
              <Text>
                Min tax: 1% of Annual Gross (above {currency}360k/yr).
              </Text>
            </Flex>
          </Box>
        </SimpleGrid>
      </Stack>
    </Card.Root>
  );
};
