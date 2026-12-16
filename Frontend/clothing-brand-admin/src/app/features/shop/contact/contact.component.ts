import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ContactService } from '../../../core/services/contact.service';
import { StorefrontService } from '../../../core/services/storefront.service';
import { ThemeService } from '../../../core/services/theme.service';
import { RupeePipe } from '../../../shared/shop/rupee.pipe';
import { paragraphs } from '../../../shared/shop/shop-copy';

@Component({
  selector: 'app-contact',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.visibility]': "storefront.ready() ? null : 'hidden'" },
  imports: [FormsModule, RouterLink, RupeePipe],
  template: `
    <div class="sh-wrap sh-page">
      <h1 class="sh-h1">{{ text().title }}</h1>
      @if (text().intro) { <p class="sh-lead">{{ text().intro }}</p> }

      <div class="cols">
        <div class="sh-panel">
          @if (sent()) {
            <div class="sent" role="status"><i class="bi bi-check-circle-fill" aria-hidden="true"></i><h2 class="sh-h2">Your message is with us</h2><p>We will reply to {{ sentTo }}.</p><button type="button" class="sh-btn sh-btn--line" (click)="sent.set(false)">Send another</button></div>
          } @else {
            <form #f="ngForm" class="sh-form" novalidate (ngSubmit)="send(f)">
              <div class="sh-form__row">
                <div class="sh-field"><label for="c-name">Name</label><input id="c-name" name="name" class="sh-input" [(ngModel)]="form.name" required autocomplete="name" #name="ngModel">@if (name.invalid && name.touched) { <span class="sh-error">Enter your name</span> }</div>
                <div class="sh-field"><label for="c-email">Email</label><input id="c-email" name="email" type="email" class="sh-input" [(ngModel)]="form.email" required email autocomplete="email" #mail="ngModel">@if (mail.invalid && mail.touched) { <span class="sh-error">Enter an email like name&#64;example.com</span> }</div>
              </div>
              <div class="sh-form__row">
                <div class="sh-field"><label for="c-phone">Phone <small>(optional)</small></label><input id="c-phone" name="phone" type="tel" class="sh-input" [(ngModel)]="form.phone" autocomplete="tel"></div>
                <div class="sh-field"><label for="c-about">What is it about?</label>
                  <select id="c-about" name="subject" class="sh-input" [(ngModel)]="form.subject" required #about="ngModel">
                    <option value="" disabled>Choose one</option><option value="order">An order</option><option value="return">A return</option><option value="product">A product</option><option value="general">A general question</option><option value="feedback">Feedback</option><option value="other">Something else</option>
                  </select>@if (about.invalid && about.touched) { <span class="sh-error">Choose one</span> }
                </div>
              </div>
              <div class="sh-field"><label for="c-text">Message</label><textarea id="c-text" name="message" class="sh-input" rows="5" [(ngModel)]="form.message" required minlength="10" #text="ngModel"></textarea>@if (text.invalid && text.touched) { <span class="sh-error">Tell us a little more, at least 10 characters</span> }</div>
              @if (problem()) { <p class="sh-note sh-note--bad" role="alert"><i class="bi bi-exclamation-circle" aria-hidden="true"></i><span>{{ problem() }}</span></p> }
              <button type="submit" class="sh-btn sh-btn--lg" [disabled]="busy()">@if (busy()) { <span class="sh-spin"></span> } Send message</button>
            </form>
          }
        </div>

        <aside class="direct">
          @if (info()?.supportPhone; as phone) { <a class="tint-almond" [href]="'tel:' + phone"><i class="bi bi-telephone" aria-hidden="true"></i><span><strong>Call</strong>{{ phone }}</span></a> }
          @if (whatsapp(); as link) { <a class="tint-pistachio" [href]="link" target="_blank" rel="noopener"><i class="bi bi-whatsapp" aria-hidden="true"></i><span><strong>WhatsApp</strong>Message us</span></a> }
          @if (info()?.supportEmail; as email) { <a class="tint-raisin" [href]="'mailto:' + email"><i class="bi bi-envelope" aria-hidden="true"></i><span><strong>Email</strong>{{ email }}</span></a> }
          @if (info()?.storeAddress; as address) { <a class="tint-walnut" [href]="'https://www.google.com/maps/search/?api=1&query=' + encode(address)" target="_blank" rel="noopener"><i class="bi bi-geo-alt" aria-hidden="true"></i><span><strong>Visit</strong>{{ address }}</span></a> }
          <a class="tint-mix" routerLink="/shop/track-order"><i class="bi bi-truck" aria-hidden="true"></i><span><strong>Track an order</strong>See where it is right now</span></a>
          @if (own()) { <div class="own" [innerHTML]="own()"></div> }
        </aside>
      </div>

      @if (text().showFaqs && (text().autoFaqs || text().faqs.length)) {
      <section class="sh-section faq" aria-labelledby="faq-title">
        <h2 id="faq-title" class="sh-h2">Before you write</h2>
        <div>
          @for (f of text().faqs; track $index) { <details class="sh-acc"><summary>{{ f.question }}</summary><div><p>{{ f.answer }}</p></div></details> }
          @if (text().autoFaqs) {
          @if (theme.theme(); as t) {
            <details class="sh-acc"><summary>What does delivery cost?</summary><div><p>{{ t.shippingCharge | rupee }} anywhere in India@if (t.freeShippingThreshold) {, and nothing on orders over {{ t.freeShippingThreshold | rupee }}}. <a class="sh-link" routerLink="/shop/shipping-policy">How long it takes</a></p></div></details>
            <details class="sh-acc"><summary>Can I return something?</summary><div><p>@if (t.enableReturns) { Yes, within {{ t.returnWindowDays }} days of delivery. Open the order in your account, or on the tracking page, and choose what to send back. } @else { If it arrived damaged or is not what you ordered, write to us with the order number. } <a class="sh-link" routerLink="/shop/return-policy">Return policy</a></p></div></details>
            @if (t.allowCod !== false) { <details class="sh-acc"><summary>Can I pay in cash?</summary><div><p>Yes. Choose cash on delivery at checkout.</p></div></details> }
          }
          <details class="sh-acc"><summary>How do I follow my order?</summary><div><p>Use the order number from your confirmation on the <a class="sh-link" routerLink="/shop/track-order">tracking page</a>, or sign in and open My orders.</p></div></details>
          <details class="sh-acc"><summary>Do you deliver outside India?</summary><div><p>Not at the moment.</p></div></details>
          }
        </div>
      </section>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .cols { display: grid; gap: 1rem; margin-top: clamp(1.5rem, 4vw, 2.5rem); align-items: start; }
    .direct { display: grid; gap: 0.75rem; }
    .direct a { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 1.1rem; min-height: 84px; padding: 1rem 1.35rem; border-radius: 22px; background: var(--tint); color: var(--tint-ink); line-height: 1.35; overflow-wrap: anywhere; transition: transform 0.25s var(--sh-ease); }
    .direct a:hover { transform: translateX(4px); }
    .direct i { font-size: 1.5rem; line-height: 1; }
    .direct strong { display: block; font-family: var(--sh-display); line-height: 1; font-size: 1.8rem; font-weight: 850; letter-spacing: -0.005em; }
    .own { padding: 1rem 0.25rem; color: var(--sh-ink-2); }
    .sent { display: grid; justify-items: center; gap: 0.9rem; padding: 2.5rem 1rem; text-align: center; }
    .sent > i { font-size: 3rem; line-height: 1; color: var(--sh-ok); }
    .sent p { overflow-wrap: anywhere; }
    .faq { display: grid; gap: 1.5rem; }
    @media (min-width: 960px) { .cols { grid-template-columns: minmax(0, 1fr) 380px; gap: 2rem; } .faq { grid-template-columns: 1fr 1.8fr; gap: 4rem; } }
  `,
})
export class ContactComponent {
  protected readonly theme = inject(ThemeService);
  private readonly api = inject(ContactService);
  private readonly auth = inject(AuthService);

