import { Routes } from '@angular/router';
import { deliveryAgentGuard } from '../../core/guards/delivery-agent.guard';
import { adminGuard } from '../../core/guards/admin.guard';

// Delivery Agent Routes
export const DELIVERY_AGENT_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./agent-dashboard/agent-dashboard.component').then(m => m.AgentDashboardComponent),
    title: 'Delivery Dashboard'
  },
  {
    path: 'assignments/:id',
    loadComponent: () => import('./assignment-detail/assignment-detail.component').then(m => m.AssignmentDetailComponent),
    title: 'Delivery Assignment'
  },
  {
    path: 'notifications',
    loadComponent: () => import('../notifications/notifications.component').then(m => m.NotificationsComponent),
    title: 'Notifications'
  },
  {
    path: 'earnings',
    loadComponent: () => import('./agent-earnings/agent-earnings.component').then(m => m.AgentEarningsComponent),
    title: 'My Earnings'
  }
];

// Admin Delivery Management Routes
export const DELIVERY_ADMIN_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'overview',
    pathMatch: 'full'
  },
  {
    path: 'overview',
    loadComponent: () => import('./admin-overview/admin-overview.component').then(m => m.AdminOverviewComponent),
    title: 'Delivery Overview - Admin'
  },
  {
    path: 'agents',
    loadComponent: () => import('./delivery-agents/delivery-agents.component').then(m => m.DeliveryAgentsComponent),
    title: 'Delivery Agents - Admin'
  },
  {
    path: 'assignments',
    loadComponent: () => import('./all-assignments/all-assignments.component').then(m => m.AllAssignmentsComponent),
    title: 'All Assignments - Admin'
  },
  {
    path: 'assignments/:id',
    loadComponent: () => import('./assignment-detail/assignment-detail.component').then(m => m.AssignmentDetailComponent),
    title: 'Assignment Details - Admin'
  },
  {
    path: 'earnings',
    loadComponent: () => import('./earnings-settings/earnings-settings.component').then(m => m.EarningsSettingsComponent),
    title: 'Delivery Earnings - Admin'
  },
  {
    path: 'accounts',
    loadComponent: () => import('./accounts/accounts.component').then(m => m.AccountsComponent),
    title: 'Accounts & Payouts - Admin'
  }
];
