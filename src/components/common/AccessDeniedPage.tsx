import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Flex, Heading, Text, Button, VStack, HStack, Icon } from '@chakra-ui/react';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { getDefaultLandingRoute } from '../../services/rbacService';

interface AccessDeniedPageProps {
  moduleName?: string;
  requiredAction?: string;
}

export const AccessDeniedPage: React.FC<AccessDeniedPageProps> = ({
  moduleName = 'This Civanta Module',
  requiredAction = 'view',
}) => {
  const navigate = useNavigate();
  const { activeRole, currentUserName, effectivePermissions } = useERP();
  const safeHome = getDefaultLandingRoute(activeRole, effectivePermissions);

  return (
    <Flex minH="70vh" align="center" justify="center" px={4} py={12}>
      <Box
        maxW="520px"
        w="full"
        bg="white"
        borderRadius="xl"
        borderWidth="1px"
        borderColor="red.100"
        boxShadow="0 16px 36px -12px rgba(15, 23, 42, 0.12)"
        p={8}
        textAlign="center"
      >
        <VStack gap={4}>
          <Flex
            w={16}
            h={16}
            borderRadius="2xl"
            bg="red.50"
            color="red.600"
            align="center"
            justify="center"
            borderWidth="1px"
            borderColor="red.200"
          >
            <Icon as={ShieldAlert} boxSize={8} />
          </Flex>

          <Box>
            <Text
              fontSize="xs"
              fontWeight="700"
              textTransform="uppercase"
              letterSpacing="0.08em"
              color="red.600"
              mb={1}
            >
              403 • Restricted Module Access
            </Text>
            <Heading size="lg" color="slate.900" fontWeight="700">
              Access Denied
            </Heading>
          </Box>

          <Text fontSize="sm" color="slate.600" lineHeight="1.6">
            <strong>{currentUserName || 'Your account'}</strong> (Role:{' '}
            <Text as="span" fontWeight="600" color="slate.800">
              {activeRole}
            </Text>
            ) does not have <strong>{requiredAction}</strong> permission for{' '}
            <strong>{moduleName}</strong>.
          </Text>

          <HStack
            w="full"
            bg="slate.50"
            borderRadius="lg"
            borderWidth="1px"
            borderColor="slate.200"
            p={3}
            justify="center"
            gap={2}
          >
            <Icon as={Lock} boxSize={4} color="slate.500" />
            <Text fontSize="xs" color="slate.600">
              Super Admin is the only role with unrestricted access to all ERP modules. Contact your company administrator to request module access.
            </Text>
          </HStack>

          <Button
            colorPalette="blue"
            size="md"
            mt={2}
            onClick={() => navigate(safeHome, { replace: true })}
          >
            <ArrowLeft size={16} />
            Return to Authorized Workspace
          </Button>
        </VStack>
      </Box>
    </Flex>
  );
};
