import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import {
  ConfigurationStore,
  PointRule,
  ScoringConfig,
  SocialRule,
} from '../configuration/configuration-store';
import { BunnyStore } from './bunny-store';
import { BunnyEvent } from './bunny-event';
import { BunnyEventStore } from './bunny-event-store';
import { EditBunnyDialog } from './edit-bunny-dialog';
import { RecordEventDialog, RecordEventDialogData } from './record-event-dialog';

interface TimelineEntry {
  event: BunnyEvent;
  rule: PointRule | SocialRule | null;
  points: number;
  repeat: boolean;
}

const HAPPINESS_DISPLAY_MAX = 10;

const EMPTY_CONFIG: ScoringConfig = {
  foods: [],
  socialInteractions: [],
  ambientEvents: [],
};

const TYPE_ICONS: Record<BunnyEvent['type'], string> = {
  food: 'restaurant',
  social: 'groups',
  ambient: 'nightlight',
};

@Component({
  selector: 'app-bunny-detail-page',
  imports: [
    DatePipe,
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatDialogModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  template: `
    <section class="uv-page">
      <section class="uv-page-header detail-header">
        <nav class="uv-breadcrumbs" aria-label="Breadcrumb">
          <ol>
            <li><a routerLink="/">Main</a></li>
            <li aria-current="page">{{ bunny()?.name ?? 'Unknown bunny' }}</li>
          </ol>
        </nav>

        @if (bunny(); as b) {
          <div class="detail-title-row">
            <div class="detail-identity">
              <div class="detail-photo">
                <img [src]="b.photoUrl || placeholder" alt="{{ b.name }}" />
              </div>
              <div>
                <p class="uv-eyebrow">Bunny</p>
                <h1>{{ b.name }}</h1>
                <p class="uv-lede">{{ b.ageMonths }} months old{{ b.notes ? ' · ' + b.notes : '' }}</p>
              </div>
            </div>
            <div class="detail-actions">
              <button mat-stroked-button (click)="openEditDialog()">
                <mat-icon>edit</mat-icon>
                Edit bunny
              </button>
              <button mat-flat-button (click)="openRecordDialog()">
                <mat-icon>add</mat-icon>
                Record event
              </button>
            </div>
          </div>
        } @else {
          <h1>Bunny not found</h1>
        }
      </section>

      @if (bunny()) {
        <mat-card appearance="outlined" class="uv-card happiness-card">
          <mat-card-content class="uv-card-content">
            <p class="stat-label">Happiness</p>
            <p class="stat-value">{{ happiness() | number: '1.0-1' }}</p>
            <mat-progress-bar mode="determinate" [value]="happinessPercent()" />
            <p class="uv-muted happiness-footnote">
              Derived from {{ timeline().length }} event{{ timeline().length === 1 ? '' : 's' }}
              using the current scoring rules.
            </p>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <div class="panel-heading">
              <div>
                <h2>Event history</h2>
                <p>Most recent first.</p>
              </div>
            </div>

            @if (timeline().length) {
              <ol class="timeline">
                @for (entry of timelineReversed(); track entry.event.id) {
                  <li class="timeline-item">
                    @if (entry.rule?.visual) {
                      <span class="timeline-emoji">{{ entry.rule?.visual }}</span>
                    } @else {
                      <mat-icon class="timeline-icon">{{ iconFor(entry.event.type) }}</mat-icon>
                    }
                    <div class="timeline-body">
                      <p class="timeline-title">
                        {{ labelFor(entry) }}
                        @if (entry.event.type === 'social') {
                          with <strong>{{ partnerName(entry.event) }}</strong>
                        }
                        @if (entry.repeat) {
                          <span class="timeline-badge">repeat ×{{ repeatMultiplier(entry) }}</span>
                        }
                      </p>
                      <p class="timeline-meta">
                        {{ entry.event.occurredAt?.toDate() | date: 'medium' }}
                      </p>
                    </div>
                    <p class="timeline-points" [class.negative]="entry.points < 0">
                      {{ entry.points > 0 ? '+' : '' }}{{ entry.points }}
                    </p>
                  </li>
                }
              </ol>
            } @else {
              <p class="uv-muted">
                No events yet. Record the first meal, play session, or nap to start
                building this bunny's happiness history.
              </p>
            }
          </mat-card-content>
        </mat-card>
      } @else {
        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <p>No bunny with id <code>{{ id() }}</code>.</p>
          </mat-card-content>
        </mat-card>
      }
    </section>
  `,
  styles: [
    `
      .detail-header {
        display: grid;
        gap: var(--uv-space-3);
      }

      .detail-title-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: var(--uv-space-4);
        flex-wrap: wrap;
      }

      .detail-identity {
        display: flex;
        gap: var(--uv-space-3);
        align-items: center;
      }

      .detail-actions {
        display: flex;
        gap: var(--uv-space-2);
        flex-wrap: wrap;
      }

      .detail-photo {
        width: 96px;
        height: 96px;
        border-radius: 50%;
        background: rgba(20, 99, 255, 0.08);
        border: 1px solid var(--uv-color-line);
        display: grid;
        place-items: center;
        overflow: hidden;
        flex-shrink: 0;
      }

      .detail-photo img {
        width: 72%;
        height: 72%;
        object-fit: contain;
      }

      .happiness-card {
        margin-bottom: var(--uv-space-4);
      }

      .stat-label {
        margin: 0;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        font-size: 0.72rem;
        color: var(--uv-color-muted);
      }

      .stat-value {
        margin: 0.15rem 0 0.5rem;
        font-size: 2.25rem;
        font-weight: 700;
        letter-spacing: -0.02em;
      }

      .happiness-footnote {
        margin-top: 0.6rem;
        font-size: 0.9rem;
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

      .timeline {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: var(--uv-space-2);
      }

      .timeline-item {
        display: grid;
        grid-template-columns: auto 1fr auto;
        gap: var(--uv-space-3);
        align-items: center;
        padding: 0.85rem 1rem;
        border: 1px solid var(--uv-color-line);
        border-radius: var(--uv-radius-md);
        background: rgba(255, 255, 255, 0.72);
      }

      .timeline-icon {
        color: var(--uv-color-muted);
      }

      .timeline-emoji {
        font-size: 1.6rem;
        line-height: 1;
      }

      .timeline-body {
        min-width: 0;
      }

      .timeline-title {
        margin: 0;
        font-weight: 500;
      }

      .timeline-meta {
        margin: 0.15rem 0 0;
        color: var(--uv-color-muted);
        font-size: 0.85rem;
      }

      .timeline-points {
        margin: 0;
        font-weight: 700;
        font-size: 1.1rem;
        color: #0f5132;
      }

      .timeline-points.negative {
        color: #b42318;
      }

      .timeline-badge {
        margin-left: 0.5rem;
        padding: 0.1rem 0.5rem;
        border-radius: var(--uv-radius-pill, 999px);
        background: rgba(20, 99, 255, 0.12);
        color: var(--uv-color-accent-strong, #1463ff);
        font-size: 0.75rem;
        font-weight: 600;
      }

      .uv-muted {
        color: var(--uv-color-muted);
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BunnyDetailPage {
  private readonly bunnyStore = inject(BunnyStore);
  private readonly eventStore = inject(BunnyEventStore);
  private readonly configStore = inject(ConfigurationStore);
  private readonly dialog = inject(MatDialog);

  readonly id = input.required<string>();
  protected readonly placeholder = '/img/bunny-placeholder.png';

  protected readonly bunny = computed(() =>
    this.bunnyStore.bunnies().find((b) => b.id === this.id()),
  );

  private readonly config = computed(() => {
    const state = this.configStore.state();
    return state.status === 'loaded' ? state.config : EMPTY_CONFIG;
  });

  protected readonly timeline = computed<TimelineEntry[]>(() => {
    const bunnyId = this.id();
    const config = this.config();
    return this.eventStore
      .events()
      .filter((event) => event.participants.includes(bunnyId))
      .map((event) => ({
        event,
        rule: resolveRule(event, config),
        points: 0,
        repeat: false,
      }));
  });
  protected readonly timelineReversed = computed(() => [...this.timeline()].reverse());
  protected readonly happiness = computed(() => 0);
  protected readonly happinessPercent = computed(() => 0);

  protected iconFor(type: BunnyEvent['type']): string {
    return TYPE_ICONS[type];
  }

  protected labelFor(entry: TimelineEntry): string {
    return entry.rule?.label ?? entry.event.ruleKey;
  }

  protected repeatMultiplier(entry: TimelineEntry): number {
    const rule = entry.rule;
    return rule && 'repeatMultiplier' in rule ? rule.repeatMultiplier : 1;
  }

  protected partnerName(event: BunnyEvent): string {
    if (event.type !== 'social') return '';
    const partner = this.bunnyStore.bunnies().find((b) => b.id === event.partnerBunnyId);
    return partner?.name ?? 'another bunny';
  }

  protected openRecordDialog(): void {
    const bunny = this.bunny();
    if (!bunny) return;
    this.dialog.open<RecordEventDialog, RecordEventDialogData>(RecordEventDialog, {
      data: { bunnyId: bunny.id, bunnyName: bunny.name },
      autoFocus: 'first-tabbable',
      restoreFocus: true,
    });
  }

  protected openEditDialog(): void {
    const bunny = this.bunny();
    if (!bunny) return;
    this.dialog.open(EditBunnyDialog, {
      data: bunny,
      autoFocus: 'first-tabbable',
      restoreFocus: true,
    });
  }
}

function resolveRule(
  event: BunnyEvent,
  config: ScoringConfig,
): PointRule | SocialRule | null {
  switch (event.type) {
    case 'food':
      return config.foods.find((r) => r.key === event.ruleKey) ?? null;
    case 'social':
      return config.socialInteractions.find((r) => r.key === event.ruleKey) ?? null;
    case 'ambient':
      return config.ambientEvents.find((r) => r.key === event.ruleKey) ?? null;
  }
}
