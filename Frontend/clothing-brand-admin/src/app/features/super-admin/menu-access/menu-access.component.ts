import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { SuperAdminService } from '../../../core/services/super-admin.service';
import { UserMenuAccess, MenuAccessItem, MenuAccessUpdateItem } from '../../../core/models';

@Component({
  selector: 'app-menu-access',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div class="menu-access-container">
      <!-- Header -->
      <header class="page-header">
        <div class="header-left">
          <button class="back-btn" routerLink="/super-admin/dashboard">
            <i class="bi bi-arrow-left"></i>
          </button>
          <div>
            <h1>Menu Access Management</h1>
            <p>Control which menu items Admin users can access</p>
          </div>
        </div>
      </header>

      <!-- Main Content -->
      <main class="page-main">
        @if (loading()) {
          <div class="loading-state">
            <div class="spinner"></div>
            <p>Loading users...</p>
          </div>
        } @else if (users().length === 0) {
          <div class="empty-state">
            <i class="bi bi-people"></i>
            <h3>No Admin Users Found</h3>
            <p>There are no Admin users to manage menu access for.</p>
          </div>
        } @else {
          <div class="users-list">
            @for (user of users(); track user.userId) {
              <div class="user-card">
                <div class="user-header" (click)="toggleUser(user.userId)">
                  <div class="user-info">
                    <div class="user-avatar">
                      {{ getInitials(user.userName) }}
                    </div>
                    <div class="user-details">
                      <h3>{{ user.userName }}</h3>
                      <p>{{ user.userEmail }}</p>
                      <span class="role-badge" [class.admin]="user.role === 'Admin'" [class.superadmin]="user.role === 'SuperAdmin'">
                        {{ user.role }}
                      </span>
                    </div>
                  </div>
                  <div class="user-meta">
                    <span class="access-count">
                      {{ getAccessCount(user) }}/{{ user.menuAccess.length }} menus
                    </span>
                    <i class="bi" [class.bi-chevron-down]="expandedUser() !== user.userId" [class.bi-chevron-up]="expandedUser() === user.userId"></i>
                  </div>
                </div>

                @if (expandedUser() === user.userId) {
                  <div class="user-menus">
                    <div class="menu-grid">
                      @for (menu of user.menuAccess; track menu.menuKey) {
                        <div class="menu-item" [class.has-access]="menu.hasAccess">
                          <div class="menu-info">
                            <i class="bi bi-{{ menu.icon }}"></i>
                            <span>{{ menu.label }}</span>
                          </div>
                          <label class="toggle-switch">
                            <input type="checkbox"
                                   [checked]="menu.hasAccess"
                                   (change)="toggleMenuAccess(user, menu)">
                            <span class="slider"></span>
                          </label>
                        </div>
                      }
                    </div>
                    <div class="menu-actions">
                      <button class="btn-select-all" (click)="selectAll(user)">
                        <i class="bi bi-check-all"></i> Select All
                      </button>
                      <button class="btn-clear-all" (click)="clearAll(user)">
                        <i class="bi bi-x-lg"></i> Clear All
                      </button>
                      <button class="btn-save" (click)="saveUserAccess(user)" [disabled]="saving()">
                        @if (saving() && savingUserId() === user.userId) {
                          <span class="spinner-small"></span> Saving...
                        } @else {
                          <i class="bi bi-check2"></i> Save Changes
                        }
                      </button>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        }

        <!-- Success/Error Toast -->
        @if (toastMessage()) {
          <div class="toast" [class.success]="toastType() === 'success'" [class.error]="toastType() === 'error'">
            <i class="bi" [class.bi-check-circle]="toastType() === 'success'" [class.bi-exclamation-circle]="toastType() === 'error'"></i>
            {{ toastMessage() }}
          </div>
        }
      </main>
    </div>
  `,
  styles: [`
    .menu-access-container {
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

    .page-main {
      max-width: 900px;
      margin: 0 auto;
      padding: 2rem;
    }

    .loading-state,
    .empty-state {
      text-align: center;
      padding: 4rem 2rem;
      color: var(--adm-night-muted);
    }

    .loading-state .spinner,
    .empty-state i {
      font-size: 3rem;
      margin-bottom: 1rem;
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

    .users-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .user-card {
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 12px;
      overflow: hidden;
    }

    .user-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1.25rem;
      cursor: pointer;
      transition: background 0.2s;
    }

    .user-header:hover {
      background: rgba(255, 255, 255, 0.02);
    }

    .user-info {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .user-avatar {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: 600;
      font-size: 1rem;
    }

    .user-details h3 {
      color: white;
      font-size: 1rem;
      font-weight: 600;
      margin: 0;
    }

    .user-details p {
      color: var(--adm-night-muted);
      font-size: 0.875rem;
      margin: 0.25rem 0;
    }

    .role-badge {
      display: inline-block;
      padding: 0.125rem 0.5rem;
      border-radius: 4px;
      font-size: 0.75rem;
      font-weight: 500;
    }

    .role-badge.admin {
      background: rgba(59, 130, 246, 0.2);
      color: #60a5fa;
    }

    .role-badge.superadmin {
      background: rgba(168, 85, 247, 0.2);
      color: #c084fc;
    }

    .user-meta {
      display: flex;
      align-items: center;
      gap: 1rem;
      color: var(--adm-night-muted);
    }

    .access-count {
      font-size: 0.875rem;
      background: rgba(255, 255, 255, 0.05);
      padding: 0.25rem 0.75rem;
      border-radius: 4px;
    }

    .user-menus {
      padding: 1.25rem;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(0, 0, 0, 0.2);
    }

    .menu-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 0.75rem;
      margin-bottom: 1.25rem;
    }

    .menu-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.75rem 1rem;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.05);
      border-radius: 8px;
      transition: all 0.2s;
    }

    .menu-item.has-access {
      border-color: rgba(34, 197, 94, 0.3);
      background: rgba(34, 197, 94, 0.05);
    }

    .menu-info {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      color: var(--adm-night-muted);
    }

    .menu-item.has-access .menu-info {
      color: white;
    }

    .menu-info i {
      font-size: 1.125rem;
    }

    .menu-info span {
      font-size: 0.875rem;
    }

    /* Toggle Switch */
    .toggle-switch {
      position: relative;
      display: inline-block;
      width: 44px;
      height: 24px;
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

    input:checked + .slider {
      background: #22c55e;
    }

    input:checked + .slider:before {
      transform: translateX(20px);
    }

    .menu-actions {
      display: flex;
      gap: 0.75rem;
      justify-content: flex-end;
    }

    .btn-select-all,
    .btn-clear-all,
    .btn-save {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 1rem;
      border-radius: 6px;
      font-size: 0.875rem;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-select-all {
      background: transparent;
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: var(--adm-night-muted);
    }

    .btn-select-all:hover {
      background: rgba(255, 255, 255, 0.05);
      color: white;
    }

    .btn-clear-all {
      background: transparent;
      border: 1px solid rgba(239, 68, 68, 0.3);
      color: #ef4444;
    }

    .btn-clear-all:hover {
      background: rgba(239, 68, 68, 0.1);
    }

    .btn-save {
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none;
      color: white;
      font-weight: 500;
    }

    .btn-save:hover {
      opacity: 0.9;
    }

    .btn-save:disabled {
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

    @media (max-width: 640px) {
      .page-header {
        flex-direction: column;
        align-items: flex-start;
        gap: 1rem;
      }

      .menu-grid {
        grid-template-columns: 1fr;
      }

      .menu-actions {
        flex-wrap: wrap;
      }
    }
  `]
})
export class MenuAccessComponent implements OnInit {
  private superAdminService = inject(SuperAdminService);
  private router = inject(Router);

  users = signal<UserMenuAccess[]>([]);
  loading = signal(true);
  saving = signal(false);
  savingUserId = signal<string | null>(null);
  expandedUser = signal<string | null>(null);

  toastMessage = signal<string | null>(null);
  toastType = signal<'success' | 'error'>('success');

  ngOnInit(): void {
    // Verify SuperAdmin authentication
    if (!this.superAdminService.isAuthenticated()) {
      this.router.navigate(['/super-admin/login']);
      return;
    }
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading.set(true);
    this.superAdminService.getAllUsersMenuAccess().subscribe({
      next: (response) => {
        this.users.set(response.data || []);
        this.loading.set(false);
        // Auto-expand first user if only one exists
        if (response.data?.length === 1) {
          this.expandedUser.set(response.data[0].userId);
        }
      },
      error: (error) => {
        console.error('Error loading users:', error);
        this.loading.set(false);
        this.showToast('Failed to load users', 'error');
      }
    });
  }

  toggleUser(userId: string): void {
    if (this.expandedUser() === userId) {
      this.expandedUser.set(null);
    } else {
      this.expandedUser.set(userId);
    }
  }

  getInitials(name: string): string {
    if (!name) return '?';
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    }
    return name.charAt(0).toUpperCase();
  }

  getAccessCount(user: UserMenuAccess): number {
    return user.menuAccess.filter(m => m.hasAccess).length;
  }

  toggleMenuAccess(user: UserMenuAccess, menu: MenuAccessItem): void {
    menu.hasAccess = !menu.hasAccess;
  }

  selectAll(user: UserMenuAccess): void {
    user.menuAccess.forEach(menu => menu.hasAccess = true);
  }

  clearAll(user: UserMenuAccess): void {
    user.menuAccess.forEach(menu => menu.hasAccess = false);
  }

  saveUserAccess(user: UserMenuAccess): void {
    this.saving.set(true);
    this.savingUserId.set(user.userId);

    const menuAccess: MenuAccessUpdateItem[] = user.menuAccess.map(m => ({
      menuKey: m.menuKey,
      hasAccess: m.hasAccess
    }));

    this.superAdminService.updateUserMenuAccess({
      userId: user.userId,
      menuAccess
    }).subscribe({
      next: (response) => {
        this.saving.set(false);
        this.savingUserId.set(null);
        if (response.success) {
          this.showToast('Menu access updated successfully', 'success');
        } else {
          this.showToast('Failed to update menu access', 'error');
        }
      },
      error: (error) => {
        console.error('Error updating menu access:', error);
        this.saving.set(false);
        this.savingUserId.set(null);
        this.showToast('Failed to update menu access', 'error');
      }
    });
  }

  private showToast(message: string, type: 'success' | 'error'): void {
    this.toastMessage.set(message);
    this.toastType.set(type);
    setTimeout(() => this.toastMessage.set(null), 3000);
  }
}
