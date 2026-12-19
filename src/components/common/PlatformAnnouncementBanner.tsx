import React, { useState, useEffect } from 'react';
import { Flex, Box, Text, Badge } from '@chakra-ui/react';
import { Megaphone, X } from 'lucide-react';
import { useERP } from '../../context/ERPContext';

export const PlatformAnnouncementBanner: React.FC = () => {
  const { activeCompanyAnnouncements, refreshPlatformData } = useERP();
  const [dismissedIds, setDismissedIds] = useState<number[]>([]);

  useEffect(() => {
    refreshPlatformData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = activeCompanyAnnouncements.filter(a => !dismissedIds.includes(a.id));
  if (visible.length === 0) return null;

  const current = visible[0];
  const palette: Record<string, { bg: string; border: string; text: string; badgeBg: string; badgeColor: string }> = {
    critical: { bg: '#fef2f2', border: '#fecaca', text: '#991b1b', badgeBg: '#fee2e2', badgeColor: '#b91c1c' },
    warning: { bg: '#fff7ed', border: '#fed7aa', text: '#9a3412', badgeBg: '#ffedd5', badgeColor: '#c2410c' },
    maintenance: { bg: '#eff6ff', border: '#bfdbfe', text: '#1e40af', badgeBg: '#dbeafe', badgeColor: '#1d4ed8' },
    info: { bg: '#f8fafc', border: '#e2e8f0', text: '#334155', badgeBg: '#e2e8f0', badgeColor: '#334155' }
  };
  const style = palette[current.severity] || palette.info;

  return (
    <Flex
      mb={4}
      px={4}
      py={3}
      borderRadius="10px"
      bg={style.bg}
      border={`1px solid ${style.border}`}
      align="flex-start"
      justify="space-between"
      gap={3}
    >
      <Flex align="flex-start" gap={2.5} minW={0}>
        <Megaphone size={15} color={style.badgeColor} style={{ flexShrink: 0, marginTop: 2 }} />
        <Box minW={0}>
          <Flex align="center" gap={2} flexWrap="wrap">
            <Badge bg={style.badgeBg} color={style.badgeColor} fontSize="10px" textTransform="uppercase">
              {current.severity}
            </Badge>
            <Text fontSize="xs" fontWeight="700" color={style.text}>
              {current.title}
            </Text>
          </Flex>
          <Text fontSize="xs" color={style.text} opacity={0.9} mt={0.5}>
            {current.message}
          </Text>
        </Box>
      </Flex>
      <button
        type="button"
        aria-label="Dismiss announcement"
        onClick={() => setDismissedIds(prev => [...prev, current.id])}
        style={{
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          color: style.text,
          padding: 2,
          flexShrink: 0
        }}
      >
        <X size={14} />
      </button>
    </Flex>
  );
};
