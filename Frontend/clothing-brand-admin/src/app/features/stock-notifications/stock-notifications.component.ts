import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import {
  StockNotificationService,
  StockNotificationGroup
} from '../../core/services/stock-notification.service';
import { ProductService } from '../../core/services/product.service';
import { ProductSizeDto } from '../../core/models';

/**
 * Admin "Stock Alerts" page — one row per product that has pending
 * "Notify me when available" requests. Admin reviews the list (sorted by
 * oldest request) and triggers the email broadcast for a product once it's
 * back in stock.
 */
@Component({
  selector: 'app-stock-notifications',
  standalone: true,
  imports: [CommonModule, FormsModule, MatSnackBarModule],
  template: `
    <div class="page">
      <header class="page-header">
        <div>
          <h1><i class="bi bi-bell-fill"></i> Stock Alerts</h1>
          <p class="subtitle">
            {{ totalPending() }} pending request(s) across {{ groups().length }} product(s)
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-light" (click)="refresh()" [disabled]="loading()" title="Refresh">
            <i class="bi bi-arrow-clockwise" [class.spinning]="loading()"></i>
          </button>
        </div>
      </header>

      @if (loading() && groups().length === 0) {
        <div class="empty">
          <span class="spinner"></span>
          <span>Loading…</span>
        </div>
      } @else if (groups().length === 0) {
        <div class="empty">
          <i class="bi bi-inbox"></i>
          <p>No customers are waiting on restock right now.</p>
          <small>Pending requests will show up here once shoppers ask to be notified about out-of-stock products.</small>
        </div>
      } @else {
        <div class="cards">
          @for (g of groups(); track g.productId) {
            <article class="card" [class.in-stock]="g.stockQuantity > 0">
              <div class="thumb">
                @if (g.productImage) {
                  <img [src]="g.productImage" [alt]="g.productName" />
                } @else {
                  <i class="bi bi-image"></i>
                }
              </div>

              <div class="info">
                <h3>{{ g.productName }}</h3>
                <div class="meta">
                  <span class="badge" [class.badge-warn]="g.stockQuantity === 0" [class.badge-ok]="g.stockQuantity > 0">
                    {{ g.stockQuantity > 0 ? (g.stockQuantity + ' in stock') : 'Out of stock' }}
                  </span>
                  <span class="meta-item">
                    <i class="bi bi-people"></i> {{ g.pendingCount }} waiting
                  </span>
                  <span class="meta-item" [title]="g.oldestRequestAt">
                    <i class="bi bi-clock-history"></i> Oldest: {{ relativeTime(g.oldestRequestAt) }}
                  </span>
                  <button class="meta-link" type="button" (click)="openSizeView(g)">
                    <i class="bi bi-rulers"></i> View by size
                  </button>
                </div>
              </div>

              <div class="actions">
                <button class="btn-send"
                        (click)="sendForProduct(g)"
                        [disabled]="sending().has(g.productId) || g.stockQuantity === 0"
                        [title]="g.stockQuantity === 0 ? 'Restock the product before sending notifications.' : 'Send back-in-stock emails to everyone pending on this product.'">
                  @if (sending().has(g.productId)) {
                    <span class="spinner-sm"></span>
                    <span>Sending…</span>
                  } @else {
                    <i class="bi bi-send"></i>
                    <span>Notify {{ g.pendingCount }}</span>
                  }
                </button>
              </div>
            </article>
          }
        </div>
      }

      <!-- Inventory-by-size modal -->
      @if (sizeViewOpen()) {
        <div class="size-view-backdrop" (click)="closeSizeView()">
          <div class="size-view-modal" (click)="$event.stopPropagation()">
            <div class="size-view-header">
              <div>
                <h5>Stock by Size</h5>
                <small>{{ sizeViewProduct()?.productName }}</small>
              </div>
              <button class="size-view-close" (click)="closeSizeView()" aria-label="Close">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>

            <div class="size-view-body">
              @if (sizeViewLoading()) {
                <div class="size-view-loading"><span class="spinner"></span></div>
              } @else if (sizeViewSizes().length === 0) {
                <div class="size-view-none">
                  <i class="bi bi-rulers"></i>
                  <p>This product has no sizes configured.</p>
                  <small>Total stock: <strong>{{ sizeViewProduct()?.stockQuantity }}</strong></small>
                </div>
              } @else {
                <table class="size-table">
                  <thead>
                    <tr><th>Size</th><th class="num">In Stock</th><th class="num">Status</th></tr>
                  </thead>
                  <tbody>
                    @for (s of sizeViewSizes(); track s.id) {
                      <tr>
                        <td class="size-name">{{ s.name }}</td>
                        <td class="num">{{ s.stock }}</td>
                        <td class="num">
                          @if (s.stock === 0) {
                            <span class="badge badge-warn">Out of stock</span>
                          } @else {
                            <span class="badge badge-ok">In stock</span>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                  <tfoot>
                    <tr><td>Total</td><td class="num">{{ sizeViewTotal() }}</td><td></td></tr>
                  </tfoot>
                </table>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .page {
      padding: 1.5rem;
      max-width: 1100px;
      margin: 0 auto;
    }

    .meta-link {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
      background: none;
      border: none;
      padding: 0;
      color: var(--adm-accent-strong);
      font-size: 0.8125rem;
      font-weight: 600;
      cursor: pointer;
    }
    .meta-link:hover { text-decoration: underline; }

    .size-view-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1080;
      padding: 1rem;
    }
    .size-view-modal {
      background: #fff;
      border-radius: 12px;
      width: 100%;
      max-width: 420px;
      max-height: 85vh;
      overflow-y: auto;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.25);
    }
    .size-view-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      padding: 1.1rem 1.25rem;
      border-bottom: 1px solid var(--adm-line);
    }
    .size-view-header h5 { margin: 0; font-weight: 700; color: var(--adm-ink); }
    .size-view-header small { color: var(--adm-muted); }
    .size-view-close {
      background: var(--adm-surface-3); border: none; border-radius: 8px;
      width: 32px; height: 32px; cursor: pointer; color: var(--adm-ink-2);
    }
    .size-view-body { padding: 1rem 1.25rem 1.25rem; }
    .size-view-loading { display: flex; justify-content: center; padding: 1.5rem; }
    .size-view-none { text-align: center; color: var(--adm-muted); padding: 1.5rem; }
    .size-view-none i { font-size: 1.75rem; color: var(--adm-faint); display: block; margin-bottom: 0.5rem; }
    .size-view-none p { margin: 0 0 0.25rem; }
    .size-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
    .size-table th { text-align: left; color: var(--adm-muted); font-weight: 600; padding: 0.4rem 0.5rem; border-bottom: 1px solid var(--adm-line); }
    .size-table td { padding: 0.45rem 0.5rem; border-bottom: 1px solid var(--adm-line); }
    .size-table .num { text-align: center; }
    .size-table .size-name { font-weight: 600; color: var(--adm-ink); }
    .size-table tfoot td { font-weight: 700; border-top: 1px solid var(--adm-line); border-bottom: none; }

    .page-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    .page-header h1 {
      margin: 0;
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--adm-ink);
      display: flex;
      align-items: center;
      gap: 0.625rem;
    }

    .page-header h1 i {
      color: #f59e0b;
    }

    .subtitle {
      margin: 0.25rem 0 0;
      color: var(--adm-muted);
      font-size: 0.875rem;
    }

    .header-actions {
      display: flex;
      gap: 0.5rem;
    }

    .btn-light {
      width: 40px;
      height: 40px;
      background: var(--adm-surface-3);
      border: 1px solid var(--adm-line);
      border-radius: 0.625rem;
      color: var(--adm-ink-2);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
    }

    .btn-light:hover:not(:disabled) {
      background: var(--adm-line);
      color: var(--adm-ink);
    }

    .spinning {
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 4rem 1.5rem;
      color: var(--adm-faint);
      text-align: center;
      gap: 0.75rem;
    }

    .empty i { font-size: 3rem; color: #cbd5e1; }
    .empty p { margin: 0; font-size: 1rem; color: var(--adm-ink-2); }
    .empty small { font-size: 0.8125rem; max-width: 380px; }

    .spinner {
      width: 28px;
      height: 28px;
      border: 3px solid var(--adm-line);
      border-top-color: #f59e0b;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    .spinner-sm {
      width: 14px;
      height: 14px;
      border: 2px solid rgba(255,255,255,0.4);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }

    .cards {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .card {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem;
      background: white;
      border: 1px solid var(--adm-line);
      border-radius: 0.75rem;
      transition: box-shadow 0.15s ease, transform 0.15s ease;
    }

    .card:hover {
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
    }

    .card.in-stock {
      border-color: #86efac;
      background: linear-gradient(180deg, #f0fdf4 0%, white 100%);
    }

    .thumb {
      width: 64px;
      height: 64px;
      border-radius: 0.5rem;
      background: var(--adm-surface-3);
      flex-shrink: 0;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--adm-faint);
      font-size: 1.5rem;
    }

    .thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .info {
      flex: 1;
      min-width: 0;
    }

    .info h3 {
      margin: 0 0 0.375rem;
      font-size: 0.9375rem;
      font-weight: 600;
      color: var(--adm-ink);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.625rem;
      align-items: center;
      font-size: 0.8125rem;
      color: var(--adm-muted);
    }

    .badge {
      padding: 0.1875rem 0.625rem;
      border-radius: 999px;
      font-weight: 600;
      font-size: 0.75rem;
    }

    .badge-warn {
      background: #fef3c7;
      color: #b45309;
    }

    .badge-ok {
      background: #dcfce7;
      color: #166534;
    }

    .meta-item {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
    }

    .meta-item i {
      font-size: 0.875rem;
    }

    .actions {
      flex-shrink: 0;
    }

    .btn-send {
      padding: 0.625rem 1.125rem;
      background: linear-gradient(135deg, var(--adm-accent-strong) 0%, var(--adm-accent-strong) 100%);
      color: white;
      border: none;
      border-radius: 0.5rem;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      transition: all 0.15s ease;
      box-shadow: 0 2px 6px rgba(var(--adm-accent-rgb), 0.25);
    }

    .btn-send:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(var(--adm-accent-rgb), 0.35);
    }

    .btn-send:disabled {
      background: var(--adm-line-strong);
      color: var(--adm-muted);
      cursor: not-allowed;
      box-shadow: none;
      transform: none;
    }

    @media (max-width: 640px) {
      .card {
        flex-wrap: wrap;
      }
      .info { width: 100%; order: 2; }
      .thumb { order: 1; }
      .actions { order: 3; width: 100%; }
      .btn-send { width: 100%; justify-content: center; }
    }
  `]
})
export class StockNotificationsComponent implements OnInit {
  private service = inject(StockNotificationService);
  private snackBar = inject(MatSnackBar);
  private productService = inject(ProductService);

