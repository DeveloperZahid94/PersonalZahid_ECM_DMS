import { Directive, ElementRef, NgZone, OnDestroy, OnInit, inject } from '@angular/core';

/** Tiles that lean toward the pointer, wherever they appear inside the stage. */
const TILES = '.stats-card, .stat-card, .adm-tile, .action-card';
const MAX_DEG = 7;

/**
 * One pointer listener for a whole page: whichever tile is under the mouse tilts
 * and catches the light (see `.adm-lean` in styles/_admin.scss). Pages get the
 * effect from their existing class names, so nothing has to opt in.
 * Ignored for touch and for people who prefer reduced motion.
 */
@Directive({ selector: '[admDepthStage]' })
export class DepthStageDirective implements OnInit, OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private tile: HTMLElement | null = null;
  private frame = 0;

  ngOnInit(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.zone.runOutsideAngular(() => {
      this.host.addEventListener('pointermove', this.onMove, { passive: true });
      this.host.addEventListener('pointerleave', this.release, { passive: true });
    });
  }

  ngOnDestroy(): void {
    this.release();
    this.host.removeEventListener('pointermove', this.onMove);
    this.host.removeEventListener('pointerleave', this.release);
  }

  private readonly onMove = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    const tile = (e.target as Element).closest<HTMLElement>(TILES);
    if (tile !== this.tile) this.release();
    if (!tile) return;
    this.tile = tile;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      const r = tile.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      tile.style.setProperty('--lean-x', `${((0.5 - y) * MAX_DEG).toFixed(2)}deg`);
      tile.style.setProperty('--lean-y', `${((x - 0.5) * MAX_DEG).toFixed(2)}deg`);
      tile.style.setProperty('--glint-x', `${(x * 100).toFixed(1)}%`);
      tile.style.setProperty('--glint-y', `${(y * 100).toFixed(1)}%`);
      tile.classList.add('adm-lean');
    });
  };

  private readonly release = (): void => {
    cancelAnimationFrame(this.frame);
    this.tile?.classList.remove('adm-lean');
    this.tile = null;
  };
}
