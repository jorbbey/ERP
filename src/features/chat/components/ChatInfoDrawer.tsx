import React, { useState, useMemo } from 'react';
import { Box, Flex, Text, Heading, Button, Input, Stack } from '@chakra-ui/react';
import {
  X,
  Bell,
  BellOff,
  Download,
  Trash2,
  Star,
  FileText,
  Image as ImageIcon,
  Link2,
  Users,
  CheckCheck,
  Pencil,
  Check,
  Search,
  AtSign,
  Phone,
  Video,
  Archive,
  UserPlus,
  UserMinus,
  Shield,
  LogOut,
  MessageSquare
} from 'lucide-react';
import type { ChatGroup, ChatMessage, Employee } from '../../../types';
import {
  extractLinksFromText,
  getInitials,
  getMessagePreviewText,
  getSenderColor,
  isImageAttachment
} from '../chatUtils';

export type DrawerMode = 'info' | 'message_info' | 'starred' | null;

interface ChatInfoDrawerProps {
  mode: DrawerMode;
  onClose: () => void;
  isGroup: boolean;
  threadTitle: string;
  threadSubtitle: string;
  threadDescription: string;
  avatarColor: string;
  companyLogo?: string;
  activeGroup: ChatGroup | null;
  dmEmployee?: Employee | null;
  canEditGroup: boolean;
  channelMessages: ChatMessage[];
  starredMessages: ChatMessage[];
  inspectingMessage: ChatMessage | null;
  employees: Employee[];
  currentUserName: string;
  onlineNames: Set<string>;
  isMuted: boolean;
  isArchived: boolean;
  onToggleMute: () => void;
  onToggleArchive: () => void;
  onStartCall: (type: 'audio' | 'video') => void;
  onExportChat: () => void;
  onClearChat: () => void;
  onUpdateGroup: (updates: Partial<Pick<ChatGroup, 'name' | 'description' | 'members' | 'admins'>>) => void;
  onLeaveGroup?: () => void;
  onOpenDirectChat: (empName: string) => void;
  onMentionMember: (empName: string) => void;
  onJumpToMessage: (msg: ChatMessage) => void;
  onOpenImage: (msg: ChatMessage) => void;
  onDownloadAttachment: (name: string, data?: string) => void;
}

