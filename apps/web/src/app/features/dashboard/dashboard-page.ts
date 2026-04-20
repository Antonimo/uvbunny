import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { BunnyRecord, BunnyStore } from '../bunnies/bunny-store';
import { ProjectionStore } from '../bunnies/projection-store';
import { AddBunnyDialog } from './add-bunny-dialog';

const HAPPINESS_DISPLAY_MAX = 10;

interface BunnyWithHappiness extends BunnyRecord {
  happiness: number;
}

@Component({
  selector: 'app-dashboard-page',
  imports: [
    DecimalPipe,
    MatButtonModule,
    MatCardModule,
    MatDialogModule,
    MatIconModule,
    MatProgressBarModule,
  ],
  template: `
    <section class="uv-page">
      <section class="uv-page-header overview-header">
        <div>
          <p class="uv-eyebrow">Main</p>
          <h1>Your bunnies</h1>
          <p class="uv-lede">Track each bunny's happiness and welcome new ones to the family.</p>
        </div>
        <button mat-flat-button (click)="openAddDialog()">
          <mat-icon>add</mat-icon>
          Add bunny
        </button>
      </section>

      <section class="overview-stats">
        <mat-card appearance="outlined" class="uv-card stat-card">
          <mat-card-content class="uv-card-content">
            <p class="stat-label">Bunnies</p>
            <p class="stat-value">{{ bunnyCount() }}</p>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined" class="uv-card stat-card">
          <mat-card-content class="uv-card-content">
            <p class="stat-label">Average happiness</p>
            <p class="stat-value">{{ averageHappiness() | number: '1.0-1' }}</p>
            <mat-progress-bar mode="determinate" [value]="averageHappinessPercent()" />
          </mat-card-content>
        </mat-card>
      </section>

      @if (bunnies().length) {
        <section class="bunny-grid" aria-label="Bunny list">
          @for (bunny of bunnies(); track bunny.id) {
            <button type="button" class="bunny-tile" (click)="openBunny(bunny.id)">
              <mat-card appearance="outlined" class="uv-card bunny-card">
                <mat-card-content class="uv-card-content bunny-card-content">
                  <header class="bunny-header">
                    <div class="bunny-photo">
                      <img [src]="bunny.photoUrl || placeholder" alt="{{ bunny.name }}" />
                    </div>
                    <div class="bunny-identity">
                      <h2>{{ bunny.name }}</h2>
                      <span class="bunny-age">{{ bunny.ageMonths }} mo</span>
                    </div>
                  </header>
                  @if (bunny.notes) {
                    <p class="bunny-notes">{{ bunny.notes }}</p>
                  }
                  <footer class="bunny-happiness">
                    <div class="bunny-happiness-row">
                      <span>Happiness</span>
                      <strong>{{ bunny.happiness | number: '1.0-1' }}</strong>
                    </div>
                    <mat-progress-bar mode="determinate" [value]="toPercent(bunny.happiness)" />
                  </footer>
                </mat-card-content>
              </mat-card>
            </button>
          }
        </section>
      } @else {
        <mat-card appearance="outlined" class="uv-card">
          <mat-card-content class="uv-card-content empty-state">
            <h2>No bunnies yet</h2>
            <p>Add your first bunny to start tracking happiness.</p>
            <button mat-flat-button (click)="openAddDialog()">
              <mat-icon>add</mat-icon>
              Add bunny
            </button>
          </mat-card-content>
        </mat-card>
      }
    </section>
  `,
  styles: [
    `
      .overview-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: var(--uv-space-4);
        flex-wrap: wrap;
      }

      .overview-stats {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: var(--uv-space-4);
        margin-bottom: var(--uv-space-4);
      }

      .stat-card {
        height: 100%;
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

      .bunny-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
        gap: var(--uv-space-4);
      }

      .bunny-tile {
        all: unset;
        cursor: pointer;
        border-radius: var(--uv-radius-md);
        transition:
          transform 120ms ease,
          box-shadow 120ms ease;
      }

      .bunny-tile:focus-visible {
        outline: 2px solid var(--uv-color-accent-strong, #1463ff);
        outline-offset: 2px;
      }

      .bunny-tile:hover .bunny-card {
        transform: translateY(-2px);
        box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08);
      }

      .bunny-card {
        height: 100%;
      }

      .bunny-card-content {
        display: grid;
        gap: var(--uv-space-3);
        height: 100%;
      }

      .bunny-header {
        display: flex;
        align-items: center;
        gap: var(--uv-space-3);
      }

      .bunny-photo {
        width: 56px;
        height: 56px;
        border-radius: 50%;
        background: rgba(20, 99, 255, 0.08);
        border: 1px solid var(--uv-color-line);
        display: grid;
        place-items: center;
        overflow: hidden;
        flex-shrink: 0;
      }

      .bunny-photo img {
        width: 70%;
        height: 70%;
        object-fit: contain;
      }

      .bunny-identity {
        display: flex;
        flex-direction: column;
      }

      .bunny-header h2 {
        margin: 0;
        font-size: 1.2rem;
      }

      .bunny-age {
        color: var(--uv-color-muted);
        font-size: 0.85rem;
      }

      .bunny-notes {
        margin: 0;
        color: var(--uv-color-muted);
        font-size: 0.92rem;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
      }

      .bunny-happiness {
        margin-top: auto;
        display: grid;
        gap: 0.4rem;
      }

      .bunny-happiness-row {
        display: flex;
        justify-content: space-between;
        font-size: 0.9rem;
        color: var(--uv-color-muted);
      }

      .bunny-happiness-row strong {
        color: var(--uv-color-ink);
      }

      .empty-state {
        display: grid;
        gap: var(--uv-space-3);
        justify-items: start;
      }

      .empty-state h2,
      .empty-state p {
        margin: 0;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  private readonly store = inject(BunnyStore);
  private readonly projectionStore = inject(ProjectionStore);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  protected readonly placeholder = '/img/bunny-placeholder.png';

  private readonly happinessById = computed(() => {
    const map = new Map<string, number>();
    for (const p of this.projectionStore.all()) {
      map.set(p.bunnyId, p.happiness);
    }
    return map;
  });

  protected readonly bunnies = computed<BunnyWithHappiness[]>(() => {
    const byId = this.happinessById();
    return this.store.bunnies().map((bunny) => ({
      ...bunny,
      happiness: byId.get(bunny.id) ?? 0,
    }));
  });
  protected readonly bunnyCount = this.store.bunnyCount;
  protected readonly averageHappiness = computed(() => {
    const list = this.bunnies();
    if (list.length === 0) return 0;
    const total = list.reduce((sum, b) => sum + b.happiness, 0);
    return total / list.length;
  });
  protected readonly averageHappinessPercent = computed(() =>
    this.toPercent(this.averageHappiness()),
  );

  protected toPercent(value: number): number {
    const pct = (value / HAPPINESS_DISPLAY_MAX) * 100;
    return Math.max(0, Math.min(100, pct));
  }

  protected openAddDialog(): void {
    this.dialog.open(AddBunnyDialog, {
      autoFocus: 'first-tabbable',
      restoreFocus: true,
    });
  }

  protected openBunny(id: string): void {
    void this.router.navigate(['/bunnies', id]);
  }
}
