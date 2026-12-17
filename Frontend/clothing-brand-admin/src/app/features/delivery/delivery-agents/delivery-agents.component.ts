import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DeliveryService } from '../../../core/services/delivery.service';
import {
  DeliveryAgent,
  CreateDeliveryAgentDto,
  UpdateDeliveryAgentDto
} from '../../../core/models/delivery.model';
import { BreadcrumbComponent, BreadcrumbItem } from '../../../shared/components/breadcrumb/breadcrumb.component';

@Component({
  selector: 'app-delivery-agents',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, BreadcrumbComponent],
  template: `
    <div class="container-fluid pb-4">
      <!-- Breadcrumb -->
      <app-breadcrumb [items]="breadcrumbItems"></app-breadcrumb>

      <!-- Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 class="h3 fw-bold mb-0">Delivery Agents</h1>
          <p class="text-muted mb-0">Manage delivery personnel</p>
        </div>
        <button class="btn btn-primary" (click)="openCreateModal()">
          <i class="bi bi-person-plus me-2"></i>Add Agent
        </button>
      </div>

      @if (loading()) {
        <div class="d-flex justify-content-center py-5">
          <div class="spinner-border text-primary"></div>
        </div>
      } @else {
        <!-- Stats -->
        <div class="row g-3 mb-4">
          <div class="col-md-4">
            <div class="card border-0 shadow-sm">
              <div class="card-body text-center">
                <h3 class="fw-bold text-primary mb-1">{{ agents().length }}</h3>
                <p class="text-muted mb-0 small">Total Agents</p>
              </div>
            </div>
          </div>
          <div class="col-md-4">
            <div class="card border-0 shadow-sm">
              <div class="card-body text-center">
                <h3 class="fw-bold text-success mb-1">{{ activeAgents.length }}</h3>
                <p class="text-muted mb-0 small">Active Agents</p>
              </div>
            </div>
          </div>
          <div class="col-md-4">
            <div class="card border-0 shadow-sm">
              <div class="card-body text-center">
                <h3 class="fw-bold text-secondary mb-1">{{ inactiveAgents.length }}</h3>
                <p class="text-muted mb-0 small">Inactive Agents</p>
              </div>
            </div>
          </div>
        </div>

        <!-- Agents Table -->
        <div class="card border-0 shadow-sm">
          <div class="card-header bg-white py-3">
            <div class="row align-items-center">
              <div class="col-md-6">
                <div class="input-group">
                  <span class="input-group-text bg-white"><i class="bi bi-search"></i></span>
                  <input type="text" class="form-control border-start-0" placeholder="Search agents..."
                         [(ngModel)]="searchTerm" (input)="filterAgents()">
                </div>
              </div>
              <div class="col-md-3">
                <select class="form-select" [(ngModel)]="statusFilter" (change)="filterAgents()">
                  <option value="">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>
          <div class="card-body p-0">
            @if (filteredAgents().length === 0) {
              <div class="text-center py-5">
                <i class="bi bi-people fs-1 text-muted d-block mb-2"></i>
                <p class="text-muted mb-0">No delivery agents found</p>
              </div>
            } @else {
              <div class="table-responsive">
                <table class="table table-hover align-middle mb-0">
                  <thead class="bg-light">
                    <tr>
                      <th class="border-0">Agent</th>
                      <th class="border-0">Contact</th>
                      <th class="border-0 text-center">Active Deliveries</th>
                      <th class="border-0 text-center">Today</th>
                      <th class="border-0 text-center">Total</th>
                      <th class="border-0 text-center">Status</th>
                      <th class="border-0 text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (agent of filteredAgents(); track agent.id) {
                      <tr>
                        <td>
                          <div class="d-flex align-items-center">
                            <div class="avatar me-3">
                              <span class="avatar-initial rounded-circle bg-primary bg-opacity-10 text-primary">
                                {{ agent.firstName.charAt(0) }}{{ agent.lastName.charAt(0) }}
                              </span>
                            </div>
                            <div>
                              <p class="fw-medium mb-0">{{ agent.fullName }}</p>
                              <small class="text-muted">Since {{ agent.createdAt | date:'MMM y' }}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <p class="mb-0 small">{{ agent.email }}</p>
                          <small class="text-muted">{{ agent.phoneNumber || 'No phone' }}</small>
                        </td>
                        <td class="text-center">
                          <span class="badge bg-primary">{{ agent.activeDeliveries }}</span>
                        </td>
                        <td class="text-center">
                          <span class="badge bg-success">{{ agent.completedToday }}</span>
                        </td>
                        <td class="text-center">
                          <span class="badge bg-secondary">{{ agent.totalDeliveries }}</span>
                        </td>
                        <td class="text-center">
                          <span class="badge" [ngClass]="agent.isActive ? 'bg-success' : 'bg-secondary'">
                            {{ agent.isActive ? 'Active' : 'Inactive' }}
                          </span>
                        </td>
                        <td class="text-end">
                          <div class="btn-group btn-group-sm">
                            <button class="btn btn-outline-primary" title="Edit" (click)="openEditModal(agent)">
                              <i class="bi bi-pencil"></i>
                            </button>
                            @if (agent.isActive) {
                              <button class="btn btn-outline-danger" title="Deactivate"
                                      (click)="toggleAgentStatus(agent)">
                                <i class="bi bi-person-x"></i>
                              </button>
                            } @else {
                              <button class="btn btn-outline-success" title="Activate"
                                      (click)="toggleAgentStatus(agent)">
                                <i class="bi bi-person-check"></i>
                              </button>
                            }
                          </div>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        </div>
      }

      <!-- Create/Edit Modal -->
      @if (showModal()) {
        <div class="modal-backdrop fade show"></div>
        <div class="modal fade show d-block" tabindex="-1">
          <div class="modal-dialog modal-dialog-centered adm-dialog" style="--w: 720px">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title">{{ isEditing() ? 'Edit' : 'Add' }} Delivery Agent</h5>
                <button type="button" class="btn-close" (click)="closeModal()"></button>
              </div>
              <div class="modal-body adm-cols">
                <div class="mb-3">
                  <label class="form-label">First Name</label>
                  <input type="text" class="form-control" [(ngModel)]="agentForm.firstName"
                         placeholder="Enter first name">
                </div>

                <div class="mb-3">
                  <label class="form-label">Last Name</label>
                  <input type="text" class="form-control" [(ngModel)]="agentForm.lastName"
                         placeholder="Enter last name">
                </div>

                <div class="mb-3">
                  <label class="form-label">Email</label>
                  <input type="email" class="form-control" [(ngModel)]="agentForm.email"
                         placeholder="Enter email" [disabled]="isEditing()">
                </div>

                @if (!isEditing()) {
                  <div class="mb-3">
                    <label class="form-label">Password</label>
                    <input type="password" class="form-control" [(ngModel)]="agentForm.password"
                           placeholder="Enter password (min 6 characters)">
                  </div>
                }

                <div class="mb-3">
                  <label class="form-label">Phone Number (optional)</label>
                  <input type="tel" class="form-control" [(ngModel)]="agentForm.phoneNumber"
                         placeholder="Enter phone number">
                </div>

                @if (isEditing()) {
                  <div class="form-check form-switch align-self-end pb-2">
                    <input type="checkbox" class="form-check-input" id="isActive"
                           [(ngModel)]="agentForm.isActive">
                    <label class="form-check-label" for="isActive">Active</label>
                  </div>
                }
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" (click)="closeModal()">Cancel</button>
                <button type="button" class="btn btn-primary" (click)="saveAgent()"
                        [disabled]="!isFormValid() || saving()">
                  @if (saving()) {
                    <span class="spinner-border spinner-border-sm me-2"></span>
                  }
                  {{ isEditing() ? 'Update' : 'Create' }} Agent
                </button>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .avatar {
      width: 40px;
      height: 40px;
    }
    .avatar-initial {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      font-weight: 600;
      font-size: 0.875rem;
    }
    .table > :not(caption) > * > * {
      padding: 1rem 0.75rem;
    }
    .table th {
      font-weight: 600;
      font-size: 0.8rem;
      text-transform: uppercase;
      color: var(--adm-muted);
    }
    .modal-backdrop {
      background-color: rgba(0, 0, 0, 0.5);
    }
  `]
})
export class DeliveryAgentsComponent implements OnInit {
  private deliveryService = inject(DeliveryService);

