import React, { useState } from 'react';
import { Box, Flex, Text, Heading, Button, Input, Stack } from '@chakra-ui/react';
import {
  X,
  Bell,
  BellOff,
  Pin,
  Archive,
  Download,
  Trash2,
  Star,
  FileText,
  Image as ImageIcon,
  Link2,
  Users,
  UserPlus,
  LogOut,
  CheckCheck,
  Pencil,
  Check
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
  activeTitle: string;
  activeSubtitle: string;
  activeAvatarColor: string;
  activeGroup: ChatGroup | null;
  activeDirectEmployee: Employee | null;
  channelMessages: ChatMessage[];
  allStarredMessages: ChatMessage[];
  inspectingMessage: ChatMessage | null;
  employees: Employee[];
  currentUserName: string;
  onlineNames: Set<string>;
  isMuted: boolean;
  isPinned: boolean;
  isArchived: boolean;
  onToggleMute: () => void;
  onTogglePin: () => void;
  onToggleArchive: () => void;
  onExportChat: () => void;
  onClearChat: () => void;
  onUpdateGroup: (updates: Partial<Pick<ChatGroup, 'name' | 'description' | 'members'>>) => void;
  onLeaveGroup: () => void;
  onStartDirectChat: (empName: string) => void;
  onJumpToMessage: (msg: ChatMessage) => void;
  onOpenImage: (msg: ChatMessage) => void;
  onDownloadAttachment: (name: string, data?: string) => void;
}

