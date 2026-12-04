import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Box,
  Flex,
  Text,
  Heading,
  Button,
  Input,
  Textarea,
  Stack
} from '@chakra-ui/react';
import { useERP } from '../../context/ERPContext';
import { erpStorage } from '../../services/erpStorage';
import type { ChatMessage, ChatPoll, ChatReplyRef, ChatUserPrefs } from '../../types';
import {
  MessageSquare,
  Send,
  Users,
  Search,
  Paperclip,
  Download,
  FileText,
  FileImage,
  FileCode,
  X,
  Smile,
  Check,
  CheckCheck,
  Mic,
  Reply,
  Star,
  Pin,
  Trash2,
  Pencil,
  Copy,
  MoreVertical,
  ChevronDown,
  ChevronUp,
  BellOff,
  BarChart3,
  Info,
  CheckSquare,
  Square,
  Image as ImageIcon,
  ClipboardList
} from 'lucide-react';
import {
  EMOJI_CATEGORIES,
  QUICK_REACTIONS,
  exportChatTranscript,
  getInitials,
  getMessageDateLabel,
  getMessagePreviewText,
  getSenderColor,
  isImageAttachment,
  renderFormattedMessageText
} from './chatUtils';
import { VoiceMessagePlayer, VoiceRecorderBar } from './components/VoiceMessagePlayer';
import { CreatePollModal, ImageLightboxModal } from './components/ChatModals';
import { ChatInfoDrawer, DrawerMode } from './components/ChatInfoDrawer';

const TEAM_GROUP_CHANNEL_ID = 'general-operations';

