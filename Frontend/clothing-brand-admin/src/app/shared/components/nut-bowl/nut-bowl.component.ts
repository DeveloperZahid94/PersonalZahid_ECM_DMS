import {
  ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, afterNextRender, inject, input, signal, viewChild,
} from '@angular/core';
import type { createNutBowl } from './nut-bowl.engine';

/**
 * Real-time 3D bowl of nuts. Three.js is downloaded only when this appears.
 * Purely decorative: without WebGL the space is simply left empty.
 */
@Component({
  selector: 'adm-nut-bowl',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #canvas aria-hidden="true" [class.ready]="ready()" (click)="toss()"></canvas>`,
  styles: `
    :host { display: block; }
    canvas { display: block; width: 100%; height: 100%; opacity: 0; transition: opacity 0.7s ease; cursor: pointer; }
    canvas.ready { opacity: 1; }
  `,
})
export class NutBowlComponent implements OnDestroy {
  readonly accent = input('#b8143c');
  readonly ready = signal(false);

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly zone = inject(NgZone);
  private bowl?: ReturnType<typeof createNutBowl>;
  private destroyed = false;

  constructor() {
    afterNextRender(() => this.zone.runOutsideAngular(() => void this.start()));
  }

  toss(): void {
    this.bowl?.toss();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.bowl?.dispose();
  }

  private async start(): Promise<void> {
    try {
      const { createNutBowl } = await import('./nut-bowl.engine');
      if (this.destroyed) return;
      this.bowl = createNutBowl(this.canvas().nativeElement, {
        accent: this.accent(),
        still: matchMedia('(prefers-reduced-motion: reduce)').matches,
      });
      this.ready.set(true);
    } catch {
      // No WebGL on this device: the hero works without the bowl.
    }
  }
}
