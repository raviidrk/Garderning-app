import { CommonModule } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';

export interface VariantAttributeEntry {
  key: string;
  value: string;
}

@Component({
  selector: 'app-product-variant-attributes',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './product-variant-attributes.html',
  styleUrl: './product-variant-attributes.css'
})
export class ProductVariantAttributes {
  readonly attributes = input<VariantAttributeEntry[]>([]);
  readonly disabled = input(false);
  readonly label = input('Attributes');
  readonly attributesChange = output<VariantAttributeEntry[]>();

  readonly adding = signal(false);
  readonly draftKey = signal('');
  readonly draftValue = signal('');
  readonly errorMessage = signal('');

  openEditor(): void {
    if (this.disabled()) {
      return;
    }
    this.errorMessage.set('');
    this.adding.set(true);
  }

  cancelEditor(): void {
    this.draftKey.set('');
    this.draftValue.set('');
    this.errorMessage.set('');
    this.adding.set(false);
  }

  addAttribute(): void {
    if (this.disabled()) {
      return;
    }

    const key = this.draftKey().trim();
    const value = this.draftValue().trim();

    if (!key || !value) {
      this.errorMessage.set('Both attribute name and value are required.');
      return;
    }

    const current = this.attributes();
    const existingIndex = current.findIndex(item => item.key.toLowerCase() === key.toLowerCase());

    const next =
      existingIndex >= 0
        ? current.map((item, idx) => (idx === existingIndex ? { key, value } : item))
        : [...current, { key, value }];

    this.attributesChange.emit(next);
    this.draftKey.set('');
    this.draftValue.set('');
    this.errorMessage.set('');
    this.adding.set(false);
  }

  removeAttribute(index: number): void {
    if (this.disabled()) {
      return;
    }
    const next = this.attributes().filter((_item, idx) => idx !== index);
    this.attributesChange.emit(next);
  }
}