  protected readonly storefront = inject(StorefrontService);
  protected readonly text = computed(() => this.storefront.content().contact);
  protected readonly info = this.theme.storeInfo;
  protected readonly own = computed(() => paragraphs(this.info()?.contactContent));
  protected readonly whatsapp = computed(() => (this.info() ? this.theme.getWhatsappLink() : null));
  protected readonly encode = encodeURIComponent;

  protected form = this.blank();
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected sentTo = '';

  private blank() {
    const u = this.auth.user();
    return { name: u ? `${u.firstName} ${u.lastName}`.trim() : '', email: u?.email ?? '', phone: '', subject: '', message: '' };
  }

  protected send(f: NgForm): void {
    if (f.invalid) return f.control.markAllAsTouched();
    this.busy.set(true);
    this.problem.set(null);
    const { name, email, phone, subject, message } = this.form;
    this.api.submit({ name: name.trim(), email: email.trim(), phone: phone.trim() || undefined, subject, message: message.trim() }).subscribe({
      next: () => {
        this.busy.set(false);
        this.sentTo = email.trim();
        this.form = this.blank();
        this.sent.set(true);
      },
      error: (e) => {
        this.busy.set(false);
        this.problem.set(e?.error?.message || 'Your message was not sent. Please try again in a moment.');
      },
    });
  }
}
