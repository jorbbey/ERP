import React, { useMemo, useState } from 'react';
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
  Stack
} from '@chakra-ui/react';
import {
  PieChart as PieChartIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Calendar,
  TrendingUp,
  Layers
} from 'lucide-react';
import type { PayrollRun, Payslip } from '../../../types';
import {
  MonthCalendarFilter,
  formatMonthYearKey,
  formatMonthYearLabel,
  normalizePeriodToKey,
  parseMonthYear
} from './MonthCalendarFilter';

interface MonthlyPayrollAggregate {
  monthKey: string; // YYYY-MM or fallback
  monthLabel: string;
  runIds: number[];
  statuses: string[];
  staffCount: number;
  sentCount: number;
  basicTotal: number;
  allowancesTotal: number;
  grossTotal: number;
  payeTaxTotal: number;
  pensionTotal: number;
  otherDeductionsTotal: number;
  loanRecoveryTotal: number;
  totalDeductions: number;
  netDisbursement: number;
  processedDate: string;
}

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export function buildMonthlyPayrollAggregates(
  payrollRuns: PayrollRun[],
  payslips: Payslip[]
): MonthlyPayrollAggregate[] {
  const map = new Map<string, MonthlyPayrollAggregate>();

  payrollRuns.forEach(run => {
    const key = normalizePeriodToKey(run.monthYear) || run.monthYear;
    const parsed = parseMonthYear(run.monthYear);
    const label = parsed ? formatMonthYearLabel(parsed.year, parsed.monthIndex) : run.monthYear;
    const runSlips = payslips.filter(s => s.payrollRunId === run.id);

    const existing = map.get(key) || {
      monthKey: key,
      monthLabel: label,
      runIds: [],
      statuses: [],
      staffCount: 0,
      sentCount: 0,
      basicTotal: 0,
      allowancesTotal: 0,
      grossTotal: 0,
      payeTaxTotal: 0,
      pensionTotal: 0,
      otherDeductionsTotal: 0,
      loanRecoveryTotal: 0,
      totalDeductions: 0,
      netDisbursement: 0,
      processedDate: run.processedDate
    };

    existing.runIds.push(run.id);
    if (!existing.statuses.includes(run.status)) existing.statuses.push(run.status);

    if (runSlips.length > 0) {
      runSlips.forEach(slip => {
        existing.staffCount += 1;
        if (slip.sentToPortal) existing.sentCount += 1;
        existing.basicTotal = round2(existing.basicTotal + (Number(slip.basicSalary) || 0));
        existing.allowancesTotal = round2(existing.allowancesTotal + (Number(slip.allowances) || 0));
        existing.grossTotal = round2(existing.grossTotal + (Number(slip.grossPay) || 0));
        const tax = Number(slip.tax) || 0;
        const pension = Number(slip.pension) || 0;
        const loan = Number(slip.loanDeduction) || 0;
        const totalDed = Number(slip.totalDeductions) || 0;
        const otherDed = Math.max(0, round2(totalDed - tax - pension - loan));

        existing.payeTaxTotal = round2(existing.payeTaxTotal + tax);
        existing.pensionTotal = round2(existing.pensionTotal + pension);
        existing.otherDeductionsTotal = round2(existing.otherDeductionsTotal + otherDed);
        existing.loanRecoveryTotal = round2(existing.loanRecoveryTotal + loan);
        existing.totalDeductions = round2(existing.totalDeductions + totalDed);
        existing.netDisbursement = round2(existing.netDisbursement + (Number(slip.netPay) || 0));
      });
    } else {
      existing.staffCount += run.employeeCount || 0;
      existing.grossTotal = round2(existing.grossTotal + (Number(run.totalGross) || 0));
      existing.totalDeductions = round2(existing.totalDeductions + (Number(run.totalDeductions) || 0));
      existing.netDisbursement = round2(existing.netDisbursement + (Number(run.totalNet) || 0));
    }

    map.set(key, existing);
  });

  // Sort chronologically newest first
  return Array.from(map.values()).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
}