export const ChatInfoDrawer: React.FC<ChatInfoDrawerProps> = ({
  mode,
  onClose,
  activeTitle,
  activeSubtitle,
  activeAvatarColor,
  activeGroup,
  activeDirectEmployee,
  channelMessages,
  allStarredMessages,
  inspectingMessage,
  employees,
  currentUserName,
  onlineNames,
  isMuted,
  isPinned,
  isArchived,
  onToggleMute,
  onTogglePin,
  onToggleArchive,
  onExportChat,
  onClearChat,
  onUpdateGroup,
  onLeaveGroup,
  onStartDirectChat,
  onJumpToMessage,
  onOpenImage,
  onDownloadAttachment
}) => {
  const [mediaTab, setMediaTab] = useState<'media' | 'docs' | 'links'>('media');
  const [addingMember, setAddingMember] = useState(false);
  const [editingGroup, setEditingGroup] = useState(false);
  const [editGroupName, setEditGroupName] = useState(activeGroup?.name || '');
  const [editGroupDesc, setEditGroupDesc] = useState(activeGroup?.description || '');

  if (!mode) return null;

  const visibleMessages = channelMessages.filter((m) => !m.deletedForEveryone);
  const mediaMessages = visibleMessages.filter((m) => isImageAttachment(m) && m.attachmentData);
  const docMessages = visibleMessages.filter((m) => m.attachmentName && !isImageAttachment(m) && m.messageType !== 'voice');
  const linkItems = visibleMessages.flatMap((m) =>
    extractLinksFromText(m.message).map((url) => ({ url, message: m }))
  );
  const channelStarred = visibleMessages.filter((m) => (m.starredBy || []).includes(currentUserName));

  const groupMembersList = activeGroup
    ? activeGroup.isSystem || activeGroup.members.length === 0
      ? employees.map((e) => e.name)
      : activeGroup.members
    : [];

  const nonMembers = employees.filter((e) => !groupMembersList.includes(e.name));

  return (
    <Box
      w={{ base: '100%', lg: '330px' }}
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
            ? `Starred Messages (${allStarredMessages.length})`
            : activeGroup
            ? 'Group Info'
            : 'Contact Info'}
        </Heading>
        <Box as="button" onClick={onClose} p={1} borderRadius="md" _hover={{ bg: '#e2e8f0' }} cursor="pointer">
          <X size={16} color="#475569" />
        </Box>
      </Flex>

      {/* Body */}
      <Box flex="1" overflowY="auto" p={4}>
        {mode === 'message_info' && inspectingMessage && (
          <Stack gap={4}>
            <Box p={3} bg="#efeae2" borderRadius="10px" border="1px solid #e2e8f0">
              <Box bg="#d9fdd3" p={3} borderRadius="10px" boxShadow="xs">
                <Text fontSize="xs" color="#0f172a" whiteSpace="pre-wrap">
                  {getMessagePreviewText(inspectingMessage)}
                </Text>
                <Flex justify="flex-end" align="center" gap={1} mt={1}>
                  <Text fontSize="10px" color="#64748b" fontFamily="mono">{inspectingMessage.timestamp}</Text>
                  <CheckCheck
                    size={13}
                    color={(inspectingMessage.readBy?.length || 0) > 0 ? '#53bdeb' : '#64748b'}
                  />
                </Flex>
              </Box>
            </Box>

            <Box>
              <Flex align="center" gap={1.5} mb={2}>
                <CheckCheck size={15} color="#53bdeb" />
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
                      <Text fontSize="11px" color="#64748b" fontFamily="mono">{r.readAt}</Text>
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
                <Text fontSize="xs" color="#94a3b8">Sent to server &amp; channel stream.</Text>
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
            {allStarredMessages.length === 0 ? (
              <Box textAlign="center" py={10} color="#94a3b8">
                <Star size={28} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                <Text fontSize="xs" fontWeight="medium">No starred messages yet</Text>
                <Text fontSize="11px" mt={1}>Star important approvals, delivery notices, or drawings to find them here quickly.</Text>
              </Box>
            ) : (
              allStarredMessages.map((msg) => (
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
                    <Text fontSize="11px" fontWeight="bold" color="#0f172a">{msg.sender}</Text>
                    <Text fontSize="10px" color="#64748b" fontFamily="mono">{msg.timestamp}</Text>
                  </Flex>
                  <Text fontSize="xs" color="#334155" lineClamp={3}>
                    {getMessagePreviewText(msg)}
                  </Text>
                  <Text fontSize="10px" color="#00a884" mt={1.5} fontWeight="medium">
                    Jump to message →
                  </Text>
                </Box>
              ))
            )}
          </Stack>
        )}

        {mode === 'info' && (
          <Stack gap={5}>
            {/* Profile / Group Avatar Block */}
            <Flex direction="column" align="center" textAlign="center" pb={4} borderBottom="1px solid #f1f5f9">
              <Flex
                w="72px"
                h="72px"
                borderRadius="full"
                bg={activeAvatarColor}
                color="white"
                fontSize="xl"
                fontWeight="bold"
                align="center"
                justify="center"
                mb={3}
              >
                {getInitials(activeTitle)}
              </Flex>

              {editingGroup && activeGroup ? (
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
                    <Button size="xs" variant="outline" onClick={() => setEditingGroup(false)}>Cancel</Button>
                    <Button
                      size="xs"
                      bg="#00a884"
                      color="white"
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
                  <Flex align="center" gap={1.5}>
                    <Heading size="sm" color="#0f172a">{activeTitle}</Heading>
                    {activeGroup && !activeGroup.isSystem && (
                      <Box
                        as="button"
                        onClick={() => {
                          setEditGroupName(activeGroup.name);
                          setEditGroupDesc(activeGroup.description);
                          setEditingGroup(true);
                        }}
                        cursor="pointer"
                        color="#64748b"
                        _hover={{ color: '#0f172a' }}
                        title="Edit group info"
                      >
                        <Pencil size={13} />
                      </Box>
                    )}
                  </Flex>
                  <Text fontSize="xs" color="#64748b" mt={1}>{activeSubtitle}</Text>
                  {activeDirectEmployee && (
                    <Text fontSize="11px" color="#475569" mt={1}>
                      {activeDirectEmployee.email} {activeDirectEmployee.phone ? `· ${activeDirectEmployee.phone}` : ''}
                    </Text>
                  )}
                </>
              )}
            </Flex>

            {/* Quick Preferences */}
            <Stack gap={1.5}>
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
                  <Text fontSize="xs" fontWeight="medium">{isMuted ? 'Unmute notifications' : 'Mute notifications'}</Text>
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
                onClick={onTogglePin}
              >
                <Flex align="center" gap={2.5} color="#334155">
                  <Pin size={15} />
                  <Text fontSize="xs" fontWeight="medium">{isPinned ? 'Unpin conversation' : 'Pin conversation'}</Text>
                </Flex>
                <Text fontSize="11px" color="#64748b">{isPinned ? 'Pinned' : 'No'}</Text>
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
                  <Text fontSize="xs" fontWeight="medium">{isArchived ? 'Unarchive chat' : 'Archive chat'}</Text>
                </Flex>
                <Text fontSize="11px" color="#64748b">{isArchived ? 'Archived' : 'Active'}</Text>
              </Flex>
            </Stack>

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

              {mediaTab === 'media' && (
                mediaMessages.length === 0 ? (
                  <Text fontSize="11px" color="#94a3b8" textAlign="center" py={3}>No shared photos yet.</Text>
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
                )
              )}

              {mediaTab === 'docs' && (
                docMessages.length === 0 ? (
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
                          <Text fontSize="11px" fontWeight="semibold" color="#0f172a" truncate>{m.attachmentName}</Text>
                          <Text fontSize="10px" color="#64748b">{m.attachmentSize || 'File'} · {m.sender}</Text>
                        </Box>
                        <Button size="xs" variant="ghost" onClick={() => onDownloadAttachment(m.attachmentName!, m.attachmentData)}>
                          <Download size={13} />
                        </Button>
                      </Flex>
                    ))}
                  </Stack>
                )
              )}

              {mediaTab === 'links' && (
                linkItems.length === 0 ? (
                  <Text fontSize="11px" color="#94a3b8" textAlign="center" py={3}>No shared links yet.</Text>
                ) : (
                  <Stack gap={1.5}>
                    {linkItems.map((item, idx) => (
                      <Box key={idx} p={2} bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: '11px', color: '#0284c7', textDecoration: 'underline', wordBreak: 'break-all' }}
                        >
                          {item.url}
                        </a>
                        <Text fontSize="10px" color="#64748b" mt={0.5}>{item.message.sender} · {item.message.timestamp}</Text>
                      </Box>
                    ))}
                  </Stack>
                )
              )}
            </Box>

            {/* Starred in This Chat */}
            {channelStarred.length > 0 && (
              <Box pt={3} borderTop="1px solid #f1f5f9">
                <Text fontSize="xs" fontWeight="bold" color="#0f172a" mb={2}>
                  Starred in this chat ({channelStarred.length})
                </Text>
                <Stack gap={1.5}>
                  {channelStarred.slice(0, 4).map((m) => (
                    <Box
                      key={m.id}
                      p={2}
                      bg="#fffbeb"
                      borderRadius="8px"
                      border="1px solid #fde68a"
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
            {activeGroup && (
              <Box pt={3} borderTop="1px solid #f1f5f9">
                <Flex justify="space-between" align="center" mb={2}>
                  <Flex align="center" gap={1.5}>
                    <Users size={14} color="#475569" />
                    <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                      Participants ({groupMembersList.length})
                    </Text>
                  </Flex>
                  {!activeGroup.isSystem && nonMembers.length > 0 && (
                    <Button size="xs" variant="ghost" color="#00a884" onClick={() => setAddingMember((v) => !v)}>
                      <UserPlus size={13} /> Add
                    </Button>
                  )}
                </Flex>

                {addingMember && !activeGroup.isSystem && (
                  <Box mb={2.5} p={2} bg="#f0fdf4" borderRadius="8px" border="1px solid #bbf7d0">
                    <Text fontSize="10px" fontWeight="bold" color="#166534" mb={1.5}>Click colleague to add</Text>
                    <Stack gap={1} maxH="120px" overflowY="auto">
                      {nonMembers.map((emp) => (
                        <Flex
                          key={emp.id}
                          justify="space-between"
                          align="center"
                          px={2}
                          py={1}
                          borderRadius="6px"
                          bg="white"
                          cursor="pointer"
                          _hover={{ bg: '#dcfce7' }}
                          onClick={() => {
                            onUpdateGroup({ members: Array.from(new Set([...groupMembersList, emp.name])) });
                          }}
                        >
                          <Text fontSize="11px" fontWeight="medium" color="#0f172a">{emp.name}</Text>
                          <Text fontSize="10px" color="#00a884" fontWeight="bold">+ Add</Text>
                        </Flex>
                      ))}
                    </Stack>
                  </Box>
                )}

                <Stack gap={1}>
                  {groupMembersList.map((memberName) => {
                    const emp = employees.find((e) => e.name === memberName);
                    const isOnline = onlineNames.has(memberName.toLowerCase());
                    const isSelf = memberName === currentUserName;
                    return (
                      <Flex
                        key={memberName}
                        align="center"
                        justify="space-between"
                        px={2}
                        py={1.5}
                        borderRadius="8px"
                        _hover={{ bg: '#f8fafc' }}
                      >
                        <Flex align="center" gap={2} minW="0">
                          <Box position="relative" flexShrink={0}>
                            <Flex
                              w="28px"
                              h="28px"
                              borderRadius="full"
                              bg={getSenderColor(memberName)}
                              color="white"
                              fontSize="10px"
                              fontWeight="bold"
                              align="center"
                              justify="center"
                            >
                              {getInitials(memberName)}
                            </Flex>
                            {isOnline && (
                              <Box
                                position="absolute"
                                bottom="0"
                                right="0"
                                w="8px"
                                h="8px"
                                borderRadius="full"
                                bg="#22c55e"
                                border="1.5px solid white"
                              />
                            )}
                          </Box>
                          <Box minW="0">
                            <Text fontSize="xs" fontWeight="medium" color="#0f172a" truncate>
                              {isSelf ? `${memberName} (You)` : memberName}
                            </Text>
                            <Text fontSize="10px" color="#64748b" truncate>
                              {emp?.role || emp?.department || 'Team Member'}
                            </Text>
                          </Box>
                        </Flex>

                        {!isSelf && (
                          <Flex gap={1}>
                            <Button
                              size="xs"
                              variant="ghost"
                              color="#0284c7"
                              onClick={() => onStartDirectChat(memberName)}
                            >
                              Message
                            </Button>
                            {!activeGroup.isSystem && (
                              <Button
                                size="xs"
                                variant="ghost"
                                colorPalette="red"
                                onClick={() =>
                                  onUpdateGroup({
                                    members: groupMembersList.filter((m) => m !== memberName)
                                  })
                                }
                              >
                                <X size={12} />
                              </Button>
                            )}
                          </Flex>
                        )}
                      </Flex>
                    );
                  })}
                </Stack>
              </Box>
            )}

            {/* Danger / Export Actions */}
            <Stack gap={1.5} pt={3} borderTop="1px solid #f1f5f9">
              <Button size="xs" variant="outline" justifyContent="flex-start" onClick={onExportChat}>
                <Download size={14} /> Export Chat Transcript (.txt)
              </Button>
              <Button size="xs" variant="outline" colorPalette="red" justifyContent="flex-start" onClick={onClearChat}>
                <Trash2 size={14} /> Clear Chat Messages (For Me)
              </Button>
              {activeGroup && !activeGroup.isSystem && (
                <Button size="xs" variant="ghost" colorPalette="red" justifyContent="flex-start" onClick={onLeaveGroup}>
                  <LogOut size={14} /> Exit Group
                </Button>
              )}
            </Stack>
          </Stack>
        )}
      </Box>
    </Box>
  );
};
