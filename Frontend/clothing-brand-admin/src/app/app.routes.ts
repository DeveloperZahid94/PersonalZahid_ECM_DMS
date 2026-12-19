import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { adminGuard } from './core/guards/admin.guard';
import { deliveryAgentGuard } from './core/guards/delivery-agent.guard';
import { maintenanceGuard } from './core/guards/maintenance.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'shop',
    pathMatch: 'full'
  },
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES)
  },
  {
    path: 'maintenance',
    loadComponent: () => import('./features/maintenance/maintenance.component').then(m => m.MaintenanceComponent),
    title: 'Under Maintenance'
  },
  {
    path: 'shop',
    loadComponent: () => import('./layouts/customer-layout/customer-layout.component').then(m => m.CustomerLayoutComponent),
    canActivate: [maintenanceGuard],
    children: [
      {
        path: '',
        loadChildren: () => import('./features/shop/shop.routes').then(m => m.SHOP_ROUTES)
      }
    ]
  },
  {
    path: 'admin',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: '',
    loadComponent: () => import('./layouts/admin-layout/admin-layout.component').then(m => m.AdminLayoutComponent),
    canActivate: [adminGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
        title: 'Dashboard - Admin Portal'
      },
      {
        path: 'categories',
        loadChildren: () => import('./features/categories/categories.routes').then(m => m.CATEGORY_ROUTES)
      },
      {
        path: 'tax-classes',
        loadChildren: () => import('./features/tax-classes/tax-classes.routes').then(m => m.TAX_CLASS_ROUTES)
      },
      {
        path: 'products',
        loadChildren: () => import('./features/products/products.routes').then(m => m.PRODUCT_ROUTES)
      },
      {
        path: 'orders',
        loadChildren: () => import('./features/orders/orders.routes').then(m => m.ORDER_ROUTES)
      },
      {
        path: 'reviews',
        loadChildren: () => import('./features/reviews/reviews.routes').then(m => m.REVIEW_ROUTES)
      },
      {
        path: 'returns',
        loadChildren: () => import('./features/returns/returns.routes').then(m => m.RETURN_ROUTES)
      },
      {
        path: 'counter-sale',
        loadComponent: () => import('./features/counter-sale/counter-sale.component').then(m => m.CounterSaleComponent),
        title: 'Counter sale'
      },
      {
        path: 'expenses',
        loadChildren: () => import('./features/expenses/expenses.routes').then(m => m.EXPENSE_ROUTES)
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent),
        title: 'Reports - Admin Portal'
      },
      {
        path: 'notifications',
        loadComponent: () => import('./features/notifications/notifications.component').then(m => m.NotificationsComponent),
        title: 'Notifications - Admin Portal'
      },
      {
        path: 'banners',
        loadComponent: () => import('./features/banners/banner-management.component').then(m => m.BannerManagementComponent),
        title: 'Banner Management - Admin Portal'
      },
      {
        path: 'shop-design',
        loadComponent: () => import('./features/shop-design/shop-design.component').then(m => m.ShopDesignComponent),
        title: 'Shop Design - Admin Portal'
      },
      {
        path: 'users',
        loadComponent: () => import('./features/users/users.component').then(m => m.UsersComponent),
        title: 'Customers - Admin Portal'
      },
      {
        path: 'delivery-management',
        loadChildren: () => import('./features/delivery/delivery.routes').then(m => m.DELIVERY_ADMIN_ROUTES),
        title: 'Delivery Management - Admin Portal'
      },
      {
        path: 'chat',
        loadComponent: () => import('./features/chat/chat-inbox.component').then(m => m.ChatInboxComponent),
        title: 'Chat Inbox - Admin Portal'
      },
      {
        path: 'contact-messages',
        loadComponent: () => import('./features/contact-messages/contact-messages.component').then(m => m.ContactMessagesComponent),
        title: 'Contact Messages - Admin Portal'
      },
      {
        path: 'stock-notifications',
        loadComponent: () => import('./features/stock-notifications/stock-notifications.component').then(m => m.StockNotificationsComponent),
        title: 'Stock Notifications - Admin Portal'
      },
      {
        path: 'size-charts',
        loadComponent: () => import('./features/size-charts/size-charts.component').then(m => m.SizeChartsComponent),
        title: 'Size Charts - Admin Portal'
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent),
        title: 'Settings - Admin Portal'
      }
    ]
  },
  {
    path: 'delivery',
    loadComponent: () => import('./layouts/admin-layout/admin-layout.component').then(m => m.AdminLayoutComponent),
    canActivate: [deliveryAgentGuard],
    children: [
      {
        path: '',
        loadChildren: () => import('./features/delivery/delivery.routes').then(m => m.DELIVERY_AGENT_ROUTES)
      }
    ]
  },
  {
    path: 'super-admin',
    loadChildren: () => import('./features/super-admin/super-admin.routes').then(m => m.SUPER_ADMIN_ROUTES)
  },
  {
    path: '**',
    redirectTo: 'shop'
  }
];
