import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import { EmailService } from '../../../core/services/email.service';
import {
  EmailServiceSettings,
  EmailServiceSettingsSave,
  EmailTemplate,
  EmailLog,
  EmailProvider,
  EmailStats
} from '../../../core/models/email-service.model';

type TabType = 'settings' | 'templates' | 'logs';

@Component({
  selector: 'app-email-settings',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div class="email-settings-container">
      <!-- Header -->
      <header class="page-header">
        <div class="header-left">
          <button class="back-btn" routerLink="/super-admin/dashboard">
            <i class="bi bi-arrow-left"></i>
          </button>
          <div>
            <h1>Email Service Settings</h1>
            <p>Configure email providers, templates, and view logs</p>
          </div>
        </div>
        <div class="header-right">
          @if (settings()) {
            <span class="status-badge" [class.enabled]="settings()!.isEmailServiceEnabled" [class.disabled]="!settings()!.isEmailServiceEnabled">
              <i class="bi" [class.bi-check-circle]="settings()!.isEmailServiceEnabled" [class.bi-x-circle]="!settings()!.isEmailServiceEnabled"></i>
              {{ settings()!.isEmailServiceEnabled ? 'Enabled' : 'Disabled' }}
            </span>
          }
        </div>
      </header>

      <!-- Tabs -->
      <div class="tabs-container">
        <div class="tabs">
          <button class="tab" [class.active]="activeTab() === 'settings'" (click)="activeTab.set('settings')">
            <i class="bi bi-gear"></i> Settings
          </button>
          <button class="tab" [class.active]="activeTab() === 'templates'" (click)="activeTab.set('templates')">
            <i class="bi bi-file-earmark-text"></i> Templates
          </button>
          <button class="tab" [class.active]="activeTab() === 'logs'" (click)="activeTab.set('logs'); loadLogs()">
            <i class="bi bi-list-ul"></i> Logs
          </button>
        </div>
      </div>

      <!-- Main Content -->
      <main class="page-main">
        @if (loading()) {
          <div class="loading-state">
            <div class="spinner"></div>
            <p>Loading...</p>
          </div>
        } @else {

          <!-- Settings Tab -->
          @if (activeTab() === 'settings') {
            <div class="settings-tab">
              <!-- Global Enable/Disable -->
              <div class="settings-card">
                <div class="card-header">
                  <h3>Email Service</h3>
                  <label class="toggle-switch large">
                    <input type="checkbox"
                           [checked]="formData.isEmailServiceEnabled"
                           (change)="formData.isEmailServiceEnabled = !formData.isEmailServiceEnabled">
                    <span class="slider"></span>
                  </label>
                </div>
                <p class="card-description">Enable or disable the entire email service</p>
              </div>

              <!-- Provider Selection -->
              <div class="settings-card">
                <h3>Active Provider</h3>
                <p class="card-description">Select the primary email provider</p>
                <div class="provider-options">
                  <label class="provider-option" [class.selected]="formData.activeProvider === 'Brevo'">
                    <input type="radio" name="provider" value="Brevo"
                           [(ngModel)]="formData.activeProvider">
                    <div class="provider-content">
                      <span class="provider-name">Brevo</span>
                      <span class="provider-status" [class.configured]="settings()?.brevoIsConfigured">
                        {{ settings()?.brevoIsConfigured ? 'Configured' : 'Not Configured' }}
                      </span>
                    </div>
                  </label>
                  <label class="provider-option" [class.selected]="formData.activeProvider === 'Resend'">
                    <input type="radio" name="provider" value="Resend"
                           [(ngModel)]="formData.activeProvider">
                    <div class="provider-content">
                      <span class="provider-name">Resend</span>
                      <span class="provider-status" [class.configured]="settings()?.resendIsConfigured">
                        {{ settings()?.resendIsConfigured ? 'Configured' : 'Not Configured' }}
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              <!-- Brevo Configuration -->
              <div class="settings-card provider-config">
                <div class="card-header">
                  <h3>Brevo Configuration</h3>
                  @if (settings()?.brevoIsConfigured) {
                    <span class="badge success">Configured</span>
                  }
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>API Key</label>
                    <input type="password" [(ngModel)]="formData.brevoApiKey"
                           placeholder="{{ settings()?.brevoHasApiKey ? '••••••••••••••••' : 'Enter Brevo API key' }}">
                    <span class="hint">Leave empty to keep existing key</span>
                  </div>
                  <div class="form-group">
                    <label>Sender Email</label>
                    <input type="email" [(ngModel)]="formData.brevoSenderEmail"
                           placeholder="noreply@yourdomain.com">
                  </div>
                  <div class="form-group">
                    <label>Sender Name</label>
                    <input type="text" [(ngModel)]="formData.brevoSenderName"
                           placeholder="Your Brand Name">
                  </div>
                </div>
              </div>

              <!-- Resend Configuration -->
              <div class="settings-card provider-config">
                <div class="card-header">
                  <h3>Resend Configuration</h3>
                  @if (settings()?.resendIsConfigured) {
                    <span class="badge success">Configured</span>
                  }
                </div>
                <div class="form-grid">
                  <div class="form-group">
                    <label>API Key</label>
                    <input type="password" [(ngModel)]="formData.resendApiKey"
                           placeholder="{{ settings()?.resendHasApiKey ? '••••••••••••••••' : 'Enter Resend API key' }}">
                    <span class="hint">Leave empty to keep existing key</span>
                  </div>
                  <div class="form-group">
                    <label>Sender Email</label>
                    <input type="email" [(ngModel)]="formData.resendSenderEmail"
                           placeholder="noreply@yourdomain.com">
                  </div>
                  <div class="form-group">
                    <label>Sender Name</label>
                    <input type="text" [(ngModel)]="formData.resendSenderName"
                           placeholder="Your Brand Name">
                  </div>
                </div>
              </div>

              <!-- Fallback Settings -->
              <div class="settings-card">
                <div class="card-header">
                  <h3>Fallback Settings</h3>
                  <label class="toggle-switch">
                    <input type="checkbox"
                           [checked]="formData.enableFallback"
                           (change)="formData.enableFallback = !formData.enableFallback">
                    <span class="slider"></span>
                  </label>
                </div>
                <p class="card-description">Automatically switch to fallback provider if primary fails</p>
                @if (formData.enableFallback) {
                  <div class="form-group" style="margin-top: 1rem;">
                    <label>Fallback Provider</label>
                    <select [(ngModel)]="formData.fallbackProvider">
                      <option value="">Select fallback...</option>
                      <option value="Brevo" [disabled]="formData.activeProvider === 'Brevo'">Brevo</option>
                      <option value="Resend" [disabled]="formData.activeProvider === 'Resend'">Resend</option>
                    </select>
                  </div>
                }
              </div>

              <!-- Test Email -->
              <div class="settings-card">
                <h3>Test Email</h3>
                <p class="card-description">Send a test email to verify configuration</p>
                <div class="test-email-form">
                  <input type="email" [(ngModel)]="testEmail" placeholder="Enter test email address">
                  <button class="btn-test" (click)="sendTestEmail()" [disabled]="!testEmail || sendingTest()">
                    @if (sendingTest()) {
                      <span class="spinner-small"></span> Sending...
                    } @else {
                      <i class="bi bi-send"></i> Send Test
                    }
                  </button>
                </div>
              </div>

              <!-- Save Button -->
              <div class="actions">
                <button class="btn-save" (click)="saveSettings()" [disabled]="saving()">
                  @if (saving()) {
                    <span class="spinner-small"></span> Saving...
                  } @else {
                    <i class="bi bi-check2"></i> Save Settings
                  }
                </button>
              </div>
            </div>
          }

          <!-- Templates Tab -->
          @if (activeTab() === 'templates') {
            <div class="templates-tab">
              @if (templates().length === 0) {
                <div class="empty-state">
                  <i class="bi bi-file-earmark-text"></i>
                  <h3>No Templates</h3>
                  <p>No email templates found</p>
                </div>
              } @else {
                <div class="templates-list">
                  @for (template of templates(); track template.templateKey) {
                    <div class="template-card" [class.expanded]="expandedTemplate() === template.templateKey">
                      <div class="template-header" (click)="toggleTemplate(template.templateKey)">
                        <div class="template-info">
                          <h4>{{ template.templateName }}</h4>
                          <span class="template-key">{{ template.templateKey }}</span>
                        </div>
                        <div class="template-meta">
                          <span class="badge" [class.active]="template.isActive" [class.inactive]="!template.isActive">
                            {{ template.isActive ? 'Active' : 'Inactive' }}
                          </span>
                          <i class="bi" [class.bi-chevron-down]="expandedTemplate() !== template.templateKey"
                                        [class.bi-chevron-up]="expandedTemplate() === template.templateKey"></i>
                        </div>
                      </div>
                      @if (expandedTemplate() === template.templateKey) {
                        <div class="template-content">
                          <div class="template-form">
                            <div class="form-group">
                              <label>Subject</label>
                              <input type="text" [(ngModel)]="template.subject">
                            </div>
                            <div class="form-group">
                              <label>HTML Body</label>
                              <textarea rows="12" [(ngModel)]="template.htmlBody"></textarea>
                            </div>
                            <div class="form-group">
                              <label>Text Body (Optional)</label>
                              <textarea rows="4" [(ngModel)]="template.textBody"></textarea>
                            </div>
                            <div class="form-group">
                              <label>
                                <input type="checkbox" [(ngModel)]="template.isActive">
                                Template Active
                              </label>
                            </div>
                            <div class="template-variables">
                              <label>Available Variables:</label>
                              <div class="variables-list">
                                @for (v of template.variables; track v) {
                                  <code>{{ '{{' + v + '}}' }}</code>
                                }
                              </div>
                            </div>
                          </div>
                          <div class="template-actions">
                            <button class="btn-preview" (click)="previewTemplate(template.templateKey)">
                              <i class="bi bi-eye"></i> Preview
                            </button>
                            <button class="btn-save-template" (click)="saveTemplate(template)" [disabled]="savingTemplate()">
                              @if (savingTemplate() && savingTemplateKey() === template.templateKey) {
                                <span class="spinner-small"></span> Saving...
                              } @else {
                                <i class="bi bi-check2"></i> Save Template
                              }
                            </button>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }

          <!-- Logs Tab -->
          @if (activeTab() === 'logs') {
            <div class="logs-tab">
              <!-- Stats -->
              @if (stats()) {
                <div class="stats-grid">
                  <div class="stat-card">
                    <div class="stat-icon sent"><i class="bi bi-envelope-check"></i></div>
                    <div class="stat-content">
                      <span class="stat-value">{{ stats()!.last24Hours.sent }}</span>
                      <span class="stat-label">Sent (24h)</span>
                    </div>
                  </div>
                  <div class="stat-card">
                    <div class="stat-icon failed"><i class="bi bi-envelope-x"></i></div>
                    <div class="stat-content">
                      <span class="stat-value">{{ stats()!.last24Hours.failed }}</span>
                      <span class="stat-label">Failed (24h)</span>
                    </div>
                  </div>
                  <div class="stat-card">
                    <div class="stat-icon total"><i class="bi bi-envelope"></i></div>
                    <div class="stat-content">
                      <span class="stat-value">{{ stats()!.last24Hours.total }}</span>
                      <span class="stat-label">Total (24h)</span>
                    </div>
                  </div>
                  <div class="stat-card">
                    <div class="stat-icon rate"><i class="bi bi-percent"></i></div>
                    <div class="stat-content">
                      <span class="stat-value">{{ stats()!.last24Hours.successRate }}%</span>
                      <span class="stat-label">Success Rate</span>
                    </div>
                  </div>
                </div>
              }

              <!-- Filters -->
              <div class="logs-filters">
                <select [(ngModel)]="logFilter.provider" (change)="loadLogs()">
                  <option value="">All Providers</option>
                  <option value="Brevo">Brevo</option>
                  <option value="Resend">Resend</option>
                </select>
                <select [(ngModel)]="logFilter.status" (change)="loadLogs()">
                  <option value="">All Status</option>
                  <option value="Sent">Sent</option>
                  <option value="Failed">Failed</option>
                  <option value="Pending">Pending</option>
                </select>
                <select [(ngModel)]="logFilter.emailType" (change)="loadLogs()">
                  <option value="">All Types</option>
                  <option value="PasswordReset">Password Reset</option>
                  <option value="OTPLogin">OTP Login</option>
                  <option value="Welcome">Welcome</option>
                  <option value="Test">Test</option>
                </select>
                <button class="btn-refresh" (click)="loadLogs()">
                  <i class="bi bi-arrow-clockwise"></i>
                </button>
              </div>

              <!-- Logs Table -->
              @if (loadingLogs()) {
                <div class="loading-state small">
                  <div class="spinner"></div>
                </div>
              } @else if (logs().length === 0) {
                <div class="empty-state small">
                  <i class="bi bi-inbox"></i>
                  <p>No email logs found</p>
                </div>
              } @else {
                <div class="logs-table-container">
                  <table class="logs-table">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Provider</th>
                        <th>Type</th>
                        <th>Recipient</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (log of logs(); track log.id) {
                        <tr>
                          <td>{{ log.timeAgo }}</td>
                          <td>
                            <span class="provider-badge" [class]="log.provider.toLowerCase()">{{ log.provider }}</span>
                          </td>
                          <td>{{ log.emailType }}</td>
                          <td class="email-cell">{{ log.recipientEmail }}</td>
                          <td>
                            <span class="status-badge" [class]="log.status.toLowerCase()">
                              <i class="bi" [class.bi-check]="log.status === 'Sent'" [class.bi-x]="log.status === 'Failed'" [class.bi-clock]="log.status === 'Pending'"></i>
                              {{ log.status }}
                            </span>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <!-- Pagination -->
                @if (logsPagination()) {
                  <div class="pagination">
                    <span>Page {{ logsPagination()!.page }} of {{ logsPagination()!.totalPages }}</span>
                    <div class="pagination-buttons">
                      <button [disabled]="logsPagination()!.page <= 1" (click)="loadLogs(logsPagination()!.page - 1)">
                        <i class="bi bi-chevron-left"></i>
                      </button>
                      <button [disabled]="logsPagination()!.page >= logsPagination()!.totalPages" (click)="loadLogs(logsPagination()!.page + 1)">
                        <i class="bi bi-chevron-right"></i>
                      </button>
                    </div>
                  </div>
                }
              }
            </div>
          }
        }

        <!-- Toast -->
        @if (toastMessage()) {
          <div class="toast" [class.success]="toastType() === 'success'" [class.error]="toastType() === 'error'">
            <i class="bi" [class.bi-check-circle]="toastType() === 'success'" [class.bi-exclamation-circle]="toastType() === 'error'"></i>
            {{ toastMessage() }}
          </div>
        }

        <!-- Preview Modal -->
        @if (showPreview()) {
          <div class="modal-overlay" (click)="showPreview.set(false)">
            <div class="modal preview-modal" (click)="$event.stopPropagation()">
              <div class="modal-header">
                <h3>Template Preview</h3>
                <button class="close-btn" (click)="showPreview.set(false)">
                  <i class="bi bi-x-lg"></i>
                </button>
              </div>
              <div class="modal-body">
                <p><strong>Subject:</strong> {{ previewData()?.subject }}</p>
                <div class="preview-frame" [innerHTML]="previewData()?.htmlBody"></div>
              </div>
            </div>
          </div>
        }
      </main>
    </div>
  `,
  styles: [`
    .email-settings-container {
      min-height: 100vh;
      background: var(--adm-night);
    }

    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.5rem 2rem;
      background: rgba(255, 255, 255, 0.02);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .back-btn {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--adm-night-muted);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }

    .back-btn:hover {
      background: rgba(255, 255, 255, 0.1);
      color: white;
    }

    .page-header h1 {
      color: white;
      font-size: 1.5rem;
      font-weight: 700;
      margin: 0;
    }

    .page-header p {
      color: var(--adm-night-muted);
      font-size: 0.875rem;
      margin: 0.25rem 0 0;
    }

    .status-badge {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 1rem;
      border-radius: 20px;
      font-size: 0.875rem;
      font-weight: 500;
    }

    .status-badge.enabled {
      background: rgba(34, 197, 94, 0.2);
      color: #22c55e;
    }

    .status-badge.disabled {
      background: rgba(239, 68, 68, 0.2);
      color: #ef4444;
    }

    /* Tabs */
    .tabs-container {
      padding: 0 2rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .tabs {
      display: flex;
      gap: 0.5rem;
      max-width: 900px;
      margin: 0 auto;
    }

    .tab {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 1rem 1.5rem;
      background: transparent;
      border: none;
      color: var(--adm-night-muted);
      cursor: pointer;
      font-size: 0.875rem;
      border-bottom: 2px solid transparent;
      transition: all 0.2s;
    }

    .tab:hover {
      color: var(--adm-night-muted);
    }

    .tab.active {
      color: white;
      border-bottom-color: var(--adm-accent);
    }

    .page-main {
      max-width: 900px;
      margin: 0 auto;
      padding: 2rem;
    }

    .loading-state, .empty-state {
      text-align: center;
      padding: 4rem 2rem;
      color: var(--adm-night-muted);
    }

    .loading-state.small, .empty-state.small {
      padding: 2rem;
    }

    .spinner {
      width: 48px;
      height: 48px;
      border: 3px solid rgba(255, 255, 255, 0.1);
      border-radius: 50%;
      border-top-color: var(--adm-accent);
      animation: spin 1s linear infinite;
      margin: 0 auto 1rem;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* Settings Cards */
    .settings-card {
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 1.5rem;
      margin-bottom: 1rem;
    }

    .settings-card h3 {
      color: white;
      font-size: 1rem;
      font-weight: 600;
      margin: 0;
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .card-description {
      color: var(--adm-night-muted);
      font-size: 0.875rem;
      margin: 0.5rem 0 0;
    }

    /* Toggle Switch */
    .toggle-switch {
      position: relative;
      display: inline-block;
      width: 44px;
      height: 24px;
    }

    .toggle-switch.large {
      width: 52px;
      height: 28px;
    }

    .toggle-switch input {
      opacity: 0;
      width: 0;
      height: 0;
    }

    .slider {
      position: absolute;
      cursor: pointer;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 24px;
      transition: 0.3s;
    }

    .slider:before {
      position: absolute;
      content: "";
      height: 18px;
      width: 18px;
      left: 3px;
      bottom: 3px;
      background: white;
      border-radius: 50%;
      transition: 0.3s;
    }

    .toggle-switch.large .slider:before {
      height: 22px;
      width: 22px;
    }

    input:checked + .slider {
      background: #22c55e;
    }

    input:checked + .slider:before {
      transform: translateX(20px);
    }

    .toggle-switch.large input:checked + .slider:before {
      transform: translateX(24px);
    }

    /* Provider Options */
    .provider-options {
      display: flex;
      gap: 1rem;
      margin-top: 1rem;
    }

    .provider-option {
      flex: 1;
      background: rgba(255, 255, 255, 0.03);
      border: 2px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      padding: 1rem;
      cursor: pointer;
      transition: all 0.2s;
    }

    .provider-option.selected {
      border-color: var(--adm-accent);
      background: rgba(var(--adm-accent-rgb), 0.1);
    }

    .provider-option input {
      display: none;
    }

    .provider-content {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .provider-name {
      color: white;
      font-weight: 600;
    }

    .provider-status {
      font-size: 0.75rem;
      color: var(--adm-night-muted);
    }

    .provider-status.configured {
      color: #22c55e;
    }

    /* Form Elements */
    .form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 1rem;
      margin-top: 1rem;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .form-group label {
      color: var(--adm-night-muted);
      font-size: 0.875rem;
    }

    .form-group input,
    .form-group select,
    .form-group textarea {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      padding: 0.75rem;
      color: white;
      font-size: 0.875rem;
    }

    .form-group input:focus,
    .form-group select:focus,
    .form-group textarea:focus {
      outline: none;
      border-color: var(--adm-accent);
    }

    .form-group textarea {
      font-family: 'Monaco', 'Menlo', monospace;
      resize: vertical;
    }

    .hint {
      font-size: 0.75rem;
      color: var(--adm-night-muted);
    }

    .badge {
      display: inline-block;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 500;
    }

    .badge.success, .badge.active {
      background: rgba(34, 197, 94, 0.2);
      color: #22c55e;
    }

    .badge.inactive {
      background: rgba(100, 116, 139, 0.2);
      color: var(--adm-night-muted);
    }

    /* Test Email */
    .test-email-form {
      display: flex;
      gap: 0.75rem;
      margin-top: 1rem;
    }

    .test-email-form input {
      flex: 1;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      padding: 0.75rem;
      color: white;
    }

    .btn-test {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1.5rem;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 6px;
      color: white;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-test:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.15);
    }

    .btn-test:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Actions */
    .actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 1.5rem;
    }

    .btn-save, .btn-save-template {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1.5rem;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none;
      border-radius: 6px;
      color: white;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-save:hover:not(:disabled),
    .btn-save-template:hover:not(:disabled) {
      opacity: 0.9;
    }

    .btn-save:disabled,
    .btn-save-template:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .spinner-small {
      width: 14px;
      height: 14px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-radius: 50%;
      border-top-color: white;
      animation: spin 1s linear infinite;
    }

    /* Templates */
    .templates-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .template-card {
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      overflow: hidden;
    }

    .template-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem;
      cursor: pointer;
      transition: background 0.2s;
    }

    .template-header:hover {
      background: rgba(255, 255, 255, 0.02);
    }

    .template-info h4 {
      color: white;
      margin: 0;
      font-size: 1rem;
    }

    .template-key {
      color: var(--adm-night-muted);
      font-size: 0.75rem;
      font-family: monospace;
    }

    .template-meta {
      display: flex;
      align-items: center;
      gap: 1rem;
      color: var(--adm-night-muted);
    }

    .template-content {
      padding: 1.25rem;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(0, 0, 0, 0.2);
    }

    .template-variables {
      margin-top: 1rem;
    }

    .template-variables label {
      color: var(--adm-night-muted);
      font-size: 0.875rem;
      display: block;
      margin-bottom: 0.5rem;
    }

    .variables-list {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .variables-list code {
      background: rgba(var(--adm-accent-rgb), 0.2);
      color: #a5b4fc;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
    }

    .template-actions {
      display: flex;
      gap: 0.75rem;
      justify-content: flex-end;
      margin-top: 1rem;
    }

    .btn-preview {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 1rem;
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 6px;
      color: var(--adm-night-muted);
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-preview:hover {
      background: rgba(255, 255, 255, 0.05);
      color: white;
    }

    /* Logs */
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    .stat-card {
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      padding: 1rem;
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .stat-icon {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
    }

    .stat-icon.sent { background: rgba(34, 197, 94, 0.2); color: #22c55e; }
    .stat-icon.failed { background: rgba(239, 68, 68, 0.2); color: #ef4444; }
    .stat-icon.total { background: rgba(59, 130, 246, 0.2); color: #3b82f6; }
    .stat-icon.rate { background: rgba(168, 85, 247, 0.2); color: #a855f7; }

    .stat-content {
      display: flex;
      flex-direction: column;
    }

    .stat-value {
      color: white;
      font-size: 1.25rem;
      font-weight: 600;
    }

    .stat-label {
      color: var(--adm-night-muted);
      font-size: 0.75rem;
    }

    .logs-filters {
      display: flex;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }

    .logs-filters select {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      padding: 0.5rem 1rem;
      color: white;
      font-size: 0.875rem;
    }

    .btn-refresh {
      padding: 0.5rem 0.75rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: var(--adm-night-muted);
      cursor: pointer;
    }

    .btn-refresh:hover {
      background: rgba(255, 255, 255, 0.1);
      color: white;
    }

    .logs-table-container {
      overflow-x: auto;
    }

    .logs-table {
      width: 100%;
      border-collapse: collapse;
    }

    .logs-table th,
    .logs-table td {
      padding: 0.75rem;
      text-align: left;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    }

    .logs-table th {
      color: var(--adm-night-muted);
      font-size: 0.75rem;
      text-transform: uppercase;
      font-weight: 600;
    }

    .logs-table td {
      color: var(--adm-night-muted);
      font-size: 0.875rem;
    }

    .email-cell {
      max-width: 200px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .provider-badge {
      display: inline-block;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 500;
    }

    .provider-badge.brevo {
      background: rgba(59, 130, 246, 0.2);
      color: #60a5fa;
    }

    .provider-badge.resend {
      background: rgba(168, 85, 247, 0.2);
      color: #c084fc;
    }

    .logs-table .status-badge {
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
    }

    .logs-table .status-badge.sent {
      background: rgba(34, 197, 94, 0.2);
      color: #22c55e;
    }

    .logs-table .status-badge.failed {
      background: rgba(239, 68, 68, 0.2);
      color: #ef4444;
    }

    .logs-table .status-badge.pending {
      background: rgba(234, 179, 8, 0.2);
      color: #eab308;
    }

    .pagination {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 1rem;
      color: var(--adm-night-muted);
      font-size: 0.875rem;
    }

    .pagination-buttons {
      display: flex;
      gap: 0.5rem;
    }

    .pagination-buttons button {
      padding: 0.5rem 0.75rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 4px;
      color: var(--adm-night-muted);
      cursor: pointer;
    }

    .pagination-buttons button:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.1);
      color: white;
    }

    .pagination-buttons button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Toast */
    .toast {
      position: fixed;
      bottom: 2rem;
      right: 2rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 1rem 1.5rem;
      border-radius: 8px;
      font-size: 0.875rem;
      animation: slideIn 0.3s ease;
      z-index: 1000;
    }

    .toast.success {
      background: #22c55e;
      color: white;
    }

    .toast.error {
      background: #ef4444;
      color: white;
    }

    @keyframes slideIn {
      from {
        transform: translateX(100%);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }

    /* Modal */
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.7);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }

    .modal {
      background: var(--adm-night-2);
      border-radius: 12px;
      width: 90%;
      max-width: 800px;
      max-height: 90vh;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.5rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .modal-header h3 {
      color: white;
      margin: 0;
    }

    .close-btn {
      background: transparent;
      border: none;
      color: var(--adm-night-muted);
      cursor: pointer;
      padding: 0.5rem;
    }

    .close-btn:hover {
      color: white;
    }

    .modal-body {
      padding: 1.5rem;
      overflow-y: auto;
    }

    .modal-body p {
      color: var(--adm-night-muted);
      margin-bottom: 1rem;
    }

    .preview-frame {
      background: white;
      border-radius: 8px;
      padding: 1rem;
      max-height: 400px;
      overflow-y: auto;
    }

    @media (max-width: 768px) {
      .stats-grid {
        grid-template-columns: repeat(2, 1fr);
      }

      .provider-options {
        flex-direction: column;
      }

      .logs-filters {
        flex-wrap: wrap;
      }
    }
  `]
})
export class EmailSettingsComponent implements OnInit {
  private superAdminService = inject(SuperAdminService);
  private emailService = inject(EmailService);
  private router = inject(Router);

  // State
  loading = signal(true);
  saving = signal(false);
  sendingTest = signal(false);
  loadingLogs = signal(false);
  savingTemplate = signal(false);
  savingTemplateKey = signal<string | null>(null);

  // Data
  settings = signal<EmailServiceSettings | null>(null);
  templates = signal<EmailTemplate[]>([]);
  logs = signal<EmailLog[]>([]);
  stats = signal<EmailStats | null>(null);
  logsPagination = signal<{ page: number; pageSize: number; totalCount: number; totalPages: number } | null>(null);

  // UI State
  activeTab = signal<TabType>('settings');
  expandedTemplate = signal<string | null>(null);
  showPreview = signal(false);
  previewData = signal<{ subject: string; htmlBody: string } | null>(null);

  // Form Data
  formData: EmailServiceSettingsSave = {
    isEmailServiceEnabled: false,
    activeProvider: 'Brevo',
    enableFallback: true,
    maxEmailsPerMinute: 30,
    maxEmailsPerHour: 500
  };

  testEmail = '';

  logFilter = {
    provider: '',
    status: '',
    emailType: ''
  };

  // Toast
  toastMessage = signal<string | null>(null);
  toastType = signal<'success' | 'error'>('success');

  ngOnInit(): void {
    if (!this.superAdminService.isAuthenticated()) {
      this.router.navigate(['/super-admin/login']);
      return;
    }
    this.loadSettings();
    this.loadTemplates();
  }

  loadSettings(): void {
    this.loading.set(true);
    this.emailService.getSettings().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.settings.set(response.data);
          this.formData = {
            isEmailServiceEnabled: response.data.isEmailServiceEnabled,
            activeProvider: response.data.activeProvider as EmailProvider,
            brevoSenderEmail: response.data.brevoSenderEmail,
            brevoSenderName: response.data.brevoSenderName,
            resendSenderEmail: response.data.resendSenderEmail,
            resendSenderName: response.data.resendSenderName,
            enableFallback: response.data.enableFallback,
            fallbackProvider: response.data.fallbackProvider as EmailProvider | undefined,
            maxEmailsPerMinute: response.data.maxEmailsPerMinute,
            maxEmailsPerHour: response.data.maxEmailsPerHour
          };
        }
        this.loading.set(false);
      },
      error: (error) => {
        console.error('Error loading settings:', error);
        this.loading.set(false);
        this.showToast('Failed to load settings', 'error');
      }
    });
  }

  loadTemplates(): void {
    this.emailService.getTemplates().subscribe({
      next: (response) => {
        if (response.success) {
          this.templates.set(response.data || []);
        }
      },
      error: (error) => {
        console.error('Error loading templates:', error);
      }
    });
  }

  loadLogs(page: number = 1): void {
    this.loadingLogs.set(true);

    // Also load stats
    this.emailService.getLogStats().subscribe({
      next: (response) => {
        if (response.success) {
          this.stats.set(response.data);
        }
      }
    });

    this.emailService.getLogs({
      provider: this.logFilter.provider || undefined,
      status: this.logFilter.status || undefined,
      emailType: this.logFilter.emailType || undefined,
      page,
      pageSize: 20
    }).subscribe({
      next: (response) => {
        if (response.success) {
          this.logs.set(response.data || []);
          this.logsPagination.set(response.pagination);
        }
        this.loadingLogs.set(false);
      },
      error: (error) => {
        console.error('Error loading logs:', error);
        this.loadingLogs.set(false);
      }
    });
  }

  saveSettings(): void {
    this.saving.set(true);
    this.emailService.updateSettings(this.formData).subscribe({
      next: (response) => {
        this.saving.set(false);
        if (response.success) {
          this.showToast('Settings saved successfully', 'success');
          this.loadSettings();
        } else {
          this.showToast(response.message || 'Failed to save settings', 'error');
        }
      },
      error: (error) => {
        this.saving.set(false);
        this.showToast(error.error?.message || 'Failed to save settings', 'error');
      }
    });
  }

  sendTestEmail(): void {
    if (!this.testEmail) return;

    this.sendingTest.set(true);
    this.emailService.sendTestEmail({ recipientEmail: this.testEmail }).subscribe({
      next: (response) => {
        this.sendingTest.set(false);
        if (response.success) {
          this.showToast(`Test email sent via ${response.data?.provider}`, 'success');
        } else {
          this.showToast(response.message || 'Failed to send test email', 'error');
        }
      },
      error: (error) => {
        this.sendingTest.set(false);
        this.showToast(error.error?.message || 'Failed to send test email', 'error');
      }
    });
  }

  toggleTemplate(templateKey: string): void {
    if (this.expandedTemplate() === templateKey) {
      this.expandedTemplate.set(null);
    } else {
      this.expandedTemplate.set(templateKey);
    }
  }

  saveTemplate(template: EmailTemplate): void {
    this.savingTemplate.set(true);
    this.savingTemplateKey.set(template.templateKey);

    this.emailService.updateTemplate(template.templateKey, {
      subject: template.subject,
      htmlBody: template.htmlBody,
      textBody: template.textBody,
      isActive: template.isActive
    }).subscribe({
      next: (response) => {
        this.savingTemplate.set(false);
        this.savingTemplateKey.set(null);
        if (response.success) {
          this.showToast('Template saved successfully', 'success');
        } else {
          this.showToast(response.message || 'Failed to save template', 'error');
        }
      },
      error: (error) => {
        this.savingTemplate.set(false);
        this.savingTemplateKey.set(null);
        this.showToast(error.error?.message || 'Failed to save template', 'error');
      }
    });
  }

  previewTemplate(templateKey: string): void {
    this.emailService.previewTemplate(templateKey).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.previewData.set({
            subject: response.data.subject,
            htmlBody: response.data.htmlBody
          });
          this.showPreview.set(true);
        }
      },
      error: (error) => {
        this.showToast('Failed to load preview', 'error');
      }
    });
  }

  private showToast(message: string, type: 'success' | 'error'): void {
    this.toastMessage.set(message);
    this.toastType.set(type);
    setTimeout(() => this.toastMessage.set(null), 3000);
  }
}
