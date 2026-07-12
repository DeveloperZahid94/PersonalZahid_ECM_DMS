import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ContactMessage,
  ContactMessageList,
  ContactMessageSubmit
} from '../models/contact-message.model';

interface ApiResponse<T> { success: boolean; message?: string; data?: T; }

@Injectable({ providedIn: 'root' })
export class ContactService {
  private http = inject(HttpClient);
  private apiUrl = environment.apiUrl;

  /** Public — anonymous customer submits the Send Us a Message form. */
  submit(payload: ContactMessageSubmit): Observable<void> {
    return this.http
      .post<ApiResponse<unknown>>(`${this.apiUrl}/contact`, payload)
      .pipe(map(() => undefined));
  }

  /**
   * Admin — paginated inbox. `search` is a case-insensitive match against
   * name / email / subject / message; empty string fetches the full inbox.
   */
  list(page = 1, pageSize = 20, unreadOnly = false, search = ''): Observable<ContactMessageList> {
    const params: Record<string, string | number | boolean> = { page, pageSize, unreadOnly };
    const trimmed = search.trim();
    if (trimmed) params['search'] = trimmed;

    return this.http
      .get<ApiResponse<ContactMessageList>>(`${this.apiUrl}/contact/messages`, { params })
      .pipe(map(r => r.data ?? { items: [], totalCount: 0, unreadCount: 0, page, pageSize }));
  }

  getById(id: string): Observable<ContactMessage | null> {
    return this.http
      .get<ApiResponse<ContactMessage>>(`${this.apiUrl}/contact/messages/${id}`)
      .pipe(map(r => r.data ?? null));
  }

  setRead(id: string, isRead: boolean): Observable<void> {
    return this.http
      .post<ApiResponse<unknown>>(`${this.apiUrl}/contact/messages/${id}/read`, { isRead })
      .pipe(map(() => undefined));
  }

  delete(id: string): Observable<void> {
    return this.http
      .delete<ApiResponse<unknown>>(`${this.apiUrl}/contact/messages/${id}`)
      .pipe(map(() => undefined));
  }

  /**
   * Sends an admin reply through the server's email service. Returns the
   * updated contact message (with replyText / repliedAt set) on success.
   */
  sendReply(id: string, message: string): Observable<ContactMessage> {
    return this.http
      .post<ApiResponse<ContactMessage>>(`${this.apiUrl}/contact/messages/${id}/reply`, { message })
      .pipe(map(r => {
        if (!r.success || !r.data) {
          throw new Error(r.message || 'Failed to send reply');
        }
        return r.data;
      }));
  }
}
