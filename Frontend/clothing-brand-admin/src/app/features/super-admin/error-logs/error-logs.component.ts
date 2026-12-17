import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import { ErrorLog, ErrorLogSummary, ErrorLogPagination } from '../../../core/models/brand-settings.model';

@Component({
  selector: 'app-error-logs',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DatePipe, MatPaginatorModule],
  template: `
    <div class="logs-container">
      <!-- Header -->
      <header class="logs-header">
        <div class="header-left">
          <button class="back-btn" routerLink="/super-admin/dashboard">
            <i class="bi bi-arrow-left"></i>
          </button>
          <div>
            <h1>Error Logs</h1>
            <p>Monitor and manage API errors</p>
          </div>
        </div>
        <div class="header-right">
          <div class="admin-info">
            <i class="bi bi-person-circle"></i>
            <span class="admin-name">ZahidAnjum</span>
          </div>
          <button class="btn-refresh" (click)="loadLogs(); loadSummary()">
            <i class="bi bi-arrow-clockwise" [class.spin]="loading()"></i>
            Refresh
          </button>
        </div>
      </header>

      <!-- Summary Cards -->
      <div class="summary-section">
        <div class="summary-grid">
          <div class="summary-card">
            <div class="summary-icon primary">
              <i class="bi bi-exclamation-circle"></i>
            </div>
            <div class="summary-info">
              <span class="label">Total Errors</span>
              <span class="value">{{ summary()?.totalErrors || 0 }}</span>
            </div>
          </div>
          <div class="summary-card">
            <div class="summary-icon warning">
              <i class="bi bi-clock-history"></i>
            </div>
            <div class="summary-info">
              <span class="label">Today</span>
              <span class="value">{{ summary()?.todayErrors || 0 }}</span>
            </div>
          </div>
          <div class="summary-card">
            <div class="summary-icon danger">
              <i class="bi bi-x-circle"></i>
            </div>
            <div class="summary-info">
              <span class="label">Unresolved</span>
              <span class="value">{{ summary()?.unresolvedErrors || 0 }}</span>
            </div>
          </div>
          <div class="summary-card">
            <div class="summary-icon critical">
              <i class="bi bi-bug"></i>
            </div>
            <div class="summary-info">
              <span class="label">Critical</span>
              <span class="value">{{ summary()?.criticalErrors || 0 }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Filters -->
      <div class="filters-section">
        <div class="filters-grid">
          <div class="filter-group">
            <label>Severity</label>
            <select [(ngModel)]="filters.severity" (change)="loadLogs()">
              <option value="">All</option>
              <option value="Critical">Critical</option>
              <option value="Error">Error</option>
              <option value="Warning">Warning</option>
              <option value="Info">Info</option>
            </select>
          </div>
          <div class="filter-group">
            <label>Status</label>
            <select [(ngModel)]="filters.isResolved" (change)="loadLogs()">
              <option [ngValue]="undefined">All</option>
              <option [ngValue]="false">Unresolved</option>
              <option [ngValue]="true">Resolved</option>
            </select>
          </div>
          <div class="filter-group">
            <label>From Date</label>
            <input type="date" [(ngModel)]="filters.fromDate" (change)="loadLogs()">
          </div>
          <div class="filter-group">
            <label>To Date</label>
            <input type="date" [(ngModel)]="filters.toDate" (change)="loadLogs()">
          </div>
          <div class="filter-group">
            <label>Error Type</label>
            <input type="text" [(ngModel)]="filters.errorType" placeholder="e.g., Exception" (keyup.enter)="loadLogs()">
          </div>
          <div class="filter-actions">
            <button class="btn-search" (click)="loadLogs()">
              <i class="bi bi-search"></i> Search
            </button>
            <button class="btn-clear-filters" (click)="clearFilters()">
              <i class="bi bi-x-lg"></i>
            </button>
          </div>
        </div>
        <div class="filter-row-2">
          <div class="filter-group wide">
            <label>Endpoint</label>
            <input type="text" [(ngModel)]="filters.endpoint" placeholder="e.g., /api/products" (keyup.enter)="loadLogs()">
          </div>
          @if (hasActiveFilters()) {
            <div class="active-filters">
              <span class="label">Active:</span>
              @if (filters.fromDate) {
                <span class="filter-tag">From: {{ filters.fromDate }}</span>
              }
              @if (filters.toDate) {
                <span class="filter-tag">To: {{ filters.toDate }}</span>
              }
              @if (filters.severity) {
                <span class="filter-tag">{{ filters.severity }}</span>
              }
              @if (filters.isResolved !== undefined) {
                <span class="filter-tag">{{ filters.isResolved ? 'Resolved' : 'Unresolved' }}</span>
              }
              @if (filters.errorType) {
                <span class="filter-tag">{{ filters.errorType }}</span>
              }
              @if (filters.endpoint) {
                <span class="filter-tag">{{ filters.endpoint }}</span>
              }
            </div>
          }
        </div>
      </div>

      <!-- Logs Table -->
      <div class="logs-table-section">
        <div class="table-header">
          <div class="table-title">
            <i class="bi bi-list-ul"></i>
            <span>Error Logs</span>
            @if (pagination()) {
              <span class="count-badge">{{ pagination()!.totalCount }}</span>
            }
          </div>
          <div class="table-actions">
            <button class="btn-clear-logs" (click)="showClearModal = true" [disabled]="loading()">
              <i class="bi bi-trash"></i> Clear Old Logs
            </button>
          </div>
        </div>

        <div class="table-body">
          @if (loading()) {
            <div class="loading-state">
              <div class="spinner"></div>
              <span>Loading error logs...</span>
            </div>
          } @else if (logs().length === 0) {
            <div class="empty-state">
              <i class="bi bi-check-circle"></i>
              <span>No error logs found</span>
            </div>
          } @else {
            <div class="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th style="width: 100px;">Severity</th>
                    <th style="width: 180px;">Error Type</th>
                    <th>Message</th>
                    <th style="width: 150px;">Endpoint</th>
                    <th style="width: 140px;">Time</th>
                    <th style="width: 100px;">Status</th>
                    <th style="width: 120px;">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (log of logs(); track log.id) {
                    <tr [class.critical-row]="log.severity === 'Critical'"
                        [class.warning-row]="log.severity === 'Warning'"
                        [class.resolved-row]="log.isResolved">
                      <td>
                        <span class="severity-badge" [class]="'severity-' + log.severity.toLowerCase()">
                          {{ log.severity }}
                        </span>
                      </td>
                      <td class="truncate" [title]="log.errorType">{{ log.errorType }}</td>
                      <td class="truncate message-cell" [title]="log.errorMessage">{{ log.errorMessage }}</td>
                      <td class="truncate">
                        <code>{{ log.httpMethod }} {{ log.endpoint || '-' }}</code>
                      </td>
                      <td class="time-cell">{{ log.createdAt | date:'MMM d, HH:mm:ss' }}</td>
                      <td>
                        @if (log.isResolved) {
                          <span class="status-badge resolved">Resolved</span>
                        } @else {
                          <span class="status-badge open">Open</span>
                        }
                      </td>
                      <td>
                        <div class="action-buttons">
                          <button class="action-btn view" (click)="viewLog(log)" title="View Details">
                            <i class="bi bi-eye"></i>
                          </button>
                          @if (!log.isResolved) {
                            <button class="action-btn resolve" (click)="resolveLog(log)" title="Mark Resolved">
                              <i class="bi bi-check-lg"></i>
                            </button>
                          }
                          <button class="action-btn delete" (click)="deleteLog(log)" title="Delete">
                            <i class="bi bi-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <!-- Pagination -->
            @if (pagination()) {
              <mat-paginator
                [length]="pagination()!.totalCount"
                [pageSize]="pagination()!.pageSize"
                [pageIndex]="pagination()!.page - 1"
                [pageSizeOptions]="[10, 20, 50, 100]"
                (page)="onPageChange($event)"
                showFirstLastButtons>
              </mat-paginator>
            }
          }
        </div>
      </div>

      <!-- View Log Modal -->
      @if (selectedLog()) {
        <div class="modal-overlay" (click)="selectedLog.set(null)">
          <div class="modal-content adm-modal" style="--w: 1200px" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <div class="modal-title">
                <span class="severity-badge" [class]="'severity-' + selectedLog()!.severity.toLowerCase()">
                  {{ selectedLog()!.severity }}
                </span>
                <span>Error Details</span>
              </div>
              <button class="close-btn" (click)="selectedLog.set(null)">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <div class="modal-body">
              <div class="detail-grid">
                <div class="detail-item">
                  <label>Error Type</label>
                  <p>{{ selectedLog()!.errorType }}</p>
                </div>
                <div class="detail-item">
                  <label>Time</label>
                  <p>{{ selectedLog()!.createdAt | date:'medium' }}</p>
                </div>
                <div class="detail-item">
                  <label>Endpoint</label>
                  <p><code>{{ selectedLog()!.httpMethod }} {{ selectedLog()!.endpoint || '-' }}</code></p>
                </div>
                <div class="detail-item">
                  <label>IP Address</label>
                  <p>{{ selectedLog()!.ipAddress || '-' }}</p>
                </div>
                <div class="detail-item">
                  <label>User</label>
                  <p>{{ selectedLog()!.username || 'Anonymous' }}</p>
                </div>
              </div>

              <div class="detail-item full">
                <label>Error Message</label>
                <div class="error-message-box">{{ selectedLog()!.errorMessage }}</div>
              </div>

              <div class="traces">
              @if (selectedLog()!.stackTrace) {
                <div class="detail-item full">
                  <label>Stack Trace</label>
                  <pre class="code-block">{{ selectedLog()!.stackTrace }}</pre>
                </div>
              }

              @if (selectedLog()!.requestBody) {
                <div class="detail-item full">
                  <label>Request Body</label>
                  <pre class="code-block">{{ selectedLog()!.requestBody }}</pre>
                </div>
              }
              </div>

              @if (selectedLog()!.isResolved) {
                <div class="resolved-info">
                  <i class="bi bi-check-circle"></i>
                  <div>
                    <strong>Resolved</strong> by {{ selectedLog()!.resolvedBy }} on {{ selectedLog()!.resolvedAt | date:'medium' }}
                    @if (selectedLog()!.resolvedNote) {
                      <p>{{ selectedLog()!.resolvedNote }}</p>
                    }
                  </div>
                </div>
              }
            </div>
            <div class="modal-footer">
              @if (!selectedLog()!.isResolved) {
                <button class="btn-resolve" (click)="resolveLog(selectedLog()!)">
                  <i class="bi bi-check-lg"></i> Mark as Resolved
                </button>
              }
              <button class="btn-close-modal" (click)="selectedLog.set(null)">Close</button>
            </div>
          </div>
        </div>
      }

      <!-- Clear Logs Modal -->
      @if (showClearModal) {
        <div class="modal-overlay" (click)="showClearModal = false">
          <div class="modal-content" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <span class="modal-title">Clear Old Error Logs</span>
              <button class="close-btn" (click)="showClearModal = false">
                <i class="bi bi-x-lg"></i>
              </button>
            </div>
            <div class="modal-body">
              <p class="modal-text">Delete error logs older than:</p>
              <div class="days-input">
                <input type="number" [(ngModel)]="daysToKeep" min="1" max="365">
                <span>days</span>
              </div>
              <p class="warning-text">This action cannot be undone.</p>
            </div>
            <div class="modal-footer">
              <button class="btn-cancel" (click)="showClearModal = false">Cancel</button>
              <button class="btn-danger" (click)="clearOldLogs()" [disabled]="clearing()">
                @if (clearing()) {
                  <span class="spinner small"></span>
                }
                Clear Logs
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .logs-container {
      min-height: 100vh;
      background: var(--adm-night);
    }

    /* Header */
    .logs-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 2rem;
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
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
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

    .header-left h1 {
      color: white;
      font-size: 1.25rem;
      font-weight: 600;
      margin: 0;
    }

    .header-left p {
      color: var(--adm-night-muted);
      font-size: 0.875rem;
      margin: 0;
    }

    .btn-refresh {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 1rem;
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: var(--adm-night-muted);
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-refresh:hover {
      background: rgba(255, 255, 255, 0.05);
      color: white;
    }

    .header-right {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .admin-info {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--adm-accent-bright);
    }

    .admin-info i {
      font-size: 1.25rem;
    }

    .admin-name {
      font-weight: 600;
      color: white;
    }

    /* Summary Section */
    .summary-section {
      padding: 1.5rem 2rem;
    }

    .summary-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1rem;
    }

    @media (max-width: 1024px) {
      .summary-grid { grid-template-columns: repeat(2, 1fr); }
    }

    @media (max-width: 640px) {
      .summary-grid { grid-template-columns: 1fr; }
    }

    .summary-card {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem 1.25rem;
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
    }

    .summary-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
    }

    .summary-icon.primary { background: rgba(var(--adm-accent-rgb), 0.1); color: var(--adm-accent-bright); }
    .summary-icon.warning { background: rgba(245, 158, 11, 0.1); color: #f59e0b; }
    .summary-icon.danger { background: rgba(239, 68, 68, 0.1); color: #ef4444; }
    .summary-icon.critical { background: rgba(30, 41, 59, 1); color: #f8fafc; }

    .summary-info { display: flex; flex-direction: column; }
    .summary-info .label { color: var(--adm-night-muted); font-size: 0.75rem; }
    .summary-info .value { color: white; font-size: 1.25rem; font-weight: 600; }

    /* Filters Section */
    .filters-section {
      padding: 0 2rem 1.5rem;
    }

    .filters-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 1rem;
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      padding: 1rem;
    }

    @media (max-width: 1200px) {
      .filters-grid { grid-template-columns: repeat(3, 1fr); }
    }

    @media (max-width: 768px) {
      .filters-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .filters-grid :is(select, input) { width: 100%; min-width: 0; }
    }

    .filter-group {
      display: flex;
      flex-direction: column;
      gap: 0.375rem;
    }

    .filter-group.wide {
      grid-column: span 2;
    }

    .filter-group label {
      color: var(--adm-night-muted);
      font-size: 0.75rem;
      font-weight: 500;
    }

    .filter-group input,
    .filter-group select {
      padding: 0.5rem 0.75rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: white;
      font-size: 0.875rem;
    }

    .filter-group input:focus,
    .filter-group select:focus {
      outline: none;
      border-color: var(--adm-accent);
    }

    .filter-group select option {
      background: var(--adm-night-2);
      color: white;
    }

    .filter-actions {
      display: flex;
      align-items: flex-end;
      gap: 0.5rem;
    }

    .btn-search {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.5rem 1rem;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none;
      border-radius: 6px;
      color: white;
      font-size: 0.875rem;
      cursor: pointer;
    }

    .btn-clear-filters {
      padding: 0.5rem 0.75rem;
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: var(--adm-night-muted);
      cursor: pointer;
    }

    .btn-clear-filters:hover {
      background: rgba(255, 255, 255, 0.05);
      color: white;
    }

    .filter-row-2 {
      display: flex;
      gap: 1rem;
      margin-top: 1rem;
      align-items: flex-end;
    }

    .active-filters {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
      flex: 1;
    }

    .active-filters .label {
      color: var(--adm-night-muted);
      font-size: 0.75rem;
    }

    .filter-tag {
      padding: 0.25rem 0.5rem;
      background: rgba(var(--adm-accent-rgb), 0.2);
      border-radius: 4px;
      color: #a5b4fc;
      font-size: 0.75rem;
    }

    /* Logs Table Section */
    .logs-table-section {
      margin: 0 2rem 2rem;
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      overflow: hidden;
    }

    .table-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.25rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .table-title {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: white;
      font-weight: 600;
    }

    .table-title i { color: var(--adm-accent-bright); }

    .count-badge {
      padding: 0.125rem 0.5rem;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 4px;
      font-size: 0.75rem;
      color: var(--adm-night-muted);
    }

    .btn-clear-logs {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.5rem 1rem;
      background: transparent;
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 6px;
      color: #ef4444;
      font-size: 0.875rem;
      cursor: pointer;
    }

    .btn-clear-logs:hover:not(:disabled) {
      background: rgba(239, 68, 68, 0.1);
    }

    .table-body {
      min-height: 200px;
    }

    .loading-state, .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1rem;
      padding: 3rem;
      color: var(--adm-night-muted);
    }

    .empty-state i {
      font-size: 3rem;
      color: #10b981;
    }

    .table-wrapper {
      overflow-x: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    th {
      padding: 0.75rem 1rem;
      text-align: left;
      background: var(--adm-night-2);
      color: var(--adm-night-muted);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    td {
      padding: 0.75rem 1rem;
      color: #e2e8f0;
      font-size: 0.875rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      vertical-align: middle;
    }

    tr:hover { background: rgba(255, 255, 255, 0.02); }
    tr.critical-row { background: rgba(239, 68, 68, 0.1); }
    tr.warning-row { background: rgba(245, 158, 11, 0.05); }
    tr.resolved-row { opacity: 0.6; }

    .truncate {
      max-width: 180px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .message-cell { max-width: 300px; }
    .time-cell { color: var(--adm-night-muted); font-size: 0.8rem; }

    code {
      padding: 0.125rem 0.375rem;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 4px;
      font-size: 0.75rem;
      color: #a5b4fc;
    }

    .severity-badge {
      display: inline-block;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 500;
    }

    .severity-critical { background: var(--adm-night-2); color: #f8fafc; }
    .severity-error { background: rgba(239, 68, 68, 0.2); color: #fca5a5; }
    .severity-warning { background: rgba(245, 158, 11, 0.2); color: #fcd34d; }
    .severity-info { background: rgba(59, 130, 246, 0.2); color: #93c5fd; }

    .status-badge {
      display: inline-block;
      padding: 0.25rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
    }

    .status-badge.resolved { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; }
    .status-badge.open { background: rgba(100, 116, 139, 0.2); color: var(--adm-night-muted); }

    .action-buttons {
      display: flex;
      gap: 0.25rem;
    }

    .action-btn {
      width: 30px;
      height: 30px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 4px;
      color: var(--adm-night-muted);
      cursor: pointer;
      transition: all 0.2s;
    }

    .action-btn:hover { background: rgba(255, 255, 255, 0.1); color: white; }
    .action-btn.view:hover { border-color: var(--adm-accent); color: var(--adm-accent-bright); }
    .action-btn.resolve:hover { border-color: #10b981; color: #10b981; }
    .action-btn.delete:hover { border-color: #ef4444; color: #ef4444; }

    /* Mat Paginator Dark Theme */
    :host ::ng-deep .mat-mdc-paginator {
      background: transparent;
      color: var(--adm-night-muted);
      border-top: 1px solid rgba(255, 255, 255, 0.1);
    }

    :host ::ng-deep .mat-mdc-paginator-container {
      padding: 0.5rem 1rem;
    }

    :host ::ng-deep .mat-mdc-paginator .mat-mdc-select-value,
    :host ::ng-deep .mat-mdc-paginator .mat-mdc-paginator-range-label {
      color: var(--adm-night-muted);
    }

    :host ::ng-deep .mat-mdc-paginator .mat-mdc-icon-button {
      color: var(--adm-night-muted);
    }

    :host ::ng-deep .mat-mdc-paginator .mat-mdc-icon-button:hover:not([disabled]) {
      background: rgba(255, 255, 255, 0.05);
    }

    :host ::ng-deep .mat-mdc-paginator .mat-mdc-icon-button[disabled] {
      color: rgba(148, 163, 184, 0.3);
    }

    :host ::ng-deep .mat-mdc-paginator .mat-mdc-select {
      margin: 0 4px;
    }

    :host ::ng-deep .mat-mdc-paginator .mat-mdc-form-field-underline {
      background-color: rgba(255, 255, 255, 0.1);
    }

    :host ::ng-deep .mat-mdc-paginator .mat-mdc-select-arrow {
      color: var(--adm-night-muted);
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
      padding: 1rem;
    }

    .modal-content {
      width: 100%;
      max-width: 500px;
      max-height: 90vh;
      overflow: auto;
      background: var(--adm-night-2);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem 1.5rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .modal-title {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      color: white;
      font-weight: 600;
    }

    .close-btn {
      background: none;
      border: none;
      color: var(--adm-night-muted);
      cursor: pointer;
      font-size: 1.25rem;
    }

    .close-btn:hover { color: white; }

    .modal-body { padding: 1.5rem; }

    .detail-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
      gap: 0.75rem 1.25rem;
      margin-bottom: 1rem;
    }

    .detail-item { min-width: 0; overflow-wrap: anywhere; }

    /* The trace and what was sent, side by side when there is room. */
    .traces { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 1rem; }
    .traces .detail-item { margin: 0; grid-column: auto; }
    .traces .code-block { margin: 0; max-height: max(160px, 100dvh - 370px); }

    .detail-item label {
      display: block;
      color: var(--adm-night-muted);
      font-size: 0.75rem;
      margin-bottom: 0.25rem;
    }

    .detail-item p {
      color: white;
      margin: 0;
    }

    .detail-item.full {
      grid-column: 1 / -1;
      margin-bottom: 1rem;
    }

    .error-message-box {
      padding: 0.75rem;
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.2);
      border-radius: 6px;
      color: #fca5a5;
      font-size: 0.875rem;
    }

    .code-block {
      padding: 1rem;
      background: var(--adm-night);
      border-radius: 6px;
      color: #e2e8f0;
      font-size: 0.75rem;
      max-height: 200px;
      overflow: auto;
      white-space: pre-wrap;
      word-break: break-all;
    }

    .resolved-info {
      display: flex;
      gap: 0.75rem;
      padding: 1rem;
      background: rgba(16, 185, 129, 0.1);
      border: 1px solid rgba(16, 185, 129, 0.2);
      border-radius: 6px;
      color: #6ee7b7;
    }

    .resolved-info i { font-size: 1.25rem; }
    .resolved-info p { margin: 0.25rem 0 0; font-size: 0.875rem; opacity: 0.8; }

    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
      padding: 1rem 1.5rem;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
    }

    .btn-resolve {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.625rem 1.25rem;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      border: none;
      border-radius: 6px;
      color: white;
      cursor: pointer;
    }

    .btn-close-modal {
      padding: 0.625rem 1.25rem;
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: var(--adm-night-muted);
      cursor: pointer;
    }

    .btn-close-modal:hover { background: rgba(255, 255, 255, 0.05); color: white; }

    .modal-text { color: #e2e8f0; margin-bottom: 1rem; }

    .days-input {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.5rem;
    }

    .days-input input {
      flex: 1;
      padding: 0.5rem 0.75rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: white;
      font-size: 0.875rem;
    }

    .days-input span { color: var(--adm-night-muted); }

    .warning-text { color: #f59e0b; font-size: 0.8rem; margin: 0; }

    .btn-cancel {
      padding: 0.625rem 1.25rem;
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 6px;
      color: var(--adm-night-muted);
      cursor: pointer;
    }

    .btn-danger {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.625rem 1.25rem;
      background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
      border: none;
      border-radius: 6px;
      color: white;
      cursor: pointer;
    }

    .btn-danger:disabled { opacity: 0.5; cursor: not-allowed; }

    /* Spinner */
    .spinner {
      width: 20px;
      height: 20px;
      border: 2px solid rgba(255, 255, 255, 0.1);
      border-radius: 50%;
      border-top-color: var(--adm-accent);
      animation: spin 1s linear infinite;
    }

    .spinner.small { width: 14px; height: 14px; }

    .spin { animation: spin 1s linear infinite; }

    @keyframes spin { to { transform: rotate(360deg); } }
  `]
})
export class ErrorLogsComponent implements OnInit {
  private superAdminService = inject(SuperAdminService);

