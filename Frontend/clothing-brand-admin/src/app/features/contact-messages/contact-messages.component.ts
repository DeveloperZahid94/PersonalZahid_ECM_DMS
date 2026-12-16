import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { Subject, Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ContactService } from '../../core/services/contact.service';
import { ThemeService } from '../../core/services/theme.service';
import { ContactMessage } from '../../core/models/contact-message.model';

/**
 * Admin inbox for contact-form submissions. Two-column layout:
 *   - Left: list of messages with unread badge, name, subject preview, relative time
 *   - Right: selected message detail + actions (reply via mailto, mark read/unread, delete)
 */
@Component({
  selector: 'app-contact-messages',
  standalone: true,
  imports: [CommonModule, FormsModule, MatSnackBarModule],
  template: `
    <div class="inbox-page">
      <header class="inbox-header">
        <div>
          <h1><i class="bi bi-envelope-paper"></i> Contact Messages</h1>
          <p class="subtitle">
            {{ totalCount() }} message(s)
            @if (unreadCount() > 0) {
              · <span class="unread-pill">{{ unreadCount() }} unread</span>
            }
          </p>
        </div>

        <div class="header-actions">
          <label class="filter-toggle">
            <input type="checkbox" [(ngModel)]="unreadOnly" (change)="onFilterChange()" />
            <span>Unread only</span>
          </label>
          <button class="btn btn-light" (click)="refresh()" [disabled]="loading()" title="Refresh">
            <i class="bi bi-arrow-clockwise" [class.spinning]="loading()"></i>
          </button>
        </div>
      </header>

      <div class="inbox-layout">
        <!-- List -->
        <aside class="msg-list">
          <div class="msg-search">
            <i class="bi bi-search"></i>
            <input
              type="text"
              placeholder="Search name, email, subject, or message…"
              [ngModel]="searchTerm()"
              (ngModelChange)="onSearchChange($event)" />
            @if (searchTerm()) {
              <button type="button" class="search-clear" (click)="onSearchChange('')" aria-label="Clear search">
                <i class="bi bi-x-lg"></i>
              </button>
            }
          </div>

          <div class="msg-scroll">
            @if (loading() && messages().length === 0) {
              <div class="empty"><span class="spinner"></span><span>Loading…</span></div>
            } @else if (messages().length === 0) {
              <div class="empty">
                <i class="bi bi-inbox"></i>
                <span>
                  @if (searchTerm()) { No messages match "{{ searchTerm() }}". }
                  @else if (unreadOnly) { No unread messages. }
                  @else { No messages yet. }
                </span>
              </div>
            } @else {
              <ul class="msg-items">
                @for (m of messages(); track m.id) {
                  <li
                    class="msg-item"
                    [class.active]="selectedId() === m.id"
                    [class.unread]="!m.isRead"
                    (click)="select(m)">
                    <div class="msg-avatar">{{ initialsOf(m.name) }}</div>
                    <div class="msg-meta">
                      <div class="msg-top">
                        <span class="msg-name">{{ m.name }}</span>
                        <span class="msg-time">{{ relativeTime(m.createdAt) }}</span>
                      </div>
                      <div class="msg-subject">{{ m.subject }}</div>
                      <div class="msg-preview">{{ previewOf(m.message) }}</div>
                    </div>
                    @if (!m.isRead) { <span class="dot" aria-label="Unread"></span> }
                  </li>
                }
              </ul>
            }
          </div>

          <!-- Pager -->
          @if (totalPages() > 1 || page() > 1) {
            <footer class="msg-pager">
              <span class="pager-range">{{ rangeLabel() }}</span>
              <div class="pager-controls">
                <button class="btn btn-light btn-icon"
                        [disabled]="page() <= 1 || loading()"
                        (click)="goToPage(page() - 1)"
                        title="Previous page" aria-label="Previous page">
                  <i class="bi bi-chevron-left"></i>
                </button>
                <span class="pager-position">Page {{ page() }} of {{ totalPages() }}</span>
                <button class="btn btn-light btn-icon"
                        [disabled]="page() >= totalPages() || loading()"
                        (click)="goToPage(page() + 1)"
                        title="Next page" aria-label="Next page">
                  <i class="bi bi-chevron-right"></i>
                </button>
              </div>
            </footer>
          }
        </aside>

        <!-- Detail -->
        <section class="msg-detail">
          @if (!selected()) {
            <div class="detail-empty">
              <i class="bi bi-envelope-open"></i>
              <h3>Select a message</h3>
              <p>Pick a submission on the left to see the full details.</p>
            </div>
          } @else {
            <header class="detail-header">
              <div class="detail-avatar">{{ initialsOf(selected()!.name) }}</div>
              <div class="detail-info">
                <div class="detail-name">{{ selected()!.name }}</div>
                <div class="detail-contact">
                  <a [href]="'mailto:' + selected()!.email">{{ selected()!.email }}</a>
                  @if (selected()!.phone) {
                    · <a [href]="'tel:' + selected()!.phone">{{ selected()!.phone }}</a>
                  }
                </div>
              </div>
              <div class="detail-actions">
                <button class="btn btn-light btn-sm" (click)="toggleRead()" [title]="selected()!.isRead ? 'Mark as unread' : 'Mark as read'">
                  <i class="bi" [class.bi-envelope-fill]="selected()!.isRead" [class.bi-envelope-open]="!selected()!.isRead"></i>
                  {{ selected()!.isRead ? 'Mark unread' : 'Mark read' }}
                </button>
                <button type="button" class="btn btn-primary btn-sm" (click)="openReplyComposer(selected()!)">
                  <i class="bi bi-reply"></i> Reply
                </button>
                <button class="btn btn-outline-danger btn-sm" (click)="confirmDelete(selected()!)">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </header>

            <div class="detail-meta-row">
              <div class="meta-chip"><i class="bi bi-tag"></i> {{ selected()!.subject }}</div>
              <div class="meta-chip"><i class="bi bi-clock"></i> {{ formatFull(selected()!.createdAt) }}</div>
            </div>

            <article class="detail-body">{{ selected()!.message }}</article>

            @if (selected()!.replyText) {
              <div class="reply-history">
                <div class="reply-history-head">
                  <i class="bi bi-reply-fill"></i>
                  Your reply sent {{ relativeTime(selected()!.repliedAt!) }}
                </div>
                <div class="reply-history-body">{{ selected()!.replyText }}</div>
              </div>
            }
          }
        </section>
      </div>

      <!-- Reply composer -->
      @if (replyTo()) {
        <div class="modal-backdrop" (click)="cancelReply()">
          <div class="modal-card reply-modal" (click)="$event.stopPropagation()">
            <header class="reply-modal-header">
              <div>
                <h3>Reply to {{ replyTo()!.name }}</h3>
                <p class="reply-modal-sub">{{ replyTo()!.email }}</p>
              </div>
              <button type="button" class="modal-close" (click)="cancelReply()" [disabled]="sendingReply()" aria-label="Close">
                <i class="bi bi-x-lg"></i>
              </button>
            </header>

            <div class="reply-modal-meta">
              <span class="meta-chip"><i class="bi bi-tag"></i> Re: {{ replyTo()!.subject }}</span>
            </div>

            <div class="reply-modal-original">
              <div class="original-label">Original message</div>
              <blockquote>{{ replyTo()!.message }}</blockquote>
            </div>

            <div class="reply-modal-compose">
              <label for="reply-textarea">Your reply</label>
              <textarea
                id="reply-textarea"
                class="reply-textarea"
                rows="6"
                placeholder="Type your reply here. The customer will receive this as an email from your configured sender."
                [(ngModel)]="replyDraft"
                [disabled]="sendingReply()"
                maxlength="5000"></textarea>
              <div class="reply-counter">{{ replyDraft.length }} / 5000</div>
            </div>

            @if (replyError()) {
              <div class="reply-error">
                <i class="bi bi-exclamation-triangle-fill"></i>
                {{ replyError() }}
              </div>
            }

            <footer class="reply-modal-actions">
              <button class="btn btn-light" (click)="cancelReply()" [disabled]="sendingReply()">Cancel</button>
              <button class="btn btn-primary" (click)="sendReply()" [disabled]="sendingReply() || !replyDraft.trim()">
                @if (sendingReply()) {
                  <span class="spinner-sm"></span> Sending…
                } @else {
                  <i class="bi bi-send"></i> Send Reply
                }
              </button>
            </footer>
          </div>
        </div>
      }

      <!-- Delete confirm -->
      @if (pendingDelete()) {
        <div class="modal-backdrop" (click)="cancelDelete()">
          <div class="modal-card" (click)="$event.stopPropagation()">
            <div class="modal-icon"><i class="bi bi-exclamation-triangle-fill"></i></div>
            <h3>Delete this message?</h3>
            <p>
              You're about to permanently delete the message from
              <strong>{{ pendingDelete()!.name }}</strong>. This can't be undone.
            </p>
            <div class="modal-actions">
              <button class="btn btn-light" (click)="cancelDelete()" [disabled]="deleting()">Cancel</button>
              <button class="btn btn-danger" (click)="performDelete()" [disabled]="deleting()">
                @if (deleting()) { <span class="spinner-sm"></span> Deleting… }
                @else { <i class="bi bi-trash"></i> Delete }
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
      margin-bottom: 1rem; gap: 1rem; flex-wrap: wrap;
    }
    .inbox-header h1 {
      font-size: 1.5rem; font-weight: 600; color: var(--adm-ink);
      margin: 0 0 0.25rem; display: flex; align-items: center; gap: 0.5rem;
    }
    .inbox-header h1 i { color: var(--primary-color, var(--adm-accent)); }
    .subtitle { color: var(--adm-muted); font-size: 0.875rem; margin: 0; }
    .unread-pill {
      display: inline-block; padding: 0.0625rem 0.5rem; border-radius: 999px;
      background: #fef2f2; color: #b91c1c; font-weight: 600; font-size: 0.75rem;
    }

    .header-actions { display: flex; gap: 0.625rem; align-items: center; }
    .filter-toggle {
      display: inline-flex; align-items: center; gap: 0.4375rem;
      font-size: 0.875rem; color: var(--adm-ink-2); cursor: pointer; user-select: none;
    }
    .filter-toggle input { accent-color: var(--primary-color, var(--adm-accent)); }
    .spinning { animation: spin 0.8s linear infinite; display: inline-block; }
    @keyframes spin { to { transform: rotate(360deg); } }

    .inbox-layout {
      display: grid;
      grid-template-columns: 380px 1fr;
      gap: 1rem;
      height: calc(100vh - 200px);
      min-height: 480px;
    }
    @media (max-width: 900px) {
      .inbox-layout { grid-template-columns: 1fr; height: auto; }
      .msg-list { max-height: 360px; }
    }

    .msg-list, .msg-detail {
      background: white;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .msg-search {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 0.625rem 0.875rem; border-bottom: 1px solid var(--adm-line);
      flex-shrink: 0;
    }
    .msg-search i { color: var(--adm-faint); }
    .msg-search input { flex: 1; border: none; outline: none; background: transparent; font-size: 0.875rem; }
    .search-clear {
      width: 22px; height: 22px;
      border: none; background: transparent;
      color: var(--adm-faint); cursor: pointer; border-radius: 6px;
      display: flex; align-items: center; justify-content: center;
    }
    .search-clear:hover { background: var(--adm-surface-3); color: var(--adm-ink-2); }
    .search-clear i { font-size: 0.75rem; }

    /* Scrolling list container — must sit between the sticky search bar above
       and the pager footer below, so we use a flex middle column. */
    .msg-scroll {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      min-height: 0;
    }

    /* Pager pinned to the bottom of the list pane (outside the scroll area) */
    .msg-pager {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      padding: 0.5rem 0.75rem;
      border-top: 1px solid var(--adm-line);
      background: var(--adm-surface-2);
      font-size: 0.75rem;
      color: var(--adm-muted);
      flex-shrink: 0;
    }
    .pager-range { white-space: nowrap; }
    .pager-controls {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
    }
    .pager-position {
      font-variant-numeric: tabular-nums;
      color: var(--adm-ink-2);
      font-weight: 500;
      min-width: 7.5rem;
      text-align: center;
    }
    .btn-icon {
      width: 30px; height: 30px;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .btn-icon i { font-size: 0.875rem; }

    .empty, .detail-empty {
      flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
      color: var(--adm-faint); padding: 2rem; gap: 0.5rem; text-align: center;
    }
    .empty i, .detail-empty i { font-size: 2.5rem; color: #cbd5e1; }
    .detail-empty h3 { margin: 0; color: var(--adm-ink-2); font-size: 1.0625rem; }
    .detail-empty p { margin: 0; font-size: 0.875rem; }
    .spinner {
      width: 18px; height: 18px; border: 2px solid var(--adm-line-strong); border-top-color: var(--primary-color, var(--adm-accent));
      border-radius: 50%; animation: spin 0.8s linear infinite;
    }

    .msg-items { list-style: none; margin: 0; padding: 0; }
    .msg-item {
      position: relative;
      display: flex; gap: 0.75rem; padding: 0.875rem;
      border-bottom: 1px solid var(--adm-line);
      cursor: pointer; transition: background 0.15s ease;
    }
    .msg-item:hover { background: var(--adm-surface-2); }
    .msg-item.active { background: var(--adm-accent-soft); }
    .msg-item.unread .msg-name,
    .msg-item.unread .msg-subject { color: var(--adm-ink); font-weight: 600; }

    .msg-avatar {
      width: 40px; height: 40px; border-radius: 50%;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      color: white; display: flex; align-items: center; justify-content: center;
      font-weight: 600; font-size: 0.875rem; flex-shrink: 0;
    }
    .msg-meta { flex: 1; min-width: 0; }
    .msg-top { display: flex; justify-content: space-between; align-items: baseline; gap: 0.5rem; }
    .msg-name { font-size: 0.875rem; color: var(--adm-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .msg-time { font-size: 0.6875rem; color: var(--adm-faint); flex-shrink: 0; }
    .msg-subject {
      font-size: 0.8125rem; color: var(--adm-ink-2); margin-top: 0.125rem;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .msg-preview {
      font-size: 0.75rem; color: var(--adm-faint); margin-top: 0.125rem;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .dot {
      position: absolute; top: 0.875rem; right: 0.875rem;
      width: 8px; height: 8px; border-radius: 50%; background: var(--primary-color, var(--adm-accent-strong));
    }

    /* Detail */
    .detail-header {
      display: flex; gap: 0.875rem; align-items: center;
      padding: 1rem 1.25rem; border-bottom: 1px solid var(--adm-line);
      flex-shrink: 0;
    }
    .detail-avatar {
      width: 44px; height: 44px; border-radius: 50%;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      color: white; display: flex; align-items: center; justify-content: center;
      font-weight: 600;
    }
    .detail-info { flex: 1; min-width: 0; }
    .detail-name { font-weight: 600; color: var(--adm-ink); font-size: 1rem; }
    .detail-contact { font-size: 0.8125rem; color: var(--adm-muted); margin-top: 0.125rem; }
    .detail-contact a { color: var(--adm-ink-2); text-decoration: none; }
    .detail-contact a:hover { color: var(--primary-color, var(--adm-accent-strong)); text-decoration: underline; }

    .detail-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .btn-sm { display: inline-flex; align-items: center; gap: 0.375rem; }

    .detail-meta-row {
      display: flex; gap: 0.5rem; flex-wrap: wrap;
      padding: 0.75rem 1.25rem; border-bottom: 1px solid var(--adm-line);
      background: var(--adm-surface-2);
    }
    .meta-chip {
      display: inline-flex; align-items: center; gap: 0.4375rem;
      padding: 0.3125rem 0.6875rem;
      background: white; border: 1px solid var(--adm-line);
      border-radius: 999px;
      font-size: 0.75rem; color: var(--adm-ink-2);
    }
    .meta-chip i { color: var(--adm-faint); }

    .detail-body {
      flex: 1; overflow-y: auto; padding: 1.25rem;
      color: var(--adm-ink); font-size: 0.9375rem; line-height: 1.7;
      white-space: pre-wrap; word-break: break-word;
    }

    /* Prior reply history block, shown only after admin has replied at least once */
    .reply-history {
      margin: 0 1.25rem 1.25rem;
      border-radius: 10px;
      border: 1px solid #c6e6c8;
      background: #f1faf2;
      overflow: hidden;
    }
    .reply-history-head {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 0.625rem 1rem;
      background: #e3f5e6;
      color: #15803d;
      font-size: 0.8125rem;
      font-weight: 600;
    }
    .reply-history-body {
      padding: 0.875rem 1rem;
      color: var(--adm-ink);
      font-size: 0.9375rem;
      line-height: 1.65;
      white-space: pre-wrap;
      word-break: break-word;
    }

    /* Reply composer modal — wider than confirm modal because it holds a textarea */
    .reply-modal {
      max-width: 640px;
      text-align: left;
      padding: 0;
      overflow: hidden;
    }
    .reply-modal-header {
      display: flex; align-items: flex-start; justify-content: space-between;
      gap: 1rem;
      padding: 1.25rem 1.5rem 0.875rem;
      border-bottom: 1px solid var(--adm-line);
    }
    .reply-modal-header h3 {
      margin: 0 0 0.125rem;
      font-size: 1.0625rem;
      color: var(--adm-ink);
    }
    .reply-modal-sub { margin: 0; font-size: 0.8125rem; color: var(--adm-muted); }
    .modal-close {
      width: 32px; height: 32px;
      border: none; background: transparent;
      color: var(--adm-faint); cursor: pointer; border-radius: 8px;
      display: flex; align-items: center; justify-content: center;
    }
    .modal-close:hover:not(:disabled) { background: var(--adm-surface-3); color: var(--adm-ink); }
    .modal-close:disabled { opacity: 0.4; cursor: not-allowed; }

    .reply-modal-meta {
      display: flex; gap: 0.5rem; flex-wrap: wrap;
      padding: 0.75rem 1.5rem 0;
    }
    /* meta-chip styling reused from .detail-meta-row's chips */

    .reply-modal-original {
      padding: 0.875rem 1.5rem;
    }
    .original-label {
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--adm-faint);
      margin-bottom: 0.375rem;
    }
    .reply-modal-original blockquote {
      margin: 0;
      padding: 0.75rem 1rem;
      background: var(--adm-surface-2);
      border-left: 3px solid var(--adm-line-strong);
      border-radius: 0 8px 8px 0;
      color: var(--adm-ink-2);
      font-size: 0.875rem;
      line-height: 1.55;
      white-space: pre-wrap;
      max-height: 140px;
      overflow-y: auto;
    }

    .reply-modal-compose {
      padding: 0.5rem 1.5rem 0;
      display: flex; flex-direction: column; gap: 0.4375rem;
    }
    .reply-modal-compose label {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--adm-ink-2);
    }
    .reply-textarea {
      width: 100%;
      box-sizing: border-box;
      padding: 0.75rem 0.875rem;
      border: 1px solid var(--adm-line);
      border-radius: 10px;
      font-size: 0.9375rem;
      font-family: inherit;
      line-height: 1.5;
      color: var(--adm-ink);
      resize: vertical;
      min-height: 120px;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .reply-textarea:focus {
      outline: none;
      border-color: var(--primary-color, var(--adm-accent-strong));
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.12);
    }
    .reply-textarea:disabled { background: var(--adm-surface-2); cursor: not-allowed; }
    .reply-counter {
      align-self: flex-end;
      font-size: 0.75rem;
      color: var(--adm-faint);
    }

    .reply-error {
      margin: 0.5rem 1.5rem 0;
      padding: 0.625rem 0.875rem;
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: 8px;
      color: #b91c1c;
      font-size: 0.8125rem;
      display: flex; align-items: center; gap: 0.5rem;
    }

    .reply-modal-actions {
      display: flex; justify-content: flex-end; gap: 0.625rem;
      padding: 1rem 1.5rem 1.25rem;
      border-top: 1px solid var(--adm-line);
      margin-top: 1rem;
    }
    .reply-modal-actions .btn { display: inline-flex; align-items: center; gap: 0.375rem; }

    /* Confirm modal */
    .modal-backdrop {
      position: fixed; inset: 0;
      background: rgba(15, 23, 42, 0.55);
      display: flex; align-items: center; justify-content: center;
      z-index: 2000; padding: 1rem;
      animation: fade-in 0.15s ease;
    }
    .modal-card {
      background: white; border-radius: 14px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
      max-width: 420px; width: 100%;
      padding: 1.5rem; text-align: center;
      animation: scale-in 0.18s ease;
    }
    .modal-icon {
      width: 56px; height: 56px; border-radius: 50%;
      background: #fef3c7; color: #b45309;
      font-size: 1.625rem;
      margin: 0 auto 0.75rem;
      display: flex; align-items: center; justify-content: center;
    }
    .modal-card h3 { margin: 0 0 0.5rem; font-size: 1.125rem; color: var(--adm-ink); }
    .modal-card p { margin: 0 0 1.25rem; font-size: 0.875rem; color: var(--adm-ink-2); line-height: 1.5; }
    .modal-card p strong { color: var(--adm-ink); }
    .modal-actions { display: flex; gap: 0.625rem; justify-content: flex-end; }
    .spinner-sm {
      width: 14px; height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.4);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
      display: inline-block;
    }
    @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
    @keyframes scale-in { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
  `]
})
export class ContactMessagesComponent implements OnInit, OnDestroy {
  private contactService = inject(ContactService);
  private themeService = inject(ThemeService);
  private snackBar = inject(MatSnackBar);