export const ChatInfoDrawer: React.FC<ChatInfoDrawerProps> = ({
  mode,
  onClose,
  isGroup,
  threadTitle,
  threadSubtitle,
  threadDescription,
  avatarColor,
  companyLogo,
  activeGroup,
  dmEmployee,
  canEditGroup,
  channelMessages,
  starredMessages,
  inspectingMessage,
  employees,
  currentUserName,
  onlineNames,
  isMuted,
  isArchived,
  onToggleMute,
  onToggleArchive,
  onStartCall,
  onExportChat,
  onClearChat,
  onUpdateGroup,
  onLeaveGroup,
  onOpenDirectChat,
  onMentionMember,
  onJumpToMessage,
  onOpenImage,
  onDownloadAttachment
}) => {
  const [mediaTab, setMediaTab] = useState<'media' | 'docs' | 'links'>('media');
  const [editingGroup, setEditingGroup] = useState(false);
  const [editGroupName, setEditGroupName] = useState(threadTitle);
  const [editGroupDesc, setEditGroupDesc] = useState(threadDescription);
  const [memberSearch, setMemberSearch] = useState('');
  const [showAddMember, setShowAddMember] = useState(false);

  const visibleMessages = useMemo(
    () => channelMessages.filter((m) => !m.deletedForEveryone),
    [channelMessages]
  );
  const mediaMessages = useMemo(
    () => visibleMessages.filter((m) => isImageAttachment(m) && m.attachmentData),
    [visibleMessages]
  );
  const docMessages = useMemo(
    () => visibleMessages.filter((m) => m.attachmentName && !isImageAttachment(m) && m.messageType !== 'voice'),
    [visibleMessages]
  );
  const linkItems = useMemo(
    () => visibleMessages.flatMap((m) => extractLinksFromText(m.message).map((url) => ({ url, message: m }))),
    [visibleMessages]
  );

  // Build group participant roster
  const groupParticipants = useMemo(() => {
    if (!isGroup) return [];
    const isAllTeam = !activeGroup?.members || activeGroup.members.length === 0 || activeGroup.id === 'general-operations';
    const memberSet = new Set(activeGroup?.members || []);
    const adminSet = new Set(['Super Admin', 'Managing Director', ...(activeGroup?.admins || [])]);
    const namesSeen = new Set<string>();
    const list: Array<{ name: string; role: string; department?: string; isOnline: boolean; isSelf: boolean; isAdmin: boolean }> = [];

    employees.forEach((emp) => {
      if (!emp.name || namesSeen.has(emp.name)) return;
      if (!isAllTeam && !memberSet.has(emp.name) && emp.name !== currentUserName) return;
      namesSeen.add(emp.name);
      list.push({
        name: emp.name,
        role: emp.role || emp.position || emp.department || 'Staff',
        department: emp.department,
        isOnline: onlineNames.has(emp.name.toLowerCase()),
        isSelf: emp.name === currentUserName,
        isAdmin: adminSet.has(emp.role || '') || adminSet.has(emp.name)
      });
    });

    if (activeGroup?.members) {
      activeGroup.members.forEach((mName) => {
        if (!mName || namesSeen.has(mName)) return;
        namesSeen.add(mName);
        list.push({
          name: mName,
          role: 'Member',
          isOnline: onlineNames.has(mName.toLowerCase()),
          isSelf: mName === currentUserName,
          isAdmin: adminSet.has(mName)
        });
      });
    }

    if (currentUserName && !namesSeen.has(currentUserName)) {
      list.unshift({
        name: currentUserName,
        role: 'Team Member',
        isOnline: true,
        isSelf: true,
        isAdmin: canEditGroup
      });
    }

    return list.sort((a, b) => {
      if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      if (a.isAdmin !== b.isAdmin) return a.isAdmin ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, [isGroup, activeGroup, employees, currentUserName, onlineNames, canEditGroup]);

  const filteredParticipants = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return groupParticipants;
    return groupParticipants.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        (p.department || '').toLowerCase().includes(q)
    );
  }, [groupParticipants, memberSearch]);

  const addableEmployees = useMemo(() => {
    if (!isGroup || !activeGroup) return [];
    const currentNames = new Set(groupParticipants.map((p) => p.name));
    return employees.filter((e) => e.name && !currentNames.has(e.name));
  }, [isGroup, activeGroup, groupParticipants, employees]);

  if (!mode) return null;

  const onlineCount = groupParticipants.filter((p) => p.isOnline).length;
  const isCustomGroup = isGroup && activeGroup && activeGroup.id !== 'general-operations';

  const handleAddMember = (empName: string) => {
    if (!activeGroup) return;
    const nextMembers = Array.from(new Set([...(activeGroup.members || []), empName]));
    onUpdateGroup({ members: nextMembers });
  };

  const handleRemoveMember = (empName: string) => {
    if (!activeGroup) return;
    const nextMembers = (activeGroup.members || []).filter((m) => m !== empName);
    const nextAdmins = (activeGroup.admins || []).filter((a) => a !== empName);
    onUpdateGroup({ members: nextMembers, admins: nextAdmins });
  };

  const handleToggleAdmin = (empName: string) => {
    if (!activeGroup) return;
    const admins = activeGroup.admins || [];
    const nextAdmins = admins.includes(empName)
      ? admins.filter((a) => a !== empName)
      : [...admins, empName];
    onUpdateGroup({ admins: nextAdmins });
  };

  return (
    <Box
      w={{ base: '100%', md: '330px', xl: '350px' }}
      position={{ base: 'absolute', md: 'relative' }}
      inset={{ base: 0, md: 'auto' }}
      zIndex={{ base: 40, md: 1 }}
      bg="white"
      borderLeft="1px solid #e2e8f0"
      display="flex"
      flexDirection="column"
      flexShrink={0}
      h="100%"
    >
      {/* Drawer Header */}
      <Flex align="center" justify="space-between" px={4} py={3.5} borderBottom="1px solid #e2e8f0" bg="#f8fafc">
        <Heading size="xs" color="#0f172a">
          {mode === 'message_info'
            ? 'Message Delivery & Read Receipts'
            : mode === 'starred'
            ? `Starred Messages (${starredMessages.length})`
            : isGroup
            ? 'Group Details'
            : 'Colleague Profile'}
        </Heading>
        <Box
          as="button"
          onClick={onClose}
          p={1.5}
          borderRadius="md"
          _hover={{ bg: '#e2e8f0' }}
          cursor="pointer"
          aria-label="Close panel"
        >
          <X size={16} color="#475569" />
        </Box>
      </Flex>

      {/* Body */}
      <Box flex="1" overflowY="auto" p={4}>
        {mode === 'message_info' && inspectingMessage && (
          <Stack gap={4}>
            <Box p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0">
              <Box bg="#eff6ff" border="1px solid #bfdbfe" p={3} borderRadius="10px">
                <Text fontSize="xs" color="#0f172a" whiteSpace="pre-wrap">
                  {getMessagePreviewText(inspectingMessage)}
                </Text>
                <Flex justify="flex-end" align="center" gap={1} mt={1}>
                  <Text fontSize="10px" color="#64748b" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {inspectingMessage.timestamp}
                  </Text>
                  <CheckCheck
                    size={13}
                    color={(inspectingMessage.readBy?.length || 0) > 0 ? '#2563eb' : '#64748b'}
                  />
                </Flex>
              </Box>
            </Box>

            <Box>
              <Flex align="center" gap={1.5} mb={2}>
                <CheckCheck size={15} color="#2563eb" />
                <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                  Read by ({inspectingMessage.readBy?.length || 0})
                </Text>
              </Flex>
              {(inspectingMessage.readBy || []).length === 0 ? (
                <Text fontSize="xs" color="#94a3b8">No read receipts recorded yet.</Text>
              ) : (
                <Stack gap={1.5}>
                  {inspectingMessage.readBy!.map((r, idx) => (
                    <Flex key={idx} justify="space-between" align="center" py={1.5} borderBottom="1px solid #f1f5f9">
                      <Text fontSize="xs" fontWeight="medium" color="#0f172a">{r.name}</Text>
                      <Text fontSize="11px" color="#64748b" style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {r.readAt}
                      </Text>
                    </Flex>
                  ))}
                </Stack>
              )}
            </Box>

            <Box>
              <Flex align="center" gap={1.5} mb={2}>
                <CheckCheck size={15} color="#64748b" />
                <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                  Delivered to ({inspectingMessage.deliveredTo?.length || 0})
                </Text>
              </Flex>
              {(inspectingMessage.deliveredTo || []).length === 0 ? (
                <Text fontSize="xs" color="#94a3b8">Delivered to the conversation thread.</Text>
              ) : (
                <Stack gap={1}>
                  {inspectingMessage.deliveredTo!.map((name, idx) => (
                    <Text key={idx} fontSize="xs" color="#475569">{name}</Text>
                  ))}
                </Stack>
              )}
            </Box>
          </Stack>
        )}

        {mode === 'starred' && (
          <Stack gap={2.5}>
            {starredMessages.length === 0 ? (
              <Box textAlign="center" py={10} color="#94a3b8">
                <Star size={28} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                <Text fontSize="xs" fontWeight="medium">No starred messages yet</Text>
                <Text fontSize="11px" mt={1}>
                  Star important decisions, site directives, or files to keep them accessible here.
                </Text>
              </Box>
            ) : (
              starredMessages.map((msg) => (
                <Box
                  key={msg.id}
                  p={3}
                  bg="#f8fafc"
                  borderRadius="10px"
                  border="1px solid #e2e8f0"
                  cursor="pointer"
                  _hover={{ bg: '#f1f5f9' }}
                  onClick={() => onJumpToMessage(msg)}
                >
                  <Flex justify="space-between" align="center" mb={1}>
                    <Text fontSize="11px" fontWeight="bold" color={getSenderColor(msg.sender)}>
                      {msg.sender}
                    </Text>
                    <Text fontSize="10px" color="#64748b" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      {msg.timestamp}
                    </Text>
                  </Flex>
                  <Text fontSize="xs" color="#334155" lineClamp={3}>
                    {getMessagePreviewText(msg)}
                  </Text>
                  <Text fontSize="10px" color="#2563eb" mt={1.5} fontWeight="medium">
                    Jump to message →
                  </Text>
                </Box>
              ))
            )}
          </Stack>
        )}

        {mode === 'info' && (
          <Stack gap={5}>
            {/* Profile / Group Identity Block */}
            <Flex direction="column" align="center" textAlign="center" pb={4} borderBottom="1px solid #f1f5f9">
              {isGroup && activeGroup?.id === 'general-operations' && companyLogo ? (
                <Box
                  w="68px"
                  h="68px"
                  borderRadius="16px"
                  overflow="hidden"
                  border="1px solid #cbd5e1"
                  mb={3}
                  bg="white"
                >
                  <img
                    src={companyLogo}
                    alt={threadTitle}
                    referrerPolicy="no-referrer"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </Box>
              ) : (
                <Flex
                  w="68px"
                  h="68px"
                  borderRadius="16px"
                  bg={avatarColor}
                  color="white"
                  fontSize="xl"
                  fontWeight="bold"
                  align="center"
                  justify="center"
                  mb={3}
                >
                  {isGroup ? <Users size={28} /> : getInitials(threadTitle)}
                </Flex>
              )}

              {editingGroup && isGroup ? (
                <Stack gap={2} w="100%">
                  <Input
                    size="xs"
                    value={editGroupName}
                    onChange={(e) => setEditGroupName(e.target.value)}
                    placeholder="Group name"
                  />
                  <Input
                    size="xs"
                    value={editGroupDesc}
                    onChange={(e) => setEditGroupDesc(e.target.value)}
                    placeholder="Group description"
                  />
                  <Flex justify="center" gap={2}>
                    <Button size="xs" variant="outline" onClick={() => setEditingGroup(false)}>
                      Cancel
                    </Button>
                    <Button
                      size="xs"
                      bg="#2563eb"
                      color="white"
                      _hover={{ bg: '#1d4ed8' }}
                      onClick={() => {
                        if (editGroupName.trim()) {
                          onUpdateGroup({ name: editGroupName.trim(), description: editGroupDesc.trim() });
                          setEditingGroup(false);
                        }
                      }}
                    >
                      <Check size={12} /> Save
                    </Button>
                  </Flex>
                </Stack>
              ) : (
                <>
                  <Flex align="center" gap={1.5} justify="center">
                    <Heading size="sm" color="#0f172a">{threadTitle}</Heading>
                    {isGroup && canEditGroup && (
                      <Box
                        as="button"
                        onClick={() => {
                          setEditGroupName(threadTitle);
                          setEditGroupDesc(threadDescription);
                          setEditingGroup(true);
                        }}
                        cursor="pointer"
                        color="#64748b"
                        _hover={{ color: '#0f172a' }}
                        title="Edit group name & description"
                      >
                        <Pencil size={13} />
                      </Box>
                    )}
                  </Flex>
                  <Text fontSize="11px" color="#64748b" mt={1}>
                    {isGroup
                      ? `Group · ${groupParticipants.length} members${onlineCount > 0 ? ` · ${onlineCount} online` : ''}`
                      : threadSubtitle}
                  </Text>
                  {threadDescription && (
                    <Text fontSize="xs" color="#475569" mt={2} lineHeight="1.45">
                      {threadDescription}
                    </Text>
                  )}

                  {/* Quick Voice & Video Call Buttons */}
                  <Flex gap={2} mt={3.5} w="100%">
                    <Button
                      size="xs"
                      flex="1"
                      variant="outline"
                      colorPalette="blue"
                      onClick={() => onStartCall('audio')}
                    >
                      <Phone size={13} /> Voice Call
                    </Button>
                    <Button
                      size="xs"
                      flex="1"
                      bg="#2563eb"
                      color="white"
                      _hover={{ bg: '#1d4ed8' }}
                      onClick={() => onStartCall('video')}
                    >
                      <Video size={13} /> Video Call
                    </Button>
                  </Flex>
                </>
              )}
            </Flex>

            {/* Direct Contact Metadata */}
            {!isGroup && dmEmployee && (
              <Stack gap={1.5} p={3} bg="#f8fafc" borderRadius="10px" border="1px solid #e2e8f0" fontSize="xs">
                <Flex justify="space-between">
                  <Text color="#64748b">Department</Text>
                  <Text fontWeight="semibold" color="#0f172a">{dmEmployee.department || 'Operations'}</Text>
                </Flex>
                <Flex justify="space-between">
                  <Text color="#64748b">Role / Title</Text>
                  <Text fontWeight="semibold" color="#0f172a">{dmEmployee.position || dmEmployee.role || 'Staff'}</Text>
                </Flex>
                {dmEmployee.email && (
                  <Flex justify="space-between">
                    <Text color="#64748b">Work Email</Text>
                    <Text fontWeight="medium" color="#2563eb" truncate maxW="175px">{dmEmployee.email}</Text>
                  </Flex>
                )}
                {dmEmployee.phone && (
                  <Flex justify="space-between">
                    <Text color="#64748b">Phone</Text>
                    <Text fontWeight="medium" color="#0f172a">{dmEmployee.phone}</Text>
                  </Flex>
                )}
              </Stack>
            )}

            {/* Thread Controls: Mute & Archive */}
            <Stack gap={1}>
              <Flex
                as="button"
                w="100%"
                justify="space-between"
                align="center"
                px={3}
                py={2}
                borderRadius="8px"
                _hover={{ bg: '#f8fafc' }}
                cursor="pointer"
                onClick={onToggleMute}
              >
                <Flex align="center" gap={2.5} color="#334155">
                  {isMuted ? <BellOff size={15} /> : <Bell size={15} />}
                  <Text fontSize="xs" fontWeight="medium">
                    {isMuted ? 'Unmute notifications' : 'Mute notifications'}
                  </Text>
                </Flex>
                <Text fontSize="11px" color="#64748b">{isMuted ? 'Muted' : 'On'}</Text>
              </Flex>

              <Flex
                as="button"
                w="100%"
                justify="space-between"
                align="center"
                px={3}
                py={2}
                borderRadius="8px"
                _hover={{ bg: '#f8fafc' }}
                cursor="pointer"
                onClick={onToggleArchive}
              >
                <Flex align="center" gap={2.5} color="#334155">
                  <Archive size={15} />
                  <Text fontSize="xs" fontWeight="medium">
                    {isArchived ? 'Unarchive conversation' : 'Archive conversation'}
                  </Text>
                </Flex>
                <Text fontSize="11px" color="#64748b">{isArchived ? 'Archived' : 'Active'}</Text>
              </Flex>
            </Stack>

            {/* Shared Media, Docs & Links */}
            <Box pt={3} borderTop="1px solid #f1f5f9">
              <Text fontSize="xs" fontWeight="bold" color="#0f172a" mb={2}>
                Shared Media, Docs &amp; Links ({mediaMessages.length + docMessages.length + linkItems.length})
              </Text>
              <Flex gap={1} p={1} bg="#f1f5f9" borderRadius="8px" mb={2.5}>
                {([
                  { id: 'media', label: `Media (${mediaMessages.length})`, icon: ImageIcon },
                  { id: 'docs', label: `Docs (${docMessages.length})`, icon: FileText },
                  { id: 'links', label: `Links (${linkItems.length})`, icon: Link2 }
                ] as const).map((t) => (
                  <Button
                    key={t.id}
                    size="xs"
                    flex="1"
                    variant="ghost"
                    bg={mediaTab === t.id ? 'white' : 'transparent'}
                    color={mediaTab === t.id ? '#0f172a' : '#64748b'}
                    boxShadow={mediaTab === t.id ? 'xs' : 'none'}
                    onClick={() => setMediaTab(t.id)}
                  >
                    {t.label}
                  </Button>
                ))}
              </Flex>

              {mediaTab === 'media' &&
                (mediaMessages.length === 0 ? (
                  <Text fontSize="11px" color="#94a3b8" textAlign="center" py={3}>No shared photos yet.</Text>
                ) : (
                  <Flex flexWrap="wrap" gap={2}>
                    {mediaMessages.map((m) => (
                      <Box
                        key={m.id}
                        w="82px"
                        h="82px"
                        borderRadius="8px"
                        overflow="hidden"
                        border="1px solid #e2e8f0"
                        cursor="pointer"
                        onClick={() => onOpenImage(m)}
                      >
                        <img
                          src={m.attachmentData}
                          alt={m.attachmentName || 'Shared photo'}
                          referrerPolicy="no-referrer"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      </Box>
                    ))}
                  </Flex>
                ))}

              {mediaTab === 'docs' &&
                (docMessages.length === 0 ? (
                  <Text fontSize="11px" color="#94a3b8" textAlign="center" py={3}>No shared documents yet.</Text>
                ) : (
                  <Stack gap={1.5}>
                    {docMessages.map((m) => (
                      <Flex
                        key={m.id}
                        align="center"
                        justify="space-between"
                        p={2}
                        bg="#f8fafc"
                        borderRadius="8px"
                        border="1px solid #e2e8f0"
                      >
                        <Box minW="0" flex="1" mr={2}>
                          <Text fontSize="11px" fontWeight="semibold" color="#0f172a" truncate>
                            {m.attachmentName}
                          </Text>
                          <Text fontSize="10px" color="#64748b">
                            {m.attachmentSize || 'File'} · {m.sender}
                          </Text>
                        </Box>
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => onDownloadAttachment(m.attachmentName!, m.attachmentData)}
                        >
                          <Download size={13} />
                        </Button>
                      </Flex>
                    ))}
                  </Stack>
                ))}

              {mediaTab === 'links' &&
                (linkItems.length === 0 ? (
                  <Text fontSize="11px" color="#94a3b8" textAlign="center" py={3}>No shared links yet.</Text>
                ) : (
                  <Stack gap={1.5}>
                    {linkItems.map((item, idx) => (
                      <Box key={idx} p={2} bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: '11px', color: '#2563eb', textDecoration: 'underline', wordBreak: 'break-all' }}
                        >
                          {item.url}
                        </a>
                        <Text fontSize="10px" color="#64748b" mt={0.5}>
                          {item.message.sender} · {item.message.timestamp}
                        </Text>
                      </Box>
                    ))}
                  </Stack>
                ))}
            </Box>

            {/* Group Members Section */}
            {isGroup && (
              <Box pt={3} borderTop="1px solid #f1f5f9">
                <Flex justify="space-between" align="center" mb={2}>
                  <Flex align="center" gap={1.5}>
                    <Users size={14} color="#475569" />
                    <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                      {groupParticipants.length} Members
                    </Text>
                  </Flex>
                  {isCustomGroup && canEditGroup && (
                    <Button
                      size="xs"
                      variant="ghost"
                      color="#2563eb"
                      onClick={() => setShowAddMember((v) => !v)}
                    >
                      <UserPlus size={13} /> Add
                    </Button>
                  )}
                </Flex>

                {showAddMember && isCustomGroup && canEditGroup && (
                  <Box mb={2.5} p={2} bg="#eff6ff" borderRadius="8px" border="1px solid #bfdbfe">
                    <Text fontSize="10px" fontWeight="bold" color="#1d4ed8" mb={1.5}>ADD COLLEAGUE TO GROUP</Text>
                    {addableEmployees.length === 0 ? (
                      <Text fontSize="11px" color="#64748b">All employees are already in this group.</Text>
                    ) : (
                      <Stack gap={1} maxH="130px" overflowY="auto">
                        {addableEmployees.map((emp) => (
                          <Flex key={emp.id} justify="space-between" align="center" bg="white" px={2} py={1} borderRadius="6px">
                            <Text fontSize="11px" fontWeight="medium" color="#0f172a" truncate>{emp.name}</Text>
                            <Button size="xs" variant="ghost" color="#2563eb" onClick={() => handleAddMember(emp.name)}>
                              + Add
                            </Button>
                          </Flex>
                        ))}
                      </Stack>
                    )}
                  </Box>
                )}

                <Flex align="center" gap={2} px={2.5} py={1.5} bg="#f1f5f9" borderRadius="8px" mb={2.5}>
                  <Search size={13} color="#64748b" />
                  <Input
                    size="xs"
                    variant="flushed"
                    border="none"
                    placeholder="Search members..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    fontSize="xs"
                  />
                  {memberSearch && (
                    <Box as="button" onClick={() => setMemberSearch('')} cursor="pointer" color="#64748b">
                      <X size={12} />
                    </Box>
                  )}
                </Flex>

                <Stack gap={1}>
                  {filteredParticipants.map((member) => (
                    <Flex
                      key={member.name}
                      align="center"
                      justify="space-between"
                      px={2}
                      py={1.5}
                      borderRadius="8px"
                      _hover={{ bg: '#f8fafc' }}
                    >
                      <Flex align="center" gap={2.5} minW="0" flex="1">
                        <Box position="relative" flexShrink={0}>
                          <Flex
                            w="30px"
                            h="30px"
                            borderRadius="8px"
                            bg={getSenderColor(member.name)}
                            color="white"
                            fontSize="10px"
                            fontWeight="bold"
                            align="center"
                            justify="center"
                          >
                            {getInitials(member.name)}
                          </Flex>
                          {member.isOnline && (
                            <Box
                              position="absolute"
                              bottom="-2px"
                              right="-2px"
                              w="9px"
                              h="9px"
                              borderRadius="full"
                              bg="#22c55e"
                              border="1.5px solid white"
                            />
                          )}
                        </Box>
                        <Box minW="0">
                          <Text fontSize="xs" fontWeight="semibold" color="#0f172a" truncate>
                            {member.isSelf ? `${member.name} (You)` : member.name}
                          </Text>
                          <Text fontSize="10px" color="#64748b" truncate>
                            {member.role}
                            {member.isAdmin ? ' · Admin' : ''}
                          </Text>
                        </Box>
                      </Flex>

                      {!member.isSelf && (
                        <Flex align="center" gap={0.5} flexShrink={0}>
                          <Button
                            size="xs"
                            variant="ghost"
                            color="#2563eb"
                            px={1.5}
                            onClick={() => onOpenDirectChat(member.name)}
                            title={`Direct message ${member.name}`}
                          >
                            <MessageSquare size={12} />
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            color="#475569"
                            px={1.5}
                            onClick={() => onMentionMember(member.name)}
                            title={`Mention @${member.name}`}
                          >
                            <AtSign size={12} />
                          </Button>
                          {isCustomGroup && canEditGroup && (
                            <>
                              <Button
                                size="xs"
                                variant="ghost"
                                color={member.isAdmin ? '#2563eb' : '#64748b'}
                                px={1.5}
                                onClick={() => handleToggleAdmin(member.name)}
                                title={member.isAdmin ? 'Remove admin' : 'Make group admin'}
                              >
                                <Shield size={12} />
                              </Button>
                              <Button
                                size="xs"
                                variant="ghost"
                                color="#dc2626"
                                px={1.5}
                                onClick={() => handleRemoveMember(member.name)}
                                title={`Remove ${member.name}`}
                              >
                                <UserMinus size={12} />
                              </Button>
                            </>
                          )}
                        </Flex>
                      )}
                    </Flex>
                  ))}
                </Stack>
              </Box>
            )}

            {/* Export / Clear / Leave Actions */}
            <Stack gap={1.5} pt={3} borderTop="1px solid #f1f5f9">
              <Button size="xs" variant="outline" justifyContent="flex-start" onClick={onExportChat}>
                <Download size={14} /> Export Transcript (.txt)
              </Button>
              <Button size="xs" variant="outline" colorPalette="red" justifyContent="flex-start" onClick={onClearChat}>
                <Trash2 size={14} /> Clear Messages (For Me)
              </Button>
              {isCustomGroup && onLeaveGroup && (
                <Button size="xs" variant="ghost" color="#dc2626" justifyContent="flex-start" onClick={onLeaveGroup}>
                  <LogOut size={14} /> Leave Group
                </Button>
              )}
            </Stack>
          </Stack>
        )}
      </Box>
    </Box>
  );
};
