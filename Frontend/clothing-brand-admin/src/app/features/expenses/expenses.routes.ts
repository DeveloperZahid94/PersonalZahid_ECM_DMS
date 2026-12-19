import { Routes } from '@angular/router';

export const EXPENSE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./expenses-page.component').then(m => m.ExpensesPageComponent),
    title: 'Expenses'
  }
];
