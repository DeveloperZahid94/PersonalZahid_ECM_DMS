import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, AbstractControl, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CategoryService } from '../../../core/services/category.service';
import { ProductTypePresetService } from '../../../core/services/product-type-preset.service';
import { CategoryDto, CategorySaveDto, CategoryVariantType, ProductTypePreset, parseOptionTypes, parseAttributeDefs } from '../../../core/models';

@Component({
  selector: 'app-category-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatSnackBarModule
  ],
  template: `
    <div class="box">
      <header>
        <h2>{{ isEdit ? 'Edit category' : 'New category' }}</h2>
        <button type="button" class="btn-close" mat-dialog-close aria-label="Close"></button>
      </header>

      <form class="body" [formGroup]="form" id="category-form" (ngSubmit)="save()">
        <!-- What it is called -->
        <section class="basics">
          <div>
            <label class="form-label" for="c-name">Name</label>
            <input id="c-name" class="form-control" formControlName="name" maxlength="200" autocomplete="off" placeholder="Dry Fruits"
                   [class.is-invalid]="form.get('name')?.invalid && form.get('name')?.touched">
            @if (form.get('name')?.hasError('required') && form.get('name')?.touched) { <p class="err">Enter a name.</p> }
          </div>
          <div>
            <label class="form-label" for="c-slug">Web address</label>
            <input id="c-slug" class="form-control" formControlName="slug" placeholder="Made from the name">
          </div>
          <div>
            <label class="form-label" for="c-text">Description <em>optional</em></label>
            <textarea id="c-text" class="form-control" formControlName="description" rows="3" placeholder="Shown on the category page"></textarea>
          </div>
          <div class="pair">
            <div>
              <label class="form-label" for="c-order">Position</label>
              <input id="c-order" type="number" class="form-control" formControlName="displayOrder" min="0" placeholder="0">
            </div>
            <label class="form-check form-switch">
              <input class="form-check-input" type="checkbox" role="switch" formControlName="isActive"> Show in the shop
            </label>
          </div>
        </section>

        <!-- How its products are sold -->
        <section class="setup">
          <div>
            <h3>What are you selling?</h3>
            <div class="presets" role="group" aria-label="What are you selling?">
              @for (p of presets(); track p.id) {
                <button type="button" class="preset" [class.on]="selectedPreset === p.presetKey" [attr.aria-pressed]="selectedPreset === p.presetKey" [title]="p.description || ''" (click)="applyPreset(p.presetKey)">
                  <i class="bi {{ p.icon }}" aria-hidden="true"></i><span><strong>{{ p.title }}</strong><small>{{ p.description }}</small></span>
                </button>
              }
            </div>
          </div>

          @if (!selectedPreset) {
            <p class="blank"><i class="bi bi-arrow-up" aria-hidden="true"></i> Pick the closest match. The sizes and prices are then set up for you, and you can change them here.</p>
          } @else {
            <div class="price-line">
              <label for="c-mode"><h3>Price</h3></label>
              <select id="c-mode" class="form-select" formControlName="pricingMode">
                <option value="fixed">Fixed: you type the price of each product</option>
                <option value="per_measure">By amount: a rate, such as ₹ per kg</option>
              </select>
              @if (form.get('pricingMode')?.value === 'per_measure') {
                <select class="form-select unit" formControlName="unitLabel" aria-label="Rate is per">
                  <option value="kg">per kg</option><option value="g">per g</option><option value="litre">per litre</option><option value="ml">per ml</option><option value="piece">per piece</option><option value="dozen">per dozen</option>
                </select>
              }
            </div>

            <div formArrayName="dimensions">
              <div class="bar"><h3>What customers choose</h3><button type="button" class="btn btn-outline-secondary btn-sm" (click)="addDimension()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Add a choice</button></div>
              @if (!dimensions.length) { <p class="none">Nothing to choose: each product has one price and one stock.</p> }
              @else {
                <div class="row-head dim" aria-hidden="true"><span>Called</span><span>Kind</span><span>Choices</span><span>Own price</span></div>
                @for (dim of dimensions.controls; track dim; let i = $index) {
                  <div [formGroupName]="i" class="line dim">
                    <input class="form-control" formControlName="name" placeholder="Weight" aria-label="Called">
                    <select class="form-select" formControlName="inputType" aria-label="Kind"><option value="list">From a list</option><option value="measure">Weight or volume</option><option value="swatch">Colour</option></select>
                    <div class="chips">
                      @for (chip of chipList(dim.get('presets')); track chip; let ci = $index) { <span class="chip">{{ chip }}<button type="button" (click)="removeChip(dim.get('presets'), ci)" [attr.aria-label]="'Remove ' + chip">✕</button></span> }
                      <input #dimChip placeholder="Type, then Enter" aria-label="Add a choice" (keydown)="onChipKeydown($event, dim.get('presets'), dimChip)" (blur)="addChip(dim.get('presets'), dimChip.value); dimChip.value=''">
                    </div>
                    <label class="tick" title="Each choice has its own price"><input type="checkbox" class="form-check-input" formControlName="affectsPrice"><span>Own price</span></label>
                    <button type="button" class="drop" (click)="removeDimension(i)" aria-label="Remove this choice"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
                  </div>
                }
              }
            </div>

            <div formArrayName="attributes">
              <div class="bar"><h3>Extra details <em>optional</em></h3><button type="button" class="btn btn-outline-secondary btn-sm" (click)="addAttribute()"><i class="bi bi-plus-lg" aria-hidden="true"></i> Add a detail</button></div>
              @if (!attributesArr.length) { <p class="none">Facts for the product page, such as Origin or Brand.</p> }
              @else {
                <div class="row-head attr" aria-hidden="true"><span>Called</span><span>Kind</span><span>Choices</span><span>Filter</span><span>Show</span></div>
                @for (attr of attributesArr.controls; track attr; let i = $index) {
                  <div [formGroupName]="i" class="line attr">
                    <input class="form-control" formControlName="name" placeholder="Origin" aria-label="Called">
                    <select class="form-select" formControlName="dataType" aria-label="Kind"><option value="text">Text</option><option value="number">Number</option><option value="bool">Yes or no</option><option value="select">Choose one</option></select>
                    @if (attr.get('dataType')?.value === 'select') {
                      <div class="chips">
                        @for (chip of chipList(attr.get('options')); track chip; let ci = $index) { <span class="chip">{{ chip }}<button type="button" (click)="removeChip(attr.get('options'), ci)" [attr.aria-label]="'Remove ' + chip">✕</button></span> }
                        <input #attrChip placeholder="Type, then Enter" aria-label="Add a choice" (keydown)="onChipKeydown($event, attr.get('options'), attrChip)" (blur)="addChip(attr.get('options'), attrChip.value); attrChip.value=''">
                      </div>
                    } @else { <span class="na">Typed on each product</span> }
                    <label class="tick" title="Customers can filter by this"><input type="checkbox" class="form-check-input" formControlName="filterable"><span>Filter</span></label>
                    <label class="tick" title="Shown on the product page"><input type="checkbox" class="form-check-input" formControlName="showOnStorefront"><span>Show</span></label>
                    <button type="button" class="drop" (click)="removeAttribute(i)" aria-label="Remove this detail"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
                  </div>
                }
              }
            </div>
          }
        </section>
      </form>

      <footer>
        <button type="button" class="btn btn-outline-secondary" mat-dialog-close [disabled]="saving">Cancel</button>
        <button type="submit" form="category-form" class="btn btn-primary" [disabled]="saving || !form.valid || !form.get('name')?.value?.trim()">
          @if (saving) { <span class="spinner-border spinner-border-sm"></span> } {{ isEdit ? 'Save category' : 'Add category' }}
        </button>
      </footer>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .box { display: flex; flex-direction: column; max-height: calc(100dvh - 2rem); background: var(--adm-surface); color: var(--adm-ink); }
    header, footer { flex: none; display: flex; align-items: center; gap: 0.75rem; padding: 0.65rem 1.4rem; }
    header { justify-content: space-between; border-bottom: 1px solid var(--adm-line); }
    footer { justify-content: flex-end; padding-block: 0.6rem 0.75rem; border-top: 1px solid var(--adm-line); }
    h2 { margin: 0; font-size: 1.2rem; font-weight: 800; letter-spacing: -0.02em; }
    h3 { margin: 0; font-size: 0.95rem; font-weight: 800; letter-spacing: -0.01em; }
    em { font-style: normal; font-weight: 500; color: var(--adm-muted); }
    p { margin: 0; }
    .err { margin-top: 0.3rem; color: #b3261e; font-size: 0.85rem; font-weight: 600; }

    .body { flex: 0 1 auto; min-height: 0; overflow-y: auto; display: grid; grid-template-columns: minmax(0, 1fr); }
    .basics, .setup { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 0.9rem; padding: 0.9rem 1.4rem; }
    .setup { gap: 0.75rem; }
    @media (min-width: 900px) {
      .body { grid-template-columns: 310px minmax(0, 1fr); }
      .basics { background: var(--adm-surface-2); border-right: 1px solid var(--adm-line); }
    }
    .form-label { margin-bottom: 0.3rem; }
    .form-control, .form-select { min-height: 42px; background-color: #fff; }
    .pair { display: grid; grid-template-columns: 78px auto; justify-content: space-between; gap: 0.75rem; align-items: end; }
    .pair .form-check { margin: 0 0 0.6rem; font-weight: 600; white-space: nowrap; cursor: pointer; }

    .presets { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 0.6rem; margin-top: 0.6rem; }
    .preset {
      display: flex; align-items: center; gap: 0.7rem; min-width: 0; padding: 0.6rem 0.75rem; border: 1px solid var(--adm-line-strong); border-radius: 14px; background: #fff; color: var(--adm-ink); text-align: left; box-shadow: 0 2px 0 var(--adm-edge); transition: border-color 0.2s ease, background-color 0.2s ease;
    }
    .preset > i { flex: none; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 11px; background: var(--adm-accent-soft); color: var(--adm-accent); font-size: 1.1rem; }
    .preset span { min-width: 0; }
    .preset strong { display: block; font-size: 0.92rem; line-height: 1.25; }
    .preset small { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; color: var(--adm-muted); font-size: 0.76rem; line-height: 1.3; }
    .preset:hover { border-color: var(--adm-accent); }
    .preset.on { border-color: var(--adm-accent); background: var(--adm-accent-soft); box-shadow: 0 0 0 2px rgba(var(--adm-accent-rgb), 0.25); }
    .preset.on > i { background: var(--adm-accent); color: #fff; }
    .blank { padding: 1.4rem; border: 2px dashed var(--adm-line-strong); border-radius: 16px; color: var(--adm-muted); }
    .blank i { margin-right: 0.4rem; color: var(--adm-accent); }

    .price-line { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 0.9rem; }
    .price-line .form-select { flex: 1 1 260px; width: auto; min-width: 0; max-width: 100%; }
    .price-line .unit { flex: 0 1 140px; }
    .bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 0.45rem; }
    .none, .na { color: var(--adm-muted); font-size: 0.88rem; }
    .row-head { display: none; }
    .line { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 36px; gap: 0.5rem; align-items: center; padding: 0.7rem; border: 1px solid var(--adm-line); border-radius: 14px; background: var(--adm-surface-2); }
    .line + .line { margin-top: 0.4rem; }
    .chips, .na { grid-column: 1 / -1; }
    .line .drop { grid-area: 1 / 3; }
    .tick { display: flex; align-items: center; gap: 0.4rem; font-size: 0.86rem; font-weight: 600; cursor: pointer; }
    .tick input { width: 1.15rem; height: 1.15rem; margin: 0; }
    @media (min-width: 700px) {
      .row-head, .line { display: grid; gap: 0.6rem; align-items: center; }
      .dim { grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 2fr) 70px 34px; }
      .attr { grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 2fr) 44px 44px 34px; }
      .row-head { margin-bottom: 0.25rem; color: var(--adm-muted); font-size: 0.78rem; font-weight: 700; }
      .row-head span:nth-child(n + 4) { text-align: center; }
      .line { padding: 0; border: 0; background: none; }
      .chips, .na, .line .drop { grid-area: auto; }
      .tick { justify-content: center; }
      .tick span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    }
    .chips { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; min-height: 42px; padding: 0.3rem 0.45rem; border: 1px solid var(--adm-line-strong); border-radius: 11px; background: #fff; }
    .chips:focus-within { border-color: var(--adm-accent); box-shadow: 0 0 0 4px rgba(var(--adm-accent-rgb), 0.13); }
    .chips input { flex: 1 1 90px; min-width: 90px; border: 0; outline: 0; background: none; font-size: 0.86rem; }
    .chip { display: inline-flex; align-items: center; gap: 0.15rem; padding: 0.15rem 0.25rem 0.15rem 0.6rem; border-radius: 99px; background: var(--adm-accent-soft); color: var(--adm-accent-strong); font-size: 0.82rem; font-weight: 700; white-space: nowrap; }
    .chip button { display: grid; place-items: center; width: 20px; height: 20px; border: 0; border-radius: 50%; background: none; color: inherit; font-size: 0.66rem; }
    .chip button:hover { background: rgba(var(--adm-accent-rgb), 0.18); }
    .drop { width: 34px; height: 38px; border: 0; border-radius: 10px; background: none; color: var(--adm-muted); }
    .drop:hover { background: #fdecec; color: #b3232a; }
  `]
})
export class CategoryFormDialogComponent {
  private fb = inject(FormBuilder);
  private categoryService = inject(CategoryService);
  private presetService = inject(ProductTypePresetService);
  private dialogRef = inject(MatDialogRef<CategoryFormDialogComponent>);
  private snackBar = inject(MatSnackBar);
  data = inject<CategoryDto | null>(MAT_DIALOG_DATA);

