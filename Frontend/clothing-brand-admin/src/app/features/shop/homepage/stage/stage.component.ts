import {
  ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, afterNextRender, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductDto } from '../../../../core/models';
import { CartService } from '../../../../core/services';
import { AdminSkinService } from '../../../../core/services/admin-skin.service';
import { StorefrontService } from '../../../../core/services/storefront.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { Pack, packsOf } from '../../../../shared/shop/pack';
import { RupeePipe } from '../../../../shared/shop/rupee.pipe';
import { TINT_HEX, Tint, tintName } from '../../../../shared/shop/tint';
import type { JarFill } from '../../../../shared/components/nut-bowl/nut-shapes';
import type { createStage } from './stage.engine';

interface Entry {
  name: string;
  lines: string[];
  fill: JarFill;
  tint: Tint;
  color: string;
  product?: ProductDto;
}

/** Shown when the shop has nothing the stage can draw yet. Each one opens a search. */
const HOUSE: [string, JarFill][] = [['Almonds', 'almond'], ['Cashews', 'cashew'], ['Pistachios', 'pistachio'], ['Walnuts', 'walnut'], ['Golden raisins', 'golden-raisin']];
const STEPS = [
  { at: 0, name: 'Choose' },
  { at: 0.3, name: 'Look closer' },
  { at: 0.52, name: 'Pick a weight' },
  { at: 0.99, name: 'Pack it' },
];

