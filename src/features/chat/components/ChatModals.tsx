import React, { useState } from 'react';
import { Box, Flex, Text, Heading, Button, Input, Stack } from '@chakra-ui/react';
import { X, Search, Users, Plus, Trash2, Forward, Check, Download, BarChart3, MessageSquare } from 'lucide-react';
import type { ChatGroup, ChatMessage, ChatPoll, Employee } from '../../../types';
import { getInitials, getSenderColor } from '../chatUtils';

const GROUP_COLORS = ['#00a884', '#0284c7', '#7c3aed', '#d97706', '#dc2626', '#0d9488', '#2563eb'];

interface NewGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  currentUserName: string;
  onCreateGroup: (data: { name: string; description: string; members: string[]; avatarColor: string }) => void;
}

export const NewGroupModal: React.FC<NewGroupModalProps> = ({
  isOpen,
  onClose,
  employees,
  currentUserName,
  onCreateGroup
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [avatarColor, setAvatarColor] = useState(GROUP_COLORS[0]);

  if (!isOpen) return null;

  const eligibleEmployees = employees.filter(
    (e) =>
      e.name !== currentUserName &&
      (e.name.toLowerCase().includes(search.toLowerCase()) ||
        (e.department || '').toLowerCase().includes(search.toLowerCase()) ||
        (e.role || '').toLowerCase().includes(search.toLowerCase()))
  );

  const toggleMember = (empName: string) => {
    setSelectedMembers((prev) =>
      prev.includes(empName) ? prev.filter((m) => m !== empName) : [...prev, empName]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateGroup({
      name: name.trim(),
      description: description.trim(),
      members: selectedMembers,
      avatarColor
    });
    setName('');
    setDescription('');
    setSelectedMembers([]);
    setSearch('');
    onClose();
  };

  return (
    <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.55)" zIndex={1500} align="center" justify="center" p={4}>
      <Box bg="white" borderRadius="14px" maxW="480px" w="100%" overflow="hidden" border="1px solid #e2e8f0" boxShadow="xl">
        <Flex justify="space-between" align="center" px={5} py={3.5} bg="#075e54" color="white">
          <Flex align="center" gap={2}>
            <Users size={18} />
            <Heading size="sm">Create New Team Group</Heading>
          </Flex>
          <Box as="button" onClick={onClose} cursor="pointer" p={1}>
            <X size={18} />
          </Box>
        </Flex>

        <form onSubmit={handleSubmit}>
          <Stack gap={3.5} p={5}>
            <Box>
              <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Group Name</Text>
              <Input
                size="sm"
                placeholder="e.g. Bridge Pier 4 Concrete Crew"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </Box>

            <Box>
              <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Group Topic / Description</Text>
              <Input
                size="sm"
                placeholder="Purpose of this group..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Box>

            <Box>
              <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1.5}>Group Icon Color</Text>
              <Flex gap={2}>
                {GROUP_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    aria-label={`Select color ${col}`}
                    onClick={() => setAvatarColor(col)}
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '9999px',
                      backgroundColor: col,
                      border: avatarColor === col ? '2px solid #0f172a' : '2px solid transparent',
                      cursor: 'pointer'
                    }}
                  />
                ))}
              </Flex>
            </Box>

            <Box>
              <Flex justify="space-between" align="center" mb={1.5}>
                <Text fontSize="xs" fontWeight="semibold" color="#334155">
                  Add Participants ({selectedMembers.length} selected)
                </Text>
                {selectedMembers.length > 0 && (
                  <Button size="xs" variant="ghost" onClick={() => setSelectedMembers([])}>Clear</Button>
                )}
              </Flex>
              <Input
                size="xs"
                placeholder="Search colleagues by name, department, or role..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                mb={2}
              />
              <Box maxH="190px" overflowY="auto" border="1px solid #e2e8f0" borderRadius="10px" p={1.5}>
                {eligibleEmployees.length === 0 ? (
                  <Text fontSize="xs" color="#94a3b8" textAlign="center" py={4}>No matching staff found.</Text>
                ) : (
                  <Stack gap={1}>
                    {eligibleEmployees.map((emp) => {
                      const checked = selectedMembers.includes(emp.name);
                      return (
                        <Flex
                          key={emp.id}
                          align="center"
                          justify="space-between"
                          px={2.5}
                          py={1.5}
                          borderRadius="8px"
                          bg={checked ? '#ecfdf5' : 'transparent'}
                          _hover={{ bg: checked ? '#ecfdf5' : '#f8fafc' }}
                          cursor="pointer"
                          onClick={() => toggleMember(emp.name)}
                        >
                          <Flex align="center" gap={2.5} minW="0">
                            <Flex
                              w="28px"
                              h="28px"
                              borderRadius="full"
                              bg={getSenderColor(emp.name)}
                              color="white"
                              fontSize="10px"
                              fontWeight="bold"
                              align="center"
                              justify="center"
                              flexShrink={0}
                            >
                              {getInitials(emp.name)}
                            </Flex>
                            <Box minW="0">
                              <Text fontSize="xs" fontWeight="semibold" color="#0f172a" truncate>{emp.name}</Text>
                              <Text fontSize="10px" color="#64748b" truncate>{emp.role || emp.department}</Text>
                            </Box>
                          </Flex>
                          <Flex
                            w="18px"
                            h="18px"
                            borderRadius="full"
                            border="1px solid"
                            borderColor={checked ? '#00a884' : '#cbd5e1'}
                            bg={checked ? '#00a884' : 'white'}
                            color="white"
                            align="center"
                            justify="center"
                            flexShrink={0}
                          >
                            {checked && <Check size={11} />}
                          </Flex>
                        </Flex>
                      );
                    })}
                  </Stack>
                )}
              </Box>
            </Box>

            <Flex justify="flex-end" gap={2} pt={2} borderTop="1px solid #e2e8f0">
              <Button size="sm" variant="outline" type="button" onClick={onClose}>Cancel</Button>
              <Button size="sm" bg="#00a884" color="white" _hover={{ bg: '#008f72' }} type="submit" disabled={!name.trim()}>
                Create Group
              </Button>
            </Flex>
          </Stack>
        </form>
      </Box>
    </Flex>
  );
};