// SVG Pie / Donut Geometry Helpers
function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function describeDonutSlice(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = Math.min(359.99, Math.max(0.01, endAngle - startAngle));
  const adjustedEnd = startAngle + sweep;
  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, adjustedEnd);
  const p3 = polarToCartesian(cx, cy, innerR, adjustedEnd);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = sweep > 180 ? 1 : 0;

  return [
    `M ${p1.x} ${p1.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x} ${p4.y}`,
    'Z'
  ].join(' ');
}

interface MonthlyPayrollPieCardProps {
  payrollRuns: PayrollRun[];
  payslips: Payslip[];
  currency: string;
  selectedMonthKey: string;
  onChangeMonthKey: (key: string) => void;
  onOpenHistoryTab?: () => void;
}

export const MonthlyPayrollPieCard: React.FC<MonthlyPayrollPieCardProps> = ({
  payrollRuns,
  payslips,
  currency,
  selectedMonthKey,
  onChangeMonthKey,
  onOpenHistoryTab
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const aggregates = useMemo(
    () => buildMonthlyPayrollAggregates(payrollRuns, payslips),
    [payrollRuns, payslips]
  );

  const availableKeys = useMemo(() => aggregates.map(a => a.monthKey), [aggregates]);

  const activeAggregate = useMemo(() => {
    return aggregates.find(a => a.monthKey === selectedMonthKey) || null;
  }, [aggregates, selectedMonthKey]);

  const parsedSelected = parseMonthYear(selectedMonthKey);
  const displayMonthLabel = parsedSelected
    ? formatMonthYearLabel(parsedSelected.year, parsedSelected.monthIndex)
    : selectedMonthKey;

  const stepMonth = (delta: number) => {
    const base = parseMonthYear(selectedMonthKey) || {
      year: new Date().getFullYear(),
      monthIndex: new Date().getMonth()
    };
    const date = new Date(base.year, base.monthIndex + delta, 1);
    onChangeMonthKey(formatMonthYearKey(date.getFullYear(), date.getMonth()));
  };

  const slices = useMemo(() => {
    if (!activeAggregate) return [];
    const raw = [
      {
        key: 'net',
        label: 'Net Salary Disbursements',
        amount: activeAggregate.netDisbursement,
        color: '#2563eb'
      },
      {
        key: 'paye',
        label: 'PAYE Income Tax (NG PITA)',
        amount: activeAggregate.payeTaxTotal,
        color: '#0f172a'
      },
      {
        key: 'pension',
        label: 'Pension Contributions',
        amount: activeAggregate.pensionTotal,
        color: '#475569'
      },
      {
        key: 'other',
        label: 'NHF & Other Deductions',
        amount: activeAggregate.otherDeductionsTotal,
        color: '#94a3b8'
      },
      {
        key: 'loans',
        label: 'Loan & Advance Recoveries',
        amount: activeAggregate.loanRecoveryTotal,
        color: '#dc2626'
      }
    ].filter(s => s.amount > 0);

    const total = raw.reduce((sum, s) => sum + s.amount, 0);
    let cursor = 0;
    return raw.map(s => {
      const pct = total > 0 ? (s.amount / total) * 100 : 0;
      const angle = (pct / 100) * 360;
      const startAngle = cursor;
      const endAngle = cursor + angle;
      cursor = endAngle;
      return {
        ...s,
        pct,
        startAngle,
        endAngle
      };
    });
  }, [activeAggregate]);

  const totalChartAmount = useMemo(
    () => slices.reduce((sum, s) => sum + s.amount, 0),
    [slices]
  );

  const activeSlice = slices.find(s => s.key === hoveredKey) || null;

  return (
    <Card.Root bg="white" borderRadius="16px" p={5} border="1px solid #e2e8f0" boxShadow="xs">
      <Flex
        direction={{ base: 'column', md: 'row' }}
        justify="space-between"
        align={{ md: 'center' }}
        gap={3}
        pb={4}
        mb={4}
        borderBottom="1px solid #f1f5f9"
      >
        <Box>
          <Flex align="center" gap={2}>
            <Flex w="30px" h="30px" borderRadius="8px" bg="#eff6ff" color="#2563eb" align="center" justify="center">
              <PieChartIcon size={16} />
            </Flex>
            <Heading size="sm" color="#0f172a">
              Monthly Disbursements &amp; Deductions Breakdown — {displayMonthLabel}
            </Heading>
          </Flex>
          <Text fontSize="xs" color="#64748b" mt={1}>
            Visualizes all salary disbursements, PAYE tax, pension, NHF/other deductions, and loan recoveries for one month. Switch months to update the chart.
          </Text>
        </Box>

        <Flex align="center" gap={1.5} wrap="wrap">
          <Button
            size="xs"
            variant="outline"
            px={2}
            onClick={() => stepMonth(-1)}
            title="Previous Month"
            aria-label="Previous Month"
          >
            <ChevronLeft size={14} />
          </Button>
          <MonthCalendarFilter
            value={selectedMonthKey}
            onChange={onChangeMonthKey}
            highlightedMonthKeys={availableKeys}
            allowAll={false}
            size="xs"
          />
          <Button
            size="xs"
            variant="outline"
            px={2}
            onClick={() => stepMonth(1)}
            title="Next Month"
            aria-label="Next Month"
          >
            <ChevronRight size={14} />
          </Button>
          {onOpenHistoryTab && (
            <Button size="xs" variant="subtle" colorPalette="blue" onClick={onOpenHistoryTab}>
              <TrendingUp size={13} /> Full History
            </Button>
          )}
        </Flex>
      </Flex>

      {!activeAggregate || slices.length === 0 ? (
        <Flex
          direction="column"
          align="center"
          justify="center"
          py={10}
          px={4}
          bg="#f8fafc"
          borderRadius="12px"
          border="1px dashed #cbd5e1"
          textAlign="center"
        >
          <Calendar size={26} color="#94a3b8" />
          <Text fontSize="sm" fontWeight="bold" color="#334155" mt={2}>
            No Payroll Data Recorded for {displayMonthLabel}
          </Text>
          <Text fontSize="xs" color="#64748b" mt={1} maxW="420px">
            Run payroll for {displayMonthLabel} or pick a highlighted month on the calendar above to inspect its disbursement and deduction pie chart.
          </Text>
          {availableKeys.length > 0 && (
            <Flex gap={1.5} mt={3} wrap="wrap" justify="center">
              {aggregates.slice(0, 4).map(a => (
                <Button
                  key={a.monthKey}
                  size="xs"
                  variant="outline"
                  bg="white"
                  onClick={() => onChangeMonthKey(a.monthKey)}
                >
                  View {a.monthLabel}
                </Button>
              ))}
            </Flex>
          )}
        </Flex>
      ) : (
        <SimpleGrid columns={{ base: 1, lg: 12 }} gap={6} alignItems="center">
          {/* Interactive SVG Donut Pie Chart */}
          <Flex
            gridColumn={{ lg: 'span 5' }}
            direction="column"
            align="center"
            justify="center"
          >
            <Box position="relative" w="236px" h="236px">
              <svg viewBox="0 0 220 220" width="236" height="236" role="img" aria-label={`Payroll pie chart for ${displayMonthLabel}`}>
                {slices.map(slice => {
                  const isHovered = hoveredKey === slice.key;
                  const outerR = isHovered ? 102 : 96;
                  return (
                    <path
                      key={slice.key}
                      d={describeDonutSlice(110, 110, outerR, 58, slice.startAngle, slice.endAngle)}
                      fill={slice.color}
                      stroke="#ffffff"
                      strokeWidth="2"
                      style={{ cursor: 'pointer', transition: 'all 0.16s ease' }}
                      opacity={hoveredKey && !isHovered ? 0.55 : 1}
                      onMouseEnter={() => setHoveredKey(slice.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                    />
                  );
                })}
              </svg>

              {/* Center Callout */}
              <Flex
                position="absolute"
                inset="0"
                direction="column"
                align="center"
                justify="center"
                pointerEvents="none"
                textAlign="center"
                px={6}
              >
                <Text fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase">
                  {activeSlice ? activeSlice.label.split(' ')[0] : 'Total Gross'}
                </Text>
                <Text fontSize="md" fontWeight="black" color="#0f172a" fontFamily="mono" lineHeight="1.2" mt={0.5}>
                  {currency}
                  {(activeSlice ? activeSlice.amount : totalChartAmount).toLocaleString()}
                </Text>
                <Text fontSize="10px" fontWeight="semibold" color="#2563eb" mt={0.5}>
                  {activeSlice
                    ? `${activeSlice.pct.toFixed(1)}% of Gross`
                    : `${activeAggregate.staffCount} Staff`}
                </Text>
              </Flex>
            </Box>

            <Flex gap={2} mt={2} wrap="wrap" justify="center">
              {activeAggregate.statuses.map(st => (
                <Badge
                  key={st}
                  size="xs"
                  colorPalette={st === 'Paid' ? 'green' : st === 'Finalized' ? 'blue' : 'yellow'}
                >
                  {st}
                </Badge>
              ))}
              <Badge size="xs" colorPalette="gray" variant="subtle">
                {activeAggregate.sentCount}/{activeAggregate.staffCount} Payslips Delivered
              </Badge>
            </Flex>
          </Flex>

          {/* Detailed Monthly Breakdown Legend & Totals */}
          <Box gridColumn={{ lg: 'span 7' }}>
            <SimpleGrid columns={{ base: 1, sm: 3 }} gap={2.5} mb={4}>
              <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
                <Text fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase">Gross Payroll</Text>
                <Text fontSize="sm" fontWeight="black" fontFamily="mono" color="#0f172a" mt={0.5}>
                  {currency} {activeAggregate.grossTotal.toLocaleString()}
                </Text>
                <Text fontSize="10px" color="#64748b">
                  Basic {currency}{activeAggregate.basicTotal.toLocaleString()} + Allow. {currency}{activeAggregate.allowancesTotal.toLocaleString()}
                </Text>
              </Box>
              <Box p={3} bg="#fef2f2" borderRadius="10px" border="1px solid #fecaca">
                <Text fontSize="10px" fontWeight="bold" color="#b91c1c" textTransform="uppercase">Total Deductions</Text>
                <Text fontSize="sm" fontWeight="black" fontFamily="mono" color="#dc2626" mt={0.5}>
                  -{currency} {activeAggregate.totalDeductions.toLocaleString()}
                </Text>
                <Text fontSize="10px" color="#991b1b">
                  {activeAggregate.grossTotal > 0
                    ? `${((activeAggregate.totalDeductions / activeAggregate.grossTotal) * 100).toFixed(1)}% of Gross`
                    : '0%'}
                </Text>
              </Box>
              <Box p={3} bg="#eff6ff" borderRadius="10px" border="1px solid #bfdbfe">
                <Text fontSize="10px" fontWeight="bold" color="#1d4ed8" textTransform="uppercase">Net Disbursed</Text>
                <Text fontSize="sm" fontWeight="black" fontFamily="mono" color="#1e40af" mt={0.5}>
                  {currency} {activeAggregate.netDisbursement.toLocaleString()}
                </Text>
                <Text fontSize="10px" color="#1d4ed8">
                  {activeAggregate.grossTotal > 0
                    ? `${((activeAggregate.netDisbursement / activeAggregate.grossTotal) * 100).toFixed(1)}% Take-Home`
                    : '0%'}
                </Text>
              </Box>
            </SimpleGrid>

            <Stack gap={2}>
              {slices.map(slice => {
                const isHovered = hoveredKey === slice.key;
                return (
                  <Flex
                    key={slice.key}
                    justify="space-between"
                    align="center"
                    px={3}
                    py={2}
                    borderRadius="8px"
                    bg={isHovered ? '#eff6ff' : '#f8fafc'}
                    border="1px solid"
                    borderColor={isHovered ? '#93c5fd' : '#e2e8f0'}
                    cursor="pointer"
                    onMouseEnter={() => setHoveredKey(slice.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    transition="all 0.12s ease"
                  >
                    <Flex align="center" gap={2.5} minW="0">
                      <Box w="10px" h="10px" borderRadius="3px" bg={slice.color} flexShrink={0} />
                      <Text fontSize="xs" fontWeight="semibold" color="#0f172a" truncate>
                        {slice.label}
                      </Text>
                    </Flex>
                    <Flex align="center" gap={3} flexShrink={0}>
                      <Badge size="xs" colorPalette="gray" variant="subtle" fontFamily="mono">
                        {slice.pct.toFixed(1)}%
                      </Badge>
                      <Text fontSize="xs" fontWeight="bold" fontFamily="mono" color="#0f172a" minW="110px" textAlign="right">
                        {currency} {slice.amount.toLocaleString()}
                      </Text>
                    </Flex>
                  </Flex>
                );
              })}
            </Stack>
          </Box>
        </SimpleGrid>
      )}
    </Card.Root>
  );
};

// ---------------------------------------------------------------------------
// Dedicated Payroll Summary & Historical Ledger Tab
// ---------------------------------------------------------------------------
interface PayrollHistorySummaryTabProps {
  payrollRuns: PayrollRun[];
  payslips: Payslip[];
  currency: string;
  onInspectMonthChart: (monthKey: string) => void;
}

export const PayrollHistorySummaryTab: React.FC<PayrollHistorySummaryTabProps> = ({
  payrollRuns,
  payslips,
  currency,
  onInspectMonthChart
}) => {
  const aggregates = useMemo(
    () => buildMonthlyPayrollAggregates(payrollRuns, payslips),
    [payrollRuns, payslips]
  );

  const years = useMemo(() => {
    const set = new Set<string>();
    aggregates.forEach(a => {
      const p = parseMonthYear(a.monthKey);
      if (p) set.add(String(p.year));
    });
    return Array.from(set).sort().reverse();
  }, [aggregates]);

  const [yearFilter, setYearFilter] = useState<string>('All');

  const filteredAggregates = useMemo(() => {
    if (yearFilter === 'All') return aggregates;
    return aggregates.filter(a => a.monthKey.startsWith(yearFilter));
  }, [aggregates, yearFilter]);

  const totals = useMemo(() => {
    return filteredAggregates.reduce(
      (acc, m) => ({
        gross: round2(acc.gross + m.grossTotal),
        net: round2(acc.net + m.netDisbursement),
        paye: round2(acc.paye + m.payeTaxTotal),
        pension: round2(acc.pension + m.pensionTotal),
        otherDed: round2(acc.otherDed + m.otherDeductionsTotal),
        loans: round2(acc.loans + m.loanRecoveryTotal),
        totalDed: round2(acc.totalDed + m.totalDeductions),
        basic: round2(acc.basic + m.basicTotal),
        allowances: round2(acc.allowances + m.allowancesTotal),
        slips: acc.slips + m.staffCount
      }),
      { gross: 0, net: 0, paye: 0, pension: 0, otherDed: 0, loans: 0, totalDed: 0, basic: 0, allowances: 0, slips: 0 }
    );
  }, [filteredAggregates]);

  const maxMonthlyGross = useMemo(
    () => Math.max(1, ...filteredAggregates.map(a => a.grossTotal)),
    [filteredAggregates]
  );

  const handleExportHistoryCSV = () => {
    const headers = [
      'Month',
      'Status',
      'StaffCount',
      'BasicSalaries',
      'Allowances',
      'GrossPayroll',
      'PAYE_IncomeTax',
      'Pension',
      'OtherDeductions_NHF',
      'LoanAndAdvanceRecoveries',
      'TotalDeductions',
      'NetDisbursements',
      'PayslipsDelivered'
    ];
    const rows = filteredAggregates.map(m => [
      `"${m.monthLabel}"`,
      `"${m.statuses.join('/')}"`,
      m.staffCount,
      m.basicTotal,
      m.allowancesTotal,
      m.grossTotal,
      m.payeTaxTotal,
      m.pensionTotal,
      m.otherDeductionsTotal,
      m.loanRecoveryTotal,
      m.totalDeductions,
      m.netDisbursement,
      `${m.sentCount}/${m.staffCount}`
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `payroll_history_summary_${yearFilter}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Stack gap={6}>
      {/* Year Filter & Export Header */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <Box>
          <Heading size="md" color="#0f172a">
            Payroll Disbursement &amp; Deduction History Summary
          </Heading>
          <Text fontSize="xs" color="#64748b" mt={0.5}>
            Consolidated monthly ledger of salaries, allowances, statutory PAYE tax, pension, NHF, loan recoveries, and net staff disbursements.
          </Text>
        </Box>

        <Flex gap={2} align="center" wrap="wrap">
          <Flex gap={1} bg="white" p={1} borderRadius="8px" border="1px solid #e2e8f0">
            <Button
              size="xs"
              variant={yearFilter === 'All' ? 'solid' : 'ghost'}
              bg={yearFilter === 'All' ? '#2563eb' : 'transparent'}
              color={yearFilter === 'All' ? 'white' : '#475569'}
              onClick={() => setYearFilter('All')}
            >
              All Years
            </Button>
            {years.map(yr => (
              <Button
                key={yr}
                size="xs"
                variant={yearFilter === yr ? 'solid' : 'ghost'}
                bg={yearFilter === yr ? '#2563eb' : 'transparent'}
                color={yearFilter === yr ? 'white' : '#475569'}
                onClick={() => setYearFilter(yr)}
              >
                {yr}
              </Button>
            ))}
          </Flex>
          <Button size="xs" variant="outline" bg="white" onClick={handleExportHistoryCSV} disabled={filteredAggregates.length === 0}>
            <Download size={13} /> Export Summary CSV
          </Button>
        </Flex>
      </Flex>

      {/* Cumulative Executive Summary Cards */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 5 }} gap={3}>
        <Card.Root bg="white" p={4} borderRadius="14px" border="1px solid #e2e8f0">
          <Text fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase">Cumulative Gross</Text>
          <Text fontSize="lg" fontWeight="black" fontFamily="mono" color="#0f172a" mt={1}>
            {currency} {totals.gross.toLocaleString()}
          </Text>
          <Text fontSize="10px" color="#64748b" mt={0.5}>
            Across {filteredAggregates.length} month(s) • {totals.slips} slips
          </Text>
        </Card.Root>

        <Card.Root bg="white" p={4} borderRadius="14px" border="1px solid #bfdbfe">
          <Text fontSize="10px" fontWeight="bold" color="#1d4ed8" textTransform="uppercase">Total Net Disbursed</Text>
          <Text fontSize="lg" fontWeight="black" fontFamily="mono" color="#2563eb" mt={1}>
            {currency} {totals.net.toLocaleString()}
          </Text>
          <Text fontSize="10px" color="#2563eb" mt={0.5}>
            {totals.gross > 0 ? `${((totals.net / totals.gross) * 100).toFixed(1)}% of Gross` : '0%'}
          </Text>
        </Card.Root>

        <Card.Root bg="white" p={4} borderRadius="14px" border="1px solid #e2e8f0">
          <Text fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase">Total PAYE Tax</Text>
          <Text fontSize="lg" fontWeight="black" fontFamily="mono" color="#0f172a" mt={1}>
            {currency} {totals.paye.toLocaleString()}
          </Text>
          <Text fontSize="10px" color="#64748b" mt={0.5}>Nigerian PITA Remittance</Text>
        </Card.Root>

        <Card.Root bg="white" p={4} borderRadius="14px" border="1px solid #e2e8f0">
          <Text fontSize="10px" fontWeight="bold" color="#64748b" textTransform="uppercase">Pension &amp; NHF/Other</Text>
          <Text fontSize="lg" fontWeight="black" fontFamily="mono" color="#334155" mt={1}>
            {currency} {round2(totals.pension + totals.otherDed).toLocaleString()}
          </Text>
          <Text fontSize="10px" color="#64748b" mt={0.5}>
            Pension {currency}{totals.pension.toLocaleString()} • Other {currency}{totals.otherDed.toLocaleString()}
          </Text>
        </Card.Root>

        <Card.Root bg="white" p={4} borderRadius="14px" border="1px solid #fecaca">
          <Text fontSize="10px" fontWeight="bold" color="#b91c1c" textTransform="uppercase">Loan / Adv. Recoveries</Text>
          <Text fontSize="lg" fontWeight="black" fontFamily="mono" color="#dc2626" mt={1}>
            {currency} {totals.loans.toLocaleString()}
          </Text>
          <Text fontSize="10px" color="#991b1b" mt={0.5}>Total Deductions {currency}{totals.totalDed.toLocaleString()}</Text>
        </Card.Root>
      </SimpleGrid>

      {/* Visual Month-by-Month Stacked Bar Comparison */}
      {filteredAggregates.length > 0 && (
        <Card.Root bg="white" borderRadius="16px" p={5} border="1px solid #e2e8f0">
          <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={2}>
            <Box>
              <Heading size="xs" color="#0f172a" textTransform="uppercase">
                Monthly Payroll Composition Comparison
              </Heading>
              <Text fontSize="xs" color="#64748b">
                Visual distribution of Net Disbursements vs Statutory &amp; Loan Deductions per month.
              </Text>
            </Box>
            <Flex gap={3} wrap="wrap" fontSize="11px" color="#475569">
              <Flex align="center" gap={1.5}><Box w="9px" h="9px" borderRadius="2px" bg="#2563eb" /> Net Pay</Flex>
              <Flex align="center" gap={1.5}><Box w="9px" h="9px" borderRadius="2px" bg="#0f172a" /> PAYE Tax</Flex>
              <Flex align="center" gap={1.5}><Box w="9px" h="9px" borderRadius="2px" bg="#64748b" /> Pension &amp; Other</Flex>
              <Flex align="center" gap={1.5}><Box w="9px" h="9px" borderRadius="2px" bg="#dc2626" /> Loans</Flex>
            </Flex>
          </Flex>

          <Stack gap={3}>
            {[...filteredAggregates].reverse().map(m => {
              const barWidthPct = Math.max(8, (m.grossTotal / maxMonthlyGross) * 100);
              const netShare = m.grossTotal > 0 ? (m.netDisbursement / m.grossTotal) * 100 : 0;
              const payeShare = m.grossTotal > 0 ? (m.payeTaxTotal / m.grossTotal) * 100 : 0;
              const penOtherShare = m.grossTotal > 0 ? ((m.pensionTotal + m.otherDeductionsTotal) / m.grossTotal) * 100 : 0;
              const loanShare = m.grossTotal > 0 ? (m.loanRecoveryTotal / m.grossTotal) * 100 : 0;

              return (
                <Box key={m.monthKey}>
                  <Flex justify="space-between" align="center" mb={1} fontSize="xs">
                    <Flex align="center" gap={2}>
                      <Text fontWeight="bold" color="#0f172a">{m.monthLabel}</Text>
                      <Text fontSize="11px" color="#64748b">({m.staffCount} staff)</Text>
                    </Flex>
                    <Flex align="center" gap={3}>
                      <Text fontFamily="mono" fontSize="11px" color="#475569">
                        Gross: <strong>{currency}{m.grossTotal.toLocaleString()}</strong>
                      </Text>
                      <Button
                        size="xs"
                        variant="ghost"
                        color="#2563eb"
                        h="22px"
                        px={2}
                        onClick={() => onInspectMonthChart(m.monthKey)}
                      >
                        View Pie
                      </Button>
                    </Flex>
                  </Flex>
                  <Box w="100%" bg="#f1f5f9" borderRadius="6px" h="14px" overflow="hidden">
                    <Flex w={`${barWidthPct}%`} h="100%">
                      {netShare > 0 && (
                        <Box w={`${netShare}%`} bg="#2563eb" title={`Net Disbursements: ${currency}${m.netDisbursement.toLocaleString()}`} />
                      )}
                      {payeShare > 0 && (
                        <Box w={`${payeShare}%`} bg="#0f172a" title={`PAYE Tax: ${currency}${m.payeTaxTotal.toLocaleString()}`} />
                      )}
                      {penOtherShare > 0 && (
                        <Box w={`${penOtherShare}%`} bg="#64748b" title={`Pension & Other: ${currency}${round2(m.pensionTotal + m.otherDeductionsTotal).toLocaleString()}`} />
                      )}
                      {loanShare > 0 && (
                        <Box w={`${loanShare}%`} bg="#dc2626" title={`Loan Recoveries: ${currency}${m.loanRecoveryTotal.toLocaleString()}`} />
                      )}
                    </Flex>
                  </Box>
                </Box>
              );
            })}
          </Stack>
        </Card.Root>
      )}

      {/* Chronological Monthly Historical Ledger Table */}
      <Card.Root bg="white" borderRadius="16px" border="1px solid #e2e8f0" overflow="hidden">
        <Flex justify="space-between" align="center" p={4} borderBottom="1px solid #f1f5f9">
          <Flex align="center" gap={2}>
            <Layers size={15} color="#2563eb" />
            <Heading size="sm" color="#0f172a">
              Monthly Salary, Deduction &amp; Disbursement History ({filteredAggregates.length} Months)
            </Heading>
          </Flex>
        </Flex>

        <Box overflowX="auto">
          <Table.Root size="sm" striped minW="1060px">
            <Table.Header bg="#f8fafc">
              <Table.Row>
                <Table.ColumnHeader>Pay Month</Table.ColumnHeader>
                <Table.ColumnHeader>Status</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">Staff</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">Basic Pay</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">Allowances</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">Gross Pay</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">PAYE Tax</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">Pension</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">Other Ded.</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">Loans / Adv.</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">Total Ded.</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">Net Disbursed</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right">Chart</Table.ColumnHeader>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {filteredAggregates.length === 0 ? (
                <Table.Row>
                  <Table.Cell colSpan={13} textAlign="center" py={8} color="#94a3b8">
                    No payroll history available yet. Run a monthly payroll batch to populate this ledger.
                  </Table.Cell>
                </Table.Row>
              ) : (
                filteredAggregates.map(m => (
                  <Table.Row key={m.monthKey}>
                    <Table.Cell>
                      <Text fontWeight="bold" color="#0f172a">{m.monthLabel}</Text>
                      <Text fontSize="10px" color="#64748b">Processed {m.processedDate}</Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Flex gap={1} wrap="wrap">
                        {m.statuses.map(st => (
                          <Badge
                            key={st}
                            size="xs"
                            colorPalette={st === 'Paid' ? 'green' : st === 'Finalized' ? 'blue' : 'yellow'}
                          >
                            {st}
                          </Badge>
                        ))}
                      </Flex>
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono">{m.staffCount}</Table.Cell>
                    <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono">
                      {currency}{m.basicTotal.toLocaleString()}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono">
                      +{currency}{m.allowancesTotal.toLocaleString()}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" fontWeight="bold" color="#0f172a">
                      {currency}{m.grossTotal.toLocaleString()}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" color="#dc2626">
                      -{currency}{m.payeTaxTotal.toLocaleString()}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" color="#475569">
                      -{currency}{m.pensionTotal.toLocaleString()}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" color="#64748b">
                      -{currency}{m.otherDeductionsTotal.toLocaleString()}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" color="#dc2626">
                      -{currency}{m.loanRecoveryTotal.toLocaleString()}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" fontWeight="bold" color="#dc2626">
                      -{currency}{m.totalDeductions.toLocaleString()}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontSize="xs" fontFamily="mono" fontWeight="black" color="#2563eb">
                      {currency}{m.netDisbursement.toLocaleString()}
                    </Table.Cell>
                    <Table.Cell textAlign="right">
                      <Button
                        size="xs"
                        variant="outline"
                        colorPalette="blue"
                        onClick={() => onInspectMonthChart(m.monthKey)}
                      >
                        <PieChartIcon size={12} /> Pie
                      </Button>
                    </Table.Cell>
                  </Table.Row>
                ))
              )}
            </Table.Body>
          </Table.Root>
        </Box>
      </Card.Root>
    </Stack>
  );
};
