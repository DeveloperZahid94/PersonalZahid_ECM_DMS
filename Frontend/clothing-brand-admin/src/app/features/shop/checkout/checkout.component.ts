import { ChangeDetectionStrategy, Component, OnInit, inject, signal, computed, effect } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { map } from 'rxjs';
import { MessagingService } from '../../../core/services/messaging.service';
import { CartService } from '../../../core/services/cart.service';
import { OrderService } from '../../../core/services/order.service';
import { AuthService } from '../../../core/services/auth.service';
import { AdminSkinService } from '../../../core/services/admin-skin.service';
import { ThemeService } from '../../../core/services/theme.service';
import { PaymentService } from '../../../core/services/payment.service';
import { CheckoutRequest, CheckoutAddress, CheckoutItem, GuestCheckoutRequest } from '../../../core/models/order.model';
import { PaymentModalComponent, PaymentData, PaymentResult } from '../../../shared/components/payment-modal/payment-modal.component';
import { EnabledGateway, PaymentProof } from '../../../core/models/payment-gateway.model';
import { environment } from '../../../../environments/environment';
import { PromoBoxComponent } from '../../../shared/shop/promo-box.component';
import { RupeePipe } from '../../../shared/shop/rupee.pipe';
import { tintOf } from '../../../shared/shop/tint';
import { TaxLine, TotalsComponent } from '../../../shared/shop/totals.component';

/** The State dropdown: India's states and union territories, so the GST split matches the store's own state reliably. */
const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

