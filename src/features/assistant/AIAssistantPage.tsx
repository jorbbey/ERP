import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Flex,
  Text,
  Heading,
  Badge,
  Button,
  Stack,
  SimpleGrid,
} from '@chakra-ui/react';
import {
  Send,
  Trash2,
  HardHat,
  Boxes,
  ClipboardList,
  FileCheck,
  Building2,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  DollarSign,
  Bot,
  RotateCcw,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ChatMessage } from '../../services/chatbot/types';
import {
  chatbotService,
  buildScopedERPContext,
  loadAssistantThread,
  saveAssistantThread,
} from '../../services/chatbot/chatbotService';
import { StructuredResponseView } from './components/StructuredResponseView';
import { FormattedMessageText } from './components/FormattedMessageText';

export const AIAssistantPage: React.FC = () => {
  const erp = useERP();
  const {
    projects,
    inventory,
    requisitions,
    employees,
    activeCompany,
    activeRole,
    currentUserName,
    canAccessModule,
  } = erp;
  const navigate = useNavigate();

  const buildWelcomeMessage = (): ChatMessage => ({
    id: 'welcome-page',
    role: 'assistant',
    content: `Hello ${currentUserName || 'there'}, I'm your **ERP Assistant** for **${activeCompany?.name || 'your company'}**.\n\nAsk me anything in plain language — project progress and delays, low-stock materials, pending approvals, purchase orders, payroll summaries, staff loans, or help drafting operational memos.`,
    timestamp: new Date().toISOString(),
    suggestedFollowUps: [
      canAccessModule('projects') ? 'Summarize active projects and flag any delays' : 'What modules can I access with my role?',
      canAccessModule('inventory') ? 'Which materials are running low in stock?' : 'Show company overview',
      canAccessModule('requisitions') ? 'Show requisitions awaiting approval' : 'How can you help me today?',
    ],
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = loadAssistantThread(activeCompany?.id, activeRole);
    return saved.length > 0 ? saved : [buildWelcomeMessage()];
  });
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = loadAssistantThread(activeCompany?.id, activeRole);
    setMessages(saved.length > 0 ? saved : [buildWelcomeMessage()]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompany?.id, activeRole]);

  useEffect(() => {
    saveAssistantThread(messages, activeCompany?.id, activeRole);
    window.dispatchEvent(new CustomEvent('erp-assistant-thread-updated'));
  }, [messages, activeCompany?.id, activeRole]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textToSend) setInputValue('');
    setIsLoading(true);

    try {
      const response = await chatbotService.sendMessage({
        query: text,
        context: buildScopedERPContext(erp),
        history: messages,
      });

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: response.message,
        timestamp: new Date().toISOString(),
        structuredData: response.structuredData,
        suggestedFollowUps: response.suggestedFollowUps,
        actions: response.actions,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content:
            err?.message ||
            'Unable to process your request right now. Please try again.',
          timestamp: new Date().toISOString(),
          isError: true,
          retryQuery: text,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = () => {
    const resetMsg: ChatMessage = {
      id: `welcome-${Date.now()}`,
      role: 'assistant',
      content: `Conversation cleared for **${activeCompany?.name || 'your company'}** (${activeRole}). How can I help you next?`,
      timestamp: new Date().toISOString(),
      suggestedFollowUps: [
        'Give me an executive operational overview',
        'Which items are below reorder level?',
        'What approvals need attention right now?',
      ],
    };
    setMessages([resetMsg]);
  };

  const pendingReqCount = canAccessModule('requisitions')
    ? requisitions?.filter((r) => r.status.toLowerCase().includes('pending')).length || 0
    : 0;

  const lowStockCount = canAccessModule('inventory')
    ? inventory?.filter((i) => i.currentStock <= i.minLevel).length || 0
    : 0;

  const sampleQueries = useMemo(() => {
    const list: Array<{ icon: any; title: string; query: string; moduleKey?: string }> = [
      {
        icon: HardHat,
        title: 'Projects & Schedule Risk',
        query: 'Give me a status breakdown of active projects and flag any behind schedule',
        moduleKey: 'projects',
      },
      {
        icon: Boxes,
        title: 'Low Stock & Reorder Advice',
        query: 'Which materials are running low in stock and what needs urgent reordering?',
        moduleKey: 'inventory',
      },
      {
        icon: ClipboardList,
        title: 'Pending Requisitions',
        query: 'Summarize requisitions waiting for approval with their estimated totals',
        moduleKey: 'requisitions',
      },
      {
        icon: FileCheck,
        title: 'Purchase Orders & Deliveries',
        query: 'List open purchase orders, vendor payment statuses, and upcoming deliveries',
        moduleKey: 'procurement',
      },
      {
        icon: DollarSign,
        title: 'Payroll & Compensation',
        query: 'Compare our latest payroll run figures and explain key deductions',
        moduleKey: 'payroll',
      },
      {
        icon: Building2,
        title: 'Operational Briefing',
        query: 'Give me a quick morning briefing on priority items for my role today',
      },
    ];
    return list.filter((item) => !item.moduleKey || canAccessModule(item.moduleKey));
  }, [canAccessModule]);

  return (
    <Box p={{ base: 4, md: 6 }} maxW="1600px" mx="auto">
      {/* Page Header */}
      <Flex
        justify="space-between"
        align={{ base: 'flex-start', md: 'center' }}
        direction={{ base: 'column', md: 'row' }}
        gap={4}
        mb={6}
        pb={5}
        borderBottom="1px solid"
        borderColor="#e2e8f0"
      >
        <Box>
          <Flex align="center" gap={3}>
            <Box
              p={2.5}
              bg="#eff6ff"
              borderRadius="lg"
              color="#2563eb"
              border="1px solid"
              borderColor="#bfdbfe"
            >
              <Bot size={24} />
            </Box>
            <Box>
              <Heading size="lg" color="#0f172a" fontWeight="bold">
                ERP Assistant
              </Heading>
              <Text fontSize="sm" color="#64748b">
                Conversational operational assistant grounded in your live company records
              </Text>
            </Box>
          </Flex>
        </Box>

        <Flex align="center" gap={2.5} wrap="wrap">
          <Badge
            bg="#f8fafc"
            color="#0f172a"
            border="1px solid"
            borderColor="#e2e8f0"
            px={3}
            py={1}
            borderRadius="md"
            fontSize="xs"
          >
            {activeCompany?.name || 'Company'}
          </Badge>
          <Badge
            bg="#eff6ff"
            color="#1d4ed8"
            border="1px solid"
            borderColor="#bfdbfe"
            px={3}
            py={1}
            borderRadius="md"
            fontSize="xs"
          >
            Role: {activeRole}
          </Badge>
          <Button
            size="sm"
            variant="outline"
            borderColor="#cbd5e1"
            color="#334155"
            _hover={{ bg: '#f1f5f9' }}
            onClick={handleClearHistory}
            fontSize="xs"
          >
            <Trash2 size={13} style={{ marginRight: 6 }} /> Reset Thread
          </Button>
        </Flex>
      </Flex>

      {/* Main Grid */}
      <SimpleGrid columns={{ base: 1, lg: 12 }} gap={6}>
        {/* Left Column: Snapshot & Prompts */}
        <Box gridColumn={{ lg: 'span 4' }}>
          <Stack gap={5}>
            <Box
              bg="#ffffff"
              p={5}
              borderRadius="xl"
              border="1px solid"
              borderColor="#e2e8f0"
              boxShadow="sm"
            >
              <Text
                fontSize="xs"
                fontWeight="bold"
                color="#64748b"
                textTransform="uppercase"
                letterSpacing="wider"
                mb={3}
              >
                Permitted Data Scope
              </Text>
              <SimpleGrid columns={2} gap={3}>
                <Box p={3} bg="#f8fafc" borderRadius="md" border="1px solid" borderColor="#e2e8f0">
                  <Text fontSize="2xs" color="#64748b" textTransform="uppercase">
                    Projects
                  </Text>
                  <Text fontSize="xl" fontWeight="bold" color="#0f172a">
                    {canAccessModule('projects') ? projects?.length || 0 : '—'}
                  </Text>
                  <Text fontSize="2xs" color="#64748b">
                    {canAccessModule('projects') ? 'Active & tracked' : 'Restricted'}
                  </Text>
                </Box>
                <Box p={3} bg="#f8fafc" borderRadius="md" border="1px solid" borderColor="#e2e8f0">
                  <Text fontSize="2xs" color="#64748b" textTransform="uppercase">
                    Stock SKUs
                  </Text>
                  <Text fontSize="xl" fontWeight="bold" color="#0f172a">
                    {canAccessModule('inventory') ? inventory?.length || 0 : '—'}
                  </Text>
                  <Text fontSize="2xs" color={lowStockCount > 0 ? '#b45309' : '#64748b'}>
                    {canAccessModule('inventory') ? `${lowStockCount} below reorder` : 'Restricted'}
                  </Text>
                </Box>
                <Box p={3} bg="#f8fafc" borderRadius="md" border="1px solid" borderColor="#e2e8f0">
                  <Text fontSize="2xs" color="#64748b" textTransform="uppercase">
                    Requisitions
                  </Text>
                  <Text fontSize="xl" fontWeight="bold" color="#0f172a">
                    {canAccessModule('requisitions') ? pendingReqCount : '—'}
                  </Text>
                  <Text fontSize="2xs" color="#2563eb">
                    {canAccessModule('requisitions') ? 'Pending review' : 'Restricted'}
                  </Text>
                </Box>
                <Box p={3} bg="#f8fafc" borderRadius="md" border="1px solid" borderColor="#e2e8f0">
                  <Text fontSize="2xs" color="#64748b" textTransform="uppercase">
                    Workforce
                  </Text>
                  <Text fontSize="xl" fontWeight="bold" color="#0f172a">
                    {canAccessModule('hr') || canAccessModule('employees')
                      ? employees?.length || 0
                      : '—'}
                  </Text>
                  <Text fontSize="2xs" color="#64748b">
                    {canAccessModule('hr') || canAccessModule('employees')
                      ? 'Staff records'
                      : 'Restricted'}
                  </Text>
                </Box>
              </SimpleGrid>
            </Box>

            {/* Quick Prompts */}
            <Box
              bg="#ffffff"
              p={5}
              borderRadius="xl"
              border="1px solid"
              borderColor="#e2e8f0"
              boxShadow="sm"
            >
              <Text
                fontSize="xs"
                fontWeight="bold"
                color="#64748b"
                textTransform="uppercase"
                letterSpacing="wider"
                mb={3}
              >
                Conversation Starters
              </Text>

              <Stack gap={2.5}>
                {sampleQueries.map((item, idx) => (
                  <Button
                    key={idx}
                    variant="ghost"
                    justifyContent="flex-start"
                    h="auto"
                    py={2.5}
                    px={3}
                    borderRadius="lg"
                    border="1px solid"
                    borderColor="#e2e8f0"
                    _hover={{ bg: '#eff6ff', borderColor: '#bfdbfe' }}
                    onClick={() => handleSendMessage(item.query)}
                    disabled={isLoading}
                  >
                    <Flex align="center" gap={2.5} w="full">
                      <Box p={1.5} borderRadius="md" bg="#f1f5f9" color="#334155">
                        <item.icon size={15} />
                      </Box>
                      <Box textAlign="left" flex="1" minW={0}>
                        <Text fontSize="xs" fontWeight="semibold" color="#0f172a">
                          {item.title}
                        </Text>
                        <Text fontSize="2xs" color="#64748b" truncate>
                          "{item.query}"
                        </Text>
                      </Box>
                    </Flex>
                  </Button>
                ))}
              </Stack>
            </Box>

            {/* RBAC Note */}
            <Box
              bg="#f8fafc"
              p={4}
              borderRadius="xl"
              border="1px solid"
              borderColor="#e2e8f0"
            >
              <Flex gap={2.5} align="flex-start">
                <ShieldCheck size={18} color="#2563eb" style={{ marginTop: 2, flexShrink: 0 }} />
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                    Role-Based Access Control
                  </Text>
                  <Text fontSize="2xs" color="#64748b" mt={0.5} lineHeight="shorter">
                    Responses strictly respect your active module permissions ({activeRole}). Ask follow-ups, request comparisons, or draft internal communications anytime.
                  </Text>
                </Box>
              </Flex>
            </Box>
          </Stack>
        </Box>

        {/* Right Column: Interactive Chat Console */}
        <Box gridColumn={{ lg: 'span 8' }}>
          <Box
            bg="#ffffff"
            borderRadius="xl"
            border="1px solid"
            borderColor="#e2e8f0"
            boxShadow="sm"
            display="flex"
            flexDirection="column"
            height="calc(100vh - 220px)"
            minH="600px"
          >
            {/* Top Chat Bar */}
            <Flex
              p={4}
              borderBottom="1px solid"
              borderColor="#e2e8f0"
              justify="space-between"
              align="center"
              bg="#f8fafc"
              borderTopRadius="xl"
            >
              <Flex align="center" gap={3}>
                <Box
                  w="36px"
                  h="36px"
                  borderRadius="lg"
                  bg="#2563eb"
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                  color="white"
                  boxShadow="xs"
                >
                  <Bot size={18} />
                </Box>
                <Box>
                  <Text fontSize="sm" fontWeight="bold" color="#0f172a">
                    {activeCompany?.name || 'Operations'} Console
                  </Text>
                  <Text fontSize="xs" color="#64748b">
                    Multi-turn conversational analysis across permitted company modules
                  </Text>
                </Box>
              </Flex>
            </Flex>

            {/* Messages Scroll Area */}
            <Box flex="1" overflowY="auto" p={{ base: 4, md: 6 }} bg="#f8fafc">
              <Stack gap={5}>
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';

                  return (
                    <Flex key={msg.id} justify={isUser ? 'flex-end' : 'flex-start'}>
                      <Flex
                        maxW={{ base: '95%', md: '82%' }}
                        gap={3}
                        flexDirection={isUser ? 'row-reverse' : 'row'}
                      >
                        {/* Avatar */}
                        <Box
                          w="32px"
                          h="32px"
                          borderRadius="lg"
                          bg={isUser ? '#0f172a' : '#2563eb'}
                          color="white"
                          display="flex"
                          alignItems="center"
                          justifyContent="center"
                          flexShrink={0}
                          mt={1}
                          boxShadow="xs"
                        >
                          {isUser ? (
                            <Text fontSize="xs" fontWeight="bold">
                              You
                            </Text>
                          ) : (
                            <Bot size={16} />
                          )}
                        </Box>

                        {/* Message Bubble & Content */}
                        <Box minW={0}>
                          <Box
                            p={4}
                            borderRadius="xl"
                            bg={isUser ? '#2563eb' : msg.isError ? '#fef2f2' : '#ffffff'}
                            color={isUser ? 'white' : msg.isError ? '#991b1b' : '#0f172a'}
                            border="1px solid"
                            borderColor={
                              isUser ? '#1d4ed8' : msg.isError ? '#fecaca' : '#e2e8f0'
                            }
                            boxShadow={isUser ? 'sm' : 'xs'}
                            fontSize="sm"
                          >
                            <FormattedMessageText content={msg.content} isUser={isUser} />
                            {msg.isError && msg.retryQuery && (
                              <Button
                                mt={3}
                                size="xs"
                                variant="outline"
                                borderColor="#fca5a5"
                                color="#991b1b"
                                _hover={{ bg: '#fee2e2' }}
                                onClick={() => handleSendMessage(msg.retryQuery)}
                                disabled={isLoading}
                              >
                                <RotateCcw size={12} style={{ marginRight: 5 }} /> Retry
                              </Button>
                            )}
                          </Box>

                          {/* Structured ERP Card Content */}
                          {msg.structuredData && (
                            <Box mt={3} maxW="100%">
                              <StructuredResponseView
                                data={msg.structuredData}
                                onActionClick={(path) => navigate(path)}
                              />
                            </Box>
                          )}

                          {/* Quick Navigation Actions */}
                          {msg.actions && msg.actions.length > 0 && (
                            <Flex wrap="wrap" gap={2} mt={3}>
                              {msg.actions.map((act, aIdx) => (
                                <Button
                                  key={aIdx}
                                  size="xs"
                                  variant="outline"
                                  bg="#ffffff"
                                  borderColor="#bfdbfe"
                                  color="#1d4ed8"
                                  _hover={{ bg: '#eff6ff' }}
                                  onClick={() => act.path && navigate(act.path)}
                                  fontSize="2xs"
                                >
                                  {act.label}{' '}
                                  <ExternalLink size={10} style={{ marginLeft: 4 }} />
                                </Button>
                              ))}
                            </Flex>
                          )}

                          {/* Follow-up suggestions */}
                          {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                            <Box mt={3}>
                              <Text
                                fontSize="2xs"
                                fontWeight="bold"
                                color="#64748b"
                                mb={1.5}
                                textTransform="uppercase"
                                letterSpacing="wider"
                              >
                                Suggested follow-ups
                              </Text>
                              <Flex wrap="wrap" gap={2}>
                                {msg.suggestedFollowUps.map((sug, sIdx) => (
                                  <Button
                                    key={sIdx}
                                    size="xs"
                                    variant="subtle"
                                    bg="#ffffff"
                                    color="#334155"
                                    borderRadius="md"
                                    border="1px solid #cbd5e1"
                                    _hover={{
                                      bg: '#eff6ff',
                                      color: '#1d4ed8',
                                      borderColor: '#93c5fd',
                                    }}
                                    onClick={() => handleSendMessage(sug)}
                                    disabled={isLoading}
                                    fontSize="2xs"
                                    h="auto"
                                    py={1.5}
                                    px={2.5}
                                    whiteSpace="normal"
                                    textAlign="left"
                                  >
                                    {sug}
                                  </Button>
                                ))}
                              </Flex>
                            </Box>
                          )}

                          {/* Timestamp */}
                          <Text
                            fontSize="2xs"
                            color="#94a3b8"
                            mt={1.5}
                            textAlign={isUser ? 'right' : 'left'}
                          >
                            {new Date(msg.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </Text>
                        </Box>
                      </Flex>
                    </Flex>
                  );
                })}

                {/* Loading state */}
                {isLoading && (
                  <Flex align="center" gap={3}>
                    <Box
                      w="32px"
                      h="32px"
                      borderRadius="lg"
                      bg="#2563eb"
                      color="white"
                      display="flex"
                      alignItems="center"
                      justifyContent="center"
                    >
                      <Bot size={16} />
                    </Box>
                    <Box
                      p={3.5}
                      borderRadius="xl"
                      bg="#ffffff"
                      border="1px solid"
                      borderColor="#e2e8f0"
                      display="flex"
                      alignItems="center"
                      gap={2}
                    >
                      <RefreshCw size={14} className="animate-spin" color="#2563eb" />
                      <Text fontSize="xs" color="#475569">
                        Reviewing ERP data and preparing your response...
                      </Text>
                    </Box>
                  </Flex>
                )}

                <div ref={messagesEndRef} />
              </Stack>
            </Box>

            {/* Input Bar */}
            <Box
              p={4}
              borderTop="1px solid"
              borderColor="#e2e8f0"
              bg="#ffffff"
              borderBottomRadius="xl"
            >
              <Flex gap={3} align="center">
                <Box flex="1" position="relative">
                  <textarea
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                    placeholder="Ask a question, compare projects, analyze stock, or draft an email... (Enter to send)"
                    rows={1}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      fontSize: '13px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      outline: 'none',
                      resize: 'none',
                      fontFamily: 'inherit',
                      color: '#0f172a',
                      backgroundColor: '#f8fafc',
                    }}
                  />
                </Box>
                <Button
                  bg="#2563eb"
                  color="white"
                  _hover={{ bg: '#1d4ed8' }}
                  disabled={!inputValue.trim() || isLoading}
                  onClick={() => handleSendMessage()}
                  px={5}
                  h="40px"
                  borderRadius="lg"
                  fontSize="xs"
                  fontWeight="semibold"
                >
                  <Send size={14} style={{ marginRight: 6 }} /> Send
                </Button>
              </Flex>

              {/* Bottom Quick Chips */}
              <Flex gap={2} mt={3} wrap="wrap" align="center">
                <Text fontSize="2xs" color="#64748b" fontWeight="bold">
                  Quick Queries:
                </Text>
                {[
                  { label: 'Active Projects', mod: 'projects' },
                  { label: 'Low Stock Reorder', mod: 'inventory' },
                  { label: 'Pending Approvals', mod: 'requisitions' },
                  { label: 'Recent Purchase Orders', mod: 'procurement' },
                  { label: 'Workforce Summary', mod: 'hr' },
                ]
                  .filter((q) => canAccessModule(q.mod))
                  .map((tag, tIdx) => (
                    <Button
                      key={tIdx}
                      size="2xs"
                      variant="subtle"
                      bg="#f1f5f9"
                      color="#334155"
                      _hover={{ bg: '#eff6ff', color: '#1d4ed8' }}
                      borderRadius="md"
                      px={2}
                      py={1}
                      h="auto"
                      fontSize="2xs"
                      disabled={isLoading}
                      onClick={() => handleSendMessage(tag.label)}
                    >
                      {tag.label}
                    </Button>
                  ))}
              </Flex>
            </Box>
          </Box>
        </Box>
      </SimpleGrid>
    </Box>
  );
};
