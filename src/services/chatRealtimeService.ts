import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabase } from './supabaseClient';
import { mapRowFromDb } from './supabaseService';
import type { ChatGroup, ChatMessage, ChatPresenceUser } from '../types';

export type ChatRealtimeStatus = 'connected' | 'connecting' | 'local_sync' | 'disconnected';

export type ChatRealtimeEvent =
  | { type: 'chat:message'; message: ChatMessage; senderClientId: string }
  | { type: 'chat:update'; message: ChatMessage; senderClientId: string }
  | { type: 'chat:delete'; messageId: number; forEveryone: boolean; actor: string; senderClientId: string }
  | { type: 'chat:typing'; channelId: string; userName: string; isTyping: boolean; senderClientId: string }
  | { type: 'chat:read'; channelId: string; readerName: string; readAt: string; messageIds: number[]; senderClientId: string }
  | { type: 'chat:group_upsert'; group: ChatGroup; senderClientId: string }
  | { type: 'chat:presence_ping'; user: ChatPresenceUser; senderClientId: string };

interface RealtimeCallbacks {
  onEvent: (event: ChatRealtimeEvent) => void;
  onPresenceChange: (users: ChatPresenceUser[]) => void;
  onStatusChange: (status: ChatRealtimeStatus) => void;
}

const CLIENT_ID = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

class ChatRealtimeService {
  private supabaseChannel: RealtimeChannel | null = null;
  private localBroadcast: BroadcastChannel | null = null;
  private localPresenceMap = new Map<string, { user: ChatPresenceUser; expiresAt: number }>();
  private supabasePresenceUsers: ChatPresenceUser[] = [];
  private presenceSweepTimer: ReturnType<typeof setInterval> | null = null;
  private activeCompanyId: number | null = null;
  private activeUser: ChatPresenceUser | null = null;
  private callbacks: RealtimeCallbacks | null = null;

  getClientId(): string {
    return CLIENT_ID;
  }

  connect(companyId: number, user: Omit<ChatPresenceUser, 'key' | 'onlineAt'>, callbacks: RealtimeCallbacks): void {
    this.disconnect();

    this.activeCompanyId = companyId;
    this.callbacks = callbacks;
    this.activeUser = {
      ...user,
      key: `${user.userId ?? user.name}_${CLIENT_ID}`,
      onlineAt: new Date().toISOString()
    };

    callbacks.onStatusChange('connecting');

    // 1. Same-origin BroadcastChannel for instant multi-tab real-time sync
    if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
      try {
        this.localBroadcast = new BroadcastChannel(`erp_team_chat_${companyId}`);
        this.localBroadcast.onmessage = (ev: MessageEvent<ChatRealtimeEvent>) => {
          const data = ev.data;
          if (!data || data.senderClientId === CLIENT_ID) return;
          if (data.type === 'chat:presence_ping') {
            this.localPresenceMap.set(data.user.key, {
              user: data.user,
              expiresAt: Date.now() + 20000
            });
            this.emitMergedPresence();
            return;
          }
          this.callbacks?.onEvent(data);
        };
        // Announce presence to other local tabs
        this.localBroadcast.postMessage({
          type: 'chat:presence_ping',
          user: this.activeUser,
          senderClientId: CLIENT_ID
        } satisfies ChatRealtimeEvent);
      } catch {
        this.localBroadcast = null;
      }
    }

    // Periodic presence heartbeat & cleanup for local multi-tab presence
    this.presenceSweepTimer = setInterval(() => {
      const now = Date.now();
      let changed = false;
      for (const [k, entry] of this.localPresenceMap.entries()) {
        if (entry.expiresAt < now) {
          this.localPresenceMap.delete(k);
          changed = true;
        }
      }
      if (this.localBroadcast && this.activeUser) {
        try {
          this.localBroadcast.postMessage({
            type: 'chat:presence_ping',
            user: this.activeUser,
            senderClientId: CLIENT_ID
          } satisfies ChatRealtimeEvent);
        } catch {
          // Ignore closed channel
        }
      }
      if (changed) this.emitMergedPresence();
    }, 8000);

    // 2. Supabase Realtime Channel (WebSockets: Presence + Broadcast + Postgres Changes)
    const supabase = getSupabase();
    if (!supabase) {
      this.emitMergedPresence();
      callbacks.onStatusChange('local_sync');
      return;
    }

    const channelName = `erp-team-chat-company-${companyId}`;
    const channel = supabase.channel(channelName, {
      config: {
        broadcast: { self: false },
        presence: { key: this.activeUser.key }
      }
    });

