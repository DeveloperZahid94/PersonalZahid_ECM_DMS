import { Injectable, signal, computed } from '@angular/core';
import { Observable, tap, catchError, of, map } from 'rxjs';
import { ApiService } from './api.service';
import { MenuDefinition, UserMenuAccess, UpdateMenuAccessDto, MenuAccessItem } from '../models';

@Injectable({
  providedIn: 'root'
})
export class MenuAccessService {
  private endpoint = 'menuaccess';

  // Signal-based state for user's accessible menus
  private userMenusState = signal<MenuDefinition[]>([]);
  private loadingState = signal<boolean>(false);
  private loadedState = signal<boolean>(false);

  // Public computed signals
  userMenus = this.userMenusState.asReadonly();
  loading = this.loadingState.asReadonly();
  loaded = this.loadedState.asReadonly();

  constructor(private api: ApiService) {}

  /**
   * Get all available menu definitions
   */
  getAllMenuDefinitions(): Observable<MenuDefinition[]> {
    return this.api.get<{ success: boolean; data: MenuDefinition[] }>(`${this.endpoint}/definitions`).pipe(
      map(response => response.data || []),
      catchError(error => {
        console.error('Error fetching menu definitions:', error);
        return of([]);
      })
    );
  }

  /**
   * Load the current user's accessible menus
   */
  loadMyMenus(): Observable<MenuDefinition[]> {
    // Skip cache - always fetch fresh data
    // if (this.loadedState()) {
    //   return of(this.userMenusState());
    // }

    this.loadingState.set(true);

    // Debug: Log the request being made
    console.log('[MenuAccessService] Calling /my-menus endpoint');

    return this.api.get<{ success: boolean; data: MenuDefinition[] }>(`${this.endpoint}/my-menus`).pipe(
      tap(response => {
        console.log('[MenuAccessService] API response:', response);
        console.log('[MenuAccessService] Number of accessible menus:', response.data?.length || 0);
        if (response.success && response.data) {
          console.log('[MenuAccessService] Setting user menus:', response.data.map(m => m.key));
          this.userMenusState.set(response.data);
          this.loadedState.set(true);
        }
        this.loadingState.set(false);
      }),
      map(response => response.data || []),
      catchError(error => {
        console.error('[MenuAccessService] Error loading user menus:', error);
        this.loadingState.set(false);
        // Return empty on error - don't fall back to defaults here
        return of([]);
      })
    );
  }

  /**
   * Force reload user menus
   */
  reloadMyMenus(): Observable<MenuDefinition[]> {
    this.loadedState.set(false);
    return this.loadMyMenus();
  }

  /**
   * Get all Admin users with their menu access (SuperAdmin only)
   */
  getAllUsersMenuAccess(): Observable<UserMenuAccess[]> {
    return this.api.get<{ success: boolean; data: UserMenuAccess[] }>(`${this.endpoint}/users`).pipe(
      map(response => response.data || []),
      catchError(error => {
        console.error('Error fetching users menu access:', error);
        return of([]);
      })
    );
  }

  /**
   * Get menu access for a specific user (SuperAdmin only)
   */
  getUserMenuAccess(userId: string): Observable<MenuAccessItem[]> {
    return this.api.get<{ success: boolean; data: MenuAccessItem[] }>(`${this.endpoint}/user/${userId}`).pipe(
      map(response => response.data || []),
      catchError(error => {
        console.error('Error fetching user menu access:', error);
        return of([]);
      })
    );
  }

  /**
   * Update menu access for a user (SuperAdmin only)
   */
  updateUserMenuAccess(updateDto: UpdateMenuAccessDto): Observable<boolean> {
    return this.api.put<{ success: boolean; message: string }>(`${this.endpoint}/update`, updateDto).pipe(
      map(response => response.success),
      catchError(error => {
        console.error('Error updating user menu access:', error);
        return of(false);
      })
    );
  }

  /**
   * Clear loaded state (useful when logging out)
   */
  clearState(): void {
    this.userMenusState.set([]);
    this.loadedState.set(false);
    this.loadingState.set(false);
  }

  /**
   * Check if user has access to a specific menu
   */
  hasMenuAccess(menuKey: string): boolean {
    return this.userMenusState().some(m => m.key === menuKey);
  }
}
