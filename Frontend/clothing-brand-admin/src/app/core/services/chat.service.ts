import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import * as signalR from '@microsoft/signalr';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { DemoModeService } from './demo-mode.service';
import {
  ChatConversation,
  ChatConversationWithMessages,
  ChatMessage
} from '../models/chat.model';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  totalUnread?: number;
}

const GUEST_TOKEN_KEY = 'chat_guest_token';

/**
 * One-stop service for the in-app chat. Wraps:
 *  - REST endpoints under /api/chat
 *  - The SignalR /hubs/chat connection (lazy: only connects when the consumer calls connect()).
 *
 * Connection identity follows the rest of the app's convention: userId/userRole when
 * authenticated, or guestToken (browser-generated, persisted to localStorage) when not.
 */
@Injectable({ providedIn: 'root' })
export class ChatService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private demo = inject(DemoModeService);

  private apiUrl = environment.apiUrl;                                  // .../api
  private hubUrl = this.apiUrl.replace(/\/api\/?$/, '') + '/hubs/chat'; // .../hubs/chat

  private connection: signalR.HubConnection | null = null;
  private joinedConversationIds = new Set<string>();

  // Public reactive state for UI consumers.
  connectionState = signal<signalR.HubConnectionState>(signalR.HubConnectionState.Disconnected);
  lastMessage = signal<ChatMessage | null>(null);
  lastConversationUpdate = signal<ChatConversation | null>(null);
  lastReadEvent = signal<{ conversationId: string; readerRole: 'customer' | 'admin' } | null>(null);
  // Fired when a conversation is removed (admin deleted or auto-purged). Components
  // observe this to drop the row from their list and reset open threads.
  lastDeletedConversation = signal<string | null>(null);

  // ----- Guest token management -----

  /**
   * Returns the persistent guest token, creating + caching one in localStorage on first
   * call. Only used when the visitor isn't logged in.
   */
  getOrCreateGuestToken(): string {
    let token = localStorage.getItem(GUEST_TOKEN_KEY);
    if (!token) {
      token = (crypto.randomUUID?.() ?? this.fallbackUuid());
      localStorage.setItem(GUEST_TOKEN_KEY, token);
    }
    return token;
  }

  private fallbackUuid(): string {
    return 'g-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  // ----- REST API -----

  /** Create-or-get the active conversation for the current visitor. */
  startConversation(opts: { guestName?: string; guestEmail?: string } = {}): Observable<ChatConversationWithMessages> {
    const body: Record<string, unknown> = {
      guestName: opts.guestName,
      guestEmail: opts.guestEmail
    };

    const userId = this.authService.getUserId();
    if (userId) {
      body['userId'] = userId;
    } else {
      body['guestToken'] = this.getOrCreateGuestToken();
    }

    return this.http
      .post<ApiResponse<ChatConversationWithMessages>>(`${this.apiUrl}/chat/conversations/start`, body)
      .pipe(map(r => this.unwrap(r)));
  }

  /** Admin only — list all conversations. */
  listConversations(page = 1, pageSize = 50): Observable<{ conversations: ChatConversation[]; totalUnread: number }> {
    return this.http
      .get<ApiResponse<ChatConversation[]>>(`${this.apiUrl}/chat/conversations`, { params: { page, pageSize } })
      .pipe(map(r => ({
        conversations: r.data ?? [],
        totalUnread: r.totalUnread ?? 0
      })));
  }

  /** Fetch a conversation's message history. */
  getMessages(conversationId: string): Observable<ChatMessage[]> {
    const params = this.identityParams();
    return this.http
      .get<ApiResponse<ChatMessage[]>>(`${this.apiUrl}/chat/conversations/${conversationId}/messages`, { params })
      .pipe(map(r => r.data ?? []));
  }

  /** Send a message. Server persists, then SignalR-broadcasts to the conversation room. */
  sendMessage(conversationId: string, content: string): Observable<ChatMessage> {
    const params = this.identityParams();
    return this.http
      .post<ApiResponse<ChatMessage>>(
        `${this.apiUrl}/chat/conversations/${conversationId}/messages`,
        { content },
        { params }
      )
      .pipe(map(r => this.unwrap(r)));
  }

  /** Mark the other party's messages as read. */
  markAsRead(conversationId: string): Observable<void> {
    const params = this.identityParams();
    return this.http
      .post<ApiResponse<void>>(`${this.apiUrl}/chat/conversations/${conversationId}/mark-read`, {}, { params })
      .pipe(map(() => undefined));
  }

  /** Admin only — permanently delete a conversation and its message history. */
  deleteConversation(conversationId: string): Observable<void> {
    return this.http
      .delete<ApiResponse<void>>(`${this.apiUrl}/chat/conversations/${conversationId}`)
      .pipe(map(() => undefined));
  }

  // ----- SignalR hub -----

  /**
   * Open the hub connection. Safe to call repeatedly — returns the existing connection
   * if already connecting/connected.
   */
  async connect(): Promise<void> {
    // Live chat is always the real store's, so the demo inbox stays on sample messages only.
    if (this.demo.active() && !location.pathname.startsWith('/shop')) return;

    if (this.connection &&
        (this.connection.state === signalR.HubConnectionState.Connected ||
         this.connection.state === signalR.HubConnectionState.Connecting)) {
      return;
    }

    const url = `${this.hubUrl}${this.buildHubQueryString()}`;

    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(url)
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    this.connection.on('MessageReceived', (msg: ChatMessage) => this.lastMessage.set(msg));
    this.connection.on('ConversationUpdated', (conv: ChatConversation) => this.lastConversationUpdate.set(conv));
    this.connection.on('MessagesRead', (evt: { conversationId: string; readerRole: 'customer' | 'admin' }) => {
      this.lastReadEvent.set(evt);
    });
    // Single conversation deleted (admin action or its own broadcast).
    this.connection.on('ConversationDeleted', (evt: { conversationId: string }) => {
      this.joinedConversationIds.delete(evt.conversationId);
      this.lastDeletedConversation.set(evt.conversationId);
    });
    // Bulk delete from the cleanup sweep — emit one signal per id so consumers can
    // de-duplicate against their existing handler.
    this.connection.on('ConversationsDeleted', (evt: { conversationIds: string[] }) => {
      for (const id of evt.conversationIds ?? []) {
        this.joinedConversationIds.delete(id);
        this.lastDeletedConversation.set(id);
      }
    });

    this.connection.onreconnecting(() => this.connectionState.set(signalR.HubConnectionState.Reconnecting));
    this.connection.onreconnected(async () => {
      this.connectionState.set(signalR.HubConnectionState.Connected);
      // Re-join previously subscribed rooms after reconnect; SignalR doesn't restore groups.
      for (const id of this.joinedConversationIds) {
        try { await this.connection!.invoke('JoinConversation', id); } catch { /* ignored */ }
      }
    });
    this.connection.onclose(() => this.connectionState.set(signalR.HubConnectionState.Disconnected));

    this.connectionState.set(signalR.HubConnectionState.Connecting);
    await this.connection.start();
    this.connectionState.set(signalR.HubConnectionState.Connected);
  }

  /** Subscribe to live updates for a specific conversation. */
  async joinConversation(conversationId: string): Promise<void> {
    await this.connect();
    if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) return;
    await this.connection.invoke('JoinConversation', conversationId);
    this.joinedConversationIds.add(conversationId);
  }

  async leaveConversation(conversationId: string): Promise<void> {
    if (!this.connection || this.connection.state !== signalR.HubConnectionState.Connected) return;
    try { await this.connection.invoke('LeaveConversation', conversationId); } catch { /* ignored */ }
    this.joinedConversationIds.delete(conversationId);
  }

  async disconnect(): Promise<void> {
    if (!this.connection) return;
    try { await this.connection.stop(); } catch { /* ignored */ }
    this.joinedConversationIds.clear();
    this.connection = null;
    this.connectionState.set(signalR.HubConnectionState.Disconnected);
  }

  // ----- helpers -----

  private buildHubQueryString(): string {
    const userId = this.authService.getUserId();
    const userRole = this.authService.getUserRole();
    const params = new URLSearchParams();

    if (userId) params.set('userId', userId);
    if (userRole) params.set('userRole', userRole);
    if (!userId) params.set('guestToken', this.getOrCreateGuestToken());

    const qs = params.toString();
    return qs ? `?${qs}` : '';
  }

  /**
   * Identity params for customer-side REST calls. Admin calls inherit identity from
   * the X-User-Id / X-User-Role headers added by the auth interceptor.
   */
  private identityParams(): Record<string, string> {
    const params: Record<string, string> = {};
    const userId = this.authService.getUserId();
    const role = this.authService.getUserRole();

    if (role !== 'Admin') {
      if (userId) params['userId'] = userId;
      else params['guestToken'] = this.getOrCreateGuestToken();
    }
    return params;
  }

  private unwrap<T>(r: ApiResponse<T>): T {
    if (!r.success || r.data === undefined) {
      throw new Error(r.message ?? 'Request failed');
    }
    return r.data;
  }
}
