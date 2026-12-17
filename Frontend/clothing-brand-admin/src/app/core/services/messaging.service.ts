import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models';
import { SuperAdminService } from './super-admin.service';

export type MessageChannel = 'whatsapp' | 'sms';

export interface MessagingSettings {
  whatsAppEnabled: boolean;
  whatsAppProvider: 'Meta' | 'Twilio';
  smsEnabled: boolean;
  smsProvider: 'Msg91' | 'Twilio';
  ownerNumbers: string;
  countryCode: string;
  metaPhoneNumberId?: string | null;
  twilioAccountSid?: string | null;
  twilioWhatsAppFrom?: string | null;
  twilioSmsFrom?: string | null;
  /** Keys are never sent to the browser, only whether one is saved. */
  hasMetaAccessToken: boolean;
  hasTwilioAuthToken: boolean;
  hasMsg91AuthKey: boolean;
}

/** New keys to save. An empty one keeps what is saved. */
export interface MessagingKeys { metaAccessToken: string; twilioAuthToken: string; msg91AuthKey: string }

export interface MessageTemplate {
  event: string;
  audience: 'customer' | 'owner';
  text: string;
  whatsAppOn: boolean;
  smsOn: boolean;
  whatsAppTemplate: string;
  whatsAppLanguage: string;
  smsTemplateId: string;
}

export interface MessageLog {
  id: string;
  orderNumber?: string;
  event: string;
  audience: 'customer' | 'owner';
  channel: MessageChannel;
  recipient: string;
  text: string;
  status: 'Queued' | 'Sending' | 'Sent' | 'Failed';
  provider?: string;
  error?: string;
  attempts: number;
  createdAt: string;
  sentAt?: string;
}
export interface MessageLogPage { items: MessageLog[]; total: number; sent24h: number; failed24h: number; waiting: number }

/** WhatsApp and SMS order updates, set up by the Super Admin. */
@Injectable({ providedIn: 'root' })
export class MessagingService {
  private readonly http = inject(HttpClient);
  private readonly superAdmin = inject(SuperAdminService);
  private readonly url = `${environment.apiUrl}/messaging`;

  private get options() { return { headers: { Authorization: `Bearer ${this.superAdmin.getToken() || ''}` } }; }

  load(): Observable<{ settings: MessagingSettings; templates: MessageTemplate[] }> {
    return this.http.get<ApiResponse<{ settings: MessagingSettings; templates: MessageTemplate[] }>>(this.url, this.options).pipe(map((r) => r.data!));
  }
  saveSettings(settings: MessagingSettings & MessagingKeys): Observable<unknown> { return this.http.put(`${this.url}/settings`, settings, this.options); }
  saveTemplate(template: MessageTemplate): Observable<unknown> { return this.http.put(`${this.url}/templates`, template, this.options); }
  test(body: { channel: MessageChannel; event: string; audience: string; phone: string }): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(`${this.url}/test`, body, this.options);
  }
  logs(status: string, search: string, page: number, pageSize: number): Observable<MessageLogPage> {
    return this.http.get<ApiResponse<MessageLogPage>>(`${this.url}/logs`, { ...this.options, params: { status, search, page, pageSize } }).pipe(map((r) => r.data!));
  }
  sendAgain(id: string): Observable<unknown> { return this.http.post(`${this.url}/logs/${id}/send-again`, {}, this.options); }

  /** Public: how customers hear about a new order. Off when it cannot be told. */
  status(): Observable<{ whatsApp: boolean; sms: boolean }> {
    return this.http.get<ApiResponse<{ whatsApp: boolean; sms: boolean }>>(`${this.url}/status`).pipe(map((r) => r.data!), catchError(() => of({ whatsApp: false, sms: false })));
  }
}
