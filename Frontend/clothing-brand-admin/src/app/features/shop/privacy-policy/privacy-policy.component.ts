import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from '../../../core/services/theme.service';
import { StoreInfo } from '../../../core/models/brand-settings.model';
import { PolicyShellComponent } from '../policy-shell/policy-shell.component';

/**
 * Public Privacy Policy page. Content is intentionally inline rather than
 * sourced from the database for now — it's standard boilerplate that Razorpay
 * KYC reviewers expect to see verbatim, with brand-specific bits pulled from
 * ThemeService (brand name, support email, store address).
 *
 * If you later need this to be admin-editable, mirror the pattern in
 * return-policy.component.ts: add `privacyPolicyContent` to BrandSettings and
 * render storeInfo()?.privacyPolicyContent here when present.
 */
@Component({
  selector: 'app-privacy-policy',
  standalone: true,
  imports: [CommonModule, PolicyShellComponent],
  template: `
    <app-policy-shell
      badge="Your Privacy"
      title="Privacy Policy"
      subtitle="How we collect, use, and protect your personal information.">

      <p>
        This Privacy Policy explains how <strong>{{ brandName() }}</strong>
        ("we", "us", "our") collects and processes your personal information when
        you visit our website, place an order, or interact with us in any way.
        We are committed to protecting your privacy and complying with applicable
        data-protection laws in India, including the Information Technology Act, 2000
        and the Digital Personal Data Protection Act, 2023.
      </p>

      <h2>1. Information we collect</h2>
      <p>We collect the following categories of personal information:</p>
      <ul>
        <li><strong>Identity &amp; contact:</strong> name, email, phone number, billing &amp; shipping address.</li>
        <li><strong>Order &amp; transaction:</strong> items purchased, order history, payment confirmation IDs. We do <em>not</em> store full card numbers or CVVs — those are handled directly by our payment gateway.</li>
        <li><strong>Account:</strong> the email and password (hashed) you use to log in.</li>
        <li><strong>Technical:</strong> IP address, browser type, device, pages visited, referring URL — collected via cookies and standard server logs.</li>
        <li><strong>Communications:</strong> messages you send via our contact form, chat widget, or email.</li>
      </ul>

      <h2>2. How we use your information</h2>
      <ul>
        <li>To process and fulfil your orders (including sharing shipping address with our courier partner).</li>
        <li>To send order updates, delivery notifications, and customer-service replies.</li>
        <li>To verify your identity and prevent fraud.</li>
        <li>To improve our website, products, and customer experience.</li>
        <li>To comply with legal obligations (GST records, tax filings, law-enforcement requests where required).</li>
        <li>If you opt in: to send promotional emails. You can unsubscribe at any time.</li>
      </ul>

      <h2>3. Who we share your information with</h2>
      <p>
        We do not sell your personal data. We share information only with the
        partners necessary to operate our store:
      </p>
      <ul>
        <li><strong>Payment processors</strong> — Razorpay, who handle card / UPI / netbanking payments. They receive only the amount, customer name, email, phone, and order reference.</li>
        <li><strong>Courier &amp; logistics partners</strong> — to deliver your order.</li>
        <li><strong>Email service providers</strong> — to send transactional emails (order confirmations, shipping updates).</li>
        <li><strong>Government authorities</strong> — only when legally required (e.g., GST audit, court order).</li>
      </ul>

      <h2>4. Cookies</h2>
      <p>
        We use cookies and similar technologies to keep you logged in, remember
        items in your cart, and understand how visitors use our site. You can
        disable cookies in your browser settings, but parts of the site (cart,
        checkout, account) will not work without them.
      </p>

      <h2>5. Data retention</h2>
      <p>
        We keep your account and order information for as long as you have an
        account with us, and for the periods required by Indian tax and accounting
        law after that (typically 8 years for GST records). You can request
        deletion of your account at any time — we will remove personal data
        except records we are legally obliged to retain.
      </p>

      <h2>6. Data security</h2>
      <p>
        We protect your data with industry-standard safeguards: HTTPS encryption
        in transit, password hashing with bcrypt, encrypted storage of payment-
        gateway credentials, and role-based access controls in our admin systems.
        No method of transmission over the internet is 100% secure, but we treat
        any suspected breach with the utmost seriousness and will notify affected
        users in line with applicable law.
      </p>

      <h2>7. Your rights</h2>
      <p>You have the right to:</p>
      <ul>
        <li>Access the personal data we hold about you.</li>
        <li>Correct inaccurate or incomplete data.</li>
        <li>Request deletion of your data (subject to legal retention periods).</li>
        <li>Withdraw consent for marketing communications at any time.</li>
        <li>Lodge a complaint with the relevant data-protection authority.</li>
      </ul>
      <p>
        To exercise any of these rights, contact us at
        <a [href]="'mailto:' + supportEmail()">{{ supportEmail() }}</a>.
      </p>

      <h2>8. Children</h2>
      <p>
        Our store is not directed at children under 18. We do not knowingly
        collect personal information from anyone under 18. If you believe a
        minor has provided us with personal data, please contact us and we will
        delete it.
      </p>

      <h2>9. Changes to this policy</h2>
      <p>
        We may update this Privacy Policy from time to time. The "Last updated"
        date at the bottom reflects the most recent version. Significant changes
        will be communicated by email to registered customers.
      </p>

      <h2>10. Contact</h2>
      <div class="policy-note go-heritage-border">
        <p>
          Questions about this policy or about your personal data?
          Email <a [href]="'mailto:' + supportEmail()">{{ supportEmail() }}</a>
          @if (supportPhone()) {
            or call <a [href]="'tel:' + supportPhone()">{{ supportPhone() }}</a>.
          }
        </p>
        @if (storeAddress()) {
          <p><strong>Registered office:</strong> {{ storeAddress() }}</p>
        }
      </div>
    </app-policy-shell>
  `
})
export class PrivacyPolicyComponent implements OnInit {
  private themeService = inject(ThemeService);
  private storeInfo = signal<StoreInfo | null>(null);

  brandName = () => this.themeService.getBrandName();
  supportEmail = () => this.storeInfo()?.supportEmail || 'support@example.com';
  supportPhone = () => this.storeInfo()?.supportPhone || '';
  storeAddress = () => this.storeInfo()?.storeAddress || '';

  ngOnInit(): void {
    this.themeService.getStoreInfo().subscribe(info => this.storeInfo.set(info));
  }
}
