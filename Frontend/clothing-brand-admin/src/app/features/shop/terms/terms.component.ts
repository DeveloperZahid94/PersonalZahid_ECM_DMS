import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from '../../../core/services/theme.service';
import { StoreInfo } from '../../../core/models/brand-settings.model';
import { PolicyShellComponent } from '../policy-shell/policy-shell.component';

/**
 * Public Terms & Conditions page. Boilerplate appropriate for an Indian
 * e-commerce site selling clothing — references our return / shipping /
 * privacy policies elsewhere on the site rather than re-stating them here.
 */
@Component({
  selector: 'app-terms',
  standalone: true,
  imports: [CommonModule, PolicyShellComponent],
  template: `
    <app-policy-shell
      badge="Legal"
      title="Terms &amp; Conditions"
      subtitle="The rules of the road for using {{ brandName() }}.">

      <p>
        Welcome to <strong>{{ brandName() }}</strong>. By accessing this website
        or placing an order with us, you agree to be bound by these Terms and
        Conditions. Please read them carefully. If you do not accept these terms,
        please do not use the site.
      </p>

      <h2>1. Definitions</h2>
      <p>
        "We", "us", and "our" refer to {{ brandName() }}.
        "You" and "your" refer to the user or visitor of our website.
        "Goods" refers to the products listed for sale on our site.
      </p>

      <h2>2. Eligibility</h2>
      <p>
        You must be at least 18 years old (or have a parent / legal guardian's
        consent) to make a purchase. By placing an order you confirm that all
        information you provide is accurate and that you are authorised to use
        the payment method offered.
      </p>

      <h2>3. Account registration</h2>
      <ul>
        <li>You are responsible for maintaining the confidentiality of your account credentials.</li>
        <li>You are responsible for all activity that occurs under your account.</li>
        <li>Notify us immediately of any unauthorised use via <a [href]="'mailto:' + supportEmail()">{{ supportEmail() }}</a>.</li>
        <li>We reserve the right to suspend or terminate accounts that breach these terms.</li>
      </ul>

      <h2>4. Products, pricing &amp; availability</h2>
      <ul>
        <li>All prices are listed in Indian Rupees (₹) and are inclusive of applicable GST unless stated otherwise.</li>
        <li>We strive to ensure product descriptions, images, and prices are accurate, but errors do occasionally occur. If we discover an error after you have placed an order, we will contact you and offer the option of re-confirming the order at the correct price or cancelling it for a full refund.</li>
        <li>Product colours may vary slightly from the image you see on screen due to monitor settings.</li>
        <li>All products are subject to availability. We may discontinue or limit the quantity of any product at any time.</li>
      </ul>

      <h2>5. Orders &amp; payment</h2>
      <ul>
        <li>Placing an order constitutes an offer to buy. The contract is formed only when we send an order confirmation email.</li>
        <li>We reserve the right to refuse or cancel any order at our discretion — for example, in cases of suspected fraud, pricing errors, or stock unavailability. Any payment captured will be refunded in full.</li>
        <li>Payments are processed by our payment-gateway partner. We do not store full card details on our servers.</li>
        <li>You agree that the information you provide for billing is true, accurate, and complete.</li>
      </ul>

      <h2>6. Shipping &amp; delivery</h2>
      <p>
        Please refer to our <a routerLink="/shop/shipping-policy">Shipping Policy</a> for
        delivery timeframes, areas served, and shipping charges.
      </p>

      <h2>7. Returns, exchanges &amp; refunds</h2>
      <p>
        Please refer to our <a routerLink="/shop/return-policy">Return &amp; Refund Policy</a>
        for full details on eligibility, timeframes, and the refund process.
      </p>

      <h2>8. Use of the site</h2>
      <p>You agree NOT to:</p>
      <ul>
        <li>Use the site for any unlawful purpose or in any way that violates these terms.</li>
        <li>Attempt to gain unauthorised access to any part of the site, the servers, or any connected systems.</li>
        <li>Use any robot, scraper, or other automated means to access the site without our express written consent.</li>
        <li>Post or transmit any content that is unlawful, harmful, threatening, defamatory, or infringes the rights of others.</li>
        <li>Resell, sublicense, or commercially exploit the site or its content.</li>
      </ul>

      <h2>9. Intellectual property</h2>
      <p>
        All content on this site — including the brand name, logo, product
        designs, photographs, descriptions, and code — is owned by
        {{ brandName() }} or our licensors and is protected by Indian and
        international intellectual-property law. You may not copy, reproduce,
        distribute, or create derivative works from any part of the site without
        our prior written consent.
      </p>

      <h2>10. Disclaimer of warranties</h2>
      <p>
        The site and its content are provided on an "as is" and "as available"
        basis. To the fullest extent permitted by law, we disclaim all warranties,
        express or implied, including (but not limited to) the implied warranties
        of merchantability and fitness for a particular purpose.
      </p>

      <h2>11. Limitation of liability</h2>
      <p>
        Except as required by applicable law, in no event will
        {{ brandName() }} or its directors, employees, or affiliates be liable
        for any indirect, incidental, special, or consequential damages arising
        out of or in connection with your use of the site or any product
        purchased through it. Our total liability for any direct claim shall not
        exceed the amount you paid for the product giving rise to the claim.
      </p>

      <h2>12. Indemnity</h2>
      <p>
        You agree to indemnify and hold harmless {{ brandName() }} from any claim,
        loss, or expense (including reasonable legal fees) arising out of your
        breach of these terms or your violation of any law or third-party right.
      </p>

      <h2>13. Privacy</h2>
      <p>
        Your use of the site is also governed by our
        <a routerLink="/shop/privacy-policy">Privacy Policy</a>, which forms part
        of these terms.
      </p>

      <h2>14. Modifications</h2>
      <p>
        We may revise these terms at any time by updating this page. Continued
        use of the site after changes are posted constitutes acceptance of the
        revised terms. We recommend reviewing this page periodically.
      </p>

      <h2>15. Governing law &amp; jurisdiction</h2>
      <p>
        These terms are governed by the laws of India. Any dispute arising out
        of or in connection with these terms or your use of the site shall be
        subject to the exclusive jurisdiction of the courts of India.
      </p>

      <h2>16. Contact us</h2>
      <div class="policy-note go-heritage-border">
        <p>
          For any questions about these Terms and Conditions, email
          <a [href]="'mailto:' + supportEmail()">{{ supportEmail() }}</a>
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
export class TermsComponent implements OnInit {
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
