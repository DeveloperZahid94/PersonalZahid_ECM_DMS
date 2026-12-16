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
        <i class="bi bi-x-lg" aria-hidden="true"></i>
      } @else {
        <i class="bi bi-chat-dots-fill" aria-hidden="true"></i>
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
              <i class="bi bi-headset" aria-hidden="true"></i>
            </div>
            <div>
              <div class="chat-title">Chat with support</div>
              <div class="chat-subtitle">{{ statusText() }}</div>
            </div>
          </div>
          <div class="chat-header-actions">
            @if (conversation()) {
              <button class="chat-icon-btn" (click)="refreshMessages()" [disabled]="refreshing()" aria-label="Refresh chat" title="Refresh">
                <i class="bi bi-arrow-clockwise" [class.spin]="refreshing()" aria-hidden="true"></i>
              </button>
            }
            <button class="chat-icon-btn" (click)="togglePanel()" aria-label="Close chat" title="Minimize">
              <i class="bi bi-dash-lg" aria-hidden="true"></i>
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
                <i class="bi bi-chat-square-text" aria-hidden="true"></i>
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
              <i class="bi bi-send-fill" aria-hidden="true"></i>
            </button>
          </form>
        }
      </div>
    }
  `,
  styles: `
    :host { --at: calc(var(--sh-bottom, 0px) + 1rem); }
    :host(.above) { --at: calc(var(--sh-bottom, 0px) + 5rem); }
    .chat-fab { position: fixed; right: 1rem; bottom: var(--at); z-index: 900; display: grid; place-items: center; width: 54px; height: 54px; border: 0; border-radius: 50%; background: var(--sh-accent); color: #fff; font-size: 1.4rem; cursor: pointer; box-shadow: var(--sh-float); transition: transform 0.2s var(--sh-ease); }
    .chat-fab:hover { transform: scale(1.07); }
    .chat-badge { position: absolute; top: -2px; right: -2px; min-width: 22px; padding-inline: 5px; border-radius: 99px; border: 2px solid var(--sh-bg); background: var(--sh-ink); color: var(--sh-bg); font-size: 0.72rem; font-weight: 700; line-height: 18px; }
    .chat-panel { position: fixed; inset: 0; z-index: 1180; display: flex; flex-direction: column; background: var(--sh-surface); overflow: hidden; animation: sh-rise 0.3s var(--sh-ease) both; }
    .chat-header { display: flex; align-items: center; justify-content: space-between; padding: calc(0.9rem + env(safe-area-inset-top)) 1rem 0.9rem; background: var(--sh-accent); color: #fff; }
    .chat-header-info { display: flex; align-items: center; gap: 0.75rem; }
    .chat-avatar { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: rgb(255 255 255 / 0.18); font-size: 1.1rem; }
    .chat-title { font-family: var(--sh-display); font-weight: 850; font-size: 1.1rem; letter-spacing: -0.005em; line-height: 1.2; }
    .chat-subtitle { font-size: 0.85rem; }
    .chat-header-actions { display: flex; }
    .chat-icon-btn { width: 44px; height: 44px; border: 0; border-radius: 50%; background: none; color: #fff; font-size: 1.1rem; cursor: pointer; }
    .chat-icon-btn:hover { background: rgb(255 255 255 / 0.16); }
    .spin { display: inline-block; animation: sh-spin 0.8s linear infinite; }
    .chat-prechat { display: grid; gap: 0.75rem; padding: 1.25rem 1rem; }
    .chat-prechat-hint { color: var(--sh-ink-2); }
    .chat-input { width: 100%; min-height: 48px; padding: 0.6rem 1rem; border: 1.5px solid var(--sh-line-2); border-radius: 99px; font-size: 1rem; background: var(--sh-surface); }
    .chat-input:focus { outline: 0; border-color: var(--sh-accent); }
    .chat-primary-btn { min-height: 48px; border: 0; border-radius: 99px; background: var(--sh-accent); color: #fff; font-weight: 650; cursor: pointer; }
    .chat-messages { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 0.5rem; overflow-y: auto; overscroll-behavior: contain; padding: 1rem; background: var(--sh-wash); }
    .chat-empty { margin: auto; display: grid; justify-items: center; gap: 0.5rem; color: var(--sh-muted); text-align: center; }
    .chat-empty i { font-size: 1.75rem; }
    .chat-spinner { width: 24px; height: 24px; border: 3px solid var(--sh-line-2); border-top-color: var(--sh-accent); border-radius: 50%; animation: sh-spin 0.8s linear infinite; }
    .chat-msg { align-self: flex-start; max-width: 82%; }
    .chat-msg.from-me { align-self: flex-end; text-align: right; }
    .chat-bubble { padding: 0.6rem 0.95rem; border-radius: 20px 20px 20px 6px; background: var(--sh-surface); text-align: left; white-space: pre-wrap; overflow-wrap: anywhere; }
    .from-me .chat-bubble { border-radius: 20px 20px 6px 20px; background: var(--sh-accent); color: #fff; }
    .chat-meta { margin-top: 0.15rem; padding-inline: 0.5rem; color: var(--sh-muted); font-size: 0.78rem; }
    .chat-composer { display: flex; gap: 0.5rem; padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom)); border-top: 1px solid var(--sh-line); }
    .chat-send { flex: none; width: 48px; height: 48px; border: 0; border-radius: 50%; background: var(--sh-accent); color: #fff; cursor: pointer; }
    button:disabled { opacity: 0.5; cursor: default; }
    @media (min-width: 640px) { .chat-panel { inset: auto 1rem calc(var(--at) + 70px) auto; width: 380px; height: min(560px, calc(100dvh - 220px)); border-radius: 26px; box-shadow: var(--sh-float); } }
  `,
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
