import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  model,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

const PLACEHOLDER_URL = '/img/bunny-placeholder.png';
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-photo-picker',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <div class="photo-picker">
      <div class="photo-picker-preview">
        <img [src]="previewUrl()" alt="Bunny photo preview" />
      </div>
      <div class="photo-picker-actions">
        <button mat-stroked-button type="button" (click)="fileInput.click()">
          <mat-icon>add_a_photo</mat-icon>
          {{ hasAnyPhoto() ? 'Replace photo' : 'Add photo' }}
        </button>
        @if (file()) {
          <button mat-button type="button" (click)="clear()">
            <mat-icon>close</mat-icon>
            Discard
          </button>
        }
      </div>
      <input
        #fileInput
        hidden
        type="file"
        accept="image/*"
        (change)="onFileSelected($event)"
      />
      @if (error()) {
        <p class="uv-error">{{ error() }}</p>
      }
    </div>
  `,
  styles: [
    `
      .photo-picker {
        display: flex;
        align-items: center;
        gap: var(--uv-space-3);
      }

      .photo-picker-preview {
        width: 72px;
        height: 72px;
        border-radius: 50%;
        background: rgba(20, 99, 255, 0.08);
        border: 1px solid var(--uv-color-line);
        display: grid;
        place-items: center;
        overflow: hidden;
      }

      .photo-picker-preview img {
        width: 70%;
        height: 70%;
        object-fit: contain;
      }

      .photo-picker-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoPicker {
  readonly existingUrl = input<string | null>(null);
  readonly file = model<File | null>(null);

  private readonly pendingUrl = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly previewUrl = computed(
    () => this.pendingUrl() ?? this.existingUrl() ?? PLACEHOLDER_URL,
  );
  protected readonly hasAnyPhoto = computed(
    () => !!(this.pendingUrl() || this.existingUrl()),
  );

  constructor() {
    effect((onCleanup) => {
      const picked = this.file();
      if (!picked) {
        this.pendingUrl.set(null);
        this.error.set(null);
        return;
      }
      const url = URL.createObjectURL(picked);
      this.pendingUrl.set(url);
      onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const picked = input.files?.[0] ?? null;
    input.value = '';

    if (!picked) {
      return;
    }
    if (!picked.type.startsWith('image/')) {
      this.error.set('Only image files are supported.');
      return;
    }
    if (picked.size > MAX_SIZE_BYTES) {
      this.error.set('Photo must be smaller than 5 MB.');
      return;
    }

    this.error.set(null);
    this.file.set(picked);
  }

  protected clear(): void {
    this.file.set(null);
  }
}