function split(name: string): string[] {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return words;
  const half = name.length / 2;
  let best = 1;
  let gap = Infinity;
  for (let i = 1, n = 0; i < words.length; i++) {
    n += words[i - 1].length + 1;
    if (Math.abs(n - half) < gap) { gap = Math.abs(n - half); best = i; }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

/**
 * The opening of the shop: products as 3D jars on a dark stage. Scrolling goes closer,
 * bursts the jar into its pack sizes, and boxes the one you picked, ready to add to the bag.
 * Everything the 3D shows is also real text and real buttons on top of it.
 */
@Component({
  selector: 'app-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RupeePipe],
  host: { '[class]': "'tint-' + entry().tint + ' act-' + act()", '[class.still]': 'still()', '[style.--tint]': 'entry().color', '(keydown.arrowleft)': 'step(-1)', '(keydown.arrowright)': 'step(1)' },
  templateUrl: './stage.component.html',
  styleUrl: './stage.component.scss',
})
export class StageComponent implements OnDestroy {
  readonly products = input.required<ProductDto[]>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly zone = inject(NgZone);
  private readonly cart = inject(CartService);
  private readonly skin = inject(AdminSkinService);
  protected readonly theme = inject(ThemeService);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly labels = viewChild<ElementRef<HTMLElement>>('labels');

  private readonly storefront = inject(StorefrontService);
  protected readonly text = computed(() => this.storefront.content().opening);
  protected readonly split = split;
  protected readonly steps = STEPS;
  protected readonly act = signal(0);
  protected readonly part = computed(() => Math.min(3, Math.floor(this.act())));
  protected readonly ready = signal(false);
  protected readonly noGl = signal(false);
  /** No long scroll story for people who prefer less motion, or without WebGL. */
  protected readonly still = computed(() => this.calm || this.noGl());
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  protected readonly entries = computed<Entry[]>(() => {
    const own = this.products().flatMap((product) => {
      const fill = this.storefront.fill(product);
      const tint = tintName(product.name, product.categoryName);
      return fill ? [{ name: product.name, lines: split(product.name), fill, tint, color: this.storefront.colorOrAuto(product), product }] : [];
    });
    return own.length ? own.slice(0, 8) : HOUSE.map(([name, fill]) => ({ name, lines: [name], fill, tint: tintName(name), color: TINT_HEX[tintName(name)] }));
  });
  protected readonly index = linkedSignal({ source: this.entries, computation: () => 0 });
  protected readonly entry = computed(() => this.entries()[this.index()] ?? this.entries()[0]);
  protected readonly packs = computed<Pack[]>(() => {
    const p = this.entry().product;
    return p ? packsOf(p).slice(0, 3) : [];
  });
  /** The heaps are small, middle, large; fewer packs use the larger ones. */
  protected readonly heapOf = (i: number) => i + (3 - Math.min(3, this.packs().length));
  protected readonly chosen = linkedSignal({
    source: () => this.entry().name,
    computation: () => {
      const packs = untracked(this.packs);
      const middle = Math.min(1, packs.length - 1);
      return packs[middle]?.stock ? middle : Math.max(0, packs.findIndex((p) => p.stock > 0));
    },
  });
  protected readonly pack = computed(() => this.packs()[this.chosen()]);
  protected readonly soldOut = computed(() => this.packs().length > 0 && this.packs().every((p) => p.stock <= 0));
  protected readonly state = signal<'idle' | 'adding' | 'added'>('idle');

  private stage?: ReturnType<typeof createStage>;
  private built?: Entry[];
  private dead = false;
  private dragX: number | null = null;

  constructor() {
    afterNextRender(() => this.zone.runOutsideAngular(() => {
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', this.onScroll, { passive: true });
    }));
    effect(() => {
      const entries = this.entries();
      const el = this.canvas().nativeElement;
      if (this.built === entries) return;
      this.built = entries;
      void this.zone.runOutsideAngular(() => this.build(el, entries));
    });
    effect(() => {
      const heap = this.heapOf(this.chosen());
      if (this.ready()) this.stage?.pick(heap);
    });
  }

  private async build(canvas: HTMLCanvasElement, entries: Entry[]): Promise<void> {
    try {
      const [{ createStage }] = await Promise.all([
        import('./stage.engine'),
        // The labels are drawn with the display font, so it has to be here first.
        document.fonts.load("900 100px 'Sofia Sans Extra Condensed'", 'KASHMIR').catch(() => null),
      ]);
      if (this.dead || this.built !== entries) return;
      this.stage?.dispose();
      this.stage = createStage(canvas, {
        jars: entries.map((e) => ({ fill: e.fill, name: e.name, color: e.color })),
        brand: this.theme.getBrandName(),
        accent: this.skin.palette().accent,
        light: Math.min(innerWidth, innerHeight) < 700,
        still: this.calm,
        onFrame: this.placeLabels,
      });
      this.stage.pick(this.heapOf(this.chosen()));
      this.onScroll();
      this.ready.set(true);
    } catch {
      // No WebGL: the product photo takes the place of the 3D.
      this.noGl.set(true);
    }
  }

  private readonly onScroll = (): void => {
    if (this.calm) return;
    const r = this.host.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
    this.stage?.setProgress(p);
    this.host.style.setProperty('--p', p.toFixed(4));
    const act = p < 0.1 ? 0 : p < 0.17 ? 0.5 : p < 0.34 ? 1 : p < 0.66 ? 2 : p < 0.8 ? 3 : 4; // 0.5: between two parts, no words
    if (act !== this.act()) this.zone.run(() => this.act.set(act));
  };

  /** Moves the weight labels onto their heaps. Runs every frame, so it touches the DOM directly. */
  private readonly placeLabels = (heaps: { x: number; y: number }[], shown: number): void => {
    const box = this.labels()?.nativeElement;
    if (!box || shown < 0.02) return;
    const right = innerWidth - 12;
    for (const el of Array.from(box.children) as HTMLElement[]) {
      const at = heaps[Number(el.dataset['heap'])];
      if (!at) continue;
      const x = Math.min(at.x, right - el.offsetWidth);
      el.style.transform = `translate(${x.toFixed(1)}px, ${at.y.toFixed(1)}px) translateY(-50%)`;
    }
  };

  protected go(index: number): void {
    this.index.set(index);
    this.stage?.show(index);
  }

  protected step(by: number): void {
    if (this.act() !== 0) return;
    const n = this.entries().length;
    if (n < 2) return;
    this.index.set((this.index() + by + n) % n);
    this.stage?.step(by);
  }

  protected jump(at: number): void {
    const top = this.host.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + at * (this.host.offsetHeight - innerHeight), behavior: 'smooth' });
  }

  // Swipe the line-up.
  protected down(e: PointerEvent): void {
    this.dragX = this.act() === 0 ? e.clientX : null;
  }

  protected up(e: PointerEvent): void {
    if (this.dragX === null) return;
    const moved = e.clientX - this.dragX;
    this.dragX = null;
    if (Math.abs(moved) > 36) this.step(moved < 0 ? 1 : -1);
  }

  protected add(): void {
    const p = this.entry().product;
    const pack = this.pack();
    if (!p || !pack) return;
    this.state.set('adding');
    this.cart.addToCart(p.id, 1, pack.name, p.colors[0]?.name).subscribe((ok) => {
      this.state.set(ok ? 'added' : 'idle');
      if (ok) setTimeout(() => this.state.set('idle'), 1800);
    });
  }

  ngOnDestroy(): void {
    this.dead = true;
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onScroll);
    this.stage?.dispose(true);
  }
}
