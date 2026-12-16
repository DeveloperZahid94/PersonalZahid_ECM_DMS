import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

export interface BreadcrumbItem {
  label: string;
  route?: string;
  icon?: string;
}

@Component({
  selector: 'app-breadcrumb',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <nav aria-label="breadcrumb" class="breadcrumb-nav">
      <div class="breadcrumb-container">
        <ol class="breadcrumb-modern">
          @for (item of items; track item.label; let i = $index; let isLast = $last) {
            <li class="breadcrumb-item-modern" [class.active]="isLast">
              @if (!isLast && item.route) {
                <a [routerLink]="item.route" class="breadcrumb-link">
                  @if (item.icon) {
                    <i class="bi bi-{{ item.icon }}"></i>
                  }
                  <span>{{ item.label }}</span>
                </a>
              } @else {
                <span class="breadcrumb-current">
                  @if (item.icon && isLast) {
                    <i class="bi bi-{{ item.icon }} me-1"></i>
                  }
                  {{ item.label }}
                </span>
              }
            </li>
            @if (!isLast) {
              <li class="breadcrumb-separator">
                <i class="bi bi-chevron-right"></i>
              </li>
            }
          }
        </ol>
        <div class="breadcrumb-decoration"></div>
      </div>
    </nav>
  `,
  styles: [`
    .breadcrumb-nav {
      margin-top: 5px;
      margin-bottom: 1rem;
    }

    .breadcrumb-container {
      position: relative;
      display: inline-flex;
      align-items: center;
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(249, 250, 251, 0.9) 100%);
      backdrop-filter: blur(10px);
      border-radius: 50px;
      padding: 0.625rem 1.25rem;
      box-shadow:
        0 1px 3px rgba(0, 0, 0, 0.05),
        0 4px 12px rgba(0, 0, 0, 0.03),
        inset 0 1px 0 rgba(255, 255, 255, 0.8);
      border: 1px solid rgba(0, 0, 0, 0.04);
    }

    .breadcrumb-decoration {
      position: absolute;
      top: 0;
      right: 0;
      width: 60px;
      height: 100%;
      background: linear-gradient(90deg, transparent 0%, rgba(var(--adm-accent-rgb), 0.05) 100%);
      border-radius: 0 50px 50px 0;
      pointer-events: none;
    }

    .breadcrumb-modern {
      display: flex;
      align-items: center;
      gap: 0;
      margin: 0;
      padding: 0;
      list-style: none;
      position: relative;
      z-index: 1;
    }

    .breadcrumb-item-modern {
      display: flex;
      align-items: center;
    }

    .breadcrumb-link {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      color: var(--adm-muted);
      text-decoration: none;
      font-size: 0.8125rem;
      font-weight: 500;
      padding: 0.25rem 0.5rem;
      border-radius: 6px;
      transition: all 0.2s ease;
    }

    .breadcrumb-link i {
      font-size: 0.875rem;
      transition: transform 0.2s ease;
    }

    .breadcrumb-link:hover {
      color: var(--adm-accent);
      background: rgba(var(--adm-accent-rgb), 0.08);
    }

    .breadcrumb-link:hover i {
      transform: scale(1.1);
    }

    .breadcrumb-separator {
      display: flex;
      align-items: center;
      padding: 0 0.25rem;
      color: #d1d5db;
      font-size: 0.625rem;
    }

    .breadcrumb-item-modern.active .breadcrumb-current {
      display: flex;
      align-items: center;
      font-size: 0.8125rem;
      font-weight: 600;
      padding: 0.25rem 0.625rem;
      background: linear-gradient(135deg, var(--adm-accent) 0%, var(--adm-accent-strong) 100%);
      color: white;
      border-radius: 6px;
      letter-spacing: 0.01em;
    }

    @media (max-width: 640px) {
      .breadcrumb-container {
        padding: 0.5rem 1rem;
      }

      .breadcrumb-link,
      .breadcrumb-item-modern.active .breadcrumb-current {
        font-size: 0.75rem;
      }

      .breadcrumb-link span {
        display: none;
      }

      .breadcrumb-link i {
        font-size: 1rem;
      }
    }
  `]
})
export class BreadcrumbComponent {
  @Input() items: BreadcrumbItem[] = [];
}
