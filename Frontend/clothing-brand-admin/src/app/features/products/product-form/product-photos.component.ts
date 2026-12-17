import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { Component, inject, input, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { concatMap, from, map, catchError, of, finalize } from 'rxjs';
import { UploadService } from '../../../core/services';
import { DraftPhoto } from './product-draft';

const TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const MAX_MB = 10;

/** Product photos: drop them in, drag to reorder. The first one is the main photo. */
@Component({
  selector: 'app-product-photos',
  imports: [DragDropModule, FormsModule],
  host: { '(dragover)': 'over($event)', '(dragleave)': 'dragging.set(false)', '(drop)': 'drop($event)' },
  template: `
    <div class="grid" [class.empty]="!photos().length && !waiting()" [class.dragging]="dragging()" cdkDropList cdkDropListOrientation="mixed" (cdkDropListDropped)="sort($event)">
      @for (p of photos(); track p.url; let i = $index, first = $first, last = $last) {
        <div class="photo" [class.main]="first" cdkDrag [cdkDragStartDelay]="{ touch: 220, mouse: 0 }">
          <img [src]="p.url" [alt]="'Photo ' + (i + 1)" draggable="false" (error)="broken(p.url)">
          @if (bad().has(p.url)) { <span class="warn">This picture does not open</span> }
          @if (first) { <span class="tag">Main photo</span> }
          <div class="tools">
            @if (!first) {
              <button type="button" (click)="move(i, 0)" title="Make this the main photo" [attr.aria-label]="'Make photo ' + (i + 1) + ' the main photo'"><i class="bi bi-star" aria-hidden="true"></i></button>
              <button type="button" (click)="move(i, i - 1)" title="Move earlier" [attr.aria-label]="'Move photo ' + (i + 1) + ' earlier'"><i class="bi bi-arrow-left" aria-hidden="true"></i></button>
            }
            @if (!last) { <button type="button" (click)="move(i, i + 1)" title="Move later" [attr.aria-label]="'Move photo ' + (i + 1) + ' later'"><i class="bi bi-arrow-right" aria-hidden="true"></i></button> }
            <button type="button" (click)="remove(i)" title="Remove" [attr.aria-label]="'Remove photo ' + (i + 1)"><i class="bi bi-trash3" aria-hidden="true"></i></button>
          </div>
        </div>
      }
      @for (w of waitingList(); track $index) { <div class="photo wait" aria-hidden="true"><span class="spinner-border"></span></div> }
      <label class="add" [class.bad]="invalid()">
        <i class="bi bi-cloud-arrow-up" aria-hidden="true"></i>
        <strong>{{ photos().length ? 'Add more' : 'Drop photos here, or choose them' }}</strong>
        @if (!photos().length) { <span>JPG, PNG, WebP or GIF, up to ${MAX_MB} MB each. Square photos fit best.</span> }
        <input #picker id="f-photos" type="file" class="visually-hidden" accept="image/png,image/jpeg,image/webp,image/gif" multiple (change)="pick($event)">
      </label>
    </div>

    <p class="visually-hidden" role="status">@if (waiting()) { Uploading {{ waiting() }} photos }</p>
    @for (m of problems(); track m) { <p class="err" role="alert">{{ m }}</p> }
    @if (invalid() && !photos().length) { <p class="err">Add at least one photo.</p> }

    @if (linking()) {
      <div class="link">
        <input type="url" class="form-control" [(ngModel)]="link" (keydown.enter)="$event.preventDefault(); addLink()" placeholder="https://…" aria-label="Link to a picture">
        <button type="button" class="btn btn-outline-primary" (click)="addLink()">Add</button>
        <button type="button" class="btn btn-link" (click)="linking.set(false)">Cancel</button>
      </div>
    } @else { <button type="button" class="btn btn-link use-link" (click)="linking.set(true)">Use a link to a picture instead</button> }
  `,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(clamp(132px, 11vw, 230px), 1fr)); gap: 0.75rem; }
    .grid.empty { grid-template-columns: 1fr; }
    .photo { position: relative; aspect-ratio: 1; overflow: hidden; border-radius: 16px; background: var(--adm-surface-3); cursor: grab; box-shadow: 0 3px 0 var(--adm-edge); }
    @media (min-width: 560px) { .photo.main { grid-area: span 2 / span 2; } }
    .photo:active { cursor: grabbing; }
    img { width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
    .wait { display: grid; place-items: center; cursor: default; }
    .tag, .warn { position: absolute; left: 0.5rem; top: 0.5rem; padding: 0.2rem 0.6rem; border-radius: 99px; background: #fff; color: var(--adm-ink); font-size: 0.76rem; font-weight: 800; }
    .warn { inset: auto 0.5rem 50%; border-radius: 10px; color: #9c1c22; text-align: center; }
    .tools { position: absolute; inset: auto 0.4rem 0.4rem; display: flex; justify-content: flex-end; gap: 4px; transition: opacity 0.18s ease; }
    .tools button { display: grid; place-items: center; width: 30px; height: 30px; border: 0; border-radius: 9px; background: rgb(255 255 255 / 0.94); color: var(--adm-ink); font-size: 0.85rem; }
    .tools button:hover { background: var(--adm-accent); color: #fff; }
    @media (hover: hover) { .tools { opacity: 0; } .photo:hover .tools, .tools:focus-within { opacity: 1; } }
    .add { position: relative; display: grid; align-content: center; justify-items: center; gap: 0.3rem; min-height: 132px; padding: 0.75rem; border: 2px dashed var(--adm-line-strong); border-radius: 16px; background: var(--adm-surface-2); color: var(--adm-muted); text-align: center; font-size: 0.86rem; cursor: pointer; transition: border-color 0.2s ease, background-color 0.2s ease; }
    .add i { font-size: 1.7rem; line-height: 1; color: var(--adm-accent); transition: transform 0.35s var(--adm-ease); }
    .add strong { color: var(--adm-ink); font-size: 0.92rem; }
    .empty .add { min-height: 230px; } .empty .add i { font-size: 2.8rem; } .empty .add strong { font-size: 1.1rem; }
    .add:hover, .add:focus-within, .dragging .add { border-color: var(--adm-accent); background: var(--adm-accent-soft); }
    .add:hover i, .dragging .add i { transform: translateY(-5px); }
    .add:focus-within { outline: 2px solid var(--adm-accent); outline-offset: 2px; }
    .add.bad { border-color: #c3262c; }
    .err { margin: 0.6rem 0 0; color: #b3261e; font-size: 0.88rem; font-weight: 600; }
    .use-link { margin-top: 0.4rem; padding-inline: 0; font-size: 0.88rem; font-weight: 700; color: var(--adm-accent); }
    .link { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.75rem; }
    .link input { flex: 1 1 220px; min-height: 44px; }
    .cdk-drag-preview { border-radius: 16px; box-shadow: var(--adm-float); } .cdk-drag-preview .tools { display: none; }
    .cdk-drag-placeholder { opacity: 0.3; }
    .cdk-drag-animating, .cdk-drop-list-dragging .photo:not(.cdk-drag-placeholder) { transition: transform 0.25s var(--adm-ease); }
    @media (prefers-reduced-motion: reduce) { .add i, .tools { transition: none; } }
  `,
})
export class ProductPhotosComponent {
  readonly photos = model.required<DraftPhoto[]>();
  readonly invalid = input(false);
  /** How many photos are still on their way. */
  readonly uploading = output<number>();

  protected readonly waiting = signal(0);
  protected readonly dragging = signal(false);
  protected readonly problems = signal<string[]>([]);
  protected readonly bad = signal(new Set<string>());
  protected readonly linking = signal(false);
  protected link = '';
  private readonly uploads = inject(UploadService);

  protected waitingList(): undefined[] { return Array(this.waiting()).fill(undefined); }

  protected over(e: DragEvent): void {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    this.dragging.set(true);
  }

  protected drop(e: DragEvent): void {
    e.preventDefault();
    this.dragging.set(false);
    this.send([...(e.dataTransfer?.files ?? [])]);
  }

  protected pick(e: Event): void {
    const field = e.target as HTMLInputElement;
    this.send([...(field.files ?? [])]);
    field.value = '';
  }

  private send(files: File[]): void {
    const no = files.map((f) => (!TYPES.includes(f.type) ? `${f.name} is not a JPG, PNG, WebP or GIF.` : f.size > MAX_MB * 1024 * 1024 ? `${f.name} is over ${MAX_MB} MB.` : ''));
    const good = files.filter((_, i) => !no[i]);
    this.problems.set(no.filter(Boolean));
    if (!good.length) return;
    this.wait(good.length);
    // One after the other, so they land in the order they were chosen.
    from(good).pipe(
      concatMap((f) => this.uploads.uploadProductImage(f).pipe(
        map((r) => (r.success ? this.uploads.absolute(r.data.url) : '')),
        catchError(() => of('')),
        map((url) => ({ url, name: f.name })),
        finalize(() => this.wait(-1)),
      )),
    ).subscribe(({ url, name }) => {
      if (url) this.photos.update((all) => [...all, { url, alt: '' }]);
      else this.problems.update((all) => [...all, `${name} was not uploaded. Please try again.`]);
    });
  }

  private wait(by: number): void {
    this.waiting.update((n) => n + by);
    this.uploading.emit(this.waiting());
  }

  protected addLink(): void {
    const url = this.link.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) return this.problems.set(['A link starts with https:// and has no spaces.']);
    if (this.photos().some((p) => p.url === url)) return this.problems.set(['That picture is already here.']);
    this.problems.set([]);
    this.photos.update((all) => [...all, { url, alt: '' }]);
    this.link = '';
    this.linking.set(false);
  }

  protected sort(e: CdkDragDrop<unknown>): void { this.move(e.previousIndex, e.currentIndex); }
  protected move(from: number, to: number): void {
    const all = [...this.photos()];
    moveItemInArray(all, from, to);
    this.photos.set(all);
  }
  protected remove(i: number): void { this.photos.update((all) => all.filter((_, at) => at !== i)); }
  protected broken(url: string): void { this.bad.update((s) => new Set(s).add(url)); }
}
