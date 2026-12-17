import { Routes } from '@angular/router';
import { superAdminGuard } from '../../core/guards/super-admin.guard';

export const SUPER_ADMIN_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () => import('./login/super-admin-login.component')
      .then(m => m.SuperAdminLoginComponent),
    title: 'SuperAdmin Login'
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./dashboard/super-admin-dashboard.component')
      .then(m => m.SuperAdminDashboardComponent),
    canActivate: [superAdminGuard],
    title: 'SuperAdmin Dashboard'
  },
  {
    path: 'brand-settings',
    loadComponent: () => import('./brand-settings/brand-settings-form.component')
      .then(m => m.BrandSettingsFormComponent),
    canActivate: [superAdminGuard],
    title: 'Brand Settings'
  },
  {
    path: 'database',
    loadComponent: () => import('./database-monitor/database-monitor.component')
      .then(m => m.DatabaseMonitorComponent),
    canActivate: [superAdminGuard],
    title: 'Database Monitor'
  },
  {
    path: 'database-tools',
    loadComponent: () => import('./database-tools/database-tools.component')
      .then(m => m.DatabaseToolsComponent),
    canActivate: [superAdminGuard],
    title: 'Database Backup & Tools'
  },
  {
    path: 'error-logs',
    loadComponent: () => import('./error-logs/error-logs.component')
      .then(m => m.ErrorLogsComponent),
    canActivate: [superAdminGuard],
    title: 'Error Logs'
  },
  {
    path: 'menu-access',
    loadComponent: () => import('./menu-access/menu-access.component')
      .then(m => m.MenuAccessComponent),
    canActivate: [superAdminGuard],
    title: 'Menu Access Management'
  },
  {
    path: 'product-type-presets',
    loadComponent: () => import('./product-type-presets/product-type-presets.component')
      .then(m => m.ProductTypePresetsComponent),
    canActivate: [superAdminGuard],
    title: 'Product Type Presets'
  },
  {
    path: 'admin-alerts',
    loadComponent: () => import('./admin-alerts/admin-alerts.component')
      .then(m => m.AdminAlertsComponent),
    canActivate: [superAdminGuard],
    title: 'Admin Alerts'
  },
  {
    path: 'admin-management',
    loadComponent: () => import('./admin-management/admin-management.component')
      .then(m => m.AdminManagementComponent),
    canActivate: [superAdminGuard],
    title: 'Admin User Management'
  },
  {
    path: 'audit-log',
    loadComponent: () => import('./audit-log/audit-log.component')
      .then(m => m.AuditLogComponent),
    canActivate: [superAdminGuard],
    title: 'Audit Log'
  },
  {
    path: 'payment-gateways',
    loadComponent: () => import('./payment-gateways/payment-gateways.component')
      .then(m => m.PaymentGatewaysComponent),
    canActivate: [superAdminGuard],
    title: 'Payment Gateways'
  },
  {
    path: 'email-settings',
    loadComponent: () => import('./email-settings/email-settings.component')
      .then(m => m.EmailSettingsComponent),
    canActivate: [superAdminGuard],
    title: 'Email Service Settings'
  },
  {
    path: 'messaging',
    loadComponent: () => import('./messaging/messaging.component').then(m => m.MessagingComponent),
    canActivate: [superAdminGuard],
    title: 'WhatsApp & SMS'
  }
];
