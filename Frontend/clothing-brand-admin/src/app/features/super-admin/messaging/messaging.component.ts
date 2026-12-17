import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageChannel, MessageLogPage, MessageTemplate, MessagingKeys, MessagingService, MessagingSettings } from '../../../core/services/messaging.service';

const NAMES: Record<string, { name: string; when: string }> = {
  order_placed: { name: 'New order', when: 'As soon as an order is placed' },
  order_confirmed: { name: 'Order confirmed', when: 'When you confirm the order' },
  order_shipped: { name: 'On its way', when: 'When the order is shipped' },
  out_for_delivery: { name: 'Out for delivery', when: 'When the delivery agent sets out' },
  order_delivered: { name: 'Delivered', when: 'When the order is delivered' },
  order_cancelled: { name: 'Cancelled', when: 'When the order is cancelled' },
  return_requested: { name: 'Return requested', when: 'When a customer asks to return something' },
};

/** What can be filled in, with an example for the preview. */
const BLANKS = [
  { key: 'customer', name: 'Customer', example: 'Ayesha' },
  { key: 'order', name: 'Order number', example: 'ORD-1001' },
  { key: 'amount', name: 'Amount', example: 'Rs. 1,250' },
  { key: 'brand', name: 'Shop name', example: 'Crimson-N-Nuts' },
  { key: 'items', name: 'Items', example: 'Almonds 500g x 1, Honey 250g x 2' },
  { key: 'payment', name: 'Payment', example: 'Cash on delivery' },
  { key: 'phone', name: 'Customer phone', example: '9876543210' },
  { key: 'city', name: 'City', example: 'Srinagar' },
];
const BLANK = /\{\{\s*([a-zA-Z_]+)\s*\}\}/g;
const PAGE_SIZE = 25;

@Component({
  selector: 'app-messaging',
  imports: [DatePipe, FormsModule, NgTemplateOutlet, RouterLink],
  templateUrl: './messaging.component.html',
  styleUrl: './messaging.component.scss',
})
export class MessagingComponent implements OnInit {
  private readonly api = inject(MessagingService);
  private readonly editor = viewChild<ElementRef<HTMLElement>>('editor');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  protected readonly blanks = BLANKS;
  protected readonly tab = signal<'setup' | 'messages' | 'history'>('setup');
  protected readonly loading = signal(true);
  protected readonly failed = signal('');
  protected readonly busy = signal('');
  protected readonly note = signal<{ ok: boolean; text: string } | null>(null);

  protected readonly s = signal<MessagingSettings | null>(null);
  protected keys: MessagingKeys = { metaAccessToken: '', twilioAuthToken: '', msg91AuthKey: '' };

  protected readonly templates = signal<MessageTemplate[]>([]);
  private readonly chosen = signal('order_placed/customer');
  /** The message being edited: a copy, so the list changes only once it is saved. */
  protected readonly t = signal<MessageTemplate | null>(null);
  protected readonly groups = computed(() => [
    { title: 'To the customer', items: this.templates().filter((x) => x.audience === 'customer') },
    { title: 'To you, the owner', items: this.templates().filter((x) => x.audience === 'owner') },
  ]);
  protected readonly unsaved = computed(() => {
    const now = this.t();
    return !!now && JSON.stringify(now) !== JSON.stringify(this.templates().find((x) => this.id(x) === this.id(now)));
  });
  protected readonly preview = computed(() => (this.t()?.text ?? '').replace(BLANK, (all, key) => BLANKS.find((b) => b.key === key)?.example ?? all));
  /** The same text the way the provider wants it registered. */
  protected readonly forWhatsApp = computed(() => this.numbered((n) => `{{${n}}}`));
  protected readonly forSms = computed(() => this.numbered((n) => `##VAR${n}##`));

  protected readonly log = signal<MessageLogPage | null>(null);
  protected status = '';
  protected search = '';
  protected readonly page = signal(1);
  protected readonly pages = computed(() => Math.max(1, Math.ceil((this.log()?.total ?? 0) / PAGE_SIZE)));
  protected testPhone = '';

  ngOnInit(): void { this.load(); }

  protected load(): void {
    this.loading.set(true);
    this.failed.set('');
    this.api.load().subscribe({
      next: ({ settings, templates }) => {
        this.s.set(settings);
        this.templates.set(templates);
        this.pick(templates.find((x) => this.id(x) === this.chosen()) ?? templates[0]);
        this.loading.set(false);
      },
      error: (e) => { this.failed.set(this.reason(e, 'This page did not load. If you have just updated the software, restart the API and try again.')); this.loading.set(false); },
    });
  }

  protected go(tab: 'setup' | 'messages' | 'history'): void {
    this.tab.set(tab);
    this.note.set(null);
    if (tab === 'history') this.loadLog(1);
  }

  // ---- Setup -------------------------------------------------------------------
  protected set(part: Partial<MessagingSettings>): void { this.s.update((s) => s && { ...s, ...part }); this.note.set(null); }

