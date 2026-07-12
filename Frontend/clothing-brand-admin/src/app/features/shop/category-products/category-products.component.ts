import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-category-products',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="container-fluid px-4">
      <h2 class="mb-4">Category Products</h2>
      <p class="text-muted">Category products page coming soon...</p>
    </div>
  `
})
export class CategoryProductsComponent {}
