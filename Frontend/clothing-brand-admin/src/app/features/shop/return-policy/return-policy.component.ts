import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ThemeService } from '../../../core/services/theme.service';
import { paragraphs } from '../../../shared/shop/shop-copy';
import { PolicyShellComponent } from '../policy-shell/policy-shell.component';

/**
 * Return policy. The text comes from Brand Settings (Settings, Policies). Until it
 * is written there, a short default built from the store's return settings is shown.
 */
@Component({
  selector: 'app-return-policy',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PolicyShellComponent],
  template: `
    <app-policy-shell title="Returns and refunds" subtitle="What to do when something is not right." lastUpdated="">
      @if (loading()) {
        <div class="sh-stack"><div class="sh-skel" style="height: 1.2rem"></div><div class="sh-skel" style="height: 1.2rem"></div><div class="sh-skel" style="height: 1.2rem; width: 60%"></div></div>
      } @else if (own()) {
        <div [innerHTML]="own()"></div>
      } @else {
        @if (theme()?.enableReturns) {
          <p>You can ask for a return within <strong>{{ theme()?.returnWindowDays }} days of delivery</strong>. Open the order in your account, or find it on the order tracking page, and choose what you would like to send back.</p>
        } @else {
          <p>If something arrived damaged, or is not what you ordered, contact us with your order number and we will put it right.</p>
        }
        <p>Packs should be unopened and in their original packaging, unless they arrived damaged or were not what you ordered.</p>
        <p>Once we have checked a return, the refund goes back to the way you paid, usually within 5 to 7 business days.</p>
      }
    </app-policy-shell>
  `,
})
export class ReturnPolicyComponent implements OnInit {
  private readonly themeService = inject(ThemeService);
  protected readonly theme = this.themeService.theme;
  protected readonly loading = signal(true);
  protected readonly own = computed(() => paragraphs(this.themeService.storeInfo()?.returnPolicyContent));

  ngOnInit(): void {
    this.themeService.getStoreInfo().subscribe(() => this.loading.set(false));
  }
}