  // Page size used when paging through the inbox. 20 fits comfortably in the
  // list pane on most screens.
  private static readonly PAGE_SIZE = 20;

  messages = signal<ContactMessage[]>([]);
  totalCount = signal(0);
  unreadCount = signal(0);
  loading = signal(false);

  // Paging + filter state
  page = signal(1);
  searchTerm = signal('');
  unreadOnly = false;

  totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / ContactMessagesComponent.PAGE_SIZE)));

  /** "Showing 1–20 of 137" style label for the pager. */
  rangeLabel = computed(() => {
    const total = this.totalCount();
    if (total === 0) return '0 messages';
    const start = (this.page() - 1) * ContactMessagesComponent.PAGE_SIZE + 1;
    const end = Math.min(this.page() * ContactMessagesComponent.PAGE_SIZE, total);
    return `${start}–${end} of ${total}`;
  });

  selectedId = signal<string | null>(null);
  selected = computed(() => this.messages().find(m => m.id === this.selectedId()) ?? null);

  pendingDelete = signal<ContactMessage | null>(null);
  deleting = signal(false);

  // Reply composer state — null when the modal is closed.
  replyTo = signal<ContactMessage | null>(null);
  replyDraft = '';
  sendingReply = signal(false);
  replyError = signal<string | null>(null);

  // Debounce search input so we don't hammer the API on every keystroke.
  private searchInput$ = new Subject<string>();
  private searchSub?: Subscription;

  ngOnInit(): void {
    this.searchSub = this.searchInput$
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(term => {
        this.searchTerm.set(term);
        this.page.set(1);            // any search change resets to the first page
        this.refresh();
      });

    this.refresh();
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  refresh(): void {
    this.loading.set(true);
    this.contactService
      .list(this.page(), ContactMessagesComponent.PAGE_SIZE, this.unreadOnly, this.searchTerm())
      .subscribe({
        next: data => {
          this.messages.set(data.items);
          this.totalCount.set(data.totalCount);
          this.unreadCount.set(data.unreadCount);
          this.loading.set(false);

          // If the active selection scrolled off this page (e.g. after delete +
          // page back), clear the detail pane so we don't show stale data.
          const id = this.selectedId();
          if (id && !data.items.some(m => m.id === id)) {
            this.selectedId.set(null);
          }
        },
        error: () => this.loading.set(false)
      });
  }

  /** Wired to the search input's (ngModelChange). */
  onSearchChange(term: string): void {
    this.searchInput$.next(term ?? '');
  }

  /** Move to a specific page. Clamped to the valid range. */
  goToPage(target: number): void {
    const clamped = Math.min(Math.max(1, target), this.totalPages());
    if (clamped === this.page()) return;
    this.page.set(clamped);
    this.refresh();
  }

  /** Unread-only toggle changed — always reset to page 1, then refetch. */
  onFilterChange(): void {
    this.page.set(1);
    this.refresh();
  }

  select(m: ContactMessage): void {
    this.selectedId.set(m.id);
    // Auto-mark-as-read when opening an unread message.
    if (!m.isRead) {
      this.contactService.setRead(m.id, true).subscribe({
        next: () => {
          this.messages.update(list =>
            list.map(x => x.id === m.id ? { ...x, isRead: true } : x));
          this.unreadCount.update(n => Math.max(0, n - 1));
        },
        error: () => { /* tolerated */ }
      });
    }
  }

  toggleRead(): void {
    const m = this.selected();
    if (!m) return;
    const target = !m.isRead;
    this.contactService.setRead(m.id, target).subscribe({
      next: () => {
        this.messages.update(list =>
          list.map(x => x.id === m.id ? { ...x, isRead: target } : x));
        this.unreadCount.update(n => Math.max(0, n + (target ? -1 : 1)));
      },
      error: () => { /* tolerated */ }
    });
  }

  confirmDelete(m: ContactMessage): void {
    this.pendingDelete.set(m);
  }

  cancelDelete(): void {
    if (this.deleting()) return;
    this.pendingDelete.set(null);
  }

  performDelete(): void {
    const m = this.pendingDelete();
    if (!m || this.deleting()) return;
    this.deleting.set(true);
    this.contactService.delete(m.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        if (this.selectedId() === m.id) this.selectedId.set(null);

        // If the deleted item was the only one on this page, step back a page
        // (otherwise we'd land on an empty page) — then refetch from the server
        // so paging totals stay accurate.
        if (this.messages().length === 1 && this.page() > 1) {
          this.page.update(p => p - 1);
        }
        this.refresh();
      },
      error: () => this.deleting.set(false)
    });
  }

  /**
   * Open the in-app reply composer. If the admin has already replied to this
   * message before, prefill the textarea with their previous text so they can
   * edit and resend.
   */
  openReplyComposer(m: ContactMessage): void {
    this.replyError.set(null);
    this.replyDraft = m.replyText ?? '';
    this.replyTo.set(m);
  }

  cancelReply(): void {
    if (this.sendingReply()) return;
    this.replyTo.set(null);
    this.replyDraft = '';
    this.replyError.set(null);
  }

  /**
   * Send the typed reply through the server. On success, persists the reply
   * locally, marks the message as read in the list, and closes the composer.
   * On failure, surfaces the server error inside the modal so the admin can
   * fix it and retry without losing what they typed.
   */
  sendReply(): void {
    const target = this.replyTo();
    const text = this.replyDraft.trim();
    if (!target || !text || this.sendingReply()) return;

    this.sendingReply.set(true);
    this.replyError.set(null);

    this.contactService.sendReply(target.id, text).subscribe({
      next: updated => {
        this.sendingReply.set(false);
        this.replyTo.set(null);
        this.replyDraft = '';

        // Reflect the new reply + auto-read state in the local list.
        this.messages.update(list =>
          list.map(x => x.id === updated.id ? updated : x));
        if (!target.isRead) {
          this.unreadCount.update(n => Math.max(0, n - 1));
        }

        this.snackBar.open(`Reply sent to ${updated.email}.`, 'Close',
          { duration: 4000, horizontalPosition: 'center', verticalPosition: 'bottom' });
      },
      error: err => {
        this.sendingReply.set(false);
        // Surface the server's message inside the modal — useful when the
        // email service isn't configured ("Email service is disabled").
        const msg = err?.error?.message
          || err?.message
          || 'Failed to send reply. Check the email service configuration in Super Admin → Email Settings.';
        this.replyError.set(msg);
      }
    });
  }

  initialsOf(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  previewOf(msg: string): string {
    if (!msg) return '';
    const single = msg.replace(/\s+/g, ' ').trim();
    return single.length > 100 ? single.slice(0, 100) + '…' : single;
  }

  formatFull(iso: string): string {
    try {
      return new Date(iso).toLocaleString([], {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    } catch { return iso; }
  }

  relativeTime(iso: string): string {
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
