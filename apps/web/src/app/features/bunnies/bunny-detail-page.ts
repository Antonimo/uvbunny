import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { switchMap } from 'rxjs';
import type { BunnyEvent, BunnyProjection, Command, ScoringConfig } from '@uvbunny/domain';
import { ConfigurationStore } from '../configuration/configuration-store';
import { BunnyStore } from './bunny-store';
import { BunnyEventStore } from './bunny-event-store';
import { CommandStore } from './command-store';
import { ProjectionStore } from './projection-store';
import { EditBunnyDialog } from './edit-bunny-dialog';
import { RecordEventDialog, RecordEventDialogData } from './record-event-dialog';

interface TimelineEntry {
  event: BunnyEvent;
  label: string;
  visual: string | undefined;
  points: number;
  partnerName: string | null;
}

interface TypeBreakdownRow {
  type: BunnyEvent['type'];
  label: string;
  visual: string | undefined;
  points: number;
  count: number;
}

interface FoodBreakdownRow {
  key: string;
  label: string;
  visual: string | undefined;
  points: number;
}

interface PlaymateRow {
  bunnyId: string;
  name: string;
  plays: number;
  happiness: number;
}

const HAPPINESS_DISPLAY_MAX = 10;

const DEFAULT_ICON: Record<BunnyEvent['type'], string> = {
  BunnyFed: 'restaurant',
  BunniesPlayed: 'groups',
  BunnyPetted: 'favorite',
  BunnyPooped: 'cloud',
  PoopCleaned: 'cleaning_services',
  BunnyFellAsleep: 'nightlight',
  BunnyWokeUp: 'wb_sunny',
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
            <li><a routerLink="/bunnies">Bunnies</a></li>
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
                <p class="uv-lede">
                  {{ b.ageMonths }} months old{{ b.notes ? ' · ' + b.notes : '' }}
                </p>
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
              Derived from
              {{ projection()?.eventCount ?? timeline().length }} event{{
                (projection()?.eventCount ?? timeline().length) === 1 ? '' : 's'
              }}
              via the pure reducer.
            </p>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined" class="uv-card breakdown-card">
          <mat-card-content class="uv-card-content">
            <div class="panel-heading">
              <div>
                <h2>Happiness breakdown</h2>
                <p>Where this bunny's happiness comes from.</p>
              </div>
            </div>

            <div class="breakdown-grid">
              <section class="breakdown-section">
                <h3 class="breakdown-heading">By event type</h3>
                @if (typeBreakdown().length) {
                  <ul class="breakdown-list">
                    @for (row of typeBreakdown(); track row.type) {
                      <li class="breakdown-row">
                        @if (row.visual) {
                          <span class="breakdown-visual">{{ row.visual }}</span>
                        } @else {
                          <span class="breakdown-visual">•</span>
                        }
                        <div class="breakdown-body">
                          <p class="breakdown-label">{{ row.label }}</p>
                          <p class="breakdown-meta">
                            {{ row.count }} event{{ row.count === 1 ? '' : 's' }}
                          </p>
                        </div>
                        <p class="breakdown-points" [class.negative]="row.points < 0">
                          {{ row.points > 0 ? '+' : '' }}{{ row.points | number: '1.0-1' }}
                        </p>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="uv-muted breakdown-empty">No events yet.</p>
                }
              </section>

              <section class="breakdown-section">
                <h3 class="breakdown-heading">Favorite foods</h3>
                @if (foodBreakdown().length) {
                  <ul class="breakdown-list">
                    @for (row of foodBreakdown(); track row.key) {
                      <li class="breakdown-row">
                        <span class="breakdown-visual">{{ row.visual ?? '•' }}</span>
                        <div class="breakdown-body">
                          <p class="breakdown-label">{{ row.label }}</p>
                          <p class="breakdown-meta">
                            <code>{{ row.key }}</code>
                          </p>
                        </div>
                        <p class="breakdown-points" [class.negative]="row.points < 0">
                          {{ row.points > 0 ? '+' : '' }}{{ row.points | number: '1.0-1' }}
                        </p>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="uv-muted breakdown-empty">No meals yet.</p>
                }
              </section>

              <section class="breakdown-section">
                <h3 class="breakdown-heading">Playmates</h3>
                @if (playmateRows().length) {
                  <ul class="breakdown-list">
                    @for (row of playmateRows(); track row.bunnyId) {
                      <li class="breakdown-row">
                        <span class="breakdown-visual">🐇</span>
                        <div class="breakdown-body">
                          <p class="breakdown-label">{{ row.name }}</p>
                          <p class="breakdown-meta">
                            ×{{ row.plays }} play{{ row.plays === 1 ? '' : 's' }}
                          </p>
                        </div>
                        <p class="breakdown-points" [class.negative]="row.happiness < 0">
                          {{ row.happiness > 0 ? '+' : '' }}{{ row.happiness | number: '1.0-1' }}
                        </p>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="uv-muted breakdown-empty">No play sessions yet.</p>
                }
              </section>
            </div>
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
                    @if (entry.visual) {
                      <span class="timeline-emoji">{{ entry.visual }}</span>
                    } @else {
                      <mat-icon class="timeline-icon">{{ iconFor(entry.event.type) }}</mat-icon>
                    }
                    <div class="timeline-body">
                      <p class="timeline-title">
                        {{ entry.label }}
                        @if (entry.partnerName) {
                          with <strong>{{ entry.partnerName }}</strong>
                        }
                      </p>
                      <p class="timeline-meta">
                        {{ occurredAt(entry.event) | date: 'medium' }}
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
                No events yet. Record the first meal, play session, or nap to start building this
                bunny's happiness history.
              </p>
            }
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <div class="panel-heading">
              <div>
                <h2>Command audit</h2>
                <p>
                  How the event-sourcing backend reacted to each event, newest first. Triggered by
                  event IDs; handled by the reducer.
                </p>
              </div>
            </div>

            @if (commands().length) {
              <ol class="audit">
                @for (cmd of commands(); track cmd.id) {
                  <li class="audit-item" [attr.data-status]="cmd.status">
                    <div class="audit-row">
                      <span class="audit-type">{{ cmd.type }}</span>
                      <span class="audit-status" [attr.data-status]="cmd.status">
                        {{ cmd.status }}
                      </span>
                    </div>
                    <p class="audit-meta">
                      triggered by
                      @for (eid of cmd.triggeredByEventIds; track eid; let last = $last) {
                        <code>{{ eid }}</code
                        >{{ last ? '' : ', ' }}
                      }
                      · {{ cmdTime(cmd) | date: 'medium' }}
                      @if (cmd.attempts > 1) {
                        · attempt {{ cmd.attempts }}
                      }
                    </p>
                    @if (cmd.status === 'succeeded' && cmd.result) {
                      <pre class="audit-result">{{ cmdResult(cmd) }}</pre>
                    }
                    @if (cmd.status === 'failed' && cmd.error) {
                      <p class="audit-error">{{ cmd.error.message }}</p>
                    }
                  </li>
                }
              </ol>
            } @else {
              <p class="uv-muted">
                No commands yet. Record an event to see the dispatcher fan out.
              </p>
            }
          </mat-card-content>
        </mat-card>
      } @else {
        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content">
            <p>
              No bunny with id <code>{{ id() }}</code
              >.
            </p>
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

      .uv-muted {
        color: var(--uv-color-muted);
      }

      .audit {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: var(--uv-space-2);
      }

      .audit-item {
        display: grid;
        gap: 0.35rem;
        padding: 0.75rem 1rem;
        border: 1px solid var(--uv-color-line);
        border-radius: var(--uv-radius-md);
        background: rgba(255, 255, 255, 0.72);
      }

      .audit-item[data-status='failed'] {
        border-color: rgba(180, 35, 24, 0.45);
        background: rgba(255, 224, 224, 0.35);
      }

      .audit-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.75rem;
      }

      .audit-type {
        font-weight: 600;
        font-family: var(--uv-font-mono, monospace);
      }

      .audit-status {
        font-size: 0.75rem;
        font-weight: 600;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        padding: 0.15rem 0.55rem;
        border-radius: var(--uv-radius-pill, 999px);
        background: rgba(20, 99, 255, 0.12);
        color: var(--uv-color-accent-strong, #1463ff);
      }

      .audit-status[data-status='succeeded'] {
        background: rgba(15, 81, 50, 0.12);
        color: #0f5132;
      }

      .audit-status[data-status='failed'] {
        background: rgba(180, 35, 24, 0.14);
        color: #b42318;
      }

      .audit-status[data-status='running'] {
        background: rgba(182, 140, 0, 0.14);
        color: #8a6200;
      }

      .audit-meta {
        margin: 0;
        color: var(--uv-color-muted);
        font-size: 0.82rem;
      }

      .audit-meta code {
        font-size: 0.78rem;
        background: rgba(15, 23, 42, 0.05);
        padding: 0.05rem 0.3rem;
        border-radius: 0.25rem;
      }

      .audit-result {
        margin: 0;
        padding: 0.5rem 0.75rem;
        background: rgba(15, 23, 42, 0.04);
        border-radius: var(--uv-radius-sm, 4px);
        font-size: 0.8rem;
        font-family: var(--uv-font-mono, monospace);
        overflow-x: auto;
      }

      .audit-error {
        margin: 0;
        color: #b42318;
        font-size: 0.85rem;
      }

      .breakdown-card {
        margin-bottom: var(--uv-space-4);
      }

      .breakdown-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
        gap: var(--uv-space-3);
      }

      .breakdown-section {
        display: grid;
        gap: var(--uv-space-2);
      }

      .breakdown-heading {
        margin: 0;
        font-size: 0.78rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--uv-color-muted);
        font-weight: 600;
      }

      .breakdown-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 0.35rem;
      }

      .breakdown-row {
        display: grid;
        grid-template-columns: 1.75rem 1fr auto;
        gap: var(--uv-space-2);
        align-items: center;
        padding: 0.4rem 0.6rem;
        border: 1px solid var(--uv-color-line);
        border-radius: var(--uv-radius-sm, 6px);
        background: rgba(255, 255, 255, 0.72);
      }

      .breakdown-visual {
        font-size: 1.2rem;
        line-height: 1;
        text-align: center;
      }

      .breakdown-body {
        min-width: 0;
      }

      .breakdown-label {
        margin: 0;
        font-size: 0.92rem;
        font-weight: 500;
      }

      .breakdown-meta {
        margin: 0.1rem 0 0;
        font-size: 0.78rem;
        color: var(--uv-color-muted);
      }

      .breakdown-meta code {
        font-size: 0.72rem;
        background: rgba(15, 23, 42, 0.05);
        padding: 0.05rem 0.3rem;
        border-radius: 0.25rem;
      }

      .breakdown-points {
        margin: 0;
        font-weight: 700;
        font-size: 0.98rem;
        color: #0f5132;
      }

      .breakdown-points.negative {
        color: #b42318;
      }

      .breakdown-empty {
        margin: 0;
        font-size: 0.85rem;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BunnyDetailPage {
  private readonly bunnyStore = inject(BunnyStore);
  private readonly eventStore = inject(BunnyEventStore);
  private readonly projectionStore = inject(ProjectionStore);
  private readonly commandStore = inject(CommandStore);
  private readonly configStore = inject(ConfigurationStore);
  private readonly dialog = inject(MatDialog);

  readonly id = input.required<string>();
  protected readonly placeholder = '/img/bunny-placeholder.png';

  protected readonly bunny = computed(() =>
    this.bunnyStore.bunnies().find((b) => b.id === this.id()),
  );

  private readonly events = toSignal(
    toObservable(this.id).pipe(switchMap((id) => this.eventStore.eventsFor(id))),
    { initialValue: [] as BunnyEvent[] },
  );

  protected readonly projection = toSignal(
    toObservable(this.id).pipe(switchMap((id) => this.projectionStore.projectionFor(id))),
    { initialValue: null as BunnyProjection | null },
  );

  protected readonly commands = toSignal(
    toObservable(this.id).pipe(switchMap((id) => this.commandStore.commandsFor(id))),
    { initialValue: [] as Command[] },
  );

  private readonly config = computed<ScoringConfig | null>(() => {
    const state = this.configStore.state();
    return state.status === 'loaded' ? state.config : null;
  });

  protected readonly timeline = computed<TimelineEntry[]>(() => {
    const config = this.config();
    const bunnies = this.bunnyStore.bunnies();
    return this.events().map((event) => {
      const { label, visual, points } = describeEvent(event, config);
      const partnerName =
        event.type === 'BunniesPlayed'
          ? (bunnies.find((b) => b.id === event.partnerBunnyId)?.name ?? 'another bunny')
          : null;
      return { event, label, visual, points, partnerName };
    });
  });

  protected readonly timelineReversed = computed(() => [...this.timeline()].reverse());
  protected readonly happiness = computed(() => this.projection()?.happiness ?? 0);
  protected readonly happinessPercent = computed(() => toPercent(this.happiness()));

  protected readonly typeBreakdown = computed<TypeBreakdownRow[]>(() => {
    const p = this.projection();
    const config = this.config();
    if (!p || !config) return [];
    const rows: TypeBreakdownRow[] = [];
    for (const [type, points] of Object.entries(p.happinessByType) as Array<
      [BunnyEvent['type'], number]
    >) {
      const count = p.counts[type] ?? 0;
      if (count === 0) continue;
      const rule = config[type];
      rows.push({
        type,
        label: rule.label,
        visual: rule.visual,
        points,
        count,
      });
    }
    return rows.sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  });

  protected readonly foodBreakdown = computed<FoodBreakdownRow[]>(() => {
    const p = this.projection();
    const config = this.config();
    if (!p || !config) return [];
    return Object.entries(p.happinessByFood)
      .map(([key, points]): FoodBreakdownRow => {
        const food = config.BunnyFed.foods[key];
        return {
          key,
          label: food?.label ?? key,
          visual: food?.visual,
          points,
        };
      })
      .sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  });

  protected readonly playmateRows = computed<PlaymateRow[]>(() => {
    const p = this.projection();
    if (!p) return [];
    const bunnies = this.bunnyStore.bunnies();
    return Object.entries(p.playmates)
      .map(
        ([bunnyId, stats]): PlaymateRow => ({
          bunnyId,
          name: bunnies.find((b) => b.id === bunnyId)?.name ?? 'Unknown bunny',
          plays: stats.plays,
          happiness: stats.happiness,
        }),
      )
      .sort((a, b) => b.plays - a.plays || Math.abs(b.happiness) - Math.abs(a.happiness));
  });

  protected iconFor(type: BunnyEvent['type']): string {
    return DEFAULT_ICON[type];
  }

  protected occurredAt(event: BunnyEvent): Date | null {
    const ts = event.occurredAt as unknown as { toDate?(): Date } | null;
    return ts?.toDate?.() ?? null;
  }

  protected cmdTime(cmd: Command): Date | null {
    const ts = (cmd.completedAt ?? cmd.startedAt ?? cmd.createdAt) as unknown as {
      toDate?(): Date;
    } | null;
    return ts?.toDate?.() ?? null;
  }

  protected cmdResult(cmd: Command): string {
    try {
      return JSON.stringify(cmd.result, null, 2);
    } catch {
      return String(cmd.result);
    }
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

function toPercent(happiness: number): number {
  const pct = (happiness / HAPPINESS_DISPLAY_MAX) * 100;
  return Math.max(0, Math.min(100, pct));
}

function describeEvent(
  event: BunnyEvent,
  config: ScoringConfig | null,
): { label: string; visual: string | undefined; points: number } {
  if (!config) {
    return { label: event.type, visual: undefined, points: 0 };
  }
  switch (event.type) {
    case 'BunnyFed': {
      const food = config.BunnyFed.foods[event.food];
      return {
        label: food?.label ?? event.food,
        visual: food?.visual ?? config.BunnyFed.visual,
        points: food?.points ?? 0,
      };
    }
    case 'BunniesPlayed':
      return {
        label: config.BunniesPlayed.label,
        visual: config.BunniesPlayed.visual,
        points: config.BunniesPlayed.points,
      };
    case 'BunnyPetted':
    case 'BunnyPooped':
    case 'PoopCleaned':
    case 'BunnyFellAsleep':
    case 'BunnyWokeUp': {
      const rule = config[event.type];
      return { label: rule.label, visual: rule.visual, points: rule.points };
    }
  }
}
