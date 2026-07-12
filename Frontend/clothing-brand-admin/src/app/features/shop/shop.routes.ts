import { Routes } from '@angular/router';
import { customerGuard } from '../../core/guards';

export const SHOP_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./homepage/homepage.component').then(m => m.HomepageComponent),
    title: 'Home - Crimson N Nuts'
  },
  {
    path: 'products',
    loadComponent: () => import('./product-catalog/product-catalog.component').then(m => m.ProductCatalogComponent),
    title: 'Shop - Crimson N Nuts'
  },
  {
    path: 'product/:slug',
    loadComponent: () => import('./product-detail/product-detail.component').then(m => m.ProductDetailComponent),
    title: 'Product Detail - Crimson N Nuts'
  },
  {
    path: 'category/:slug',
    loadComponent: () => import('./category-products/category-products.component').then(m => m.CategoryProductsComponent),
    title: 'Category - Crimson N Nuts'
  },
  {
    path: 'featured',
    loadComponent: () => import('./featured-products/featured-products.component').then(m => m.FeaturedProductsComponent),
    title: 'Featured Products - Crimson N Nuts'
  },
  {
    path: 'cart',
    loadComponent: () => import('./cart/cart.component').then(m => m.CartComponent),
    title: 'Shopping Cart - Crimson N Nuts'
  },
  {
    path: 'checkout-options',
    loadComponent: () => import('./checkout-gate/checkout-gate.component').then(m => m.CheckoutGateComponent),
    title: 'Checkout Options - Crimson N Nuts'
  },
  {
    path: 'checkout',
    // Removed customerGuard to allow guest checkout
    loadComponent: () => import('./checkout/checkout.component').then(m => m.CheckoutComponent),
    title: 'Checkout - Crimson N Nuts'
  },
  {
    path: 'track-order',
    loadComponent: () => import('./guest-order-tracking/guest-order-tracking.component').then(m => m.GuestOrderTrackingComponent),
    title: 'Track Your Order - Crimson N Nuts'
  },
  {
    path: 'orders',
    canActivate: [customerGuard],
    children: [
      {
        path: '',
        loadComponent: () => import('./orders/orders.component').then(m => m.OrdersComponent),
        title: 'My Orders - Crimson N Nuts'
      },
      {
        path: ':id',
        loadComponent: () => import('./order-detail/order-detail.component').then(m => m.OrderDetailComponent),
        title: 'Order Detail - Crimson N Nuts'
      }
    ]
  },
  {
    path: 'order-confirmation',
    // Removed customerGuard to allow guest checkout confirmation
    loadComponent: () => import('./order-confirmation/order-confirmation.component').then(m => m.OrderConfirmationComponent),
    title: 'Order Confirmation - Crimson N Nuts'
  },
  {
    path: 'account',
    canActivate: [customerGuard],
    loadComponent: () => import('./account/account.component').then(m => m.AccountComponent),
    title: 'My Account - Crimson N Nuts'
  },
  {
    path: 'about',
    loadComponent: () => import('./about/about.component').then(m => m.AboutComponent),
    title: 'About Us - Crimson N Nuts'
  },
  {
    path: 'contact',
    loadComponent: () => import('./contact/contact.component').then(m => m.ContactComponent),
    title: 'Contact Us - Crimson N Nuts'
  },
  {
    path: 'return-policy',
    loadComponent: () => import('./return-policy/return-policy.component').then(m => m.ReturnPolicyComponent),
    title: 'Return Policy - Crimson N Nuts'
  },
  {
    path: 'privacy-policy',
    loadComponent: () => import('./privacy-policy/privacy-policy.component').then(m => m.PrivacyPolicyComponent),
    title: 'Privacy Policy - Crimson N Nuts'
  },
  {
    path: 'terms',
    loadComponent: () => import('./terms/terms.component').then(m => m.TermsComponent),
    title: 'Terms & Conditions - Crimson N Nuts'
  },
  {
    path: 'shipping-policy',
    loadComponent: () => import('./shipping-policy/shipping-policy.component').then(m => m.ShippingPolicyComponent),
    title: 'Shipping Policy - Crimson N Nuts'
  }
];
