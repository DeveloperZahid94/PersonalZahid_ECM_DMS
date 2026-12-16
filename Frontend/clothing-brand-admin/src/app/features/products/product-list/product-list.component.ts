import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { ProductService } from '../../../core/services/product.service';
import { CategoryService } from '../../../core/services/category.service';
import { ProductDto, CategoryDto } from '../../../core/models';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatDialogModule,
    MatSnackBarModule,
    MatPaginatorModule
  ],
  template: `
    <div class="container-fluid">
      <!-- Page Header -->
      <div class="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center mb-4">
        <div class="mb-3 mb-sm-0">
          <h1 class="h3 fw-bold text-dark mb-1">Products</h1>
          <p class="text-muted mb-0">Manage your product inventory</p>
        </div>
        <a routerLink="/products/create" class="btn btn-primary">
          <i class="bi bi-plus-lg me-2"></i>
          Add Product
        </a>
      </div>

      <!-- Content Card -->
      <div class="card border-0 shadow-sm">
        <div class="card-body">
          <!-- Search & Filters -->
          <div class="row g-3 mb-4">
            <div class="col-md-4">
              <div class="input-group">
                <span class="input-group-text bg-white">
                  <i class="bi bi-search text-muted"></i>
                </span>
                <input type="text"
                       class="form-control border-start-0"
                       [(ngModel)]="searchTerm"
                       (input)="applyFilter()"
                       placeholder="Search by name, SKU...">
              </div>
            </div>

            <div class="col-md-3">
              <select class="form-select"
                      [(ngModel)]="selectedCategory"
                      (change)="applyFilter()">
                <option value="">All Categories</option>
                @for (category of categories(); track category.id) {
                  <option [value]="category.id">{{ category.name }}</option>
                }
              </select>
            </div>

            <div class="col-md-3">
              <select class="form-select"
                      [(ngModel)]="stockFilter"
                      (change)="applyFilter()">
                <option value="">All Stock Status</option>
                <option value="in-stock">In Stock</option>
                <option value="low-stock">Low Stock</option>
                <option value="out-of-stock">Out of Stock</option>
              </select>
            </div>
          </div>

          @if (loading()) {
            <div class="d-flex justify-content-center align-items-center py-5">
              <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Loading...</span>
              </div>
            </div>
          } @else {
            <!-- Table -->
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-0">
                <thead class="bg-light">
                  <tr>
                    <th scope="col" class="border-0 sortable" (click)="sortBy('name')">
                      Product
                      @if (sortColumn === 'name') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th scope="col" class="border-0 sortable" (click)="sortBy('categoryName')">
                      Category
                      @if (sortColumn === 'categoryName') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th scope="col" class="border-0 sortable" (click)="sortBy('price')">
                      Price
                      @if (sortColumn === 'price') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th scope="col" class="border-0 text-center sortable" (click)="sortBy('stockQuantity')">
                      Stock
                      @if (sortColumn === 'stockQuantity') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th scope="col" class="border-0 text-center sortable" (click)="sortBy('isFeatured')">
                      Featured
                      @if (sortColumn === 'isFeatured') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th scope="col" class="border-0 text-center sortable" (click)="sortBy('isActive')">
                      Status
                      @if (sortColumn === 'isActive') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th scope="col" class="border-0 text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @if (paginatedProducts().length === 0) {
                    <tr>
                      <td colspan="7" class="text-center py-5">
                        <i class="bi bi-box-seam fs-1 text-muted d-block mb-2"></i>
                        <p class="text-muted mb-0">No products found</p>
                      </td>
                    </tr>
                  } @else {
                    @for (product of paginatedProducts(); track product.id) {
                      <tr>
                        <td>
                          <div class="d-flex align-items-center">
                            @if (product.images && product.images.length > 0) {
                              <img [src]="product.images[0].imageUrl"
                                   [alt]="product.name"
                                   class="rounded me-3"
                                   style="width: 48px; height: 48px; object-fit: cover;">
                            } @else {
                              <div class="bg-light rounded d-flex align-items-center justify-content-center me-3"
                                   style="width: 48px; height: 48px;">
                                <i class="bi bi-image text-muted"></i>
                              </div>
                            }
                            <div>
                              <p class="fw-medium mb-0">{{ product.name }}</p>
                              <small class="text-muted">SKU: {{ product.sku }}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span class="badge bg-secondary bg-opacity-10 text-secondary">
                            {{ product.categoryName || '-' }}
                          </span>
                        </td>
                        <td>
                          <p class="fw-medium mb-0">{{ product.price | currency:'INR':'symbol':'1.2-2' }}</p>
                          @if (product.compareAtPrice && product.compareAtPrice > product.price) {
                            <small class="text-muted text-decoration-line-through d-block">
                              {{ product.compareAtPrice | currency:'INR':'symbol':'1.2-2' }}
                            </small>
                          }
                          @if (product.isTaxable === false) {
                            <span class="tax-chip tax-chip-off mt-1">No tax</span>
                          } @else if (product.taxClassName) {
                            <span class="tax-chip tax-chip-on mt-1">{{ product.taxClassName }}</span>
                          }
                        </td>
                        <td class="text-center">
                          <span class="badge" [class]="getStockClass(product.stockQuantity, product.lowStockThreshold)">
                            {{ product.stockQuantity }}
                          </span>
                        </td>
                        <td class="text-center">
                          @if (product.isFeatured) {
                            <i class="bi bi-star-fill text-warning"></i>
                          } @else {
                            <i class="bi bi-star text-muted"></i>
                          }
                        </td>
                        <td class="text-center">
                          <span class="status-badge" [class]="product.isActive ? 'status-delivered' : 'status-cancelled'">
                            {{ product.isActive ? 'Active' : 'Inactive' }}
                          </span>
                        </td>
                        <td class="text-end">
                          <div class="dropdown">
                            <button class="btn btn-sm btn-link text-dark"
                                    data-bs-toggle="dropdown"
                                    aria-expanded="false">
                              <i class="bi bi-three-dots-vertical"></i>
                            </button>
                            <ul class="dropdown-menu dropdown-menu-end">
                              <li>
                                <a class="dropdown-item" [routerLink]="['/products/edit', product.id]">
                                  <i class="bi bi-pencil me-2"></i>Edit
                                </a>
                              </li>
                              <li><hr class="dropdown-divider"></li>
                              <li>
                                <a class="dropdown-item text-danger" href="javascript:void(0)" (click)="confirmDelete(product)">
                                  <i class="bi bi-trash me-2"></i>Delete
                                </a>
                              </li>
                            </ul>
                          </div>
                        </td>
                      </tr>
                    }
                  }
                </tbody>
              </table>
            </div>

            <!-- Material Pagination -->
            @if (filteredProducts().length > 0) {
              <div class="mt-4 pt-3 border-top">
                <mat-paginator
                  [length]="filteredProducts().length"
                  [pageSize]="pageSize"
                  [pageSizeOptions]="[5, 10, 25, 50, 100]"
                  [pageIndex]="currentPage - 1"
                  (page)="onPageChange($event)"
                  showFirstLastButtons
                  class="border-0">
                </mat-paginator>
              </div>
            }
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    /* Keep the listing area a consistent height even with a single row. */
    .table-responsive {
      min-height: 420px;
    }

    .table > :not(caption) > * > * {
      padding: 1rem 0.75rem;
    }

    .table th {
      font-weight: 600;
      font-size: 0.875rem;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--adm-muted);
    }

    .table th.sortable {
      cursor: pointer;
      user-select: none;
      transition: all 0.2s ease;
    }

    .table th.sortable:hover {
      background-color: var(--adm-line);
      color: var(--adm-ink-2);
    }

    .table th.sortable i {
      font-size: 0.75rem;
      color: var(--adm-accent);
    }

    ::ng-deep .mat-mdc-paginator {
      background: transparent !important;
    }

    ::ng-deep .mat-mdc-paginator-container {
      padding: 0 !important;
      min-height: 56px !important;
    }

    .status-badge {
      padding: 0.375rem 0.75rem;
      border-radius: 12px;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .tax-chip {
      display: inline-block;
      padding: 0.15rem 0.55rem;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.2px;
    }

    .tax-chip-on {
      background: var(--adm-accent-soft);
      color: var(--adm-accent);
    }

    .tax-chip-off {
      background: var(--adm-surface-3);
      color: var(--adm-muted);
    }
  `]
})
export class ProductListComponent implements OnInit {
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);
  private router = inject(Router);

  loading = signal(true);
  products = signal<ProductDto[]>([]);
  filteredProducts = signal<ProductDto[]>([]);
  categories = signal<CategoryDto[]>([]);
  searchTerm = '';
  selectedCategory = '';
  stockFilter = '';

  // Sorting
  sortColumn: 'name' | 'categoryName' | 'price' | 'stockQuantity' | 'isFeatured' | 'isActive' = 'name';
  sortDirection: 'asc' | 'desc' = 'asc';

  // Pagination
  currentPage = 1;
  pageSize = 10;

  paginatedProducts(): ProductDto[] {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    return this.filteredProducts().slice(startIndex, endIndex);
  }

  onPageChange(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.currentPage = event.pageIndex + 1;
  }

  ngOnInit(): void {
    this.loadCategories();
    this.loadProducts();
  }

  loadCategories(): void {
    this.categoryService.getAll().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.categories.set(response.data);
        }
      },
      error: () => {
        // Mock categories
        this.categories.set([
          { id: '1', name: 'T-Shirts', slug: 't-shirts', isActive: true, displayOrder: 1, createdAt: '' },
          { id: '2', name: 'Jeans', slug: 'jeans', isActive: true, displayOrder: 2, createdAt: '' },
          { id: '3', name: 'Jackets', slug: 'jackets', isActive: true, displayOrder: 3, createdAt: '' }
        ]);
      }
    });
  }

  loadProducts(): void {
    this.loading.set(true);
    this.productService.getAll().subscribe({
      next: (response) => {
        if (response.success) {
          this.products.set(response.data.products);
          const sortedProducts = this.sortProducts(response.data.products);
          this.filteredProducts.set(sortedProducts);
        }
        this.loading.set(false);
      },
      error: () => {
        // Mock products for demo
        const mockProducts: ProductDto[] = [
          { id: '1', name: 'Classic White T-Shirt', slug: 'classic-white-tshirt', sku: 'TSH-001', price: 29.99, stockQuantity: 45, lowStockThreshold: 10, categoryId: '1', categoryName: 'T-Shirts', isFeatured: true, isActive: true, images: [], colors: [], sizes: [], createdAt: '' },
          { id: '2', name: 'Slim Fit Blue Jeans', slug: 'slim-fit-blue-jeans', sku: 'JNS-001', price: 59.99, compareAtPrice: 79.99, stockQuantity: 8, lowStockThreshold: 10, categoryId: '2', categoryName: 'Jeans', isFeatured: true, isActive: true, images: [], colors: [], sizes: [], createdAt: '' },
          { id: '3', name: 'Winter Bomber Jacket', slug: 'winter-bomber-jacket', sku: 'JKT-001', price: 129.99, stockQuantity: 0, lowStockThreshold: 5, categoryId: '3', categoryName: 'Jackets', isFeatured: false, isActive: true, images: [], colors: [], sizes: [], createdAt: '' },
          { id: '4', name: 'Graphic Print Tee', slug: 'graphic-print-tee', sku: 'TSH-002', price: 34.99, stockQuantity: 62, lowStockThreshold: 10, categoryId: '1', categoryName: 'T-Shirts', isFeatured: false, isActive: true, images: [], colors: [], sizes: [], createdAt: '' },
          { id: '5', name: 'Black Skinny Jeans', slug: 'black-skinny-jeans', sku: 'JNS-002', price: 64.99, stockQuantity: 23, lowStockThreshold: 10, categoryId: '2', categoryName: 'Jeans', isFeatured: false, isActive: false, images: [], colors: [], sizes: [], createdAt: '' }
        ];
        this.products.set(mockProducts);
        this.filteredProducts.set(mockProducts);
        this.loading.set(false);
      }
    });
  }

  applyFilter(): void {
    let filteredData = this.products();

    // Apply search filter
    if (this.searchTerm) {
      const search = this.searchTerm.toLowerCase();
      filteredData = filteredData.filter(p =>
        p.name.toLowerCase().includes(search) ||
        p.sku.toLowerCase().includes(search)
      );
    }

    // Apply stock filter
    if (this.stockFilter) {
      filteredData = filteredData.filter(p => {
        if (this.stockFilter === 'out-of-stock') return p.stockQuantity === 0;
        if (this.stockFilter === 'low-stock') return p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold;
        if (this.stockFilter === 'in-stock') return p.stockQuantity > p.lowStockThreshold;
        return true;
      });
    }

    // Apply category filter
    if (this.selectedCategory) {
      filteredData = filteredData.filter(p => p.categoryId === this.selectedCategory);
    }

    // Apply sorting
    filteredData = this.sortProducts(filteredData);

    this.filteredProducts.set(filteredData);
    this.currentPage = 1;
  }

  sortProducts(products: ProductDto[]): ProductDto[] {
    return [...products].sort((a, b) => {
      let comparison = 0;

      switch (this.sortColumn) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'categoryName':
          comparison = (a.categoryName || '').localeCompare(b.categoryName || '');
          break;
        case 'price':
          comparison = a.price - b.price;
          break;
        case 'stockQuantity':
          comparison = a.stockQuantity - b.stockQuantity;
          break;
        case 'isFeatured':
          comparison = (a.isFeatured ? 1 : 0) - (b.isFeatured ? 1 : 0);
          break;
        case 'isActive':
          comparison = (a.isActive ? 1 : 0) - (b.isActive ? 1 : 0);
          break;
      }

      return this.sortDirection === 'asc' ? comparison : -comparison;
    });
  }

  sortBy(column: 'name' | 'categoryName' | 'price' | 'stockQuantity' | 'isFeatured' | 'isActive'): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.applyFilter();
  }

  getStockClass(stock: number, threshold: number): string {
    if (stock === 0) return 'bg-danger';
    if (stock <= threshold) return 'bg-warning text-dark';
    return 'bg-success';
  }

  confirmDelete(product: ProductDto): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '400px',
      data: {
        title: 'Delete Product',
        message: `Are you sure you want to delete "${product.name}"? This action cannot be undone.`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
        confirmColor: 'warn'
      }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (confirmed) {
        this.deleteProduct(product);
      }
    });
  }

  private deleteProduct(product: ProductDto): void {
    this.productService.delete(product.id).subscribe({
      next: (response: any) => {
        const message = response?.message || 'Product deleted successfully';
        this.snackBar.open(message, 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        this.loadProducts();
      },
      error: (error) => {
        const errorMessage = error.error?.message || 'Failed to delete product';
        this.snackBar.open(errorMessage, 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }
}
