import { Injectable, signal } from '@angular/core';
import { Observable, tap, interval, switchMap, startWith, catchError, of } from 'rxjs';
import { ApiService } from './api.service';
import {
  NotificationDto,
  NotificationListResponse,
  NotificationCountResponse
} from '../models';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private endpoint = 'notifications';

  // Signal for unread count
  unreadCount = signal<number>(0);

  constructor(private api: ApiService) {}

  getMyNotifications(): Observable<NotificationListResponse> {
    return this.api.get<NotificationListResponse>(`${this.endpoint}/my-notifications`);
  }

  getUnreadNotifications(): Observable<NotificationListResponse> {
    return this.api.get<NotificationListResponse>(`${this.endpoint}/unread`);
  }

  getUnreadCount(): Observable<NotificationCountResponse> {
    return this.api.get<any>(`${this.endpoint}/unread-count`).pipe(
      tap(response => {
        if (response.success) {
          // Handle both formats: response.count (current backend) or response.data.count
          const count = response.count ?? response.data?.count ?? 0;
          this.unreadCount.set(count);
        }
      })
    );
  }

  markAsRead(id: string): Observable<any> {
    return this.api.put(`${this.endpoint}/${id}/mark-read`, {}).pipe(
      tap(() => {
        this.unreadCount.update(count => Math.max(0, count - 1));
      })
    );
  }

  markAllAsRead(): Observable<any> {
    return this.api.put(`${this.endpoint}/mark-all-read`, {}).pipe(
      tap(() => {
        this.unreadCount.set(0);
      })
    );
  }

  delete(id: string): Observable<any> {
    return this.api.delete(`${this.endpoint}/${id}`);
  }

  // Start polling for unread count every 30 seconds
  startPolling(): Observable<any> {
    return interval(30000).pipe(
      startWith(0),
      switchMap(() => this.getUnreadCount().pipe(
        catchError(() => of({ success: false, count: 0 }))
      ))
    );
  }
}
