import React from 'react';
import type { ChatMessage } from '../../types';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

export const EMOJI_CATEGORIES: Array<{ label: string; emojis: string[] }> = [
  {
    label: 'Frequently Used',
    emojis: ['👍', '❤️', '😂', '🙏', '🔥', '✅', '👌', '👏', '🎉', '💪', '🤝', '👷']
  },
  {
    label: 'Smileys',
    emojis: ['😀', '😃', '😄', '😁', '😊', '🙂', '😉', '😎', '🤔', '😮', '😅', '😢', '😭', '😤', '🥳', '🤯']
  },
  {
    label: 'Site & Engineering',
    emojis: ['🏗️', '🧱', '🚧', '🚚', '🚜', '🛠️', '📐', '📏', '📋', '📦', '🏢', '⚡', '🔧', '🦺', '⛑️', '📍']
  },
  {
    label: 'Office & Status',
    emojis: ['📄', '📊', '💰', '🗓️', '⏰', '📌', '🔒', '✔️', '❌', '⚠️', '🚨', '💡', '📞', '📧', '⭐', '🚀']
  }
];

const SENDER_COLORS = [
  '#0284c7',
  '#059669',
  '#7c3aed',
  '#d97706',
  '#dc2626',
  '#0d9488',
  '#c026d3',
  '#ea580c',
  '#2563eb'
];

export function getSenderColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SENDER_COLORS[Math.abs(hash) % SENDER_COLORS.length];
}

export function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function getDirectChannelId(userA: string, userB: string): string {
  const slugA = userA.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const slugB = userB.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const sorted = [slugA, slugB].sort();
  return `dm:${sorted[0]}__${sorted[1]}`;
}

export function getLegacyDirectChannelId(otherUser: string): string {
  return `dm-${otherUser.trim().toLowerCase().replace(/\s+/g, '-')}`;
}

export function messageBelongsToDirectChat(msg: ChatMessage, currentUser: string, otherUser: string): boolean {
  const chan = msg.channelId || '';
  const canonical = getDirectChannelId(currentUser, otherUser);
  const legacyOther = getLegacyDirectChannelId(otherUser);
  const legacySelf = getLegacyDirectChannelId(currentUser);
  if (chan === canonical) return true;
  if (chan === legacyOther) return true;
  if (chan === legacySelf && msg.sender === otherUser) return true;
  return false;
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function getMessageDateLabel(msg: ChatMessage): string {
  if (!msg.createdAtIso) return 'Today';
  const date = new Date(msg.createdAtIso);
  if (Number.isNaN(date.getTime())) return 'Today';

  const now = new Date();
  const todayStr = now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (date.toDateString() === todayStr) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric'
  });
}

export function getMessagePreviewText(msg?: ChatMessage): string {
  if (!msg) return 'No messages yet';
  if (msg.deletedForEveryone) return 'This message was deleted';
  if (msg.messageType === 'voice') return `Voice message (${formatDuration(msg.voiceDuration || 0)})`;
  if (msg.messageType === 'poll' && msg.poll) return `Poll: ${msg.poll.question}`;
  if (msg.messageType === 'image' || msg.attachmentType?.startsWith('image/')) {
    return msg.message ? `Photo · ${msg.message}` : `Photo · ${msg.attachmentName || 'Image'}`;
  }
  if (msg.attachmentName) {
    return msg.message ? `${msg.attachmentName} · ${msg.message}` : msg.attachmentName;
  }
  return msg.message || 'Message';
}

export function isImageAttachment(msg: ChatMessage): boolean {
  if (msg.messageType === 'image') return true;
  if (msg.attachmentType?.startsWith('image/')) return true;
  const lower = (msg.attachmentName || '').toLowerCase();
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/.test(lower);
}

export function extractLinksFromText(text: string): string[] {
  const matches = (text || '').match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi);
  return matches ? Array.from(new Set(matches)) : [];
}