interface NewDirectChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  currentUserName: string;
  onlineNames: Set<string>;
  onSelectEmployee: (empName: string) => void;
  onOpenNewGroup: () => void;
}

export const NewDirectChatModal: React.FC<NewDirectChatModalProps> = ({
  isOpen,
  onClose,
  employees,
  currentUserName,
  onlineNames,
  onSelectEmployee,
  onOpenNewGroup
}) => {
  const [search, setSearch] = useState('');
  if (!isOpen) return null;

  const filtered = employees.filter(
    (e) =>
      e.name !== currentUserName &&
      (e.name.toLowerCase().includes(search.toLowerCase()) ||
        (e.role || '').toLowerCase().includes(search.toLowerCase()) ||
        (e.department || '').toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.55)" zIndex={1500} align="center" justify="center" p={4}>
      <Box bg="white" borderRadius="14px" maxW="440px" w="100%" overflow="hidden" border="1px solid #e2e8f0" boxShadow="xl">
        <Flex justify="space-between" align="center" px={5} py={3.5} bg="#075e54" color="white">
          <Flex align="center" gap={2}>
            <MessageSquare size={18} />
            <Heading size="sm">New Chat</Heading>
          </Flex>
          <Box as="button" onClick={onClose} cursor="pointer" p={1}>
            <X size={18} />
          </Box>
        </Flex>

        <Box p={4}>
          <Flex align="center" gap={2} px={3} py={1.5} bg="#f1f5f9" borderRadius="10px" mb={3}>
            <Search size={14} color="#64748b" />
            <Input
              size="xs"
              variant="flushed"
              border="none"
              placeholder="Search staff name, role, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Flex>

          <Flex
            as="button"
            w="100%"
            align="center"
            gap={3}
            p={2.5}
            mb={2}
            borderRadius="10px"
            bg="#f0fdf4"
            _hover={{ bg: '#dcfce7' }}
            cursor="pointer"
            onClick={() => {
              onClose();
              onOpenNewGroup();
            }}
          >
            <Flex w="36px" h="36px" borderRadius="full" bg="#00a884" color="white" align="center" justify="center">
              <Users size={17} />
            </Flex>
            <Box textAlign="left">
              <Text fontSize="xs" fontWeight="bold" color="#0f172a">New Team Group</Text>
              <Text fontSize="11px" color="#475569">Create a group with multiple colleagues</Text>
            </Box>
          </Flex>

          <Text fontSize="11px" fontWeight="semibold" color="#64748b" px={1} mb={1.5}>
            Team Directory ({filtered.length})
          </Text>
          <Box maxH="300px" overflowY="auto">
            <Stack gap={1}>
              {filtered.map((emp) => {
                const isOnline = onlineNames.has(emp.name.toLowerCase());
                return (
                  <Flex
                    key={emp.id}
                    as="button"
                    w="100%"
                    align="center"
                    gap={3}
                    px={2.5}
                    py={2}
                    borderRadius="10px"
                    _hover={{ bg: '#f8fafc' }}
                    cursor="pointer"
                    textAlign="left"
                    onClick={() => {
                      onSelectEmployee(emp.name);
                      onClose();
                    }}
                  >
                    <Box position="relative" flexShrink={0}>
                      <Flex
                        w="36px"
                        h="36px"
                        borderRadius="full"
                        bg={getSenderColor(emp.name)}
                        color="white"
                        fontSize="xs"
                        fontWeight="bold"
                        align="center"
                        justify="center"
                      >
                        {getInitials(emp.name)}
                      </Flex>
                      {isOnline && (
                        <Box
                          position="absolute"
                          bottom="0"
                          right="0"
                          w="10px"
                          h="10px"
                          borderRadius="full"
                          bg="#22c55e"
                          border="2px solid white"
                        />
                      )}
                    </Box>
                    <Box flex="1" minW="0">
                      <Text fontSize="xs" fontWeight="semibold" color="#0f172a" truncate>{emp.name}</Text>
                      <Text fontSize="11px" color="#64748b" truncate>
                        {emp.role || emp.position} · {emp.department}
                      </Text>
                    </Box>
                  </Flex>
                );
              })}
            </Stack>
          </Box>
        </Box>
      </Box>
    </Flex>
  );
};