  form: FormGroup;
  saving = false;
  isEdit = false;

  /** Which preset the admin picked (presetKey or 'custom'); gates the builder. */
  selectedPreset = '';

  /** SuperAdmin-managed presets, loaded from the API. ('Custom' is UI-only.) */
  presets = signal<ProductTypePreset[]>([]);

  constructor() {
    this.isEdit = !!this.data;

    this.form = this.fb.group({
      name: [this.data?.name || '', Validators.required],
      slug: [this.data?.slug || ''],
      description: [this.data?.description || ''],
      pricingMode: [this.data?.pricingMode || 'fixed'],
      unitLabel: [this.data?.unitLabel || 'kg'],
      dimensions: this.fb.array([]),
      attributes: this.fb.array([]),
      displayOrder: [this.data?.displayOrder || 0],
      isActive: [this.data?.isActive ?? true]
    });

    // Populate the builder from the saved config (edit mode).
    parseOptionTypes(this.data?.optionTypes).forEach(d => this.dimensions.push(this.newDimension(d)));
    parseAttributeDefs(this.data?.attributes).forEach(a => this.attributesArr.push(this.newAttribute(a)));

    // When editing, the details are already configured, so show the builder.
    if (this.isEdit) this.selectedPreset = 'custom';

    // Load the SuperAdmin-managed presets for the "What are you selling?" cards.
    this.presetService.getAll().subscribe({
      next: res => {
        if (res.success) {
          this.presets.set(res.data);
          // If there's only one option, pre-select it so the admin can go straight in.
          if (!this.isEdit && res.data.length === 1) {
            this.applyPreset(res.data[0].presetKey);
          }
        }
      },
      error: () => this.presets.set([])
    });

    // Auto-generate slug from name
    this.form.get('name')?.valueChanges.subscribe(name => {
      if (!this.isEdit && name) {
        const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        this.form.patchValue({ slug }, { emitEvent: false });
      }
    });
  }