    // Listen for broadcast events (messages, edits, deletes, reactions, typing, read receipts, polls, groups)
    channel.on('broadcast', { event: 'erp_chat_event' }, ({ payload }) => {
      const ev = payload as ChatRealtimeEvent | undefined;
      if (!ev || ev.senderClientId === CLIENT_ID) return;
      this.callbacks?.onEvent(ev);
    });

    // Listen for live Postgres inserts/updates on public.chat_messages (e.g. from another device or workflow)
    channel.on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `company_id=eq.${companyId}`
      },
      (payload) => {
        if (!payload.new) return;
        const mapped = mapRowFromDb<ChatMessage>(payload.new as Record<string, any>);
        if (mapped && mapped.id) {
          this.callbacks?.onEvent({
            type: 'chat:message',
            message: mapped,
            senderClientId: 'postgres_changes'
          });
        }
      }
    );

    channel.on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'chat_messages',
        filter: `company_id=eq.${companyId}`
      },
      (payload) => {
        if (!payload.new) return;
        const mapped = mapRowFromDb<ChatMessage>(payload.new as Record<string, any>);
        if (mapped && mapped.id) {
          this.callbacks?.onEvent({
            type: 'chat:update',
            message: mapped,
            senderClientId: 'postgres_changes'
          });
        }
      }
    );

    // Real-time Presence sync
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<ChatPresenceUser>();
      const users: ChatPresenceUser[] = [];
      for (const list of Object.values(state)) {
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item && item.name) {
              users.push(item);
            }
          }
        }
      }
      this.supabasePresenceUsers = users;
      this.emitMergedPresence();
    });

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        callbacks.onStatusChange('connected');
        if (this.activeUser) {
          try {
            await channel.track(this.activeUser);
          } catch {
            // Presence tracking optional if disabled
          }
        }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        callbacks.onStatusChange(this.localBroadcast ? 'local_sync' : 'disconnected');
      }
    });

    this.supabaseChannel = channel;
    this.emitMergedPresence();
  }

  updateActiveChannel(channelId: string): void {
    if (!this.activeUser) return;
    this.activeUser = { ...this.activeUser, activeChannelId: channelId };
    if (this.supabaseChannel) {
      this.supabaseChannel.track(this.activeUser).catch(() => {});
    }
    if (this.localBroadcast) {
      try {
        this.localBroadcast.postMessage({
          type: 'chat:presence_ping',
          user: this.activeUser,
          senderClientId: CLIENT_ID
        } satisfies ChatRealtimeEvent);
      } catch {
        // Ignore
      }
    }
    this.emitMergedPresence();
  }

  emit(event: ChatRealtimeEvent): void {
    // 1. Broadcast over same-origin tabs
    if (this.localBroadcast) {
      try {
        this.localBroadcast.postMessage(event);
      } catch {
        // Ignore
      }
    }
    // 2. Broadcast over Supabase Realtime WebSocket
    if (this.supabaseChannel) {
      this.supabaseChannel
        .send({
          type: 'broadcast',
          event: 'erp_chat_event',
          payload: event
        })
        .catch(() => {});
    }
  }

  private emitMergedPresence(): void {
    const byName = new Map<string, ChatPresenceUser>();
    if (this.activeUser) {
      byName.set(this.activeUser.name.toLowerCase(), this.activeUser);
    }
    for (const entry of this.localPresenceMap.values()) {
      byName.set(entry.user.name.toLowerCase(), entry.user);
    }
    for (const u of this.supabasePresenceUsers) {
      byName.set(u.name.toLowerCase(), u);
    }
    this.callbacks?.onPresenceChange(Array.from(byName.values()));
  }

  disconnect(): void {
    if (this.presenceSweepTimer) {
      clearInterval(this.presenceSweepTimer);
      this.presenceSweepTimer = null;
    }
    if (this.localBroadcast) {
      try {
        this.localBroadcast.close();
      } catch {
        // Ignore
      }
      this.localBroadcast = null;
    }
    if (this.supabaseChannel) {
      const supabase = getSupabase();
      if (supabase) {
        supabase.removeChannel(this.supabaseChannel).catch(() => {});
      }
      this.supabaseChannel = null;
    }
    this.localPresenceMap.clear();
    this.supabasePresenceUsers = [];
    this.activeCompanyId = null;
  }
}

export const chatRealtimeService = new ChatRealtimeService();
