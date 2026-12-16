import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from '../../../core/services/theme.service';
import { StoreInfo } from '../../../core/models/brand-settings.model';
import { RupeePipe } from '../../../shared/shop/rupee.pipe';
import { PolicyShellComponent } from '../policy-shell/policy-shell.component';

/**
 * Public Shipping &amp; Delivery Policy. Razorpay's KYC team specifically
 * checks that this page exists and clearly states delivery timeframes,
 * areas served, and shipping charges. Tweak the timeframes / charges below
 * to match your actual courier setup before going live.
 */
@Component({
  selector: 'app-shipping-policy',
  standalone: true,
  imports: [CommonModule, PolicyShellComponent, RupeePipe],
  template: `
    <app-policy-shell
      title="Shipping &amp; Delivery Policy"
      subtitle="How and when your order will reach you."
      lastUpdated="16 December 2026">

      <p>
        This Shipping &amp; Delivery Policy explains how
        <strong>{{ brandName() }}</strong> processes and delivers orders placed
        through our website. We work with reputable courier partners to make
        sure your order arrives safely and on time.
      </p>

      <h2>1. Areas we ship to</h2>
      <p>
        We currently ship across India to all serviceable PIN codes. You can
        check whether your PIN code is serviceable at checkout — if it's not,
        please contact us at
        <a [href]="'mailto:' + supportEmail()">{{ supportEmail() }}</a>
        and we'll do our best to arrange an alternative.
      </p>

      <h2>2. Order processing time</h2>
      <ul>
        <li><strong>Processing:</strong> Orders are typically processed within 1–2 business days of payment confirmation (Monday–Saturday, excluding public holidays).</li>
        <li><strong>Cut-off:</strong> Orders placed before 2:00 PM IST on a business day are usually processed the same day. Orders placed after the cut-off, on weekends, or on holidays move to the next business day.</li>
        <li>You will receive an email with the tracking number once your order ships.</li>
      </ul>

      <h2>3. Delivery timeframes</h2>
      <p>Once your order is dispatched, estimated delivery times are:</p>
      <ul>
        <li><strong>Metro cities</strong> (Delhi, Mumbai, Bengaluru, Chennai, Hyderabad, Kolkata, Pune, Ahmedabad): 2–4 business days.</li>
        <li><strong>Tier-2 cities &amp; state capitals:</strong> 3–6 business days.</li>
        <li><strong>Tier-3 cities, towns &amp; remote areas:</strong> 5–9 business days.</li>
        <li><strong>Northeastern states, Jammu &amp; Kashmir, Ladakh, Andaman &amp; Nicobar:</strong> 7–12 business days.</li>
      </ul>
      <p>
        These are estimates from our courier partners. Delivery may take longer
        during sales, festivals, weather disruptions, or other circumstances
        outside our control. We will keep you informed if there is a significant
        delay.
      </p>

      <h2>4. Shipping charges</h2>
      <ul>
        @if (theme()?.freeShippingThreshold; as free) {
          <li><strong>Free shipping</strong> on all orders of {{ free | rupee }} or more.</li>
          <li>For smaller orders, a flat shipping fee of {{ theme()!.shippingCharge | rupee }} applies.</li>
        } @else {
          <li>A flat shipping fee of {{ theme()?.shippingCharge | rupee }} applies to every order.</li>
        }
        <li>Shipping charges are calculated and shown at checkout before you complete payment.</li>
        <li>Cash on Delivery may attract a small additional handling charge where applicable.</li>
      </ul>

      <h2>5. Tracking your order</h2>
      <p>
        Once your order is dispatched, you'll receive an email with the courier
        name and tracking number. You can also track your order from your
        account page (or via our
        <a routerLink="/shop/track-order">Track Order</a> page if you checked
        out as a guest).
      </p>

      <h2>6. Failed or undeliverable shipments</h2>
      <p>
        Our courier partners typically make 2–3 delivery attempts. If your
        package can't be delivered (incorrect address, no one available to
        receive, repeated refusal), it will be returned to us. In that case:
      </p>
      <ul>
        <li>For prepaid orders: we will issue a refund minus the shipping cost incurred.</li>
        <li>For COD orders: we may decline future COD orders to the same address.</li>
      </ul>
      <p>
        Please double-check your shipping address and phone number before
        confirming the order.
      </p>

      <h2>7. Damaged or missing items on arrival</h2>
      <p>
        If your package arrives damaged or the contents are missing or
        incorrect, please record a short video / photos at the time of
        unboxing and contact us within
        <strong>48 hours of delivery</strong> at
        <a [href]="'mailto:' + supportEmail()">{{ supportEmail() }}</a>.
        We will arrange a replacement or refund per our
        <a routerLink="/shop/return-policy">Return Policy</a>.
      </p>

      <h2>8. International shipping</h2>
      <p>
        At this time we ship only within India.
      </p>

      <h2>9. Cash on Delivery (COD)</h2>
      <p>
        COD is available on most orders up to a certain value, subject to PIN-
        code serviceability. The exact maximum COD amount is shown at checkout.
        Please keep exact change ready at the time of delivery.
      </p>

      <h2>10. Questions?</h2>
      <div class="policy-note go-heritage-border">
        <p>
          For any shipping-related questions or to follow up on a specific order,
          email <a [href]="'mailto:' + supportEmail()">{{ supportEmail() }}</a>
          @if (supportPhone()) {
            or call <a [href]="'tel:' + supportPhone()">{{ supportPhone() }}</a>.
          }
          We typically respond within a few business hours.
        </p>
      </div>
    </app-policy-shell>
  `
})
export class ShippingPolicyComponent implements OnInit {
  private themeService = inject(ThemeService);
  private storeInfo = signal<StoreInfo | null>(null);

  theme = this.themeService.theme;
  brandName = () => this.themeService.getBrandName();
  supportEmail = () => this.storeInfo()?.supportEmail || 'support@example.com';
  supportPhone = () => this.storeInfo()?.supportPhone || '';

  ngOnInit(): void {
    this.themeService.getStoreInfo().subscribe(info => this.storeInfo.set(info));
  }
}
