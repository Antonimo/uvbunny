import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import type {
  BunnyFedConfig,
  BunniesPlayedConfig,
  PointConfig,
  ScoringConfig,
} from '@uvbunny/domain';
import { NotificationService } from '../../shared/notification-service';
import { ConfigurationStore } from './configuration-store';

type PointGroup = FormGroup<{
  label: FormControl<string>;
  visual: FormControl<string>;
  points: FormControl<number>;
}>;

type FoodGroup = FormGroup<{
  key: FormControl<string>;
  label: FormControl<string>;
  visual: FormControl<string>;
  points: FormControl<number>;
}>;

type BunnyFedGroup = FormGroup<{
  label: FormControl<string>;
  visual: FormControl<string>;
  foods: FormArray<FoodGroup>;
}>;

type BunniesPlayedGroup = FormGroup<{
  label: FormControl<string>;
  visual: FormControl<string>;
  points: FormControl<number>;
  repeatMultiplier: FormControl<number>;
}>;

type ConfigForm = FormGroup<{
  BunnyFed: BunnyFedGroup;
  BunniesPlayed: BunniesPlayedGroup;
  BunnyPetted: PointGroup;
  BunnyPooped: PointGroup;
  PoopCleaned: PointGroup;
  BunnyFellAsleep: PointGroup;
  BunnyWokeUp: PointGroup;
}>;

const SIMPLE_EVENT_TYPES = [
  'BunnyPetted',
  'BunnyPooped',
  'PoopCleaned',
  'BunnyFellAsleep',
  'BunnyWokeUp',
] as const;

type SimpleEventType = (typeof SIMPLE_EVENT_TYPES)[number];