interface CreatePollModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreatePoll: (poll: ChatPoll) => void;
}

export const CreatePollModal: React.FC<CreatePollModalProps> = ({ isOpen, onClose, onCreatePoll }) => {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);

  if (!isOpen) return null;

  const validOptions = options.map((o) => o.trim()).filter(Boolean);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || validOptions.length < 2) return;
    onCreatePoll({
      question: question.trim(),
      allowMultiple,
      options: validOptions.map((text, idx) => ({
        id: `opt_${Date.now()}_${idx}`,
        text,
        votes: []
      }))
    });
    setQuestion('');
    setOptions(['', '']);
    setAllowMultiple(false);
    onClose();
  };

  return (
    <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.55)" zIndex={1500} align="center" justify="center" p={4}>
      <Box bg="white" borderRadius="14px" maxW="440px" w="100%" overflow="hidden" border="1px solid #e2e8f0" boxShadow="xl">
        <Flex justify="space-between" align="center" px={5} py={3.5} bg="#075e54" color="white">
          <Flex align="center" gap={2}>
            <BarChart3 size={18} />
            <Heading size="sm">Create Poll</Heading>
          </Flex>
          <Box as="button" onClick={onClose} cursor="pointer" p={1}>
            <X size={18} />
          </Box>
        </Flex>

        <form onSubmit={handleSubmit}>
          <Stack gap={3.5} p={5}>
            <Box>
              <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1}>Question</Text>
              <Input
                size="sm"
                placeholder="Ask a question..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                required
              />
            </Box>

            <Box>
              <Text fontSize="xs" fontWeight="semibold" color="#334155" mb={1.5}>Options</Text>
              <Stack gap={2}>
                {options.map((opt, idx) => (
                  <Flex key={idx} gap={2} align="center">
                    <Input
                      size="sm"
                      placeholder={`Option ${idx + 1}`}
                      value={opt}
                      onChange={(e) => setOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                    />
                    {options.length > 2 && (
                      <Button
                        size="xs"
                        variant="ghost"
                        colorPalette="red"
                        type="button"
                        onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </Flex>
                ))}
              </Stack>
              {options.length < 8 && (
                <Button
                  size="xs"
                  variant="ghost"
                  color="#00a884"
                  mt={2}
                  type="button"
                  onClick={() => setOptions((prev) => [...prev, ''])}
                >
                  <Plus size={14} /> Add Option
                </Button>
              )}
            </Box>

            <Flex
              align="center"
              justify="space-between"
              p={2.5}
              bg="#f8fafc"
              borderRadius="8px"
              cursor="pointer"
              onClick={() => setAllowMultiple((v) => !v)}
            >
              <Text fontSize="xs" color="#334155" fontWeight="medium">Allow multiple answers</Text>
              <Box
                w="36px"
                h="20px"
                borderRadius="full"
                bg={allowMultiple ? '#00a884' : '#cbd5e1'}
                position="relative"
                transition="background-color 0.15s ease"
              >
                <Box
                  w="16px"
                  h="16px"
                  borderRadius="full"
                  bg="white"
                  position="absolute"
                  top="2px"
                  left={allowMultiple ? '18px' : '2px'}
                  transition="left 0.15s ease"
                />
              </Box>
            </Flex>

            <Flex justify="flex-end" gap={2} pt={2} borderTop="1px solid #e2e8f0">
              <Button size="sm" variant="outline" type="button" onClick={onClose}>Cancel</Button>
              <Button
                size="sm"
                bg="#00a884"
                color="white"
                _hover={{ bg: '#008f72' }}
                type="submit"
                disabled={!question.trim() || validOptions.length < 2}
              >
                Send Poll
              </Button>
            </Flex>
          </Stack>
        </form>
      </Box>
    </Flex>
  );
};

interface ForwardMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  messageCount: number;
  groups: ChatGroup[];
  employees: Employee[];
  currentUserName: string;
  getDmId: (otherName: string) => string;
  onForward: (targetChannelIds: string[]) => void;
}

