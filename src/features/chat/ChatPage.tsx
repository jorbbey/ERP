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
import type { ChatGroup, ChatMessage, ChatPoll, ChatReplyRef, ChatUserPrefs } from '../../types';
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
  Forward,
  Star,
  Pin,
  Trash2,
  Pencil,
  Copy,
  MoreVertical,
  ChevronDown,
  ChevronUp,
  BellOff,
  Archive,
  BarChart3,
  Info,
  CheckSquare,
  Square,
  ArrowLeft,
  Plus,
  Image as ImageIcon,
  ClipboardList,
  CornerUpRight
} from 'lucide-react';
import {
  EMOJI_CATEGORIES,
  QUICK_REACTIONS,
  exportChatTranscript,
  getDirectChannelId,
  getInitials,
  getMessageDateLabel,
  getMessagePreviewText,
  getSenderColor,
  isImageAttachment,
  messageBelongsToDirectChat,
  renderFormattedMessageText
} from './chatUtils';
import { VoiceMessagePlayer, VoiceRecorderBar } from './components/VoiceMessagePlayer';
import {
  CreatePollModal,
  ForwardMessageModal,
  ImageLightboxModal,
  NewDirectChatModal,
  NewGroupModal
} from './components/ChatModals';
import { ChatInfoDrawer, DrawerMode } from './components/ChatInfoDrawer';

interface ConversationItem {
  id: string;
  kind: 'group' | 'direct';
  title: string;
  subtitle: string;
  avatarColor: string;
  group?: ChatGroup;
  directUserName?: string;
  lastMessage?: ChatMessage;
  lastActivityTime: number;
  unreadCount: number;
  isPinned: boolean;
  isMuted: boolean;
  isArchived: boolean;
  draftText: string;
  isOnline: boolean;
  typingUsers: string[];
}

