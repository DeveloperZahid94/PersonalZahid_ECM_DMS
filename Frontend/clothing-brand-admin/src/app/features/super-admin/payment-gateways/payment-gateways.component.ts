import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import { ThemeService } from '../../../core/services/theme.service';
import { PaymentGateway, PaymentGatewaySave } from '../../../core/models';

/**
 * Catalog of provider templates the SuperAdmin can pick from when adding a new
 * gateway. Keep the `provider` value lowercase and matching the backend
 * IPaymentProvider.ProviderId — that's what the factory looks up.
 */
interface ProviderTemplate {
  provider: string;
  label: string;
  description: string;
  signupUrl: string;
  keyIdLabel: string;
  keySecretLabel: string;
  testKeyExample: string;
  available: boolean;
}

const PROVIDER_CATALOG: ProviderTemplate[] = [
  {
    provider: 'razorpay',
    label: 'Razorpay',
    description: 'UPI, cards, netbanking, wallets, EMI. India-first. Recommended.',
    signupUrl: 'https://dashboard.razorpay.com/signup',
    keyIdLabel: 'Key ID',
    keySecretLabel: 'Key Secret',
    testKeyExample: 'rzp_test_XXXXXXXXXXXXXX',
    available: true
  },
  {
    provider: 'stripe',
    label: 'Stripe',
    description: 'Global. Coming soon — backend implementation pending.',
    signupUrl: 'https://dashboard.stripe.com/register',
    keyIdLabel: 'Publishable Key',
    keySecretLabel: 'Secret Key',
    testKeyExample: 'pk_test_XXXXXXXXXXXXXX',
    available: false
  },
  {
    provider: 'payu',
    label: 'PayU India',
    description: 'India. Coming soon — backend implementation pending.',
    signupUrl: 'https://onboarding.payu.in/',
    keyIdLabel: 'Merchant Key',
    keySecretLabel: 'Salt',
    testKeyExample: 'gtKFFx',
    available: false
  }
];

