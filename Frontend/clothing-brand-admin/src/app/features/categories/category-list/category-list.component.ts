import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { CategoryService } from '../../../core/services/category.service';
import { CategoryDto } from '../../../core/models';
import { CategoryFormDialogComponent } from '../category-form/category-form-dialog.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-category-list',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatSnackBarModule,
    MatPaginatorModule
  ],
  template: `
    <div class="container-fluid">
      <!-- Page Header -->
      <div class="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center mb-4">
        <div class="mb-3 mb-sm-0">
          <h1 class="h3 fw-bold text-dark mb-1">
            <i class="bi bi-grid text-primary me-2"></i>
            Categories
          </h1>
          <p class="text-muted mb-0">
            <i class="bi bi-info-circle me-1"></i>
            Manage your product categories and organize your inventory
          </p>
        </div>
        <button class="btn btn-primary" (click)="openCategoryDialog()">
          <i class="bi bi-plus-lg me-2"></i>
          Add Category
        </button>
      </div>

      <!-- Content Card -->
      <div class="card border-0 shadow-sm">
        <div class="card-body">
          <!-- Search and Filters -->
          <div class="row mb-4 g-3">
            <div class="col-md-8 col-lg-6">
              <div class="input-group">
                <span class="input-group-text bg-white">
                  <i class="bi bi-search text-muted"></i>
                </span>
                <input type="text"
                       class="form-control border-start-0"
                       [(ngModel)]="searchTerm"
                       (input)="applyFilter()"
                       placeholder="Search categories...">
              </div>
            </div>
            <div class="col-md-4 col-lg-3">
              <select class="form-select" [(ngModel)]="statusFilter" (change)="applyFilter()">
                <option value="all">All Status</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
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
                      Name
                      @if (sortColumn === 'name') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th scope="col" class="border-0">Type</th>
                    <th scope="col" class="border-0 text-center sortable" (click)="sortBy('productCount')">
                      Products
                      @if (sortColumn === 'productCount') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th scope="col" class="border-0 text-center sortable" (click)="sortBy('displayOrder')">
                      Order
                      @if (sortColumn === 'displayOrder') {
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
                  @if (filteredCategories().length === 0) {
                    <tr>
                      <td colspan="6" class="text-center py-5">
                        <i class="bi bi-folder-x fs-1 text-muted d-block mb-2"></i>
                        <p class="text-muted mb-0">No categories found</p>
                      </td>
                    </tr>
                  } @else {
                    @for (category of paginatedCategories(); track category.id) {
                      <tr>
                        <td>
                          <div class="d-flex align-items-center">
                            <div class="category-icon-placeholder rounded me-3 d-flex align-items-center justify-content-center"
                                 style="width: 48px; height: 48px; background: linear-gradient(165deg, var(--adm-accent-lit), var(--adm-accent)); border: 2px solid #1d4ed8;">
                              <i class="bi bi-bag text-white" style="font-size: 1.25rem;"></i>
                            </div>
                            <div>
                              <p class="fw-medium mb-0">{{ category.name }}</p>
                              <small class="text-muted">{{ category.slug }}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span class="type-badge">{{ categoryType(category).label }}</span>
                          <div class="text-muted small mt-1">{{ categoryType(category).detail }}</div>
                        </td>
                        <td class="text-center">
                          <span class="badge bg-primary bg-opacity-10 text-primary">
                            {{ category.productCount || 0 }}
                          </span>
                        </td>
                        <td class="text-center">{{ category.displayOrder }}</td>
                        <td class="text-center">
                          <span class="status-badge" [class]="category.isActive ? 'status-delivered' : 'status-cancelled'">
                            {{ category.isActive ? 'Active' : 'Inactive' }}
                          </span>
                        </td>
                        <td class="text-end">
                          <button class="btn btn-sm btn-outline-primary me-2"
                                  (click)="openCategoryDialog(category)"
                                  title="Edit">
                            <i class="bi bi-pencil"></i>
                          </button>
                          <button class="btn btn-sm btn-outline-danger"
                                  (click)="confirmDelete(category)"
                                  title="Delete">
                            <i class="bi bi-trash"></i>
                          </button>
                        </td>
                      </tr>
                    }
                  }
                </tbody>
              </table>
            </div>

            <!-- Material Pagination -->
            @if (filteredCategories().length > 0) {
              <div class="mt-4 pt-3 border-top">
                <mat-paginator
                  [length]="filteredCategories().length"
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

    .form-select {
      border-color: var(--adm-line-strong);
      font-size: 0.875rem;
    }

    .form-select:focus {
      border-color: var(--adm-accent);
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.1);
    }

    .category-image {
      transition: transform 0.2s ease;
    }

    .category-image:hover {
      transform: scale(1.1);
    }

    .category-icon-placeholder {
      transition: all 0.3s ease;
      box-shadow: 0 2px 4px rgba(var(--adm-accent-rgb), 0.1);
    }

    .category-icon-placeholder:hover {
      background: linear-gradient(165deg, var(--adm-accent), var(--adm-accent-strong)) !important;
      box-shadow: 0 4px 8px rgba(var(--adm-accent-rgb), 0.3);
      transform: translateY(-2px);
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

    .type-badge {
      display: inline-block;
      padding: 0.25rem 0.625rem;
      border-radius: 6px;
      font-size: 0.75rem;
      font-weight: 600;
      color: #3730a3;
      background: #eef2ff;
      border: 1px solid #e0e7ff;
    }
  `]
})
export class CategoryListComponent implements OnInit {
  private categoryService = inject(CategoryService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  categories = signal<CategoryDto[]>([]);
  filteredCategories = signal<CategoryDto[]>([]);
  searchTerm = '';
  statusFilter: 'all' | 'active' | 'inactive' = 'all';

  // Sorting
  sortColumn: 'name' | 'displayOrder' | 'productCount' | 'isActive' = 'displayOrder';
  sortDirection: 'asc' | 'desc' = 'asc';

  // Pagination
  currentPage = 1;
  pageSize = 10;

  /** Summarize a category's config for the list: pricing label + variant options. */
  categoryType(c: CategoryDto): { label: string; detail: string } {
    const label = c.pricingMode === 'per_measure'
      ? `Per ${c.unitLabel || 'unit'}`
      : 'Fixed price';
    let dims: string[] = [];
    try { dims = c.optionTypes ? (JSON.parse(c.optionTypes) as any[]).map(d => d.name) : []; } catch { dims = []; }
    return { label, detail: dims.length ? dims.join(' · ') : 'No variants' };
  }

  paginatedCategories(): CategoryDto[] {
    const startIndex = (this.currentPage - 1) * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    return this.filteredCategories().slice(startIndex, endIndex);
  }

  onPageChange(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.currentPage = event.pageIndex + 1;
  }

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading.set(true);
    this.categoryService.getAll().subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.categories.set(response.data);
          this.filteredCategories.set(response.data);
        }
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.snackBar.open(
          error.error?.message || 'Failed to load categories',
          'Close',
          { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
      }
    });
  }

  applyFilter(): void {
    const search = this.searchTerm.trim().toLowerCase();
    let filtered = this.categories();

    // Apply search filter
    if (search) {
      filtered = filtered.filter(c =>
        c.name.toLowerCase().includes(search) ||
        c.slug.toLowerCase().includes(search) ||
        (c.description?.toLowerCase().includes(search))
      );
    }

    // Apply status filter
    if (this.statusFilter === 'active') {
      filtered = filtered.filter(c => c.isActive);
    } else if (this.statusFilter === 'inactive') {
      filtered = filtered.filter(c => !c.isActive);
    }

    // Apply sorting
    filtered = this.sortCategories(filtered);

    this.filteredCategories.set(filtered);
    this.currentPage = 1;
  }

  sortCategories(categories: CategoryDto[]): CategoryDto[] {
    return [...categories].sort((a, b) => {
      let comparison = 0;

      switch (this.sortColumn) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'displayOrder':
          comparison = a.displayOrder - b.displayOrder;
          break;
        case 'productCount':
          comparison = (a.productCount || 0) - (b.productCount || 0);
          break;
        case 'isActive':
          comparison = (a.isActive ? 1 : 0) - (b.isActive ? 1 : 0);
          break;
      }

      return this.sortDirection === 'asc' ? comparison : -comparison;
    });
  }

  sortBy(column: 'name' | 'displayOrder' | 'productCount' | 'isActive'): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.applyFilter();
  }

  onStatusFilterChange(status: 'all' | 'active' | 'inactive'): void {
    this.statusFilter = status;
    this.applyFilter();
  }

  openCategoryDialog(category?: CategoryDto): void {
    const dialogRef = this.dialog.open(CategoryFormDialogComponent, {
      width: '800px',
      maxWidth: '90vw',
      height: 'auto',
      maxHeight: '85vh',
      disableClose: false,
      panelClass: 'custom-dialog-container',
      data: category
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadCategories();
      }
    });
  }

  confirmDelete(category: CategoryDto): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '450px',
      maxWidth: '90vw',
      panelClass: 'custom-dialog-container',
      disableClose: false,
      data: {
        title: 'Delete Category',
        message: `Are you sure you want to delete "${category.name}"? This action cannot be undone.`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
        confirmColor: 'warn'
      }
    });

    dialogRef.afterClosed().subscribe(confirmed => {
      if (confirmed) {
        this.deleteCategory(category);
      }
    });
  }

  private deleteCategory(category: CategoryDto): void {
    this.categoryService.delete(category.id).subscribe({
      next: (response: any) => {
        const message = response?.message || 'Category deleted successfully';
        this.snackBar.open(message, 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        this.loadCategories();
      },
      error: (error) => {
        const errorMessage = error.error?.message || 'Failed to delete category';
        this.snackBar.open(errorMessage, 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
      }
    });
  }
}
