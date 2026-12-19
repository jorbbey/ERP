import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Flex, Box, Text, Button } from '@chakra-ui/react';
import { ImagePlus, ArrowRight } from 'lucide-react';
import { useERP } from '../../context/ERPContext';

export const CompanyLogoPrompt: React.FC = () => {
  const navigate = useNavigate();
  const { activeCompany, canPerform, isRealSuperAdmin } = useERP();
  const canEditSettings = isRealSuperAdmin || canPerform('settings', 'edit');

  if (!activeCompany || (activeCompany.logoPath && activeCompany.logoPath.trim().length > 0)) {
    return null;
  }

  if (!canEditSettings) {
    return null;
  }

  return (
    <Flex
      bg="#f8fafc"
      border="1px dashed #cbd5e1"
      borderRadius="10px"
      px={4}
      py={2.5}
      mb={4}
      align={{ base: 'flex-start', sm: 'center' }}
      justify="space-between"
      direction={{ base: 'column', sm: 'row' }}
      gap={3}
    >
      <Flex align="center" gap={2.5}>
        <Box
          p={1.5}
          borderRadius="8px"
          bg="#ffffff"
          border="1px solid #e2e8f0"
          color="#2563eb"
          flexShrink={0}
        >
          <ImagePlus size={16} />
        </Box>
        <Box>
          <Text fontSize="xs" fontWeight="700" color="#0f172a">
            Upload your company logo for {activeCompany.name}
          </Text>
          <Text fontSize="11px" color="#64748b">
            A neutral placeholder is currently shown. Add your own logo in Company Settings so it appears across navigation, reports, vouchers, and payslips.
          </Text>
        </Box>
      </Flex>
      <Button
        size="xs"
        colorPalette="blue"
        flexShrink={0}
        whiteSpace="nowrap"
        onClick={() => navigate('/settings?tab=company')}
      >
        Upload Logo
        <ArrowRight size={13} />
      </Button>
    </Flex>
  );
};
