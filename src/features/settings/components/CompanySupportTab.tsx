import React, { useState } from 'react';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Badge,
  SimpleGrid,
  Input,
  Textarea,
  NativeSelect,
  VStack,
  HStack
} from '@chakra-ui/react';
import { LifeBuoy, Send, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import type { SupportRequest } from '../../../types';

export const CompanySupportTab: React.FC = () => {
  const { supportRequests, submitSupportRequest, activeCompany } = useERP();
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportRequest['category']>('technical');
  const [priority, setPriority] = useState<SupportRequest['priority']>('medium');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const res = await submitSupportRequest({ subject, category, priority, message });
      if (res.success) {
        setFeedback({ type: 'success', text: 'Support request submitted. The platform team will review it shortly.' });
        setSubject('');
        setMessage('');
      } else {
        setFeedback({ type: 'error', text: res.error || 'Could not submit support request.' });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <SimpleGrid columns={{ base: 1, lg: 3 }} gap={6}>
      <Box bg="white" border="1px solid #e2e8f0" borderRadius="12px" p={6}>
        <HStack gap={2} mb={1}>
          <LifeBuoy size={16} color="#2563eb" />
          <Heading size="sm" color="#0f172a">Submit Support Request</Heading>
        </HStack>
        <Text fontSize="xs" color="#64748b" mb={4}>
          Requests are linked only to {activeCompany.name} and handled securely by platform support.
        </Text>

        {feedback && (
          <Flex
            p={3}
            mb={3}
            borderRadius="8px"
            bg={feedback.type === 'success' ? '#f0fdf4' : '#fef2f2'}
            border={`1px solid ${feedback.type === 'success' ? '#bbf7d0' : '#fecaca'}`}
            gap={2}
            align="center"
          >
            {feedback.type === 'success' ? <CheckCircle2 size={14} color="#15803d" /> : <AlertTriangle size={14} color="#b91c1c" />}
            <Text fontSize="xs" color={feedback.type === 'success' ? '#15803d' : '#b91c1c'}>{feedback.text}</Text>
          </Flex>
        )}

        <form onSubmit={handleSubmit}>
          <VStack align="stretch" gap={3}>
            <Box>
              <Text fontSize="xs" fontWeight="600" color="#334155" mb={1}>Subject *</Text>
              <Input size="sm" value={subject} onChange={e => setSubject(e.target.value)} placeholder="Brief summary of the issue" required borderColor="#e2e8f0" />
            </Box>
            <SimpleGrid columns={2} gap={2.5}>
              <Box>
                <Text fontSize="xs" fontWeight="600" color="#334155" mb={1}>Category</Text>
                <NativeSelect.Root size="sm">
                  <NativeSelect.Field value={category} onChange={e => setCategory(e.target.value as any)} borderColor="#e2e8f0">
                    <option value="technical">Technical</option>
                    <option value="onboarding">Onboarding</option>
                    <option value="billing">Subscription</option>
                    <option value="security">Security</option>
                    <option value="general">General</option>
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="600" color="#334155" mb={1}>Priority</Text>
                <NativeSelect.Root size="sm">
                  <NativeSelect.Field value={priority} onChange={e => setPriority(e.target.value as any)} borderColor="#e2e8f0">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </NativeSelect.Field>
                  <NativeSelect.Indicator />
                </NativeSelect.Root>
              </Box>
            </SimpleGrid>
            <Box>
              <Text fontSize="xs" fontWeight="600" color="#334155" mb={1}>Details *</Text>
              <Textarea size="sm" rows={4} value={message} onChange={e => setMessage(e.target.value)} placeholder="Describe what happened or what you need help with..." required borderColor="#e2e8f0" />
            </Box>
            <Button type="submit" size="sm" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} disabled={busy}>
              <Send size={14} />
              <Text ml={1.5}>{busy ? 'Submitting...' : 'Send Request'}</Text>
            </Button>
          </VStack>
        </form>
      </Box>

      <Box gridColumn={{ lg: 'span 2' }} bg="white" border="1px solid #e2e8f0" borderRadius="12px" overflow="hidden">
        <Box px={6} py={4} borderBottom="1px solid #e2e8f0">
          <Heading size="sm" color="#0f172a">Your Company Support Requests</Heading>
          <Text fontSize="xs" color="#64748b" mt={0.5}>Only requests submitted by {activeCompany.name} are shown here.</Text>
        </Box>
        <VStack align="stretch" gap={0}>
          {supportRequests.map(req => (
            <Box key={req.id} px={6} py={4} borderBottom="1px solid #f1f5f9">
              <Flex justify="space-between" align="flex-start" gap={3}>
                <Box>
                  <HStack gap={2} mb={1}>
                    <Badge
                      bg={req.status === 'resolved' || req.status === 'closed' ? '#f0fdf4' : req.status === 'in_progress' ? '#eff6ff' : '#fff7ed'}
                      color={req.status === 'resolved' || req.status === 'closed' ? '#15803d' : req.status === 'in_progress' ? '#1d4ed8' : '#c2410c'}
                      fontSize="10px"
                    >
                      {req.status.replace(/_/g, ' ')}
                    </Badge>
                    <Badge bg="#f1f5f9" color="#475569" fontSize="10px">{req.category}</Badge>
                    <Badge bg="#f8fafc" color="#334155" border="1px solid #e2e8f0" fontSize="10px" textTransform="uppercase">{req.priority}</Badge>
                  </HStack>
                  <Text fontSize="sm" fontWeight="600" color="#0f172a">{req.subject}</Text>
                  <Text fontSize="xs" color="#475569" mt={1}>{req.message}</Text>
                  {req.adminNotes && (
                    <Box mt={2} p={2.5} bg="#f8fafc" border="1px solid #e2e8f0" borderRadius="6px">
                      <Text fontSize="10.5px" fontWeight="700" color="#2563eb" textTransform="uppercase" mb={0.5}>Support Response</Text>
                      <Text fontSize="xs" color="#334155">{req.adminNotes}</Text>
                    </Box>
                  )}
                </Box>
                <Text fontSize="11px" color="#94a3b8" fontFamily="'JetBrains Mono', monospace" whiteSpace="nowrap">
                  {new Date(req.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                </Text>
              </Flex>
            </Box>
          ))}
          {supportRequests.length === 0 && (
            <Box py={12} textAlign="center" color="#64748b" fontSize="sm">
              No support requests submitted yet.
            </Box>
          )}
        </VStack>
      </Box>
    </SimpleGrid>
  );
};
