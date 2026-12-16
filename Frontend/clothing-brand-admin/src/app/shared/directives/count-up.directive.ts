import { Directive, ElementRef, NgZone, OnDestroy, effect, inject, input } from '@angular/core';

/** Rolls a number up to its value. The final text is always the exact formatted value. */
@Directive({ selector: '[admCountUp]' })
export class CountUpDirective implements OnDestroy {
  readonly admCountUp = input.required<number>();
  readonly currency = input(false);

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private shown = 0;
  private frame = 0;

  constructor() {
    effect(() => {
      const target = Number(this.admCountUp()) || 0;
      const format = new Intl.NumberFormat('en-IN', this.currency()
        ? { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }
        : { maximumFractionDigits: 0 });
      cancelAnimationFrame(this.frame);

      if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) {
        this.shown = target;
        this.el.textContent = format.format(target);
        return;
      }

      const from = this.shown;
      const start = performance.now();
      this.zone.runOutsideAngular(() => {
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / 1100);
          this.shown = from + (target - from) * (1 - (1 - t) ** 4);
          this.el.textContent = format.format(t === 1 ? target : this.shown);
          if (t < 1) this.frame = requestAnimationFrame(step);
        };
        step(start);
      });
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
  }
}
