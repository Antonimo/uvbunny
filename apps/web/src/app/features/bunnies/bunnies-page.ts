import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { NotificationService } from '../../shared/notification-service';
import { PhotoPicker } from '../../shared/photo-picker';
import { BunnyRecord, BunnyStore } from './bunny-store';

const BUNNY_PLACEHOLDER = '/img/bunny-placeholder.png';

@Component({
  selector: 'app-bunnies-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    PhotoPicker,
  ],
  template: `
    <section class="uv-page">
      <section class="uv-page-header">
        <h1>Bunnies</h1>
        <p class="uv-lede">Add, edit, and remove bunny records stored in Firestore.</p>
      </section>

      <section class="uv-grid bunnies-layout">
        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <div class="panel-heading">
              <div>
                <h2>{{ editingId() ? 'Edit bunny' : 'Add bunny' }}</h2>
                <p>
                  {{
                    editingId() ? 'Update the selected bunny record.' : 'Create a new bunny record.'
                  }}
                </p>
              </div>
            </div>

            <form class="uv-form" [formGroup]="form" (ngSubmit)="submit()">
              <app-photo-picker [existingUrl]="editingPhotoUrl()" [(file)]="selectedPhoto" />

              <mat-form-field appearance="outline">
                <mat-label>Name</mat-label>
                <input matInput formControlName="name" />
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Age in months</mat-label>
                <input matInput type="number" formControlName="ageMonths" min="0" />
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Notes</mat-label>
                <textarea matInput rows="4" formControlName="notes"></textarea>
              </mat-form-field>

              <div class="uv-actions">
                <button mat-flat-button type="submit" [disabled]="form.invalid || submitting()">
                  {{ submitting() ? 'Saving...' : editingId() ? 'Save changes' : 'Add bunny' }}
                </button>
                @if (editingId()) {
                  <button
                    mat-stroked-button
                    type="button"
                    [disabled]="submitting()"
                    (click)="cancelEdit()"
                  >
                    Cancel
                  </button>
                }
              </div>
            </form>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <div class="panel-heading">
              <div>
                <h2>Bunny roster</h2>
                <p>{{ store.bunnyCount() }} bunnies currently tracked.</p>
              </div>
            </div>

            @if (bunnies().length) {
              <div class="bunny-list">
                @for (bunny of bunnies(); track bunny.id) {
                  <article class="bunny-row">
                    <div class="bunny-avatar">
                      <img [src]="bunny.photoUrl || placeholder" alt="{{ bunny.name }} avatar" />
                    </div>
                    <div class="bunny-copy">
                      <div class="bunny-title-row">
                        <h3>{{ bunny.name }}</h3>
                        <span>{{ bunny.ageMonths }} months</span>
                      </div>
                      <p>{{ bunny.notes || 'No notes yet.' }}</p>
                    </div>

                    <div class="bunny-actions">
                      <button
                        mat-icon-button
                        type="button"
                        aria-label="Edit bunny"
                        [disabled]="submitting()"
                        (click)="startEdit(bunny)"
                      >
                        <mat-icon>edit</mat-icon>
                      </button>
                      <button
                        mat-icon-button
                        type="button"
                        aria-label="Remove bunny"
                        [disabled]="submitting()"
                        (click)="remove(bunny.id)"
                      >
                        <mat-icon>delete</mat-icon>
                      </button>
                    </div>
                  </article>
                }
              </div>
            } @else {
              <p>No bunnies yet. Add your first bunny from the form.</p>
            }
          </mat-card-content>
        </mat-card>
      </section>
    </section>
  `,
  styles: [
    `
      .bunnies-layout {
        align-items: start;
      }

      .panel-heading {
        display: grid;
        gap: var(--uv-space-2);
        margin-bottom: var(--uv-space-3);
      }

      .panel-heading h2,
      .panel-heading p {
        margin: 0;
      }

      .panel-heading p {
        color: var(--uv-color-muted);
      }

      .bunny-list {
        display: grid;
        gap: var(--uv-space-3);
      }

      .bunny-row {
        display: grid;
        grid-template-columns: auto 1fr auto;
        gap: var(--uv-space-3);
        align-items: center;
        padding: 1rem;
        border: 1px solid var(--uv-color-line);
        border-radius: var(--uv-radius-md);
        background: rgba(255, 255, 255, 0.72);
      }

      .bunny-avatar {
        width: 56px;
        height: 56px;
        border-radius: 50%;
        background: rgba(20, 99, 255, 0.08);
        border: 1px solid var(--uv-color-line);
        display: grid;
        place-items: center;
        overflow: hidden;
      }

      .bunny-avatar img {
        width: 70%;
        height: 70%;
        object-fit: contain;
      }

      .bunny-title-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        align-items: baseline;
      }

      .bunny-title-row h3,
      .bunny-copy p {
        margin-bottom: 0;
      }

      .bunny-title-row span,
      .bunny-copy p {
        color: var(--uv-color-muted);
      }

      .bunny-actions {
        display: flex;
        align-items: start;
        gap: 0.25rem;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BunniesPage {
  protected readonly store = inject(BunnyStore);
  private readonly notifications = inject(NotificationService);
  protected readonly bunnies = this.store.bunnies;
  protected readonly editingId = signal<string | null>(null);
  protected readonly editingPhotoUrl = signal<string | null>(null);
  protected readonly selectedPhoto = signal<File | null>(null);
  protected readonly submitting = signal(false);
  protected readonly placeholder = BUNNY_PLACEHOLDER;

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(40)],
    }),
    ageMonths: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0)],
    }),
    notes: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(280)],
    }),
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.submitting()) {
      return;
    }

    const value = {
      name: this.form.controls.name.value.trim(),
      ageMonths: this.form.controls.ageMonths.value,
      notes: this.form.controls.notes.value.trim(),
    };

    this.submitting.set(true);

    try {
      const editingId = this.editingId();
      const photo = this.selectedPhoto();
      if (editingId) {
        await this.store.update(editingId, value, photo);
        this.notifications.success(`Updated ${value.name}`);
        this.cancelEdit();
        return;
      }

      await this.store.add(value, photo);
      this.notifications.success(`Added ${value.name}`);
      this.form.reset({
        name: '',
        ageMonths: 0,
        notes: '',
      });
      this.selectedPhoto.set(null);
    } catch (error) {
      this.notifications.error(extractFirestoreMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }

  protected startEdit(bunny: BunnyRecord): void {
    this.editingId.set(bunny.id);
    this.editingPhotoUrl.set(bunny.photoUrl);
    this.selectedPhoto.set(null);
    this.form.setValue({
      name: bunny.name,
      ageMonths: bunny.ageMonths,
      notes: bunny.notes,
    });
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
    this.editingPhotoUrl.set(null);
    this.selectedPhoto.set(null);
    this.form.reset({
      name: '',
      ageMonths: 0,
      notes: '',
    });
  }

  protected async remove(id: string): Promise<void> {
    if (this.submitting()) {
      return;
    }

    this.submitting.set(true);

    if (this.editingId() === id) {
      this.cancelEdit();
    }

    try {
      await this.store.remove(id);
      this.notifications.success('Bunny removed');
    } catch (error) {
      this.notifications.error(extractFirestoreMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }
}

function extractFirestoreMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Firestore request failed.';
}
