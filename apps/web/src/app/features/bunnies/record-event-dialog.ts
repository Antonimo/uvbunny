import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { BUNNY_EVENT_TYPES, type BunnyEventPayload, type BunnyEventType } from '@uvbunny/domain';
import { NotificationService } from '../../shared/notification-service';
import { ConfigurationStore } from '../configuration/configuration-store';
import { BunnyStore } from './bunny-store';
import { BunnyEventStore } from './bunny-event-store';

export interface RecordEventDialogData {
  bunnyId: string;
  bunnyName: string;
}

interface EventTypeOption {
  value: BunnyEventType;
  label: string;
  visual?: string;
}

interface FoodOption {
  key: string;
  label: string;
  visual?: string;
}

@Component({
  selector: 'app-record-event-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title>What happened with {{ data.bunnyName }}?</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" class="uv-form">
      <mat-dialog-content class="dialog-body">
        @if (configMissing()) {
          <p class="uv-error">
            Scoring configuration is missing. Seed <code>system/config</code> first.
          </p>
        } @else {
          <mat-form-field appearance="outline">
            <mat-label>Event</mat-label>
            <mat-select formControlName="type">
              @for (option of eventTypeOptions(); track option.value) {
                <mat-option [value]="option.value">
                  @if (option.visual) {
                    <span class="rule-visual">{{ option.visual }}</span>
                  }
                  {{ option.label }}
                </mat-option>
              }
            </mat-select>
          </mat-form-field>

          @if (selectedType() === 'BunnyFed') {
            <mat-form-field appearance="outline">
              <mat-label>Food</mat-label>
              <mat-select formControlName="food">
                @for (food of foodOptions(); track food.key) {
                  <mat-option [value]="food.key">
                    @if (food.visual) {
                      <span class="rule-visual">{{ food.visual }}</span>
                    }
                    {{ food.label }}
                  </mat-option>
                } @empty {
                  <mat-option disabled>No foods configured</mat-option>
                }
              </mat-select>
            </mat-form-field>
          }

          @if (selectedType() === 'BunniesPlayed') {
            <mat-form-field appearance="outline">
              <mat-label>With</mat-label>
              <mat-select formControlName="partnerBunnyId">
                @for (other of otherBunnies(); track other.id) {
                  <mat-option [value]="other.id">
                    <span class="partner-option">
                      <span class="partner-avatar">
                        <img [src]="other.photoUrl || placeholder" alt="" />
                      </span>
                      <span>{{ other.name }}</span>
                    </span>
                  </mat-option>
                } @empty {
                  <mat-option disabled>No other bunnies available</mat-option>
                }
              </mat-select>
            </mat-form-field>
          }
        }
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" [disabled]="submitting()" (click)="dialogRef.close()">
          Cancel
        </button>
        <button mat-flat-button type="submit" [disabled]="!canSubmit() || submitting()">
          {{ submitting() ? 'Recording…' : 'Record event' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: [
    `
      .dialog-body {
        display: grid;
        gap: var(--uv-space-3);
        min-width: 340px;
      }

      .rule-visual {
        margin-right: 0.4rem;
      }

      .partner-option {
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
      }

      .partner-avatar {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: rgba(20, 99, 255, 0.08);
        border: 1px solid var(--uv-color-line);
        display: grid;
        place-items: center;
        overflow: hidden;
        flex-shrink: 0;
      }

      .partner-avatar img {
        width: 72%;
        height: 72%;
        object-fit: contain;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordEventDialog {
  protected readonly dialogRef = inject(MatDialogRef<RecordEventDialog>);
  protected readonly data = inject<RecordEventDialogData>(MAT_DIALOG_DATA);
  private readonly events = inject(BunnyEventStore);
  private readonly bunnyStore = inject(BunnyStore);
  private readonly configStore = inject(ConfigurationStore);
  private readonly notifications = inject(NotificationService);

  protected readonly submitting = signal(false);
  protected readonly placeholder = '/img/bunny-placeholder.png';

  protected readonly form = new FormGroup({
    type: new FormControl<BunnyEventType>('BunnyFed', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    food: new FormControl('', { nonNullable: true }),
    partnerBunnyId: new FormControl('', { nonNullable: true }),
  });

  protected readonly selectedType = toSignal(this.form.controls.type.valueChanges, {
    initialValue: this.form.controls.type.value,
  });

  private readonly loadedConfig = computed(() => {
    const state = this.configStore.state();
    return state.status === 'loaded' ? state.config : null;
  });

  protected readonly configMissing = computed(() => this.configStore.state().status === 'missing');

  protected readonly eventTypeOptions = computed<EventTypeOption[]>(() => {
    const config = this.loadedConfig();
    if (!config) return [];
    return BUNNY_EVENT_TYPES.map((type) => ({
      value: type,
      label: config[type].label,
      visual: config[type].visual,
    }));
  });

  protected readonly foodOptions = computed<FoodOption[]>(() => {
    const config = this.loadedConfig();
    if (!config) return [];
    return Object.entries(config.BunnyFed.foods).map(([key, food]) => ({
      key,
      label: food.label,
      visual: food.visual,
    }));
  });

  protected readonly otherBunnies = computed(() =>
    this.bunnyStore.bunnies().filter((b) => b.id !== this.data.bunnyId),
  );

  constructor() {
    this.form.controls.type.valueChanges.subscribe(() => {
      this.form.controls.food.setValue('');
      this.form.controls.partnerBunnyId.setValue('');
    });
  }

  protected canSubmit(): boolean {
    const type = this.selectedType();
    const { food, partnerBunnyId } = this.form.controls;
    if (type === 'BunnyFed' && !food.value) return false;
    if (type === 'BunniesPlayed' && !partnerBunnyId.value) return false;
    return true;
  }

  protected async submit(): Promise<void> {
    if (!this.canSubmit() || this.submitting()) return;

    const value = this.form.getRawValue();
    const payload = this.buildPayload(value.type, value.food, value.partnerBunnyId);
    if (!payload) return;

    this.submitting.set(true);
    try {
      await this.events.record(this.data.bunnyId, payload);
      this.notifications.success('Event recorded');
      this.dialogRef.close(true);
    } catch (error) {
      this.notifications.error(error instanceof Error ? error.message : 'Could not record event.');
      this.submitting.set(false);
    }
  }

  private buildPayload(
    type: BunnyEventType,
    food: string,
    partnerBunnyId: string,
  ): BunnyEventPayload | null {
    switch (type) {
      case 'BunnyFed':
        return { type: 'BunnyFed', food };
      case 'BunniesPlayed':
        return { type: 'BunniesPlayed', partnerBunnyId };
      case 'BunnyPetted':
      case 'BunnyPooped':
      case 'PoopCleaned':
      case 'BunnyFellAsleep':
      case 'BunnyWokeUp':
        return { type };
    }
  }
}