  loading = signal(false);
  groups = signal<StockNotificationGroup[]>([]);
  sending = signal<Set<string>>(new Set());

  totalPending = computed(() =>
    this.groups().reduce((sum, g) => sum + g.pendingCount, 0)
  );

  // Inventory by-size modal (same detail as the Reports inventory tab).
  sizeViewOpen = signal(false);
  sizeViewLoading = signal(false);
  sizeViewProduct = signal<StockNotificationGroup | null>(null);
  sizeViewSizes = signal<ProductSizeDto[]>([]);
  sizeViewTotal = computed(() => this.sizeViewSizes().reduce((s, x) => s + (x.stock || 0), 0));

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.loading.set(true);
    this.service.listGrouped().subscribe({
      next: (rows) => {
        this.groups.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.snackBar.open('Failed to load stock alerts.', 'Close', { duration: 4000 });
      }
    });
  }

  sendForProduct(g: StockNotificationGroup): void {
    if (g.stockQuantity === 0) return;
    if (this.sending().has(g.productId)) return;

    const next = new Set(this.sending());
    next.add(g.productId);
    this.sending.set(next);

    this.service.sendForProduct(g.productId).subscribe({
      next: ({ message }) => {
        this.removeSending(g.productId);
        this.snackBar.open(message || 'Notifications sent.', 'Close', { duration: 4000 });
        this.refresh();
      },
      error: (err) => {
        this.removeSending(g.productId);
        const msg = err?.error?.message ?? 'Failed to send notifications.';
        this.snackBar.open(msg, 'Close', { duration: 4000 });
      }
    });
  }

  openSizeView(g: StockNotificationGroup): void {
    this.sizeViewProduct.set(g);
    this.sizeViewSizes.set([]);
    this.sizeViewOpen.set(true);
    this.sizeViewLoading.set(true);
    this.productService.getById(g.productId).subscribe({
      next: (resp) => {
        this.sizeViewSizes.set(resp?.data?.sizes ?? []);
        this.sizeViewLoading.set(false);
      },
      error: () => {
        this.sizeViewSizes.set([]);
        this.sizeViewLoading.set(false);
      }
    });
  }

  closeSizeView(): void {
    this.sizeViewOpen.set(false);
  }

  private removeSending(productId: string): void {
    const next = new Set(this.sending());
    next.delete(productId);
    this.sending.set(next);
  }

  relativeTime(iso: string): string {
    const then = new Date(iso).getTime();
    const diffSec = Math.max(0, Math.floor((Date.now() - then) / 1000));
    if (diffSec < 60) return 'just now';
    const min = Math.floor(diffSec / 60);
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const day = Math.floor(hr / 24);
    if (day < 30) return `${day}d ago`;
    const month = Math.floor(day / 30);
    if (month < 12) return `${month}mo ago`;
    return `${Math.floor(month / 12)}y ago`;
  }
}
