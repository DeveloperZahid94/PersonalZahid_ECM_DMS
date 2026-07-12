import { Routes } from '@angular/router';
import { customerGuard } from '../../core/guards';

export const SHOP_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./homepage/homepage.component').then(m => m.HomepageComponent),
    title: 'Home - ClothingBrand'
  },
  {
    path: 'products',
    loadComponent: () => import('./product-catalog/product-catalog.component').then(m => m.ProductCatalogComponent),
    title: 'Shop - ClothingBrand'
  },
  {
    path: 'product/:slug',
    loadComponent: () => import('./product-detail/product-detail.component').then(m => m.ProductDetailComponent),
    title: 'Product Detail - ClothingBrand'
  },
  {
    path: 'category/:slug',
    loadComponent: () => import('./category-products/category-products.component').then(m => m.CategoryProductsComponent),
    title: 'Category - ClothingBrand'
  },
  {
    path: 'featured',
    loadComponent: () => import('./featured-products/featured-products.component').then(m => m.FeaturedProductsComponent),
    title: 'Featured Products - ClothingBrand'
  },
  {
    path: 'cart',
    loadComponent: () => import('./cart/cart.component').then(m => m.CartComponent),
    title: 'Shopping Cart - ClothingBrand'
  },
  {
    path: 'checkout-options',
    loadComponent: () => import('./checkout-gate/checkout-gate.component').then(m => m.CheckoutGateComponent),
    title: 'Checkout Options - ClothingBrand'
  },
  {
    path: 'checkout',
    // Removed customerGuard to allow guest checkout
    loadComponent: () => import('./checkout/checkout.component').then(m => m.CheckoutComponent),
    title: 'Checkout - ClothingBrand'
  },
  {
    path: 'track-order',
    loadComponent: () => import('./guest-order-tracking/guest-order-tracking.component').then(m => m.GuestOrderTrackingComponent),
    title: 'Track Your Order - ClothingBrand'
  },
  {
    path: 'orders',
    canActivate: [customerGuard],
    children: [
      {
        path: '',
        loadComponent: () => import('./orders/orders.component').then(m => m.OrdersComponent),
        title: 'My Orders - ClothingBrand'
      },
      {
        path: ':id',
        loadComponent: () => import('./order-detail/order-detail.component').then(m => m.OrderDetailComponent),
        title: 'Order Detail - ClothingBrand'
      }
    ]
  },
  {
    path: 'order-confirmation',
    // Removed customerGuard to allow guest checkout confirmation
    loadComponent: () => import('./order-confirmation/order-confirmation.component').then(m => m.OrderConfirmationComponent),
    title: 'Order Confirmation - ClothingBrand'
  },
  {
    path: 'account',
    canActivate: [customerGuard],
    loadComponent: () => import('./account/account.component').then(m => m.AccountComponent),
    title: 'My Account - ClothingBrand'
  },
  {
    path: 'about',
    loadComponent: () => import('./about/about.component').then(m => m.AboutComponent),
    title: 'About Us - ClothingBrand'
  },
  {
    path: 'contact',
    loadComponent: () => import('./contact/contact.component').then(m => m.ContactComponent),
    title: 'Contact Us - ClothingBrand'
  },
  {
    path: 'return-policy',
    loadComponent: () => import('./return-policy/return-policy.component').then(m => m.ReturnPolicyComponent),
    title: 'Return Policy - ClothingBrand'
  },
  {
    path: 'privacy-policy',
    loadComponent: () => import('./privacy-policy/privacy-policy.component').then(m => m.PrivacyPolicyComponent),
    title: 'Privacy Policy - ClothingBrand'
  },
  {
    path: 'terms',
    loadComponent: () => import('./terms/terms.component').then(m => m.TermsComponent),
    title: 'Terms & Conditions - ClothingBrand'
  },
  {
    path: 'shipping-policy',
    loadComponent: () => import('./shipping-policy/shipping-policy.component').then(m => m.ShippingPolicyComponent),
    title: 'Shipping Policy - ClothingBrand'
  }
];
