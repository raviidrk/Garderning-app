import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable, catchError, forkJoin, map, of, switchMap } from 'rxjs';

import { Category, Subcategory } from '../../../models/category.model';
import { CATEGORY_API } from '../../../services/category-api';
import {
  ProductApiService,
  ProductApiStatus,
  ProductApiStatusPayload,
  ProductCreatePayload,
  ProductDetail,
  ProductDetailVariant,
  ProductUpdatePayload,
  ProductVariantCreatePayload,
  ProductVariantUpdateItemPayload
} from '../../../services/product-api.service';
import {
  ProductVariantAttributes,
  VariantAttributeEntry
} from './product-variant-attributes/product-variant-attributes';
import {
  ProductVariantImages,
  VariantImageItem
} from './product-variant-images/product-variant-images';

export type VariantMode = 'single' | 'multiple';

export interface ProductFormDialogData {
  productId?: string;
}

export interface ProductFormResult {
  saved: boolean;
  published?: boolean;
  updated?: boolean;
  name: string;
  publishError?: string;
}

interface ProductVariantDraft {
  uid: string;
  variantId?: string;
  name: string;
  sku: string;
  description: string;
  sellingPrice: string;
  retailPrice: string;
  isDefault: boolean;
  expanded: boolean;
  attributes: VariantAttributeEntry[];
  images: VariantImageItem[];
  touched: boolean;
}

interface OperationResult {
  label: string;
  ok: boolean;
  error?: string;
}