  protected saveSettings(): void {
    const s = this.s();
    if (!s) return;
    this.run('settings', this.api.saveSettings({ ...s, ...this.keys }), 'Saved.', () => {
      this.s.update((x) => x && { ...x, hasMetaAccessToken: x.hasMetaAccessToken || !!this.keys.metaAccessToken.trim(), hasTwilioAuthToken: x.hasTwilioAuthToken || !!this.keys.twilioAuthToken.trim(), hasMsg91AuthKey: x.hasMsg91AuthKey || !!this.keys.msg91AuthKey.trim() });
      this.keys = { metaAccessToken: '', twilioAuthToken: '', msg91AuthKey: '' };
    });
  }

  // ---- Messages ------------------------------------------------------------------
  protected id(x: { event: string; audience: string }): string { return `${x.event}/${x.audience}`; }
  protected nameOf(event: string): string { return NAMES[event]?.name ?? event; }
  protected whenOf(event: string): string { return NAMES[event]?.when ?? ''; }

  protected pick(x: MessageTemplate): void {
    this.chosen.set(this.id(x));
    this.t.set({ ...x });
    this.note.set(null);
  }
  /** On a narrow screen the editor is below the list, so go there. */
  protected show(): void {
    if (matchMedia('(max-width: 999.98px)').matches) setTimeout(() => this.editor()?.nativeElement.scrollIntoView({ block: 'start' }));
  }
  protected edit(part: Partial<MessageTemplate>): void { this.t.update((t) => t && { ...t, ...part }); this.note.set(null); }

  /** What stops this message from going out, or ''. */
  protected lacks(x: MessageTemplate): string {
    const s = this.s();
    if (!s) return '';
    const need: string[] = [];
    if (s.whatsAppEnabled && x.whatsAppOn && !x.whatsAppTemplate.trim()) need.push('WhatsApp');
    if (s.smsEnabled && x.smsOn && s.smsProvider === 'Msg91' && !x.smsTemplateId.trim()) need.push('SMS');
    return need.length ? `Needs its ${need.join(' and ')} template` : '';
  }

  protected insert(key: string): void {
    const el = this.box()?.nativeElement;
    const text = this.t()?.text ?? '';
    const at = el?.selectionStart ?? text.length;
    const blank = `{{${key}}}`;
    this.edit({ text: text.slice(0, at) + blank + text.slice(el?.selectionEnd ?? at) });
    setTimeout(() => { el?.focus(); el?.setSelectionRange(at + blank.length, at + blank.length); });
  }

  protected saveTemplate(): void {
    const t = this.t();
    if (!t) return;
    this.run('template', this.api.saveTemplate(t), 'Saved.', () => this.templates.update((all) => all.map((x) => (this.id(x) === this.id(t) ? { ...t } : x))));
  }

  protected test(channel: MessageChannel): void {
    const t = this.t();
    if (!t) return;
    this.busy.set(channel);
    this.note.set(null);
    this.api.test({ channel, event: t.event, audience: t.audience, phone: this.testPhone }).subscribe({
      next: (r) => { this.busy.set(''); this.note.set({ ok: r.success, text: r.message }); },
      error: (e) => { this.busy.set(''); this.note.set({ ok: false, text: this.reason(e, 'The test was not sent.') }); },
    });
  }

  protected copy(text: string): void {
    navigator.clipboard.writeText(text).then(() => this.note.set({ ok: true, text: 'Copied.' }), () => this.note.set({ ok: false, text: 'Your browser did not allow copying. Select the text instead.' }));
  }

  private numbered(blank: (n: number) => string): string {
    let n = 0;
    return (this.t()?.text ?? '').replace(BLANK, () => blank(++n));
  }

  // ---- History ---------------------------------------------------------------------
  protected loadLog(page = this.page()): void {
    this.page.set(page);
    this.busy.set('log');
    this.api.logs(this.status, this.search, page, PAGE_SIZE).subscribe({
      next: (l) => { this.log.set(l); this.busy.set(''); },
      error: (e) => { this.busy.set(''); this.note.set({ ok: false, text: this.reason(e, 'The history did not load.') }); },
    });
  }
  protected sendAgain(id: string): void {
    // A moment for the API to send it, so the list shows the outcome.
    this.run(id, this.api.sendAgain(id), 'Sending it again.', () => setTimeout(() => this.loadLog(), 1500));
  }

  // ---- Shared ------------------------------------------------------------------------
  private run(what: string, call: ReturnType<MessagingService['saveTemplate']>, done: string, then: () => void): void {
    this.busy.set(what);
    this.note.set(null);
    call.subscribe({
      next: () => { this.busy.set(''); then(); this.note.set({ ok: true, text: done }); },
      error: (e) => { this.busy.set(''); this.note.set({ ok: false, text: this.reason(e, 'That was not saved. Please try again.') }); },
    });
  }
  private reason(e: { error?: { message?: string } }, otherwise: string): string { return e?.error?.message || otherwise; }
}
