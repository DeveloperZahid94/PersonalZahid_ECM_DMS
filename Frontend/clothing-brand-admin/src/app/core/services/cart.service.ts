import { Injectable, inject, signal, computed, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap, catchError, concatMap, from, of, map, forkJoin, switchMap, toArray } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CartDto, CartItemDto, AddToCartDto, UpdateCartItemDto, UserRole } from '../models';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from './auth.service';
import { PromoCodeService } from './promo-code.service';
import { ApplyPromoCodeResponse } from '../models/promo-code.model';

// Guest cart item interface for localStorage
export interface GuestCartItem {
  id: string; // Local unique ID
  productId: string;
  productName: string;
  productImage: string | null;
  productPrice: number;
  quantity: number;
  size: string | null;
  color: string | null;
  stockAvailable: number;
  // Tax info — captured at add-to-cart time from product API response
  taxRatePercent?: number;
  isTaxable?: boolean;
  hsnCode?: string;
}

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private http = inject(HttpClient);
  private snackBar = inject(MatSnackBar);
  private authService = inject(AuthService);
  private router = inject(Router);
  private promoCodeService = inject(PromoCodeService);
  private baseUrl = environment.apiUrl || 'http://localhost:5000/api';

  private readonly GUEST_CART_KEY = 'guest_cart';

  // Shared promo state (kept here so the cart and checkout pages stay in sync).
  appliedPromo = signal<ApplyPromoCodeResponse | null>(null);
  hasActivePromo = signal(false);

  /** The bag panel. Opens by itself after something is added. */
  readonly bagOpen = signal(false);

  // Signal-based state
  private cartState = signal<CartDto | null>(null);
  private guestCartState = signal<GuestCartItem[]>([]);

  // Public computed signals
  cart = this.cartState.asReadonly();
  guestCart = this.guestCartState.asReadonly();

  // Unified cart items - returns server cart for logged in users, guest cart for guests
  cartItems = computed(() => {
    if (this.authService.isAuthenticated()) {
      return this.cartState()?.cartItems ?? [];
    }
    // Convert guest cart items to CartItemDto format
    return this.guestCartState().map(item => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      productImage: item.productImage,
      productPrice: item.productPrice,
      quantity: item.quantity,
      size: item.size,
      color: item.color,
      subtotal: item.productPrice * item.quantity,
      stockAvailable: item.stockAvailable,
      taxRatePercent: item.taxRatePercent ?? 0,
      isTaxable: item.isTaxable ?? true,
      hsnCode: item.hsnCode
    } as CartItemDto));
  });

  totalItems = computed(() => {
    if (this.authService.isAuthenticated()) {
      return this.cartState()?.totalItems ?? 0;
    }
    return this.guestCartState().reduce((sum, item) => sum + item.quantity, 0);
  });

  totalAmount = computed(() => {
    if (this.authService.isAuthenticated()) {
      return this.cartState()?.totalAmount ?? 0;
    }
    return this.guestCartState().reduce((sum, item) => sum + (item.productPrice * item.quantity), 0);
  });

  isEmpty = computed(() => this.totalItems() === 0);

  // Check if user is using guest cart
  isGuestCart = computed(() => !this.authService.isAuthenticated() && this.guestCartState().length > 0);

  constructor() {
    this.loadCartFromStorage();
    this.loadGuestCartFromStorage();
  }

  /** Flags whether any product currently in the cart has an active promo code. */
  refreshActivePromo(): void {
    const ids = Array.from(new Set(this.cartItems().map(i => i.productId)));
    if (ids.length === 0) {
      this.hasActivePromo.set(false);
      return;
    }
    forkJoin(ids.map(id => this.promoCodeService.getActiveForProduct(id))).subscribe(results => {
      this.hasActivePromo.set(results.some(r => r.success && (r.data?.length ?? 0) > 0));
    });
  }

  loadCart(): Observable<CartDto | null> {
    // For guests, return the local cart
    if (!this.authService.isAuthenticated()) {
      return of(null);
    }

    return this.http.get<{ success: boolean; data: CartDto }>(`${this.baseUrl}/cart/my-cart`).pipe(
      tap(response => {
        if (response.success) {
          this.cartState.set(response.data);
          this.saveCartToStorage(response.data);
        }
      }),
      map(response => response.data || null),
      catchError(error => {
        console.error('Error loading cart:', error);
        return of(null);
      })
    );
  }

  addToCart(productId: string, quantity = 1, size?: string, color?: string, showBag = true): Observable<boolean> {
    // For guests, add to local storage cart
    if (!this.authService.isAuthenticated()) {
      return this.addToGuestCart(productId, quantity, size, color, showBag);
    }

    // For authenticated users, use server cart
    const addToCartDto: AddToCartDto = {
      productId,
      quantity,
      size: size || null,
      color: color || null
    };

    return this.http.post<{ success: boolean; message?: string }>(`${this.baseUrl}/cart/add`, addToCartDto).pipe(
      tap(response => {
        if (response.success) {
          this.loadCart().subscribe(); // Reload cart
          if (showBag) this.bagOpen.set(true);
        }
      }),
      map(response => response.success),
      catchError(error => {
        this.snackBar.open(error.error?.message || 'Could not add that to your bag. Please try again.', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        return of(false);
      })
    );
  }

  // Add item to guest cart (localStorage)
  private addToGuestCart(productId: string, quantity: number, size: string | undefined, color: string | undefined, showBag: boolean): Observable<boolean> {
    // Fetch product details first
    return this.http.get<{ success: boolean; data: any }>(`${this.baseUrl}/products/${productId}`).pipe(
      tap(response => {
        if (response.success && response.data) {
          const product = response.data;
          const guestCart = [...this.guestCartState()];

          // Check if item already exists with same size/color
          const existingIndex = guestCart.findIndex(
            item => item.productId === productId &&
                    item.size === (size || null) &&
                    item.color === (color || null)
          );

          // When a weight/pack (size) is chosen and it carries its own price,
          // snapshot that pack price; otherwise fall back to the base price.
          const packPrice = size && Array.isArray(product.sizes)
            ? (product.sizes.find((s: any) => s.name === size)?.price || 0)
            : 0;
          const unitPrice = packPrice > 0 ? packPrice : product.price;

          if (existingIndex >= 0) {
            // Update quantity
            guestCart[existingIndex].quantity += quantity;
          } else {
            // Add new item
            const newItem: GuestCartItem = {
              id: `guest-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              productId: productId,
              productName: product.name,
              productImage: product.images?.[0]?.imageUrl || product.primaryImage || null,
              productPrice: unitPrice,
              quantity: quantity,
              size: size || null,
              color: color || null,
              stockAvailable: product.stock || 100,
              taxRatePercent: product.taxRatePercent ?? 0,
              isTaxable: product.isTaxable ?? true,
              hsnCode: product.hsnCode
            };
            guestCart.push(newItem);
          }

          this.guestCartState.set(guestCart);
          this.saveGuestCartToStorage(guestCart);

          if (showBag) this.bagOpen.set(true);
        }
      }),
      map(response => response.success),
      catchError(error => {
        console.error('Error adding to guest cart:', error);
        this.snackBar.open('Could not add that to your bag. Please try again.', 'Close', {
          duration: 5000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        return of(false);
      })
    );
  }

  updateQuantity(cartItemId: string, quantity: number): Observable<boolean> {
    // For guests, update in localStorage
    if (!this.authService.isAuthenticated()) {
      return this.updateGuestCartQuantity(cartItemId, quantity);
    }

    const updateDto: UpdateCartItemDto = { quantity };

    return this.http.put<{ success: boolean }>(`${this.baseUrl}/cart/items/${cartItemId}`, updateDto).pipe(
      tap(response => {
        if (response.success) {
          this.loadCart().subscribe(); // Reload cart
        }
      }),
      map(response => response.success),
      catchError(error => {
        this.snackBar.open('Failed to update quantity', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        return of(false);
      })
    );
  }

  private updateGuestCartQuantity(cartItemId: string, quantity: number): Observable<boolean> {
    const guestCart = [...this.guestCartState()];
    const itemIndex = guestCart.findIndex(item => item.id === cartItemId);

    if (itemIndex >= 0) {
      if (quantity <= 0) {
        guestCart.splice(itemIndex, 1);
      } else {
        guestCart[itemIndex].quantity = quantity;
      }
      this.guestCartState.set(guestCart);
      this.saveGuestCartToStorage(guestCart);
    }

    return of(true);
  }

  removeItem(cartItemId: string): Observable<boolean> {
    // For guests, remove from localStorage
    if (!this.authService.isAuthenticated()) {
      return this.removeGuestCartItem(cartItemId);
    }

    return this.http.delete<{ success: boolean }>(`${this.baseUrl}/cart/items/${cartItemId}`).pipe(
      tap(response => {
        if (response.success) {
          this.loadCart().subscribe(); // Reload cart
          this.snackBar.open('Removed from your bag', 'Close', {
            duration: 3000,
            horizontalPosition: 'end',
            verticalPosition: 'top'
          });
        }
      }),
      map(response => response.success),
      catchError(error => {
        this.snackBar.open('Failed to remove item', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        return of(false);
      })
    );
  }

  private removeGuestCartItem(cartItemId: string): Observable<boolean> {
    const guestCart = this.guestCartState().filter(item => item.id !== cartItemId);
    this.guestCartState.set(guestCart);
    this.saveGuestCartToStorage(guestCart);
    this.snackBar.open('Removed from your bag', 'Close', {
      duration: 3000,
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
    return of(true);
  }

  clearCart(): Observable<boolean> {
    // For guests, clear localStorage cart
    if (!this.authService.isAuthenticated()) {
      return this.clearGuestCart();
    }

    return this.http.delete<{ success: boolean }>(`${this.baseUrl}/cart/clear`).pipe(
      tap(response => {
        if (response.success) {
          this.cartState.set(null);
          this.clearCartFromStorage();
          this.snackBar.open('Cart cleared', 'Close', {
            duration: 3000,
            horizontalPosition: 'end',
            verticalPosition: 'top'
          });
        }
      }),
      map(response => response.success),
      catchError(error => {
        this.snackBar.open('Failed to clear cart', 'Close', {
          duration: 3000,
          horizontalPosition: 'end',
          verticalPosition: 'top'
        });
        return of(false);
      })
    );
  }

  clearGuestCart(): Observable<boolean> {
    this.guestCartState.set([]);
    this.clearGuestCartFromStorage();
    return of(true);
  }

  /**
   * Moves what a guest put in the bag into their account. Call it right after signing in or
   * registering, before leaving the page: from then on the bag shown is the account's.
   * Anything the server turns down, such as a sold-out pack, waits in the guest bag.
   */
  syncGuestCartToServer(): Observable<boolean> {
    const guestCart = this.guestCartState();
    if (guestCart.length === 0 || this.authService.user()?.role !== UserRole.Customer) {
      return of(true);
    }

    // One at a time: the first one may have to create the account's bag.
    return from(guestCart).pipe(
      concatMap(item =>
        this.http.post<{ success: boolean }>(`${this.baseUrl}/cart/add`, {
          productId: item.productId,
          quantity: item.quantity,
          size: item.size,
          color: item.color
        }).pipe(
          map(response => (response.success ? null : item)),
          catchError(() => of(item))
        )
      ),
      toArray(),
      switchMap(results => {
        const left = results.filter((item): item is GuestCartItem => item !== null);
        this.guestCartState.set(left);
        this.saveGuestCartToStorage(left);
        return this.loadCart();
      }),
      map(() => true),
      catchError(() => of(false))
    );
  }

  // LocalStorage management
  private saveCartToStorage(cart: CartDto): void {
    try {
      localStorage.setItem('cart', JSON.stringify(cart));
    } catch (error) {
      console.error('Error saving cart to storage:', error);
    }
  }

  private loadCartFromStorage(): void {
    try {
      const cartJson = localStorage.getItem('cart');
      if (cartJson) {
        const cart = JSON.parse(cartJson) as CartDto;
        this.cartState.set(cart);
      }
    } catch (error) {
      console.error('Error loading cart from storage:', error);
    }
  }

  private clearCartFromStorage(): void {
    try {
      localStorage.removeItem('cart');
    } catch (error) {
      console.error('Error clearing cart from storage:', error);
    }
  }

  // Guest cart localStorage management
  private saveGuestCartToStorage(cart: GuestCartItem[]): void {
    try {
      localStorage.setItem(this.GUEST_CART_KEY, JSON.stringify(cart));
    } catch (error) {
      console.error('Error saving guest cart to storage:', error);
    }
  }

  private loadGuestCartFromStorage(): void {
    try {
      const cartJson = localStorage.getItem(this.GUEST_CART_KEY);
      if (cartJson) {
        const cart = JSON.parse(cartJson) as GuestCartItem[];
        this.guestCartState.set(cart);
      }
    } catch (error) {
      console.error('Error loading guest cart from storage:', error);
    }
  }

  private clearGuestCartFromStorage(): void {
    try {
      localStorage.removeItem(this.GUEST_CART_KEY);
    } catch (error) {
      console.error('Error clearing guest cart from storage:', error);
    }
  }

  // Get guest cart items for checkout
  getGuestCartItems(): GuestCartItem[] {
    return this.guestCartState();
  }
}
