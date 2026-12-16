import {
  Component, OnInit, OnDestroy, inject, signal, computed, effect, untracked,
  ViewChild, ElementRef, AfterViewChecked
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChatService } from '../../core/services/chat.service';
import { ChatConversation, ChatMessage } from '../../core/models/chat.model';

/**
 * Admin chat inbox.
 *
 * Two-column layout:
 *   - Left: conversation list with unread badges + relative timestamps. Updates live
 *     via SignalR's "ConversationUpdated" event so a new incoming message pops the row
 *     to the top of the list even without a manual refresh.
 *   - Right: message thread for the selected conversation + composer.
 */
@Component({
  selector: 'app-chat-inbox',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="inbox-page">
      <header class="inbox-header">
        <div>
          <h1><i class="bi bi-chat-dots"></i> Chat Inbox</h1>
          <p class="subtitle">
            {{ filteredConversations().length }} conversation(s)
            @if (totalUnread() > 0) {
              · <span class="unread-pill">{{ totalUnread() }} unread</span>
            }
          </p>
        </div>
        <button class="btn-refresh" (click)="refresh()" [disabled]="loading()" title="Refresh">
          <i class="bi bi-arrow-clockwise" [class.spinning]="loading()"></i>
        </button>
      </header>

      <div class="inbox-layout">
        <!-- Conversation list -->
        <aside class="conv-list">
          <div class="conv-search">
            <i class="bi bi-search"></i>
            <input
              type="text"
              placeholder="Search by name or email…"
              [(ngModel)]="searchTerm" />
          </div>

          @if (loading() && conversations().length === 0) {
            <div class="conv-empty"><span class="spinner"></span><span>Loading…</span></div>
          } @else if (filteredConversations().length === 0) {
            <div class="conv-empty">
              <i class="bi bi-inbox"></i>
              <span>No conversations yet</span>
            </div>
          } @else {
            <ul class="conv-items">
              @for (c of filteredConversations(); track c.id) {
                <li
                  class="conv-item"
                  [class.active]="selectedId() === c.id"
                  [class.has-unread]="c.unreadByAdmin > 0"
                  (click)="select(c)">
                  <div class="conv-avatar">{{ initialsOf(c) }}</div>
                  <div class="conv-meta">
                    <div class="conv-top">
                      <span class="conv-name">{{ c.displayName || (c.isGuest ? 'Guest' : 'Customer') }}</span>
                      <span class="conv-time">{{ relativeTime(c.lastMessageAt || c.updatedAt) }}</span>
                    </div>
                    <div class="conv-preview-row">
                      <span class="conv-preview">{{ c.lastMessagePreview || 'No messages yet' }}</span>
                      @if (c.unreadByAdmin > 0) {
                        <span class="conv-badge">{{ c.unreadByAdmin }}</span>
                      }
                    </div>
                    @if (c.isGuest) {
                      <span class="conv-tag">Guest</span>
                    }
                  </div>
                  <button
                    class="conv-delete"
                    type="button"
                    title="Delete conversation"
                    aria-label="Delete conversation"
                    (click)="$event.stopPropagation(); confirmDelete(c)">
                    <i class="bi bi-trash"></i>
                  </button>
                </li>
              }
            </ul>
          }
        </aside>

        <!-- Thread -->
        <section class="thread">
          @if (!selected()) {
            <div class="thread-empty">
              <i class="bi bi-chat-square-text"></i>
              <h3>Select a conversation</h3>
              <p>Pick a customer on the left to start replying.</p>
            </div>
          } @else {
            <header class="thread-header">
              <div class="thread-avatar">{{ initialsOf(selected()!) }}</div>
              <div class="thread-header-info">
                <div class="thread-name">{{ selected()!.displayName || (selected()!.isGuest ? 'Guest' : 'Customer') }}</div>
                <div class="thread-sub">
                  @if (selected()!.isGuest) {
                    <span class="thread-tag">Guest</span>
                  }
                  @if (selected()!.displayEmail) {
                    {{ selected()!.displayEmail }}
                  } @else if (selected()!.isGuest) {
                    No contact info
                  }
                </div>
              </div>
              <button
                class="thread-refresh"
                type="button"
                title="Refresh messages"
                [disabled]="loadingMessages()"
                (click)="refreshThread()">
                <i class="bi bi-arrow-clockwise" [class.spin]="loadingMessages()"></i>
              </button>
              <button
                class="thread-delete"
                type="button"
                title="Delete this conversation"
                (click)="confirmDelete(selected()!)">
                <i class="bi bi-trash"></i>
                <span>Delete</span>
              </button>
            </header>

            <div #messagesEl class="thread-messages">
              @if (loadingMessages()) {
                <div class="thread-msg-empty"><span class="spinner"></span></div>
              } @else if (messages().length === 0) {
                <div class="thread-msg-empty">
                  <i class="bi bi-chat-left-text"></i>
                  <span>No messages yet — say hello.</span>
                </div>
              } @else {
                @for (msg of messages(); track msg.id) {
                  <div class="thread-msg" [class.from-me]="msg.senderRole === 'admin'">
                    <div class="thread-bubble">{{ msg.content }}</div>
                    <div class="thread-meta">{{ formatTime(msg.createdAt) }}</div>
                  </div>
                }
              }
            </div>

            <form class="thread-composer" (submit)="$event.preventDefault(); send()">
              <input
                type="text"
                placeholder="Type your reply…"
                [(ngModel)]="draft"
                name="draft"
                [disabled]="sending()" />
              <button type="submit" [disabled]="!draft.trim() || sending()">
                <i class="bi bi-send-fill"></i> Send
              </button>
            </form>
          }
        </section>
      </div>

      <!-- Delete confirmation modal -->
      @if (pendingDelete()) {
        <div class="modal-backdrop" (click)="cancelDelete()">
          <div class="modal-card" (click)="$event.stopPropagation()" role="dialog" aria-modal="true">
            <div class="modal-icon"><i class="bi bi-exclamation-triangle-fill"></i></div>
            <h3>Delete this conversation?</h3>
            <p>
              You're about to permanently delete the conversation with
              <strong>{{ pendingDelete()!.displayName || (pendingDelete()!.isGuest ? 'this guest' : 'this customer') }}</strong>
              and all its messages. This can't be undone.
            </p>
            <div class="modal-actions">
              <button type="button" class="btn-cancel" (click)="cancelDelete()" [disabled]="deleting()">Cancel</button>
              <button type="button" class="btn-confirm-delete" (click)="performDelete()" [disabled]="deleting()">
                @if (deleting()) {
                  <span class="spinner-sm"></span> Deleting…
                } @else {
                  <i class="bi bi-trash"></i> Delete
                }
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .inbox-page { padding: 1.25rem; max-width: 1400px; margin: 0 auto; }

    .inbox-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 1rem;
    }
    .inbox-header h1 { font-size: 1.5rem; font-weight: 600; color: var(--adm-ink); margin: 0 0 0.25rem; display: flex; align-items: center; gap: 0.5rem; }
    .inbox-header h1 i { color: var(--adm-accent); }
    .subtitle { color: var(--adm-muted); font-size: 0.875rem; margin: 0; }
    .unread-pill {
      display: inline-block; padding: 0.0625rem 0.5rem; border-radius: 999px;
      background: #fef2f2; color: #b91c1c; font-weight: 600; font-size: 0.75rem;
    }
    .btn-refresh {
      width: 38px; height: 38px;
      background: white; border: 1px solid var(--adm-line); border-radius: 8px;
      cursor: pointer; color: var(--adm-ink-2);
      display: flex; align-items: center; justify-content: center;
    }
    .btn-refresh:hover:not(:disabled) { background: var(--adm-surface-2); color: var(--adm-ink); }
    .btn-refresh:disabled { opacity: 0.6; cursor: not-allowed; }
    .spinning { animation: spin 0.8s linear infinite; display: inline-block; }
    @keyframes spin { to { transform: rotate(360deg); } }

    .inbox-layout {
      display: grid;
      grid-template-columns: 360px 1fr;
      gap: 1rem;
      height: calc(100vh - 200px);
      min-height: 480px;
    }

    .conv-list {
      background: white;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .conv-search {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 0.625rem 0.875rem;
      border-bottom: 1px solid var(--adm-line);
    }
    .conv-search i { color: var(--adm-faint); }
    .conv-search input {
      flex: 1; border: none; outline: none; font-size: 0.875rem; background: transparent;
    }

    .conv-empty, .thread-empty, .thread-msg-empty {
      flex: 1;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      color: var(--adm-faint); padding: 1rem; gap: 0.5rem; text-align: center;
    }
    .conv-empty i, .thread-empty i, .thread-msg-empty i { font-size: 2.25rem; color: #cbd5e1; }
    .thread-empty h3 { margin: 0; color: var(--adm-ink-2); font-size: 1.0625rem; }
    .thread-empty p { margin: 0; font-size: 0.875rem; }

    .spinner {
      width: 18px; height: 18px;
      border: 2px solid var(--adm-line-strong); border-top-color: var(--adm-accent-strong);
      border-radius: 50%; animation: spin 0.8s linear infinite;
    }

    .conv-items { list-style: none; margin: 0; padding: 0; overflow-y: auto; flex: 1; }
    .conv-item {
      position: relative;
      display: flex; gap: 0.75rem; padding: 0.75rem 0.875rem;
      border-bottom: 1px solid var(--adm-line);
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .conv-item:hover { background: var(--adm-surface-2); }

    .conv-delete {
      position: absolute;
      top: 0.625rem;
      right: 0.625rem;
      width: 28px; height: 28px;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--adm-faint);
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      opacity: 0;
      transition: all 0.15s ease;
    }
    .conv-item:hover .conv-delete { opacity: 1; }
    .conv-delete:hover {
      background: #fee2e2;
      color: #dc2626;
      border-color: #fecaca;
    }
    .conv-delete:focus-visible { outline: 2px solid #fca5a5; outline-offset: 1px; opacity: 1; }
    .conv-delete i { font-size: 0.875rem; }
    .conv-item.active { background: var(--adm-accent-soft); }
    .conv-item.has-unread .conv-name { font-weight: 700; }
    .conv-item.has-unread .conv-preview { color: var(--adm-ink); font-weight: 500; }

    .conv-avatar {
      width: 40px; height: 40px; border-radius: 50%;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      color: white; display: flex; align-items: center; justify-content: center;
      font-weight: 600; font-size: 0.875rem; flex-shrink: 0;
    }
    .conv-meta { flex: 1; min-width: 0; }
    .conv-top {
      display: flex; justify-content: space-between; align-items: baseline;
      gap: 0.5rem;
    }
    .conv-name { font-size: 0.875rem; color: var(--adm-ink); font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .conv-time { font-size: 0.6875rem; color: var(--adm-faint); flex-shrink: 0; }
    .conv-preview-row { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-top: 0.125rem; }
    .conv-preview { font-size: 0.8125rem; color: var(--adm-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
    .conv-badge {
      min-width: 18px; padding: 0 6px; height: 18px;
      background: #ef4444; color: white;
      border-radius: 9px; font-size: 0.6875rem; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
    }
    .conv-tag, .thread-tag {
      display: inline-block; margin-top: 0.25rem;
      padding: 0.0625rem 0.4375rem;
      background: var(--adm-surface-3); color: var(--adm-ink-2);
      border-radius: 999px;
      font-size: 0.6875rem;
      font-weight: 500;
    }
    .thread-tag { margin: 0 0.375rem 0 0; background: #fef3c7; color: #92400e; }

    .thread {
      background: white;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .thread-header {
      display: flex; align-items: center; gap: 0.875rem;
      padding: 0.875rem 1rem;
      border-bottom: 1px solid var(--adm-line);
      flex-shrink: 0;
    }
    .thread-header-info { flex: 1; min-width: 0; }
    .thread-delete {
      display: flex; align-items: center; gap: 0.375rem;
      padding: 0.4375rem 0.75rem;
      background: white;
      border: 1px solid #fecaca;
      color: #dc2626;
      border-radius: 8px;
      font-size: 0.8125rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .thread-delete:hover { background: #fee2e2; }
    .thread-delete:focus-visible { outline: 2px solid #fca5a5; outline-offset: 2px; }
    .thread-refresh {
      display: flex; align-items: center; justify-content: center;
      width: 36px; height: 34px;
      margin-right: 0.5rem;
      background: white;
      border: 1px solid var(--adm-line);
      color: var(--adm-ink-2);
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .thread-refresh:hover { background: var(--adm-surface-3); }
    .thread-refresh:disabled { opacity: 0.6; cursor: default; }
    .thread-refresh .spin { animation: thread-spin 0.8s linear infinite; }
    @keyframes thread-spin { to { transform: rotate(360deg); } }
    .thread-avatar {
      width: 42px; height: 42px; border-radius: 50%;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      color: white; display: flex; align-items: center; justify-content: center;
      font-weight: 600;
    }
    .thread-name { font-weight: 600; color: var(--adm-ink); }
    .thread-sub { font-size: 0.8125rem; color: var(--adm-muted); }

    /* WhatsApp-style chat: admin's own replies right (green), customer left (white) */
    .thread-messages {
      flex: 1; overflow-y: auto; padding: 1rem 0.875rem;
      background: #ece5dd; /* WhatsApp light-mode chat background */
      display: flex; flex-direction: column; gap: 0.375rem;
    }
    .thread-msg {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
      max-width: 68%;
      align-self: flex-start;       /* customer messages: left */
      align-items: flex-start;
    }
    .thread-msg.from-me {
      align-self: flex-end;         /* admin's own replies: right */
      align-items: flex-end;
    }

    .thread-bubble {
      position: relative;
      padding: 0.5rem 0.8125rem;
      background: #ffffff;           /* received (customer): white */
      color: var(--adm-ink);
      font-size: 0.9375rem;
      line-height: 1.4;
      white-space: pre-wrap;
      word-break: break-word;
      border-radius: 8px;
      border-top-left-radius: 0;     /* tail on top-left */
      box-shadow: 0 1px 1px rgba(0, 0, 0, 0.08);
    }
    .thread-msg:not(.from-me) .thread-bubble::before {
      content: '';
      position: absolute;
      top: 0; left: -7px;
      width: 0; height: 0;
      border-style: solid;
      border-width: 0 7px 8px 0;
      border-color: transparent #ffffff transparent transparent;
      filter: drop-shadow(-1px 1px 1px rgba(0, 0, 0, 0.06));
    }
    .thread-msg.from-me .thread-bubble {
      background: #dcf8c6;            /* sent (admin): WhatsApp green tint */
      color: var(--adm-ink);
      border-top-left-radius: 8px;
      border-top-right-radius: 0;     /* tail on top-right */
    }
    .thread-msg.from-me .thread-bubble::before {
      content: '';
      position: absolute;
      top: 0; right: -7px;
      width: 0; height: 0;
      border-style: solid;
      border-width: 0 0 8px 7px;
      border-color: transparent transparent transparent #dcf8c6;
      filter: drop-shadow(1px 1px 1px rgba(0, 0, 0, 0.06));
    }

    .thread-meta { font-size: 0.6875rem; color: var(--adm-muted); padding: 0 0.5rem; }

    .thread-composer {
      display: flex; gap: 0.5rem; padding: 0.75rem;
      background: white; border-top: 1px solid var(--adm-line);
    }
    .thread-composer input {
      flex: 1; padding: 0.625rem 0.875rem;
      border: 1px solid var(--adm-line); border-radius: 10px;
      font-size: 0.9375rem; outline: none;
    }
    .thread-composer input:focus { border-color: var(--adm-accent-strong); box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.1); }
    .thread-composer button {
      padding: 0 1rem;
      background: var(--adm-accent-strong); color: white; border: none; border-radius: 10px;
      font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 0.375rem;
    }
    .thread-composer button:hover:not(:disabled) { background: var(--adm-accent-strong); }
    .thread-composer button:disabled { opacity: 0.5; cursor: not-allowed; }

    /* Confirm delete modal */
    .modal-backdrop {
      position: fixed; inset: 0;
      background: rgba(15, 23, 42, 0.55);
      display: flex; align-items: center; justify-content: center;
      z-index: 2000;
      padding: 1rem;
      animation: fade-in 0.15s ease;
    }
    .modal-card {
      background: white;
      border-radius: 14px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
      max-width: 420px;
      width: 100%;
      padding: 1.5rem;
      text-align: center;
      animation: scale-in 0.18s ease;
    }
    .modal-icon {
      width: 56px; height: 56px;
      border-radius: 50%;
      background: #fef3c7;
      color: #b45309;
      font-size: 1.625rem;
      margin: 0 auto 0.75rem;
      display: flex; align-items: center; justify-content: center;
    }
    .modal-card h3 { margin: 0 0 0.5rem; font-size: 1.125rem; color: var(--adm-ink); }
    .modal-card p { margin: 0 0 1.25rem; font-size: 0.875rem; color: var(--adm-ink-2); line-height: 1.5; }
    .modal-card p strong { color: var(--adm-ink); }
    .modal-actions { display: flex; gap: 0.625rem; justify-content: flex-end; }
    .btn-cancel, .btn-confirm-delete {
      padding: 0.5625rem 1rem;
      border-radius: 8px;
      font-size: 0.875rem;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex; align-items: center; gap: 0.4375rem;
      border: 1px solid transparent;
      transition: all 0.15s ease;
    }
    .btn-cancel { background: white; border-color: var(--adm-line); color: var(--adm-ink-2); }
    .btn-cancel:hover:not(:disabled) { background: var(--adm-surface-2); }
    .btn-confirm-delete { background: #dc2626; color: white; }
    .btn-confirm-delete:hover:not(:disabled) { background: #b91c1c; }
    .btn-cancel:disabled, .btn-confirm-delete:disabled { opacity: 0.6; cursor: not-allowed; }
    .spinner-sm {
      width: 14px; height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.4);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }
    @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
    @keyframes scale-in { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }

    @media (max-width: 900px) {
      .inbox-layout {
        grid-template-columns: 1fr;
        height: auto;
      }
      .conv-list { max-height: 360px; }
    }
  `]
})
export class ChatInboxComponent implements OnInit, OnDestroy, AfterViewChecked {
  private chat = inject(ChatService);

  @ViewChild('messagesEl') private messagesEl?: ElementRef<HTMLDivElement>;

  conversations = signal<ChatConversation[]>([]);
  totalUnread = signal(0);
  loading = signal(false);

  selectedId = signal<string | null>(null);
  selected = computed(() => this.conversations().find(c => c.id === this.selectedId()) ?? null);

  messages = signal<ChatMessage[]>([]);
  loadingMessages = signal(false);
  sending = signal(false);

  // Holds the conversation pending a delete confirmation, or null when no modal is open.
  pendingDelete = signal<ChatConversation | null>(null);
  deleting = signal(false);

  draft = '';
  searchTerm = '';
  private shouldScrollToBottom = false;

  filteredConversations = computed(() => {
    const q = this.searchTerm.trim().toLowerCase();
    if (!q) return this.conversations();
    return this.conversations().filter(c =>
      (c.displayName ?? '').toLowerCase().includes(q) ||
      (c.displayEmail ?? '').toLowerCase().includes(q)
    );
  });

  constructor() {
    // Live message arrival → append if it's the open thread. We only TRACK the
    // incoming signal; reads/writes of the local `messages` signal happen inside
    // untracked() so we don't re-trigger ourselves on every append.
    effect(() => {
      const msg = this.chat.lastMessage();
      if (!msg) return;

      untracked(() => {
        if (msg.conversationId !== this.selectedId()) return;

        const existing = this.messages();
        if (!existing.some(m => m.id === msg.id)) {
          this.messages.set([...existing, msg]);
          this.shouldScrollToBottom = true;
        }
        if (msg.senderRole === 'customer') {
          // Admin is viewing — clear unread immediately.
          this.chat.markAsRead(msg.conversationId).subscribe({ error: () => { /* tolerated */ } });
        }
      });
    });

    // Conversation list deltas — replace or insert the row at the top.
    // Without untracked() here we'd self-trigger: writing to `conversations` would
    // re-run the effect, which reads `conversations`, which writes again — every
    // admin reply produced an infinite render loop that locked the page.
    effect(() => {
      const updated = this.chat.lastConversationUpdate();
      if (!updated) return;

      untracked(() => {
        const list = this.conversations();
        const idx = list.findIndex(c => c.id === updated.id);
        const next = idx >= 0
          ? [updated, ...list.slice(0, idx), ...list.slice(idx + 1)]
          : [updated, ...list];

        this.conversations.set(next);
        this.totalUnread.set(next.reduce((sum, c) => sum + (c.unreadByAdmin || 0), 0));
      });
    });

    // Conversation removed (admin action or auto-purge sweep). Drop the row from the
    // list, and if the deleted conversation was selected, reset the thread pane.
    effect(() => {
      const deletedId = this.chat.lastDeletedConversation();
      if (!deletedId) return;

      untracked(() => {
        const list = this.conversations();
        if (!list.some(c => c.id === deletedId)) return;

        const removed = list.find(c => c.id === deletedId);
        const next = list.filter(c => c.id !== deletedId);
        this.conversations.set(next);
        this.totalUnread.update(t => Math.max(0, t - (removed?.unreadByAdmin ?? 0)));

        if (this.selectedId() === deletedId) {
          this.selectedId.set(null);
          this.messages.set([]);
        }
      });
    });
  }

  ngOnInit(): void {
    this.chat.connect().catch(() => { /* tolerated — REST still works */ });
    this.refresh();
  }

  ngOnDestroy(): void {
    // Service-level hub stays alive in case other panels in the admin shell want it later.
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom && this.messagesEl) {
      this.messagesEl.nativeElement.scrollTop = this.messagesEl.nativeElement.scrollHeight;
      this.shouldScrollToBottom = false;
    }
  }

  refresh(): void {
    this.loading.set(true);
    this.chat.listConversations().subscribe({
      next: ({ conversations, totalUnread }) => {
        this.conversations.set(conversations);
        this.totalUnread.set(totalUnread);
        this.loading.set(false);
      },
      error: () => { this.loading.set(false); }
    });
  }

  select(conversation: ChatConversation): void {
    if (this.selectedId() === conversation.id) return;
    this.selectedId.set(conversation.id);
    this.messages.set([]);
    this.loadingMessages.set(true);

    this.chat.joinConversation(conversation.id).catch(() => { /* tolerated */ });

    this.chat.getMessages(conversation.id).subscribe({
      next: msgs => {
        this.messages.set(msgs);
        this.loadingMessages.set(false);
        this.shouldScrollToBottom = true;
      },
      error: () => { this.loadingMessages.set(false); }
    });

    if (conversation.unreadByAdmin > 0) {
      this.chat.markAsRead(conversation.id).subscribe({ error: () => { /* tolerated */ } });
      // Optimistic local update — the server will broadcast ConversationUpdated to confirm.
      this.conversations.update(list =>
        list.map(c => c.id === conversation.id ? { ...c, unreadByAdmin: 0 } : c));
      this.totalUnread.update(t => Math.max(0, t - conversation.unreadByAdmin));
    }
  }

  /** Force re-pull the selected conversation's messages from the server. */
  refreshThread(): void {
    const conv = this.selected();
    if (!conv || this.loadingMessages()) return;
    this.loadingMessages.set(true);
    this.chat.getMessages(conv.id).subscribe({
      next: msgs => {
        this.messages.set(msgs);
        this.loadingMessages.set(false);
        this.shouldScrollToBottom = true;
      },
      error: () => this.loadingMessages.set(false)
    });
  }

  send(): void {
    const conv = this.selected();
    const text = this.draft.trim();
    if (!conv || !text) return;

    this.sending.set(true);
    this.chat.sendMessage(conv.id, text).subscribe({
      next: msg => {
        this.sending.set(false);
        this.draft = '';
        // Append locally for instant feedback; the hub broadcast is de-duped by id.
        const existing = this.messages();
        if (!existing.some(m => m.id === msg.id)) {
          this.messages.set([...existing, msg]);
        }
        this.shouldScrollToBottom = true;
      },
      error: () => { this.sending.set(false); }
    });
  }

  confirmDelete(conversation: ChatConversation): void {
    this.pendingDelete.set(conversation);
  }

  cancelDelete(): void {
    if (this.deleting()) return;
    this.pendingDelete.set(null);
  }

  performDelete(): void {
    const conv = this.pendingDelete();
    if (!conv || this.deleting()) return;

    this.deleting.set(true);
    this.chat.deleteConversation(conv.id).subscribe({
      next: () => {
        // The server broadcasts ConversationDeleted, which our effect picks up to
        // remove the row. Close the modal here either way for snappier feedback.
        this.deleting.set(false);
        this.pendingDelete.set(null);
      },
      error: () => {
        this.deleting.set(false);
        // Keep the modal open so the user can retry; could surface a toast here.
      }
    });
  }

  initialsOf(c: ChatConversation): string {
    const src = c.displayName?.trim() || (c.isGuest ? 'Guest' : 'Customer');
    const parts = src.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  formatTime(iso: string): string {
    try {
      return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  relativeTime(iso?: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    if (diff < 7 * 86400) return `${Math.floor(diff / 86400)}d`;
    return d.toLocaleDateString();
  }
}
