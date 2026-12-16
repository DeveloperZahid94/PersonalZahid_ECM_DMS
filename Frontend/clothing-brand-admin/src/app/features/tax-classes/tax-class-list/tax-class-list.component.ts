import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { TaxClassService } from '../../../core/services/tax-class.service';
import { TaxClassDto } from '../../../core/models';
import { TaxClassFormDialogComponent } from '../tax-class-form/tax-class-form-dialog.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-tax-class-list',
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
      <!-- Header -->
      <div class="d-flex flex-column flex-sm-row justify-content-between align-items-start align-items-sm-center mb-4">
        <div class="mb-3 mb-sm-0">
          <h1 class="h3 fw-bold text-dark mb-1">
            <i class="bi bi-percent text-primary me-2"></i>
            Tax Classes
          </h1>
          <p class="text-muted mb-0">
            <i class="bi bi-info-circle me-1"></i>
            Manage GST rate buckets that products are assigned to. CGST/SGST/IGST is computed at checkout from the customer's shipping state.
          </p>
        </div>
        <button class="btn btn-primary btn-lg shadow-sm add-btn" (click)="openDialog()">
          <i class="bi bi-plus-circle-fill me-2"></i>
          <span>Add Tax Class</span>
        </button>
      </div>

      <!-- Content -->
      <div class="card border-0 shadow-sm">
        <div class="card-body">
          <!-- Filters -->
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
                       placeholder="Search tax classes...">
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
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-0">
                <thead class="bg-light">
                  <tr>
                    <th class="border-0 sortable" (click)="sortBy('name')">
                      Name
                      @if (sortColumn === 'name') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th class="border-0 text-center sortable" (click)="sortBy('ratePercent')">
                      Rate
                      @if (sortColumn === 'ratePercent') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th class="border-0">Description</th>
                    <th class="border-0 text-center sortable" (click)="sortBy('productCount')">
                      Products
                      @if (sortColumn === 'productCount') {
                        <i class="bi ms-1" [class]="sortDirection === 'asc' ? 'bi-arrow-up' : 'bi-arrow-down'"></i>
                      }
                    </th>
                    <th class="border-0 text-center">Status</th>
                    <th class="border-0 text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @if (filteredItems().length === 0) {
                    <tr>
                      <td colspan="6" class="text-center py-5">
                        <i class="bi bi-percent fs-1 text-muted d-block mb-2"></i>
                        <p class="text-muted mb-0">No tax classes found</p>
                      </td>
                    </tr>
                  } @else {
                    @for (tc of paginatedItems(); track tc.id) {
                      <tr>
                        <td>
                          <div class="d-flex align-items-center">
                            <div class="rate-badge rounded me-3 d-flex align-items-center justify-content-center">
                              <i class="bi bi-percent text-white"></i>
                            </div>
                            <div>
                              <p class="fw-medium mb-0">{{ tc.name }}</p>
                              <small class="text-muted">ID: {{ tc.id.substring(0, 8) }}</small>
                            </div>
                          </div>
                        </td>
                        <td class="text-center">
                          <span class="rate-pill">{{ tc.ratePercent }}%</span>
                        </td>
                        <td>
                          <p class="text-muted mb-0 text-truncate" style="max-width: 280px;">
                            {{ tc.description || '-' }}
                          </p>
                        </td>
                        <td class="text-center">
                          <span class="badge bg-primary bg-opacity-10 text-primary">
                            {{ tc.productCount || 0 }}
                          </span>
                        </td>
                        <td class="text-center">
                          <button type="button"
                                  class="status-badge-btn"
                                  [class]="tc.isActive ? 'status-active' : 'status-inactive'"
                                  (click)="toggleActive(tc)"
                                  [disabled]="togglingId === tc.id"
                                  title="Click to toggle">
                            {{ tc.isActive ? 'Active' : 'Inactive' }}
                          </button>
                        </td>
                        <td class="text-end">
                          <button class="btn btn-sm btn-outline-primary me-2"
                                  (click)="openDialog(tc)"
                                  title="Edit">
                            <i class="bi bi-pencil"></i>
                          </button>
                          <button class="btn btn-sm btn-outline-danger"
                                  (click)="confirmDelete(tc)"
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

            @if (filteredItems().length > 0) {
              <div class="mt-4 pt-3 border-top">
                <mat-paginator
                  [length]="filteredItems().length"
                  [pageSize]="pageSize"
                  [pageSizeOptions]="[5, 10, 25, 50]"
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

    .form-select, .form-control {
      border-color: var(--adm-line-strong);
      font-size: 0.875rem;
    }

    .form-select:focus, .form-control:focus {
      border-color: var(--adm-accent);
      box-shadow: 0 0 0 3px rgba(var(--adm-accent-rgb), 0.1);
    }

    .rate-badge {
      width: 40px;
      height: 40px;
      background: linear-gradient(165deg, var(--nut-cashew), var(--nut-almond));
      border: 0;
      box-shadow: 0 2px 4px rgba(139, 92, 246, 0.15);
    }

    .rate-pill {
      display: inline-block;
      padding: 0.375rem 0.875rem;
      font-size: 0.875rem;
      font-weight: 700;
      color: var(--adm-accent);
      background: var(--adm-accent-soft);
      border-radius: 999px;
      min-width: 60px;
    }

    .status-badge-btn {
      padding: 0.375rem 0.875rem;
      border-radius: 12px;
      font-size: 0.75rem;
      font-weight: 600;
      border: none;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .status-badge-btn:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }

    .status-badge-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .status-active {
      background: #dcfce7;
      color: #166534;
    }

    .status-inactive {
      background: #fef2f2;
      color: #991b1b;
    }

    ::ng-deep .mat-mdc-paginator {
      background: transparent !important;
    }

    ::ng-deep .mat-mdc-paginator-container {
      padding: 0 !important;
      min-height: 56px !important;
    }

    .add-btn {
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      border: none;
      font-weight: 600;
      padding: 0.75rem 1.75rem;
      border-radius: 8px;
      transition: all 0.25s ease;
      display: inline-flex;
      align-items: center;
    }

    .add-btn:hover {
      background: linear-gradient(135deg, var(--adm-accent-strong), var(--adm-accent-strong));
      box-shadow: 0 4px 16px rgba(0, 123, 255, 0.35) !important;
      transform: translateY(-2px);
    }
  `]
})
export class TaxClassListComponent implements OnInit {
  private taxClassService = inject(TaxClassService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  items = signal<TaxClassDto[]>([]);
  filteredItems = signal<TaxClassDto[]>([]);
  searchTerm = '';
  statusFilter: 'all' | 'active' | 'inactive' = 'all';
  togglingId: string | null = null;

  sortColumn: 'name' | 'ratePercent' | 'productCount' = 'ratePercent';
  sortDirection: 'asc' | 'desc' = 'asc';

  currentPage = 1;
  pageSize = 10;

  paginatedItems(): TaxClassDto[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredItems().slice(start, start + this.pageSize);
  }

  onPageChange(event: PageEvent): void {
    this.pageSize = event.pageSize;
    this.currentPage = event.pageIndex + 1;
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.taxClassService.getAll(true).subscribe({
      next: (response) => {
        if (response.success && response.data) {
          this.items.set(response.data);
          this.applyFilter();
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.snackBar.open(
          err.error?.message || 'Failed to load tax classes',
          'Close',
          { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
      }
    });
  }

  applyFilter(): void {
    const search = this.searchTerm.trim().toLowerCase();
    let filtered = this.items();

    if (search) {
      filtered = filtered.filter(t =>
        t.name.toLowerCase().includes(search) ||
        (t.description?.toLowerCase().includes(search))
      );
    }

    if (this.statusFilter === 'active') {
      filtered = filtered.filter(t => t.isActive);
    } else if (this.statusFilter === 'inactive') {
      filtered = filtered.filter(t => !t.isActive);
    }

    filtered = this.sortItems(filtered);
    this.filteredItems.set(filtered);
    this.currentPage = 1;
  }

  private sortItems(items: TaxClassDto[]): TaxClassDto[] {
    return [...items].sort((a, b) => {
      let cmp = 0;
      switch (this.sortColumn) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'ratePercent':
          cmp = a.ratePercent - b.ratePercent;
          break;
        case 'productCount':
          cmp = (a.productCount || 0) - (b.productCount || 0);
          break;
      }
      return this.sortDirection === 'asc' ? cmp : -cmp;
    });
  }

  sortBy(column: 'name' | 'ratePercent' | 'productCount'): void {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.applyFilter();
  }

  openDialog(taxClass?: TaxClassDto): void {
    const ref = this.dialog.open(TaxClassFormDialogComponent, {
      width: '560px',
      maxWidth: '90vw',
      panelClass: 'custom-dialog-container',
      data: taxClass
    });

    ref.afterClosed().subscribe(result => {
      if (result) this.load();
    });
  }

  toggleActive(tc: TaxClassDto): void {
    this.togglingId = tc.id;
    this.taxClassService.toggleActive(tc.id).subscribe({
      next: () => {
        this.togglingId = null;
        // Optimistic local update
        this.items.update(list =>
          list.map(x => x.id === tc.id ? { ...x, isActive: !x.isActive } : x)
        );
        this.applyFilter();
      },
      error: (err) => {
        this.togglingId = null;
        this.snackBar.open(
          err.error?.message || 'Failed to toggle status',
          'Close',
          { duration: 4000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
      }
    });
  }

  confirmDelete(tc: TaxClassDto): void {
    const ref = this.dialog.open(ConfirmDialogComponent, {
      width: '450px',
      maxWidth: '90vw',
      panelClass: 'custom-dialog-container',
      data: {
        title: 'Delete Tax Class',
        message: tc.productCount > 0
          ? `"${tc.name}" is assigned to ${tc.productCount} product(s). Deleting will deactivate it (soft delete) so historical orders stay correct. Continue?`
          : `Are you sure you want to delete "${tc.name}"? This cannot be undone.`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
        confirmColor: 'warn'
      }
    });

    ref.afterClosed().subscribe(confirmed => {
      if (confirmed) this.delete(tc);
    });
  }

  private delete(tc: TaxClassDto): void {
    this.taxClassService.delete(tc.id).subscribe({
      next: (response: any) => {
        this.snackBar.open(
          response?.message || 'Tax class deleted',
          'Close',
          { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
        this.load();
      },
      error: (err) => {
        this.snackBar.open(
          err.error?.message || 'Failed to delete tax class',
          'Close',
          { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
      }
    });
  }
}