  get dimensions(): FormArray { return this.form.get('dimensions') as FormArray; }
  get attributesArr(): FormArray { return this.form.get('attributes') as FormArray; }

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

  /** Apply a SuperAdmin-managed preset: fills pricing + variant options + attributes
   *  from its config so the admin rarely needs the advanced fields.
   *  'custom' just reveals the builder unchanged. */
  applyPreset(key: string): void {
    this.selectedPreset = key;
    if (key === 'custom') return;

    const preset = this.presets().find(p => p.presetKey === key);
    if (!preset) return;

    this.form.patchValue({
      pricingMode: preset.pricingMode || 'fixed',
      unitLabel: preset.unitLabel || 'kg'
    });

    // Rebuild the variant-options builder from the preset.
    while (this.dimensions.length) this.dimensions.removeAt(0);
    parseOptionTypes(preset.optionTypes).forEach(d => this.dimensions.push(this.newDimension(d)));

    // Rebuild the attributes builder from the preset.
    while (this.attributesArr.length) this.attributesArr.removeAt(0);
    parseAttributeDefs(preset.attributes).forEach(a => this.attributesArr.push(this.newAttribute(a)));
  }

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

  // ---- Chip/tag input for the comma-separated "choices" fields ----
  /** Parse a control's comma-joined value into a chip list. */
  chipList(ctrl: AbstractControl | null): string[] {
    return String(ctrl?.value || '').split(',').map(s => s.trim()).filter(Boolean);
  }
  /** Add a chip (ignores empties/dupes) and write back as a comma-joined string. */
  addChip(ctrl: AbstractControl | null, value: string): void {
    if (!ctrl) return;
    const v = (value || '').trim();
    if (!v) return;
    const list = this.chipList(ctrl);
    if (!list.some(x => x.toLowerCase() === v.toLowerCase())) list.push(v);
    ctrl.setValue(list.join(', '));
  }
  removeChip(ctrl: AbstractControl | null, index: number): void {
    if (!ctrl) return;
    const list = this.chipList(ctrl);
    list.splice(index, 1);
    ctrl.setValue(list.join(', '));
  }
  /** Commit the chip on Enter or comma. */
  onChipKeydown(event: KeyboardEvent, ctrl: AbstractControl | null, input: HTMLInputElement): void {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.addChip(ctrl, input.value);
      input.value = '';
    } else if (event.key === 'Backspace' && !input.value) {
      // Backspace on an empty box removes the last chip (familiar tag-input behaviour).
      const list = this.chipList(ctrl);
      if (list.length) this.removeChip(ctrl, list.length - 1);
    }
  }

  /** Legacy coarse hint kept in sync for any code still reading variantType. */
  private deriveVariantType(pricingMode: string, dims: any[]): CategoryVariantType {
    if (pricingMode === 'per_measure') return 'weight';
    if (dims.some(d => d.inputType === 'swatch')) return 'apparel';
    return dims.length > 0 ? 'apparel' : 'simple';
  }

  save(): void {
    // Validate form
    if (this.form.invalid) {
      this.snackBar.open(
        'Please fill in all required fields',
        'Close',
        { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
      );
      return;
    }

    // Trim all string values
    const formValue = this.form.value;

    // Serialize the builder into the config the API expects.
    const dimensions = (formValue.dimensions || []).map((d: any) => ({
      name: (d.name || '').trim(),
      inputType: d.inputType,
      presets: (d.presets || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      affectsPrice: !!d.affectsPrice
    })).filter((d: any) => d.name);
    const attributes = (formValue.attributes || []).map((a: any) => ({
      name: (a.name || '').trim(),
      dataType: a.dataType,
      options: (a.options || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      filterable: !!a.filterable,
      showOnStorefront: !!a.showOnStorefront
    })).filter((a: any) => a.name);

    const categoryData: CategorySaveDto = {
      name: formValue.name?.trim(),
      slug: formValue.slug?.trim() || this.generateSlug(formValue.name),
      description: formValue.description?.trim() || undefined,
      pricingMode: formValue.pricingMode || 'fixed',
      unitLabel: formValue.pricingMode === 'per_measure' ? (formValue.unitLabel || 'kg') : undefined,
      optionTypes: JSON.stringify(dimensions),
      attributes: JSON.stringify(attributes),
      variantType: this.deriveVariantType(formValue.pricingMode, dimensions),
      displayOrder: formValue.displayOrder || 0,
      isActive: formValue.isActive ?? true
    };

    // Validate name is not empty after trim
    if (!categoryData.name) {
      this.snackBar.open(
        'Category name cannot be empty',
        'Close',
        { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
      );
      return;
    }

    this.saving = true;

    const request = this.isEdit
      ? this.categoryService.update(this.data!.id, categoryData)
      : this.categoryService.create(categoryData);

    request.subscribe({
      next: () => {
        this.snackBar.open(
          `Category ${this.isEdit ? 'updated' : 'created'} successfully`,
          'Close',
          { duration: 3000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
        this.dialogRef.close(true);
      },
      error: (error) => {
        this.saving = false;
        const errorMessage = error.error?.message || error.message || `Failed to ${this.isEdit ? 'update' : 'create'} category`;
        this.snackBar.open(
          errorMessage,
          'Close',
          { duration: 5000, horizontalPosition: 'end', verticalPosition: 'top' }
        );
      }
    });
  }

  private generateSlug(name: string): string {
    if (!name) return '';
    return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
}