/**
 * Safely renders WhatsApp-style inline text formatting (*bold*, _italic_, ~strike~, `code`, @mentions, URLs, and search highlights)
 * strictly using React elements (never dangerouslySetInnerHTML).
 */
export function renderFormattedMessageText(text: string, searchQuery?: string): React.ReactNode {
  if (!text) return null;

  const tokenRegex =
    /(https?:\/\/[^\s]+|\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|`[^`\n]+`|@[A-Za-z][A-Za-z0-9._'-]*(?:\s[A-Za-z][A-Za-z0-9._'-]*)?)/g;

  const highlightSearch = (segment: string, keyPrefix: string): React.ReactNode => {
    const q = (searchQuery || '').trim();
    if (!q) return segment;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = segment.split(new RegExp(`(${escaped})`, 'gi'));
    if (parts.length === 1) return segment;
    return parts.map((p, idx) =>
      p.toLowerCase() === q.toLowerCase() ? (
        <mark
          key={`${keyPrefix}-h-${idx}`}
          style={{ backgroundColor: '#fef08a', color: '#0f172a', borderRadius: '2px', padding: '0 2px' }}
        >
          {p}
        </mark>
      ) : (
        <React.Fragment key={`${keyPrefix}-t-${idx}`}>{p}</React.Fragment>
      )
    );
  };

  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^https?:\/\//i.test(part)) {
      return (
        <a
          key={`url-${idx}`}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: '#0284c7', textDecoration: 'underline', wordBreak: 'break-all' }}
        >
          {highlightSearch(part, `u-${idx}`)}
        </a>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <strong key={`b-${idx}`}>{highlightSearch(part.slice(1, -1), `b-${idx}`)}</strong>;
    }
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return <em key={`i-${idx}`}>{highlightSearch(part.slice(1, -1), `i-${idx}`)}</em>;
    }
    if (part.startsWith('~') && part.endsWith('~') && part.length > 2) {
      return <del key={`s-${idx}`}>{highlightSearch(part.slice(1, -1), `s-${idx}`)}</del>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={`c-${idx}`}
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.08)',
            padding: '1px 5px',
            borderRadius: '4px',
            fontFamily: 'monospace',
            fontSize: '0.9em'
          }}
        >
          {highlightSearch(part.slice(1, -1), `c-${idx}`)}
        </code>
      );
    }
    if (part.startsWith('@') && part.length > 1) {
      return (
        <span
          key={`m-${idx}`}
          style={{
            color: '#0369a1',
            fontWeight: 600,
            backgroundColor: 'rgba(2, 132, 199, 0.1)',
            borderRadius: '4px',
            padding: '0 3px'
          }}
        >
          {highlightSearch(part, `m-${idx}`)}
        </span>
      );
    }
    return <React.Fragment key={`p-${idx}`}>{highlightSearch(part, `p-${idx}`)}</React.Fragment>;
  });
}

export function exportChatTranscript(chatTitle: string, messages: ChatMessage[]): void {
  const lines = [
    `WhatsApp-Style ERP Team Chat Export`,
    `Conversation: ${chatTitle}`,
    `Exported: ${new Date().toLocaleString()}`,
    `Messages: ${messages.length}`,
    `------------------------------------------------------------`,
    ''
  ];

  messages.forEach((m) => {
    const datePart = m.createdAtIso ? new Date(m.createdAtIso).toLocaleDateString() : 'Today';
    const body = m.deletedForEveryone
      ? '[Deleted message]'
      : m.poll
      ? `[Poll] ${m.poll.question} (${m.poll.options.map((o) => `${o.text}: ${o.votes.length}`).join(', ')})`
      : m.messageType === 'voice'
      ? `[Voice Message - ${formatDuration(m.voiceDuration || 0)}]`
      : m.message;
    const attach = m.attachmentName ? ` [Attachment: ${m.attachmentName}]` : '';
    lines.push(`[${datePart}, ${m.timestamp}] ${m.sender} (${m.role}): ${body}${attach}`);
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${chatTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_chat_export.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
