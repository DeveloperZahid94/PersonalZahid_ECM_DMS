import { CanDeactivateFn, Routes } from '@angular/router';
import type { ProductFormComponent } from './product-form/product-form.component';

const askBeforeLeaving: CanDeactivateFn<ProductFormComponent> = (page) => page.canLeave();

export const PRODUCT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./product-list/product-list.component').then(m => m.ProductListComponent),
    title: 'Products - Admin Portal'
  },
  {
    path: 'create',
    loadComponent: () => import('./product-form/product-form.component').then(m => m.ProductFormComponent),
    canDeactivate: [askBeforeLeaving],
    title: 'Create Product - Admin Portal'
  },
  {
    path: 'edit/:id',
    loadComponent: () => import('./product-form/product-form.component').then(m => m.ProductFormComponent),
    canDeactivate: [askBeforeLeaving],
    title: 'Edit Product - Admin Portal'
  }
];