  logs = signal<ErrorLog[]>([]);
  summary = signal<ErrorLogSummary | null>(null);
  pagination = signal<ErrorLogPagination | null>(null);
  selectedLog = signal<ErrorLog | null>(null);

  loading = signal(false);
  clearing = signal(false);

  showClearModal = false;
  daysToKeep = 30;

  filters = {
    severity: '',
    errorType: '',
    endpoint: '',
    isResolved: undefined as boolean | undefined,
    fromDate: '',
    toDate: '',
    page: 1,
    pageSize: 20
  };

  ngOnInit(): void {
    this.loadSummary();
    this.loadLogs();
  }

  hasActiveFilters(): boolean {
    return !!(this.filters.fromDate || this.filters.toDate || this.filters.severity ||
              this.filters.errorType || this.filters.endpoint || this.filters.isResolved !== undefined);
  }

  loadSummary(): void {
    this.superAdminService.getErrorLogSummary().subscribe({
      next: (response) => {
        if (response.success) {
          this.summary.set(response.data);
        }
      }
    });
  }

  loadLogs(): void {
    this.loading.set(true);
    this.superAdminService.getErrorLogs({
      severity: this.filters.severity || undefined,
      errorType: this.filters.errorType || undefined,
      endpoint: this.filters.endpoint || undefined,
      isResolved: this.filters.isResolved,
      fromDate: this.filters.fromDate || undefined,
      toDate: this.filters.toDate || undefined,
      page: this.filters.page,
      pageSize: this.filters.pageSize
    }).subscribe({
      next: (response) => {
        if (response.success) {
          this.logs.set(response.data);
          this.pagination.set(response.pagination);
        }
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  clearFilters(): void {
    this.filters = {
      severity: '',
      errorType: '',
      endpoint: '',
      isResolved: undefined,
      fromDate: '',
      toDate: '',
      page: 1,
      pageSize: 20
    };
    this.loadLogs();
  }

  viewLog(log: ErrorLog): void {
    this.selectedLog.set(log);
  }

  resolveLog(log: ErrorLog): void {
    if (confirm('Mark this error as resolved?')) {
      this.superAdminService.resolveErrorLog(log.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.loadLogs();
            this.loadSummary();
            this.selectedLog.set(null);
          }
        }
      });
    }
  }

  deleteLog(log: ErrorLog): void {
    if (confirm('Delete this error log?')) {
      this.superAdminService.deleteErrorLog(log.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.loadLogs();
            this.loadSummary();
          }
        }
      });
    }
  }

  clearOldLogs(): void {
    this.clearing.set(true);
    this.superAdminService.clearOldErrorLogs(this.daysToKeep).subscribe({
      next: (response) => {
        if (response.success) {
          this.showClearModal = false;
          this.loadLogs();
          this.loadSummary();
          alert(response.message);
        }
        this.clearing.set(false);
      },
      error: () => {
        this.clearing.set(false);
      }
    });
  }

  onPageChange(event: PageEvent): void {
    this.filters.page = event.pageIndex + 1;
    this.filters.pageSize = event.pageSize;
    this.loadLogs();
  }
}