export const ChatPage: React.FC = () => {
  const {
    chatMessages,
    chatGroups,
    onlineChatUsers,
    typingByChannel,
    chatRealtimeStatus,
    sendMessage,
    editChatMessage,
    deleteChatMessage,
    toggleChatReaction,
    toggleStarChatMessage,
    togglePinChatMessage,
    forwardChatMessages,
    voteChatPoll,
    clearChannelMessages,
    markChannelMessagesRead,
    createChatGroup,
    updateChatGroup,
    leaveChatGroup,
    broadcastTyping,
    setChatPresenceChannel,
    currentUserName,
    activeRole,
    activeCompany,
    employees,
    requisitions
  } = useERP();

  const userPrefsKey = `${activeCompany?.id || 1}_${currentUserName || 'user'}`;
  const [userPrefs, setUserPrefs] = useState<ChatUserPrefs>(() => erpStorage.getChatUserPrefs(userPrefsKey));

  // Active conversation state
  const [activeChatId, setActiveChatId] = useState<string>('general-operations');
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(false);

  // Sidebar search & filter
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'unread' | 'groups' | 'direct' | 'archived'>('all');
  const [openSidebarMenuId, setOpenSidebarMenuId] = useState<string | null>(null);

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

  // In-chat search
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [activeSearchMatchIdx, setActiveSearchMatchIdx] = useState(0);

  // Multi-select mode
  const [selectMode, setSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<number[]>([]);

  // Drawers & modals
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [inspectingMessageId, setInspectingMessageId] = useState<number | null>(null);
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [showNewDirectModal, setShowNewDirectModal] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [forwardMsgIds, setForwardMsgIds] = useState<number[]>([]);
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

  // Sync user prefs if user/company changes
  useEffect(() => {
    setUserPrefs(erpStorage.getChatUserPrefs(userPrefsKey));
  }, [userPrefsKey]);

  const updatePrefs = (updater: (prev: ChatUserPrefs) => ChatUserPrefs) => {
    setUserPrefs((prev) => {
      const next = updater(prev);
      erpStorage.saveChatUserPrefs(userPrefsKey, next);
      return next;
    });
  };

  // Show temporary subtle toast feedback
  const flashNotice = (msg: string) => {
    setCopiedToast(msg);
    setTimeout(() => setCopiedToast((prev) => (prev === msg ? null : prev)), 2400);
  };

  // Online user set from real presence
  const onlineNames = useMemo(
    () => new Set(onlineChatUsers.map((u) => u.name.toLowerCase())),
    [onlineChatUsers]
  );

  // Discover dynamic requisition group channels from messages/requisitions
  const allGroups = useMemo<ChatGroup[]>(() => {
    const existingIds = new Set(chatGroups.map((g) => g.id));
    const discoveredReqGroups: ChatGroup[] = [];

    requisitions.forEach((req) => {
      if (req.chatChannelId && !existingIds.has(req.chatChannelId)) {
        const hasMsgs = chatMessages.some((m) => m.channelId === req.chatChannelId);
        if (hasMsgs) {
          existingIds.add(req.chatChannelId);
          discoveredReqGroups.push({
            id: req.chatChannelId,
            companyId: activeCompany?.id,
            name: `${req.requisitionNo} · ${req.projectName}`,
            description: `Requisition approval thread (${req.status})`,
            type: 'group',
            members: [],
            admins: ['Super Admin'],
            avatarColor: '#0369a1',
            createdBy: req.requestedBy || 'Requisitions',
            createdAt: req.requisitionDate || '2026-01-01',
            isSystem: true
          });
        }
      }
    });

    return [...chatGroups, ...discoveredReqGroups];
  }, [chatGroups, requisitions, chatMessages, activeCompany?.id]);

  // Helper to fetch visible messages for any conversation ID
  const getMessagesForChat = (chatId: string, directUserName?: string): ChatMessage[] => {
    return chatMessages.filter((msg) => {
      if ((msg.deletedFor || []).includes(currentUserName)) return false;
      if (directUserName) {
        return messageBelongsToDirectChat(msg, currentUserName, directUserName);
      }
      const chan = msg.channelId || 'general-operations';
      return chan === chatId;
    });
  };

  // Build unified WhatsApp conversation list
  const conversations = useMemo<ConversationItem[]>(() => {
    const items: ConversationItem[] = [];

    // 1. Groups & channels
    allGroups.forEach((group) => {
      const msgs = getMessagesForChat(group.id);
      const lastMsg = msgs[msgs.length - 1];
      const lastReadId = userPrefs.lastReadByChannel[group.id] || 0;
      const computedUnread = msgs.filter(
        (m) => m.id > lastReadId && m.sender !== currentUserName && !m.isSelf && m.messageType !== 'system'
      ).length;
      const isManualUnread = userPrefs.manualUnread.includes(group.id);
      const lastActivityTime = lastMsg
        ? lastMsg.createdAtIso
          ? new Date(lastMsg.createdAtIso).getTime()
          : lastMsg.id
        : new Date(group.createdAt || '2026-01-01').getTime();

      items.push({
        id: group.id,
        kind: 'group',
        title: group.name,
        subtitle: group.description,
        avatarColor: group.avatarColor || '#00a884',
        group,
        lastMessage: lastMsg,
        lastActivityTime,
        unreadCount: Math.max(computedUnread, isManualUnread ? 1 : 0),
        isPinned: userPrefs.pinnedChats.includes(group.id),
        isMuted: userPrefs.mutedChats.includes(group.id),
        isArchived: userPrefs.archivedChats.includes(group.id),
        draftText: userPrefs.draftsByChannel[group.id] || '',
        isOnline: false,
        typingUsers: (typingByChannel[group.id] || []).filter((u) => u !== currentUserName)
      });
    });

    // 2. Direct messages with colleagues
    employees
      .filter((emp) => emp.name !== currentUserName)
      .forEach((emp) => {
        const dmId = getDirectChannelId(currentUserName, emp.name);
        const msgs = getMessagesForChat(dmId, emp.name);
        const lastMsg = msgs[msgs.length - 1];
        const lastReadId = userPrefs.lastReadByChannel[dmId] || 0;
        const computedUnread = msgs.filter(
          (m) => m.id > lastReadId && m.sender !== currentUserName && !m.isSelf
        ).length;
        const isManualUnread = userPrefs.manualUnread.includes(dmId);
        const lastActivityTime = lastMsg
          ? lastMsg.createdAtIso
            ? new Date(lastMsg.createdAtIso).getTime()
            : lastMsg.id
          : 0;

        items.push({
          id: dmId,
          kind: 'direct',
          title: emp.name,
          subtitle: `${emp.role || emp.position || 'Team'} · ${emp.department || ''}`,
          avatarColor: getSenderColor(emp.name),
          directUserName: emp.name,
          lastMessage: lastMsg,
          lastActivityTime,
          unreadCount: Math.max(computedUnread, isManualUnread ? 1 : 0),
          isPinned: userPrefs.pinnedChats.includes(dmId),
          isMuted: userPrefs.mutedChats.includes(dmId),
          isArchived: userPrefs.archivedChats.includes(dmId),
          draftText: userPrefs.draftsByChannel[dmId] || '',
          isOnline: onlineNames.has(emp.name.toLowerCase()),
          typingUsers: (typingByChannel[dmId] || []).filter((u) => u !== currentUserName)
        });
      });

    // WhatsApp sort: pinned first, then latest message time, then alphabetical
    return items.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      if (a.lastActivityTime !== b.lastActivityTime) return b.lastActivityTime - a.lastActivityTime;
      return a.title.localeCompare(b.title);
    });
  }, [allGroups, employees, chatMessages, userPrefs, currentUserName, onlineNames, typingByChannel]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeChatId) || conversations[0] || null,
    [conversations, activeChatId]
  );

  // Messages in the currently active conversation
  const activeMessages = useMemo(() => {
    if (!activeConversation) return [];
    return getMessagesForChat(activeConversation.id, activeConversation.directUserName);
  }, [activeConversation, chatMessages, currentUserName]);

  // Pinned message in active conversation
  const activePinnedMessage = useMemo(
    () => activeMessages.find((m) => m.isPinned && !m.deletedForEveryone) || null,
    [activeMessages]
  );

  // In-chat search matches
  const searchMatchIds = useMemo(() => {
    const q = chatSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return activeMessages
      .filter(
        (m) =>
          !m.deletedForEveryone &&
          (m.message.toLowerCase().includes(q) ||
            m.sender.toLowerCase().includes(q) ||
            (m.attachmentName || '').toLowerCase().includes(q) ||
            (m.poll?.question || '').toLowerCase().includes(q))
      )
      .map((m) => m.id);
  }, [activeMessages, chatSearchQuery]);

  // All starred messages across chats
  const allStarredMessages = useMemo(
    () =>
      chatMessages.filter(
        (m) =>
          !m.deletedForEveryone &&
          !(m.deletedFor || []).includes(currentUserName) &&
          (m.starredBy || []).includes(currentUserName)
      ),
    [chatMessages, currentUserName]
  );

  // Filter conversations for sidebar
  const filteredConversations = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (sidebarFilter === 'archived') {
        if (!conv.isArchived) return false;
      } else {
        if (conv.isArchived) return false;
      }

      if (sidebarFilter === 'unread' && conv.unreadCount === 0) return false;
      if (sidebarFilter === 'groups' && conv.kind !== 'group') return false;
      if (sidebarFilter === 'direct' && conv.kind !== 'direct') return false;

      if (q) {
        const titleMatch = conv.title.toLowerCase().includes(q);
        const subMatch = conv.subtitle.toLowerCase().includes(q);
        const lastMsgMatch = (conv.lastMessage?.message || '').toLowerCase().includes(q);
        return titleMatch || subMatch || lastMsgMatch;
      }
      return true;
    });
  }, [conversations, sidebarFilter, sidebarSearch]);

  const archivedCount = useMemo(() => conversations.filter((c) => c.isArchived).length, [conversations]);
  const totalUnreadChats = useMemo(
    () => conversations.filter((c) => !c.isArchived && c.unreadCount > 0).length,
    [conversations]
  );

  // Load saved draft when switching conversations & mark messages read
  useEffect(() => {
    if (!activeConversation) return;
    setInputText(userPrefs.draftsByChannel[activeConversation.id] || '');
    setReplyingTo(null);
    setEditingMessage(null);
    setSelectMode(false);
    setSelectedMsgIds([]);
    setShowChatSearch(false);
    setChatSearchQuery('');
    setOpenMessageMenuId(null);
    setReactionPickerMsgId(null);
    setChatPresenceChannel(activeConversation.id);
  }, [activeConversation?.id]);

  // Mark active conversation read whenever viewing new messages
  useEffect(() => {
    if (!activeConversation || activeMessages.length === 0) return;
    const latestId = activeMessages[activeMessages.length - 1].id;
    const prevReadId = userPrefs.lastReadByChannel[activeConversation.id] || 0;
    if (latestId > prevReadId || userPrefs.manualUnread.includes(activeConversation.id)) {
      updatePrefs((prev) => ({
        ...prev,
        lastReadByChannel: { ...prev.lastReadByChannel, [activeConversation.id]: latestId },
        manualUnread: prev.manualUnread.filter((id) => id !== activeConversation.id)
      }));
    }
    markChannelMessagesRead(activeConversation.id);
  }, [activeConversation?.id, activeMessages.length]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (!showScrollBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMessages.length, activeConversation?.id]);

  // Close floating popovers on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMessageMenuId(null);
        setReactionPickerMsgId(null);
        setOpenSidebarMenuId(null);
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

  // Scroll to & temporarily highlight a specific message (used by Reply quote click, Pinned banner, Search, Starred)
  const jumpToMessage = (msg: ChatMessage) => {
    const targetChannel = msg.channelId || 'general-operations';
    // Check if it belongs to a direct chat or group
    if (targetChannel.startsWith('dm:') || targetChannel.startsWith('dm-')) {
      const matchedConv = conversations.find(
        (c) =>
          c.id === targetChannel ||
          (c.directUserName && messageBelongsToDirectChat(msg, currentUserName, c.directUserName))
      );
      if (matchedConv && matchedConv.id !== activeChatId) {
        setActiveChatId(matchedConv.id);
        setMobileShowChat(true);
      }
    } else if (targetChannel !== activeChatId) {
      setActiveChatId(targetChannel);
      setMobileShowChat(true);
    }

    setTimeout(() => {
      const node = messageNodesRef.current[msg.id];
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightedMsgId(msg.id);
        setTimeout(() => setHighlightedMsgId((prev) => (prev === msg.id ? null : prev)), 1800);
      }
    }, 80);
  };

  // Navigate in-chat search matches
  const stepSearchMatch = (delta: number) => {
    if (searchMatchIds.length === 0) return;
    const nextIdx = (activeSearchMatchIdx + delta + searchMatchIds.length) % searchMatchIds.length;
    setActiveSearchMatchIdx(nextIdx);
    const targetMsg = activeMessages.find((m) => m.id === searchMatchIds[nextIdx]);
    if (targetMsg) jumpToMessage(targetMsg);
  };

  // Handle typing & draft auto-save + @mention detection
  const handleInputChange = (val: string) => {
    setInputText(val);
    if (activeConversation && !editingMessage) {
      updatePrefs((prev) => ({
        ...prev,
        draftsByChannel: { ...prev.draftsByChannel, [activeConversation.id]: val }
      }));

      // Emit real-time typing indicator
      if (val.trim().length > 0) {
        if (!isTypingActiveRef.current) {
          isTypingActiveRef.current = true;
          broadcastTyping(activeConversation.id, true);
        }
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => {
          isTypingActiveRef.current = false;
          broadcastTyping(activeConversation.id, false);
        }, 2500);
      } else if (isTypingActiveRef.current) {
        isTypingActiveRef.current = false;
        broadcastTyping(activeConversation.id, false);
      }
    }

    // Detect @mention at end of current text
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

  // File / Image upload handler
  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      flashNotice('File exceeds 5 MB limit for inline chat sharing.');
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

  // Send or Save Edit
  const handleSendOrSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeConversation) return;

    if (editingMessage) {
      if (!inputText.trim()) return;
      editChatMessage(editingMessage.id, inputText.trim());
      setEditingMessage(null);
      setInputText('');
      flashNotice('Message updated');
      return;
    }

    if (!inputText.trim() && !pendingAttachment) return;

    // Extract mentioned names
    const mentionedNames = employees
      .filter((emp) => inputText.includes(`@${emp.name}`))
      .map((emp) => emp.name);

    sendMessage(inputText.trim(), activeConversation.id, pendingAttachment || undefined, {
      replyTo: replyingTo,
      mentions: mentionedNames
    });

    setInputText('');
    setPendingAttachment(null);
    setReplyingTo(null);
    setMentionQuery(null);
    setShowEmojiPicker(false);

    // Clear draft & typing indicator
    updatePrefs((prev) => {
      const nextDrafts = { ...prev.draftsByChannel };
      delete nextDrafts[activeConversation.id];
      return { ...prev, draftsByChannel: nextDrafts };
    });
    if (isTypingActiveRef.current) {
      isTypingActiveRef.current = false;
      broadcastTyping(activeConversation.id, false);
    }
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
  };

  // Send Voice Note
  const handleSendVoiceNote = (payload: {
    dataUrl: string;
    durationSec: number;
    waveform: number[];
    sizeStr: string;
  }) => {
    if (!activeConversation) return;
    sendMessage(
      '',
      activeConversation.id,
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

  // Send Poll
  const handleSendPoll = (poll: ChatPoll) => {
    if (!activeConversation) return;
    sendMessage(`Poll: ${poll.question}`, activeConversation.id, undefined, {
      messageType: 'poll',
      poll
    });
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
  };

  // Download attachment safely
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
      `Construction ERP Team Chat Attachment: ${name}\nCompany: ${activeCompany?.name}\nExported: ${new Date().toLocaleString()}`;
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

  // Sidebar chat preference toggles
  const toggleChatPrefFlag = (listKey: 'pinnedChats' | 'mutedChats' | 'archivedChats' | 'manualUnread', chatId: string) => {
    updatePrefs((prev) => {
      const list = prev[listKey];
      const nextList = list.includes(chatId) ? list.filter((id) => id !== chatId) : [...list, chatId];
      return { ...prev, [listKey]: nextList };
    });
  };

  const openDirectChatWith = (empName: string) => {
    const dmId = getDirectChannelId(currentUserName, empName);
    setActiveChatId(dmId);
    setMobileShowChat(true);
    if (userPrefs.archivedChats.includes(dmId)) {
      toggleChatPrefFlag('archivedChats', dmId);
    }
    if (sidebarFilter === 'groups' || sidebarFilter === 'archived') {
      setSidebarFilter('all');
    }
  };

  const handleCopyText = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => flashNotice('Copied to clipboard')).catch(() => {});
    }
  };

  const toggleSelectMessage = (id: number) => {
    setSelectedMsgIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const activeDirectEmployee = activeConversation?.directUserName
    ? employees.find((e) => e.name === activeConversation.directUserName) || null
    : null;

  const inspectingMessage =
    inspectingMessageId !== null
      ? chatMessages.find((m) => m.id === inspectingMessageId) || null
      : null;

  // Group messages by date label for sticky WhatsApp date dividers
  const groupedMessages = useMemo(() => {
    const groups: Array<{ dateLabel: string; messages: ChatMessage[] }> = [];
    activeMessages.forEach((msg) => {
      const label = getMessageDateLabel(msg);
      const lastGroup = groups[groups.length - 1];
      if (!lastGroup || lastGroup.dateLabel !== label) {
        groups.push({ dateLabel: label, messages: [msg] });
      } else {
        lastGroup.messages.push(msg);
      }
    });
    return groups;
  }, [activeMessages]);

  // Subtle geometric WhatsApp-inspired wallpaper background
  const chatCanvasPattern =
    'radial-gradient(rgba(15, 23, 42, 0.045) 1px, transparent 1px), radial-gradient(rgba(0, 168, 132, 0.04) 1px, #efeae2 1px)';

  return (
    <Box h="calc(100vh - 96px)" px={{ base: 2, md: 5 }} py={{ base: 2, md: 4 }} display="flex" flexDirection="column">
      {/* Subtle toast feedback */}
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

      {/* Main WhatsApp Desktop Shell */}
      <Flex
        flex="1"
        minH="0"
        bg="white"
        border="1px solid #e2e8f0"
        borderRadius="14px"
        overflow="hidden"
        boxShadow="sm"
      >
        {/* ==================== LEFT CONVERSATION SIDEBAR ==================== */}
        <Box
          w={{ base: mobileShowChat ? '0px' : '100%', md: '330px', xl: '360px' }}
          display={{ base: mobileShowChat ? 'none' : 'flex', md: 'flex' }}
          flexDirection="column"
          bg="white"
          borderRight="1px solid #e2e8f0"
          flexShrink={0}
          minH="0"
        >
          {/* Sidebar Header */}
          <Flex align="center" justify="space-between" px={4} py={3} bg="#f0f2f5" borderBottom="1px solid #e2e8f0">
            <Flex align="center" gap={2.5} minW="0">
              <Flex
                w="36px"
                h="36px"
                borderRadius="full"
                bg="#075e54"
                color="white"
                fontSize="xs"
                fontWeight="bold"
                align="center"
                justify="center"
                flexShrink={0}
              >
                {getInitials(currentUserName)}
              </Flex>
              <Box minW="0">
                <Heading size="xs" color="#0f172a" truncate>Team Chat</Heading>
                <Text fontSize="11px" color="#64748b" truncate>
                  {onlineChatUsers.length} online · {chatRealtimeStatus === 'connected' ? 'Live sync' : 'Workspace sync'}
                </Text>
              </Box>
            </Flex>

            <Flex align="center" gap={1}>
              <Button
                size="xs"
                variant="ghost"
                color="#334155"
                p={1.5}
                title="Starred messages"
                aria-label="Starred messages"
                onClick={() => setDrawerMode((prev) => (prev === 'starred' ? null : 'starred'))}
              >
                <Star size={16} />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                color="#334155"
                p={1.5}
                title="Create new team group"
                aria-label="Create new team group"
                onClick={() => setShowNewGroupModal(true)}
              >
                <Users size={16} />
              </Button>
              <Button
                size="xs"
                variant="ghost"
                color="#075e54"
                p={1.5}
                title="Start new direct chat"
                aria-label="Start new direct chat"
                onClick={() => setShowNewDirectModal(true)}
              >
                <Plus size={18} />
              </Button>
            </Flex>
          </Flex>

          {/* Search Bar & Filter Tabs */}
          <Box px={3} py={2.5} borderBottom="1px solid #f1f5f9">
            <Flex align="center" gap={2} px={3} py={1.5} bg="#f0f2f5" borderRadius="10px">
              <Search size={14} color="#64748b" />
              <Input
                size="xs"
                variant="flushed"
                border="none"
                placeholder="Search or start new chat"
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
                fontSize="xs"
              />
              {sidebarSearch && (
                <Box as="button" onClick={() => setSidebarSearch('')} cursor="pointer" color="#64748b">
                  <X size={13} />
                </Box>
              )}
            </Flex>

            <Flex gap={1} mt={2} overflowX="auto">
              {([
                { id: 'all', label: 'All' },
                { id: 'unread', label: totalUnreadChats > 0 ? `Unread (${totalUnreadChats})` : 'Unread' },
                { id: 'groups', label: 'Groups' },
                { id: 'direct', label: 'Direct' },
                ...(archivedCount > 0 ? [{ id: 'archived', label: `Archived (${archivedCount})` }] : [])
              ] as Array<{ id: typeof sidebarFilter; label: string }>).map((tab) => (
                <Button
                  key={tab.id}
                  size="xs"
                  h="26px"
                  px={2.5}
                  borderRadius="8px"
                  variant="ghost"
                  bg={sidebarFilter === tab.id ? '#d9fdd3' : '#f1f5f9'}
                  color={sidebarFilter === tab.id ? '#065f46' : '#475569'}
                  fontWeight={sidebarFilter === tab.id ? 'semibold' : 'medium'}
                  whiteSpace="nowrap"
                  flexShrink={0}
                  onClick={() => setSidebarFilter(tab.id)}
                >
                  {tab.label}
                </Button>
              ))}
            </Flex>
          </Box>

          {/* Conversations List */}
          <Box flex="1" overflowY="auto">
            {filteredConversations.length === 0 ? (
              <Box textAlign="center" py={12} px={4} color="#94a3b8">
                <MessageSquare size={28} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                <Text fontSize="xs" fontWeight="medium">No conversations found</Text>
                <Button
                  size="xs"
                  mt={3}
                  bg="#00a884"
                  color="white"
                  onClick={() => {
                    setSidebarSearch('');
                    setSidebarFilter('all');
                  }}
                >
                  Show All Chats
                </Button>
              </Box>
            ) : (
              filteredConversations.map((conv) => {
                const isActive = activeConversation?.id === conv.id;
                const isLastMsgSelf =
                  conv.lastMessage && (conv.lastMessage.sender === currentUserName || conv.lastMessage.isSelf);
                const isMenuOpen = openSidebarMenuId === conv.id;

                return (
                  <Box key={conv.id} position="relative">
                    <Flex
                      align="center"
                      gap={3}
                      px={3.5}
                      py={2.5}
                      cursor="pointer"
                      bg={isActive ? '#f0f2f5' : 'white'}
                      _hover={{ bg: isActive ? '#f0f2f5' : '#f8fafc' }}
                      borderBottom="1px solid #f1f5f9"
                      onClick={() => {
                        setActiveChatId(conv.id);
                        setMobileShowChat(true);
                        setOpenSidebarMenuId(null);
                      }}
                    >
                      {/* Avatar */}
                      <Box position="relative" flexShrink={0}>
                        <Flex
                          w="44px"
                          h="44px"
                          borderRadius="full"
                          bg={conv.avatarColor}
                          color="white"
                          fontSize="xs"
                          fontWeight="bold"
                          align="center"
                          justify="center"
                        >
                          {conv.kind === 'group' ? <Users size={18} /> : getInitials(conv.title)}
                        </Flex>
                        {conv.kind === 'direct' && conv.isOnline && (
                          <Box
                            position="absolute"
                            bottom="1px"
                            right="1px"
                            w="11px"
                            h="11px"
                            borderRadius="full"
                            bg="#22c55e"
                            border="2px solid white"
                            title="Online now"
                          />
                        )}
                      </Box>

                      {/* Main info */}
                      <Box flex="1" minW="0">
                        <Flex justify="space-between" align="center" gap={2}>
                          <Text fontSize="13px" fontWeight="semibold" color="#0f172a" truncate>
                            {conv.title}
                          </Text>
                          <Text
                            fontSize="11px"
                            color={conv.unreadCount > 0 ? '#00a884' : '#64748b'}
                            fontWeight={conv.unreadCount > 0 ? 'semibold' : 'normal'}
                            flexShrink={0}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                          >
                            {conv.lastMessage?.timestamp || ''}
                          </Text>
                        </Flex>

                        <Flex justify="space-between" align="center" gap={2} mt={0.5}>
                          <Flex align="center" gap={1} minW="0" flex="1">
                            {conv.typingUsers.length > 0 ? (
                              <Text fontSize="12px" color="#00a884" fontWeight="medium" truncate>
                                {conv.typingUsers.join(', ')} typing...
                              </Text>
                            ) : conv.draftText ? (
                              <Text fontSize="12px" color="#475569" truncate>
                                <Text as="span" color="#dc2626" fontWeight="semibold">Draft: </Text>
                                {conv.draftText}
                              </Text>
                            ) : (
                              <>
                                {isLastMsgSelf && conv.lastMessage && !conv.lastMessage.deletedForEveryone && (
                                  <Box flexShrink={0} color={(conv.lastMessage.readBy?.length || 0) > 0 ? '#53bdeb' : '#64748b'}>
                                    {(conv.lastMessage.readBy?.length || 0) > 0 || conv.lastMessage.status === 'delivered' ? (
                                      <CheckCheck size={14} />
                                    ) : (
                                      <Check size={14} />
                                    )}
                                  </Box>
                                )}
                                <Text fontSize="12px" color="#64748b" truncate>
                                  {conv.lastMessage
                                    ? conv.kind === 'group' && !isLastMsgSelf && conv.lastMessage.messageType !== 'system'
                                      ? `${conv.lastMessage.sender.split(' ')[0]}: ${getMessagePreviewText(conv.lastMessage)}`
                                      : getMessagePreviewText(conv.lastMessage)
                                    : conv.subtitle}
                                </Text>
                              </>
                            )}
                          </Flex>

                          <Flex align="center" gap={1.5} flexShrink={0}>
                            {conv.isMuted && <BellOff size={12} color="#94a3b8" />}
                            {conv.isPinned && <Pin size={12} color="#64748b" />}
                            {conv.unreadCount > 0 && (
                              <Flex
                                minW="19px"
                                h="19px"
                                px={1}
                                borderRadius="full"
                                bg={conv.isMuted ? '#94a3b8' : '#00a884'}
                                color="white"
                                fontSize="10px"
                                fontWeight="bold"
                                align="center"
                                justify="center"
                                style={{ fontVariantNumeric: 'tabular-nums' }}
                              >
                                {conv.unreadCount}
                              </Flex>
                            )}
                            <Box
                              as="button"
                              p={0.5}
                              borderRadius="md"
                              color="#94a3b8"
                              _hover={{ bg: '#e2e8f0', color: '#0f172a' }}
                              onClick={(e: React.MouseEvent) => {
                                e.stopPropagation();
                                setOpenSidebarMenuId(isMenuOpen ? null : conv.id);
                              }}
                              aria-label="Conversation options"
                            >
                              <ChevronDown size={14} />
                            </Box>
                          </Flex>
                        </Flex>
                      </Box>
                    </Flex>

                    {/* Conversation Quick Context Menu */}
                    {isMenuOpen && (
                      <Box
                        position="absolute"
                        right="12px"
                        top="54px"
                        zIndex={40}
                        bg="white"
                        border="1px solid #e2e8f0"
                        borderRadius="10px"
                        boxShadow="lg"
                        py={1}
                        w="175px"
                      >
                        <Button
                          size="xs"
                          variant="ghost"
                          w="100%"
                          justifyContent="flex-start"
                          px={3}
                          onClick={() => {
                            toggleChatPrefFlag('pinnedChats', conv.id);
                            setOpenSidebarMenuId(null);
                          }}
                        >
                          <Pin size={13} /> {conv.isPinned ? 'Unpin chat' : 'Pin chat'}
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          w="100%"
                          justifyContent="flex-start"
                          px={3}
                          onClick={() => {
                            toggleChatPrefFlag('mutedChats', conv.id);
                            setOpenSidebarMenuId(null);
                          }}
                        >
                          <BellOff size={13} /> {conv.isMuted ? 'Unmute notifications' : 'Mute notifications'}
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          w="100%"
                          justifyContent="flex-start"
                          px={3}
                          onClick={() => {
                            toggleChatPrefFlag('manualUnread', conv.id);
                            setOpenSidebarMenuId(null);
                          }}
                        >
                          <MessageSquare size={13} /> {conv.unreadCount > 0 ? 'Mark as read' : 'Mark as unread'}
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          w="100%"
                          justifyContent="flex-start"
                          px={3}
                          onClick={() => {
                            toggleChatPrefFlag('archivedChats', conv.id);
                            setOpenSidebarMenuId(null);
                          }}
                        >
                          <Archive size={13} /> {conv.isArchived ? 'Unarchive chat' : 'Archive chat'}
                        </Button>
                      </Box>
                    )}
                  </Box>
                );
              })
            )}
          </Box>
        </Box>

        {/* ==================== CENTER CONVERSATION STAGE ==================== */}
        {activeConversation ? (
          <Flex
            flex="1"
            direction="column"
            minW="0"
            minH="0"
            display={{ base: mobileShowChat ? 'flex' : 'none', md: 'flex' }}
            position="relative"
          >
            {/* Conversation Header */}
            <Flex
              align="center"
              justify="space-between"
              px={4}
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
              >
                <Box
                  as="button"
                  display={{ base: 'flex', md: 'none' }}
                  p={1}
                  color="#334155"
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                    setMobileShowChat(false);
                  }}
                  aria-label="Back to chats"
                >
                  <ArrowLeft size={18} />
                </Box>

                <Box position="relative" flexShrink={0}>
                  <Flex
                    w="38px"
                    h="38px"
                    borderRadius="full"
                    bg={activeConversation.avatarColor}
                    color="white"
                    fontSize="xs"
                    fontWeight="bold"
                    align="center"
                    justify="center"
                  >
                    {activeConversation.kind === 'group' ? <Users size={17} /> : getInitials(activeConversation.title)}
                  </Flex>
                  {activeConversation.kind === 'direct' && activeConversation.isOnline && (
                    <Box
                      position="absolute"
                      bottom="0"
                      right="0"
                      w="10px"
                      h="10px"
                      borderRadius="full"
                      bg="#22c55e"
                      border="2px solid #f0f2f5"
                    />
                  )}
                </Box>

                <Box minW="0">
                  <Flex align="center" gap={1.5}>
                    <Heading size="xs" color="#0f172a" truncate>{activeConversation.title}</Heading>
                    {activeConversation.isMuted && <BellOff size={12} color="#64748b" />}
                  </Flex>
                  <Text fontSize="11px" color={activeConversation.typingUsers.length > 0 ? '#00a884' : '#64748b'} truncate>
                    {activeConversation.typingUsers.length > 0
                      ? `${activeConversation.typingUsers.join(', ')} is typing...`
                      : activeConversation.kind === 'direct'
                      ? activeConversation.isOnline
                        ? `Online · ${activeConversation.subtitle}`
                        : activeConversation.subtitle
                      : activeConversation.group?.members && activeConversation.group.members.length > 0
                      ? `${activeConversation.group.members.length} participants · ${activeConversation.group.members.slice(0, 3).join(', ')}`
                      : activeConversation.subtitle}
                  </Text>
                </Box>
              </Flex>

              <Flex align="center" gap={1} position="relative" flexShrink={0}>
                <Button
                  size="xs"
                  variant="ghost"
                  color={showChatSearch ? '#00a884' : '#475569'}
                  bg={showChatSearch ? '#dcfce7' : 'transparent'}
                  p={1.5}
                  title="Search in conversation"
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
                  color={drawerMode === 'info' ? '#00a884' : '#475569'}
                  bg={drawerMode === 'info' ? '#dcfce7' : 'transparent'}
                  p={1.5}
                  title={activeConversation.kind === 'group' ? 'Group info' : 'Contact info'}
                  onClick={() => setDrawerMode((prev) => (prev === 'info' ? null : 'info'))}
                >
                  <Info size={16} />
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  color="#475569"
                  p={1.5}
                  title="More options"
                  onClick={() => setShowHeaderMenu((v) => !v)}
                >
                  <MoreVertical size={16} />
                </Button>

                {showHeaderMenu && (
                  <Box
                    position="absolute"
                    right="0"
                    top="36px"
                    zIndex={50}
                    bg="white"
                    border="1px solid #e2e8f0"
                    borderRadius="10px"
                    boxShadow="lg"
                    py={1}
                    w="195px"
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
                      <Info size={13} /> {activeConversation.kind === 'group' ? 'Group info' : 'Contact info'}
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
                        toggleChatPrefFlag('mutedChats', activeConversation.id);
                        setShowHeaderMenu(false);
                      }}
                    >
                      <BellOff size={13} /> {activeConversation.isMuted ? 'Unmute chat' : 'Mute notifications'}
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      w="100%"
                      justifyContent="flex-start"
                      px={3}
                      onClick={() => {
                        exportChatTranscript(activeConversation.title, activeMessages);
                        setShowHeaderMenu(false);
                        flashNotice('Chat transcript exported');
                      }}
                    >
                      <Download size={13} /> Export chat (.txt)
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      colorPalette="red"
                      w="100%"
                      justifyContent="flex-start"
                      px={3}
                      onClick={() => {
                        clearChannelMessages(activeConversation.id);
                        setShowHeaderMenu(false);
                        flashNotice('Chat cleared for you');
                      }}
                    >
                      <Trash2 size={13} /> Clear chat
                    </Button>
                  </Box>
                )}
              </Flex>
            </Flex>

            {/* In-Chat Search Bar */}
            {showChatSearch && (
              <Flex align="center" gap={2} px={4} py={2} bg="white" borderBottom="1px solid #e2e8f0">
                <Search size={14} color="#64748b" />
                <Input
                  size="xs"
                  placeholder="Search messages in this chat..."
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

            {/* Pinned Message Banner */}
            {activePinnedMessage && (
              <Flex
                align="center"
                justify="space-between"
                gap={3}
                px={4}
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
                >
                  <X size={14} />
                </Button>
              </Flex>
            )}

            {/* Messages Stream Canvas */}
            <Box
              ref={messagesContainerRef}
              flex="1"
              overflowY="auto"
              px={{ base: 3, md: 6 }}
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
              {activeMessages.length === 0 ? (
                <Flex direction="column" align="center" justify="center" h="100%" textAlign="center" py={12}>
                  <Box bg="rgba(255, 255, 255, 0.9)" px={5} py={4} borderRadius="12px" border="1px solid #e2e8f0" maxW="380px">
                    <MessageSquare size={26} color="#00a884" style={{ margin: '0 auto 8px' }} />
                    <Text fontSize="xs" fontWeight="semibold" color="#0f172a">
                      Start chatting in {activeConversation.title}
                    </Text>
                    <Text fontSize="11px" color="#64748b" mt={1}>
                      Send text, *formatted* notes, photos, engineering PDFs, voice notes, or live polls. Messages sync in real time across your workspace.
                    </Text>
                  </Box>
                </Flex>
              ) : (
                <Stack gap={3}>
                  {groupedMessages.map((group) => (
                    <Stack key={group.dateLabel} gap={2}>
                      {/* Sticky Date Divider */}
                      <Flex justify="center" my={1} position="sticky" top="0" zIndex={5}>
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
                              <Box bg="rgba(255, 255, 255, 0.85)" px={3} py={1} borderRadius="8px" border="1px solid #e2e8f0">
                                <Text fontSize="11px" color="#475569">{msg.message}</Text>
                              </Box>
                            </Flex>
                          );
                        }

                        const isMe = msg.sender === currentUserName || Boolean(msg.isSelf);
                        const prevMsg = idx > 0 ? group.messages[idx - 1] : null;
                        const isGroupedWithPrev = prevMsg && prevMsg.sender === msg.sender && prevMsg.messageType !== 'system';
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
                            align="center"
                            justify={isMe ? 'flex-end' : 'flex-start'}
                            gap={2}
                            px={1}
                            py={0.5}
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

                            <Box
                              position="relative"
                              maxW={{ base: '88%', sm: '72%', xl: '62%' }}
                              minW="120px"
                            >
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

                              {/* Full Message Context Menu */}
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
                                      setForwardMsgIds([msg.id]);
                                      setOpenMessageMenuId(null);
                                    }}
                                  >
                                    <Forward size={13} /> Forward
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
                                    <Pin size={13} /> {msg.isPinned ? 'Unpin' : 'Pin message'}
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
                                {/* Sender Header in Group Chats */}
                                {!isMe && activeConversation.kind === 'group' && !isGroupedWithPrev && (
                                  <Flex align="center" gap={1.5} mb={1}>
                                    <Text fontSize="12px" fontWeight="bold" color={getSenderColor(msg.sender)}>
                                      {msg.sender}
                                    </Text>
                                    <Text fontSize="10px" color="#64748b">
                                      · {msg.role}
                                    </Text>
                                  </Flex>
                                )}

                                {/* Forwarded Indicator */}
                                {msg.isForwarded && !msg.deletedForEveryone && (
                                  <Flex align="center" gap={1} mb={1} color="#64748b">
                                    <CornerUpRight size={11} />
                                    <Text fontSize="10px" fontStyle="italic">
                                      Forwarded{msg.forwardedFrom ? ` from ${msg.forwardedFrom}` : ''}
                                    </Text>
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
                                      const orig = activeMessages.find((m) => m.id === msg.replyTo?.id);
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
                                    {/* Voice Message Content */}
                                    {msg.messageType === 'voice' && (
                                      <VoiceMessagePlayer
                                        audioData={msg.attachmentData}
                                        durationSec={msg.voiceDuration}
                                        waveform={msg.voiceWaveform}
                                        isMe={isMe}
                                      />
                                    )}

                                    {/* Poll Content */}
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

                                    {/* Inline Image Attachment Preview */}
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
                                          style={{ maxWidth: '300px', maxHeight: '260px', width: '100%', objectFit: 'cover', display: 'block' }}
                                        />
                                      </Box>
                                    )}

                                    {/* Document / File Attachment Card */}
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
                                          >
                                            <Download size={12} />
                                          </Button>
                                        </Flex>
                                      )}

                                    {/* Message Body Text (Formatted) */}
                                    {msg.message && !msg.poll && (
                                      <Text fontSize="13px" lineHeight="1.45" whiteSpace="pre-wrap" wordBreak="break-word">
                                        {renderFormattedMessageText(msg.message, showChatSearch ? chatSearchQuery : undefined)}
                                      </Text>
                                    )}
                                  </>
                                )}

                                {/* Footer Metadata: Star, Edited, Timestamp, Delivery/Read Ticks */}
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
                                    <Box color={isReadByOthers ? '#53bdeb' : '#64748b'} title={isReadByOthers ? 'Read' : msg.status === 'delivered' ? 'Delivered' : 'Sent'}>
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

                  {/* Live Typing Indicator Bubble */}
                  {activeConversation.typingUsers.length > 0 && (
                    <Flex justify="flex-start" px={1}>
                      <Box bg="white" px={3.5} py={2} borderRadius="12px" border="1px solid #e2e8f0" boxShadow="2xs">
                        <Text fontSize="11px" color="#00a884" fontWeight="medium">
                          {activeConversation.typingUsers.join(', ')} {activeConversation.typingUsers.length > 1 ? 'are' : 'is'} typing...
                        </Text>
                      </Box>
                    </Flex>
                  )}

                  <div ref={messagesEndRef} />
                </Stack>
              )}
            </Box>

            {/* Scroll-to-Bottom Floating Button */}
            {showScrollBottom && (
              <Button
                position="absolute"
                right="20px"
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

            {/* Multi-Select Bottom Bar */}
            {selectMode ? (
              <Flex align="center" justify="space-between" px={4} py={3} bg="#f0f2f5" borderTop="1px solid #e2e8f0">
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
                    bg="#00a884"
                    color="white"
                    disabled={selectedMsgIds.length === 0}
                    onClick={() => setForwardMsgIds(selectedMsgIds)}
                  >
                    <Forward size={13} /> Forward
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
              /* ==================== BOTTOM COMPOSER ==================== */
              <Box bg="#f0f2f5" borderTop="1px solid #e2e8f0" px={3.5} py={2.5} position="relative">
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
                    bottom="70px"
                    left="16px"
                    right="16px"
                    maxW="320px"
                    zIndex={40}
                    bg="white"
                    border="1px solid #e2e8f0"
                    borderRadius="12px"
                    boxShadow="lg"
                    p={1.5}
                  >
                    <Text fontSize="10px" fontWeight="semibold" color="#64748b" px={2} py={1}>
                      Mention colleague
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
                    bottom="68px"
                    left="12px"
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
                    bottom="68px"
                    left="54px"
                    zIndex={45}
                    w="220px"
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
                      <BarChart3 size={15} color="#00a884" /> Create Poll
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
                        color={showEmojiPicker ? '#00a884' : '#54656f'}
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
                        color={showAttachMenu ? '#00a884' : '#54656f'}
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
                        fontSize="13px"
                        placeholder={
                          editingMessage
                            ? 'Edit your message...'
                            : `Type a message (Enter to send, Shift+Enter new line, @ to mention)`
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
            )}
          </Flex>
        ) : (
          <Flex flex="1" align="center" justify="center" bg="#f0f2f5">
            <Text fontSize="sm" color="#64748b">Select a conversation to start chatting.</Text>
          </Flex>
        )}

        {/* ==================== RIGHT CONTEXTUAL INFO DRAWER ==================== */}
        {drawerMode && activeConversation && (
          <ChatInfoDrawer
            mode={drawerMode}
            onClose={() => setDrawerMode(null)}
            activeTitle={activeConversation.title}
            activeSubtitle={activeConversation.subtitle}
            activeAvatarColor={activeConversation.avatarColor}
            activeGroup={activeConversation.group || null}
            activeDirectEmployee={activeDirectEmployee}
            channelMessages={activeMessages}
            allStarredMessages={allStarredMessages}
            inspectingMessage={inspectingMessage}
            employees={employees}
            currentUserName={currentUserName}
            onlineNames={onlineNames}
            isMuted={activeConversation.isMuted}
            isPinned={activeConversation.isPinned}
            isArchived={activeConversation.isArchived}
            onToggleMute={() => toggleChatPrefFlag('mutedChats', activeConversation.id)}
            onTogglePin={() => toggleChatPrefFlag('pinnedChats', activeConversation.id)}
            onToggleArchive={() => toggleChatPrefFlag('archivedChats', activeConversation.id)}
            onExportChat={() => {
              exportChatTranscript(activeConversation.title, activeMessages);
              flashNotice('Chat transcript exported');
            }}
            onClearChat={() => {
              clearChannelMessages(activeConversation.id);
              flashNotice('Chat cleared for you');
            }}
            onUpdateGroup={(updates) => {
              if (activeConversation.group) {
                updateChatGroup(activeConversation.group.id, updates);
                flashNotice('Group updated');
              }
            }}
            onLeaveGroup={() => {
              if (activeConversation.group && !activeConversation.group.isSystem) {
                leaveChatGroup(activeConversation.group.id);
                setDrawerMode(null);
                setActiveChatId('general-operations');
                flashNotice(`Left ${activeConversation.group.name}`);
              }
            }}
            onStartDirectChat={(empName) => {
              openDirectChatWith(empName);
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

      {/* ==================== MODALS ==================== */}
      <NewGroupModal
        isOpen={showNewGroupModal}
        onClose={() => setShowNewGroupModal(false)}
        employees={employees}
        currentUserName={currentUserName}
        onCreateGroup={(data) => {
          const created = createChatGroup(data);
          setActiveChatId(created.id);
          setMobileShowChat(true);
          setSidebarFilter('all');
          flashNotice(`Group "${created.name}" created`);
        }}
      />

      <NewDirectChatModal
        isOpen={showNewDirectModal}
        onClose={() => setShowNewDirectModal(false)}
        employees={employees}
        currentUserName={currentUserName}
        onlineNames={onlineNames}
        onSelectEmployee={(empName) => openDirectChatWith(empName)}
        onOpenNewGroup={() => setShowNewGroupModal(true)}
      />

      <CreatePollModal
        isOpen={showPollModal}
        onClose={() => setShowPollModal(false)}
        onCreatePoll={handleSendPoll}
      />

      <ForwardMessageModal
        isOpen={forwardMsgIds.length > 0}
        onClose={() => setForwardMsgIds([])}
        messageCount={forwardMsgIds.length}
        groups={allGroups}
        employees={employees}
        currentUserName={currentUserName}
        getDmId={(otherName) => getDirectChannelId(currentUserName, otherName)}
        onForward={(targetIds) => {
          forwardChatMessages(forwardMsgIds, targetIds);
          setForwardMsgIds([]);
          setSelectMode(false);
          setSelectedMsgIds([]);
          flashNotice(`Forwarded to ${targetIds.length} chat(s)`);
        }}
      />

      <ImageLightboxModal
        message={lightboxMessage}
        onClose={() => setLightboxMessage(null)}
        onDownload={handleDownloadAttachment}
      />
    </Box>
  );
};