export const ChatPage: React.FC = () => {
  const {
    chatMessages,
    chatGroups,
    onlineChatUsers,
    typingByChannel,
    sendMessage,
    editChatMessage,
    deleteChatMessage,
    toggleChatReaction,
    toggleStarChatMessage,
    togglePinChatMessage,
    voteChatPoll,
    clearChannelMessages,
    markChannelMessagesRead,
    updateChatGroup,
    broadcastTyping,
    setChatPresenceChannel,
    currentUserName,
    activeRole,
    activeCompany,
    employees
  } = useERP();

  const userPrefsKey = `${activeCompany?.id || 1}_${currentUserName || 'user'}`;
  const [userPrefs, setUserPrefs] = useState<ChatUserPrefs>(() => erpStorage.getChatUserPrefs(userPrefsKey));

  // Composer state
  const [inputText, setInputText] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<{
    name: string;
    type: string;
    size: string;
    data?: string;
  } | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatReplyRef | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);

  // Popovers & menus
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [emojiCategoryIdx, setEmojiCategoryIdx] = useState(0);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [openMessageMenuId, setOpenMessageMenuId] = useState<number | null>(null);
  const [reactionPickerMsgId, setReactionPickerMsgId] = useState<number | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);

  // In-group search
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [activeSearchMatchIdx, setActiveSearchMatchIdx] = useState(0);

  // Multi-select mode
  const [selectMode, setSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<number[]>([]);

  // Right drawer & modals
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [inspectingMessageId, setInspectingMessageId] = useState<number | null>(null);
  const [showPollModal, setShowPollModal] = useState(false);
  const [lightboxMessage, setLightboxMessage] = useState<ChatMessage | null>(null);

  // Scroll & highlight UX
  const [highlightedMsgId, setHighlightedMsgId] = useState<number | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [copiedToast, setCopiedToast] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageNodesRef = useRef<Record<number, HTMLDivElement | null>>({});
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingActiveRef = useRef(false);

  // Sync user prefs & draft when user/company changes
  useEffect(() => {
    const prefs = erpStorage.getChatUserPrefs(userPrefsKey);
    setUserPrefs(prefs);
    setInputText(prefs.draftsByChannel[TEAM_GROUP_CHANNEL_ID] || '');
    setChatPresenceChannel(TEAM_GROUP_CHANNEL_ID);
  }, [userPrefsKey]);

  const updatePrefs = (updater: (prev: ChatUserPrefs) => ChatUserPrefs) => {
    setUserPrefs((prev) => {
      const next = updater(prev);
      erpStorage.saveChatUserPrefs(userPrefsKey, next);
      return next;
    });
  };

  const flashNotice = (msg: string) => {
    setCopiedToast(msg);
    setTimeout(() => setCopiedToast((prev) => (prev === msg ? null : prev)), 2400);
  };

  // Single unified WhatsApp Group metadata
  const teamGroupRecord = useMemo(
    () => chatGroups.find((g) => g.id === TEAM_GROUP_CHANNEL_ID) || null,
    [chatGroups]
  );

  const groupName = useMemo(() => {
    if (teamGroupRecord?.name && teamGroupRecord.name !== 'General Operations') {
      return teamGroupRecord.name;
    }
    return activeCompany?.name ? `${activeCompany.name} Team Group` : 'Company Team Group';
  }, [teamGroupRecord?.name, activeCompany?.name]);

  const groupDescription =
    teamGroupRecord?.description ||
    'Official team group for site updates, operations, procurement notices, and approvals.';

  const groupAvatarColor = teamGroupRecord?.avatarColor || '#008069';
  const isMuted = userPrefs.mutedChats.includes(TEAM_GROUP_CHANNEL_ID);
  const canEditGroup =
    activeRole === 'Super Admin' ||
    activeRole === 'Managing Director' ||
    (teamGroupRecord?.admins || []).includes(activeRole) ||
    (teamGroupRecord?.admins || []).includes(currentUserName);

  // Online users from real presence
  const onlineNames = useMemo(
    () => new Set(onlineChatUsers.map((u) => u.name.toLowerCase())),
    [onlineChatUsers]
  );

  const typingUsers = useMemo(
    () => (typingByChannel[TEAM_GROUP_CHANNEL_ID] || []).filter((u) => u !== currentUserName),
    [typingByChannel, currentUserName]
  );

  // Authentic WhatsApp Group participant summary line in the header
  const participantHeaderLine = useMemo(() => {
    const others = employees
      .map((e) => e.name)
      .filter((name) => Boolean(name) && name !== currentUserName);
    const uniqueOthers = Array.from(new Set(others));
    const totalCount = uniqueOthers.length + 1;

    if (uniqueOthers.length === 0) {
      return 'You';
    }
    const previewNames = uniqueOthers.slice(0, 4).map((n) => n.split(' ')[0]);
    const remaining = uniqueOthers.length - previewNames.length;
    const base =
      remaining > 0
        ? `You, ${previewNames.join(', ')}, and ${remaining} ${remaining === 1 ? 'other' : 'others'}`
        : `You, ${previewNames.join(', ')}`;

    const onlineCount = onlineChatUsers.length;
    return onlineCount > 1
      ? `${base} · ${onlineCount} of ${totalCount} online`
      : base;
  }, [employees, currentUserName, onlineChatUsers.length]);

  // All visible messages in the unified Team Group
  const groupMessages = useMemo(() => {
    return chatMessages.filter((msg) => {
      if ((msg.deletedFor || []).includes(currentUserName)) return false;
      const chan = msg.channelId || TEAM_GROUP_CHANNEL_ID;
      return chan === TEAM_GROUP_CHANNEL_ID;
    });
  }, [chatMessages, currentUserName]);

  const activePinnedMessage = useMemo(
    () => groupMessages.find((m) => m.isPinned && !m.deletedForEveryone) || null,
    [groupMessages]
  );

  const starredMessages = useMemo(
    () =>
      groupMessages.filter(
        (m) => !m.deletedForEveryone && (m.starredBy || []).includes(currentUserName)
      ),
    [groupMessages, currentUserName]
  );

  const searchMatchIds = useMemo(() => {
    const q = chatSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return groupMessages
      .filter(
        (m) =>
          !m.deletedForEveryone &&
          (m.message.toLowerCase().includes(q) ||
            m.sender.toLowerCase().includes(q) ||
            (m.attachmentName || '').toLowerCase().includes(q) ||
            (m.poll?.question || '').toLowerCase().includes(q))
      )
      .map((m) => m.id);
  }, [groupMessages, chatSearchQuery]);

  // Mark group messages read as they arrive
  useEffect(() => {
    if (groupMessages.length === 0) return;
    const latestId = groupMessages[groupMessages.length - 1].id;
    const prevReadId = userPrefs.lastReadByChannel[TEAM_GROUP_CHANNEL_ID] || 0;
    if (latestId > prevReadId) {
      updatePrefs((prev) => ({
        ...prev,
        lastReadByChannel: { ...prev.lastReadByChannel, [TEAM_GROUP_CHANNEL_ID]: latestId }
      }));
    }
    markChannelMessagesRead(TEAM_GROUP_CHANNEL_ID);
  }, [groupMessages.length]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (!showScrollBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [groupMessages.length]);

  // Escape closes floating menus/banners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMessageMenuId(null);
        setReactionPickerMsgId(null);
        setShowEmojiPicker(false);
        setShowAttachMenu(false);
        setShowHeaderMenu(false);
        setMentionQuery(null);
        if (editingMessage) {
          setEditingMessage(null);
          setInputText('');
        } else if (replyingTo) {
          setReplyingTo(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingMessage, replyingTo]);

  const jumpToMessage = (msg: ChatMessage) => {
    setTimeout(() => {
      const node = messageNodesRef.current[msg.id];
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightedMsgId(msg.id);
        setTimeout(() => setHighlightedMsgId((prev) => (prev === msg.id ? null : prev)), 1800);
      }
    }, 60);
  };

  const stepSearchMatch = (delta: number) => {
    if (searchMatchIds.length === 0) return;
    const nextIdx = (activeSearchMatchIdx + delta + searchMatchIds.length) % searchMatchIds.length;
    setActiveSearchMatchIdx(nextIdx);
    const targetMsg = groupMessages.find((m) => m.id === searchMatchIds[nextIdx]);
    if (targetMsg) jumpToMessage(targetMsg);
  };

  const handleInputChange = (val: string) => {
    setInputText(val);
    if (!editingMessage) {
      updatePrefs((prev) => ({
        ...prev,
        draftsByChannel: { ...prev.draftsByChannel, [TEAM_GROUP_CHANNEL_ID]: val }
      }));

      if (val.trim().length > 0) {
        if (!isTypingActiveRef.current) {
          isTypingActiveRef.current = true;
          broadcastTyping(TEAM_GROUP_CHANNEL_ID, true);
        }
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => {
          isTypingActiveRef.current = false;
          broadcastTyping(TEAM_GROUP_CHANNEL_ID, false);
        }, 2500);
      } else if (isTypingActiveRef.current) {
        isTypingActiveRef.current = false;
        broadcastTyping(TEAM_GROUP_CHANNEL_ID, false);
      }
    }

    const mentionMatch = val.match(/(?:^|\s)@([A-Za-z0-9._'-]*)$/);
    if (mentionMatch) {
      setMentionQuery(mentionMatch[1]);
    } else {
      setMentionQuery(null);
    }
  };

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return employees
      .filter((e) => e.name !== currentUserName && e.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [mentionQuery, employees, currentUserName]);

  const insertMention = (empName: string) => {
    const replaced = inputText.replace(/(^|\s)@[A-Za-z0-9._'-]*$/, `$1@${empName} `);
    handleInputChange(replaced);
    setMentionQuery(null);
    textareaRef.current?.focus();
  };

  const appendMentionTag = (empName: string) => {
    const spacer = inputText.length > 0 && !inputText.endsWith(' ') ? ' ' : '';
    handleInputChange(`${inputText}${spacer}@${empName} `);
    textareaRef.current?.focus();
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      flashNotice('File exceeds 5 MB limit for group sharing.');
      return;
    }
    const sizeStr =
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    const reader = new FileReader();
    reader.onload = () => {
      setPendingAttachment({
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: sizeStr,
        data: reader.result as string
      });
      setShowAttachMenu(false);
      textareaRef.current?.focus();
    };
    reader.readAsDataURL(file);
  };

  const handleSendOrSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (editingMessage) {
      if (!inputText.trim()) return;
      editChatMessage(editingMessage.id, inputText.trim());
      setEditingMessage(null);
      setInputText('');
      flashNotice('Message updated');
      return;
    }

    if (!inputText.trim() && !pendingAttachment) return;

    const mentionedNames = employees
      .filter((emp) => inputText.includes(`@${emp.name}`))
      .map((emp) => emp.name);

    sendMessage(inputText.trim(), TEAM_GROUP_CHANNEL_ID, pendingAttachment || undefined, {
      replyTo: replyingTo,
      mentions: mentionedNames
    });

    setInputText('');
    setPendingAttachment(null);
    setReplyingTo(null);
    setMentionQuery(null);
    setShowEmojiPicker(false);

    updatePrefs((prev) => {
      const nextDrafts = { ...prev.draftsByChannel };
      delete nextDrafts[TEAM_GROUP_CHANNEL_ID];
      return { ...prev, draftsByChannel: nextDrafts };
    });
    if (isTypingActiveRef.current) {
      isTypingActiveRef.current = false;
      broadcastTyping(TEAM_GROUP_CHANNEL_ID, false);
    }
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
  };

  const handleSendVoiceNote = (payload: {
    dataUrl: string;
    durationSec: number;
    waveform: number[];
    sizeStr: string;
  }) => {
    sendMessage(
      '',
      TEAM_GROUP_CHANNEL_ID,
      {
        name: `voice_note_${Date.now()}.webm`,
        type: 'audio/webm',
        size: payload.sizeStr,
        data: payload.dataUrl
      },
      {
        messageType: 'voice',
        voiceDuration: payload.durationSec,
        voiceWaveform: payload.waveform,
        replyTo: replyingTo
      }
    );
    setIsRecordingVoice(false);
    setReplyingTo(null);
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
  };

  const handleSendPoll = (poll: ChatPoll) => {
    sendMessage(`Poll: ${poll.question}`, TEAM_GROUP_CHANNEL_ID, undefined, {
      messageType: 'poll',
      poll
    });
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
  };

  const handleDownloadAttachment = (name: string, data?: string) => {
    if (data && data.startsWith('data:')) {
      const link = document.createElement('a');
      link.href = data;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
    const content =
      data ||
      `Team Group Attachment: ${name}\nGroup: ${groupName}\nExported: ${new Date().toLocaleString()}`;
    const blob = new Blob([content], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const toggleMuteGroup = () => {
    updatePrefs((prev) => {
      const exists = prev.mutedChats.includes(TEAM_GROUP_CHANNEL_ID);
      return {
        ...prev,
        mutedChats: exists
          ? prev.mutedChats.filter((id) => id !== TEAM_GROUP_CHANNEL_ID)
          : [...prev.mutedChats, TEAM_GROUP_CHANNEL_ID]
      };
    });
  };

  const handleCopyText = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => flashNotice('Copied to clipboard')).catch(() => {});
    }
  };

  const toggleSelectMessage = (id: number) => {
    setSelectedMsgIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const inspectingMessage =
    inspectingMessageId !== null
      ? groupMessages.find((m) => m.id === inspectingMessageId) || null
      : null;

  // Group messages by calendar date for sticky WhatsApp date pills
  const groupedMessages = useMemo(() => {
    const groups: Array<{ dateLabel: string; messages: ChatMessage[] }> = [];
    groupMessages.forEach((msg) => {
      const label = getMessageDateLabel(msg);
      const lastGroup = groups[groups.length - 1];
      if (!lastGroup || lastGroup.dateLabel !== label) {
        groups.push({ dateLabel: label, messages: [msg] });
      } else {
        lastGroup.messages.push(msg);
      }
    });
    return groups;
  }, [groupMessages]);

  // Subtle geometric WhatsApp group wallpaper pattern
  const chatCanvasPattern =
    'radial-gradient(rgba(15, 23, 42, 0.045) 1px, transparent 1px), radial-gradient(rgba(0, 168, 132, 0.04) 1px, #efeae2 1px)';

  return (
    <Box h="calc(100vh - 96px)" px={{ base: 2, md: 5 }} py={{ base: 2, md: 4 }} display="flex" flexDirection="column">
      {/* Subtle feedback toast */}
      {copiedToast && (
        <Box
          position="fixed"
          bottom="24px"
          left="50%"
          transform="translateX(-50%)"
          zIndex={1700}
          bg="#0f172a"
          color="white"
          px={4}
          py={2}
          borderRadius="10px"
          fontSize="xs"
          fontWeight="medium"
          boxShadow="lg"
        >
          {copiedToast}
        </Box>
      )}

      {/* Single Unified WhatsApp Group Shell */}
      <Flex
        flex="1"
        minH="0"
        bg="white"
        border="1px solid #e2e8f0"
        borderRadius="14px"
        overflow="hidden"
        boxShadow="sm"
        position="relative"
      >
        {/* ==================== MAIN WHATSAPP GROUP STAGE ==================== */}
        <Flex flex="1" direction="column" minW="0" minH="0" position="relative">
          {/* Group Header Bar */}
          <Flex
            align="center"
            justify="space-between"
            px={{ base: 3, md: 5 }}
            py={2.5}
            bg="#f0f2f5"
            borderBottom="1px solid #e2e8f0"
            gap={3}
          >
            <Flex
              align="center"
              gap={3}
              minW="0"
              flex="1"
              cursor="pointer"
              onClick={() => setDrawerMode((prev) => (prev === 'info' ? null : 'info'))}
              title="Click to view group info & participants"
            >
              {activeCompany?.logoPath ? (
                <Box
                  w="40px"
                  h="40px"
                  borderRadius="full"
                  overflow="hidden"
                  border="1px solid #cbd5e1"
                  bg="white"
                  flexShrink={0}
                >
                  <img
                    src={activeCompany.logoPath}
                    alt={groupName}
                    referrerPolicy="no-referrer"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </Box>
              ) : (
                <Flex
                  w="40px"
                  h="40px"
                  borderRadius="full"
                  bg={groupAvatarColor}
                  color="white"
                  align="center"
                  justify="center"
                  flexShrink={0}
                >
                  <Users size={19} />
                </Flex>
              )}

              <Box minW="0">
                <Flex align="center" gap={1.5}>
                  <Heading size="xs" color="#0f172a" truncate>
                    {groupName}
                  </Heading>
                  {isMuted && <BellOff size={12} color="#64748b" />}
                </Flex>
                <Text
                  fontSize="12px"
                  color={typingUsers.length > 0 ? '#00a884' : '#64748b'}
                  fontWeight={typingUsers.length > 0 ? 'medium' : 'normal'}
                  truncate
                >
                  {typingUsers.length > 0
                    ? `${typingUsers.join(', ')} ${typingUsers.length > 1 ? 'are' : 'is'} typing...`
                    : participantHeaderLine}
                </Text>
              </Box>
            </Flex>

            <Flex align="center" gap={1} position="relative" flexShrink={0}>
              <Button
                size="xs"
                variant="ghost"
                color={showChatSearch ? '#008069' : '#475569'}
                bg={showChatSearch ? '#dcfce7' : 'transparent'}
                p={2}
                title="Search in group"
                aria-label="Search in group"
                onClick={() => {
                  setShowChatSearch((v) => !v);
                  setChatSearchQuery('');
                }}
              >
                <Search size={16} />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                color={drawerMode === 'starred' ? '#008069' : '#475569'}
                bg={drawerMode === 'starred' ? '#dcfce7' : 'transparent'}
                p={2}
                title="Starred messages"
                aria-label="Starred messages"
                onClick={() => setDrawerMode((prev) => (prev === 'starred' ? null : 'starred'))}
              >
                <Star size={16} />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                color={drawerMode === 'info' ? '#008069' : '#475569'}
                bg={drawerMode === 'info' ? '#dcfce7' : 'transparent'}
                p={2}
                title="Group info & participants"
                aria-label="Group info & participants"
                onClick={() => setDrawerMode((prev) => (prev === 'info' ? null : 'info'))}
              >
                <Users size={16} />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                color="#475569"
                p={2}
                title="Group options"
                aria-label="Group options"
                onClick={() => setShowHeaderMenu((v) => !v)}
              >
                <MoreVertical size={16} />
              </Button>

              {showHeaderMenu && (
                <Box
                  position="absolute"
                  right="0"
                  top="38px"
                  zIndex={50}
                  bg="white"
                  border="1px solid #e2e8f0"
                  borderRadius="10px"
                  boxShadow="lg"
                  py={1}
                  w="205px"
                >
                  <Button
                    size="xs"
                    variant="ghost"
                    w="100%"
                    justifyContent="flex-start"
                    px={3}
                    onClick={() => {
                      setDrawerMode('info');
                      setShowHeaderMenu(false);
                    }}
                  >
                    <Info size={13} /> Group info &amp; members
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    w="100%"
                    justifyContent="flex-start"
                    px={3}
                    onClick={() => {
                      setSelectMode((v) => !v);
                      setSelectedMsgIds([]);
                      setShowHeaderMenu(false);
                    }}
                  >
                    <CheckSquare size={13} /> Select messages
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    w="100%"
                    justifyContent="flex-start"
                    px={3}
                    onClick={() => {
                      setDrawerMode('starred');
                      setShowHeaderMenu(false);
                    }}
                  >
                    <Star size={13} /> Starred messages
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    w="100%"
                    justifyContent="flex-start"
                    px={3}
                    onClick={() => {
                      toggleMuteGroup();
                      setShowHeaderMenu(false);
                    }}
                  >
                    <BellOff size={13} /> {isMuted ? 'Unmute notifications' : 'Mute notifications'}
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    w="100%"
                    justifyContent="flex-start"
                    px={3}
                    onClick={() => {
                      exportChatTranscript(groupName, groupMessages);
                      setShowHeaderMenu(false);
                      flashNotice('Group chat exported');
                    }}
                  >
                    <Download size={13} /> Export group chat (.txt)
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    colorPalette="red"
                    w="100%"
                    justifyContent="flex-start"
                    px={3}
                    onClick={() => {
                      clearChannelMessages(TEAM_GROUP_CHANNEL_ID);
                      setShowHeaderMenu(false);
                      flashNotice('Chat cleared for you');
                    }}
                  >
                    <Trash2 size={13} /> Clear chat (for me)
                  </Button>
                </Box>
              )}
            </Flex>
          </Flex>

          {/* In-Group Search Bar */}
          {showChatSearch && (
            <Flex align="center" gap={2} px={{ base: 3, md: 5 }} py={2} bg="white" borderBottom="1px solid #e2e8f0">
              <Search size={14} color="#64748b" />
              <Input
                size="xs"
                placeholder="Search messages, people, or files in this group..."
                value={chatSearchQuery}
                onChange={(e) => {
                  setChatSearchQuery(e.target.value);
                  setActiveSearchMatchIdx(0);
                }}
                flex="1"
                autoFocus
              />
              {chatSearchQuery.trim() && (
                <Text fontSize="11px" color="#64748b" whiteSpace="nowrap" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {searchMatchIds.length > 0 ? `${activeSearchMatchIdx + 1} of ${searchMatchIds.length}` : '0 matches'}
                </Text>
              )}
              <Button size="xs" variant="ghost" disabled={searchMatchIds.length === 0} onClick={() => stepSearchMatch(-1)}>
                <ChevronUp size={14} />
              </Button>
              <Button size="xs" variant="ghost" disabled={searchMatchIds.length === 0} onClick={() => stepSearchMatch(1)}>
                <ChevronDown size={14} />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  setShowChatSearch(false);
                  setChatSearchQuery('');
                }}
              >
                <X size={14} />
              </Button>
            </Flex>
          )}

          {/* Pinned Group Announcement Banner */}
          {activePinnedMessage && (
            <Flex
              align="center"
              justify="space-between"
              gap={3}
              px={{ base: 3, md: 5 }}
              py={2}
              bg="#ffffff"
              borderBottom="1px solid #e2e8f0"
              cursor="pointer"
              _hover={{ bg: '#f8fafc' }}
              onClick={() => jumpToMessage(activePinnedMessage)}
            >
              <Flex align="center" gap={2.5} minW="0" flex="1">
                <Pin size={14} color="#00a884" style={{ flexShrink: 0 }} />
                <Box minW="0">
                  <Text fontSize="11px" fontWeight="bold" color="#008069">
                    Pinned by {activePinnedMessage.pinnedBy || activePinnedMessage.sender}
                  </Text>
                  <Text fontSize="xs" color="#334155" truncate>
                    {getMessagePreviewText(activePinnedMessage)}
                  </Text>
                </Box>
              </Flex>
              <Button
                size="xs"
                variant="ghost"
                color="#64748b"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePinChatMessage(activePinnedMessage.id);
                }}
                title="Unpin message"
                aria-label="Unpin message"
              >
                <X size={14} />
              </Button>
            </Flex>
          )}

          {/* Group Messages Canvas */}
          <Box
            ref={messagesContainerRef}
            flex="1"
            overflowY="auto"
            px={{ base: 3, md: 8 }}
            py={4}
            bg="#efeae2"
            style={{
              backgroundImage: chatCanvasPattern,
              backgroundSize: '24px 24px',
              backgroundPosition: '0 0, 12px 12px'
            }}
            onScroll={() => {
              const el = messagesContainerRef.current;
              if (!el) return;
              const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
              setShowScrollBottom(distFromBottom > 240);
            }}
            onClick={() => {
              setOpenMessageMenuId(null);
              setReactionPickerMsgId(null);
              setShowHeaderMenu(false);
              setShowAttachMenu(false);
            }}
          >
            <Box maxW="980px" mx="auto" w="100%" h={groupMessages.length === 0 ? '100%' : 'auto'}>
              {groupMessages.length === 0 ? (
                <Flex direction="column" align="center" justify="center" h="100%" textAlign="center" py={12}>
                  <Box
                    bg="rgba(255, 255, 255, 0.94)"
                    px={6}
                    py={5}
                    borderRadius="12px"
                    border="1px solid #e2e8f0"
                    maxW="400px"
                  >
                    <MessageSquare size={26} color="#008069" style={{ margin: '0 auto 8px' }} />
                    <Text fontSize="sm" fontWeight="semibold" color="#0f172a">
                      Welcome to {groupName}
                    </Text>
                    <Text fontSize="xs" color="#64748b" mt={1.5} lineHeight="1.5">
                      Share site updates, @mention teammates, attach photos or drawings, record voice notes, or run live group polls.
                    </Text>
                  </Box>
                </Flex>
              ) : (
                <Stack gap={3}>
                  {groupedMessages.map((group) => (
                    <Stack key={group.dateLabel} gap={1.5}>
                      {/* Sticky Date Divider */}
                      <Flex justify="center" my={1.5} position="sticky" top="0" zIndex={5}>
                        <Box
                          bg="rgba(255, 255, 255, 0.92)"
                          px={3}
                          py={1}
                          borderRadius="8px"
                          border="1px solid rgba(15, 23, 42, 0.08)"
                          boxShadow="2xs"
                        >
                          <Text fontSize="11px" fontWeight="medium" color="#475569">
                            {group.dateLabel}
                          </Text>
                        </Box>
                      </Flex>

                      {group.messages.map((msg, idx) => {
                        if (msg.messageType === 'system') {
                          return (
                            <Flex key={msg.id} justify="center" my={0.5}>
                              <Box
                                bg="rgba(255, 255, 255, 0.88)"
                                px={3}
                                py={1}
                                borderRadius="8px"
                                border="1px solid #e2e8f0"
                              >
                                <Text fontSize="11px" color="#475569">{msg.message}</Text>
                              </Box>
                            </Flex>
                          );
                        }

                        const isMe = msg.sender === currentUserName || Boolean(msg.isSelf);
                        const prevMsg = idx > 0 ? group.messages[idx - 1] : null;
                        const isGroupedWithPrev =
                          Boolean(prevMsg) && prevMsg!.sender === msg.sender && prevMsg!.messageType !== 'system';
                        const isStarred = (msg.starredBy || []).includes(currentUserName);
                        const isHighlighted = highlightedMsgId === msg.id;
                        const isSelected = selectedMsgIds.includes(msg.id);
                        const reactionEntries = Object.entries(msg.reactions || {}).filter(([, users]) => users.length > 0);
                        const isReadByOthers = (msg.readBy || []).some((r) => r.name !== currentUserName);

                        return (
                          <Flex
                            key={msg.id}
                            ref={(el) => {
                              messageNodesRef.current[msg.id] = el;
                            }}
                            align="flex-start"
                            justify={isMe ? 'flex-end' : 'flex-start'}
                            gap={2}
                            px={1}
                            py={0.5}
                            mt={isGroupedWithPrev ? 0 : 1}
                            borderRadius="10px"
                            bg={
                              isHighlighted
                                ? 'rgba(0, 168, 132, 0.18)'
                                : isSelected
                                ? 'rgba(2, 132, 199, 0.12)'
                                : 'transparent'
                            }
                            transition="background-color 0.25s ease"
                            onClick={() => {
                              if (selectMode) toggleSelectMessage(msg.id);
                            }}
                            className="group"
                          >
                            {selectMode && (
                              <Box
                                as="button"
                                mt={2}
                                color={isSelected ? '#00a884' : '#64748b'}
                                cursor="pointer"
                                flexShrink={0}
                                onClick={(e: React.MouseEvent) => {
                                  e.stopPropagation();
                                  toggleSelectMessage(msg.id);
                                }}
                              >
                                {isSelected ? <CheckSquare size={18} /> : <Square size={18} />}
                              </Box>
                            )}

                            {/* Sender Avatar on Incoming Group Messages (WhatsApp Group Signature) */}
                            {!isMe && (
                              <Box w="30px" flexShrink={0} pt="2px">
                                {!isGroupedWithPrev && (
                                  <Flex
                                    as="button"
                                    w="30px"
                                    h="30px"
                                    borderRadius="full"
                                    bg={getSenderColor(msg.sender)}
                                    color="white"
                                    fontSize="10px"
                                    fontWeight="bold"
                                    align="center"
                                    justify="center"
                                    cursor="pointer"
                                    title={`Mention @${msg.sender}`}
                                    onClick={(e: React.MouseEvent) => {
                                      e.stopPropagation();
                                      appendMentionTag(msg.sender);
                                    }}
                                  >
                                    {getInitials(msg.sender)}
                                  </Flex>
                                )}
                              </Box>
                            )}

                            <Box position="relative" maxW={{ base: '84%', sm: '70%', xl: '60%' }} minW="130px">
                              {/* Floating Hover Quick Action Toolbar */}
                              {!selectMode && !msg.deletedForEveryone && (
                                <Flex
                                  position="absolute"
                                  top="-14px"
                                  right={isMe ? '8px' : undefined}
                                  left={!isMe ? '8px' : undefined}
                                  zIndex={15}
                                  bg="white"
                                  border="1px solid #e2e8f0"
                                  borderRadius="full"
                                  boxShadow="sm"
                                  px={1.5}
                                  py={0.5}
                                  gap={0.5}
                                  align="center"
                                  opacity={openMessageMenuId === msg.id || reactionPickerMsgId === msg.id ? 1 : 0}
                                  _groupHover={{ opacity: 1 }}
                                  transition="opacity 0.12s ease"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {QUICK_REACTIONS.slice(0, 4).map((emoji) => (
                                    <Box
                                      key={emoji}
                                      as="button"
                                      fontSize="13px"
                                      px={1}
                                      cursor="pointer"
                                      borderRadius="full"
                                      _hover={{ bg: '#f1f5f9', transform: 'scale(1.15)' }}
                                      onClick={() => toggleChatReaction(msg.id, emoji)}
                                      title={`React ${emoji}`}
                                    >
                                      {emoji}
                                    </Box>
                                  ))}
                                  <Box
                                    as="button"
                                    p={1}
                                    color="#64748b"
                                    _hover={{ color: '#0f172a', bg: '#f1f5f9' }}
                                    borderRadius="full"
                                    cursor="pointer"
                                    title="More reactions"
                                    onClick={() =>
                                      setReactionPickerMsgId((prev) => (prev === msg.id ? null : msg.id))
                                    }
                                  >
                                    <Smile size={13} />
                                  </Box>
                                  <Box
                                    as="button"
                                    p={1}
                                    color="#64748b"
                                    _hover={{ color: '#0f172a', bg: '#f1f5f9' }}
                                    borderRadius="full"
                                    cursor="pointer"
                                    title="Reply"
                                    onClick={() => {
                                      setReplyingTo({
                                        id: msg.id,
                                        sender: msg.sender,
                                        message: getMessagePreviewText(msg),
                                        attachmentName: msg.attachmentName,
                                        messageType: msg.messageType
                                      });
                                      textareaRef.current?.focus();
                                    }}
                                  >
                                    <Reply size={13} />
                                  </Box>
                                  <Box
                                    as="button"
                                    p={1}
                                    color="#64748b"
                                    _hover={{ color: '#0f172a', bg: '#f1f5f9' }}
                                    borderRadius="full"
                                    cursor="pointer"
                                    title="More actions"
                                    onClick={() => {
                                      setReactionPickerMsgId(null);
                                      setOpenMessageMenuId((prev) => (prev === msg.id ? null : msg.id));
                                    }}
                                  >
                                    <ChevronDown size={13} />
                                  </Box>
                                </Flex>
                              )}

                              {/* Expanded Reaction Picker */}
                              {reactionPickerMsgId === msg.id && (
                                <Flex
                                  position="absolute"
                                  top="-52px"
                                  right={isMe ? '0' : undefined}
                                  left={!isMe ? '0' : undefined}
                                  zIndex={30}
                                  bg="white"
                                  border="1px solid #e2e8f0"
                                  borderRadius="full"
                                  boxShadow="md"
                                  px={2}
                                  py={1}
                                  gap={1}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {[...QUICK_REACTIONS, '🔥', '✅', '👏', '🎉'].map((emoji) => (
                                    <Box
                                      key={emoji}
                                      as="button"
                                      fontSize="16px"
                                      p={1}
                                      cursor="pointer"
                                      borderRadius="full"
                                      _hover={{ bg: '#f1f5f9', transform: 'scale(1.15)' }}
                                      onClick={() => {
                                        toggleChatReaction(msg.id, emoji);
                                        setReactionPickerMsgId(null);
                                      }}
                                    >
                                      {emoji}
                                    </Box>
                                  ))}
                                </Flex>
                              )}

                              {/* Message Context Menu (Group Actions) */}
                              {openMessageMenuId === msg.id && (
                                <Box
                                  position="absolute"
                                  top="20px"
                                  right={isMe ? '0' : undefined}
                                  left={!isMe ? '0' : undefined}
                                  zIndex={40}
                                  bg="white"
                                  border="1px solid #e2e8f0"
                                  borderRadius="10px"
                                  boxShadow="lg"
                                  py={1}
                                  w="180px"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Button
                                    size="xs"
                                    variant="ghost"
                                    w="100%"
                                    justifyContent="flex-start"
                                    px={3}
                                    onClick={() => {
                                      setReplyingTo({
                                        id: msg.id,
                                        sender: msg.sender,
                                        message: getMessagePreviewText(msg),
                                        attachmentName: msg.attachmentName,
                                        messageType: msg.messageType
                                      });
                                      setOpenMessageMenuId(null);
                                      textareaRef.current?.focus();
                                    }}
                                  >
                                    <Reply size={13} /> Reply
                                  </Button>
                                  <Button
                                    size="xs"
                                    variant="ghost"
                                    w="100%"
                                    justifyContent="flex-start"
                                    px={3}
                                    onClick={() => {
                                      toggleStarChatMessage(msg.id);
                                      setOpenMessageMenuId(null);
                                    }}
                                  >
                                    <Star size={13} /> {isStarred ? 'Unstar' : 'Star message'}
                                  </Button>
                                  <Button
                                    size="xs"
                                    variant="ghost"
                                    w="100%"
                                    justifyContent="flex-start"
                                    px={3}
                                    onClick={() => {
                                      togglePinChatMessage(msg.id);
                                      setOpenMessageMenuId(null);
                                    }}
                                  >
                                    <Pin size={13} /> {msg.isPinned ? 'Unpin' : 'Pin in group'}
                                  </Button>
                                  {isMe && !msg.poll && msg.messageType !== 'voice' && (
                                    <Button
                                      size="xs"
                                      variant="ghost"
                                      w="100%"
                                      justifyContent="flex-start"
                                      px={3}
                                      onClick={() => {
                                        setEditingMessage(msg);
                                        setInputText(msg.message);
                                        setReplyingTo(null);
                                        setOpenMessageMenuId(null);
                                        textareaRef.current?.focus();
                                      }}
                                    >
                                      <Pencil size={13} /> Edit
                                    </Button>
                                  )}
                                  {msg.message && (
                                    <Button
                                      size="xs"
                                      variant="ghost"
                                      w="100%"
                                      justifyContent="flex-start"
                                      px={3}
                                      onClick={() => {
                                        handleCopyText(msg.message);
                                        setOpenMessageMenuId(null);
                                      }}
                                    >
                                      <Copy size={13} /> Copy text
                                    </Button>
                                  )}
                                  {isMe && (
                                    <Button
                                      size="xs"
                                      variant="ghost"
                                      w="100%"
                                      justifyContent="flex-start"
                                      px={3}
                                      onClick={() => {
                                        setInspectingMessageId(msg.id);
                                        setDrawerMode('message_info');
                                        setOpenMessageMenuId(null);
                                      }}
                                    >
                                      <Info size={13} /> Message info
                                    </Button>
                                  )}
                                  <Button
                                    size="xs"
                                    variant="ghost"
                                    w="100%"
                                    justifyContent="flex-start"
                                    px={3}
                                    onClick={() => {
                                      setSelectMode(true);
                                      setSelectedMsgIds([msg.id]);
                                      setOpenMessageMenuId(null);
                                    }}
                                  >
                                    <CheckSquare size={13} /> Select
                                  </Button>
                                  <Box borderTop="1px solid #f1f5f9" my={1} />
                                  <Button
                                    size="xs"
                                    variant="ghost"
                                    colorPalette="red"
                                    w="100%"
                                    justifyContent="flex-start"
                                    px={3}
                                    onClick={() => {
                                      deleteChatMessage(msg.id, false);
                                      setOpenMessageMenuId(null);
                                    }}
                                  >
                                    <Trash2 size={13} /> Delete for me
                                  </Button>
                                  {(isMe || activeRole === 'Super Admin') && (
                                    <Button
                                      size="xs"
                                      variant="ghost"
                                      colorPalette="red"
                                      w="100%"
                                      justifyContent="flex-start"
                                      px={3}
                                      onClick={() => {
                                        deleteChatMessage(msg.id, true);
                                        setOpenMessageMenuId(null);
                                      }}
                                    >
                                      <Trash2 size={13} /> Delete for everyone
                                    </Button>
                                  )}
                                </Box>
                              )}

                              {/* Message Bubble */}
                              <Box
                                px={3}
                                py={2}
                                bg={isMe ? '#d9fdd3' : '#ffffff'}
                                color="#0f172a"
                                borderRadius="12px"
                                borderTopRightRadius={isMe && !isGroupedWithPrev ? '3px' : '12px'}
                                borderTopLeftRadius={!isMe && !isGroupedWithPrev ? '3px' : '12px'}
                                boxShadow="0 1px 1px rgba(15, 23, 42, 0.08)"
                                border="1px solid"
                                borderColor={isMe ? '#bfe9b7' : 'rgba(15, 23, 42, 0.06)'}
                              >
                                {/* Sender Header */}
                                {!isMe && !isGroupedWithPrev && (
                                  <Flex align="center" gap={1.5} mb={1}>
                                    <Text
                                      as="button"
                                      fontSize="12px"
                                      fontWeight="bold"
                                      color={getSenderColor(msg.sender)}
                                      cursor="pointer"
                                      _hover={{ textDecoration: 'underline' }}
                                      onClick={(e: React.MouseEvent) => {
                                        e.stopPropagation();
                                        appendMentionTag(msg.sender);
                                      }}
                                    >
                                      {msg.sender}
                                    </Text>
                                    {msg.role && (
                                      <Text fontSize="10px" color="#64748b">
                                        · {msg.role}
                                      </Text>
                                    )}
                                  </Flex>
                                )}

                                {/* Quoted Reply Preview */}
                                {msg.replyTo && !msg.deletedForEveryone && (
                                  <Box
                                    mb={2}
                                    px={2.5}
                                    py={1.5}
                                    borderRadius="8px"
                                    bg={isMe ? 'rgba(0, 128, 105, 0.09)' : '#f1f5f9'}
                                    border="1px solid"
                                    borderColor={isMe ? 'rgba(0, 128, 105, 0.2)' : '#e2e8f0'}
                                    cursor="pointer"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const orig = groupMessages.find((m) => m.id === msg.replyTo?.id);
                                      if (orig) jumpToMessage(orig);
                                    }}
                                  >
                                    <Text fontSize="11px" fontWeight="bold" color={getSenderColor(msg.replyTo.sender)}>
                                      {msg.replyTo.sender}
                                    </Text>
                                    <Text fontSize="11px" color="#475569" lineClamp={2}>
                                      {msg.replyTo.message || msg.replyTo.attachmentName || 'Message'}
                                    </Text>
                                  </Box>
                                )}

                                {/* Deleted Placeholder */}
                                {msg.deletedForEveryone ? (
                                  <Text fontSize="xs" fontStyle="italic" color="#64748b">
                                    This message was deleted
                                  </Text>
                                ) : (
                                  <>
                                    {/* Voice Message */}
                                    {msg.messageType === 'voice' && (
                                      <VoiceMessagePlayer
                                        audioData={msg.attachmentData}
                                        durationSec={msg.voiceDuration}
                                        waveform={msg.voiceWaveform}
                                        isMe={isMe}
                                      />
                                    )}

                                    {/* Live Group Poll */}
                                    {msg.poll && (
                                      <Box minW="240px" maxW="320px" py={1}>
                                        <Flex align="center" gap={1.5} mb={1}>
                                          <BarChart3 size={14} color="#008069" />
                                          <Text fontSize="13px" fontWeight="bold" color="#0f172a">
                                            {msg.poll.question}
                                          </Text>
                                        </Flex>
                                        <Text fontSize="10px" color="#64748b" mb={2.5}>
                                          {msg.poll.allowMultiple ? 'Select one or more' : 'Select one'}
                                        </Text>
                                        <Stack gap={2}>
                                          {(() => {
                                            const totalVotes = msg.poll!.options.reduce((s, o) => s + o.votes.length, 0);
                                            return msg.poll!.options.map((opt) => {
                                              const hasVoted = opt.votes.includes(currentUserName);
                                              const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
                                              return (
                                                <Box
                                                  key={opt.id}
                                                  cursor="pointer"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    voteChatPoll(msg.id, opt.id);
                                                  }}
                                                >
                                                  <Flex justify="space-between" align="center" mb={1}>
                                                    <Flex align="center" gap={2} minW="0">
                                                      <Flex
                                                        w="16px"
                                                        h="16px"
                                                        borderRadius="full"
                                                        border="1.5px solid"
                                                        borderColor={hasVoted ? '#00a884' : '#94a3b8'}
                                                        bg={hasVoted ? '#00a884' : 'transparent'}
                                                        color="white"
                                                        align="center"
                                                        justify="center"
                                                        flexShrink={0}
                                                      >
                                                        {hasVoted && <Check size={10} />}
                                                      </Flex>
                                                      <Text fontSize="xs" fontWeight={hasVoted ? 'semibold' : 'normal'} color="#0f172a" truncate>
                                                        {opt.text}
                                                      </Text>
                                                    </Flex>
                                                    <Text fontSize="11px" color="#475569" fontWeight="semibold" ml={2} style={{ fontVariantNumeric: 'tabular-nums' }}>
                                                      {opt.votes.length}
                                                    </Text>
                                                  </Flex>
                                                  <Box h="6px" bg={isMe ? 'rgba(0, 128, 105, 0.14)' : '#e2e8f0'} borderRadius="full" overflow="hidden">
                                                    <Box
                                                      h="100%"
                                                      w={`${pct}%`}
                                                      bg="#00a884"
                                                      borderRadius="full"
                                                      transition="width 0.2s ease"
                                                    />
                                                  </Box>
                                                </Box>
                                              );
                                            });
                                          })()}
                                        </Stack>
                                      </Box>
                                    )}

                                    {/* Inline Image Preview */}
                                    {isImageAttachment(msg) && msg.attachmentData && (
                                      <Box
                                        mb={msg.message ? 2 : 0.5}
                                        borderRadius="8px"
                                        overflow="hidden"
                                        border="1px solid rgba(15, 23, 42, 0.08)"
                                        cursor="pointer"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setLightboxMessage(msg);
                                        }}
                                      >
                                        <img
                                          src={msg.attachmentData}
                                          alt={msg.attachmentName || 'Shared image'}
                                          referrerPolicy="no-referrer"
                                          style={{ maxWidth: '320px', maxHeight: '260px', width: '100%', objectFit: 'cover', display: 'block' }}
                                        />
                                      </Box>
                                    )}

                                    {/* Document Attachment Card */}
                                    {msg.attachmentName &&
                                      msg.messageType !== 'voice' &&
                                      !(isImageAttachment(msg) && msg.attachmentData) && (
                                        <Flex
                                          mb={msg.message ? 2 : 0.5}
                                          p={2.5}
                                          borderRadius="8px"
                                          bg={isMe ? 'rgba(0, 128, 105, 0.08)' : '#f8fafc'}
                                          border="1px solid"
                                          borderColor={isMe ? 'rgba(0, 128, 105, 0.18)' : '#e2e8f0'}
                                          align="center"
                                          justify="space-between"
                                          gap={3}
                                          minW="220px"
                                        >
                                          <Flex align="center" gap={2} minW="0">
                                            <Box color="#075e54" flexShrink={0}>
                                              {msg.attachmentName.toLowerCase().endsWith('.pdf') ? (
                                                <FileText size={18} />
                                              ) : isImageAttachment(msg) ? (
                                                <FileImage size={18} />
                                              ) : (
                                                <FileCode size={18} />
                                              )}
                                            </Box>
                                            <Box minW="0">
                                              <Text fontSize="xs" fontWeight="semibold" color="#0f172a" truncate>
                                                {msg.attachmentName}
                                              </Text>
                                              <Text fontSize="10px" color="#64748b">
                                                {msg.attachmentSize || 'Document'}
                                              </Text>
                                            </Box>
                                          </Flex>
                                          <Button
                                            size="xs"
                                            variant="outline"
                                            bg="white"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleDownloadAttachment(msg.attachmentName!, msg.attachmentData);
                                            }}
                                            aria-label={`Download ${msg.attachmentName}`}
                                          >
                                            <Download size={12} />
                                          </Button>
                                        </Flex>
                                      )}

                                    {/* Message Body Text */}
                                    {msg.message && !msg.poll && (
                                      <Text fontSize="13.5px" lineHeight="1.45" whiteSpace="pre-wrap" wordBreak="break-word">
                                        {renderFormattedMessageText(msg.message, showChatSearch ? chatSearchQuery : undefined)}
                                      </Text>
                                    )}
                                  </>
                                )}

                                {/* Footer Metadata: Pin, Star, Edited, Time, Ticks */}
                                <Flex justify="flex-end" align="center" gap={1} mt={1}>
                                  {msg.isPinned && <Pin size={10} color="#64748b" />}
                                  {isStarred && <Star size={10} fill="#eab308" color="#eab308" />}
                                  {msg.isEdited && !msg.deletedForEveryone && (
                                    <Text fontSize="10px" color="#64748b">Edited</Text>
                                  )}
                                  <Text fontSize="10px" color="#64748b" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                    {msg.timestamp}
                                  </Text>
                                  {isMe && !msg.deletedForEveryone && (
                                    <Box
                                      color={isReadByOthers ? '#53bdeb' : '#64748b'}
                                      title={isReadByOthers ? 'Read' : msg.status === 'delivered' ? 'Delivered' : 'Sent'}
                                    >
                                      {isReadByOthers || msg.status === 'delivered' ? (
                                        <CheckCheck size={14} />
                                      ) : (
                                        <Check size={14} />
                                      )}
                                    </Box>
                                  )}
                                </Flex>
                              </Box>

                              {/* Emoji Reactions Row */}
                              {reactionEntries.length > 0 && !msg.deletedForEveryone && (
                                <Flex
                                  flexWrap="wrap"
                                  gap={1}
                                  mt="-6px"
                                  px={1}
                                  justify={isMe ? 'flex-end' : 'flex-start'}
                                >
                                  {reactionEntries.map(([emoji, users]) => {
                                    const reactedByMe = users.includes(currentUserName);
                                    return (
                                      <Flex
                                        key={emoji}
                                        as="button"
                                        align="center"
                                        gap={1}
                                        px={1.5}
                                        py="1px"
                                        borderRadius="full"
                                        bg={reactedByMe ? '#dcfce7' : 'white'}
                                        border="1px solid"
                                        borderColor={reactedByMe ? '#86efac' : '#e2e8f0'}
                                        boxShadow="2xs"
                                        fontSize="11px"
                                        cursor="pointer"
                                        title={users.join(', ')}
                                        onClick={(e: React.MouseEvent) => {
                                          e.stopPropagation();
                                          toggleChatReaction(msg.id, emoji);
                                        }}
                                      >
                                        <span>{emoji}</span>
                                        {users.length > 1 && (
                                          <Text as="span" fontSize="10px" fontWeight="semibold" color="#334155">
                                            {users.length}
                                          </Text>
                                        )}
                                      </Flex>
                                    );
                                  })}
                                </Flex>
                              )}
                            </Box>
                          </Flex>
                        );
                      })}
                    </Stack>
                  ))}

                  {/* Live Typing Indicator */}
                  {typingUsers.length > 0 && (
                    <Flex justify="flex-start" pl="38px">
                      <Box bg="white" px={3.5} py={2} borderRadius="12px" border="1px solid #e2e8f0" boxShadow="2xs">
                        <Text fontSize="11px" color="#008069" fontWeight="medium">
                          {typingUsers.join(', ')} {typingUsers.length > 1 ? 'are' : 'is'} typing...
                        </Text>
                      </Box>
                    </Flex>
                  )}

                  <div ref={messagesEndRef} />
                </Stack>
              )}
            </Box>
          </Box>

          {/* Scroll-to-Bottom Button */}
          {showScrollBottom && (
            <Button
              position="absolute"
              right="22px"
              bottom="84px"
              zIndex={20}
              size="xs"
              w="36px"
              h="36px"
              borderRadius="full"
              bg="white"
              color="#334155"
              border="1px solid #e2e8f0"
              boxShadow="md"
              onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
              aria-label="Scroll to latest messages"
            >
              <ChevronDown size={18} />
            </Button>
          )}

          {/* Multi-Select Action Bar OR Group Composer */}
          {selectMode ? (
            <Flex align="center" justify="space-between" px={{ base: 3, md: 5 }} py={3} bg="#f0f2f5" borderTop="1px solid #e2e8f0">
              <Flex align="center" gap={2}>
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    setSelectMode(false);
                    setSelectedMsgIds([]);
                  }}
                >
                  <X size={16} />
                </Button>
                <Text fontSize="xs" fontWeight="semibold" color="#0f172a">
                  {selectedMsgIds.length} selected
                </Text>
              </Flex>

              <Flex gap={2}>
                <Button
                  size="xs"
                  variant="outline"
                  bg="white"
                  disabled={selectedMsgIds.length === 0}
                  onClick={() => {
                    selectedMsgIds.forEach((id) => toggleStarChatMessage(id));
                    setSelectMode(false);
                    setSelectedMsgIds([]);
                    flashNotice('Star status updated');
                  }}
                >
                  <Star size={13} /> Star
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  colorPalette="red"
                  bg="white"
                  disabled={selectedMsgIds.length === 0}
                  onClick={() => {
                    selectedMsgIds.forEach((id) => deleteChatMessage(id, false));
                    setSelectMode(false);
                    setSelectedMsgIds([]);
                    flashNotice('Selected messages deleted');
                  }}
                >
                  <Trash2 size={13} /> Delete
                </Button>
              </Flex>
            </Flex>
          ) : (
            <Box bg="#f0f2f5" borderTop="1px solid #e2e8f0" px={{ base: 3, md: 5 }} py={2.5} position="relative">
              <Box maxW="980px" mx="auto" w="100%" position="relative">
                {/* Reply Banner */}
                {replyingTo && (
                  <Flex
                    align="center"
                    justify="space-between"
                    bg="white"
                    px={3}
                    py={2}
                    mb={2}
                    borderRadius="10px"
                    border="1px solid #cbd5e1"
                  >
                    <Box minW="0" flex="1">
                      <Text fontSize="11px" fontWeight="bold" color={getSenderColor(replyingTo.sender)}>
                        Replying to {replyingTo.sender}
                      </Text>
                      <Text fontSize="xs" color="#475569" truncate>{replyingTo.message}</Text>
                    </Box>
                    <Box as="button" p={1} color="#64748b" cursor="pointer" onClick={() => setReplyingTo(null)}>
                      <X size={15} />
                    </Box>
                  </Flex>
                )}

                {/* Edit Message Banner */}
                {editingMessage && (
                  <Flex
                    align="center"
                    justify="space-between"
                    bg="#eff6ff"
                    px={3}
                    py={2}
                    mb={2}
                    borderRadius="10px"
                    border="1px solid #bfdbfe"
                  >
                    <Box minW="0" flex="1">
                      <Text fontSize="11px" fontWeight="bold" color="#1d4ed8">Editing message</Text>
                      <Text fontSize="xs" color="#475569" truncate>{editingMessage.message}</Text>
                    </Box>
                    <Box
                      as="button"
                      p={1}
                      color="#64748b"
                      cursor="pointer"
                      onClick={() => {
                        setEditingMessage(null);
                        setInputText('');
                      }}
                    >
                      <X size={15} />
                    </Box>
                  </Flex>
                )}

                {/* Staged Attachment Preview */}
                {pendingAttachment && (
                  <Flex
                    align="center"
                    justify="space-between"
                    bg="white"
                    px={3}
                    py={2}
                    mb={2}
                    borderRadius="10px"
                    border="1px solid #cbd5e1"
                    gap={3}
                  >
                    <Flex align="center" gap={2.5} minW="0">
                      {pendingAttachment.type.startsWith('image/') && pendingAttachment.data ? (
                        <img
                          src={pendingAttachment.data}
                          alt={pendingAttachment.name}
                          referrerPolicy="no-referrer"
                          style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '6px' }}
                        />
                      ) : (
                        <Flex w="36px" h="36px" borderRadius="8px" bg="#f1f5f9" align="center" justify="center" color="#075e54">
                          <FileText size={18} />
                        </Flex>
                      )}
                      <Box minW="0">
                        <Text fontSize="xs" fontWeight="semibold" color="#0f172a" truncate>{pendingAttachment.name}</Text>
                        <Text fontSize="10px" color="#64748b">{pendingAttachment.size} · Add an optional caption below</Text>
                      </Box>
                    </Flex>
                    <Box as="button" p={1} color="#64748b" cursor="pointer" onClick={() => setPendingAttachment(null)}>
                      <X size={15} />
                    </Box>
                  </Flex>
                )}

                {/* @Mention Autocomplete Popover */}
                {mentionCandidates.length > 0 && (
                  <Box
                    position="absolute"
                    bottom="58px"
                    left="0"
                    maxW="320px"
                    w="100%"
                    zIndex={40}
                    bg="white"
                    border="1px solid #e2e8f0"
                    borderRadius="12px"
                    boxShadow="lg"
                    p={1.5}
                  >
                    <Text fontSize="10px" fontWeight="semibold" color="#64748b" px={2} py={1}>
                      Mention group member
                    </Text>
                    {mentionCandidates.map((emp) => (
                      <Flex
                        key={emp.id}
                        align="center"
                        gap={2}
                        px={2}
                        py={1.5}
                        borderRadius="8px"
                        cursor="pointer"
                        _hover={{ bg: '#f0fdf4' }}
                        onClick={() => insertMention(emp.name)}
                      >
                        <Flex
                          w="24px"
                          h="24px"
                          borderRadius="full"
                          bg={getSenderColor(emp.name)}
                          color="white"
                          fontSize="9px"
                          fontWeight="bold"
                          align="center"
                          justify="center"
                        >
                          {getInitials(emp.name)}
                        </Flex>
                        <Box minW="0">
                          <Text fontSize="xs" fontWeight="semibold" color="#0f172a" truncate>{emp.name}</Text>
                          <Text fontSize="10px" color="#64748b" truncate>{emp.role || emp.department}</Text>
                        </Box>
                      </Flex>
                    ))}
                  </Box>
                )}

                {/* Emoji Picker Popover */}
                {showEmojiPicker && (
                  <Box
                    position="absolute"
                    bottom="58px"
                    left="0"
                    zIndex={45}
                    w="320px"
                    bg="white"
                    border="1px solid #e2e8f0"
                    borderRadius="12px"
                    boxShadow="xl"
                    p={3}
                  >
                    <Flex justify="space-between" align="center" mb={2}>
                      <Flex gap={1} overflowX="auto">
                        {EMOJI_CATEGORIES.map((cat, idx) => (
                          <Button
                            key={cat.label}
                            size="xs"
                            variant="ghost"
                            bg={emojiCategoryIdx === idx ? '#dcfce7' : 'transparent'}
                            color={emojiCategoryIdx === idx ? '#065f46' : '#64748b'}
                            px={2}
                            onClick={() => setEmojiCategoryIdx(idx)}
                          >
                            {cat.label.split(' ')[0]}
                          </Button>
                        ))}
                      </Flex>
                      <Box as="button" onClick={() => setShowEmojiPicker(false)} cursor="pointer" color="#64748b">
                        <X size={14} />
                      </Box>
                    </Flex>
                    <Flex flexWrap="wrap" gap={1}>
                      {EMOJI_CATEGORIES[emojiCategoryIdx].emojis.map((em) => (
                        <Button
                          key={em}
                          type="button"
                          variant="ghost"
                          minW="34px"
                          w="34px"
                          h="34px"
                          p={0}
                          fontSize="18px"
                          borderRadius="8px"
                          _hover={{ bg: '#f1f5f9' }}
                          onClick={() => {
                            handleInputChange(`${inputText}${em}`);
                            textareaRef.current?.focus();
                          }}
                        >
                          {em}
                        </Button>
                      ))}
                    </Flex>
                  </Box>
                )}

                {/* Attachment Menu Popover */}
                {showAttachMenu && (
                  <Box
                    position="absolute"
                    bottom="58px"
                    left="42px"
                    zIndex={45}
                    w="230px"
                    bg="white"
                    border="1px solid #e2e8f0"
                    borderRadius="12px"
                    boxShadow="xl"
                    p={1.5}
                  >
                    <Button
                      size="xs"
                      variant="ghost"
                      w="100%"
                      justifyContent="flex-start"
                      px={3}
                      py={2}
                      onClick={() => imageInputRef.current?.click()}
                    >
                      <ImageIcon size={15} color="#0284c7" /> Photos &amp; Site Images
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      w="100%"
                      justifyContent="flex-start"
                      px={3}
                      py={2}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <FileText size={15} color="#7c3aed" /> Document / Drawing / PDF
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      w="100%"
                      justifyContent="flex-start"
                      px={3}
                      py={2}
                      onClick={() => {
                        setShowAttachMenu(false);
                        setShowPollModal(true);
                      }}
                    >
                      <BarChart3 size={15} color="#00a884" /> Create Group Poll
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      w="100%"
                      justifyContent="flex-start"
                      px={3}
                      py={2}
                      onClick={() => {
                        setShowAttachMenu(false);
                        handleInputChange(
                          `${inputText}${inputText ? '\n' : ''}*Site Status Update*\nLocation: \nProgress: \nAction Needed: `
                        );
                        textareaRef.current?.focus();
                      }}
                    >
                      <ClipboardList size={15} color="#d97706" /> Site Update Template
                    </Button>
                  </Box>
                )}

                {/* Hidden File Inputs */}
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleFileSelected}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  style={{ display: 'none' }}
                  onChange={handleFileSelected}
                />

                {/* Voice Recorder OR Standard Message Input */}
                {isRecordingVoice ? (
                  <VoiceRecorderBar
                    onSendVoice={handleSendVoiceNote}
                    onCancel={() => setIsRecordingVoice(false)}
                  />
                ) : (
                  <form onSubmit={handleSendOrSave}>
                    <Flex align="flex-end" gap={2}>
                      <Button
                        size="sm"
                        variant="ghost"
                        color={showEmojiPicker ? '#008069' : '#54656f'}
                        type="button"
                        p={2}
                        borderRadius="full"
                        onClick={() => {
                          setShowEmojiPicker((v) => !v);
                          setShowAttachMenu(false);
                        }}
                        title="Emoji picker"
                        aria-label="Emoji picker"
                      >
                        <Smile size={19} />
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        color={showAttachMenu ? '#008069' : '#54656f'}
                        type="button"
                        p={2}
                        borderRadius="full"
                        onClick={() => {
                          setShowAttachMenu((v) => !v);
                          setShowEmojiPicker(false);
                        }}
                        title="Attach photo, document, or poll"
                        aria-label="Attach photo, document, or poll"
                      >
                        <Paperclip size={19} />
                      </Button>

                      <Textarea
                        ref={textareaRef}
                        rows={1}
                        minH="40px"
                        maxH="120px"
                        resize="none"
                        bg="white"
                        border="1px solid #e2e8f0"
                        borderRadius="12px"
                        px={3.5}
                        py={2}
                        fontSize="13.5px"
                        placeholder={
                          editingMessage
                            ? 'Edit your message...'
                            : 'Type a message to the group (@ to mention, Enter to send)'
                        }
                        value={inputText}
                        onChange={(e) => handleInputChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendOrSave();
                          }
                        }}
                        flex="1"
                      />

                      {inputText.trim() || pendingAttachment || editingMessage ? (
                        <Button
                          size="sm"
                          h="40px"
                          w="40px"
                          minW="40px"
                          borderRadius="full"
                          bg="#00a884"
                          color="white"
                          _hover={{ bg: '#008f72' }}
                          type="submit"
                          title={editingMessage ? 'Save edit' : 'Send message'}
                          aria-label={editingMessage ? 'Save edit' : 'Send message'}
                        >
                          {editingMessage ? <Check size={18} /> : <Send size={17} />}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          h="40px"
                          w="40px"
                          minW="40px"
                          borderRadius="full"
                          bg="#00a884"
                          color="white"
                          _hover={{ bg: '#008f72' }}
                          type="button"
                          onClick={() => {
                            setShowEmojiPicker(false);
                            setShowAttachMenu(false);
                            setIsRecordingVoice(true);
                          }}
                          title="Record voice note"
                          aria-label="Record voice note"
                        >
                          <Mic size={18} />
                        </Button>
                      )}
                    </Flex>
                  </form>
                )}
              </Box>
            </Box>
          )}
        </Flex>

        {/* ==================== RIGHT GROUP INFO / STARRED / MESSAGE INFO DRAWER ==================== */}
        {drawerMode && (
          <ChatInfoDrawer
            mode={drawerMode}
            onClose={() => setDrawerMode(null)}
            groupName={groupName}
            groupDescription={groupDescription}
            groupAvatarColor={groupAvatarColor}
            companyLogo={activeCompany?.logoPath}
            activeGroup={teamGroupRecord}
            canEditGroup={canEditGroup}
            channelMessages={groupMessages}
            starredMessages={starredMessages}
            inspectingMessage={inspectingMessage}
            employees={employees}
            currentUserName={currentUserName}
            onlineNames={onlineNames}
            isMuted={isMuted}
            onToggleMute={toggleMuteGroup}
            onExportChat={() => {
              exportChatTranscript(groupName, groupMessages);
              flashNotice('Group chat exported');
            }}
            onClearChat={() => {
              clearChannelMessages(TEAM_GROUP_CHANNEL_ID);
              flashNotice('Chat cleared for you');
            }}
            onUpdateGroup={(updates) => {
              updateChatGroup(TEAM_GROUP_CHANNEL_ID, updates);
              flashNotice('Group info updated');
            }}
            onMentionMember={(empName) => {
              appendMentionTag(empName);
              setDrawerMode(null);
            }}
            onJumpToMessage={(msg) => {
              jumpToMessage(msg);
              if (drawerMode === 'starred') setDrawerMode(null);
            }}
            onOpenImage={(msg) => setLightboxMessage(msg)}
            onDownloadAttachment={handleDownloadAttachment}
          />
        )}
      </Flex>

      {/* ==================== GROUP MODALS ==================== */}
      <CreatePollModal
        isOpen={showPollModal}
        onClose={() => setShowPollModal(false)}
        onCreatePoll={handleSendPoll}
      />

      <ImageLightboxModal
        message={lightboxMessage}
        onClose={() => setLightboxMessage(null)}
        onDownload={handleDownloadAttachment}
      />
    </Box>
  );
};
