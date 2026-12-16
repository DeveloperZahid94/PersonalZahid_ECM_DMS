import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, FormArray, AbstractControl, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ProductTypePresetService } from '../../../core/services/product-type-preset.service';
import { ProductTypePreset, parseOptionTypes, parseAttributeDefs } from '../../../core/models';

@Component({
  selector: 'app-product-type-presets',
  standalone: true,
  imports: [CommonModule, RouterLink, ReactiveFormsModule, MatSnackBarModule],
  template: `
    <div class="ptp-page">
      <!-- Header -->
      <div class="ptp-header">
        <div>
          <a routerLink="/super-admin/dashboard" class="back-link"><i class="bi bi-arrow-left"></i> SuperAdmin</a>
          <h1>Product Type Presets</h1>
          <p>These are the "What are you selling?" quick-setup cards on the category form.</p>
        </div>
        @if (!editing()) {
          <button class="btn-primary" (click)="startCreate()"><i class="bi bi-plus-lg"></i> New preset</button>
        }
      </div>

      @if (loading()) {
        <div class="ptp-empty"><div class="spinner"></div></div>
      } @else if (editing()) {
        <!-- ===== Editor ===== -->
        <form class="ptp-card editor" [formGroup]="form">
          <div class="row g-3">
            <div class="col-md-6">
              <label>Title <span class="req">*</span></label>
              <input class="ctrl" formControlName="title" placeholder="e.g. By weight">
            </div>
            <div class="col-md-3">
              <label>Icon</label>
              <div class="icon-preview-row">
                <span class="icon-preview"><i class="bi {{ form.get('icon')?.value || 'bi-box-seam' }}"></i></span>
                <input class="ctrl" formControlName="icon" placeholder="bi-basket">
              </div>
              <small class="hint">Bootstrap icon name (<a href="https://icons.getbootstrap.com" target="_blank">browse</a>)</small>
            </div>
            <div class="col-md-3">
              <label>Order</label>
              <input type="number" class="ctrl" formControlName="displayOrder" min="0">
            </div>
            <div class="col-12">
              <label>Description</label>
              <input class="ctrl" formControlName="description" placeholder="Dry fruits, spices, grains — priced per kg">
            </div>
          </div>

          <!-- Pricing -->
          <div class="section">
            <h4>Pricing</h4>
            <div class="d-flex gap-2">
              <select class="ctrl" formControlName="pricingMode">
                <option value="fixed">Fixed price — you type the price</option>
                <option value="per_measure">Per measure — rate × amount (e.g. ₹/kg)</option>
              </select>
              @if (form.get('pricingMode')?.value === 'per_measure') {
                <select class="ctrl" formControlName="unitLabel" style="max-width:140px;">
                  <option value="kg">per kg</option>
                  <option value="g">per g</option>
                  <option value="litre">per litre</option>
                  <option value="ml">per ml</option>
                  <option value="piece">per piece</option>
                  <option value="dozen">per dozen</option>
                </select>
              }
            </div>
          </div>

          <!-- Variant options -->
          <div class="section">
            <div class="section-head">
              <h4>Options customers pick</h4>
              <button type="button" class="btn-ghost" (click)="addDimension()">+ Add option</button>
            </div>
            @if (dimensions.length === 0) {
              <p class="muted">No options — products get a single price &amp; stock.</p>
            } @else {
              <div formArrayName="dimensions" class="builder">
                <div class="builder-head">
                  <span>Name</span><span>How chosen</span><span>Choices</span><span>Priced</span><span></span>
                </div>
                @for (dim of dimensions.controls; track $index; let i = $index) {
                  <div [formGroupName]="i" class="builder-row">
                    <input class="ctrl" formControlName="name" placeholder="e.g. Weight">
                    <select class="ctrl" formControlName="inputType">
                      <option value="list">Pick from a list</option>
                      <option value="measure">Weight / volume</option>
                      <option value="swatch">Colour swatch</option>
                    </select>
                    <div class="chips">
                      @for (chip of chipList(dim.get('presets')); track chip; let ci = $index) {
                        <span class="chip">{{ chip }}<button type="button" (click)="removeChip(dim.get('presets'), ci)">✕</button></span>
                      }
                      <input #dc class="chip-in" placeholder="type & Enter"
                             (keydown)="onChipKeydown($event, dim.get('presets'), dc)"
                             (blur)="addChip(dim.get('presets'), dc.value); dc.value=''">
                    </div>
                    <label class="mid"><input type="checkbox" formControlName="affectsPrice"></label>
                    <button type="button" class="btn-del" (click)="removeDimension(i)">✕</button>
                  </div>
                }
              </div>
            }
          </div>

          <!-- Attributes -->
          <div class="section">
            <div class="section-head">
              <h4>Extra details <span class="muted">(optional)</span></h4>
              <button type="button" class="btn-ghost" (click)="addAttribute()">+ Add detail</button>
            </div>
            @if (attributesArr.length === 0) {
              <p class="muted">No extra details.</p>
            } @else {
              <div formArrayName="attributes" class="builder">
                <div class="builder-head attr">
                  <span>Name</span><span>Kind</span><span>Choices</span><span>Filter</span><span>Show</span><span></span>
                </div>
                @for (attr of attributesArr.controls; track $index; let i = $index) {
                  <div [formGroupName]="i" class="builder-row attr">
                    <input class="ctrl" formControlName="name" placeholder="e.g. Origin">
                    <select class="ctrl" formControlName="dataType">
                      <option value="text">Text</option><option value="number">Number</option>
                      <option value="bool">Yes / No</option><option value="select">Choose one</option>
                    </select>
                    @if (attr.get('dataType')?.value === 'select') {
                      <div class="chips">
                        @for (chip of chipList(attr.get('options')); track chip; let ci = $index) {
                          <span class="chip">{{ chip }}<button type="button" (click)="removeChip(attr.get('options'), ci)">✕</button></span>
                        }
                        <input #ac class="chip-in" placeholder="type & Enter"
                               (keydown)="onChipKeydown($event, attr.get('options'), ac)"
                               (blur)="addChip(attr.get('options'), ac.value); ac.value=''">
                      </div>
                    } @else { <span class="muted mid">—</span> }
                    <label class="mid"><input type="checkbox" formControlName="filterable"></label>
                    <label class="mid"><input type="checkbox" formControlName="showOnStorefront"></label>
                    <button type="button" class="btn-del" (click)="removeAttribute(i)">✕</button>
                  </div>
                }
              </div>
            }
          </div>

          <div class="editor-actions">
            <label class="active-toggle"><input type="checkbox" formControlName="isActive"> Active</label>
            <div class="d-flex gap-2">
              <button type="button" class="btn-ghost" (click)="cancelEdit()">Cancel</button>
              <button type="button" class="btn-primary" (click)="save()" [disabled]="saving() || !form.get('title')?.value?.trim()">
                @if (saving()) { <span class="spinner sm"></span> }
                {{ editingId() ? 'Update preset' : 'Create preset' }}
              </button>
            </div>
          </div>
        </form>
      } @else {
        <!-- ===== List ===== -->
        @if (presets().length === 0) {
          <div class="ptp-empty">
            <i class="bi bi-ui-checks-grid"></i>
            <p>No presets yet.</p>
            <button class="btn-primary" (click)="startCreate()">Create the first one</button>
          </div>
        } @else {
          <div class="ptp-grid">
            @for (p of presets(); track p.id) {
              <div class="ptp-card preset" [class.inactive]="!p.isActive">
                <div class="preset-top">
                  <span class="preset-icon"><i class="bi {{ p.icon }}"></i></span>
                  <div class="preset-actions">
                    <button (click)="startEdit(p)" title="Edit"><i class="bi bi-pencil"></i></button>
                    <button class="del" (click)="openDelete(p)" title="Delete"><i class="bi bi-trash"></i></button>
                  </div>
                </div>
                <h3>{{ p.title }}</h3>
                <p class="preset-desc">{{ p.description }}</p>
                <div class="preset-meta">
                  <span class="pill">{{ p.pricingMode === 'per_measure' ? ('Per ' + (p.unitLabel || 'unit')) : 'Fixed price' }}</span>
                  @for (d of dims(p); track d) { <span class="pill light">{{ d }}</span> }
                </div>
                <!-- On/off: shown to admins on the category form when on (like menu access) -->
                <div class="preset-foot">
                  <label class="toggle-switch" (click)="$event.stopPropagation()">
                    <input type="checkbox" [checked]="p.isActive" (change)="toggleActive(p)">
                    <span class="slider"></span>
                  </label>
                  <span class="toggle-label" [class.on]="p.isActive">
                    {{ p.isActive ? 'Shown to admins' : 'Hidden from admins' }}
                  </span>
                </div>
              </div>
            }
          </div>
        }
      }

      <!-- ===== Two-step delete confirmation ===== -->
      @if (deleteTarget(); as target) {
        <div class="modal-overlay" (click)="cancelDelete()">
          <div class="modal-box" (click)="$event.stopPropagation()">
            @if (deleteStage() === 1) {
              <div class="modal-icon warn"><i class="bi bi-exclamation-triangle"></i></div>
              <h3>Delete "{{ target.title }}"?</h3>
              <p>It will be removed from the category form's quick-setup cards. Categories already created keep their settings. <br>Consider turning it <strong>off</strong> instead to just hide it.</p>
              <div class="modal-actions">
                <button class="btn-ghost" (click)="cancelDelete()">Cancel</button>
                <button class="btn-warn" (click)="deleteStage.set(2)">Continue</button>
              </div>
            } @else {
              <div class="modal-icon danger"><i class="bi bi-trash"></i></div>
              <h3>This can't be undone</h3>
              <p>Permanently delete the <strong>{{ target.title }}</strong> preset?</p>
              <div class="modal-actions">
                <button class="btn-ghost" (click)="cancelDelete()">Keep it</button>
                <button class="btn-danger" (click)="confirmDelete()" [disabled]="deleting()">
                  @if (deleting()) { <span class="spinner sm"></span> }
                  Yes, delete permanently
                </button>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .ptp-page { max-width: 1000px; margin: 0 auto; padding: 2rem 1.5rem 4rem; }
    .ptp-header { display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; margin-bottom:1.5rem; }
    .ptp-header h1 { font-size:1.5rem; font-weight:700; color:var(--adm-ink); margin:.25rem 0; }
    .ptp-header p { color:var(--adm-muted); margin:0; }
    .back-link { color:var(--adm-accent); text-decoration:none; font-size:.8125rem; font-weight:600; }
    .btn-primary { display:inline-flex; align-items:center; gap:.4rem; background:var(--adm-accent); color:#fff; border:none; border-radius:8px; padding:.6rem 1.1rem; font-weight:600; cursor:pointer; }
    .btn-primary:hover:not(:disabled){ background:var(--adm-accent-strong); } .btn-primary:disabled{ opacity:.5; cursor:not-allowed; }
    .btn-ghost { background:#fff; border:1px solid var(--adm-line-strong); border-radius:8px; padding:.5rem .9rem; font-weight:600; color:var(--adm-ink-2); cursor:pointer; }
    .btn-ghost:hover { background:var(--adm-surface-3); }

    .ptp-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:1rem; }
    .ptp-card { background:#fff; border:1px solid var(--adm-line); border-radius:12px; padding:1.25rem; }
    .preset.inactive { opacity:.65; }
    .preset-top { display:flex; justify-content:space-between; align-items:center; margin-bottom:.5rem; }
    .preset-icon { width:44px; height:44px; display:flex; align-items:center; justify-content:center; border-radius:10px; background:var(--adm-accent-soft); color:var(--adm-accent); font-size:1.25rem; }
    .preset-actions button { border:none; background:transparent; color:var(--adm-muted); cursor:pointer; padding:.35rem; border-radius:6px; }
    .preset-actions button:hover { background:var(--adm-surface-3); color:var(--adm-ink); }
    .preset-actions .del:hover { background:#fee2e2; color:#dc2626; }
    .preset h3 { font-size:1.05rem; font-weight:700; color:var(--adm-ink); margin:0 0 .25rem; }
    .preset-desc { color:var(--adm-muted); font-size:.85rem; margin:0 0 .75rem; min-height:2.4em; }
    .preset-meta { display:flex; flex-wrap:wrap; gap:.35rem; }
    .pill { font-size:.7rem; font-weight:600; padding:.2rem .55rem; border-radius:999px; background:#dbeafe; color:#1e40af; }
    .pill.light { background:#f3f4f6; color:var(--adm-ink-2); }
    .badge-off { font-size:.65rem; font-weight:700; background:#f3f4f6; color:var(--adm-muted); padding:.1rem .4rem; border-radius:4px; vertical-align:middle; }

    .editor { padding:1.5rem; }
    .editor label { display:block; font-size:.8125rem; font-weight:600; color:var(--adm-ink-2); margin-bottom:.35rem; }
    .req { color:#dc2626; }
    .ctrl { width:100%; padding:.55rem .75rem; border:1px solid var(--adm-line-strong); border-radius:6px; font-size:.875rem; background:#fff; }
    .ctrl:focus { border-color:var(--adm-accent); box-shadow:0 0 0 3px rgba(var(--adm-accent-rgb), .1); outline:none; }
    .hint { color:var(--adm-faint); font-size:.72rem; } .hint a { color:var(--adm-accent); }
    .icon-preview-row { display:flex; gap:.4rem; align-items:center; }
    .icon-preview { flex:0 0 auto; width:38px; height:38px; display:flex; align-items:center; justify-content:center; border:1px solid var(--adm-line); border-radius:6px; color:var(--adm-accent); }
    .section { margin-top:1.5rem; padding-top:1.25rem; border-top:1px solid #eef0f2; }
    .section h4 { font-size:.95rem; font-weight:600; color:var(--adm-ink); margin:0 0 .5rem; }
    .section-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:.5rem; }
    .muted { color:var(--adm-faint); font-size:.8rem; } .mid { display:flex; justify-content:center; align-items:center; }
    .row { display:flex; flex-wrap:wrap; margin:0 -.5rem; } .row > [class^='col-'] { padding:0 .5rem; }
    .row.g-3 > [class^='col-'] { margin-bottom:.75rem; }
    .col-12{flex:0 0 100%;max-width:100%;} .col-md-6{flex:0 0 50%;max-width:50%;} .col-md-3{flex:0 0 25%;max-width:25%;}
    @media(max-width:768px){ .col-md-6,.col-md-3{flex:0 0 100%;max-width:100%;} }

    .builder { display:flex; flex-direction:column; gap:.5rem; }
    .builder-head, .builder-row { display:grid; grid-template-columns:1.3fr 1.2fr 1.6fr 56px 32px; gap:.5rem; align-items:center; }
    .builder-head.attr, .builder-row.attr { grid-template-columns:1.3fr 1.2fr 1.6fr 52px 52px 32px; }
    .builder-head { font-size:.68rem; text-transform:uppercase; letter-spacing:.04em; color:var(--adm-faint); font-weight:600; }
    .builder-head span:nth-child(n+4){ text-align:center; }
    .btn-del { border:1px solid #fecaca; background:#fff; color:#dc2626; border-radius:6px; padding:.3rem .5rem; cursor:pointer; }

    .chips { display:flex; flex-wrap:wrap; align-items:center; gap:.25rem; min-height:38px; padding:.25rem .4rem; border:1px solid var(--adm-line-strong); border-radius:6px; background:#fff; }
    .chips:focus-within { border-color:var(--adm-accent); box-shadow:0 0 0 3px rgba(var(--adm-accent-rgb), .1); }
    .chip { display:inline-flex; align-items:center; gap:.25rem; padding:.1rem .25rem .1rem .5rem; background:var(--adm-accent-soft); color:#3730a3; border:1px solid var(--adm-accent-soft); border-radius:999px; font-size:.72rem; font-weight:600; }
    .chip button { border:none; background:transparent; color:var(--adm-accent); cursor:pointer; font-size:.65rem; }
    .chip-in { flex:1 1 60px; min-width:60px; border:none; outline:none; font-size:.8rem; padding:.15rem; }

    .editor-actions { display:flex; justify-content:space-between; align-items:center; margin-top:1.5rem; padding-top:1.25rem; border-top:1px solid #eef0f2; }
    .active-toggle { display:flex; align-items:center; gap:.4rem; font-weight:600; color:var(--adm-ink-2); margin:0; }

    /* On/off toggle (mirrors Menu Access) */
    .preset-foot { display:flex; align-items:center; gap:.5rem; margin-top:1rem; padding-top:.85rem; border-top:1px solid #f1f3f5; }
    .toggle-switch { position:relative; display:inline-block; width:42px; height:22px; flex:0 0 auto; }
    .toggle-switch input { opacity:0; width:0; height:0; }
    .toggle-switch .slider { position:absolute; cursor:pointer; inset:0; background:var(--adm-line-strong); border-radius:22px; transition:.25s; }
    .toggle-switch .slider:before { content:""; position:absolute; height:16px; width:16px; left:3px; top:3px; background:#fff; border-radius:50%; transition:.25s; box-shadow:0 1px 2px rgba(0,0,0,.25); }
    .toggle-switch input:checked + .slider { background:#22c55e; }
    .toggle-switch input:checked + .slider:before { transform:translateX(20px); }
    .toggle-label { font-size:.8rem; font-weight:600; color:var(--adm-faint); }
    .toggle-label.on { color:#15803d; }

    /* Delete modal */
    .modal-overlay { position:fixed; inset:0; background:rgba(17,24,39,.55); display:flex; align-items:center; justify-content:center; z-index:1200; padding:1rem; }
    .modal-box { background:#fff; border-radius:14px; padding:2rem; max-width:420px; width:100%; text-align:center; box-shadow:0 20px 50px rgba(0,0,0,.3); }
    .modal-icon { width:60px; height:60px; margin:0 auto 1rem; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:1.6rem; }
    .modal-icon.warn { background:#fef3c7; color:#d97706; }
    .modal-icon.danger { background:#fee2e2; color:#dc2626; }
    .modal-box h3 { font-size:1.15rem; font-weight:700; color:var(--adm-ink); margin:0 0 .5rem; }
    .modal-box p { color:var(--adm-muted); font-size:.9rem; margin:0 0 1.5rem; line-height:1.5; }
    .modal-actions { display:flex; gap:.6rem; justify-content:center; }
    .btn-warn { background:#f59e0b; color:#fff; border:none; border-radius:8px; padding:.6rem 1.1rem; font-weight:600; cursor:pointer; }
    .btn-warn:hover { background:#d97706; }
    .btn-danger { background:#dc2626; color:#fff; border:none; border-radius:8px; padding:.6rem 1.1rem; font-weight:600; cursor:pointer; }
    .btn-danger:hover:not(:disabled) { background:#b91c1c; } .btn-danger:disabled { opacity:.6; cursor:not-allowed; }

    .ptp-empty { text-align:center; padding:4rem 2rem; color:var(--adm-faint); }
    .ptp-empty i { font-size:3rem; display:block; margin-bottom:.75rem; }
    .spinner { width:2rem; height:2rem; border:3px solid var(--adm-line); border-top-color:var(--adm-accent); border-radius:50%; animation:spin .7s linear infinite; margin:0 auto; }
    .spinner.sm { width:.9rem; height:.9rem; border-width:2px; display:inline-block; vertical-align:middle; }
    @keyframes spin { to { transform:rotate(360deg); } }
  `]
})
export class ProductTypePresetsComponent implements OnInit {
  private fb = inject(FormBuilder);
  private service = inject(ProductTypePresetService);
  private snackBar = inject(MatSnackBar);

