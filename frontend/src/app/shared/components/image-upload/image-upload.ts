import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, output, signal } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';

export interface ImagePresetOption {
  label: string;
  url: string;
}

@Component({
  selector: 'app-image-upload',
  template: `
    <div class="upload-box">
      <div class="upload-box__preview">
        <img
          [src]="api.resolveImageUrl(value(), fallbackImage())"
          [alt]="label()"
          loading="lazy"
        />
      </div>

      <div class="upload-box__controls">
        <span class="upload-box__label">{{ label() }}</span>
        <div class="upload-box__actions">
          <label class="upload-trigger" [class.upload-trigger--busy]="isUploading()">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              [disabled]="isUploading()"
              (change)="onFileSelected($event)"
            />
            <span>{{ isUploading() ? 'Uploading...' : 'Upload Photo from PC' }}</span>
          </label>

          @if (presets().length > 0) {
            <select
              class="upload-preset"
              [value]="isPresetValue() ? value() : ''"
              (change)="onPresetChange($event)"
              aria-label="Or choose a preset photo"
            >
              <option value="" disabled>Or pick a preset photo...</option>
              @for (preset of presets(); track preset.url) {
                <option [value]="preset.url">{{ preset.label }}</option>
              }
            </select>
          }
        </div>

        @if (statusText()) {
          <small class="upload-box__ok">{{ statusText() }}</small>
        } @else if (errorText()) {
          <small class="upload-box__err" role="alert">{{ errorText() }}</small>
        } @else {
          <small class="upload-box__hint">
            JPG, PNG, or WebP up to 5 MB · Stored securely via backend upload API
          </small>
        }
      </div>
    </div>
  `,
  styles: `
    .upload-box {
      display: grid;
      grid-template-columns: 96px 1fr;
      gap: 0.9rem;
      align-items: center;
      padding: 0.75rem;
      border-radius: 0.75rem;
      border: 1px dashed var(--color-border);
      background: #f8fbfb;
    }

    .upload-box__preview {
      width: 96px;
      height: 68px;
      border-radius: 0.55rem;
      overflow: hidden;
      border: 1px solid var(--color-border);
      background: #e6efef;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
    }

    .upload-box__controls {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      min-width: 0;
    }

    .upload-box__label {
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--color-primary-dark);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .upload-box__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
    }

    .upload-trigger {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0.45rem 0.9rem;
      border-radius: 999px;
      background: var(--color-primary);
      color: #ffffff;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease;

      &:hover {
        background: var(--color-primary-dark);
      }

      &.upload-trigger--busy {
        opacity: 0.65;
        cursor: wait;
      }

      input[type='file'] {
        display: none;
      }
    }

    .upload-preset {
      padding: 0.42rem 0.65rem;
      border-radius: 0.5rem;
      border: 1px solid var(--color-border);
      background: #ffffff;
      font-size: 0.8rem;
      color: var(--color-text);
      max-width: 220px;
    }

    .upload-box__hint {
      font-size: 0.74rem;
      color: var(--color-text-muted);
    }

    .upload-box__ok {
      font-size: 0.75rem;
      font-weight: 600;
      color: #166534;
    }

    .upload-box__err {
      font-size: 0.75rem;
      font-weight: 600;
      color: #991b1b;
    }

    @media (max-width: 560px) {
      .upload-box {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class ImageUpload {
  protected readonly api = inject(ApiService);

  readonly label = input('Cover Photo');
  readonly value = input<string>('');
  readonly fallbackImage = input('/images/boutique-hotel.jpg');
  readonly presets = input<ImagePresetOption[]>([]);

  readonly valueChange = output<string>();

  protected readonly isUploading = signal(false);
  protected readonly statusText = signal<string | null>(null);
  protected readonly errorText = signal<string | null>(null);

  protected isPresetValue(): boolean {
    const current = this.value();
    return this.presets().some((p) => p.url === current);
  }

  protected onPresetChange(event: Event): void {
    const url = (event.target as HTMLSelectElement).value;
    if (!url) return;
    this.errorText.set(null);
    this.statusText.set('Preset photo selected.');
    this.valueChange.emit(url);
  }

  protected onFileSelected(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;

    this.errorText.set(null);
    this.statusText.set(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.errorText.set('Only JPG, PNG, and WebP images are supported.');
      inputEl.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.errorText.set('File exceeds the 5 MB limit.');
      inputEl.value = '';
      return;
    }

    this.isUploading.set(true);
    this.api.uploadImage(file).subscribe({
      next: (res) => {
        this.isUploading.set(false);
        this.statusText.set(`Uploaded "${file.name}" successfully.`);
        this.valueChange.emit(res.data.imageUrl);
        inputEl.value = '';
      },
      error: (err: HttpErrorResponse) => {
        this.isUploading.set(false);
        this.errorText.set(
          (err.error as { message?: string } | null)?.message ?? 'Upload failed. Please try again.'
        );
        inputEl.value = '';
      },
    });
  }
}
