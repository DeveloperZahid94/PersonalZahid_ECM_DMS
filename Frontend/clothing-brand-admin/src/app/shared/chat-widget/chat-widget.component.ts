import {
  Component, OnInit, OnDestroy, inject, signal, computed, effect, untracked,
  ViewChild, ElementRef, AfterViewChecked
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatService } from '../../core/services/chat.service';
import { AuthService } from '../../core/services/auth.service';
import { ChatConversation, ChatMessage } from '../../core/models/chat.model';

/**
 * Customer-facing floating chat widget. Sits above the WhatsApp FAB on the storefront.
 *
 * Flow:
 *   - Closed state: small chat FAB with optional unread-count badge.
 *   - Click → expand panel. If we haven't started a conversation yet and the visitor is
 *     a guest, show a tiny name/email form first; otherwise start immediately.
 *   - After start: join the SignalR room, fetch history, mark read, listen for new
 *     messages and append them as they arrive.
 */
@Component({
  selector: 'app-chat-widget',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <!-- FAB -->
    <button
      class="chat-fab"
      type="button"
      (click)="togglePanel()"
      [class.has-unread]="unreadCount() > 0"
      [attr.aria-expanded]="panelOpen()"
      aria-label="Open chat with support"
      title="Chat with us">
      @if (panelOpen()) {
        <i class="bi bi-x-lg"></i>
      } @else {
        <i class="bi bi-chat-dots-fill"></i>
        @if (unreadCount() > 0) {
          <span class="chat-badge">{{ unreadCount() }}</span>
        }
      }
    </button>

    <!-- Panel -->
    @if (panelOpen()) {
      <div class="chat-panel" role="dialog" aria-label="Chat with support">
        <header class="chat-header">
          <div class="chat-header-info">
            <div class="chat-avatar">
              <i class="bi bi-headset"></i>
            </div>
            <div>
              <div class="chat-title">Chat with support</div>
              <div class="chat-subtitle">{{ statusText() }}</div>
            </div>
          </div>
          <div class="chat-header-actions">
            @if (conversation()) {
              <button class="chat-icon-btn" (click)="refreshMessages()" [disabled]="refreshing()" aria-label="Refresh chat" title="Refresh">
                <i class="bi bi-arrow-clockwise" [class.spin]="refreshing()"></i>
              </button>
            }
            <button class="chat-icon-btn" (click)="togglePanel()" aria-label="Close chat" title="Minimize">
              <i class="bi bi-dash-lg"></i>
            </button>
          </div>
        </header>

        <!-- Pre-chat form (guest only) -->
        @if (showPreChatForm()) {
          <div class="chat-prechat">
            <p class="chat-prechat-hint">Optional — leave your contact details so we can follow up.</p>
            <input class="chat-input" type="text" placeholder="Your name (optional)" [(ngModel)]="guestName" />
            <input class="chat-input" type="email" placeholder="Email (optional)" [(ngModel)]="guestEmail" />
            <button class="chat-primary-btn" (click)="startChat()" [disabled]="starting()">
              @if (starting()) { Starting… } @else { Start chat }
            </button>
          </div>
        } @else {
          <!-- Message list -->
          <div #messagesEl class="chat-messages">
            @if (loading()) {
              <div class="chat-empty"><span class="chat-spinner"></span><span>Loading…</span></div>
            } @else if (messages().length === 0) {
              <div class="chat-empty">
                <i class="bi bi-chat-square-text"></i>
                <span>Say hi! We usually reply within a few minutes.</span>
              </div>
            } @else {
              @for (msg of messages(); track msg.id) {
                <div class="chat-msg" [class.from-me]="msg.senderRole === 'customer'">
                  <div class="chat-bubble">{{ msg.content }}</div>
                  <div class="chat-meta">{{ formatTime(msg.createdAt) }}</div>
                </div>
              }
            }
          </div>

          <!-- Composer -->
          <form class="chat-composer" (submit)="$event.preventDefault(); send()">
            <input
              class="chat-input"
              type="text"
              placeholder="Type your message…"
              [(ngModel)]="draft"
              name="draft"
              [disabled]="sending() || !conversation()" />
            <button
              type="submit"
              class="chat-send"
              [disabled]="!draft.trim() || sending() || !conversation()"
              aria-label="Send">
              <i class="bi bi-send-fill"></i>
            </button>
          </form>
        }
      </div>
    }
  `,
  styles: [`
    :host { display: contents; }

    /* FAB - positioned ABOVE the WhatsApp FAB which lives at bottom: 24px */
    .chat-fab {
      position: fixed;
      bottom: 92px;
      right: 24px;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      border: none;
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      color: white;
      font-size: 1.5rem;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(37, 99, 235, 0.45);
      z-index: 1500;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    }
    .chat-fab:hover { transform: scale(1.08); box-shadow: 0 8px 24px rgba(37, 99, 235, 0.6); }
    .chat-fab:focus-visible { outline: 3px solid rgba(37, 99, 235, 0.4); outline-offset: 3px; }
    .chat-fab.has-unread { animation: chat-bounce 1.5s ease-in-out infinite; }

    @keyframes chat-bounce {
      0%, 100% { transform: translateY(0); }
      50%      { transform: translateY(-4px); }
    }

    .chat-badge {
      position: absolute;
      top: 0;
      right: 0;
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      border-radius: 10px;
      background: #ef4444;
      color: white;
      font-size: 0.6875rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 0 0 2px white;
    }

    /* Panel */
    .chat-panel {
      position: fixed;
      bottom: 160px;
      right: 24px;
      width: 360px;
      max-width: calc(100vw - 32px);
      height: min(520px, calc(100vh - 200px));
      background: white;
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(0, 0, 0, 0.05);
      z-index: 1499;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      animation: chat-slide 0.2s ease;
    }

    @keyframes chat-slide {
      from { opacity: 0; transform: translateY(8px); }
      to   { opacity: 1; transform: translateY(0); }
    }

    .chat-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.875rem 1rem;
      background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
      color: white;
      flex-shrink: 0;
    }
    .chat-header-info { display: flex; align-items: center; gap: 0.75rem; }
    .chat-avatar {
      width: 36px; height: 36px;
      background: rgba(255, 255, 255, 0.2);
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      font-size: 1rem;
    }
    .chat-title { font-weight: 600; font-size: 0.9375rem; }
    .chat-subtitle { font-size: 0.75rem; opacity: 0.85; }
    .chat-header-actions { display: flex; align-items: center; gap: 0.4rem; }
    .chat-icon-btn {
      width: 30px; height: 30px;
      background: rgba(255, 255, 255, 0.15);
      color: white;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
    }
    .chat-icon-btn:hover { background: rgba(255, 255, 255, 0.25); }
    .chat-icon-btn:disabled { opacity: 0.6; cursor: default; }
    .chat-icon-btn .spin { animation: chat-spin 0.8s linear infinite; }
    @keyframes chat-spin { to { transform: rotate(360deg); } }

    /* Pre-chat */
    .chat-prechat {
      padding: 1.25rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.625rem;
    }
    .chat-prechat-hint { margin: 0 0 0.25rem; font-size: 0.8125rem; color: #64748b; }

    /* Messages — WhatsApp-style chat: sent right (green), received left (white) */
    .chat-messages {
      flex: 1;
      overflow-y: auto;
      padding: 1rem 0.75rem;
      background: #ece5dd; /* WhatsApp light-mode chat background */
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }
    .chat-empty {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      color: #6b7280;
      font-size: 0.875rem;
      text-align: center;
      padding: 1rem;
    }
    .chat-empty i { font-size: 2rem; color: #9ca3af; }
    .chat-spinner {
      width: 18px; height: 18px;
      border: 2px solid #d1d5db;
      border-top-color: #2563eb;
      border-radius: 50%;
      animation: chat-spin 0.8s linear infinite;
    }
    @keyframes chat-spin { to { transform: rotate(360deg); } }

    .chat-msg {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
      max-width: 78%;
      align-self: flex-start;     /* received messages: left */
      align-items: flex-start;
    }
    .chat-msg.from-me {
      align-self: flex-end;       /* sent (own) messages: right */
      align-items: flex-end;
    }

    .chat-bubble {
      position: relative;
      padding: 0.4375rem 0.75rem 0.4375rem 0.75rem;
      background: #ffffff;         /* received: WhatsApp white */
      color: #111827;
      font-size: 0.875rem;
      line-height: 1.4;
      white-space: pre-wrap;
      word-break: break-word;
      border-radius: 8px;
      border-top-left-radius: 0;   /* received: tail on top-left */
      box-shadow: 0 1px 1px rgba(0, 0, 0, 0.08);
    }
    /* Received tail */
    .chat-msg:not(.from-me) .chat-bubble::before {
      content: '';
      position: absolute;
      top: 0;
      left: -7px;
      width: 0;
      height: 0;
      border-style: solid;
      border-width: 0 7px 8px 0;
      border-color: transparent #ffffff transparent transparent;
      filter: drop-shadow(-1px 1px 1px rgba(0, 0, 0, 0.06));
    }

    .chat-msg.from-me .chat-bubble {
      background: #dcf8c6;          /* sent: WhatsApp green tint */
      color: #111827;
      border-top-left-radius: 8px;
      border-top-right-radius: 0;   /* sent: tail on top-right */
    }
    /* Sent tail */
    .chat-msg.from-me .chat-bubble::before {
      content: '';
      position: absolute;
      top: 0;
      right: -7px;
      width: 0;
      height: 0;
      border-style: solid;
      border-width: 0 0 8px 7px;
      border-color: transparent transparent transparent #dcf8c6;
      filter: drop-shadow(1px 1px 1px rgba(0, 0, 0, 0.06));
    }

    .chat-meta {
      font-size: 0.6875rem;
      color: #6b7280;
      padding: 0 0.5rem;
    }

    /* Composer */
    .chat-composer {
      display: flex;
      gap: 0.5rem;
      padding: 0.75rem;
      background: white;
      border-top: 1px solid #e2e8f0;
    }
    .chat-input {
      flex: 1;
      padding: 0.625rem 0.875rem;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      font-size: 0.875rem;
      outline: none;
      background: white;
    }
    .chat-input:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1); }

    .chat-send {
      width: 40px;
      height: 40px;
      border: none;
      border-radius: 10px;
      background: #2563eb;
      color: white;
      font-size: 1rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .chat-send:disabled { opacity: 0.5; cursor: not-allowed; }
    .chat-send:hover:not(:disabled) { background: #1d4ed8; }

    .chat-primary-btn {
      padding: 0.625rem 1rem;
      background: #2563eb;
      color: white;
      border: none;
      border-radius: 10px;
      font-weight: 600;
      cursor: pointer;
      font-size: 0.875rem;
    }
    .chat-primary-btn:hover:not(:disabled) { background: #1d4ed8; }
    .chat-primary-btn:disabled { opacity: 0.6; cursor: not-allowed; }

    @media (max-width: 480px) {
      .chat-fab { bottom: 80px; right: 16px; width: 52px; height: 52px; font-size: 1.375rem; }
      .chat-panel {
        bottom: 142px;
        right: 16px;
        left: 16px;
        width: auto;
        height: min(70vh, 520px);
      }
    }
  `]
})
export class ChatWidgetComponent implements OnInit, OnDestroy, AfterViewChecked {
  private chat = inject(ChatService);
  private authService = inject(AuthService);

  @ViewChild('messagesEl') private messagesEl?: ElementRef<HTMLDivElement>;

  panelOpen = signal(false);
  conversation = signal<ChatConversation | null>(null);
  messages = signal<ChatMessage[]>([]);
  loading = signal(false);
  starting = signal(false);
  sending = signal(false);
  refreshing = signal(false);

  draft = '';
  guestName = '';
  guestEmail = '';
  private shouldScrollToBottom = false;

  isAuthenticated = computed(() => this.authService.isAuthenticated());
  // Show the pre-chat name/email form only for unauthenticated visitors who haven't
  // started a conversation yet.
  showPreChatForm = computed(() => !this.conversation() && !this.isAuthenticated());

  unreadCount = computed(() => this.conversation()?.unreadByCustomer ?? 0);
  statusText = computed(() => {
    if (this.starting()) return 'Connecting…';
    if (this.conversation()) return 'We typically reply quickly';
    return 'Online';
  });

  constructor() {
    // Conversation was deleted server-side (admin action or auto-purge). Wipe local
    // state so the next interaction creates a fresh conversation.
    effect(() => {
      const deletedId = this.chat.lastDeletedConversation();
      if (!deletedId) return;

      untracked(() => {
        const conv = this.conversation();
        if (!conv || conv.id !== deletedId) return;
        this.conversation.set(null);
        this.messages.set([]);
      });
    });

    // React to live messages — append if it belongs to our conversation.
    // Only the SignalR signal is tracked; the local state reads/writes happen in
    // untracked() so this effect cannot self-trigger.
    effect(() => {
      const incoming = this.chat.lastMessage();
      if (!incoming) return;

      untracked(() => {
        const conv = this.conversation();
        if (!conv || incoming.conversationId !== conv.id) return;

        // De-dupe — sendMessage already appended the message we sent locally.
        const existing = this.messages();
        if (existing.some(m => m.id === incoming.id)) return;

        this.messages.set([...existing, incoming]);
        this.shouldScrollToBottom = true;

        // If the panel is open and the message came from admin, mark as read immediately.
        if (this.panelOpen() && incoming.senderRole === 'admin') {
          this.chat.markAsRead(conv.id).subscribe({
            error: () => { /* tolerate failures, will retry on next open */ }
          });
          this.conversation.set({ ...conv, unreadByCustomer: 0 });
        } else if (incoming.senderRole === 'admin') {
          // Bump unread for the badge.
          this.conversation.set({ ...conv, unreadByCustomer: (conv.unreadByCustomer ?? 0) + 1 });
        }
      });
    });
  }

  ngOnInit(): void {
    // Open the SignalR connection eagerly for authenticated customers so they receive
    // any reply that arrives between visits. Guests open the connection lazily when
    // they actually start a chat (to avoid creating one per page-load for visitors who
    // never engage).
    if (this.isAuthenticated()) {
      this.chat.connect().catch(() => { /* tolerated, REST will still work */ });
      this.refreshExistingConversation();
    }
  }

  ngOnDestroy(): void {
    // Don't disconnect the service-level hub — other consumers may share it.
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom && this.messagesEl) {
      this.messagesEl.nativeElement.scrollTop = this.messagesEl.nativeElement.scrollHeight;
      this.shouldScrollToBottom = false;
    }
  }

  togglePanel(): void {
    const opening = !this.panelOpen();
    this.panelOpen.set(opening);

    if (!opening) return;

    // Authenticated visitors start immediately on open.
    if (this.isAuthenticated() && !this.conversation()) {
      this.startChat();
    }

    // Mark any unread admin messages as read once the panel is visible.
    const conv = this.conversation();
    if (conv && conv.unreadByCustomer > 0) {
      this.chat.markAsRead(conv.id).subscribe({ error: () => { /* tolerated */ } });
      this.conversation.set({ ...conv, unreadByCustomer: 0 });
    }

    this.shouldScrollToBottom = true;
  }

  /**
   * If an authenticated customer already has a server-side conversation, surface it
   * without opening the panel so the unread badge can show pre-open.
   */
  private refreshExistingConversation(): void {
    if (!this.isAuthenticated()) return;
    this.chat.startConversation().subscribe({
      next: result => {
        this.conversation.set(result.conversation);
        this.messages.set(result.messages);
        this.chat.joinConversation(result.conversation.id).catch(() => { /* tolerated */ });
      },
      error: () => { /* tolerated — surface error only when user tries to interact */ }
    });
  }

  /** Manually re-pull the current conversation's messages from the server. */
  refreshMessages(): void {
    const conv = this.conversation();
    if (!conv || this.refreshing()) return;
    this.refreshing.set(true);
    this.chat.getMessages(conv.id).subscribe({
      next: (msgs) => {
        this.messages.set(msgs);
        this.shouldScrollToBottom = true;
        this.refreshing.set(false);
        if ((conv.unreadByCustomer ?? 0) > 0) {
          this.chat.markAsRead(conv.id).subscribe({ error: () => { /* tolerated */ } });
        }
      },
      error: () => this.refreshing.set(false)
    });
  }

  startChat(): void {
    if (this.starting()) return;
    this.starting.set(true);
    this.loading.set(true);

    this.chat.connect().catch(() => { /* tolerated */ });

    this.chat.startConversation({
      guestName: this.guestName.trim() || undefined,
      guestEmail: this.guestEmail.trim() || undefined
    }).subscribe({
      next: result => {
        this.starting.set(false);
        this.loading.set(false);
        this.conversation.set(result.conversation);
        this.messages.set(result.messages);
        this.shouldScrollToBottom = true;
        this.chat.joinConversation(result.conversation.id).catch(() => { /* tolerated */ });

        if (result.conversation.unreadByCustomer > 0) {
          this.chat.markAsRead(result.conversation.id).subscribe({ error: () => { /* tolerated */ } });
        }
      },
      error: () => {
        this.starting.set(false);
        this.loading.set(false);
      }
    });
  }

  send(): void {
    const conv = this.conversation();
    const text = this.draft.trim();
    if (!conv || !text) return;

    this.sending.set(true);
    this.chat.sendMessage(conv.id, text).subscribe({
      next: msg => {
        this.sending.set(false);
        this.draft = '';
        // Append locally for instant feedback; the hub broadcast is de-duped above.
        const existing = this.messages();
        if (!existing.some(m => m.id === msg.id)) {
          this.messages.set([...existing, msg]);
        }
        this.shouldScrollToBottom = true;
      },
      error: () => { this.sending.set(false); }
    });
  }

  formatTime(iso: string): string {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }
}