  loading = signal(true);
  saving = signal(false);
  deleting = signal(false);
  editing = signal(false);
  editingId = signal<string | null>(null);
  private editingKey = '';
  presets = signal<ProductTypePreset[]>([]);

  // Two-step delete confirmation state.
  deleteTarget = signal<ProductTypePreset | null>(null);
  deleteStage = signal<1 | 2>(1);

  form: FormGroup = this.fb.group({
    title: ['', Validators.required],
    icon: ['bi-box-seam'],
    description: [''],
    pricingMode: ['fixed'],
    unitLabel: ['kg'],
    dimensions: this.fb.array([]),
    attributes: this.fb.array([]),
    displayOrder: [0],
    isActive: [true]
  });

  get dimensions(): FormArray { return this.form.get('dimensions') as FormArray; }
  get attributesArr(): FormArray { return this.form.get('attributes') as FormArray; }

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.service.getAll(true).subscribe({
      next: res => { this.presets.set(res.success ? res.data : []); this.loading.set(false); },
      error: () => { this.presets.set([]); this.loading.set(false); }
    });
  }

  /** Variant-option names for a preset card's meta pills. */
  dims(p: ProductTypePreset): string[] {
    return parseOptionTypes(p.optionTypes).map(d => d.name);
  }

  // ---- Builder rows ----
  private newDimension(d?: any): FormGroup {
    return this.fb.group({
      name: [d?.name || '', Validators.required],
      inputType: [d?.inputType || 'list'],
      presets: [(d?.presets || []).join(', ')],
      affectsPrice: [d?.affectsPrice ?? false]
    });
  }
  addDimension(): void { this.dimensions.push(this.newDimension()); }
  removeDimension(i: number): void { this.dimensions.removeAt(i); }

  private newAttribute(a?: any): FormGroup {
    return this.fb.group({
      name: [a?.name || '', Validators.required],
      dataType: [a?.dataType || 'text'],
      options: [(a?.options || []).join(', ')],
      filterable: [a?.filterable ?? false],
      showOnStorefront: [a?.showOnStorefront ?? true]
    });
  }
  addAttribute(): void { this.attributesArr.push(this.newAttribute()); }
  removeAttribute(i: number): void { this.attributesArr.removeAt(i); }

  // ---- Chip inputs ----
  chipList(ctrl: AbstractControl | null): string[] {
    return String(ctrl?.value || '').split(',').map(s => s.trim()).filter(Boolean);
  }
  addChip(ctrl: AbstractControl | null, value: string): void {
    if (!ctrl) return;
    const v = (value || '').trim(); if (!v) return;
    const list = this.chipList(ctrl);
    if (!list.some(x => x.toLowerCase() === v.toLowerCase())) list.push(v);
    ctrl.setValue(list.join(', '));
  }
  removeChip(ctrl: AbstractControl | null, i: number): void {
    if (!ctrl) return;
    const list = this.chipList(ctrl); list.splice(i, 1); ctrl.setValue(list.join(', '));
  }
  onChipKeydown(e: KeyboardEvent, ctrl: AbstractControl | null, input: HTMLInputElement): void {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); this.addChip(ctrl, input.value); input.value = ''; }
    else if (e.key === 'Backspace' && !input.value) { const l = this.chipList(ctrl); if (l.length) this.removeChip(ctrl, l.length - 1); }
  }

  // ---- Create / edit / save / delete ----
  startCreate(): void {
    this.editingId.set(null);
    this.resetForm();
    this.editing.set(true);
  }

  startEdit(p: ProductTypePreset): void {
    this.editingId.set(p.id);
    this.editingKey = p.presetKey;   // preserve the key (esp. 'custom') on save
    this.resetForm();
    this.form.patchValue({
      title: p.title, icon: p.icon || 'bi-box-seam', description: p.description || '',
      pricingMode: p.pricingMode || 'fixed', unitLabel: p.unitLabel || 'kg',
      displayOrder: p.displayOrder || 0, isActive: p.isActive
    });
    parseOptionTypes(p.optionTypes).forEach(d => this.dimensions.push(this.newDimension(d)));
    parseAttributeDefs(p.attributes).forEach(a => this.attributesArr.push(this.newAttribute(a)));
    this.editing.set(true);
  }

  cancelEdit(): void { this.editing.set(false); }

  private resetForm(): void {
    while (this.dimensions.length) this.dimensions.removeAt(0);
    while (this.attributesArr.length) this.attributesArr.removeAt(0);
    this.form.reset({ title: '', icon: 'bi-box-seam', description: '', pricingMode: 'fixed', unitLabel: 'kg', displayOrder: 0, isActive: true });
  }

  save(): void {
    if (this.form.invalid) {
      this.snackBar.open('Title and each option/detail name are required', 'Close', { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' });
      return;
    }
    const v = this.form.value;
    const dimensions = (v.dimensions || []).map((d: any) => ({
      name: (d.name || '').trim(),
      inputType: d.inputType,
      presets: (d.presets || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      affectsPrice: !!d.affectsPrice
    })).filter((d: any) => d.name);
    const attributes = (v.attributes || []).map((a: any) => ({
      name: (a.name || '').trim(),
      dataType: a.dataType,
      options: (a.options || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      filterable: !!a.filterable,
      showOnStorefront: !!a.showOnStorefront
    })).filter((a: any) => a.name);

    const id = this.editingId();
    const payload = {
      // Preserve the existing key on edit (keeps 'custom' special); let the backend
      // generate one on create.
      presetKey: id ? this.editingKey : undefined,
      title: v.title.trim(),
      icon: (v.icon || 'bi-box-seam').trim(),
      description: v.description?.trim() || undefined,
      pricingMode: v.pricingMode || 'fixed',
      unitLabel: v.pricingMode === 'per_measure' ? (v.unitLabel || 'kg') : undefined,
      optionTypes: JSON.stringify(dimensions),
      attributes: JSON.stringify(attributes),
      displayOrder: Number(v.displayOrder) || 0,
      isActive: v.isActive ?? true
    };

    this.saving.set(true);
    const req = id ? this.service.update(id, payload) : this.service.create(payload);
    req.subscribe({
      next: (res: any) => {
        this.saving.set(false);
        this.snackBar.open(res?.message || 'Saved', 'Close', { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' });
        this.editing.set(false);
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.snackBar.open(err.error?.message || 'Failed to save preset', 'Close', { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' });
      }
    });
  }

  /** Flip a preset's visibility to admins (like a menu item on/off). */
  toggleActive(p: ProductTypePreset): void {
    const next = !p.isActive;
    const payload = {
      presetKey: p.presetKey,
      title: p.title,
      icon: p.icon,
      description: p.description,
      pricingMode: p.pricingMode,
      unitLabel: p.unitLabel,
      optionTypes: p.optionTypes,
      attributes: p.attributes,
      displayOrder: p.displayOrder,
      isActive: next
    };
    // Optimistic local update so the toggle feels instant.
    this.presets.update(list => list.map(x => x.id === p.id ? { ...x, isActive: next } : x));
    this.service.update(p.id, payload).subscribe({
      next: () => this.snackBar.open(next ? 'Preset is now shown to admins' : 'Preset hidden from admins', 'Close', { duration: 2500, horizontalPosition: 'end', verticalPosition: 'top' }),
      error: (err) => {
        // Revert on failure.
        this.presets.update(list => list.map(x => x.id === p.id ? { ...x, isActive: p.isActive } : x));
        this.snackBar.open(err.error?.message || 'Failed to update', 'Close', { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' });
      }
    });
  }

  // ---- Two-step delete ----
  openDelete(p: ProductTypePreset): void { this.deleteTarget.set(p); this.deleteStage.set(1); }
  cancelDelete(): void { this.deleteTarget.set(null); this.deleteStage.set(1); }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target) return;
    this.deleting.set(true);
    this.service.delete(target.id).subscribe({
      next: (res: any) => {
        this.deleting.set(false);
        this.cancelDelete();
        this.snackBar.open(res?.message || 'Deleted', 'Close', { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' });
        this.load();
      },
      error: (err) => {
        this.deleting.set(false);
        this.snackBar.open(err.error?.message || 'Failed to delete', 'Close', { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' });
      }
    });
  }
}
