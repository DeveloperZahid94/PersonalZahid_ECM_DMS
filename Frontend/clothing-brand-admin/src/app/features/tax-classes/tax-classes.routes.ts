import { Routes } from '@angular/router';

export const TAX_CLASS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./tax-class-list/tax-class-list.component').then(m => m.TaxClassListComponent),
    title: 'Tax Classes - Admin Portal'
  }
];
