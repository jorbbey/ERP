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
  AtSign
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
  groupName: string;
  groupDescription: string;
  groupAvatarColor: string;
  companyLogo?: string;
  activeGroup: ChatGroup | null;
  canEditGroup: boolean;
  channelMessages: ChatMessage[];
  starredMessages: ChatMessage[];
  inspectingMessage: ChatMessage | null;
  employees: Employee[];
  currentUserName: string;
  onlineNames: Set<string>;
  isMuted: boolean;
  onToggleMute: () => void;
  onExportChat: () => void;
  onClearChat: () => void;
  onUpdateGroup: (updates: Partial<Pick<ChatGroup, 'name' | 'description'>>) => void;
  onMentionMember: (empName: string) => void;
  onJumpToMessage: (msg: ChatMessage) => void;
  onOpenImage: (msg: ChatMessage) => void;
  onDownloadAttachment: (name: string, data?: string) => void;
}

export const ChatInfoDrawer: React.FC<ChatInfoDrawerProps> = ({
  mode,
  onClose,
  groupName,
  groupDescription,
  groupAvatarColor,
  companyLogo,
  activeGroup,
  canEditGroup,
  channelMessages,
  starredMessages,
  inspectingMessage,
  employees,
  currentUserName,
  onlineNames,
  isMuted,
  onToggleMute,
  onExportChat,
  onClearChat,
  onUpdateGroup,
  onMentionMember,
  onJumpToMessage,
  onOpenImage,
  onDownloadAttachment
}) => {
  const [mediaTab, setMediaTab] = useState<'media' | 'docs' | 'links'>('media');
  const [editingGroup, setEditingGroup] = useState(false);
  const [editGroupName, setEditGroupName] = useState(groupName);
  const [editGroupDesc, setEditGroupDesc] = useState(groupDescription);
  const [memberSearch, setMemberSearch] = useState('');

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

  // Build deduplicated participant roster (current user + all employees)
  const allParticipants = useMemo(() => {
    const names = new Set<string>();
    const list: Array<{ name: string; role: string; department?: string; isOnline: boolean; isSelf: boolean; isAdmin: boolean }> = [];

    const adminRoles = new Set(['Super Admin', 'Managing Director', ...(activeGroup?.admins || [])]);

    employees.forEach((emp) => {
      if (!emp.name || names.has(emp.name)) return;
      names.add(emp.name);
      const roleLabel = emp.role || emp.position || emp.department || 'Team Member';
      list.push({
        name: emp.name,
        role: roleLabel,
        department: emp.department,
        isOnline: onlineNames.has(emp.name.toLowerCase()),
        isSelf: emp.name === currentUserName,
        isAdmin: adminRoles.has(emp.role || '') || adminRoles.has(emp.name)
      });
    });

    if (currentUserName && !names.has(currentUserName)) {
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
  }, [employees, currentUserName, onlineNames, activeGroup?.admins, canEditGroup]);

  const filteredParticipants = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return allParticipants;
    return allParticipants.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        (p.department || '').toLowerCase().includes(q)
    );
  }, [allParticipants, memberSearch]);

  if (!mode) return null;

  const onlineCount = allParticipants.filter((p) => p.isOnline).length;

  return (
    <Box
      w={{ base: '100%', md: '340px', xl: '360px' }}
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
            ? 'Message Info'
            : mode === 'starred'
            ? `Starred Messages (${starredMessages.length})`
            : 'Group Info'}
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
            <Box p={3} bg="#f1f5f9" borderRadius="10px" border="1px solid #e2e8f0">
              <Box bg="#eff6ff" border="1px solid #bfdbfe" p={3} borderRadius="10px" boxShadow="2xs">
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
                <Text fontSize="xs" color="#94a3b8">Delivered to the team group stream.</Text>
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
                  Star important approvals, site updates, or drawings to find them quickly here.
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
            {/* Group Identity Block */}
            <Flex direction="column" align="center" textAlign="center" pb={4} borderBottom="1px solid #f1f5f9">
              {companyLogo ? (
                <Box
                  w="74px"
                  h="74px"
                  borderRadius="full"
                  overflow="hidden"
                  border="2px solid #e2e8f0"
                  mb={3}
                  bg="white"
                >
                  <img
                    src={companyLogo}
                    alt={groupName}
                    referrerPolicy="no-referrer"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </Box>
              ) : (
                <Flex
                  w="74px"
                  h="74px"
                  borderRadius="full"
                  bg={groupAvatarColor}
                  color="white"
                  align="center"
                  justify="center"
                  mb={3}
                >
                  <Users size={30} />
                </Flex>
              )}

              {editingGroup ? (
                <Stack gap={2} w="100%">
                  <Input
                    size="xs"
                    value={editGroupName}
                    onChange={(e) => setEditGroupName(e.target.value)}
                    placeholder="Group subject"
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
                    <Heading size="sm" color="#0f172a">{groupName}</Heading>
                    {canEditGroup && (
                      <Box
                        as="button"
                        onClick={() => {
                          setEditGroupName(groupName);
                          setEditGroupDesc(groupDescription);
                          setEditingGroup(true);
                        }}
                        cursor="pointer"
                        color="#64748b"
                        _hover={{ color: '#0f172a' }}
                        title="Edit group subject & description"
                        aria-label="Edit group info"
                      >
                        <Pencil size={13} />
                      </Box>
                    )}
                  </Flex>
                  <Text fontSize="11px" color="#64748b" mt={1}>
                    Group · {allParticipants.length} participants{onlineCount > 0 ? ` · ${onlineCount} online` : ''}
                  </Text>
                  {groupDescription && (
                    <Text fontSize="xs" color="#475569" mt={2} lineHeight="1.45">
                      {groupDescription}
                    </Text>
                  )}
                </>
              )}
            </Flex>

            {/* Group Notification Control */}
            <Box>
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
                    {isMuted ? 'Unmute group notifications' : 'Mute group notifications'}
                  </Text>
                </Flex>
                <Text fontSize="11px" color="#64748b">{isMuted ? 'Muted' : 'On'}</Text>
              </Flex>
            </Box>

            {/* Shared Media, Docs & Links */}
            <Box pt={3} borderTop="1px solid #f1f5f9">
              <Text fontSize="xs" fontWeight="bold" color="#0f172a" mb={2}>
                Media, Docs &amp; Links ({mediaMessages.length + docMessages.length + linkItems.length})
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
                  <Text fontSize="11px" color="#94a3b8" textAlign="center" py={3}>
                    No shared photos yet.
                  </Text>
                ) : (
                  <Flex flexWrap="wrap" gap={2}>
                    {mediaMessages.map((m) => (
                      <Box
                        key={m.id}
                        w="84px"
                        h="84px"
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
                  <Text fontSize="11px" color="#94a3b8" textAlign="center" py={3}>
                    No shared documents yet.
                  </Text>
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
                          aria-label={`Download ${m.attachmentName}`}
                        >
                          <Download size={13} />
                        </Button>
                      </Flex>
                    ))}
                  </Stack>
                ))}

              {mediaTab === 'links' &&
                (linkItems.length === 0 ? (
                  <Text fontSize="11px" color="#94a3b8" textAlign="center" py={3}>
                    No shared links yet.
                  </Text>
                ) : (
                  <Stack gap={1.5}>
                    {linkItems.map((item, idx) => (
                      <Box key={idx} p={2} bg="#f1f5f9" borderRadius="8px" border="1px solid #e2e8f0">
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

            {/* Starred in This Group */}
            {starredMessages.length > 0 && (
              <Box pt={3} borderTop="1px solid #f1f5f9">
                <Text fontSize="xs" fontWeight="bold" color="#0f172a" mb={2}>
                  Starred Messages ({starredMessages.length})
                </Text>
                <Stack gap={1.5}>
                  {starredMessages.slice(0, 4).map((m) => (
                    <Box
                      key={m.id}
                      p={2}
                      bg="#f8fafc"
                      borderRadius="8px"
                      border="1px solid #e2e8f0"
                      cursor="pointer"
                      onClick={() => onJumpToMessage(m)}
                    >
                      <Text fontSize="11px" fontWeight="semibold" color="#0f172a">{m.sender}</Text>
                      <Text fontSize="11px" color="#475569" lineClamp={2}>{getMessagePreviewText(m)}</Text>
                    </Box>
                  ))}
                </Stack>
              </Box>
            )}

            {/* Group Participants */}
            <Box pt={3} borderTop="1px solid #f1f5f9">
              <Flex justify="space-between" align="center" mb={2}>
                <Flex align="center" gap={1.5}>
                  <Users size={14} color="#475569" />
                  <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                    {allParticipants.length} Participants
                  </Text>
                </Flex>
                {onlineCount > 0 && (
                  <Text fontSize="11px" color="#2563eb" fontWeight="medium">
                    {onlineCount} online
                  </Text>
                )}
              </Flex>

              <Flex align="center" gap={2} px={2.5} py={1.5} bg="#f1f5f9" borderRadius="8px" mb={2.5}>
                <Search size={13} color="#64748b" />
                <Input
                  size="xs"
                  variant="flushed"
                  border="none"
                  placeholder="Search participants..."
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
                {filteredParticipants.length === 0 ? (
                  <Text fontSize="xs" color="#94a3b8" textAlign="center" py={3}>
                    No matching participants.
                  </Text>
                ) : (
                  filteredParticipants.map((member) => (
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
                            w="32px"
                            h="32px"
                            borderRadius="full"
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
                              bottom="0"
                              right="0"
                              w="9px"
                              h="9px"
                              borderRadius="full"
                              bg="#22c55e"
                              border="1.5px solid white"
                              title="Online"
                            />
                          )}
                        </Box>
                        <Box minW="0">
                          <Text fontSize="xs" fontWeight="semibold" color="#0f172a" truncate>
                            {member.isSelf ? `${member.name} (You)` : member.name}
                          </Text>
                          <Text fontSize="10px" color="#64748b" truncate>
                            {member.role}
                            {member.isAdmin ? ' · Group Admin' : ''}
                          </Text>
                        </Box>
                      </Flex>

                      {!member.isSelf && (
                        <Button
                          size="xs"
                          variant="ghost"
                          color="#2563eb"
                          px={2}
                          flexShrink={0}
                          onClick={() => onMentionMember(member.name)}
                          title={`Mention @${member.name} in group`}
                        >
                          <AtSign size={12} /> Tag
                        </Button>
                      )}
                    </Flex>
                  ))
                )}
              </Stack>
            </Box>

            {/* Export / Clear Actions */}
            <Stack gap={1.5} pt={3} borderTop="1px solid #f1f5f9">
              <Button size="xs" variant="outline" justifyContent="flex-start" onClick={onExportChat}>
                <Download size={14} /> Export Group Chat (.txt)
              </Button>
              <Button size="xs" variant="outline" colorPalette="red" justifyContent="flex-start" onClick={onClearChat}>
                <Trash2 size={14} /> Clear Chat Messages (For Me)
              </Button>
            </Stack>
          </Stack>
        )}
      </Box>
    </Box>
  );
};
