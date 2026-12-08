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
import type { ChatGroup, ChatMessage, ChatPoll, ChatReplyRef, ChatUserPrefs, Employee } from '../../types';
import {
  MessageSquare,
  MessageSquarePlus,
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
  Forward,
  MoreVertical,
  ChevronDown,
  ChevronUp,
  BellOff,
  BarChart3,
  Info,
  CheckSquare,
  Square,
  Image as ImageIcon,
  Phone,
  Video,
  Archive,
  ArrowLeft,
  PanelRight,
  Plus
} from 'lucide-react';
import {
  EMOJI_CATEGORIES,
  QUICK_REACTIONS,
  exportChatTranscript,
  formatDuration,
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
import { ActiveCallSession, CallOverlayModal } from './components/CallOverlayModal';

const COMPANY_GROUP_ID = 'general-operations';

interface ConversationItem {
  id: string;
  kind: 'group' | 'dm';
  title: string;
  subtitle: string;
  avatarColor: string;
  group?: ChatGroup;
  employee?: Employee;
  otherUserName?: string;
  isOnline: boolean;
  isPinned: boolean;
  isMuted: boolean;
  isArchived: boolean;
  unreadCount: number;
  lastMessage?: ChatMessage;
  lastTimestampNum: number;
  draftText: string;
  typingUsers: string[];
}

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
    employees
  } = useERP();

  const userPrefsKey = `${activeCompany?.id || 1}_${currentUserName || 'user'}`;
  const [userPrefs, setUserPrefs] = useState<ChatUserPrefs>(() => erpStorage.getChatUserPrefs(userPrefsKey));

  // Active conversation & sidebar filter state
  const [activeChannelId, setActiveChannelId] = useState<string>(COMPANY_GROUP_ID);
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [sidebarFilter, setSidebarFilter] = useState<'all' | 'unread' | 'direct' | 'groups' | 'archived'>('all');
  const [openSidebarMenuId, setOpenSidebarMenuId] = useState<string | null>(null);
  const [openedDmNames, setOpenedDmNames] = useState<string[]>([]);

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

  // In-thread search
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [activeSearchMatchIdx, setActiveSearchMatchIdx] = useState(0);

  // Multi-select & forwarding
  const [selectMode, setSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<number[]>([]);
  const [forwardMsgIds, setForwardMsgIds] = useState<number[]>([]);

  // Right drawer & modals
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [inspectingMessageId, setInspectingMessageId] = useState<number | null>(null);
  const [showPollModal, setShowPollModal] = useState(false);
  const [showNewDirectModal, setShowNewDirectModal] = useState(false);
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [lightboxMessage, setLightboxMessage] = useState<ChatMessage | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);

  // Scroll & toast UX
  const [highlightedMsgId, setHighlightedMsgId] = useState<number | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [toastNotice, setToastNotice] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageNodesRef = useRef<Record<number, HTMLDivElement | null>>({});
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingActiveRef = useRef(false);

  useEffect(() => {
    const prefs = erpStorage.getChatUserPrefs(userPrefsKey);
    setUserPrefs(prefs);
    setInputText(prefs.draftsByChannel[activeChannelId] || '');
    setChatPresenceChannel(activeChannelId);
  }, [userPrefsKey]);

  // Switch drafts & reset transient UI when changing conversation
  useEffect(() => {
    setInputText(userPrefs.draftsByChannel[activeChannelId] || '');
    setReplyingTo(null);
    setEditingMessage(null);
    setPendingAttachment(null);
    setIsRecordingVoice(false);
    setShowChatSearch(false);
    setChatSearchQuery('');
    setSelectMode(false);
    setSelectedMsgIds([]);
    setOpenMessageMenuId(null);
    setReactionPickerMsgId(null);
    setShowHeaderMenu(false);
    setShowAttachMenu(false);
    setShowEmojiPicker(false);
    setChatPresenceChannel(activeChannelId);
  }, [activeChannelId]);

  const updatePrefs = (updater: (prev: ChatUserPrefs) => ChatUserPrefs) => {
    setUserPrefs((prev) => {
      const next = updater(prev);
      erpStorage.saveChatUserPrefs(userPrefsKey, next);
      return next;
    });
  };

  const flashNotice = (msg: string) => {
    setToastNotice(msg);
    setTimeout(() => setToastNotice((prev) => (prev === msg ? null : prev)), 2400);
  };

  const onlineNames = useMemo(
    () => new Set(onlineChatUsers.map((u) => u.name.toLowerCase())),
    [onlineChatUsers]
  );

  // Build full list of conversations (Groups + Direct Messages)
  const conversations = useMemo<ConversationItem[]>(() => {
    const items: ConversationItem[] = [];

    // 1. Groups (always include Company General group + custom groups)
    const groupsList: ChatGroup[] = [...chatGroups];
    if (!groupsList.some((g) => g.id === COMPANY_GROUP_ID)) {
      groupsList.unshift({
        id: COMPANY_GROUP_ID,
        name: activeCompany?.name ? `${activeCompany.name} All-Hands` : 'Company All-Hands',
        type: 'group',
        description: 'Official workspace channel for company updates, operations, and coordination.',
        avatarColor: '#2563eb',
        members: [],
        admins: ['Super Admin', 'Managing Director'],
        createdBy: 'System',
        createdAt: new Date().toISOString()
      });
    }

    groupsList.forEach((group) => {
      const displayName =
        group.id === COMPANY_GROUP_ID && group.name === 'General Operations' && activeCompany?.name
          ? `${activeCompany.name} All-Hands`
          : group.name;

      const msgs = chatMessages.filter(
        (m) =>
          !(m.deletedFor || []).includes(currentUserName) &&
          (m.channelId || COMPANY_GROUP_ID) === group.id
      );
      const lastMsg = msgs[msgs.length - 1];
      const lastReadId = userPrefs.lastReadByChannel[group.id] || 0;
      const unreadCount = msgs.filter(
        (m) => m.id > lastReadId && m.sender !== currentUserName && !m.isSelf && m.messageType !== 'system'
      ).length;
      const memberCount =
        group.id === COMPANY_GROUP_ID || !group.members || group.members.length === 0
          ? Math.max(1, employees.length)
          : group.members.length;

      items.push({
        id: group.id,
        kind: 'group',
        title: displayName,
        subtitle: `${memberCount} members`,
        avatarColor: group.avatarColor || '#2563eb',
        group,
        isOnline: onlineChatUsers.length > 1,
        isPinned: userPrefs.pinnedChats.includes(group.id),
        isMuted: userPrefs.mutedChats.includes(group.id),
        isArchived: userPrefs.archivedChats.includes(group.id),
        unreadCount,
        lastMessage: lastMsg,
        lastTimestampNum: lastMsg ? lastMsg.id : group.id === COMPANY_GROUP_ID ? 1 : 0,
        draftText: userPrefs.draftsByChannel[group.id] || '',
        typingUsers: (typingByChannel[group.id] || []).filter((u) => u !== currentUserName)
      });
    });

    // 2. Direct Messages (all employees except self, prioritized by activity / opened state)
    const uniqueColleagues = new Map<string, Employee>();
    employees.forEach((emp) => {
      if (emp.name && emp.name !== currentUserName && !uniqueColleagues.has(emp.name)) {
        uniqueColleagues.set(emp.name, emp);
      }
    });

    uniqueColleagues.forEach((emp) => {
      const dmId = getDirectChannelId(currentUserName, emp.name);
      const msgs = chatMessages.filter(
        (m) => !(m.deletedFor || []).includes(currentUserName) && messageBelongsToDirectChat(m, currentUserName, emp.name)
      );
      const isOpened = openedDmNames.includes(emp.name) || activeChannelId === dmId;
      const hasDraft = Boolean(userPrefs.draftsByChannel[dmId]);
      const isPinned = userPrefs.pinnedChats.includes(dmId);
      const isArchived = userPrefs.archivedChats.includes(dmId);

      // Show colleagues who have chat history, drafts, pinned/archived, opened, or top directory contacts
      if (msgs.length === 0 && !isOpened && !hasDraft && !isPinned && !isArchived && items.length >= 16) {
        return;
      }

      const lastMsg = msgs[msgs.length - 1];
      const lastReadId = userPrefs.lastReadByChannel[dmId] || 0;
      const unreadCount = msgs.filter(
        (m) => m.id > lastReadId && m.sender !== currentUserName && !m.isSelf && m.messageType !== 'system'
      ).length;

      items.push({
        id: dmId,
        kind: 'dm',
        title: emp.name,
        subtitle: emp.position || emp.role || emp.department || 'Staff',
        avatarColor: getSenderColor(emp.name),
        employee: emp,
        otherUserName: emp.name,
        isOnline: onlineNames.has(emp.name.toLowerCase()),
        isPinned,
        isMuted: userPrefs.mutedChats.includes(dmId),
        isArchived,
        unreadCount,
        lastMessage: lastMsg,
        lastTimestampNum: lastMsg ? lastMsg.id : 0,
        draftText: userPrefs.draftsByChannel[dmId] || '',
        typingUsers: (typingByChannel[dmId] || []).filter((u) => u !== currentUserName)
      });
    });

    return items.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      if (a.lastTimestampNum !== b.lastTimestampNum) return b.lastTimestampNum - a.lastTimestampNum;
      if (a.kind !== b.kind) return a.kind === 'group' ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
  }, [
    chatGroups,
    chatMessages,
    employees,
    currentUserName,
    activeCompany?.name,
    onlineNames,
    onlineChatUsers.length,
    userPrefs,
    typingByChannel,
    openedDmNames,
    activeChannelId
  ]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeChannelId) || conversations[0],
    [conversations, activeChannelId]
  );

  // Filtered sidebar list
  const filteredConversations = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    return conversations.filter((c) => {
      if (sidebarFilter === 'archived') {
        if (!c.isArchived) return false;
      } else {
        if (c.isArchived) return false;
        if (sidebarFilter === 'unread' && c.unreadCount === 0) return false;
        if (sidebarFilter === 'direct' && c.kind !== 'dm') return false;
        if (sidebarFilter === 'groups' && c.kind !== 'group') return false;
      }
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        (c.lastMessage ? getMessagePreviewText(c.lastMessage).toLowerCase().includes(q) : false)
      );
    });
  }, [conversations, sidebarSearch, sidebarFilter]);

  const totalUnreadCount = useMemo(
    () => conversations.filter((c) => !c.isArchived).reduce((sum, c) => sum + c.unreadCount, 0),
    [conversations]
  );
  const archivedCount = useMemo(
    () => conversations.filter((c) => c.isArchived).length,
    [conversations]
  );

  // Active thread messages
  const activeMessages = useMemo(() => {
    if (!activeConversation) return [];
    return chatMessages.filter((msg) => {
      if ((msg.deletedFor || []).includes(currentUserName)) return false;
      if (activeConversation.kind === 'dm' && activeConversation.otherUserName) {
        return messageBelongsToDirectChat(msg, currentUserName, activeConversation.otherUserName);
      }
      return (msg.channelId || COMPANY_GROUP_ID) === activeConversation.id;
    });
  }, [chatMessages, activeConversation, currentUserName]);

  const activePinnedMessage = useMemo(
    () => activeMessages.find((m) => m.isPinned && !m.deletedForEveryone) || null,
    [activeMessages]
  );

  const starredMessages = useMemo(
    () => activeMessages.filter((m) => !m.deletedForEveryone && (m.starredBy || []).includes(currentUserName)),
    [activeMessages, currentUserName]
  );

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

  // Mark active thread messages as read
  useEffect(() => {
    if (!activeConversation || activeMessages.length === 0) return;
    const latestId = activeMessages[activeMessages.length - 1].id;
    const prevReadId = userPrefs.lastReadByChannel[activeConversation.id] || 0;
    if (latestId > prevReadId) {
      updatePrefs((prev) => ({
        ...prev,
        lastReadByChannel: { ...prev.lastReadByChannel, [activeConversation.id]: latestId }
      }));
    }
    markChannelMessagesRead(activeConversation.id);
  }, [activeConversation?.id, activeMessages.length]);

  useEffect(() => {
    if (!showScrollBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMessages.length, activeConversation?.id]);

  // Escape key closes popovers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMessageMenuId(null);
        setReactionPickerMsgId(null);
        setShowEmojiPicker(false);
        setShowAttachMenu(false);
        setShowHeaderMenu(false);
        setOpenSidebarMenuId(null);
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

  const openDirectChatWith = (empName: string) => {
    const dmId = getDirectChannelId(currentUserName, empName);
    setOpenedDmNames((prev) => (prev.includes(empName) ? prev : [...prev, empName]));
    setActiveChannelId(dmId);
    setMobileShowThread(true);
    if (sidebarFilter === 'archived' || sidebarFilter === 'groups') {
      setSidebarFilter('all');
    }
  };

  const handleCreateGroup = (data: { name: string; description: string; members: string[]; avatarColor: string }) => {
    const created = createChatGroup(data);
    setActiveChannelId(created.id);
    setMobileShowThread(true);
    setSidebarFilter('all');
    flashNotice(`Created group "${created.name}"`);
  };

  const togglePrefList = (key: 'pinnedChats' | 'mutedChats' | 'archivedChats', channelId: string) => {
    updatePrefs((prev) => {
      const exists = prev[key].includes(channelId);
      return {
        ...prev,
        [key]: exists ? prev[key].filter((id) => id !== channelId) : [...prev[key], channelId]
      };
    });
  };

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
    const targetMsg = activeMessages.find((m) => m.id === searchMatchIds[nextIdx]);
    if (targetMsg) jumpToMessage(targetMsg);
  };

  const handleInputChange = (val: string) => {
    setInputText(val);
    const chanId = activeConversation?.id || COMPANY_GROUP_ID;
    if (!editingMessage) {
      updatePrefs((prev) => ({
        ...prev,
        draftsByChannel: { ...prev.draftsByChannel, [chanId]: val }
      }));

      if (val.trim().length > 0) {
        if (!isTypingActiveRef.current) {
          isTypingActiveRef.current = true;
          broadcastTyping(chanId, true);
        }
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
        typingTimerRef.current = setTimeout(() => {
          isTypingActiveRef.current = false;
          broadcastTyping(chanId, false);
        }, 2500);
      } else if (isTypingActiveRef.current) {
        isTypingActiveRef.current = false;
        broadcastTyping(chanId, false);
      }
    }

    const mentionMatch = val.match(/(?:^|\s)@([A-Za-z0-9._'-]*)$/);
    setMentionQuery(mentionMatch ? mentionMatch[1] : null);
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
      flashNotice('File exceeds 5 MB limit for workspace sharing.');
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

  const handleSendPoll = (poll: ChatPoll) => {
    if (!activeConversation) return;
    sendMessage(`Poll: ${poll.question}`, activeConversation.id, undefined, {
      messageType: 'poll',
      poll
    });
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
  };

  const startCall = (type: 'audio' | 'video') => {
    if (!activeConversation) return;
    const participantList =
      activeConversation.kind === 'dm' && activeConversation.otherUserName
        ? [currentUserName, activeConversation.otherUserName]
        : activeConversation.group?.members && activeConversation.group.members.length > 0
        ? Array.from(new Set([currentUserName, ...activeConversation.group.members]))
        : Array.from(new Set([currentUserName, ...employees.slice(0, 6).map((e) => e.name)]));

    setActiveCall({
      channelId: activeConversation.id,
      title: activeConversation.title,
      type,
      isGroup: activeConversation.kind === 'group',
      participants: participantList,
      startedAt: Date.now()
    });
  };

  const handleEndCall = (summary: {
    channelId: string;
    type: 'audio' | 'video';
    durationSec: number;
    participants: string[];
  }) => {
    setActiveCall(null);
    const label = summary.type === 'video' ? 'Video Call' : 'Voice Call';
    const durText = summary.durationSec > 0 ? formatDuration(summary.durationSec) : 'No answer / Cancelled';
    sendMessage(`[CALL:${summary.type}] ${label} · ${durText}`, summary.channelId, undefined, {
      messageType: 'system'
    });
    flashNotice(`${label} ended (${durText})`);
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
      `Workspace Attachment: ${name}\nConversation: ${activeConversation?.title || 'Team Chat'}\nExported: ${new Date().toLocaleString()}`;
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

  const handleCopyText = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => flashNotice('Copied to clipboard')).catch(() => {});
    }
  };

  const toggleSelectMessage = (id: number) => {
    setSelectedMsgIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleForwardConfirm = (targetChannelIds: string[]) => {
    if (forwardMsgIds.length === 0 || targetChannelIds.length === 0) return;
    forwardChatMessages(forwardMsgIds, targetChannelIds);
    setForwardMsgIds([]);
    setSelectMode(false);
    setSelectedMsgIds([]);
    flashNotice(`Forwarded to ${targetChannelIds.length} conversation${targetChannelIds.length > 1 ? 's' : ''}`);
  };

  const canEditActiveGroup = useMemo(() => {
    if (!activeConversation || activeConversation.kind !== 'group') return false;
    return (
      activeRole === 'Super Admin' ||
      activeRole === 'Managing Director' ||
      (activeConversation.group?.admins || []).includes(activeRole) ||
      (activeConversation.group?.admins || []).includes(currentUserName)
    );
  }, [activeConversation, activeRole, currentUserName]);

  const inspectingMessage =
    inspectingMessageId !== null
      ? activeMessages.find((m) => m.id === inspectingMessageId) || null
      : null;

  // Group active messages by calendar date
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

  return (
    <Box h="calc(100vh - 96px)" px={{ base: 1.5, md: 4 }} py={{ base: 1.5, md: 3 }} display="flex" flexDirection="column">
      {/* Subtle Feedback Toast */}
      {toastNotice && (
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
          borderRadius="8px"
          fontSize="xs"
          fontWeight="semibold"
          boxShadow="lg"
        >
          {toastNotice}
        </Box>
      )}

      {/* Original 3-Pane Corporate Messenger Shell (Zero WhatsApp Visual Overlap) */}
      <Flex
        flex="1"
        minH="0"
        bg="white"
        border="1px solid #cbd5e1"
        borderRadius="12px"
        overflow="hidden"
        boxShadow="xs"
        position="relative"
      >
        {/* ==================== LEFT RAIL: CONVERSATION DIRECTORY ==================== */}
        <Flex
          w={{ base: '100%', md: '305px', xl: '325px' }}
          display={{ base: mobileShowThread ? 'none' : 'flex', md: 'flex' }}
          direction="column"
          bg="#f8fafc"
          borderRight="1px solid #e2e8f0"
          flexShrink={0}
          minH="0"
        >
          {/* Rail Top Bar */}
          <Flex
            align="center"
            justify="space-between"
            px={4}
            py={3}
            bg="#ffffff"
            borderBottom="1px solid #e2e8f0"
          >
            <Box minW="0">
              <Heading size="xs" color="#0f172a" letterSpacing="-0.01em">
                Company Messenger
              </Heading>
              <Text fontSize="11px" color="#64748b">
                {onlineChatUsers.length} colleague{onlineChatUsers.length === 1 ? '' : 's'} active now
              </Text>
            </Box>
            <Flex gap={1.5} flexShrink={0}>
              <Button
                size="xs"
                variant="outline"
                borderColor="#cbd5e1"
                color="#0f172a"
                bg="white"
                _hover={{ bg: '#f1f5f9' }}
                px={2}
                title="Start a direct message"
                onClick={() => setShowNewDirectModal(true)}
              >
                <MessageSquarePlus size={14} />
              </Button>
              <Button
                size="xs"
                bg="#2563eb"
                color="white"
                _hover={{ bg: '#1d4ed8' }}
                px={2.5}
                title="Create a new team group"
                onClick={() => setShowNewGroupModal(true)}
              >
                <Plus size={13} /> Group
              </Button>
            </Flex>
          </Flex>

          {/* Sidebar Search */}
          <Box px={3} pt={2.5} pb={2} bg="#ffffff" borderBottom="1px solid #e2e8f0">
            <Flex align="center" gap={2} px={2.5} py={1.5} bg="#f1f5f9" borderRadius="8px" border="1px solid #e2e8f0">
              <Search size={13} color="#64748b" />
              <input
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
                placeholder="Search colleagues or groups..."
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  fontSize: '12px',
                  color: '#0f172a'
                }}
              />
              {sidebarSearch && (
                <Box as="button" onClick={() => setSidebarSearch('')} cursor="pointer" color="#64748b">
                  <X size={12} />
                </Box>
              )}
            </Flex>

            {/* Filter Bar (All / Unread / Direct / Groups / Archived — No Status, No Channels) */}
            <Flex gap={1} mt={2} overflowX="auto">
              {([
                { id: 'all', label: 'All' },
                { id: 'unread', label: totalUnreadCount > 0 ? `Unread (${totalUnreadCount})` : 'Unread' },
                { id: 'direct', label: 'Direct' },
                { id: 'groups', label: 'Groups' },
                { id: 'archived', label: archivedCount > 0 ? `Archived (${archivedCount})` : 'Archived' }
              ] as const).map((tab) => {
                const active = sidebarFilter === tab.id;
                return (
                  <Box
                    key={tab.id}
                    as="button"
                    px={2.5}
                    py={1}
                    borderRadius="6px"
                    fontSize="11px"
                    fontWeight={active ? 'bold' : 'medium'}
                    whiteSpace="nowrap"
                    cursor="pointer"
                    bg={active ? '#0f172a' : 'transparent'}
                    color={active ? 'white' : '#475569'}
                    _hover={{ bg: active ? '#0f172a' : '#e2e8f0' }}
                    onClick={() => setSidebarFilter(tab.id)}
                  >
                    {tab.label}
                  </Box>
                );
              })}
            </Flex>
          </Box>

          {/* Conversation List */}
          <Box
            flex="1"
            overflowY="auto"
            py={1.5}
            onClick={() => setOpenSidebarMenuId(null)}
          >
            {filteredConversations.length === 0 ? (
              <Box textAlign="center" px={4} py={10} color="#64748b">
                <MessageSquare size={24} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                <Text fontSize="xs" fontWeight="medium">
                  No conversations found
                </Text>
                <Text fontSize="11px" color="#94a3b8" mt={1}>
                  Start a direct chat or create a group above.
                </Text>
              </Box>
            ) : (
              <Stack gap={0.5} px={1.5}>
                {filteredConversations.map((conv) => {
                  const isActive = activeConversation?.id === conv.id;
                  return (
                    <Box key={conv.id} position="relative">
                      <Flex
                        align="center"
                        gap={2.5}
                        px={2.5}
                        py={2}
                        borderRadius="8px"
                        cursor="pointer"
                        bg={isActive ? '#eff6ff' : 'transparent'}
                        _hover={{ bg: isActive ? '#eff6ff' : '#f1f5f9' }}
                        onClick={() => {
                          setActiveChannelId(conv.id);
                          setMobileShowThread(true);
                          setOpenSidebarMenuId(null);
                        }}
                        className="group"
                      >
                        {/* Rounded-Square Enterprise Avatar */}
                        <Box position="relative" flexShrink={0}>
                          {conv.id === COMPANY_GROUP_ID && activeCompany?.logoPath ? (
                            <Box
                              w="38px"
                              h="38px"
                              borderRadius="10px"
                              overflow="hidden"
                              border="1px solid #cbd5e1"
                              bg="white"
                            >
                              <img
                                src={activeCompany.logoPath}
                                alt={conv.title}
                                referrerPolicy="no-referrer"
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            </Box>
                          ) : (
                            <Flex
                              w="38px"
                              h="38px"
                              borderRadius="10px"
                              bg={conv.avatarColor}
                              color="white"
                              fontSize="12px"
                              fontWeight="bold"
                              align="center"
                              justify="center"
                            >
                              {conv.kind === 'group' ? <Users size={17} /> : getInitials(conv.title)}
                            </Flex>
                          )}
                          {conv.kind === 'dm' && conv.isOnline && (
                            <Box
                              position="absolute"
                              bottom="-2px"
                              right="-2px"
                              w="10px"
                              h="10px"
                              borderRadius="full"
                              bg="#22c55e"
                              border="2px solid #f8fafc"
                            />
                          )}
                        </Box>

                        <Box flex="1" minW="0">
                          <Flex justify="space-between" align="center" gap={1}>
                            <Flex align="center" gap={1} minW="0">
                              <Text
                                fontSize="xs"
                                fontWeight={conv.unreadCount > 0 || isActive ? 'bold' : 'semibold'}
                                color="#0f172a"
                                truncate
                              >
                                {conv.title}
                              </Text>
                              {conv.kind === 'group' && (
                                <Box px={1} py={0.25} bg="#e2e8f0" borderRadius="4px" flexShrink={0}>
                                  <Text fontSize="9px" fontWeight="bold" color="#475569">GRP</Text>
                                </Box>
                              )}
                            </Flex>
                            <Text fontSize="10px" color="#64748b" flexShrink={0} style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {conv.lastMessage?.timestamp || ''}
                            </Text>
                          </Flex>

                          <Flex justify="space-between" align="center" gap={1.5} mt={0.5}>
                            <Text
                              fontSize="11px"
                              color={
                                conv.typingUsers.length > 0
                                  ? '#2563eb'
                                  : conv.draftText
                                  ? '#dc2626'
                                  : '#64748b'
                              }
                              fontWeight={conv.typingUsers.length > 0 || conv.unreadCount > 0 ? 'semibold' : 'normal'}
                              truncate
                            >
                              {conv.typingUsers.length > 0
                                ? `${conv.typingUsers[0]} is typing...`
                                : conv.draftText
                                ? `Draft: ${conv.draftText}`
                                : conv.lastMessage
                                ? conv.kind === 'group' && conv.lastMessage.messageType !== 'system'
                                  ? `${conv.lastMessage.sender.split(' ')[0]}: ${getMessagePreviewText(conv.lastMessage)}`
                                  : getMessagePreviewText(conv.lastMessage)
                                : conv.subtitle}
                            </Text>

                            <Flex align="center" gap={1} flexShrink={0}>
                              {conv.isPinned && <Pin size={11} color="#64748b" />}
                              {conv.isMuted && <BellOff size={11} color="#94a3b8" />}
                              {conv.unreadCount > 0 && (
                                <Flex
                                  minW="18px"
                                  h="18px"
                                  px={1}
                                  borderRadius="6px"
                                  bg="#2563eb"
                                  color="white"
                                  fontSize="10px"
                                  fontWeight="bold"
                                  align="center"
                                  justify="center"
                                >
                                  {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                                </Flex>
                              )}
                              <Box
                                as="button"
                                p={0.5}
                                borderRadius="4px"
                                color="#64748b"
                                opacity={openSidebarMenuId === conv.id ? 1 : 0}
                                _groupHover={{ opacity: 1 }}
                                _hover={{ bg: '#e2e8f0', color: '#0f172a' }}
                                onClick={(e: React.MouseEvent) => {
                                  e.stopPropagation();
                                  setOpenSidebarMenuId((prev) => (prev === conv.id ? null : conv.id));
                                }}
                                aria-label="Conversation options"
                              >
                                <ChevronDown size={13} />
                              </Box>
                            </Flex>
                          </Flex>
                        </Box>
                      </Flex>

                      {/* Quick Conversation Actions Menu */}
                      {openSidebarMenuId === conv.id && (
                        <Box
                          position="absolute"
                          right="10px"
                          top="48px"
                          zIndex={50}
                          bg="white"
                          border="1px solid #cbd5e1"
                          borderRadius="8px"
                          boxShadow="lg"
                          py={1}
                          w="165px"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            size="xs"
                            variant="ghost"
                            w="100%"
                            justifyContent="flex-start"
                            px={3}
                            onClick={() => {
                              togglePrefList('pinnedChats', conv.id);
                              setOpenSidebarMenuId(null);
                            }}
                          >
                            <Pin size={12} /> {conv.isPinned ? 'Unpin chat' : 'Pin to top'}
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            w="100%"
                            justifyContent="flex-start"
                            px={3}
                            onClick={() => {
                              togglePrefList('mutedChats', conv.id);
                              setOpenSidebarMenuId(null);
                            }}
                          >
                            <BellOff size={12} /> {conv.isMuted ? 'Unmute' : 'Mute alerts'}
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            w="100%"
                            justifyContent="flex-start"
                            px={3}
                            onClick={() => {
                              togglePrefList('archivedChats', conv.id);
                              setOpenSidebarMenuId(null);
                            }}
                          >
                            <Archive size={12} /> {conv.isArchived ? 'Unarchive' : 'Archive chat'}
                          </Button>
                        </Box>
                      )}
                    </Box>
                  );
                })}
              </Stack>
            )}
          </Box>
        </Flex>

        {/* ==================== CENTER PANE: ACTIVE CONVERSATION STAGE ==================== */}
        <Flex
          flex="1"
          display={{ base: mobileShowThread ? 'flex' : 'none', md: 'flex' }}
          direction="column"
          minW="0"
          minH="0"
          bg="#ffffff"
          position="relative"
        >
          {activeConversation && (
            <>
              {/* Structured White Enterprise Header */}
              <Flex
                align="center"
                justify="space-between"
                px={{ base: 3, md: 5 }}
                py={2.5}
                bg="#ffffff"
                borderBottom="1px solid #e2e8f0"
                gap={3}
              >
                <Flex align="center" gap={2.5} minW="0" flex="1">
                  <Button
                    display={{ base: 'inline-flex', md: 'none' }}
                    size="xs"
                    variant="ghost"
                    p={1.5}
                    onClick={() => setMobileShowThread(false)}
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={17} />
                  </Button>

                  <Flex
                    align="center"
                    gap={3}
                    minW="0"
                    flex="1"
                    cursor="pointer"
                    onClick={() => setDrawerMode((prev) => (prev === 'info' ? null : 'info'))}
                    title="Open conversation details"
                  >
                    <Box position="relative" flexShrink={0}>
                      {activeConversation.id === COMPANY_GROUP_ID && activeCompany?.logoPath ? (
                        <Box
                          w="38px"
                          h="38px"
                          borderRadius="10px"
                          overflow="hidden"
                          border="1px solid #cbd5e1"
                          bg="white"
                        >
                          <img
                            src={activeCompany.logoPath}
                            alt={activeConversation.title}
                            referrerPolicy="no-referrer"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        </Box>
                      ) : (
                        <Flex
                          w="38px"
                          h="38px"
                          borderRadius="10px"
                          bg={activeConversation.avatarColor}
                          color="white"
                          fontSize="12px"
                          fontWeight="bold"
                          align="center"
                          justify="center"
                        >
                          {activeConversation.kind === 'group' ? <Users size={17} /> : getInitials(activeConversation.title)}
                        </Flex>
                      )}
                      {activeConversation.kind === 'dm' && activeConversation.isOnline && (
                        <Box
                          position="absolute"
                          bottom="-2px"
                          right="-2px"
                          w="10px"
                          h="10px"
                          borderRadius="full"
                          bg="#22c55e"
                          border="2px solid white"
                        />
                      )}
                    </Box>

                    <Box minW="0">
                      <Flex align="center" gap={1.5}>
                        <Heading size="xs" color="#0f172a" truncate>
                          {activeConversation.title}
                        </Heading>
                        {activeConversation.isMuted && <BellOff size={12} color="#64748b" />}
                      </Flex>
                      <Text
                        fontSize="11px"
                        color={activeConversation.typingUsers.length > 0 ? '#2563eb' : '#64748b'}
                        fontWeight={activeConversation.typingUsers.length > 0 ? 'semibold' : 'normal'}
                        truncate
                      >
                        {activeConversation.typingUsers.length > 0
                          ? `${activeConversation.typingUsers.join(', ')} ${activeConversation.typingUsers.length > 1 ? 'are' : 'is'} typing...`
                          : activeConversation.kind === 'dm'
                          ? `${activeConversation.isOnline ? 'Online' : 'Offline'} · ${activeConversation.subtitle}`
                          : `${activeConversation.subtitle}${onlineChatUsers.length > 1 ? ` · ${onlineChatUsers.length} online` : ''}`}
                      </Text>
                    </Box>
                  </Flex>
                </Flex>

                {/* Header Action Controls: Voice Call, Video Call, Search, Starred, Drawer, More */}
                <Flex align="center" gap={1} position="relative" flexShrink={0}>
                  <Button
                    size="xs"
                    variant="outline"
                    borderColor="#e2e8f0"
                    color="#0f172a"
                    _hover={{ bg: '#eff6ff', borderColor: '#bfdbfe', color: '#2563eb' }}
                    px={2.5}
                    title="Start internal voice call"
                    onClick={() => startCall('audio')}
                  >
                    <Phone size={14} />
                    <Text display={{ base: 'none', lg: 'inline' }} ml={1}>Call</Text>
                  </Button>
                  <Button
                    size="xs"
                    bg="#2563eb"
                    color="white"
                    _hover={{ bg: '#1d4ed8' }}
                    px={2.5}
                    title="Start internal video call"
                    onClick={() => startCall('video')}
                  >
                    <Video size={14} />
                    <Text display={{ base: 'none', lg: 'inline' }} ml={1}>Video</Text>
                  </Button>

                  <Box w="1px" h="20px" bg="#e2e8f0" mx={1} display={{ base: 'none', sm: 'block' }} />

                  <Button
                    size="xs"
                    variant="ghost"
                    color={showChatSearch ? '#2563eb' : '#475569'}
                    bg={showChatSearch ? '#eff6ff' : 'transparent'}
                    p={2}
                    title="Search messages"
                    onClick={() => {
                      setShowChatSearch((v) => !v);
                      setChatSearchQuery('');
                    }}
                  >
                    <Search size={15} />
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    color={drawerMode === 'starred' ? '#2563eb' : '#475569'}
                    bg={drawerMode === 'starred' ? '#eff6ff' : 'transparent'}
                    p={2}
                    title="Starred messages"
                    onClick={() => setDrawerMode((prev) => (prev === 'starred' ? null : 'starred'))}
                  >
                    <Star size={15} />
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    color={drawerMode === 'info' ? '#2563eb' : '#475569'}
                    bg={drawerMode === 'info' ? '#eff6ff' : 'transparent'}
                    p={2}
                    title="Thread details & shared files"
                    onClick={() => setDrawerMode((prev) => (prev === 'info' ? null : 'info'))}
                  >
                    <PanelRight size={15} />
                  </Button>
                  <Button
                    size="xs"
                    variant="ghost"
                    color="#475569"
                    p={2}
                    title="More actions"
                    onClick={() => setShowHeaderMenu((v) => !v)}
                  >
                    <MoreVertical size={15} />
                  </Button>

                  {showHeaderMenu && (
                    <Box
                      position="absolute"
                      right="0"
                      top="38px"
                      zIndex={50}
                      bg="white"
                      border="1px solid #cbd5e1"
                      borderRadius="10px"
                      boxShadow="lg"
                      py={1}
                      w="210px"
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
                        <Info size={13} /> {activeConversation.kind === 'group' ? 'Group info & members' : 'Contact profile'}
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
                          togglePrefList('pinnedChats', activeConversation.id);
                          setShowHeaderMenu(false);
                        }}
                      >
                        <Pin size={13} /> {activeConversation.isPinned ? 'Unpin conversation' : 'Pin conversation'}
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        w="100%"
                        justifyContent="flex-start"
                        px={3}
                        onClick={() => {
                          togglePrefList('mutedChats', activeConversation.id);
                          setShowHeaderMenu(false);
                        }}
                      >
                        <BellOff size={13} /> {activeConversation.isMuted ? 'Unmute alerts' : 'Mute alerts'}
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        w="100%"
                        justifyContent="flex-start"
                        px={3}
                        onClick={() => {
                          togglePrefList('archivedChats', activeConversation.id);
                          setShowHeaderMenu(false);
                        }}
                      >
                        <Archive size={13} /> {activeConversation.isArchived ? 'Unarchive chat' : 'Archive chat'}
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
                          flashNotice('Conversation transcript exported');
                        }}
                      >
                        <Download size={13} /> Export transcript (.txt)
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
                          flashNotice('Conversation cleared for you');
                        }}
                      >
                        <Trash2 size={13} /> Clear chat (for me)
                      </Button>
                    </Box>
                  )}
                </Flex>
              </Flex>

              {/* In-Thread Search Bar */}
              {showChatSearch && (
                <Flex align="center" gap={2} px={{ base: 3, md: 5 }} py={2} bg="#f8fafc" borderBottom="1px solid #e2e8f0">
                  <Search size={14} color="#64748b" />
                  <Input
                    size="xs"
                    bg="white"
                    placeholder="Search messages, people, or shared files..."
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
                  px={{ base: 3, md: 5 }}
                  py={2}
                  bg="#f8fafc"
                  borderBottom="1px solid #e2e8f0"
                  cursor="pointer"
                  _hover={{ bg: '#eff6ff' }}
                  onClick={() => jumpToMessage(activePinnedMessage)}
                >
                  <Flex align="center" gap={2.5} minW="0" flex="1">
                    <Pin size={14} color="#2563eb" style={{ flexShrink: 0 }} />
                    <Box minW="0">
                      <Text fontSize="11px" fontWeight="bold" color="#2563eb">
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

              {/* Clean Enterprise Message Stream (Pure Flat White Canvas, No Wallpaper) */}
              <Box
                ref={messagesContainerRef}
                flex="1"
                overflowY="auto"
                px={{ base: 3, md: 6 }}
                py={4}
                bg="#ffffff"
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
                <Box maxW="920px" mx="auto" w="100%" h={activeMessages.length === 0 ? '100%' : 'auto'}>
                  {activeMessages.length === 0 ? (
                    <Flex direction="column" align="center" justify="center" h="100%" textAlign="center" py={12}>
                      <Flex
                        w="52px"
                        h="52px"
                        borderRadius="14px"
                        bg="#eff6ff"
                        color="#2563eb"
                        align="center"
                        justify="center"
                        mb={3}
                      >
                        {activeConversation.kind === 'group' ? <Users size={24} /> : <MessageSquare size={24} />}
                      </Flex>
                      <Text fontSize="sm" fontWeight="bold" color="#0f172a">
                        {activeConversation.title}
                      </Text>
                      <Text fontSize="xs" color="#64748b" mt={1.5} maxW="380px" lineHeight="1.5">
                        Send messages, record voice notes, launch voice or video calls, share project files, or create live team polls.
                      </Text>
                      <Flex gap={2} mt={4}>
                        <Button size="xs" variant="outline" onClick={() => startCall('audio')}>
                          <Phone size={13} /> Voice Call
                        </Button>
                        <Button size="xs" bg="#2563eb" color="white" _hover={{ bg: '#1d4ed8' }} onClick={() => startCall('video')}>
                          <Video size={13} /> Video Call
                        </Button>
                      </Flex>
                    </Flex>
                  ) : (
                    <Stack gap={4}>
                      {groupedMessages.map((group) => (
                        <Stack key={group.dateLabel} gap={1.5}>
                          {/* Clean Hairline Date Rule (Non-WhatsApp Pill) */}
                          <Flex align="center" gap={3} my={2}>
                            <Box flex="1" h="1px" bg="#e2e8f0" />
                            <Text fontSize="11px" fontWeight="semibold" color="#64748b" textTransform="uppercase" letterSpacing="0.04em">
                              {group.dateLabel}
                            </Text>
                            <Box flex="1" h="1px" bg="#e2e8f0" />
                          </Flex>

                          {group.messages.map((msg, idx) => {
                            if (msg.messageType === 'system') {
                              const isCallLog = msg.message.startsWith('[CALL:');
                              const callType: 'audio' | 'video' = msg.message.startsWith('[CALL:video]') ? 'video' : 'audio';
                              const cleanSystemText = isCallLog
                                ? msg.message.replace(/^\[CALL:(audio|video)\]\s*/, '')
                                : msg.message;

                              if (isCallLog) {
                                return (
                                  <Flex key={msg.id} justify="center" my={1.5}>
                                    <Flex
                                      align="center"
                                      gap={3}
                                      px={4}
                                      py={2}
                                      bg="#f8fafc"
                                      border="1px solid #e2e8f0"
                                      borderRadius="10px"
                                    >
                                      <Flex
                                        w="30px"
                                        h="30px"
                                        borderRadius="8px"
                                        bg="#eff6ff"
                                        color="#2563eb"
                                        align="center"
                                        justify="center"
                                      >
                                        {callType === 'video' ? <Video size={15} /> : <Phone size={15} />}
                                      </Flex>
                                      <Box>
                                        <Text fontSize="xs" fontWeight="bold" color="#0f172a">{cleanSystemText}</Text>
                                        <Text fontSize="10px" color="#64748b">
                                          Started by {msg.sender} · {msg.timestamp}
                                        </Text>
                                      </Box>
                                      <Button
                                        size="xs"
                                        variant="outline"
                                        colorPalette="blue"
                                        onClick={() => startCall(callType)}
                                      >
                                        Call Again
                                      </Button>
                                    </Flex>
                                  </Flex>
                                );
                              }

                              return (
                                <Flex key={msg.id} justify="center" my={1}>
                                  <Box px={3} py={1} bg="#f8fafc" borderRadius="6px" border="1px solid #e2e8f0">
                                    <Text fontSize="11px" color="#64748b">{msg.message}</Text>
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
                                gap={2.5}
                                px={1.5}
                                py={0.5}
                                mt={isGroupedWithPrev ? 0 : 1.5}
                                borderRadius="10px"
                                bg={
                                  isHighlighted
                                    ? 'rgba(37, 99, 235, 0.14)'
                                    : isSelected
                                    ? 'rgba(37, 99, 235, 0.08)'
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
                                    color={isSelected ? '#2563eb' : '#64748b'}
                                    cursor="pointer"
                                    flexShrink={0}
                                    onClick={(e: React.MouseEvent) => {
                                      e.stopPropagation();
                                      toggleSelectMessage(msg.id);
                                    }}
                                  >
                                    {isSelected ? <CheckSquare size={17} /> : <Square size={17} />}
                                  </Box>
                                )}

                                {/* Rounded-Square Incoming Avatar */}
                                {!isMe && (
                                  <Box w="32px" flexShrink={0} pt="2px">
                                    {!isGroupedWithPrev && (
                                      <Flex
                                        as="button"
                                        w="32px"
                                        h="32px"
                                        borderRadius="8px"
                                        bg={getSenderColor(msg.sender)}
                                        color="white"
                                        fontSize="11px"
                                        fontWeight="bold"
                                        align="center"
                                        justify="center"
                                        cursor="pointer"
                                        title={`Click to mention @${msg.sender}`}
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

                                <Box position="relative" maxW={{ base: '85%', sm: '72%', xl: '64%' }} minW="160px">
                                  {/* Hover Action Bar */}
                                  {!selectMode && !msg.deletedForEveryone && (
                                    <Flex
                                      position="absolute"
                                      top="-15px"
                                      right={isMe ? '6px' : undefined}
                                      left={!isMe ? '6px' : undefined}
                                      zIndex={15}
                                      bg="white"
                                      border="1px solid #cbd5e1"
                                      borderRadius="8px"
                                      boxShadow="sm"
                                      px={1}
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
                                          borderRadius="6px"
                                          _hover={{ bg: '#f1f5f9' }}
                                          onClick={() => toggleChatReaction(msg.id, emoji)}
                                        >
                                          {emoji}
                                        </Box>
                                      ))}
                                      <Box
                                        as="button"
                                        p={1}
                                        color="#64748b"
                                        _hover={{ color: '#0f172a', bg: '#f1f5f9' }}
                                        borderRadius="6px"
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
                                        borderRadius="6px"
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
                                        borderRadius="6px"
                                        cursor="pointer"
                                        title="Forward"
                                        onClick={() => setForwardMsgIds([msg.id])}
                                      >
                                        <Forward size={13} />
                                      </Box>
                                      <Box
                                        as="button"
                                        p={1}
                                        color="#64748b"
                                        _hover={{ color: '#0f172a', bg: '#f1f5f9' }}
                                        borderRadius="6px"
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
                                      border="1px solid #cbd5e1"
                                      borderRadius="10px"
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
                                          borderRadius="6px"
                                          _hover={{ bg: '#f1f5f9' }}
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

                                  {/* Context Menu */}
                                  {openMessageMenuId === msg.id && (
                                    <Box
                                      position="absolute"
                                      top="20px"
                                      right={isMe ? '0' : undefined}
                                      left={!isMe ? '0' : undefined}
                                      zIndex={40}
                                      bg="white"
                                      border="1px solid #cbd5e1"
                                      borderRadius="10px"
                                      boxShadow="lg"
                                      py={1}
                                      w="185px"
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
                                        <Star size={13} /> {isStarred ? 'Unstar message' : 'Star message'}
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
                                        <Pin size={13} /> {msg.isPinned ? 'Unpin' : 'Pin in chat'}
                                      </Button>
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
                                      {isMe && msg.messageType !== 'voice' && msg.messageType !== 'poll' && (
                                        <Button
                                          size="xs"
                                          variant="ghost"
                                          w="100%"
                                          justifyContent="flex-start"
                                          px={3}
                                          onClick={() => {
                                            setEditingMessage(msg);
                                            setInputText(msg.message);
                                            setOpenMessageMenuId(null);
                                            textareaRef.current?.focus();
                                          }}
                                        >
                                          <Pencil size={13} /> Edit message
                                        </Button>
                                      )}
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
                                      {isMe && (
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

                                  {/* Structured Enterprise Message Card (Clean Flat Borders, No Bubble Tails) */}
                                  <Box
                                    px={3.5}
                                    py={2.5}
                                    borderRadius="10px"
                                    bg={isMe ? '#eff6ff' : '#f8fafc'}
                                    border="1px solid"
                                    borderColor={isMe ? '#bfdbfe' : '#e2e8f0'}
                                  >
                                    {/* Sender Header Line for Incoming Group Messages */}
                                    {!isMe && !isGroupedWithPrev && (
                                      <Flex align="center" justify="space-between" gap={2} mb={1}>
                                        <Flex align="center" gap={1.5} minW="0">
                                          <Text
                                            fontSize="xs"
                                            fontWeight="bold"
                                            color={getSenderColor(msg.sender)}
                                            cursor="pointer"
                                            _hover={{ textDecoration: 'underline' }}
                                            onClick={() =>
                                              activeConversation.kind === 'group'
                                                ? openDirectChatWith(msg.sender)
                                                : undefined
                                            }
                                            title={activeConversation.kind === 'group' ? `Open direct message with ${msg.sender}` : undefined}
                                          >
                                            {msg.sender}
                                          </Text>
                                          {msg.role && (
                                            <Text fontSize="10px" color="#64748b">· {msg.role}</Text>
                                          )}
                                        </Flex>
                                      </Flex>
                                    )}

                                    {/* Forwarded Indicator */}
                                    {msg.forwardedFrom && !msg.deletedForEveryone && (
                                      <Flex align="center" gap={1} mb={1} color="#64748b">
                                        <Forward size={11} />
                                        <Text fontSize="10px" fontStyle="italic">Forwarded</Text>
                                      </Flex>
                                    )}

                                    {/* Quoted Reply Block */}
                                    {msg.replyTo && !msg.deletedForEveryone && (
                                      <Box
                                        mb={2}
                                        px={2.5}
                                        py={1.5}
                                        bg="white"
                                        borderRadius="6px"
                                        border="1px solid #e2e8f0"
                                        cursor="pointer"
                                        onClick={() => {
                                          const orig = activeMessages.find((m) => m.id === msg.replyTo!.id);
                                          if (orig) jumpToMessage(orig);
                                        }}
                                      >
                                        <Text fontSize="10px" fontWeight="bold" color="#2563eb">
                                          {msg.replyTo.sender}
                                        </Text>
                                        <Text fontSize="11px" color="#475569" truncate>
                                          {msg.replyTo.message || msg.replyTo.attachmentName || 'Message'}
                                        </Text>
                                      </Box>
                                    )}

                                    {/* Message Body */}
                                    {msg.deletedForEveryone ? (
                                      <Text fontSize="xs" color="#64748b" fontStyle="italic">
                                        This message was deleted.
                                      </Text>
                                    ) : msg.messageType === 'voice' ? (
                                      <VoiceMessagePlayer
                                        audioData={msg.attachmentData}
                                        durationSec={msg.voiceDuration || 0}
                                        waveform={msg.voiceWaveform}
                                        isMe={isMe}
                                      />
                                    ) : msg.messageType === 'poll' && msg.poll ? (
                                      <Box minW="220px">
                                        <Flex align="center" gap={1.5} mb={1.5}>
                                          <BarChart3 size={14} color="#2563eb" />
                                          <Text fontSize="xs" fontWeight="bold" color="#0f172a">
                                            {msg.poll.question}
                                          </Text>
                                        </Flex>
                                        <Text fontSize="10px" color="#64748b" mb={2}>
                                          {msg.poll.allowMultiple ? 'Select one or more options' : 'Select one option'}
                                        </Text>
                                        <Stack gap={1.5}>
                                          {(() => {
                                            const totalVotes = msg.poll!.options.reduce((s, o) => s + o.votes.length, 0);
                                            return msg.poll!.options.map((opt) => {
                                              const voted = opt.votes.includes(currentUserName);
                                              const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
                                              return (
                                                <Box
                                                  key={opt.id}
                                                  as="button"
                                                  w="100%"
                                                  textAlign="left"
                                                  p={2}
                                                  borderRadius="8px"
                                                  bg="white"
                                                  border="1px solid"
                                                  borderColor={voted ? '#2563eb' : '#e2e8f0'}
                                                  cursor="pointer"
                                                  onClick={() => voteChatPoll(msg.id, opt.id)}
                                                >
                                                  <Flex justify="space-between" align="center" gap={2} mb={1}>
                                                    <Flex align="center" gap={1.5} minW="0">
                                                      <Flex
                                                        w="15px"
                                                        h="15px"
                                                        borderRadius="4px"
                                                        border="1px solid"
                                                        borderColor={voted ? '#2563eb' : '#cbd5e1'}
                                                        bg={voted ? '#2563eb' : 'white'}
                                                        color="white"
                                                        align="center"
                                                        justify="center"
                                                        flexShrink={0}
                                                      >
                                                        {voted && <Check size={10} />}
                                                      </Flex>
                                                      <Text fontSize="xs" fontWeight={voted ? 'semibold' : 'normal'} color="#0f172a" truncate>
                                                        {opt.text}
                                                      </Text>
                                                    </Flex>
                                                    <Text fontSize="10px" fontWeight="bold" color="#475569" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                                      {opt.votes.length} ({pct}%)
                                                    </Text>
                                                  </Flex>
                                                  <Box h="4px" bg="#e2e8f0" borderRadius="full" overflow="hidden">
                                                    <Box h="100%" w={`${pct}%`} bg="#2563eb" transition="width 0.2s ease" />
                                                  </Box>
                                                </Box>
                                              );
                                            });
                                          })()}
                                        </Stack>
                                      </Box>
                                    ) : (
                                      <>
                                        {/* Image Preview */}
                                        {isImageAttachment(msg) && msg.attachmentData && (
                                          <Box
                                            mb={msg.message ? 2 : 1}
                                            borderRadius="8px"
                                            overflow="hidden"
                                            border="1px solid #e2e8f0"
                                            cursor="pointer"
                                            maxW="320px"
                                            onClick={() => setLightboxMessage(msg)}
                                          >
                                            <img
                                              src={msg.attachmentData}
                                              alt={msg.attachmentName || 'Shared image'}
                                              referrerPolicy="no-referrer"
                                              style={{ width: '100%', maxHeight: '260px', objectFit: 'cover', display: 'block' }}
                                            />
                                          </Box>
                                        )}

                                        {/* Non-image Document Card */}
                                        {msg.attachmentName && !isImageAttachment(msg) && (
                                          <Flex
                                            align="center"
                                            justify="space-between"
                                            gap={2.5}
                                            p={2.5}
                                            mb={msg.message ? 2 : 1}
                                            bg="white"
                                            border="1px solid #e2e8f0"
                                            borderRadius="8px"
                                          >
                                            <Flex align="center" gap={2} minW="0">
                                              {msg.attachmentName.match(/\.(png|jpg|jpeg|webp)$/i) ? (
                                                <FileImage size={16} color="#2563eb" />
                                              ) : msg.attachmentName.match(/\.(json|csv|xml|dwg)$/i) ? (
                                                <FileCode size={16} color="#2563eb" />
                                              ) : (
                                                <FileText size={16} color="#2563eb" />
                                              )}
                                              <Box minW="0">
                                                <Text fontSize="xs" fontWeight="semibold" color="#0f172a" truncate>
                                                  {msg.attachmentName}
                                                </Text>
                                                {msg.attachmentSize && (
                                                  <Text fontSize="10px" color="#64748b">{msg.attachmentSize}</Text>
                                                )}
                                              </Box>
                                            </Flex>
                                            <Button
                                              size="xs"
                                              variant="outline"
                                              onClick={() => handleDownloadAttachment(msg.attachmentName!, msg.attachmentData)}
                                            >
                                              <Download size={12} />
                                            </Button>
                                          </Flex>
                                        )}

                                        {/* Formatted Text */}
                                        {msg.message && (
                                          <Text fontSize="13px" color="#0f172a" whiteSpace="pre-wrap" lineHeight="1.5" wordBreak="break-word">
                                            {renderFormattedMessageText(msg.message, showChatSearch ? chatSearchQuery : '')}
                                          </Text>
                                        )}
                                      </>
                                    )}

                                    {/* Timestamp, Edited, Star, Pin, Read Receipts Footer */}
                                    <Flex justify="flex-end" align="center" gap={1.5} mt={1}>
                                      {msg.isPinned && <Pin size={10} color="#2563eb" />}
                                      {isStarred && <Star size={10} color="#2563eb" fill="#2563eb" />}
                                      {msg.isEdited && !msg.deletedForEveryone && (
                                        <Text fontSize="10px" color="#64748b" fontStyle="italic">edited</Text>
                                      )}
                                      <Text fontSize="10px" color="#64748b" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                        {msg.timestamp}
                                      </Text>
                                      {isMe && !msg.deletedForEveryone && (
                                        isReadByOthers ? (
                                          <CheckCheck size={13} color="#2563eb" />
                                        ) : (
                                          <Check size={13} color="#64748b" />
                                        )
                                      )}
                                    </Flex>
                                  </Box>

                                  {/* Reaction Pills */}
                                  {reactionEntries.length > 0 && !msg.deletedForEveryone && (
                                    <Flex
                                      gap={1}
                                      mt={1}
                                      flexWrap="wrap"
                                      justify={isMe ? 'flex-end' : 'flex-start'}
                                    >
                                      {reactionEntries.map(([emoji, users]) => {
                                        const iReacted = users.includes(currentUserName);
                                        return (
                                          <Flex
                                            key={emoji}
                                            as="button"
                                            align="center"
                                            gap={1}
                                            px={2}
                                            py={0.5}
                                            borderRadius="6px"
                                            bg={iReacted ? '#eff6ff' : '#ffffff'}
                                            border="1px solid"
                                            borderColor={iReacted ? '#2563eb' : '#cbd5e1'}
                                            cursor="pointer"
                                            onClick={() => toggleChatReaction(msg.id, emoji)}
                                            title={users.join(', ')}
                                          >
                                            <Text fontSize="12px">{emoji}</Text>
                                            <Text fontSize="10px" fontWeight="bold" color="#334155">
                                              {users.length}
                                            </Text>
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
                      <div ref={messagesEndRef} />
                    </Stack>
                  )}
                </Box>
              </Box>

              {/* Scroll-to-Bottom Floating Button */}
              {showScrollBottom && (
                <Button
                  position="absolute"
                  right="20px"
                  bottom="90px"
                  size="xs"
                  bg="#0f172a"
                  color="white"
                  _hover={{ bg: '#1e293b' }}
                  borderRadius="8px"
                  boxShadow="md"
                  zIndex={20}
                  onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
                >
                  <ChevronDown size={15} /> Latest
                </Button>
              )}

              {/* Multi-Select Bulk Action Bar */}
              {selectMode && (
                <Flex
                  align="center"
                  justify="space-between"
                  px={5}
                  py={2.5}
                  bg="#0f172a"
                  color="white"
                  borderTop="1px solid #1e293b"
                >
                  <Flex align="center" gap={2.5}>
                    <Button
                      size="xs"
                      variant="ghost"
                      color="white"
                      _hover={{ bg: '#1e293b' }}
                      onClick={() => {
                        setSelectMode(false);
                        setSelectedMsgIds([]);
                      }}
                    >
                      <X size={14} /> Cancel
                    </Button>
                    <Text fontSize="xs" fontWeight="bold">
                      {selectedMsgIds.length} message{selectedMsgIds.length === 1 ? '' : 's'} selected
                    </Text>
                  </Flex>
                  <Flex gap={2}>
                    <Button
                      size="xs"
                      bg="#2563eb"
                      color="white"
                      _hover={{ bg: '#1d4ed8' }}
                      disabled={selectedMsgIds.length === 0}
                      onClick={() => setForwardMsgIds(selectedMsgIds)}
                    >
                      <Forward size={13} /> Forward
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      color="white"
                      borderColor="#475569"
                      _hover={{ bg: '#1e293b' }}
                      disabled={selectedMsgIds.length === 0}
                      onClick={() => {
                        selectedMsgIds.forEach((id) => toggleStarChatMessage(id));
                        setSelectMode(false);
                        setSelectedMsgIds([]);
                        flashNotice('Updated starred messages');
                      }}
                    >
                      <Star size={13} /> Star
                    </Button>
                    <Button
                      size="xs"
                      bg="#dc2626"
                      color="white"
                      _hover={{ bg: '#b91c1c' }}
                      disabled={selectedMsgIds.length === 0}
                      onClick={() => {
                        selectedMsgIds.forEach((id) => deleteChatMessage(id, false));
                        setSelectMode(false);
                        setSelectedMsgIds([]);
                        flashNotice('Deleted selected messages');
                      }}
                    >
                      <Trash2 size={13} /> Delete
                    </Button>
                  </Flex>
                </Flex>
              )}

              {/* ==================== BOTTOM COMPOSER DOCK ==================== */}
              {!selectMode && (
                <Box bg="#f8fafc" borderTop="1px solid #e2e8f0" px={{ base: 2.5, md: 4 }} py={2.5} position="relative">
                  {/* @Mention Autocomplete Popup */}
                  {mentionCandidates.length > 0 && (
                    <Box
                      position="absolute"
                      bottom="100%"
                      left="16px"
                      mb={1.5}
                      w="260px"
                      bg="white"
                      border="1px solid #cbd5e1"
                      borderRadius="10px"
                      boxShadow="lg"
                      py={1}
                      zIndex={40}
                    >
                      <Text fontSize="10px" fontWeight="bold" color="#64748b" px={3} py={1}>
                        MENTION COLLEAGUE
                      </Text>
                      {mentionCandidates.map((emp) => (
                        <Flex
                          key={emp.id}
                          as="button"
                          w="100%"
                          align="center"
                          gap={2}
                          px={3}
                          py={1.5}
                          _hover={{ bg: '#eff6ff' }}
                          cursor="pointer"
                          textAlign="left"
                          onClick={() => insertMention(emp.name)}
                        >
                          <Flex
                            w="24px"
                            h="24px"
                            borderRadius="6px"
                            bg={getSenderColor(emp.name)}
                            color="white"
                            fontSize="9px"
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
                      ))}
                    </Box>
                  )}

                  {/* Emoji Picker Popup */}
                  {showEmojiPicker && (
                    <Box
                      position="absolute"
                      bottom="100%"
                      left="16px"
                      mb={1.5}
                      w="300px"
                      bg="white"
                      border="1px solid #cbd5e1"
                      borderRadius="12px"
                      boxShadow="xl"
                      p={3}
                      zIndex={45}
                    >
                      <Flex gap={1} mb={2} pb={1.5} borderBottom="1px solid #f1f5f9" overflowX="auto">
                        {EMOJI_CATEGORIES.map((cat, idx) => (
                          <Button
                            key={cat.label}
                            size="xs"
                            variant={emojiCategoryIdx === idx ? 'solid' : 'ghost'}
                            colorPalette={emojiCategoryIdx === idx ? 'blue' : 'gray'}
                            onClick={() => setEmojiCategoryIdx(idx)}
                            whiteSpace="nowrap"
                          >
                            {cat.label}
                          </Button>
                        ))}
                      </Flex>
                      <Flex flexWrap="wrap" gap={1}>
                        {EMOJI_CATEGORIES[emojiCategoryIdx].emojis.map((emoji) => (
                          <Box
                            key={emoji}
                            as="button"
                            fontSize="18px"
                            p={1.5}
                            borderRadius="6px"
                            cursor="pointer"
                            _hover={{ bg: '#f1f5f9' }}
                            onClick={() => {
                              handleInputChange(`${inputText}${emoji}`);
                              textareaRef.current?.focus();
                            }}
                          >
                            {emoji}
                          </Box>
                        ))}
                      </Flex>
                    </Box>
                  )}

                  {/* Attachment Popover */}
                  {showAttachMenu && (
                    <Box
                      position="absolute"
                      bottom="100%"
                      left="54px"
                      mb={1.5}
                      w="210px"
                      bg="white"
                      border="1px solid #cbd5e1"
                      borderRadius="10px"
                      boxShadow="lg"
                      py={1.5}
                      zIndex={45}
                    >
                      <Button
                        size="xs"
                        variant="ghost"
                        w="100%"
                        justifyContent="flex-start"
                        px={3}
                        onClick={() => {
                          imageInputRef.current?.click();
                          setShowAttachMenu(false);
                        }}
                      >
                        <ImageIcon size={14} color="#2563eb" /> Photo / Image
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        w="100%"
                        justifyContent="flex-start"
                        px={3}
                        onClick={() => {
                          fileInputRef.current?.click();
                          setShowAttachMenu(false);
                        }}
                      >
                        <FileText size={14} color="#0f172a" /> Document / File
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        w="100%"
                        justifyContent="flex-start"
                        px={3}
                        onClick={() => {
                          setShowPollModal(true);
                          setShowAttachMenu(false);
                        }}
                      >
                        <BarChart3 size={14} color="#2563eb" /> Create Live Poll
                      </Button>
                    </Box>
                  )}

                  {/* Reply / Edit / Attachment Banners */}
                  {replyingTo && (
                    <Flex
                      align="center"
                      justify="space-between"
                      px={3}
                      py={1.5}
                      mb={2}
                      bg="white"
                      border="1px solid #e2e8f0"
                      borderRadius="8px"
                    >
                      <Box minW="0">
                        <Text fontSize="10px" fontWeight="bold" color="#2563eb">
                          Replying to {replyingTo.sender}
                        </Text>
                        <Text fontSize="xs" color="#475569" truncate>
                          {replyingTo.message || replyingTo.attachmentName || 'Message'}
                        </Text>
                      </Box>
                      <Button size="xs" variant="ghost" onClick={() => setReplyingTo(null)}>
                        <X size={13} />
                      </Button>
                    </Flex>
                  )}

                  {editingMessage && (
                    <Flex
                      align="center"
                      justify="space-between"
                      px={3}
                      py={1.5}
                      mb={2}
                      bg="#eff6ff"
                      border="1px solid #bfdbfe"
                      borderRadius="8px"
                    >
                      <Text fontSize="xs" fontWeight="semibold" color="#1d4ed8">
                        Editing your message — Press Enter to save or Esc to cancel
                      </Text>
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => {
                          setEditingMessage(null);
                          setInputText('');
                        }}
                      >
                        <X size={13} />
                      </Button>
                    </Flex>
                  )}

                  {pendingAttachment && (
                    <Flex
                      align="center"
                      justify="space-between"
                      px={3}
                      py={2}
                      mb={2}
                      bg="white"
                      border="1px solid #cbd5e1"
                      borderRadius="8px"
                    >
                      <Flex align="center" gap={2} minW="0">
                        <Paperclip size={14} color="#2563eb" />
                        <Text fontSize="xs" fontWeight="semibold" color="#0f172a" truncate>
                          {pendingAttachment.name}
                        </Text>
                        <Text fontSize="10px" color="#64748b">({pendingAttachment.size})</Text>
                      </Flex>
                      <Button size="xs" variant="ghost" color="#dc2626" onClick={() => setPendingAttachment(null)}>
                        <X size={13} />
                      </Button>
                    </Flex>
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
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip,.dwg,.png,.jpg,.jpeg,.webp"
                    style={{ display: 'none' }}
                    onChange={handleFileSelected}
                  />

                  {/* Voice Recorder OR Standard Message Composer */}
                  {isRecordingVoice ? (
                    <VoiceRecorderBar
                      onCancel={() => setIsRecordingVoice(false)}
                      onSendVoice={handleSendVoiceNote}
                    />
                  ) : (
                    <Flex align="flex-end" gap={2}>
                      <Flex gap={0.5} pb={0.5}>
                        <Button
                          size="xs"
                          variant="ghost"
                          color={showEmojiPicker ? '#2563eb' : '#475569'}
                          p={2}
                          title="Emoji"
                          onClick={() => {
                            setShowEmojiPicker((v) => !v);
                            setShowAttachMenu(false);
                          }}
                        >
                          <Smile size={17} />
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          color={showAttachMenu ? '#2563eb' : '#475569'}
                          p={2}
                          title="Attach file, image, or poll"
                          onClick={() => {
                            setShowAttachMenu((v) => !v);
                            setShowEmojiPicker(false);
                          }}
                        >
                          <Paperclip size={17} />
                        </Button>
                      </Flex>

                      <Box flex="1">
                        <Textarea
                          ref={textareaRef}
                          rows={1}
                          size="sm"
                          bg="white"
                          border="1px solid #cbd5e1"
                          borderRadius="10px"
                          resize="none"
                          minH="38px"
                          maxH="110px"
                          py={2}
                          px={3}
                          fontSize="13px"
                          placeholder={`Message ${activeConversation.title}… (*bold*, _italic_, @mention)`}
                          value={inputText}
                          onChange={(e) => handleInputChange(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSendOrSave();
                            }
                          }}
                        />
                      </Box>

                      {inputText.trim() || pendingAttachment || editingMessage ? (
                        <Button
                          size="sm"
                          h="38px"
                          px={4}
                          borderRadius="10px"
                          bg="#2563eb"
                          color="white"
                          _hover={{ bg: '#1d4ed8' }}
                          onClick={() => handleSendOrSave()}
                        >
                          <Send size={15} />
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          h="38px"
                          px={3.5}
                          borderRadius="10px"
                          bg="#0f172a"
                          color="white"
                          _hover={{ bg: '#1e293b' }}
                          title="Record voice note"
                          onClick={() => setIsRecordingVoice(true)}
                        >
                          <Mic size={16} />
                        </Button>
                      )}
                    </Flex>
                  )}
                </Box>
              )}
            </>
          )}
        </Flex>

        {/* ==================== RIGHT DRAWER: THREAD INFO / STARRED / RECEIPTS ==================== */}
        {activeConversation && (
          <ChatInfoDrawer
            mode={drawerMode}
            onClose={() => setDrawerMode(null)}
            isGroup={activeConversation.kind === 'group'}
            threadTitle={activeConversation.title}
            threadSubtitle={activeConversation.subtitle}
            threadDescription={
              activeConversation.group?.description ||
              (activeConversation.kind === 'dm'
                ? 'In-house corporate direct conversation.'
                : 'Internal workspace group conversation.')
            }
            avatarColor={activeConversation.avatarColor}
            companyLogo={activeCompany?.logoPath}
            activeGroup={activeConversation.group || null}
            dmEmployee={activeConversation.employee || null}
            canEditGroup={canEditActiveGroup}
            channelMessages={activeMessages}
            starredMessages={starredMessages}
            inspectingMessage={inspectingMessage}
            employees={employees}
            currentUserName={currentUserName}
            onlineNames={onlineNames}
            isMuted={activeConversation.isMuted}
            isArchived={activeConversation.isArchived}
            onToggleMute={() => togglePrefList('mutedChats', activeConversation.id)}
            onToggleArchive={() => togglePrefList('archivedChats', activeConversation.id)}
            onStartCall={startCall}
            onExportChat={() => {
              exportChatTranscript(activeConversation.title, activeMessages);
              flashNotice('Transcript exported');
            }}
            onClearChat={() => {
              clearChannelMessages(activeConversation.id);
              flashNotice('Messages cleared for you');
            }}
            onUpdateGroup={(updates) => {
              if (activeConversation.group) {
                updateChatGroup(activeConversation.group.id, updates);
                flashNotice('Group details updated');
              }
            }}
            onLeaveGroup={() => {
              if (activeConversation.group && activeConversation.group.id !== COMPANY_GROUP_ID) {
                leaveChatGroup(activeConversation.group.id);
                setActiveChannelId(COMPANY_GROUP_ID);
                setDrawerMode(null);
                flashNotice(`Left ${activeConversation.title}`);
              }
            }}
            onOpenDirectChat={(name) => {
              openDirectChatWith(name);
              setDrawerMode(null);
            }}
            onMentionMember={(name) => {
              appendMentionTag(name);
              setDrawerMode(null);
            }}
            onJumpToMessage={(msg) => {
              jumpToMessage(msg);
              setDrawerMode(null);
            }}
            onOpenImage={(msg) => setLightboxMessage(msg)}
            onDownloadAttachment={handleDownloadAttachment}
          />
        )}
      </Flex>

      {/* ==================== MODALS & CALL OVERLAY ==================== */}
      <NewDirectChatModal
        isOpen={showNewDirectModal}
        onClose={() => setShowNewDirectModal(false)}
        employees={employees}
        currentUserName={currentUserName}
        onlineNames={onlineNames}
        onSelectEmployee={openDirectChatWith}
        onOpenNewGroup={() => setShowNewGroupModal(true)}
      />

      <NewGroupModal
        isOpen={showNewGroupModal}
        onClose={() => setShowNewGroupModal(false)}
        employees={employees}
        currentUserName={currentUserName}
        onCreateGroup={handleCreateGroup}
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
        groups={chatGroups}
        employees={employees}
        currentUserName={currentUserName}
        getDmId={(otherName) => getDirectChannelId(currentUserName, otherName)}
        onForward={handleForwardConfirm}
      />

      <ImageLightboxModal
        message={lightboxMessage}
        onClose={() => setLightboxMessage(null)}
        onDownload={handleDownloadAttachment}
      />

      <CallOverlayModal
        call={activeCall}
        currentUserName={currentUserName}
        onEndCall={handleEndCall}
      />
    </Box>
  );
};