@Component({
  selector: 'app-checkout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule, FormsModule, ReactiveFormsModule, PromoBoxComponent, RupeePipe, TotalsComponent],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.scss',
})
export class CheckoutComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  cartService = inject(CartService);
  private orderService = inject(OrderService);
  private authService = inject(AuthService);
  protected themeService = inject(ThemeService);
  private skin = inject(AdminSkinService);

  private paymentService = inject(PaymentService);

  /** How the shop will message this customer about the order, or '' when it will not. */
  protected readonly updatesBy = toSignal(
    inject(MessagingService).status().pipe(map((s) => [s.whatsApp && 'WhatsApp', s.sms && 'SMS'].filter(Boolean).join(' and '))),
    { initialValue: '' },
  );

  processing = signal(false);

  // Only offer promo entry when the store has promos enabled AND a product in the
  // cart actually has an active code — otherwise we don't show it to the customer.
  showPromoInput = computed(() => this.themeService.theme()?.enablePromoCodes === true && this.cartService.hasActivePromo());
  orderNotes = '';
  selectedPaymentMethod = signal<'Card' | 'COD'>('Card');

  constructor() {
    // If the SuperAdmin has hidden whichever payment method the user currently
    // has selected, flip the selection to the one that's still visible. Runs
    // whenever the flags change (initial theme load, SuperAdmin edits).
    effect(() => {
      const cod = this.showCod();
      const online = this.showOnlinePayment();
      const current = this.selectedPaymentMethod();
      if (current === 'Card' && !online && cod) {
        this.selectedPaymentMethod.set('COD');
      } else if (current === 'COD' && !cod && online) {
        this.selectedPaymentMethod.set('Card');
      }
    });
  }

  // Payment gateways available at checkout (Razorpay etc.). While developing, a
  // practice payment stands in for a missing gateway; a live shop offers no
  // online payment until one is set up.
  enabledGateways = signal<EnabledGateway[]>([]);
  defaultGateway = computed<EnabledGateway | null>(() => {
    const list = this.enabledGateways();
    if (!list.length) return null;
    return list.find(g => g.isDefault) ?? list[0];
  });

  // Visibility of the two top-level payment methods at checkout, driven by the
  // SuperAdmin toggles on the Payment Gateways page. Defaults to true so
  // existing installs keep their previous behaviour.
  showCod = computed(() => this.themeService.theme()?.allowCod !== false);
  showOnlinePayment = computed(() => this.themeService.theme()?.allowOnlinePayment !== false
    && (!environment.production || this.enabledGateways().length > 0));

  // Guest checkout mode
  isGuestMode = signal(false);
  isAuthenticated = computed(() => this.authService.isAuthenticated());

  // Shipping is driven by the global brand settings (admin-editable). The flat
  // rate and the free-shipping threshold come from /brand/theme; a threshold of
  // 0 disables free shipping. Fall back to sane defaults if the theme is absent.
  shippingRate = computed(() => this.themeService.theme()?.shippingCharge ?? 50);
  freeShippingThreshold = computed(() => this.themeService.theme()?.freeShippingThreshold ?? 500);

  // Reactive shipping state — synced from shippingForm.value.state in ngOnInit
  shippingState = signal<string>('');

  subtotal = computed(() => this.cartService.totalAmount());
  shippingCost = computed(() => {
    const threshold = this.freeShippingThreshold();
    return (threshold > 0 && this.subtotal() >= threshold) ? 0 : this.shippingRate();
  });

  // GST: intra-state when shipping state matches merchant home state, else inter-state
  isIntraState = computed(() => {
    const ship = (this.shippingState() || '').trim().toLowerCase();
    const merchant = (this.themeService.theme()?.merchantState || '').trim().toLowerCase();
    return ship.length > 0 && merchant.length > 0 && ship === merchant;
  });

  // Per-line GST sum (intra-state -> CGST+SGST split, else IGST)
  taxBreakdown = computed(() => {
    const intra = this.isIntraState();
    let totalTax = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    for (const item of this.cartService.cartItems()) {
      if (item.isTaxable === false) continue;
      const rate = Number(item.taxRatePercent ?? 0);
      if (rate <= 0) continue;
      const lineTaxable = Number(item.productPrice) * Number(item.quantity);
      const lineTax = Math.round((lineTaxable * rate / 100) * 100) / 100;
      totalTax += lineTax;
      if (intra) {
        const half = Math.round((lineTax / 2) * 100) / 100;
        cgst += half;
        sgst += lineTax - half;
      } else {
        igst += lineTax;
      }
    }
    return {
      cgst: Math.round(cgst * 100) / 100,
      sgst: Math.round(sgst * 100) / 100,
      igst: Math.round(igst * 100) / 100,
      total: Math.round(totalTax * 100) / 100
    };
  });

  tax = computed(() => this.taxBreakdown().total);
  taxLines = computed<TaxLine[]>(() => {
    const t = this.taxBreakdown();
    if (this.isIntraState()) return [{ label: 'CGST', amount: t.cgst }, { label: 'SGST', amount: t.sgst }];
    return [{ label: this.shippingState() ? 'IGST' : 'GST, estimated', amount: t.igst }];
  });
  readonly states = INDIAN_STATES;
  readonly tint = tintOf;
  total = computed(() => {
    const raw = this.subtotal() + this.shippingCost() + this.tax();
    const discount = this.cartService.appliedPromo()?.discountAmount ?? 0;
    return Math.max(0, raw - discount);
  });

  shippingForm: FormGroup = this.fb.group({
    fullName: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', [Validators.required, Validators.minLength(10)]],
    addressLine1: ['', [Validators.required]],
    addressLine2: [''],
    city: ['', [Validators.required]],
    state: ['', [Validators.required]],
    postalCode: ['', [Validators.required]],
    // Locked to India for now (single-country shipping). Disabled so the user
    // can't change it; the value is still read via get('country').value on submit.
    country: [{ value: 'India', disabled: true }, [Validators.required]]
  });

  ngOnInit() {
    // Sync shipping state into a signal so the GST split (CGST+SGST vs IGST) is reactive
    this.shippingState.set(this.shippingForm.get('state')?.value || '');
    this.shippingForm.get('state')?.valueChanges.subscribe(value => {
      this.shippingState.set(value || '');
    });

    // Make sure the brand theme (which carries merchantState) is loaded — this is
    // already loaded on app boot but call again defensively in case it was cleared.
    if (!this.themeService.theme()) {
      this.themeService.initializeTheme().catch(() => {});
    }

    // Detect whether any product in the bag has an active code.
    this.cartService.refreshActivePromo();

    // Check if guest mode is enabled via query param
    this.route.queryParams.subscribe(params => {
      if (params['mode'] === 'guest') {
        this.isGuestMode.set(true);
      }
    });

    // If not authenticated and not in guest mode, redirect to checkout options
    if (!this.authService.isAuthenticated() && !this.isGuestMode()) {
      // Check query param again after a tick (route might not be ready)
      setTimeout(() => {
        const mode = this.route.snapshot.queryParams['mode'];
        if (mode !== 'guest') {
          this.router.navigate(['/shop/checkout-options']);
        }
      }, 0);
    }

    // Load cart if authenticated
    if (this.authService.isAuthenticated()) {
      this.cartService.loadCart().subscribe();
    }

    // Discover which payment gateways the SuperAdmin has enabled. If at least
    // one is enabled, the "Pay" button routes through the real gateway flow;
    // otherwise the mock payment modal is used as a development fallback.
    this.paymentService.listEnabledGateways().subscribe(resp => {
      this.enabledGateways.set(resp?.data || []);
      // Razorpay's checkout.js is tiny but external — preload it so the first
      // "Pay" click feels instant. The promise is cached inside PaymentService.
      if (this.enabledGateways().some(g => g.provider === 'razorpay')) {
        this.paymentService.loadRazorpayScript().subscribe();
      }
    });

    // Pre-fill user info if available
    const user = this.authService.user();
    if (user) {
      this.shippingForm.patchValue({
        fullName: `${user.firstName} ${user.lastName}`,
        email: user.email
      });
    }
  }

  /** True once a field has been visited and still needs attention. */
  bad(field: string): boolean {
    const c = this.shippingForm.get(field);
    return !!c && c.invalid && c.touched;
  }

  proceedToPayment() {
    if (this.shippingForm.invalid) {
      this.shippingForm.markAllAsTouched();
      this.snackBar.open('Some delivery details are missing.', 'Close', { duration: 4000 });
      // Take the shopper to the first field that needs them.
      setTimeout(() => document.querySelector<HTMLElement>('app-checkout :is(input, select).ng-invalid')?.focus());
      return;
    }

    // Refuse if the SuperAdmin has disabled both payment modes — checkout
    // has nothing to offer and the UI shows the "no methods available" banner.
    if (!this.showCod() && !this.showOnlinePayment()) {
      this.snackBar.open('No payment methods are available right now.', 'Close', { duration: 4000 });
      return;
    }

    // If COD is selected, create order directly without payment modal
    if (this.selectedPaymentMethod() === 'COD') {
      this.createOrder(undefined, 'COD');
      return;
    }

    // Online payment — route through a configured gateway if one exists.
    // Falls back to the practice payment only while developing without a gateway;
    // a live API refuses orders paid that way.
    const gateway = this.defaultGateway();
    if (gateway) {
      this.payWithGateway(gateway);
      return;
    }

    const paymentData: PaymentData = {
      amount: this.total(),
      customerName: this.shippingForm.get('fullName')?.value,
      customerEmail: this.shippingForm.get('email')?.value,
      customerPhone: this.shippingForm.get('phoneNumber')?.value
    };

    const dialogRef = this.dialog.open(PaymentModalComponent, {
      data: paymentData,
      panelClass: 'payment-dialog',
      maxWidth: '460px',
      width: '95vw',
      disableClose: true
    });

    dialogRef.afterClosed().subscribe((result: PaymentResult) => {
      if (result?.success) {
        this.createOrder(result.paymentId!, 'Card');
      }
    });
  }

  /**
   * Real-money path: ask the backend to create an order on the gateway, open
   * the gateway's hosted checkout, and on success verify the signature before
   * letting our own order flow proceed. Only Razorpay is implemented today;
   * other providers will dispatch through a switch on gateway.provider here.
   */
  private payWithGateway(gateway: EnabledGateway): void {
    if (gateway.provider !== 'razorpay') {
      this.snackBar.open(
        `Payments via "${gateway.displayName}" aren't supported yet by this app.`,
        'Close', { duration: 4000 });
      return;
    }

    this.processing.set(true);

    const fullName = this.shippingForm.get('fullName')?.value || '';
    const email    = this.shippingForm.get('email')?.value || '';
    const phone    = this.shippingForm.get('phoneNumber')?.value || '';
    const amount   = this.total();

    this.paymentService.loadRazorpayScript().subscribe(loaded => {
      if (!loaded) {
        this.processing.set(false);
        this.snackBar.open('Could not load Razorpay checkout. Check your connection.', 'Close', { duration: 4000 });
        return;
      }

      this.paymentService.createOrder({
        gatewayId: gateway.id,
        amount,
        currency: 'INR',
        receipt: `cart-${Date.now()}`,
        notes: { customerEmail: email, customerName: fullName }
      }).subscribe({
        next: (resp) => {
          if (!resp.success || !resp.data?.providerOrderId || !resp.data.keyId) {
            this.processing.set(false);
            this.snackBar.open(resp.message || 'Could not start payment. Try again.', 'Close', { duration: 4000 });
            return;
          }

          // Razorpay expects amount in paise. Backend echoes the rupee amount
          // back; we convert here for the checkout SDK.
          const amountPaise = Math.round((resp.data.amount ?? amount) * 100);

          this.paymentService.openRazorpayCheckout({
            key: resp.data.keyId,
            amount: amountPaise,
            currency: resp.data.currency || 'INR',
            order_id: resp.data.providerOrderId,
            name: this.themeService.getBrandName(),
            description: 'Order payment',
            image: this.themeService.getLogoUrl() || undefined,
            prefill: { name: fullName, email, contact: phone },
            theme: { color: this.skin.palette().accent },
            modal: {
              ondismiss: () => {
                // User closed the popup. Don't error — they may try again.
                this.processing.set(false);
              }
            },
            handler: (rzpResp) => {
              // Razorpay returned a payment success. We MUST verify the
              // signature server-side before treating it as paid.

              this.paymentService.verifyPayment({
                gatewayId: gateway.id,
                providerOrderId: rzpResp.razorpay_order_id,
                providerPaymentId: rzpResp.razorpay_payment_id,
                signature: rzpResp.razorpay_signature
              }).subscribe({
                next: (verify) => {
                  
                  if (verify.success) {
                    this.createOrder(rzpResp.razorpay_payment_id, 'Card', {
                      gatewayId: gateway.id,
                      providerOrderId: rzpResp.razorpay_order_id,
                      signature: rzpResp.razorpay_signature
                    });
                  } else {
                    console.error('Payment verification failed:', verify.message);
                    this.processing.set(false);
                    this.snackBar.open(
                      verify.message || 'Payment could not be verified. Please contact support.',
                      'Close', { duration: 6000 });
                  }
                },
                error: (err) => {
                  console.error('Payment verification error:', err);
                  this.processing.set(false);
                  this.snackBar.open(
                    err?.message || 'Payment verification failed. Please contact support.', 
                    'Close', { duration: 6000 });
                }
              });
            }
          });
        },
        error: (err) => {
          this.processing.set(false);
          this.snackBar.open(err?.error?.message || 'Could not start payment. Try again.', 'Close', { duration: 4000 });
        }
      });
    });
  }

  private createOrder(paymentId: string | undefined, paymentMethod: 'Card' | 'COD', paymentProof?: PaymentProof) {
    this.processing.set(true);

    const shippingAddress: CheckoutAddress = {
      fullName: this.shippingForm.get('fullName')?.value,
      phoneNumber: this.shippingForm.get('phoneNumber')?.value,
      addressLine1: this.shippingForm.get('addressLine1')?.value,
      addressLine2: this.shippingForm.get('addressLine2')?.value,
      city: this.shippingForm.get('city')?.value,
      state: this.shippingForm.get('state')?.value,
      postalCode: this.shippingForm.get('postalCode')?.value,
      country: this.shippingForm.get('country')?.value
    };

    const items: CheckoutItem[] = this.cartService.cartItems().map(item => ({
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: item.productPrice,
      size: item.size ?? undefined,
      color: item.color ?? undefined,
      productImage: item.productImage ?? undefined
    }));

    // Check if this is a guest checkout or authenticated checkout

    if (this.isGuestMode() || !this.authService.isAuthenticated()) {
      // Guest checkout
      this.processGuestCheckout(shippingAddress, items, paymentMethod, paymentId, paymentProof);
    } else {
      // Authenticated checkout
      this.processAuthenticatedCheckout(shippingAddress, items, paymentMethod, paymentId, paymentProof);
    }
  }

  private processGuestCheckout(
    shippingAddress: CheckoutAddress,
    items: CheckoutItem[],
    paymentMethod: 'Card' | 'COD',
    paymentId?: string,
    paymentProof?: PaymentProof
  ) {
    const guestEmail = this.shippingForm.get('email')?.value;
    const guestPhone = this.shippingForm.get('phoneNumber')?.value;

    const guestCheckoutRequest: GuestCheckoutRequest = {
      paymentMethod: paymentMethod,
      shippingAddress: shippingAddress,
      customerNotes: this.orderNotes,
      items: items,
      paymentId: paymentId,
      paymentProof: paymentProof,
      promoCode: this.cartService.appliedPromo()?.code,
      guestEmail: guestEmail,
      guestPhone: guestPhone
    };


    this.orderService.guestCheckout(guestCheckoutRequest).subscribe({
      next: (response) => {
        this.processing.set(false);

        if (response.success && response.data) {
          
          // Clear the guest cart
          this.cartService.appliedPromo.set(null);
          this.cartService.clearGuestCart().subscribe({
            error: (err) => console.error('Error clearing guest cart:', err)
          });

          // Navigate to order confirmation page with guest flag
          this.router.navigate(['/shop/order-confirmation'], {
            queryParams: {
              orderId: response.data.orderId,
              orderNumber: response.data.orderNumber,
              email: guestEmail,
              guest: 'true'
            }
          });
        } else {
          console.error('Guest checkout failed:', response.message);
          this.snackBar.open(response.message || 'Failed to place order', 'Close', {
            duration: 5000
          });
        }
      },
      error: (error) => {
        console.error('Guest checkout error:', error);
        this.processing.set(false);
        this.snackBar.open(error?.error?.message || error?.message || 'Failed to place order. Please try again.', 'Close', {
          duration: 5000
        });
      }
    });
  }

  private processAuthenticatedCheckout(
    shippingAddress: CheckoutAddress,
    items: CheckoutItem[],
    paymentMethod: 'Card' | 'COD',
    paymentId?: string,
    paymentProof?: PaymentProof
  ) {
    const userId = this.authService.getUserId();
    if (!userId) {
      this.processing.set(false);
      this.snackBar.open('Please login to complete your order', 'Close', { duration: 3000 });
      this.router.navigate(['/auth/login']);
      return;
    }

    const checkoutRequest: CheckoutRequest = {
      userId: userId,
      paymentMethod: paymentMethod,
      shippingAddress: shippingAddress,
      customerNotes: this.orderNotes,
      items: items,
      paymentId: paymentId,
      paymentProof: paymentProof,
      promoCode: this.cartService.appliedPromo()?.code
    };


    this.orderService.checkout(checkoutRequest).subscribe({
      next: (response) => {
        this.processing.set(false);

        if (response.success && response.data) {
          
          // Clear the cart
          this.cartService.appliedPromo.set(null);
          this.cartService.clearCart().subscribe({
            error: (err) => console.error('Error clearing cart:', err)
          });

          // Navigate to order confirmation page
          this.router.navigate(['/shop/order-confirmation'], {
            queryParams: {
              orderId: response.data.orderId,
              orderNumber: response.data.orderNumber
            }
          });
        } else {
          console.error('Checkout failed:', response.message);
          this.snackBar.open(response.message || 'Failed to place order', 'Close', {
            duration: 5000
          });
        }
      },
      error: (error) => {
        console.error('Checkout error:', error);
        this.processing.set(false);
        this.snackBar.open(error?.error?.message || error?.message || 'Failed to place order. Please try again.', 'Close', {
          duration: 5000
        });
      }
    });
  }
}