@Component({
  selector: 'app-confirm-publish-product-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <div class="publish-dialog-header">
      <mat-icon class="publish-dialog-icon" aria-hidden="true">check_circle</mat-icon>
      <h2 mat-dialog-title class="publish-dialog-title">Publish Product?</h2>
    </div>
    <mat-dialog-content class="publish-dialog-content">
      <p class="publish-dialog-text">
        <strong>"{{ data.name }}"</strong> and its images have been saved as a
        <strong>Draft</strong>. Would you like to publish it now so it becomes
        <strong>Active</strong>?
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end" class="publish-dialog-actions">
      <button
        mat-stroked-button
        class="keep-draft-btn"
        type="button"
        [mat-dialog-close]="false">
        Keep as Draft
      </button>
      <button
        mat-flat-button
        class="publish-now-btn"
        type="button"
        [mat-dialog-close]="true">
        Publish Now
      </button>
    </mat-dialog-actions>
  `,
  styles: [`
    .publish-dialog-header {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 18px 24px 0;
    }
    .publish-dialog-icon {
      color: #2d6a4f;
      width: 26px;
      height: 26px;
      font-size: 26px;
    }
    .publish-dialog-title {
      margin: 0;
      padding: 0;
      font-family: var(--font-sans);
      font-size: 18px;
      font-weight: 700;
      color: #15221a;
    }
    .publish-dialog-content {
      padding: 14px 24px 8px !important;
    }
    .publish-dialog-text {
      margin: 0;
      font-size: 14px;
      line-height: 1.5;
      color: #2f3e34;
    }
    .publish-dialog-actions {
      padding: 12px 24px 18px !important;
      gap: 10px;
    }
    .mat-mdc-outlined-button.keep-draft-btn {
      color: #2d6a4f;
      background-color: #e8f3ea;
      border-color: #cfe3d3;
    }
    .mat-mdc-outlined-button.keep-draft-btn:hover {
      background-color: #d7ebd9;
    }
    .mat-mdc-unelevated-button.publish-now-btn {
      background-color: #2d6a4f;
      color: #ffffff;
    }
    .mat-mdc-unelevated-button.publish-now-btn:hover {
      background-color: #1b4332;
    }
    :host-context(.dark) .publish-dialog-title {
      color: #f4f4f5;
    }
    :host-context(.dark) .publish-dialog-text {
      color: #d4d4d8;
    }
  `]
})
export class ConfirmPublishProductDialog {
  readonly data = inject<{ name: string }>(MAT_DIALOG_DATA);
}

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    ProductVariantAttributes,
    ProductVariantImages
  ],
  templateUrl: './product-form.html',
  styleUrl: './product-form.css'
})
export class ProductForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly categoryApi = inject(CATEGORY_API, { optional: true });
  private readonly productApi = inject(ProductApiService);
  private readonly dialog = inject(MatDialog);
  private readonly dialogData = inject<ProductFormDialogData | null>(MAT_DIALOG_DATA, {
    optional: true
  });
  private readonly dialogRef = inject(MatDialogRef<ProductForm, ProductFormResult | boolean>, {
    optional: true
  });

  readonly statusOptions: ProductApiStatus[] = ['Active', 'Draft', 'Archived'];
  readonly maxProductNameLength = 200;
  readonly maxVariantNameLength = 150;
  readonly maxSkuLength = 100;
  readonly maxDescriptionLength = 1000;

  readonly isEditMode = signal(false);
  readonly productId = signal<string | null>(null);
  readonly loadingProduct = signal(false);
  readonly loadError = signal('');
  readonly loading = signal(false);
  readonly loadingCategories = signal(false);
  readonly loadingSubcategories = signal(false);
  readonly errorMessage = signal('');
  readonly infoMessage = signal('');
  readonly categoryLoadError = signal('');
  readonly hadPartialSave = signal(false);

  readonly categories = signal<Category[]>([]);
  readonly subcategories = signal<Subcategory[]>([]);
  readonly variantMode = signal<VariantMode>('single');
  readonly variants = signal<ProductVariantDraft[]>([]);
  readonly submitAttempted = signal(false);

  private readonly originalProduct = signal<ProductDetail | null>(null);
  private readonly deletedVariantIds = signal<string[]>([]);
  private readonly deletedImagesByVariant = signal<Record<string, string[]>>({});
  private hydratingForm = false;
  private nextVariantUid = 1;

  readonly basicForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(this.maxProductNameLength)]],
    categoryId: ['', [Validators.required]],
    subCategoryId: [{ value: '', disabled: true }],
    status: ['Draft' as ProductApiStatus, [Validators.required]],
    description: ['', [Validators.maxLength(this.maxDescriptionLength)]]
  });

  readonly activeDefaultVariant = computed<ProductVariantDraft>(() => {
    const list = this.variants();
    return list.find(v => v.isDefault) ?? list[0];
  });

  constructor() {
    this.variants.set([this.createVariantDraft({ name: 'Default', isDefault: true, expanded: true })]);
  }

  ngOnInit(): void {
    this.loadCategories();

    this.basicForm.controls.categoryId.valueChanges.subscribe(categoryId => {
      if (this.hydratingForm) {
        return;
      }
      this.basicForm.controls.subCategoryId.setValue('');
      this.loadSubcategoriesForCategory(categoryId);
    });

    const editProductId = this.dialogData?.productId?.trim();
    if (editProductId) {
      this.isEditMode.set(true);
      this.productId.set(editProductId);
      this.loadProductForEdit(editProductId, false);
    }
  }

  private createVariantDraft(overrides?: Partial<ProductVariantDraft>): ProductVariantDraft {
    return {
      uid: `var-${this.nextVariantUid++}`,
      name: '',
      sku: '',
      description: '',
      sellingPrice: '',
      retailPrice: '',
      isDefault: false,
      expanded: true,
      attributes: [],
      images: [],
      touched: false,
      ...overrides
    };
  }

  private loadCategories(): void {
    if (!this.categoryApi) {
      return;
    }

    this.loadingCategories.set(true);
    this.categoryLoadError.set('');

    this.categoryApi.getAll({ activeOnly: true }).subscribe({
      next: items => {
        this.categories.set(items);
        this.loadingCategories.set(false);
      },
      error: error => {
        this.loadingCategories.set(false);
        this.categoryLoadError.set(error?.message || 'Unable to load categories.');
      }
    });
  }

  private loadSubcategoriesForCategory(categoryId: string, preserveSubCategoryId?: string): void {
    const trimmed = categoryId.trim();
    const subControl = this.basicForm.controls.subCategoryId;
    if (!trimmed) {
      this.subcategories.set([]);
      subControl.disable({ emitEvent: false });
      return;
    }

    const selected = this.categories().find(cat => cat.id === trimmed);
    const embedded = selected?.subcategories?.filter(sub => sub.isActive) ?? [];
    this.subcategories.set(embedded);
    subControl.enable({ emitEvent: false });

    if (preserveSubCategoryId !== undefined) {
      subControl.setValue(preserveSubCategoryId, { emitEvent: false });
    }

    if (!this.categoryApi) {
      return;
    }

    this.loadingSubcategories.set(true);
    subControl.disable({ emitEvent: false });
    this.categoryApi.getSubcategories({ categoryId: trimmed, activeOnly: true }).subscribe({
      next: items => {
        this.subcategories.set(items);
        this.loadingSubcategories.set(false);
        subControl.enable({ emitEvent: false });
        if (preserveSubCategoryId !== undefined) {
          subControl.setValue(preserveSubCategoryId, { emitEvent: false });
        }
      },
      error: () => {
        this.loadingSubcategories.set(false);
        subControl.enable({ emitEvent: false });
      }
    });
  }

  loadProductForEdit(productId: string, preserveError: boolean): void {
    this.loadingProduct.set(true);
    this.loadError.set('');
    if (!preserveError) {
      this.errorMessage.set('');
    }
    this.infoMessage.set('');

    this.productApi.getById(productId, true).subscribe({
      next: detail => {
        this.hydrateFromProduct(detail);
        this.loadingProduct.set(false);
      },
      error: error => {
        this.loadingProduct.set(false);
        this.loadError.set(error?.message || 'Unable to load product details.');
      }
    });
  }

  private hydrateFromProduct(detail: ProductDetail): void {
    this.originalProduct.set(detail);
    this.deletedVariantIds.set([]);
    this.deletedImagesByVariant.set({});
    this.submitAttempted.set(false);

    this.hydratingForm = true;
    this.basicForm.patchValue(
      {
        name: detail.name,
        categoryId: detail.categoryId,
        subCategoryId: detail.subCategoryId,
        status: detail.status,
        description: detail.description
      },
      { emitEvent: false }
    );
    this.basicForm.markAsPristine();
    this.basicForm.markAsUntouched();
    this.hydratingForm = false;

    this.loadSubcategoriesForCategory(detail.categoryId, detail.subCategoryId);

    const mappedVariants = detail.variants.map(v => this.mapDetailVariantToDraft(v));
    if (mappedVariants.length === 0) {
      this.variants.set([this.createVariantDraft({ name: 'Default', isDefault: true, expanded: true })]);
      this.variantMode.set('single');
    } else {
      if (!mappedVariants.some(v => v.isDefault)) {
        mappedVariants[0].isDefault = true;
      }
      this.variants.set(mappedVariants);
      this.variantMode.set(mappedVariants.length > 1 ? 'multiple' : 'single');
    }
  }

  private mapDetailVariantToDraft(variant: ProductDetailVariant): ProductVariantDraft {
    const attributes: VariantAttributeEntry[] = Object.entries(variant.attributes ?? {}).map(
      ([key, value]) => ({ key, value })
    );

    const images: VariantImageItem[] = (variant.images ?? []).map(img => ({
      id: `existing-${img.imageId}`,
      imageId: img.imageId,
      isExisting: true,
      fileName: img.fileName,
      previewUrl: img.previewUrl,
      isPrimary: img.isPrimary,
      displayOrder: img.displayOrder
    }));

    return this.createVariantDraft({
      variantId: variant.variantId,
      name: variant.variantName,
      sku: variant.sku,
      description: variant.description,
      sellingPrice: String(variant.sellingPrice),
      retailPrice: variant.retailPrice !== null && variant.retailPrice !== undefined ? String(variant.retailPrice) : '',
      isDefault: variant.isDefault,
      expanded: true,
      attributes,
      images,
      touched: false
    });
  }

  setStatus(status: ProductApiStatus): void {
    this.basicForm.controls.status.setValue(status);
    this.basicForm.controls.status.markAsTouched();
  }

  setVariantMode(mode: VariantMode): void {
    if (this.variantMode() === mode) {
      return;
    }

    this.variantMode.set(mode);
    this.errorMessage.set('');
    this.infoMessage.set('');

    if (mode === 'multiple' && this.variants().length < 2) {
      const first = this.variants()[0];
      this.variants.set([
        { ...first, isDefault: true, expanded: true },
        this.createVariantDraft({ isDefault: false, expanded: true })
      ]);
    }
  }

  addVariant(): void {
    this.variants.update(list => [
      ...list,
      this.createVariantDraft({
        isDefault: list.length === 0,
        expanded: true
      })
    ]);
  }

  removeVariant(uid: string): void {
    if (this.variants().length <= 1) {
      return;
    }

    const target = this.variants().find(v => v.uid === uid);
    if (target?.variantId) {
      this.deletedVariantIds.update(ids =>
        ids.includes(target.variantId!) ? ids : [...ids, target.variantId!]
      );
      this.deletedImagesByVariant.update(mapObj => {
        const next = { ...mapObj };
        delete next[target.variantId!];
        return next;
      });
    }

    this.variants.update(list => {
      const remaining = list.filter(v => v.uid !== uid);
      const hasDefault = remaining.some(v => v.isDefault);
      return remaining.map((v, idx) => ({
        ...v,
        isDefault: hasDefault ? v.isDefault : idx === 0
      }));
    });
  }

  setDefaultVariant(uid: string): void {
    this.variants.update(list =>
      list.map(v => ({
        ...v,
        isDefault: v.uid === uid
      }))
    );
  }

  toggleVariantExpanded(uid: string): void {
    this.variants.update(list =>
      list.map(v => (v.uid === uid ? { ...v, expanded: !v.expanded } : v))
    );
  }

  updateVariantField(
    uid: string,
    field: 'name' | 'sku' | 'description' | 'sellingPrice' | 'retailPrice',
    event: Event
  ): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.variants.update(list =>
      list.map(v => (v.uid === uid ? { ...v, [field]: value, touched: true } : v))
    );
  }

  updateVariantAttributes(uid: string, attributes: VariantAttributeEntry[]): void {
    this.variants.update(list =>
      list.map(v => (v.uid === uid ? { ...v, attributes } : v))
    );
  }

  updateVariantImages(uid: string, images: VariantImageItem[]): void {
    const prev = this.variants().find(v => v.uid === uid);
    if (prev?.variantId) {
      const nextIds = new Set(images.map(img => img.imageId).filter(Boolean));
      const removedExistingIds = prev.images
        .filter(img => img.isExisting && img.imageId && !nextIds.has(img.imageId))
        .map(img => img.imageId!);

      if (removedExistingIds.length > 0) {
        this.deletedImagesByVariant.update(mapObj => {
          const existingList = mapObj[prev.variantId!] ?? [];
          const merged = Array.from(new Set([...existingList, ...removedExistingIds]));
          return { ...mapObj, [prev.variantId!]: merged };
        });
      }
    }

    this.variants.update(list =>
      list.map(v => (v.uid === uid ? { ...v, images, touched: true } : v))
    );
  }

  getVariantNameError(variant: ProductVariantDraft): string {
    if (!this.shouldShowVariantErrors(variant)) {
      return '';
    }
    if (!variant.name.trim()) {
      return 'Variant name is required.';
    }
    if (variant.name.trim().length > this.maxVariantNameLength) {
      return `Maximum ${this.maxVariantNameLength} characters allowed.`;
    }
    return '';
  }

  getSkuError(variant: ProductVariantDraft): string {
    if (!this.shouldShowVariantErrors(variant)) {
      return '';
    }
    if (variant.sku.trim().length > this.maxSkuLength) {
      return `Maximum ${this.maxSkuLength} characters allowed.`;
    }
    return '';
  }

  getSellingPriceError(variant: ProductVariantDraft): string {
    if (!this.shouldShowVariantErrors(variant)) {
      return '';
    }
    const raw = variant.sellingPrice.trim();
    if (!raw) {
      return 'Selling price is required.';
    }
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 0) {
      return 'Enter a whole number price (0 or greater).';
    }
    return '';
  }

  getRetailPriceError(variant: ProductVariantDraft): string {
    if (!this.shouldShowVariantErrors(variant)) {
      return '';
    }
    const raw = variant.retailPrice.trim();
    if (!raw) {
      return '';
    }
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 0) {
      return 'Enter a whole number price (0 or greater).';
    }
    return '';
  }

  getVariantDescriptionError(variant: ProductVariantDraft): string {
    if (variant.description.length > this.maxDescriptionLength) {
      return `Maximum ${this.maxDescriptionLength} characters allowed.`;
    }
    return '';
  }

  getVariantImagesError(variant: ProductVariantDraft): string {
    if (!this.submitAttempted()) {
      return '';
    }
    return variant.images.length === 0 ? 'At least one image is required for this variant.' : '';
  }

  hasVariantError(variant: ProductVariantDraft): boolean {
    if (!this.submitAttempted()) {
      return false;
    }
    return Boolean(
      this.getVariantNameError(variant) ||
        this.getSkuError(variant) ||
        this.getSellingPriceError(variant) ||
        this.getRetailPriceError(variant) ||
        this.getVariantDescriptionError(variant) ||
        variant.images.length === 0
    );
  }

  private shouldShowVariantErrors(variant: ProductVariantDraft): boolean {
    return this.submitAttempted() || variant.touched;
  }

  private getSubmittedVariants(): ProductVariantDraft[] {
    if (this.variantMode() === 'single') {
      const def = this.activeDefaultVariant();
      return def ? [def] : [];
    }
    return this.variants();
  }

  submit(): void {
    if (this.loading() || this.loadingProduct()) {
      return;
    }

    this.submitAttempted.set(true);
    this.basicForm.markAllAsTouched();
    this.errorMessage.set('');
    this.infoMessage.set('');

    const targetVariants = this.getSubmittedVariants();
    const invalidVariantUids = new Set<string>();

    for (const variant of targetVariants) {
      const selling = Number(variant.sellingPrice.trim());
      const retailRaw = variant.retailPrice.trim();
      const retail = retailRaw ? Number(retailRaw) : null;

      const isInvalid =
        !variant.name.trim() ||
        variant.name.trim().length > this.maxVariantNameLength ||
        variant.sku.trim().length > this.maxSkuLength ||
        !variant.sellingPrice.trim() ||
        !Number.isInteger(selling) ||
        selling < 0 ||
        (retail !== null && (!Number.isInteger(retail) || retail < 0)) ||
        variant.description.length > this.maxDescriptionLength ||
        variant.images.length === 0;

      if (isInvalid) {
        invalidVariantUids.add(variant.uid);
      }
    }

    if (this.basicForm.invalid || invalidVariantUids.size > 0 || targetVariants.length === 0) {
      if (invalidVariantUids.size > 0) {
        this.variants.update(list =>
          list.map(v =>
            invalidVariantUids.has(v.uid) ? { ...v, expanded: true, touched: true } : v
          )
        );
      }
      this.errorMessage.set(
        'Please complete all required fields and add at least one image per variant.'
      );
      return;
    }

    if (this.isEditMode()) {
      this.submitEdit(targetVariants);
    } else {
      this.submitCreate(targetVariants);
    }
  }

  private submitCreate(targetVariants: ProductVariantDraft[]): void {
    const basic = this.basicForm.getRawValue();
    const productName = basic.name.trim();
    const payload: ProductCreatePayload = {
      name: productName,
      description: basic.description.trim() || null,
      category_id: basic.categoryId.trim(),
      sub_category_id: basic.subCategoryId.trim() || null,
      status: 'DRAFT',
      variants: targetVariants.map((variant, idx) =>
        this.toVariantCreatePayload(variant, idx, targetVariants.length)
      )
    };

    this.loading.set(true);
    this.productApi.create(payload).subscribe({
      next: created => {
        const productId = created?.data?.product_id;
        const createdVariants = created?.data?.variants ?? [];
        if (!productId || createdVariants.length === 0) {
          this.loading.set(false);
          this.dialogRef?.close({ saved: true, published: false, name: productName });
          return;
        }

        const uploadTasks = targetVariants.map((draft, idx) => {
          const matched =
            createdVariants.find(
              item =>
                item.variant_name === draft.name.trim() &&
                item.is_default === (targetVariants.length === 1 ? true : draft.isDefault)
            ) ?? createdVariants[idx];

          const newImages = draft.images.filter(img => Boolean(img.file));
          if (!matched?.variant_id || newImages.length === 0) {
            return of({ ok: true, failed: 0 });
          }

          return this.uploadDraftImages(productId, matched.variant_id, productName, draft.name.trim(), newImages);
        });

        forkJoin(uploadTasks).subscribe({
          next: results => {
            this.loading.set(false);
            const failedTotal = results.reduce((sum, res) => sum + res.failed, 0);

            if (failedTotal > 0) {
              this.errorMessage.set(
                `Product "${productName}" was saved as Draft (ID: ${productId}), but ${failedTotal} image upload(s) failed.`
              );
              return;
            }

            this.promptToPublish(productId, productName);
          },
          error: err => {
            this.loading.set(false);
            this.errorMessage.set(
              `Product "${productName}" was saved as Draft (ID: ${productId}), but image upload failed: ${err?.message || 'Unknown error'}`
            );
          }
        });
      },
      error: error => {
        this.loading.set(false);
        this.errorMessage.set(error?.message || 'Unable to save product.');
      }
    });
  }

  private submitEdit(targetVariants: ProductVariantDraft[]): void {
    const productId = this.productId();
    const original = this.originalProduct();
    if (!productId || !original) {
      return;
    }

    const basic = this.basicForm.getRawValue();
    const productName = basic.name.trim();
    const operations: Observable<OperationResult>[] = [];

    // 1. Basic info PATCH (only if changed)
    const productPatch = this.buildProductPatchPayload(original, basic);
    if (Object.keys(productPatch).length > 0) {
      operations.push(
        this.wrapOperation(
          'Product details',
          this.productApi.update(productId, productPatch)
        )
      );
    }

    // 2. Deleted existing variants
    const deletedVarIds = this.deletedVariantIds();
    for (const variantId of deletedVarIds) {
      const origVar = original.variants.find(v => v.variantId === variantId);
      const label = origVar ? `Delete variant "${origVar.variantName}"` : `Delete variant ${variantId}`;
      operations.push(
        this.wrapOperation(label, this.productApi.deleteVariant(productId, variantId))
      );
    }

    // 3. Updated existing variants (batch PATCH with only changed fields)
    const origVariantMap = new Map(original.variants.map(v => [v.variantId, v]));
    const updatedVariantPayloads: ProductVariantUpdateItemPayload[] = [];
    const newVariantDrafts: ProductVariantDraft[] = [];

    targetVariants.forEach((draft, idx) => {
      if (draft.variantId) {
        if (deletedVarIds.includes(draft.variantId)) {
          return;
        }
        const origVar = origVariantMap.get(draft.variantId);
        if (origVar) {
          const patch = this.buildVariantPatchPayload(origVar, draft, targetVariants.length === 1);
          if (patch) {
            updatedVariantPayloads.push(patch);
          }
        }
      } else {
        newVariantDrafts.push({
          ...draft,
          isDefault: targetVariants.length === 1 ? true : draft.isDefault || (idx === 0 && !targetVariants.some(v => v.isDefault))
        });
      }
    });

    if (updatedVariantPayloads.length > 0) {
      operations.push(
        this.wrapOperation(
          updatedVariantPayloads.length === 1 ? 'Variant update' : 'Variant updates',
          this.productApi.updateVariants(productId, updatedVariantPayloads)
        )
      );
    }

    // 4. Newly added variants + their images
    if (newVariantDrafts.length > 0) {
      const createPayloads = newVariantDrafts.map((draft, idx) =>
        this.toVariantCreatePayload(draft, idx, targetVariants.length)
      );

      operations.push(
        this.productApi.addVariants(productId, createPayloads).pipe(
          switchMap(res => {
            const createdList = res?.variants ?? [];
            const imageTasks = newVariantDrafts.map((draft, idx) => {
              const newVariantId = createdList[idx]?.variant_id;
              const files = draft.images.filter(img => Boolean(img.file));
              if (!newVariantId || files.length === 0) {
                return of({ ok: true, failed: 0 });
              }
              return this.uploadDraftImages(productId, newVariantId, productName, draft.name.trim(), files);
            });
            return forkJoin(imageTasks).pipe(
              map(uploadResults => {
                const failedUploads = uploadResults.reduce((sum, r) => sum + r.failed, 0);
                if (failedUploads > 0) {
                  return {
                    label: 'New variant images',
                    ok: false,
                    error: `${failedUploads} image upload(s) failed.`
                  };
                }
                return { label: 'New variants', ok: true };
              })
            );
          }),
          catchError(err =>
            of({
              label: 'New variants',
              ok: false,
              error: err?.message || 'Unable to add new variants.'
            })
          )
        )
      );
    }

    // 5. Deleted existing images (on non-deleted existing variants)
    const deletedMap = this.deletedImagesByVariant();
    for (const [variantId, imageIds] of Object.entries(deletedMap)) {
      if (deletedVarIds.includes(variantId)) {
        continue;
      }
      for (const imageId of imageIds) {
        const origVar = origVariantMap.get(variantId);
        const origImg = origVar?.images.find(img => img.imageId === imageId);
        const label = origImg
          ? `Delete image "${origImg.fileName}"`
          : `Delete image ${imageId}`;
        operations.push(
          this.wrapOperation(label, this.productApi.deleteVariantImage(productId, variantId, imageId))
        );
      }
    }

    // 6. Newly uploaded images on existing (non-deleted) variants
    for (const draft of targetVariants) {
      if (!draft.variantId || deletedVarIds.includes(draft.variantId)) {
        continue;
      }
      const newImages = draft.images.filter(img => !img.isExisting && Boolean(img.file));
      if (newImages.length === 0) {
        continue;
      }
      operations.push(
        this.uploadDraftImages(productId, draft.variantId, productName, draft.name.trim(), newImages).pipe(
          map(res =>
            res.failed > 0
              ? {
                  label: `Images for "${draft.name.trim()}"`,
                  ok: false,
                  error: `${res.failed} image upload(s) failed.`
                }
              : { label: `Images for "${draft.name.trim()}"`, ok: true }
          )
        )
      );
    }

    if (operations.length === 0) {
      this.infoMessage.set('No changes to save.');
      return;
    }

    this.loading.set(true);
    forkJoin(operations).subscribe({
      next: results => {
        this.loading.set(false);
        const failures = results.filter(r => !r.ok);
        const successes = results.filter(r => r.ok);

        if (successes.length > 0) {
          this.hadPartialSave.set(true);
        }

        if (failures.length === 0) {
          this.dialogRef?.close({ saved: true, updated: true, name: productName });
          return;
        }

        const failureSummary = failures
          .map(f => `${f.label}: ${f.error || 'Failed'}`)
          .join(' | ');
        const prefix =
          successes.length > 0
            ? 'Some changes were saved and reloaded. Failed updates — '
            : 'Failed to save updates — ';

        this.errorMessage.set(`${prefix}${failureSummary}`);
        this.loadProductForEdit(productId, true);
      }
    });
  }

  private wrapOperation(label: string, request$: Observable<unknown>): Observable<OperationResult> {
    return request$.pipe(
      map(() => ({ label, ok: true })),
      catchError(err =>
        of({
          label,
          ok: false,
          error: err?.message || 'Request failed.'
        })
      )
    );
  }

  private uploadDraftImages(
    productId: string,
    variantId: string,
    productName: string,
    variantName: string,
    images: VariantImageItem[]
  ): Observable<{ ok: boolean; failed: number }> {
    const sortedImages = [...images].sort((a, b) => a.displayOrder - b.displayOrder);
    const hasPrimary = sortedImages.some(img => img.isPrimary);

    return this.productApi
      .uploadVariantImages(
        productId,
        variantId,
        sortedImages.map((img, imgIdx) => ({
          file: img.file!,
          fileName: img.fileName,
          altText: `${productName} - ${variantName}`,
          displayOrder: img.displayOrder || imgIdx + 1,
          isPrimary: hasPrimary ? img.isPrimary : (!this.isEditMode() && imgIdx === 0)
        }))
      )
      .pipe(
        map(res => ({ ok: res.failed === 0, failed: res.failed })),
        catchError(() => of({ ok: false, failed: sortedImages.length }))
      );
  }

  private buildProductPatchPayload(
    original: ProductDetail,
    current: {
      name: string;
      categoryId: string;
      subCategoryId: string;
      status: ProductApiStatus;
      description: string;
    }
  ): ProductUpdatePayload {
    const patch: ProductUpdatePayload = {};

    const nextName = current.name.trim();
    if (nextName !== original.name) {
      patch.name = nextName;
    }

    const nextDesc = current.description.trim();
    if (nextDesc !== (original.description ?? '').trim()) {
      patch.description = nextDesc || null;
    }

    const nextCat = current.categoryId.trim();
    if (nextCat !== original.categoryId) {
      patch.category_id = nextCat;
    }

    const nextSub = current.subCategoryId.trim();
    if (nextSub !== (original.subCategoryId ?? '')) {
      patch.sub_category_id = nextSub || null;
    }

    if (current.status !== original.status) {
      patch.status = current.status.toUpperCase() as ProductApiStatusPayload;
    }

    return patch;
  }

  private buildVariantPatchPayload(
    original: ProductDetailVariant,
    draft: ProductVariantDraft,
    isSingleMode: boolean
  ): ProductVariantUpdateItemPayload | null {
    const patch: ProductVariantUpdateItemPayload = {
      variant_id: original.variantId
    };
    let changed = false;

    const nextName = draft.name.trim();
    if (nextName !== original.variantName) {
      patch.variant_name = nextName;
      changed = true;
    }

    const nextSku = draft.sku.trim();
    if (nextSku !== (original.sku ?? '').trim()) {
      patch.sku = nextSku || null;
      changed = true;
    }

    const nextDesc = draft.description.trim();
    if (nextDesc !== (original.description ?? '').trim()) {
      patch.description = nextDesc || null;
      changed = true;
    }

    const nextSelling = Number(draft.sellingPrice.trim());
    if (nextSelling !== original.sellingPrice) {
      patch.selling_price = nextSelling;
      changed = true;
    }

    const nextRetailRaw = draft.retailPrice.trim();
    const nextRetail = nextRetailRaw ? Number(nextRetailRaw) : null;
    const origRetail = original.retailPrice ?? null;
    if (nextRetail !== origRetail) {
      patch.retail_price = nextRetail;
      changed = true;
    }

    const nextDefault = isSingleMode ? true : draft.isDefault;
    if (nextDefault !== original.isDefault) {
      patch.is_default = nextDefault;
      changed = true;
    }

    const nextAttrs = this.attributesToRecord(draft.attributes);
    if (!this.areRecordsEqual(nextAttrs, original.attributes ?? {})) {
      patch.attributes = nextAttrs;
      changed = true;
    }

    return changed ? patch : null;
  }

  private attributesToRecord(entries: VariantAttributeEntry[]): Record<string, string> {
    const result: Record<string, string> = {};
    for (const entry of entries) {
      const key = entry.key.trim();
      const value = entry.value.trim();
      if (key && value) {
        result[key] = value;
      }
    }
    return result;
  }

  private areRecordsEqual(a: Record<string, string>, b: Record<string, string>): boolean {
    const keysA = Object.keys(a).sort();
    const keysB = Object.keys(b).sort();
    if (keysA.length !== keysB.length) {
      return false;
    }
    return keysA.every((key, idx) => key === keysB[idx] && a[key] === b[key]);
  }

  private promptToPublish(productId: string, productName: string): void {
    const confirmRef = this.dialog.open(ConfirmPublishProductDialog, {
      width: '440px',
      maxWidth: '95vw',
      disableClose: true,
      autoFocus: 'dialog',
      data: { name: productName }
    });

    confirmRef.afterClosed().subscribe(shouldPublish => {
      if (!shouldPublish) {
        this.dialogRef?.close({ saved: true, published: false, name: productName });
        return;
      }

      this.loading.set(true);
      this.productApi.update(productId, { status: 'ACTIVE' }).subscribe({
        next: () => {
          this.loading.set(false);
          this.dialogRef?.close({ saved: true, published: true, name: productName });
        },
        error: err => {
          this.loading.set(false);
          this.dialogRef?.close({
            saved: true,
            published: false,
            name: productName,
            publishError: err?.message || 'Unable to publish product.'
          });
        }
      });
    });
  }

  private toVariantCreatePayload(
    variant: ProductVariantDraft,
    index: number,
    totalCount: number
  ): ProductVariantCreatePayload {
    return {
      variant_name: variant.name.trim(),
      sku: variant.sku.trim() || null,
      description: variant.description.trim() || null,
      selling_price: Number(variant.sellingPrice.trim()),
      retail_price: variant.retailPrice.trim() ? Number(variant.retailPrice.trim()) : null,
      is_default:
        totalCount === 1
          ? true
          : variant.isDefault || (index === 0 && !this.variants().some(v => v.isDefault)),
      attributes: this.attributesToRecord(variant.attributes)
    };
  }

  cancel(): void {
    if (this.hadPartialSave()) {
      this.dialogRef?.close({
        saved: true,
        updated: true,
        name: this.basicForm.controls.name.value.trim() || this.originalProduct()?.name || ''
      });
      return;
    }
    this.dialogRef?.close(false);
  }
}