  breadcrumbItems: BreadcrumbItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: 'house' },
    { label: 'Delivery', route: '/delivery-management', icon: 'truck' },
    { label: 'Agents', icon: 'people' }
  ];

  loading = signal(true);
  saving = signal(false);
  agents = signal<DeliveryAgent[]>([]);
  filteredAgents = signal<DeliveryAgent[]>([]);
  showModal = signal(false);
  isEditing = signal(false);
  selectedAgent = signal<DeliveryAgent | null>(null);

  searchTerm = '';
  statusFilter = '';

  agentForm: CreateDeliveryAgentDto & UpdateDeliveryAgentDto & { isActive?: boolean } = {
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    phoneNumber: '',
    isActive: true
  };

  get activeAgents(): DeliveryAgent[] {
    return this.agents().filter(a => a.isActive);
  }

  get inactiveAgents(): DeliveryAgent[] {
    return this.agents().filter(a => !a.isActive);
  }

  ngOnInit(): void {
    this.loadAgents();
  }

  loadAgents(): void {
    this.loading.set(true);
    this.deliveryService.getDeliveryAgents().subscribe({
      next: (response) => {
        if (response.success) {
          this.agents.set(response.data);
          this.filterAgents();
        }
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  filterAgents(): void {
    let filtered = this.agents();

    if (this.searchTerm) {
      const search = this.searchTerm.toLowerCase();
      filtered = filtered.filter(a =>
        a.fullName.toLowerCase().includes(search) ||
        a.email.toLowerCase().includes(search) ||
        a.phoneNumber?.toLowerCase().includes(search)
      );
    }

    if (this.statusFilter) {
      filtered = filtered.filter(a =>
        this.statusFilter === 'active' ? a.isActive : !a.isActive
      );
    }

    this.filteredAgents.set(filtered);
  }

  openCreateModal(): void {
    this.isEditing.set(false);
    this.selectedAgent.set(null);
    this.agentForm = {
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      phoneNumber: '',
      isActive: true
    };
    this.showModal.set(true);
  }

  openEditModal(agent: DeliveryAgent): void {
    this.isEditing.set(true);
    this.selectedAgent.set(agent);
    this.agentForm = {
      email: agent.email,
      password: '',
      firstName: agent.firstName,
      lastName: agent.lastName,
      phoneNumber: agent.phoneNumber || '',
      isActive: agent.isActive
    };
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
    this.selectedAgent.set(null);
  }

  isFormValid(): boolean {
    if (this.isEditing()) {
      return !!this.agentForm.firstName && !!this.agentForm.lastName;
    }
    return !!this.agentForm.email &&
           !!this.agentForm.password &&
           this.agentForm.password.length >= 6 &&
           !!this.agentForm.firstName &&
           !!this.agentForm.lastName;
  }

  saveAgent(): void {
    if (!this.isFormValid()) return;

    this.saving.set(true);

    if (this.isEditing() && this.selectedAgent()) {
      const updateDto: UpdateDeliveryAgentDto = {
        firstName: this.agentForm.firstName,
        lastName: this.agentForm.lastName,
        phoneNumber: this.agentForm.phoneNumber,
        isActive: this.agentForm.isActive
      };

      this.deliveryService.updateDeliveryAgent(this.selectedAgent()!.id, updateDto).subscribe({
        next: (response) => {
          if (response.success) {
            this.closeModal();
            this.loadAgents();
          }
          this.saving.set(false);
        },
        error: () => this.saving.set(false)
      });
    } else {
      const createDto: CreateDeliveryAgentDto = {
        email: this.agentForm.email,
        password: this.agentForm.password!,
        firstName: this.agentForm.firstName!,
        lastName: this.agentForm.lastName!,
        phoneNumber: this.agentForm.phoneNumber
      };

      this.deliveryService.createDeliveryAgent(createDto).subscribe({
        next: (response) => {
          if (response.success) {
            this.closeModal();
            this.loadAgents();
          }
          this.saving.set(false);
        },
        error: () => this.saving.set(false)
      });
    }
  }

  toggleAgentStatus(agent: DeliveryAgent): void {
    if (agent.isActive) {
      this.deliveryService.deactivateDeliveryAgent(agent.id).subscribe({
        next: (response) => {
          if (response.success) {
            this.loadAgents();
          }
        }
      });
    } else {
      this.deliveryService.updateDeliveryAgent(agent.id, { isActive: true }).subscribe({
        next: (response) => {
          if (response.success) {
            this.loadAgents();
          }
        }
      });
    }
  }
}
