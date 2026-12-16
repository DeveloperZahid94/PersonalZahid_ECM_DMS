import { Component, inject, input, model, signal } from '@angular/core';
import { UploadService } from '../../core/services';

const MAX_MB = 5;

/** Picks a picture. It is uploaded the same way product and banner pictures are. */
@Component({
  selector: 'app-picture-field',
  template: `
    <div class="line">
      <span class="thumb">@if (url()) { <img [src]="url()" alt=""> } @else { <i class="bi bi-image" aria-hidden="true"></i> }</span>
      <div>
        <label class="btn btn-outline-secondary btn-sm" [class.disabled]="busy()">
          @if (busy()) { <span class="spinner-border spinner-border-sm"></span> Uploading } @else { <i class="bi bi-upload" aria-hidden="true"></i> {{ url() ? 'Change picture' : 'Upload picture' }} }
          <input type="file" class="visually-hidden" accept="image/png,image/jpeg,image/webp" [disabled]="busy()" (change)="pick($event)">
        </label>
        @if (url()) { <button type="button" class="btn btn-link btn-sm" (click)="url.set('')">{{ clearText() }}</button> }
        @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> } @else if (!url() && hint()) { <p>{{ hint() }}</p> }
      </div>
    </div>
  `,
  styles: `
    .line { display: flex; align-items: center; gap: 1rem; }
    .thumb { flex: none; display: grid; place-items: center; width: 96px; height: 72px; overflow: hidden; border-radius: 12px; background: var(--adm-surface-3); color: var(--adm-faint); font-size: 1.4rem; }
    img { width: 100%; height: 100%; object-fit: cover; }
    label { position: relative; cursor: pointer; }
    label:focus-within { outline: 2px solid var(--adm-accent); outline-offset: 2px; }
    .btn-link { color: var(--adm-accent); font-weight: 700; }
    p { margin: 0.4rem 0 0; font-size: 0.84rem; color: var(--adm-muted); }
    .problem { color: #b3261e; }
  `,
})
export class PictureFieldComponent {
  readonly url = model.required<string>();
  readonly hint = input('');
  readonly clearText = input('Remove');
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  private readonly uploads = inject(UploadService);

  protected pick(e: Event): void {
    const field = e.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) return this.problem.set(`Choose a picture under ${MAX_MB} MB.`);
    this.problem.set('');
    this.busy.set(true);
    this.uploads.uploadProductImage(file).subscribe({
      next: (r) => {
        this.busy.set(false);
        if (r.success) this.url.set(this.uploads.absolute(r.data.url));
        else this.problem.set(r.message || 'The picture was not uploaded.');
      },
      error: (err) => {
        this.busy.set(false);
        this.problem.set(err?.error?.message || 'The picture was not uploaded. Please try again.');
      },
    });
  }
}
