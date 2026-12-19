import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, input, output, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

export interface VariantImageItem {
  id: string;
  imageId?: string;
  isExisting?: boolean;
  file?: File;
  fileName: string;
  previewUrl: string;
  isPrimary: boolean;
  displayOrder: number;
}

@Component({
  selector: 'app-product-variant-images',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatTooltipModule],
  templateUrl: './product-variant-images.html',
  styleUrl: './product-variant-images.css'
})
export class ProductVariantImages {
  private readonly cdr = inject(ChangeDetectorRef);

  readonly images = input<VariantImageItem[]>([]);
  readonly disabled = input(false);
  readonly showGuidelines = input(false);
  readonly compact = input(false);
  readonly errorMessage = input('');
  readonly imagesChange = output<VariantImageItem[]>();

  readonly maxImageSizeBytes = 1.5 * 1024 * 1024;
  readonly isDraggingOver = signal(false);
  readonly uploadError = signal('');

  private nextIdCounter = 1;

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.disabled()) {
      this.isDraggingOver.set(true);
    }
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDraggingOver.set(false);
    if (this.disabled()) {
      return;
    }

    const files = Array.from(event.dataTransfer?.files ?? []);
    this.processFiles(files);
  }

  onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const files = Array.from(inputEl.files ?? []);
    inputEl.value = '';
    if (this.disabled() || files.length === 0) {
      return;
    }
    this.processFiles(files);
  }

  private processFiles(files: File[]): void {
    const validFiles: File[] = [];
    const errors: string[] = [];

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        errors.push(`"${file.name}" is not a supported image file.`);
        continue;
      }
      if (file.size > this.maxImageSizeBytes) {
        errors.push(`"${file.name}" exceeds the 1.5 MB limit.`);
        continue;
      }
      validFiles.push(file);
    }

    this.uploadError.set(errors.join(' '));
    if (validFiles.length === 0) {
      return;
    }

    const current = [...this.images()];
    let pending = validFiles.length;
    const added: VariantImageItem[] = [];

    for (const file of validFiles) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        added.push({
          id: `img-${Date.now()}-${this.nextIdCounter++}`,
          isExisting: false,
          file,
          fileName: file.name,
          previewUrl: result,
          isPrimary: false,
          displayOrder: 0
        });
        pending -= 1;
        if (pending === 0) {
          const merged = this.normalizeImages([...current, ...added]);
          this.imagesChange.emit(merged);
          this.cdr.markForCheck();
        }
      };
      reader.onerror = () => {
        this.uploadError.set(`Could not read "${file.name}".`);
        pending -= 1;
        if (pending === 0 && added.length > 0) {
          const merged = this.normalizeImages([...current, ...added]);
          this.imagesChange.emit(merged);
          this.cdr.markForCheck();
        }
      };
      reader.readAsDataURL(file);
    }
  }

  setPrimary(imageId: string): void {
    const target = this.images().find(img => img.id === imageId);
    if (this.disabled() || !target || target.isExisting) {
      return;
    }
    const next = this.images().map(img => ({
      ...img,
      isPrimary: img.isExisting ? img.isPrimary : img.id === imageId
    }));
    this.imagesChange.emit(next);
  }

  removeImage(imageId: string): void {
    if (this.disabled()) {
      return;
    }
    const remaining = this.images().filter(img => img.id !== imageId);
    this.uploadError.set('');
    this.imagesChange.emit(this.normalizeImages(remaining));
  }

  changeOrder(imageId: string, event: Event): void {
    const target = this.images().find(img => img.id === imageId);
    if (this.disabled() || !target || target.isExisting) {
      return;
    }
    const newOrder = Number((event.target as HTMLSelectElement).value);
    const list = [...this.images()].sort((a, b) => a.displayOrder - b.displayOrder);
    const currentIndex = list.findIndex(img => img.id === imageId);
    const targetIndex = Math.max(0, Math.min(list.length - 1, newOrder - 1));
    if (currentIndex < 0 || currentIndex === targetIndex) {
      return;
    }

    const [moved] = list.splice(currentIndex, 1);
    list.splice(targetIndex, 0, moved);
    this.imagesChange.emit(this.normalizeImages(list));
  }

  get orderOptions(): number[] {
    return Array.from({ length: this.images().length }, (_v, idx) => idx + 1);
  }

  private normalizeImages(items: VariantImageItem[]): VariantImageItem[] {
    if (items.length === 0) {
      return [];
    }

    const hasExistingImages = items.some(img => img.isExisting);
    const hasPrimary = items.some(img => img.isPrimary);
    return items.map((img, idx) => ({
      ...img,
      isPrimary: hasPrimary ? img.isPrimary : (!hasExistingImages && idx === 0),
      displayOrder: img.isExisting ? img.displayOrder : idx + 1
    }));
  }
}
