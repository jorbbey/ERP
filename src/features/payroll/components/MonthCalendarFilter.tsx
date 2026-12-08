import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Flex, Text, Button, SimpleGrid } from '@chakra-ui/react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

export const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

/**
 * Parses period strings like "October 2026", "Oct 2026", or "2026-10" into { year, monthIndex (0..11) }.
 */
export function parseMonthYear(period?: string): { year: number; monthIndex: number } | null {
  if (!period) return null;
  const trimmed = period.trim();

  // Format: YYYY-MM
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIndex = Number(isoMatch[2]) - 1;
    if (monthIndex >= 0 && monthIndex <= 11) return { year, monthIndex };
  }

  // Format: "October 2026" or "Oct 2026"
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    const mLower = parts[0].toLowerCase();
    const year = Number(parts[parts.length - 1]);
    const idx = MONTH_NAMES.findIndex(
      (m, i) => m.toLowerCase() === mLower || MONTH_SHORT[i].toLowerCase() === mLower
    );
    if (idx >= 0 && Number.isFinite(year) && year > 1990) {
      return { year, monthIndex: idx };
    }
  }
  return null;
}

export function formatMonthYearKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function formatMonthYearLabel(year: number, monthIndex: number): string {
  return `${MONTH_NAMES[monthIndex] || 'January'} ${year}`;
}

export function normalizePeriodToKey(period?: string): string | null {
  const parsed = parseMonthYear(period);
  if (!parsed) return null;
  return formatMonthYearKey(parsed.year, parsed.monthIndex);
}

interface MonthCalendarFilterProps {
  /** Selected month key in YYYY-MM format, or 'All' when allowAll is true */
  value: string;
  onChange: (nextValue: string) => void;
  /** List of YYYY-MM keys that contain payroll data (highlighted with a blue dot) */
  highlightedMonthKeys?: string[];
  allowAll?: boolean;
  allLabel?: string;
  size?: 'xs' | 'sm';
  align?: 'left' | 'right';
}

export const MonthCalendarFilter: React.FC<MonthCalendarFilterProps> = ({
  value,
  onChange,
  highlightedMonthKeys = [],
  allowAll = true,
  allLabel = 'All Pay Periods',
  size = 'xs',
  align = 'right'
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const initialYear = useMemo(() => {
    const parsed = parseMonthYear(value);
    if (parsed) return parsed.year;
    if (highlightedMonthKeys.length > 0) {
      const latest = [...highlightedMonthKeys].sort().reverse()[0];
      const p = parseMonthYear(latest);
      if (p) return p.year;
    }
    return new Date().getFullYear();
  }, [value, highlightedMonthKeys]);

  const [viewYear, setViewYear] = useState<number>(initialYear);

  useEffect(() => {
    const parsed = parseMonthYear(value);
    if (parsed) setViewYear(parsed.year);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const highlightSet = useMemo(() => new Set(highlightedMonthKeys), [highlightedMonthKeys]);

  const displayLabel = useMemo(() => {
    if (!value || value === 'All') return allLabel;
    const parsed = parseMonthYear(value);
    return parsed ? formatMonthYearLabel(parsed.year, parsed.monthIndex) : value;
  }, [value, allLabel]);

  const isFiltered = Boolean(value && value !== 'All');

  return (
    <Box ref={containerRef} position="relative" display="inline-block">
      <Flex align="center" gap={1}>
        <Button
          type="button"
          size={size}
          variant="outline"
          bg={isFiltered ? '#eff6ff' : 'white'}
          borderColor={isFiltered ? '#93c5fd' : '#cbd5e1'}
          color={isFiltered ? '#1d4ed8' : '#0f172a'}
          _hover={{ bg: isFiltered ? '#dbeafe' : '#f8fafc' }}
          onClick={() => setOpen(o => !o)}
          fontWeight="semibold"
        >
          <Calendar size={13} />
          <Text fontSize={size === 'xs' ? '11px' : 'xs'}>{displayLabel}</Text>
        </Button>

        {allowAll && isFiltered && (
          <Button
            type="button"
            size={size}
            variant="ghost"
            color="#64748b"
            px={1.5}
            onClick={() => onChange('All')}
            title="Clear calendar filter"
            aria-label="Clear calendar filter"
          >
            <X size={13} />
          </Button>
        )}
      </Flex>

      {open && (
        <Box
          position="absolute"
          top="calc(100% + 6px)"
          right={align === 'right' ? 0 : undefined}
          left={align === 'left' ? 0 : undefined}
          zIndex={1200}
          w="272px"
          bg="white"
          border="1px solid #cbd5e1"
          borderRadius="12px"
          boxShadow="0 12px 30px rgba(15, 23, 42, 0.14)"
          p={3}
        >
          {/* Year Header */}
          <Flex justify="space-between" align="center" pb={2.5} mb={2.5} borderBottom="1px solid #f1f5f9">
            <Button
              type="button"
              size="xs"
              variant="ghost"
              px={1.5}
              onClick={() => setViewYear(y => y - 1)}
              aria-label="Previous year"
            >
              <ChevronLeft size={15} />
            </Button>
            <Text fontSize="sm" fontWeight="bold" color="#0f172a" fontFamily="mono">
              {viewYear}
            </Text>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              px={1.5}
              onClick={() => setViewYear(y => y + 1)}
              aria-label="Next year"
            >
              <ChevronRight size={15} />
            </Button>
          </Flex>

          {/* 12-Month Calendar Grid */}
          <SimpleGrid columns={3} gap={1.5}>
            {MONTH_SHORT.map((shortName, mIdx) => {
              const key = formatMonthYearKey(viewYear, mIdx);
              const isSelected = value === key;
              const hasData = highlightSet.has(key);

              return (
                <Box
                  key={key}
                  as="button"
                  py={2}
                  px={1}
                  borderRadius="8px"
                  fontSize="xs"
                  fontWeight={isSelected ? 'bold' : hasData ? 'semibold' : 'medium'}
                  bg={isSelected ? '#2563eb' : hasData ? '#f8fafc' : 'transparent'}
                  color={isSelected ? 'white' : hasData ? '#0f172a' : '#64748b'}
                  border="1px solid"
                  borderColor={isSelected ? '#2563eb' : hasData ? '#cbd5e1' : 'transparent'}
                  _hover={{ bg: isSelected ? '#1d4ed8' : '#eff6ff', color: isSelected ? 'white' : '#1d4ed8' }}
                  cursor="pointer"
                  position="relative"
                  display="flex"
                  flexDirection="column"
                  alignItems="center"
                  justifyContent="center"
                  onClick={() => {
                    onChange(key);
                    setOpen(false);
                  }}
                >
                  <Text>{shortName}</Text>
                  {hasData && (
                    <Box
                      w="4px"
                      h="4px"
                      borderRadius="full"
                      bg={isSelected ? 'white' : '#2563eb'}
                      mt="2px"
                    />
                  )}
                </Box>
              );
            })}
          </SimpleGrid>

          {/* Footer Controls */}
          <Flex justify="space-between" align="center" pt={2.5} mt={2.5} borderTop="1px solid #f1f5f9">
            <Flex align="center" gap={1.5} fontSize="10px" color="#64748b">
              <Box w="6px" h="6px" borderRadius="full" bg="#2563eb" />
              <Text>Has Payroll Run</Text>
            </Flex>
            {allowAll && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                color="#2563eb"
                onClick={() => {
                  onChange('All');
                  setOpen(false);
                }}
              >
                Show All Months
              </Button>
            )}
          </Flex>
        </Box>
      )}
    </Box>
  );
};