@Component({
  selector: 'app-configuration-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  template: `
    <section class="uv-page">
      <section class="uv-page-header">
        <p class="uv-eyebrow">Configuration</p>
        <h1>Scoring Rules</h1>
        <p class="uv-lede">
          Edit how each domain event scores. Saving emits a
          <code>ScoringConfigUpdated</code> event, which fans out to every bunny as a
          <code>RebuildProjection</code> command — you'll see happiness refresh across the
          dashboard.
        </p>
      </section>

      @switch (state().status) {
        @case ('loading') {
          <mat-card appearance="outlined" class="uv-card">
            <mat-card-content class="uv-card-content">
              <p class="uv-muted">Loading configuration…</p>
            </mat-card-content>
          </mat-card>
        }
        @case ('missing') {
          <mat-card appearance="outlined" class="uv-card">
            <mat-card-content class="uv-card-content">
              <h2>No scoring configuration yet</h2>
              <p>
                The <code>system/config</code> document does not exist. Seed it from the repo root:
              </p>
              <pre class="uv-code">npm run seed:config</pre>
            </mat-card-content>
          </mat-card>
        }
        @case ('loaded') {
          <form class="uv-form config-form" [formGroup]="form" (ngSubmit)="submit()">
            <mat-card appearance="outlined" class="uv-card">
              <mat-card-content class="uv-card-content" [formGroupName]="'BunnyFed'">
                <div class="panel-heading">
                  <div>
                    <h2>BunnyFed</h2>
                    <p>
                      Foods a bunny can eat. Each food is its own entry on the event's payload;
                      points come from the per-food value.
                    </p>
                  </div>
                  <button
                    mat-stroked-button
                    type="button"
                    (click)="addFood()"
                    [disabled]="submitting()"
                  >
                    <mat-icon>add</mat-icon>
                    Add food
                  </button>
                </div>

                <div class="row-head">
                  <mat-form-field
                    appearance="outline"
                    subscriptSizing="dynamic"
                    class="visual-field"
                  >
                    <mat-label>Icon</mat-label>
                    <input matInput formControlName="visual" maxlength="4" />
                  </mat-form-field>
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>Label</mat-label>
                    <input matInput formControlName="label" />
                  </mat-form-field>
                </div>

                <div class="food-list" formArrayName="foods">
                  @for (group of foods.controls; track $index; let i = $index) {
                    <div class="food-row" [formGroupName]="i">
                      <mat-form-field
                        appearance="outline"
                        subscriptSizing="dynamic"
                        class="visual-field"
                      >
                        <mat-label>Icon</mat-label>
                        <input matInput formControlName="visual" maxlength="4" />
                      </mat-form-field>
                      <mat-form-field appearance="outline" subscriptSizing="dynamic">
                        <mat-label>Key</mat-label>
                        <input matInput formControlName="key" />
                      </mat-form-field>
                      <mat-form-field appearance="outline" subscriptSizing="dynamic">
                        <mat-label>Label</mat-label>
                        <input matInput formControlName="label" />
                      </mat-form-field>
                      <mat-form-field appearance="outline" subscriptSizing="dynamic">
                        <mat-label>Points</mat-label>
                        <input matInput type="number" formControlName="points" />
                      </mat-form-field>
                      <button
                        mat-icon-button
                        type="button"
                        aria-label="Remove food"
                        [disabled]="submitting()"
                        (click)="removeFood(i)"
                      >
                        <mat-icon>delete</mat-icon>
                      </button>
                    </div>
                  } @empty {
                    <p class="uv-muted">No foods. Add one to start.</p>
                  }
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="uv-card">
              <mat-card-content class="uv-card-content" [formGroupName]="'BunniesPlayed'">
                <div class="panel-heading">
                  <div>
                    <h2>BunniesPlayed</h2>
                    <p>
                      Base points per play event. Repeat multiplier applies when the same pair has
                      played together before.
                    </p>
                  </div>
                </div>
                <div class="play-row">
                  <mat-form-field
                    appearance="outline"
                    subscriptSizing="dynamic"
                    class="visual-field"
                  >
                    <mat-label>Icon</mat-label>
                    <input matInput formControlName="visual" maxlength="4" />
                  </mat-form-field>
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>Label</mat-label>
                    <input matInput formControlName="label" />
                  </mat-form-field>
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>Points</mat-label>
                    <input matInput type="number" formControlName="points" />
                  </mat-form-field>
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>Repeat ×</mat-label>
                    <input matInput type="number" step="0.5" formControlName="repeatMultiplier" />
                  </mat-form-field>
                </div>
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="uv-card">
              <mat-card-content class="uv-card-content">
                <div class="panel-heading">
                  <div>
                    <h2>Single-bunny events</h2>
                    <p>Petting, pooping, cleanup, and nap states — one row per event type.</p>
                  </div>
                </div>
                <div class="simple-list">
                  @for (type of simpleTypes; track type) {
                    <div class="simple-row" [formGroupName]="type">
                      <p class="type-label">{{ type }}</p>
                      <mat-form-field
                        appearance="outline"
                        subscriptSizing="dynamic"
                        class="visual-field"
                      >
                        <mat-label>Icon</mat-label>
                        <input matInput formControlName="visual" maxlength="4" />
                      </mat-form-field>
                      <mat-form-field appearance="outline" subscriptSizing="dynamic">
                        <mat-label>Label</mat-label>
                        <input matInput formControlName="label" />
                      </mat-form-field>
                      <mat-form-field appearance="outline" subscriptSizing="dynamic">
                        <mat-label>Points</mat-label>
                        <input matInput type="number" formControlName="points" />
                      </mat-form-field>
                    </div>
                  }
                </div>
              </mat-card-content>
            </mat-card>

            @if (form.dirty || submitting()) {
              <div class="action-bar">
                <div class="action-bar-status">
                  @if (submitting()) {
                    <mat-icon class="status-icon">sync</mat-icon>
                    <span class="status-text">Saving…</span>
                  } @else {
                    <mat-icon class="status-icon">edit</mat-icon>
                    <span class="status-text">You have unsaved changes</span>
                  }
                </div>
                <button
                  mat-flat-button
                  type="submit"
                  color="primary"
                  [disabled]="form.invalid || submitting()"
                >
                  {{ submitting() ? 'Saving…' : 'Save scoring rules' }}
                </button>
              </div>
            }
          </form>
        }
      }
    </section>
  `,
  styles: [
    `
      .panel-heading {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: var(--uv-space-3);
        margin-bottom: var(--uv-space-3);
      }

      .panel-heading h2,
      .panel-heading p {
        margin: 0;
      }

      .panel-heading p {
        color: var(--uv-color-muted);
        max-width: 52ch;
      }

      .row-head {
        display: grid;
        grid-template-columns: 4.5rem 1fr;
        gap: var(--uv-space-3);
        margin-bottom: var(--uv-space-3);
      }

      .food-list {
        display: grid;
        gap: var(--uv-space-2);
      }

      .food-row {
        display: grid;
        grid-template-columns: 4.5rem 1fr 1.4fr 0.8fr auto;
        gap: var(--uv-space-3);
        align-items: center;
      }

      .play-row {
        display: grid;
        grid-template-columns: 4.5rem 1.4fr 0.8fr 0.8fr;
        gap: var(--uv-space-3);
        align-items: center;
      }

      .simple-list {
        display: grid;
        gap: var(--uv-space-2);
      }

      .simple-row {
        display: grid;
        grid-template-columns: 11rem 4.5rem 1.6fr 0.8fr;
        gap: var(--uv-space-3);
        align-items: center;
      }

      .type-label {
        margin: 0;
        font-family: var(--uv-font-mono, monospace);
        font-weight: 600;
      }

      .visual-field input {
        text-align: center;
        font-size: 1.25rem;
      }

      .uv-muted {
        color: var(--uv-color-muted);
      }

      .config-form {
        padding-bottom: 6rem;
      }

      .action-bar {
        position: fixed;
        left: 50%;
        bottom: var(--uv-space-4);
        transform: translateX(-50%);
        z-index: 20;
        display: flex;
        align-items: center;
        gap: var(--uv-space-3);
        padding: 0.6rem 0.6rem 0.6rem 1.1rem;
        background: #fff;
        border: 1px solid var(--uv-color-accent-strong, #1463ff);
        border-radius: 999px;
        box-shadow: 0 12px 28px rgba(20, 99, 255, 0.18);
        max-width: calc(100vw - 2rem);
        animation: action-bar-in 180ms ease-out;
      }

      @keyframes action-bar-in {
        from {
          opacity: 0;
          transform: translate(-50%, 12px);
        }
        to {
          opacity: 1;
          transform: translate(-50%, 0);
        }
      }

      .action-bar-status {
        display: flex;
        align-items: center;
        gap: var(--uv-space-2);
      }

      .status-icon {
        color: var(--uv-color-accent-strong, #1463ff);
      }

      .status-text {
        font-weight: 500;
      }

      @media (max-width: 560px) {
        .status-text {
          display: none;
        }
      }

      @media (max-width: 720px) {
        .food-row,
        .play-row,
        .simple-row,
        .row-head {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationPage {
  protected readonly store = inject(ConfigurationStore);
  private readonly notifications = inject(NotificationService);
  protected readonly state = this.store.state;
  protected readonly submitting = signal(false);
  protected readonly simpleTypes = SIMPLE_EVENT_TYPES;

  protected readonly form: ConfigForm = new FormGroup({
    BunnyFed: new FormGroup({
      label: textControl(),
      visual: visualControl(),
      foods: new FormArray<FoodGroup>([]),
    }),
    BunniesPlayed: new FormGroup({
      label: textControl(),
      visual: visualControl(),
      points: numberControl(),
      repeatMultiplier: numberControl({ min: 0 }),
    }),
    BunnyPetted: pointGroup(),
    BunnyPooped: pointGroup(),
    PoopCleaned: pointGroup(),
    BunnyFellAsleep: pointGroup(),
    BunnyWokeUp: pointGroup(),
  });

  protected get foods(): FormArray<FoodGroup> {
    return this.form.controls.BunnyFed.controls.foods;
  }

  constructor() {
    let hydrated = false;
    effect(() => {
      const s = this.store.state();
      if (s.status !== 'loaded') return;
      if (hydrated || this.form.dirty) return;
      this.hydrate(s.config);
      hydrated = true;
    });
  }

  protected addFood(): void {
    this.foods.push(buildFoodGroup({ key: '', label: '', visual: '', points: 0 }));
    this.foods.markAsDirty();
  }

  protected removeFood(index: number): void {
    this.foods.removeAt(index);
    this.foods.markAsDirty();
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.submitting()) return;

    this.submitting.set(true);
    try {
      const config = this.toConfig(this.form.getRawValue());
      await this.store.save(config);
      this.form.markAsPristine();
      this.notifications.success('Scoring rules saved — rebuilding projections');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Save failed.';
      this.notifications.error(`Could not save: ${message}`);
    } finally {
      this.submitting.set(false);
    }
  }

  private hydrate(config: ScoringConfig): void {
    this.form.controls.BunnyFed.patchValue({
      label: config.BunnyFed.label,
      visual: config.BunnyFed.visual ?? '',
    });
    this.foods.clear();
    for (const [key, food] of Object.entries(config.BunnyFed.foods)) {
      this.foods.push(buildFoodGroup({ key, ...food, visual: food.visual ?? '' }));
    }

    this.form.controls.BunniesPlayed.patchValue({
      label: config.BunniesPlayed.label,
      visual: config.BunniesPlayed.visual ?? '',
      points: config.BunniesPlayed.points,
      repeatMultiplier: config.BunniesPlayed.repeatMultiplier,
    });

    for (const type of SIMPLE_EVENT_TYPES) {
      const rule = config[type];
      this.form.controls[type].patchValue({
        label: rule.label,
        visual: rule.visual ?? '',
        points: rule.points,
      });
    }
  }

  private toConfig(raw: ReturnType<ConfigForm['getRawValue']>): ScoringConfig {
    const foods: Record<string, { label: string; visual?: string; points: number }> = {};
    for (const food of raw.BunnyFed.foods) {
      if (!food.key) continue;
      foods[food.key] = {
        label: food.label,
        visual: food.visual || undefined,
        points: food.points,
      };
    }

    const bunnyFed: BunnyFedConfig = {
      label: raw.BunnyFed.label,
      visual: raw.BunnyFed.visual || undefined,
      foods,
    };

    const bunniesPlayed: BunniesPlayedConfig = {
      label: raw.BunniesPlayed.label,
      visual: raw.BunniesPlayed.visual || undefined,
      points: raw.BunniesPlayed.points,
      repeatMultiplier: raw.BunniesPlayed.repeatMultiplier,
    };

    const simple = Object.fromEntries(
      SIMPLE_EVENT_TYPES.map((type): [SimpleEventType, PointConfig] => {
        const g = raw[type];
        return [type, { label: g.label, visual: g.visual || undefined, points: g.points }];
      }),
    ) as Record<SimpleEventType, PointConfig>;

    return {
      BunnyFed: bunnyFed,
      BunniesPlayed: bunniesPlayed,
      ...simple,
    };
  }
}

function textControl(): FormControl<string> {
  return new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(60)],
  });
}

function visualControl(): FormControl<string> {
  return new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(4)],
  });
}

function numberControl(opts: { min?: number } = {}): FormControl<number> {
  const validators = [Validators.required];
  if (opts.min !== undefined) validators.push(Validators.min(opts.min));
  return new FormControl(0, { nonNullable: true, validators });
}

function pointGroup(): PointGroup {
  return new FormGroup({
    label: textControl(),
    visual: visualControl(),
    points: numberControl(),
  });
}

function buildFoodGroup(food: {
  key: string;
  label: string;
  visual: string;
  points: number;
}): FoodGroup {
  return new FormGroup({
    key: new FormControl(food.key, {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^[a-zA-Z][a-zA-Z0-9_-]*$/)],
    }),
    label: new FormControl(food.label, {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(60)],
    }),
    visual: new FormControl(food.visual, {
      nonNullable: true,
      validators: [Validators.maxLength(4)],
    }),
    points: new FormControl(food.points, {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });
}
