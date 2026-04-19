import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { NotificationService } from '../../shared/notification-service';
import {
  ConfigurationStore,
  PointRule,
  ScoringConfig,
  SocialRule,
} from './configuration-store';

type PointRuleGroup = FormGroup<{
  key: FormControl<string>;
  label: FormControl<string>;
  visual: FormControl<string>;
  points: FormControl<number>;
}>;

type SocialRuleGroup = FormGroup<{
  key: FormControl<string>;
  label: FormControl<string>;
  visual: FormControl<string>;
  points: FormControl<number>;
  repeatMultiplier: FormControl<number>;
  requiresPartner: FormControl<boolean>;
}>;

@Component({
  selector: 'app-configuration-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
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
          Manage the catalogs of food, social interactions, and ambient events
          emitted by the daycare simulation. Projections re-read the event
          stream with these values, so edits apply retroactively.
        </p>
      </section>

      @if (state().status === 'loading') {
        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <p class="uv-muted">Loading configuration…</p>
          </mat-card-content>
        </mat-card>
      } @else if (state().status === 'missing') {
        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <h2>No scoring configuration yet</h2>
            <p>
              The <code>config/scoring</code> document does not exist in Firestore.
              Seed it from a terminal:
            </p>
            <pre class="uv-code">cd functions &amp;&amp; npm run seed:config</pre>
            <p class="uv-muted">
              The page will update automatically once the document appears.
            </p>
          </mat-card-content>
        </mat-card>
      }

      <form class="uv-form" [formGroup]="form" (ngSubmit)="submit()" [hidden]="state().status !== 'loaded'">
        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <div class="panel-heading">
              <div>
                <h2>Food types</h2>
                <p>Items bunnies bump into and eat. Points apply per eating event.</p>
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

            <div class="rule-list" formArrayName="foods">
              @for (group of foods.controls; track $index; let i = $index) {
                <div class="rule-row" [formGroupName]="i">
                  <mat-form-field appearance="outline" subscriptSizing="dynamic" class="rule-visual">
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
                    aria-label="Remove food type"
                    [disabled]="submitting()"
                    (click)="foods.removeAt(i)"
                  >
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              } @empty {
                <p class="uv-muted">No food types yet. Add one to start.</p>
              }
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <div class="panel-heading">
              <div>
                <h2>Social interactions</h2>
                <p>
                  Interactions between bunnies, or between the player and a
                  bunny. The repeat multiplier applies when the same pair has
                  interacted before.
                </p>
              </div>
              <button
                mat-stroked-button
                type="button"
                (click)="addSocial()"
                [disabled]="submitting()"
              >
                <mat-icon>add</mat-icon>
                Add interaction
              </button>
            </div>

            <div class="rule-list" formArrayName="socialInteractions">
              @for (group of socialInteractions.controls; track $index; let i = $index) {
                <div class="rule-row rule-row-social" [formGroupName]="i">
                  <mat-form-field appearance="outline" subscriptSizing="dynamic" class="rule-visual">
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
                  <mat-form-field appearance="outline" subscriptSizing="dynamic">
                    <mat-label>Repeat ×</mat-label>
                    <input
                      matInput
                      type="number"
                      step="0.5"
                      formControlName="repeatMultiplier"
                    />
                  </mat-form-field>
                  <mat-checkbox formControlName="requiresPartner" class="rule-partner-toggle">
                    Needs partner
                  </mat-checkbox>
                  <button
                    mat-icon-button
                    type="button"
                    aria-label="Remove interaction"
                    [disabled]="submitting()"
                    (click)="socialInteractions.removeAt(i)"
                  >
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              } @empty {
                <p class="uv-muted">No social interactions yet.</p>
              }
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <div class="panel-heading">
              <div>
                <h2>Ambient events</h2>
                <p>
                  Passive events from the play area — sleeping, pooping, poop
                  cleanup, and anything else the simulation emits on its own.
                  Negative points reduce happiness.
                </p>
              </div>
              <button
                mat-stroked-button
                type="button"
                (click)="addAmbient()"
                [disabled]="submitting()"
              >
                <mat-icon>add</mat-icon>
                Add event
              </button>
            </div>

            <div class="rule-list" formArrayName="ambientEvents">
              @for (group of ambientEvents.controls; track $index; let i = $index) {
                <div class="rule-row" [formGroupName]="i">
                  <mat-form-field appearance="outline" subscriptSizing="dynamic" class="rule-visual">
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
                    aria-label="Remove event"
                    [disabled]="submitting()"
                    (click)="ambientEvents.removeAt(i)"
                  >
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              } @empty {
                <p class="uv-muted">No ambient events yet.</p>
              }
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <div class="uv-actions">
              <button
                mat-flat-button
                type="submit"
                [disabled]="form.invalid || submitting()"
              >
                {{ submitting() ? 'Saving...' : 'Save scoring rules' }}
              </button>
            </div>
          </mat-card-content>
        </mat-card>
      </form>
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

      .rule-list {
        display: grid;
        gap: var(--uv-space-3);
      }

      .rule-row {
        display: grid;
        grid-template-columns: 4.5rem 1fr 1.4fr 0.8fr auto;
        gap: var(--uv-space-3);
        align-items: center;
      }

      .rule-row-social {
        grid-template-columns: 4.5rem 1fr 1.4fr 0.8fr 0.8fr auto auto;
      }

      .rule-partner-toggle {
        white-space: nowrap;
      }

      .rule-visual input {
        text-align: center;
        font-size: 1.25rem;
      }

      .uv-muted {
        color: var(--uv-color-muted);
      }

      @media (max-width: 720px) {
        .rule-row,
        .rule-row-social {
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

  protected readonly form = new FormGroup({
    foods: new FormArray<PointRuleGroup>([]),
    socialInteractions: new FormArray<SocialRuleGroup>([]),
    ambientEvents: new FormArray<PointRuleGroup>([]),
  });

  protected get foods(): FormArray<PointRuleGroup> {
    return this.form.controls.foods;
  }
  protected get socialInteractions(): FormArray<SocialRuleGroup> {
    return this.form.controls.socialInteractions;
  }
  protected get ambientEvents(): FormArray<PointRuleGroup> {
    return this.form.controls.ambientEvents;
  }

  constructor() {
    let hydrated = false;
    effect(() => {
      const state = this.store.state();
      if (state.status !== 'loaded') {
        return;
      }
      if (hydrated || this.form.dirty) {
        return;
      }
      this.hydrate(state.config);
      hydrated = true;
    });
  }

  protected addFood(): void {
    this.foods.push(buildPointRuleGroup({ key: '', label: '', visual: '', points: 0 }));
    this.foods.markAsDirty();
  }

  protected addSocial(): void {
    this.socialInteractions.push(
      buildSocialRuleGroup({
        key: '',
        label: '',
        visual: '',
        points: 0,
        repeatMultiplier: 1,
        requiresPartner: true,
      }),
    );
    this.socialInteractions.markAsDirty();
  }

  protected addAmbient(): void {
    this.ambientEvents.push(buildPointRuleGroup({ key: '', label: '', visual: '', points: 0 }));
    this.ambientEvents.markAsDirty();
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.submitting()) {
      return;
    }

    this.submitting.set(true);

    const value = this.form.getRawValue() as ScoringConfig;

    try {
      await this.store.save(value);
      this.form.markAsPristine();
      this.notifications.success('Scoring rules saved');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Firestore request failed.';
      this.notifications.error(`Could not save scoring rules: ${message}`);
    } finally {
      this.submitting.set(false);
    }
  }

  private hydrate(config: ScoringConfig): void {
    this.foods.clear();
    for (const rule of config.foods) {
      this.foods.push(buildPointRuleGroup(rule));
    }

    this.socialInteractions.clear();
    for (const rule of config.socialInteractions) {
      this.socialInteractions.push(buildSocialRuleGroup(rule));
    }

    this.ambientEvents.clear();
    for (const rule of config.ambientEvents) {
      this.ambientEvents.push(buildPointRuleGroup(rule));
    }
  }
}

function buildPointRuleGroup(rule: PointRule): PointRuleGroup {
  return new FormGroup({
    key: new FormControl(rule.key, {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^[a-zA-Z][a-zA-Z0-9_-]*$/)],
    }),
    label: new FormControl(rule.label, {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(60)],
    }),
    visual: new FormControl(rule.visual ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(4)],
    }),
    points: new FormControl(rule.points, {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });
}

function buildSocialRuleGroup(rule: SocialRule): SocialRuleGroup {
  return new FormGroup({
    key: new FormControl(rule.key, {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^[a-zA-Z][a-zA-Z0-9_-]*$/)],
    }),
    label: new FormControl(rule.label, {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(60)],
    }),
    visual: new FormControl(rule.visual ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(4)],
    }),
    points: new FormControl(rule.points, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    repeatMultiplier: new FormControl(rule.repeatMultiplier, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0)],
    }),
    requiresPartner: new FormControl(rule.requiresPartner !== false, {
      nonNullable: true,
    }),
  });
}
