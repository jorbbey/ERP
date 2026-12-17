import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Flex,
  Text,
  Button,
  Stack,
  Textarea,
} from '@chakra-ui/react';
import {
  X,
  Maximize2,
  Minimize2,
  Send,
  Trash2,
  HardHat,
  Boxes,
  ClipboardList,
  ShoppingCart,
  Users,
  Scale,
  RotateCcw,
  Bot,
  User,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { ChatMessage } from '../../../services/chatbot/types';
import {
  chatbotService,
  buildScopedERPContext,
  loadAssistantThread,
  saveAssistantThread,
} from '../../../services/chatbot/chatbotService';
import { StructuredResponseView } from './StructuredResponseView';
import { FormattedMessageText } from './FormattedMessageText';

const SUGGESTED_PROMPTS = [
  { text: 'Summarize our active projects and flag any behind schedule', moduleKey: 'projects' },
  { text: 'What materials are running low in stock right now?', moduleKey: 'inventory' },
  { text: 'Show pending requisitions awaiting approval', moduleKey: 'requisitions' },
  { text: 'Which purchase orders are awaiting delivery or payment?', moduleKey: 'procurement' },
  { text: 'Give me a summary of our latest payroll run', moduleKey: 'payroll' },
  { text: 'Give me a quick operational briefing for my role', moduleKey: '' },
];

const QUICK_ACTIONS = [
  { label: 'Projects', moduleKey: 'projects', query: 'Show me active projects', icon: HardHat },
  { label: 'Inventory', moduleKey: 'inventory', query: 'What items are low in stock?', icon: Boxes },
  { label: 'Requisitions', moduleKey: 'requisitions', query: 'Show pending requisitions', icon: ClipboardList },
  { label: 'Procurement', moduleKey: 'procurement', query: 'What purchase orders are awaiting delivery?', icon: ShoppingCart },
  { label: 'Personnel', moduleKey: 'hr', query: 'Show active company staff overview', icon: Users },
  { label: 'Finance', moduleKey: 'accounting', query: 'Give me an accounting & ledger summary', icon: Scale },
];

export interface FloatingAIAssistantProps {
  isOpen?: boolean;
  onClose?: () => void;
  hideFloatingTrigger?: boolean;
}

export const FloatingAIAssistant: React.FC<FloatingAIAssistantProps> = ({
  isOpen: controlledIsOpen,
  onClose,
  hideFloatingTrigger = false,
}) => {
  const navigate = useNavigate();
  const erp = useERP();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalOpen;
  const setIsOpen = (next: boolean) => {
    if (controlledIsOpen !== undefined) {
      if (!next) onClose?.();
    } else {
      setInternalOpen(next);
    }
  };
  const [isExpanded, setIsExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadAssistantThread(erp.activeCompany?.id, erp.activeRole)
  );

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setMessages(loadAssistantThread(erp.activeCompany?.id, erp.activeRole));
  }, [erp.activeCompany?.id, erp.activeRole]);

  useEffect(() => {
    const syncThread = () => {
      setMessages(loadAssistantThread(erp.activeCompany?.id, erp.activeRole));
    };
    window.addEventListener('erp-assistant-thread-updated', syncThread);
    return () => window.removeEventListener('erp-assistant-thread-updated', syncThread);
  }, [erp.activeCompany?.id, erp.activeRole]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, messages, loading]);

  const updateMessages = (updater: (prev: ChatMessage[]) => ChatMessage[]) => {
    setMessages((prev) => {
      const next = updater(prev);
      saveAssistantThread(next, erp.activeCompany?.id, erp.activeRole);
      return next;
    });
  };

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query || loading) return;

    if (!textToSend) setInput('');

    const userMessage: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toISOString(),
    };

    const historySnapshot = messages;
    updateMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    try {
      const contextData = buildScopedERPContext(erp);

      const response = await chatbotService.sendMessage({
        query,
        history: historySnapshot,
        context: contextData,
      });

      const assistantMessage: ChatMessage = {
        id: `asst-${Date.now()}`,
        role: 'assistant',
        content: response.message,
        timestamp: new Date().toISOString(),
        structuredData: response.structuredData,
        suggestedFollowUps: response.suggestedFollowUps,
        actions: response.actions,
      };

      updateMessages((prev) => [...prev, assistantMessage]);
    } catch (err: any) {
      const errorMessage: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content:
          err?.message ||
          "Sorry, I couldn't process that request right now. Please try again.",
        timestamp: new Date().toISOString(),
        isError: true,
        retryQuery: query,
      };
      updateMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<any>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClear = () => {
    updateMessages(() => []);
  };

  const visibleSuggestions = SUGGESTED_PROMPTS.filter(
    (p) => !p.moduleKey || erp.canAccessModule(p.moduleKey)
  );

  return (
    <>
      {!hideFloatingTrigger && !isOpen && (
        <Box
          position="fixed"
          bottom={{ base: '18px', md: '24px' }}
          right={{ base: '18px', md: '24px' }}
          zIndex="1000"
        >
          <Box
            as="button"
            onClick={() => setIsOpen(true)}
            display="flex"
            alignItems="center"
            gap={2.5}
            px={4}
            py={3}
            bg="#ffffff"
            color="#0f172a"
            borderRadius="9999px"
            boxShadow="0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.05)"
            border="1px solid #cbd5e1"
            cursor="pointer"
            _hover={{
              bg: '#f8fafc',
              borderColor: '#94a3b8',
              transform: 'translateY(-2px)',
              boxShadow: '0 14px 28px -5px rgba(0, 0, 0, 0.15)',
            }}
            transition="all 0.2s cubic-bezier(0.4, 0, 0.2, 1)"
          >
            <Box
              w="28px"
              h="28px"
              borderRadius="full"
              bg="#2563eb"
              display="flex"
              alignItems="center"
              justifyContent="center"
              color="white"
              boxShadow="0 2px 5px rgba(37,99,235,0.3)"
            >
              <Bot size={16} />
            </Box>
            <Box textAlign="left">
              <Text fontSize="xs" fontWeight="bold" lineHeight="1.1" color="#0f172a">
                Civanta Assistant
              </Text>
              <Text fontSize="10px" color="#64748b">
                Ask anything
              </Text>
            </Box>
          </Box>
        </Box>
      )}

      {isOpen && (
        <Box
          position="fixed"
          top={{ base: '0', md: '64px' }}
          right={{ base: '0', md: '20px' }}
          bottom={{ base: '0', md: 'auto' }}
          left={{ base: '0', md: 'auto' }}
          w={{
            base: '100vw',
            md: isExpanded ? '640px' : '410px',
          }}
          h={{
            base: '100vh',
            md: isExpanded ? 'calc(100vh - 84px)' : '600px',
          }}
          maxH={{ md: 'calc(100vh - 84px)' }}
          bg="#ffffff"
          borderRadius={{ base: '0', md: '14px' }}
          boxShadow={{
            base: 'none',
            md: '0 20px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.06)',
          }}
          border={{ base: 'none', md: '1px solid #cbd5e1' }}
          display="flex"
          flexDirection="column"
          zIndex="1100"
          overflow="hidden"
        >
          {/* Header */}
          <Flex
            align="center"
            justify="space-between"
            px={4}
            py={3}
            bg="#ffffff"
            color="#0f172a"
            borderBottom="1px solid #e2e8f0"
          >
            <Flex align="center" gap={2.5}>
              <Box
                w="32px"
                h="32px"
                borderRadius="8px"
                bg="#2563eb"
                display="flex"
                alignItems="center"
                justifyContent="center"
                boxShadow="0 2px 5px rgba(37,99,235,0.25)"
              >
                <Bot size={17} color="white" />
              </Box>
              <Box>
                <Text fontSize="sm" fontWeight="bold" color="#0f172a">
                  Civanta Assistant
                </Text>
                <Text fontSize="10px" color="#64748b">
                  {erp.activeCompany.name} • {erp.activeRole}
                </Text>
              </Box>
            </Flex>

            {/* Header Action Buttons */}
            <Flex align="center" gap={1}>
              {messages.length > 0 && (
                <Box
                  as="button"
                  onClick={handleClear}
                  p={1.5}
                  borderRadius="6px"
                  color="#64748b"
                  _hover={{ bg: '#f1f5f9', color: '#0f172a' }}
                  cursor="pointer"
                  title="Clear conversation"
                >
                  <Trash2 size={15} />
                </Box>
              )}

              <Box
                as="button"
                display={{ base: 'none', md: 'flex' }}
                onClick={() => setIsExpanded(!isExpanded)}
                p={1.5}
                borderRadius="6px"
                color="#64748b"
                _hover={{ bg: '#f1f5f9', color: '#0f172a' }}
                cursor="pointer"
                title={isExpanded ? 'Collapse' : 'Expand'}
              >
                {isExpanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </Box>

              <Box
                as="button"
                onClick={() => setIsOpen(false)}
                p={1.5}
                borderRadius="6px"
                color="#64748b"
                _hover={{ bg: '#f1f5f9', color: '#0f172a' }}
                cursor="pointer"
                title="Close"
              >
                <X size={17} />
              </Box>
            </Flex>
          </Flex>

          {/* Chat Messages Body */}
          <Box
            flex="1"
            overflowY="auto"
            p={4}
            bg="#f8fafc"
            display="flex"
            flexDirection="column"
            gap={3}
          >
            {/* EMPTY STATE */}
            {messages.length === 0 && (
              <Box my="auto" py={3}>
                <Box textAlign="center" mb={4}>
                  <Box
                    w="48px"
                    h="48px"
                    borderRadius="14px"
                    bg="#dbeafe"
                    color="#2563eb"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    mx="auto"
                    mb={3}
                  >
                    <Bot size={26} />
                  </Box>
                  <Text fontSize="sm" fontWeight="bold" color="#0f172a">
                    Hi {erp.currentUserName || 'there'}, I'm your Civanta Assistant
                  </Text>
                  <Text fontSize="xs" color="#64748b" maxW="320px" mx="auto" mt={1}>
                    Ask questions in plain language, explore projects, track low stock, compare budgets, or draft site updates.
                  </Text>
                </Box>

                <Text
                  fontSize="11px"
                  fontWeight="bold"
                  color="#64748b"
                  textTransform="uppercase"
                  letterSpacing="wider"
                  mb={2}
                  px={1}
                >
                  Suggested Questions
                </Text>
                <Stack gap={1.5}>
                  {visibleSuggestions.map((prompt, idx) => (
                    <Box
                      key={idx}
                      as="button"
                      onClick={() => handleSend(prompt.text)}
                      p={2.5}
                      bg="white"
                      border="1px solid #e2e8f0"
                      borderRadius="8px"
                      fontSize="xs"
                      color="#334155"
                      textAlign="left"
                      display="flex"
                      alignItems="center"
                      justifyContent="space-between"
                      _hover={{ bg: '#eff6ff', borderColor: '#93c5fd', color: '#1d4ed8' }}
                      transition="all 0.15s ease"
                      cursor="pointer"
                    >
                      <Text>{prompt.text}</Text>
                      <ArrowRight size={13} style={{ flexShrink: 0, opacity: 0.6 }} />
                    </Box>
                  ))}
                </Stack>
              </Box>
            )}

            {/* MESSAGES THREAD */}
            {messages.map((msg) => (
              <Box
                key={msg.id}
                alignSelf={msg.role === 'user' ? 'flex-end' : 'flex-start'}
                maxW={{ base: '88%', md: '85%' }}
              >
                <Flex
                  align="start"
                  gap={2}
                  flexDirection={msg.role === 'user' ? 'row-reverse' : 'row'}
                >
                  <Box
                    w="24px"
                    h="24px"
                    borderRadius="full"
                    bg={msg.role === 'user' ? '#2563eb' : '#0f172a'}
                    color="white"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    flexShrink={0}
                    mt={0.5}
                  >
                    {msg.role === 'user' ? <User size={13} /> : <Bot size={13} />}
                  </Box>

                  <Box minW={0}>
                    <Box
                      p={3}
                      borderRadius="12px"
                      bg={
                        msg.role === 'user'
                          ? '#2563eb'
                          : msg.isError
                          ? '#fef2f2'
                          : '#ffffff'
                      }
                      color={
                        msg.role === 'user'
                          ? 'white'
                          : msg.isError
                          ? '#991b1b'
                          : '#0f172a'
                      }
                      border={
                        msg.role === 'user'
                          ? 'none'
                          : msg.isError
                          ? '1px solid #fecaca'
                          : '1px solid #e2e8f0'
                      }
                      boxShadow="xs"
                      fontSize="xs"
                    >
                      <FormattedMessageText content={msg.content} isUser={msg.role === 'user'} />
                      {msg.isError && msg.retryQuery && (
                        <Button
                          mt={2}
                          size="2xs"
                          variant="outline"
                          borderColor="#fca5a5"
                          color="#991b1b"
                          _hover={{ bg: '#fee2e2' }}
                          onClick={() => handleSend(msg.retryQuery)}
                          disabled={loading}
                        >
                          <RotateCcw size={11} style={{ marginRight: 4 }} /> Retry
                        </Button>
                      )}
                    </Box>

                    {msg.structuredData && (
                      <StructuredResponseView
                        data={msg.structuredData}
                        onActionClick={(path) => {
                          setIsOpen(false);
                          navigate(path);
                        }}
                      />
                    )}

                    {msg.actions && msg.actions.length > 0 && (
                      <Flex wrap="wrap" gap={1.5} mt={2}>
                        {msg.actions.map((act, idx) => (
                          <Button
                            key={idx}
                            size="2xs"
                            variant="outline"
                            bg="#ffffff"
                            borderColor="#bfdbfe"
                            color="#1d4ed8"
                            _hover={{ bg: '#eff6ff' }}
                            onClick={() => {
                              if (act.path) {
                                setIsOpen(false);
                                navigate(act.path);
                              }
                            }}
                          >
                            {act.label} <ExternalLink size={10} style={{ marginLeft: 4 }} />
                          </Button>
                        ))}
                      </Flex>
                    )}

                    {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                      <Flex wrap="wrap" gap={1.5} mt={2}>
                        {msg.suggestedFollowUps.slice(0, 3).map((followUp, idx) => (
                          <Box
                            key={idx}
                            as="button"
                            onClick={() => handleSend(followUp)}
                            px={2.5}
                            py={1}
                            bg="#ffffff"
                            border="1px solid #cbd5e1"
                            borderRadius="md"
                            fontSize="10px"
                            color="#334155"
                            textAlign="left"
                            _hover={{ bg: '#eff6ff', borderColor: '#93c5fd', color: '#1d4ed8' }}
                            cursor="pointer"
                            transition="background 0.15s ease"
                          >
                            {followUp}
                          </Box>
                        ))}
                      </Flex>
                    )}

                    <Text
                      fontSize="9px"
                      color="#94a3b8"
                      mt={1}
                      textAlign={msg.role === 'user' ? 'right' : 'left'}
                    >
                      {msg.timestamp.includes('T')
                        ? new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : msg.timestamp}
                    </Text>
                  </Box>
                </Flex>
              </Box>
            ))}

            {/* LOADING TYPING INDICATOR */}
            {loading && (
              <Flex align="center" gap={2} alignSelf="flex-start">
                <Box
                  w="24px"
                  h="24px"
                  borderRadius="full"
                  bg="#2563eb"
                  color="white"
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                >
                  <Bot size={13} />
                </Box>
                <Box
                  px={3}
                  py={2.5}
                  bg="white"
                  border="1px solid #e2e8f0"
                  borderRadius="12px"
                  display="flex"
                  alignItems="center"
                  gap={1.5}
                >
                  <Box w="6px" h="6px" borderRadius="full" bg="#2563eb" animation="pulse 1s infinite" />
                  <Box
                    w="6px"
                    h="6px"
                    borderRadius="full"
                    bg="#2563eb"
                    animation="pulse 1s infinite 0.2s"
                  />
                  <Box
                    w="6px"
                    h="6px"
                    borderRadius="full"
                    bg="#2563eb"
                    animation="pulse 1s infinite 0.4s"
                  />
                  <Text fontSize="10px" color="#64748b" ml={1}>
                    Thinking...
                  </Text>
                </Box>
              </Flex>
            )}

            <div ref={messagesEndRef} />
          </Box>

          {/* Quick Actions Bar */}
          <Box px={3} py={2} bg="#ffffff" borderTop="1px solid #e2e8f0">
            <Flex gap={1.5} overflowX="auto" pb={1} className="scrollbar-none">
              {QUICK_ACTIONS.filter(
                (a) =>
                  a.moduleKey === 'hr'
                    ? erp.canAccessModule('hr') || erp.canAccessModule('employees')
                    : erp.canAccessModule(a.moduleKey)
              ).map((action, idx) => {
                const Icon = action.icon;
                return (
                  <Box
                    key={idx}
                    as="button"
                    onClick={() => handleSend(action.query)}
                    display="flex"
                    alignItems="center"
                    gap={1.5}
                    px={2.5}
                    py={1}
                    bg="#f8fafc"
                    border="1px solid #e2e8f0"
                    borderRadius="6px"
                    fontSize="11px"
                    color="#475569"
                    fontWeight="medium"
                    whiteSpace="nowrap"
                    flexShrink={0}
                    _hover={{ bg: '#eff6ff', borderColor: '#bfdbfe', color: '#1e40af' }}
                    cursor="pointer"
                    transition="all 0.15s ease"
                  >
                    <Icon size={12} />
                    {action.label}
                  </Box>
                );
              })}
            </Flex>
          </Box>

          {/* Chat Input Bar */}
          <Box p={3} bg="#ffffff" borderTop="1px solid #f1f5f9">
            <Flex gap={2} align="flex-end">
              <Textarea
                ref={inputRef}
                value={input}
                onChange={(e: any) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about projects, stock, approvals, or anything else..."
                rows={1}
                flex="1"
                p={2.5}
                fontSize="xs"
                bg="#f8fafc"
                border="1px solid #cbd5e1"
                borderRadius="8px"
                outline="none"
                resize="none"
                disabled={loading}
                _focus={{
                  borderColor: '#2563eb',
                  bg: '#ffffff',
                  boxShadow: '0 0 0 1px #2563eb',
                }}
                maxH="100px"
              />
              <Button
                size="sm"
                bg="#2563eb"
                color="white"
                onClick={() => handleSend()}
                disabled={!input.trim() || loading}
                _hover={{ bg: '#1d4ed8' }}
                borderRadius="8px"
                px={3}
                flexShrink={0}
              >
                <Send size={15} />
              </Button>
            </Flex>
            <Flex justify="space-between" align="center" mt={1.5} px={1}>
              <Text fontSize="10px" color="#94a3b8">
                Enter to send • Shift+Enter for newline
              </Text>
              <Text fontSize="10px" color="#94a3b8">
                {erp.activeRole} Scope
              </Text>
            </Flex>
          </Box>
        </Box>
      )}
    </>
  );
};