@Component({
  selector: 'app-payment-gateways',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div class="pg-container">
      <header class="page-header">
        <div class="header-left">
          <button class="back-btn" routerLink="/super-admin/dashboard">
            <i class="bi bi-arrow-left"></i>
          </button>
          <div>
            <h1>Payment Gateways</h1>
            <p>Configure providers used at checkout. Secrets are encrypted at rest.</p>
          </div>
        </div>
        <button class="btn-create" (click)="openCreateModal()">
          <i class="bi bi-plus-lg"></i> Add Gateway
        </button>
      </header>

      <main class="page-main">
        <!-- High-level checkout payment-mode toggles -->
        <section class="flags-card">
          <header>
            <h2>Checkout options</h2>
            <p>Controls which payment modes the customer sees on the checkout page.</p>
          </header>

          <div class="flags-grid">
            <label class="flag-row" [class.on]="allowCod()">
              <div>
                <strong><i class="bi bi-cash-stack"></i> Cash on Delivery</strong>
                <small>Customer pays in cash when the order is delivered.</small>
              </div>
              <input type="checkbox"
                     [checked]="allowCod()"
                     (change)="onAllowCodChange($event)"
                     [disabled]="savingFlags()" />
            </label>

            <label class="flag-row" [class.on]="allowOnline()">
              <div>
                <strong><i class="bi bi-credit-card-2-back-fill"></i> Online Payment</strong>
                <small>Card / UPI / Net Banking via the gateways below. At least one gateway must be enabled for this option to appear at checkout.</small>
              </div>
              <input type="checkbox"
                     [checked]="allowOnline()"
                     (change)="onAllowOnlineChange($event)"
                     [disabled]="savingFlags()" />
            </label>

            <label class="flag-row" [class.on]="enablePromoCodes()">
              <div>
                <strong><i class="bi bi-tag-fill"></i> Promo Codes</strong>
                <small>Show a "Have a promo code?" input at checkout. Admins create codes on each product's edit page.</small>
              </div>
              <input type="checkbox"
                     [checked]="enablePromoCodes()"
                     (change)="onEnablePromoCodesChange($event)"
                     [disabled]="savingFlags()" />
            </label>
          </div>

          @if (!allowCod() && !allowOnline()) {
            <div class="warn">
              <i class="bi bi-exclamation-triangle-fill"></i>
              Both payment modes are disabled &mdash; customers will not be able to complete checkout.
            </div>
          }
        </section>

        @if (loading()) {
          <div class="loading-state">
            <div class="spinner"></div>
            <p>Loading gateways...</p>
          </div>
        } @else if (gateways().length === 0) {
          <div class="empty-state">
            <i class="bi bi-credit-card-2-back"></i>
            <h3>No payment gateways configured</h3>
            <p>Add a gateway so customers can pay at checkout. Razorpay is recommended for India.</p>
            <button class="btn-primary" (click)="openCreateModal()">
              <i class="bi bi-plus-lg"></i> Add Gateway
            </button>
          </div>
        } @else {
          <div class="gateway-grid">
            @for (g of gateways(); track g.id) {
              <div class="gateway-card" [class.disabled]="!g.isEnabled">
                <div class="card-head">
                  <div>
                    <h3>
                      {{ g.displayName }}
                      @if (g.isDefault) {
                        <span class="badge default">Default</span>
                      }
                    </h3>
                    <small class="muted">{{ providerLabel(g.provider) }} &middot; {{ g.mode }}</small>
                  </div>
                  <span class="status-pill" [class.on]="g.isEnabled" [class.off]="!g.isEnabled">
                    {{ g.isEnabled ? 'Enabled' : 'Disabled' }}
                  </span>
                </div>

                <dl class="card-body">
                  <dt>Key ID</dt>
                  <dd><code>{{ g.keyId }}</code></dd>
                  <dt>Secret</dt>
                  <dd>
                    @if (g.hasKeySecret) {
                      <span class="secret-set"><i class="bi bi-check-circle-fill"></i> stored (encrypted)</span>
                    } @else {
                      <span class="secret-missing">not set</span>
                    }
                  </dd>
                  <dt>Webhook secret</dt>
                  <dd>
                    @if (g.hasWebhookSecret) {
                      <span class="secret-set"><i class="bi bi-check-circle-fill"></i> stored</span>
                    } @else {
                      <span class="muted">optional, not set</span>
                    }
                  </dd>
                </dl>

                <div class="card-actions">
                  <button class="btn-secondary" (click)="openEditModal(g)">
                    <i class="bi bi-pencil"></i> Edit
                  </button>
                  @if (!g.isDefault) {
                    <button class="btn-secondary" (click)="setDefault(g)">
                      <i class="bi bi-star"></i> Set default
                    </button>
                  }
                  <button class="btn-danger" (click)="confirmDelete(g)">
                    <i class="bi bi-trash"></i> Delete
                  </button>
                </div>
              </div>
            }
          </div>
        }
      </main>

      <!-- Create / Edit modal -->
      @if (showFormModal()) {
        <div class="modal-overlay" (click)="closeFormModal()">
          <div class="modal-content adm-modal" style="--w: 1080px" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <h2>{{ editing() ? 'Edit Payment Gateway' : 'Add Payment Gateway' }}</h2>
              <button class="btn-close" (click)="closeFormModal()"><i class="bi bi-x-lg"></i></button>
            </div>

            <form class="modal-body" (ngSubmit)="save()">
              @if (!editing()) {
                <div class="form-group">
                  <label>Provider *</label>
                  <div class="provider-grid">
                    @for (p of providerCatalog; track p.provider) {
                      <label class="provider-choice"
                             [class.selected]="form.provider === p.provider"
                             [class.disabled]="!p.available">
                        <input
                          type="radio"
                          name="provider"
                          [value]="p.provider"
                          [(ngModel)]="form.provider"
                          [disabled]="!p.available"
                          (change)="onProviderChange(p)" />
                        <div>
                          <strong>{{ p.label }}</strong>
                          <small>{{ p.description }}</small>
                          @if (p.available) {
                            <a [href]="p.signupUrl" target="_blank" rel="noopener" (click)="$event.stopPropagation()">
                              <i class="bi bi-box-arrow-up-right"></i> Sign up
                            </a>
                          }
                        </div>
                      </label>
                    }
                  </div>
                </div>
              }

              <div class="adm-cols adm-cols--3">
                <div class="form-group">
                  <label>Display name *</label>
                  <input type="text" name="displayName" [(ngModel)]="form.displayName" required
                         placeholder="e.g. Razorpay (Test)" />
                </div>
                <div class="form-group">
                  <label>Mode *</label>
                  <select name="mode" [(ngModel)]="form.mode">
                    <option value="test">Test</option>
                    <option value="live">Live</option>
                  </select>
                </div>
              <div class="adm-stack align-self-center">
                <label class="checkbox-label">
                  <input type="checkbox" name="isEnabled" [(ngModel)]="form.isEnabled" />
                  <span>Enabled (visible at checkout)</span>
                </label>
                <label class="checkbox-label">
                  <input type="checkbox" name="isDefault" [(ngModel)]="form.isDefault" />
                  <span>Default gateway</span>
                </label>
              </div>
              <div class="form-group">
                <label>{{ keyIdLabel() }} *</label>
                <input type="text" name="keyId" [(ngModel)]="form.keyId" required
                       [placeholder]="keyIdPlaceholder()" />
                <small class="hint">Safe to paste — this is the public/publishable identifier.</small>
              </div>

              <div class="form-group">
                <label>{{ keySecretLabel() }} {{ editing() ? '' : '*' }}</label>
                <input type="password" name="keySecret" [(ngModel)]="form.keySecret"
                       [required]="!editing()"
                       autocomplete="new-password"
                       [placeholder]="editing() ? 'Leave blank to keep current secret' : 'Paste secret here'" />
                <small class="hint">
                  Stored encrypted with ASP.NET Data Protection. Never sent back to the browser.
                </small>
              </div>

              <div class="form-group">
                <label>Webhook secret <small>(optional)</small></label>
                <input type="password" name="webhookSecret" [(ngModel)]="form.webhookSecret"
                       autocomplete="new-password"
                       placeholder="Used to verify inbound webhook payloads" />
                <small class="hint">
                  Found in Razorpay dashboard &rarr; Settings &rarr; Webhooks. Set this to enable
                  refund / async event handling.
                </small>
              </div>
              </div>

              <div class="modal-actions">
                <button type="button" class="btn-cancel" (click)="closeFormModal()">Cancel</button>
                <button type="submit" class="btn-save" [disabled]="saving() || !canSave()">
                  @if (saving()) {
                    <span class="spinner-small"></span> Saving...
                  } @else {
                    <i class="bi bi-check2"></i> {{ editing() ? 'Save changes' : 'Add gateway' }}
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      }

      <!-- Delete confirm -->
      @if (deletingGateway()) {
        <div class="modal-overlay" (click)="cancelDelete()">
          <div class="modal-content small" (click)="$event.stopPropagation()">
            <div class="modal-header danger">
              <h2>Delete gateway</h2>
              <button class="btn-close" (click)="cancelDelete()"><i class="bi bi-x-lg"></i></button>
            </div>
            <div class="modal-body">
              <p>Delete <strong>{{ deletingGateway()?.displayName }}</strong>? Customers will no longer be able to pay with this gateway.</p>
              <div class="modal-actions">
                <button type="button" class="btn-cancel" (click)="cancelDelete()">Cancel</button>
                <button class="btn-danger" (click)="doDelete()" [disabled]="saving()">
                  @if (saving()) { <span class="spinner-small"></span> Deleting... }
                  @else { <i class="bi bi-trash"></i> Delete }
                </button>
              </div>
            </div>
          </div>
        </div>
      }

      @if (toastMessage()) {
        <div class="toast" [class.success]="toastType() === 'success'" [class.error]="toastType() === 'error'">
          <i class="bi" [class.bi-check-circle]="toastType() === 'success'" [class.bi-exclamation-circle]="toastType() === 'error'"></i>
          {{ toastMessage() }}
        </div>
      }
    </div>
  `,
  styles: [`
    .pg-container { min-height: 100vh; background: var(--adm-night); color: #e2e8f0; }
    .page-header {
      display: flex; justify-content: space-between; align-items: center;
      padding: 1.5rem 2rem;
      background: rgba(255, 255, 255, 0.02);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .header-left { display: flex; align-items: center; gap: 1rem; }
    .back-btn {
      width: 40px; height: 40px; border-radius: 8px;
      background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--adm-night-muted); cursor: pointer; display: flex; align-items: center; justify-content: center;
    }
    .back-btn:hover { background: rgba(255, 255, 255, 0.1); color: white; }
    .page-header h1 { color: white; font-size: 1.5rem; font-weight: 700; margin: 0; }
    .page-header p { color: var(--adm-night-muted); font-size: 0.875rem; margin: 0.25rem 0 0; }
    .btn-create {
      display: inline-flex; align-items: center; gap: 0.5rem;
      padding: 0.7rem 1.25rem; border: none; border-radius: 8px;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      color: white; font-weight: 500; cursor: pointer;
    }
    .btn-create:hover { opacity: 0.9; }

    .page-main { padding: 2rem; }

    .flags-card {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 1.5rem;
      margin-bottom: 1.5rem;
    }
    .flags-card header { margin-bottom: 1rem; }
    .flags-card h2 { color: white; font-size: 1.05rem; margin: 0 0 0.2rem; font-weight: 600; }
    .flags-card header p { color: var(--adm-night-muted); font-size: 0.875rem; margin: 0; }

    .flags-grid {
      display: grid; gap: 0.6rem;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    }
    .flag-row {
      display: flex; align-items: center; gap: 1rem;
      padding: 0.85rem 1rem;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }
    .flag-row.on { border-color: rgba(var(--adm-accent-rgb), 0.5); background: rgba(var(--adm-accent-rgb), 0.06); }
    .flag-row > div { flex: 1; }
    .flag-row strong { display: block; color: #e2e8f0; font-size: 0.9rem; }
    .flag-row strong i { margin-right: 0.4rem; }
    .flag-row small { display: block; color: var(--adm-night-muted); font-size: 0.78rem; margin-top: 0.2rem; }
    .flag-row input[type="checkbox"] { width: 1.4rem; height: 1.4rem; accent-color: var(--adm-accent); cursor: pointer; }
    .flag-row input[type="checkbox"]:disabled { cursor: not-allowed; opacity: 0.5; }

    .warn {
      margin-top: 1rem; padding: 0.7rem 1rem;
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 8px;
      color: #fca5a5; font-size: 0.85rem;
    }
    .warn i { margin-right: 0.4rem; }
    .loading-state, .empty-state { text-align: center; padding: 4rem 2rem; color: var(--adm-night-muted); }
    .empty-state > i { font-size: 3rem; margin-bottom: 1rem; display: block; }
    .empty-state h3 { color: white; margin-bottom: 0.5rem; }
    .spinner {
      width: 48px; height: 48px;
      border: 3px solid rgba(255, 255, 255, 0.1); border-top-color: var(--adm-accent);
      border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 1rem;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .gateway-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
      gap: 1rem;
    }
    .gateway-card {
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px; padding: 1.25rem;
      display: flex; flex-direction: column; gap: 1rem;
    }
    .gateway-card.disabled { opacity: 0.7; }
    .card-head { display: flex; justify-content: space-between; align-items: start; }
    .card-head h3 { color: white; font-size: 1.05rem; margin: 0; display: flex; gap: 0.5rem; align-items: center; }
    .badge.default {
      font-size: 0.7rem; font-weight: 600; padding: 0.15rem 0.55rem;
      background: rgba(102, 126, 234, 0.2); color: #a5b4fc;
      border-radius: 999px; letter-spacing: 0.04em;
    }
    .status-pill {
      font-size: 0.72rem; padding: 0.25rem 0.7rem; border-radius: 999px;
      font-weight: 600; letter-spacing: 0.04em;
    }
    .status-pill.on  { background: rgba(34, 197, 94, 0.2); color: #4ade80; }
    .status-pill.off { background: rgba(239, 68, 68, 0.2); color: #f87171; }

    .card-body { display: grid; grid-template-columns: 110px 1fr; gap: 0.45rem 1rem; margin: 0; }
    .card-body dt { color: var(--adm-night-muted); font-size: 0.8rem; }
    .card-body dd { color: #e2e8f0; margin: 0; font-size: 0.85rem; word-break: break-all; }
    .card-body code { color: #a5b4fc; font-family: 'Consolas', monospace; }
    .secret-set { color: #4ade80; }
    .secret-set i { margin-right: 0.3rem; }
    .secret-missing { color: #f87171; }
    .muted { color: var(--adm-night-muted); }
    small.muted { font-size: 0.8rem; }

    .card-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .btn-primary, .btn-secondary, .btn-danger, .btn-save, .btn-cancel {
      display: inline-flex; align-items: center; gap: 0.4rem;
      padding: 0.5rem 0.95rem; border-radius: 6px; cursor: pointer;
      font-size: 0.85rem; font-weight: 500; border: 1px solid transparent;
    }
    .btn-primary {
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%); color: white; border: none;
    }
    .btn-secondary {
      background: rgba(255, 255, 255, 0.05); color: #e2e8f0;
      border-color: rgba(255, 255, 255, 0.12);
    }
    .btn-secondary:hover { background: rgba(255, 255, 255, 0.1); }
    .btn-danger { background: rgba(239, 68, 68, 0.15); color: #fca5a5; border-color: rgba(239, 68, 68, 0.4); }
    .btn-danger:hover { background: rgba(239, 68, 68, 0.25); }
    .btn-danger:disabled, .btn-save:disabled { opacity: 0.5; cursor: not-allowed; }

    /* Modal */
    .modal-overlay {
      position: fixed; inset: 0;
      background: rgba(0, 0, 0, 0.7);
      display: flex; align-items: center; justify-content: center;
      z-index: 1000; padding: 1rem;
    }
    .modal-content {
      background: var(--adm-night-2); border-radius: 12px;
      width: 100%; max-width: 620px; max-height: 90vh; overflow-y: auto;
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    .modal-content.small { max-width: 420px; }
    .modal-header {
      display: flex; justify-content: space-between; align-items: center;
      padding: 1.25rem 1.5rem; border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .modal-header.danger { background: rgba(239, 68, 68, 0.08); }
    .modal-header h2 { color: white; font-size: 1.1rem; margin: 0; }
    .btn-close {
      width: 32px; height: 32px; border-radius: 6px;
      background: transparent; color: var(--adm-night-muted);
      border: none; cursor: pointer;
    }
    .btn-close:hover { background: rgba(255, 255, 255, 0.1); color: white; }
    .modal-body { padding: 1.5rem; }
    .form-group { margin-bottom: 1.1rem; }
    .form-group label { display: block; color: var(--adm-night-muted); font-size: 0.85rem; margin-bottom: 0.4rem; }
    .form-group label small { color: var(--adm-night-muted); }
    .form-group input[type="text"],
    .form-group input[type="password"],
    .form-group select {
      width: 100%; padding: 0.65rem 0.85rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px; color: white; font-size: 0.875rem; outline: none;
    }
    .form-group input:focus, .form-group select:focus { border-color: var(--adm-accent); }
    .form-group .hint { display: block; color: var(--adm-night-muted); font-size: 0.75rem; margin-top: 0.35rem; }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .checkbox-label { display: flex; align-items: center; gap: 0.5rem; color: #e2e8f0; cursor: pointer; }
    .checkbox-label input[type="checkbox"] { width: 16px; height: 16px; accent-color: var(--adm-accent); }

    .provider-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 0.6rem; }
    .provider-choice {
      display: flex; gap: 0.6rem; align-items: flex-start;
      padding: 0.85rem; border-radius: 8px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.1);
      cursor: pointer;
    }
    .provider-choice.selected { border-color: var(--adm-accent); background: rgba(var(--adm-accent-rgb), 0.08); }
    .provider-choice.disabled { opacity: 0.45; cursor: not-allowed; }
    .provider-choice input[type="radio"] { margin-top: 0.2rem; accent-color: var(--adm-accent); }
    .provider-choice strong { display: block; color: #e2e8f0; font-size: 0.9rem; }
    .provider-choice small { display: block; color: var(--adm-night-muted); font-size: 0.78rem; margin-top: 0.2rem; }
    .provider-choice a {
      display: inline-block; margin-top: 0.45rem;
      color: #a5b4fc; font-size: 0.78rem; text-decoration: none;
    }
    .provider-choice a:hover { text-decoration: underline; }

    .modal-actions {
      display: flex; justify-content: flex-end; gap: 0.75rem;
      padding-top: 1rem; border-top: 1px solid rgba(255, 255, 255, 0.1); margin-top: 1rem;
    }
    .btn-cancel {
      background: transparent; color: var(--adm-night-muted);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    .btn-cancel:hover { background: rgba(255, 255, 255, 0.05); color: white; }
    .btn-save {
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%); color: white; border: none;
    }
    .spinner-small {
      width: 14px; height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.3); border-radius: 50%;
      border-top-color: white; animation: spin 1s linear infinite;
    }

    .toast {
      position: fixed; bottom: 2rem; right: 2rem;
      display: flex; align-items: center; gap: 0.7rem;
      padding: 0.9rem 1.4rem; border-radius: 8px; z-index: 1001;
      animation: slideIn 0.25s ease;
    }
    .toast.success { background: #22c55e; color: white; }
    .toast.error   { background: #ef4444; color: white; }
    @keyframes slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to   { transform: translateX(0); opacity: 1; }
    }
  `]
})
export class PaymentGatewaysComponent implements OnInit {
  private superAdminService = inject(SuperAdminService);
  private themeService = inject(ThemeService);
  private router = inject(Router);

  providerCatalog = PROVIDER_CATALOG;

  gateways = signal<PaymentGateway[]>([]);
  loading = signal(true);
  saving = signal(false);

  // High-level checkout payment-mode toggles. Mirrored from BrandSettings via
  // the public /api/brand/theme endpoint. Saves go through a dedicated
  // PUT /api/superadmin/checkout-payment-flags so we don't round-trip the
  // entire brand-settings row to flip two booleans.
  allowCod = signal(true);
  allowOnline = signal(true);
  enablePromoCodes = signal(false);
  savingFlags = signal(false);

  showFormModal = signal(false);
  editing = signal<PaymentGateway | null>(null);
  deletingGateway = signal<PaymentGateway | null>(null);

  form: PaymentGatewaySave = this.blankForm();

  toastMessage = signal<string | null>(null);
  toastType = signal<'success' | 'error'>('success');

  canSave = computed(() => true); // placeholder for richer validation if needed

  ngOnInit(): void {
    if (!this.superAdminService.isAuthenticated()) {
      this.router.navigate(['/super-admin/login']);
      return;
    }
    this.load();
    this.loadFlags();
  }

  /** Pulls all three checkout flags from the public theme. */
  private loadFlags(): void {
    const apply = () => {
      const theme = this.themeService.theme();
      // Defaults match the migration's DEFAULT for back-compat when the backend
      // hasn't been redeployed yet.
      this.allowCod.set(theme?.allowCod ?? true);
      this.allowOnline.set(theme?.allowOnlinePayment ?? true);
      this.enablePromoCodes.set(theme?.enablePromoCodes ?? false);
    };
    if (this.themeService.theme()) {
      apply();
    } else {
      this.themeService.initializeTheme().then(apply).catch(apply);
    }
  }

  onAllowCodChange(event: Event): void {
    this.allowCod.set((event.target as HTMLInputElement).checked);
    this.persistFlags();
  }

  onAllowOnlineChange(event: Event): void {
    this.allowOnline.set((event.target as HTMLInputElement).checked);
    this.persistFlags();
  }

  onEnablePromoCodesChange(event: Event): void {
    this.enablePromoCodes.set((event.target as HTMLInputElement).checked);
    this.persistFlags();
  }

  private persistFlags(): void {
    this.savingFlags.set(true);
    this.superAdminService.updateCheckoutPaymentFlags(
      this.allowCod(),
      this.allowOnline(),
      this.enablePromoCodes()
    ).subscribe({
      next: (resp) => {
        this.savingFlags.set(false);
        if (resp.success) {
          // Refresh the theme so the storefront picks up the change without a manual reload.
          this.themeService.refreshTheme();
          this.showToast('Checkout options saved', 'success');
        } else {
          this.showToast(resp.message || 'Save failed', 'error');
        }
      },
      error: (err) => {
        this.savingFlags.set(false);
        this.showToast(err?.error?.message || 'Save failed', 'error');
      }
    });
  }

  load(): void {
    this.loading.set(true);
    this.superAdminService.getPaymentGateways().subscribe({
      next: (resp) => {
        this.gateways.set(resp.data || []);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.showToast('Failed to load payment gateways', 'error');
      }
    });
  }

  providerLabel(p: string): string {
    return PROVIDER_CATALOG.find(x => x.provider === p)?.label ?? p;
  }

  keyIdLabel(): string {
    return PROVIDER_CATALOG.find(p => p.provider === this.form.provider)?.keyIdLabel ?? 'Key ID';
  }
  keySecretLabel(): string {
    return PROVIDER_CATALOG.find(p => p.provider === this.form.provider)?.keySecretLabel ?? 'Key Secret';
  }
  keyIdPlaceholder(): string {
    return PROVIDER_CATALOG.find(p => p.provider === this.form.provider)?.testKeyExample ?? '';
  }

  openCreateModal(): void {
    this.editing.set(null);
    this.form = this.blankForm();
    this.showFormModal.set(true);
  }

  openEditModal(g: PaymentGateway): void {
    this.editing.set(g);
    this.form = {
      provider: g.provider,
      displayName: g.displayName,
      isEnabled: g.isEnabled,
      isDefault: g.isDefault,
      mode: g.mode,
      keyId: g.keyId,
      keySecret: '',       // never prefill — leave blank to keep
      webhookSecret: '',
      config: g.config
    };
    this.showFormModal.set(true);
  }

  closeFormModal(): void {
    this.showFormModal.set(false);
  }

  onProviderChange(p: ProviderTemplate): void {
    // Auto-fill the display name with a sensible default the user can edit.
    if (!this.form.displayName || PROVIDER_CATALOG.some(t => this.form.displayName === `${t.label} (${this.form.mode})`)) {
      this.form.displayName = `${p.label} (${this.form.mode === 'live' ? 'Live' : 'Test'})`;
    }
  }

  save(): void {
    if (!this.form.provider || !this.form.displayName || !this.form.keyId) {
      this.showToast('Provider, display name, and key id are required', 'error');
      return;
    }
    if (!this.editing() && !this.form.keySecret) {
      this.showToast('Key secret is required when creating a new gateway', 'error');
      return;
    }

    this.saving.set(true);
    const editing = this.editing();
    const obs = editing
      ? this.superAdminService.updatePaymentGateway(editing.id, this.form)
      : this.superAdminService.createPaymentGateway(this.form);

    obs.subscribe({
      next: (resp) => {
        this.saving.set(false);
        if (resp.success) {
          this.showToast(editing ? 'Gateway updated' : 'Gateway added', 'success');
          this.closeFormModal();
          this.load();
        } else {
          this.showToast(resp.message || 'Save failed', 'error');
        }
      },
      error: (err) => {
        this.saving.set(false);
        this.showToast(err?.error?.message || 'Save failed', 'error');
      }
    });
  }

  setDefault(g: PaymentGateway): void {
    this.superAdminService.setDefaultPaymentGateway(g.id).subscribe({
      next: (resp) => {
        if (resp.success) {
          this.showToast(`${g.displayName} is now the default`, 'success');
          this.load();
        } else {
          this.showToast(resp.message || 'Could not set default', 'error');
        }
      },
      error: () => this.showToast('Could not set default', 'error')
    });
  }

  confirmDelete(g: PaymentGateway): void {
    this.deletingGateway.set(g);
  }
  cancelDelete(): void {
    this.deletingGateway.set(null);
  }
  doDelete(): void {
    const g = this.deletingGateway();
    if (!g) return;
    this.saving.set(true);
    this.superAdminService.deletePaymentGateway(g.id).subscribe({
      next: (resp) => {
        this.saving.set(false);
        if (resp.success) {
          this.showToast('Gateway deleted', 'success');
          this.cancelDelete();
          this.load();
        } else {
          this.showToast(resp.message || 'Delete failed', 'error');
        }
      },
      error: (err) => {
        this.saving.set(false);
        this.showToast(err?.error?.message || 'Delete failed', 'error');
      }
    });
  }

  private blankForm(): PaymentGatewaySave {
    return {
      provider: 'razorpay',
      displayName: 'Razorpay (Test)',
      isEnabled: true,
      isDefault: false,
      mode: 'test',
      keyId: '',
      keySecret: '',
      webhookSecret: '',
      config: ''
    };
  }

  private showToast(message: string, type: 'success' | 'error'): void {
    this.toastMessage.set(message);
    this.toastType.set(type);
    setTimeout(() => this.toastMessage.set(null), 3000);
  }
}