export const ForwardMessageModal: React.FC<ForwardMessageModalProps> = ({
  isOpen,
  onClose,
  messageCount,
  groups,
  employees,
  currentUserName,
  getDmId,
  onForward
}) => {
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const toggleTarget = (id: string) => {
    setSelectedTargets((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };

  const filteredGroups = groups.filter((g) => g.name.toLowerCase().includes(search.toLowerCase()));
  const filteredEmployees = employees.filter(
    (e) => e.name !== currentUserName && e.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleConfirm = () => {
    if (selectedTargets.length === 0) return;
    onForward(selectedTargets);
    setSelectedTargets([]);
    setSearch('');
    onClose();
  };

  return (
    <Flex position="fixed" inset={0} bg="rgba(15, 23, 42, 0.55)" zIndex={1500} align="center" justify="center" p={4}>
      <Box bg="white" borderRadius="14px" maxW="440px" w="100%" overflow="hidden" border="1px solid #e2e8f0" boxShadow="xl">
        <Flex justify="space-between" align="center" px={5} py={3.5} bg="#075e54" color="white">
          <Flex align="center" gap={2}>
            <Forward size={17} />
            <Heading size="sm">Forward {messageCount} {messageCount === 1 ? 'message' : 'messages'} to</Heading>
          </Flex>
          <Box as="button" onClick={onClose} cursor="pointer" p={1}>
            <X size={18} />
          </Box>
        </Flex>

        <Box p={4}>
          <Input
            size="sm"
            placeholder="Search groups or colleagues..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            mb={3}
          />

          <Box maxH="280px" overflowY="auto">
            <Stack gap={1}>
              <Text fontSize="11px" fontWeight="semibold" color="#64748b" px={1}>Groups &amp; Channels</Text>
              {filteredGroups.map((g) => {
                const checked = selectedTargets.includes(g.id);
                return (
                  <Flex
                    key={g.id}
                    align="center"
                    justify="space-between"
                    px={2.5}
                    py={2}
                    borderRadius="8px"
                    bg={checked ? '#ecfdf5' : 'transparent'}
                    _hover={{ bg: checked ? '#ecfdf5' : '#f8fafc' }}
                    cursor="pointer"
                    onClick={() => toggleTarget(g.id)}
                  >
                    <Flex align="center" gap={2.5}>
                      <Flex
                        w="30px"
                        h="30px"
                        borderRadius="full"
                        bg={g.avatarColor || '#00a884'}
                        color="white"
                        fontSize="11px"
                        fontWeight="bold"
                        align="center"
                        justify="center"
                      >
                        {getInitials(g.name)}
                      </Flex>
                      <Text fontSize="xs" fontWeight="semibold" color="#0f172a">{g.name}</Text>
                    </Flex>
                    <Flex
                      w="18px"
                      h="18px"
                      borderRadius="full"
                      border="1px solid"
                      borderColor={checked ? '#00a884' : '#cbd5e1'}
                      bg={checked ? '#00a884' : 'white'}
                      color="white"
                      align="center"
                      justify="center"
                    >
                      {checked && <Check size={11} />}
                    </Flex>
                  </Flex>
                );
              })}

              <Text fontSize="11px" fontWeight="semibold" color="#64748b" px={1} mt={2}>Direct Messages</Text>
              {filteredEmployees.map((emp) => {
                const dmId = getDmId(emp.name);
                const checked = selectedTargets.includes(dmId);
                return (
                  <Flex
                    key={emp.id}
                    align="center"
                    justify="space-between"
                    px={2.5}
                    py={2}
                    borderRadius="8px"
                    bg={checked ? '#ecfdf5' : 'transparent'}
                    _hover={{ bg: checked ? '#ecfdf5' : '#f8fafc' }}
                    cursor="pointer"
                    onClick={() => toggleTarget(dmId)}
                  >
                    <Flex align="center" gap={2.5}>
                      <Flex
                        w="30px"
                        h="30px"
                        borderRadius="full"
                        bg={getSenderColor(emp.name)}
                        color="white"
                        fontSize="11px"
                        fontWeight="bold"
                        align="center"
                        justify="center"
                      >
                        {getInitials(emp.name)}
                      </Flex>
                      <Box>
                        <Text fontSize="xs" fontWeight="semibold" color="#0f172a">{emp.name}</Text>
                        <Text fontSize="10px" color="#64748b">{emp.role || emp.department}</Text>
                      </Box>
                    </Flex>
                    <Flex
                      w="18px"
                      h="18px"
                      borderRadius="full"
                      border="1px solid"
                      borderColor={checked ? '#00a884' : '#cbd5e1'}
                      bg={checked ? '#00a884' : 'white'}
                      color="white"
                      align="center"
                      justify="center"
                    >
                      {checked && <Check size={11} />}
                    </Flex>
                  </Flex>
                );
              })}
            </Stack>
          </Box>

          <Flex justify="space-between" align="center" pt={3} mt={3} borderTop="1px solid #e2e8f0">
            <Text fontSize="xs" color="#64748b">{selectedTargets.length} chat(s) selected</Text>
            <Flex gap={2}>
              <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
              <Button
                size="sm"
                bg="#00a884"
                color="white"
                _hover={{ bg: '#008f72' }}
                disabled={selectedTargets.length === 0}
                onClick={handleConfirm}
              >
                <Forward size={14} /> Forward
              </Button>
            </Flex>
          </Flex>
        </Box>
      </Box>
    </Flex>
  );
};

interface ImageLightboxModalProps {
  message: ChatMessage | null;
  onClose: () => void;
  onDownload: (name: string, data?: string) => void;
}

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({ message, onClose, onDownload }) => {
  if (!message || !message.attachmentData) return null;

  return (
    <Flex
      position="fixed"
      inset={0}
      bg="rgba(15, 23, 42, 0.9)"
      zIndex={1600}
      direction="column"
      onClick={onClose}
    >
      <Flex justify="space-between" align="center" px={6} py={4} color="white" onClick={(e) => e.stopPropagation()}>
        <Box>
          <Text fontSize="sm" fontWeight="bold">{message.sender}</Text>
          <Text fontSize="xs" color="#cbd5e1">{message.timestamp} · {message.attachmentName}</Text>
        </Box>
        <Flex gap={2}>
          <Button
            size="xs"
            variant="outline"
            color="white"
            borderColor="rgba(255,255,255,0.3)"
            _hover={{ bg: 'rgba(255,255,255,0.1)' }}
            onClick={() => onDownload(message.attachmentName || 'photo.png', message.attachmentData)}
          >
            <Download size={14} /> Download
          </Button>
          <Button
            size="xs"
            variant="ghost"
            color="white"
            _hover={{ bg: 'rgba(255,255,255,0.1)' }}
            onClick={onClose}
          >
            <X size={18} />
          </Button>
        </Flex>
      </Flex>

      <Flex flex="1" align="center" justify="center" p={6} overflow="hidden">
        <img
          src={message.attachmentData}
          alt={message.attachmentName || 'Shared media'}
          referrerPolicy="no-referrer"
          onClick={(e) => e.stopPropagation()}
          style={{ maxHeight: '78vh', maxWidth: '90vw', borderRadius: '10px', objectFit: 'contain' }}
        />
      </Flex>

      {message.message && (
        <Box textAlign="center" pb={5} px={6} onClick={(e) => e.stopPropagation()}>
          <Text fontSize="sm" color="white">{message.message}</Text>
        </Box>
      )}
    </Flex>
  );
};
