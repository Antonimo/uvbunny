import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { NotificationService } from '../../shared/notification-service';
import { PhotoPicker } from '../../shared/photo-picker';
import { BunnyRecord, BunnyStore } from './bunny-store';

@Component({
  selector: 'app-edit-bunny-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    PhotoPicker,
  ],
  template: `
    <h2 mat-dialog-title>Edit {{ data.name }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" class="uv-form">
      <mat-dialog-content class="uv-form-body">
        <app-photo-picker
          [existingUrl]="data.photoUrl"
          [(file)]="selectedPhoto"
        />

        <mat-form-field appearance="outline">
          <mat-label>Name</mat-label>
          <input matInput formControlName="name" autocomplete="off" />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Age in months</mat-label>
          <input matInput type="number" formControlName="ageMonths" min="0" />
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Notes</mat-label>
          <textarea matInput rows="3" formControlName="notes"></textarea>
        </mat-form-field>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" [disabled]="submitting()" (click)="dialogRef.close()">
          Cancel
        </button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || submitting()">
          {{ submitting() ? 'Saving…' : 'Save changes' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: [
    `
      .uv-form-body {
        display: grid;
        gap: var(--uv-space-3);
        min-width: 320px;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditBunnyDialog {
  protected readonly dialogRef = inject(MatDialogRef<EditBunnyDialog>);
  protected readonly data = inject<BunnyRecord>(MAT_DIALOG_DATA);
  private readonly store = inject(BunnyStore);
  private readonly notifications = inject(NotificationService);

  protected readonly submitting = signal(false);
  protected readonly selectedPhoto = signal<File | null>(null);

  protected readonly form = new FormGroup({
    name: new FormControl(this.data.name, {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(40)],
    }),
    ageMonths: new FormControl(this.data.ageMonths, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0)],
    }),
    notes: new FormControl(this.data.notes, {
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
      await this.store.update(this.data.id, value, this.selectedPhoto());
      this.notifications.success(`Updated ${value.name}`);
      this.dialogRef.close(true);
    } catch (error) {
      this.notifications.error(
        error instanceof Error ? error.message : 'Could not save changes.',
      );
      this.submitting.set(false);
    }
  }
}
