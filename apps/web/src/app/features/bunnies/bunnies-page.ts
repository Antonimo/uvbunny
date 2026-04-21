import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/confirm-dialog';
import { NotificationService } from '../../shared/notification-service';
import { AddBunnyDialog } from '../dashboard/add-bunny-dialog';
import { EditBunnyDialog } from './edit-bunny-dialog';
import { BunnyRecord, BunnyStore } from './bunny-store';

const BUNNY_PLACEHOLDER = '/img/bunny-placeholder.png';

@Component({
  selector: 'app-bunnies-page',
  imports: [MatButtonModule, MatCardModule, MatDialogModule, MatIconModule],
  template: `
    <section class="uv-page">
      <section class="uv-page-header roster-header">
        <div>
          <h1>Bunnies</h1>
          <p class="uv-lede">The full bunny roster. Add new ones or edit existing records.</p>
        </div>
        <button mat-flat-button (click)="openAddDialog()">
          <mat-icon>add</mat-icon>
          Add bunny
        </button>
      </section>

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
                    @if (bunny.notes) {
                      <p>{{ bunny.notes }}</p>
                    }
                  </div>

                  <div class="bunny-actions">
                    <button
                      mat-icon-button
                      type="button"
                      aria-label="Edit bunny"
                      [disabled]="submitting()"
                      (click)="openEditDialog(bunny)"
                    >
                      <mat-icon>edit</mat-icon>
                    </button>
                    <button
                      mat-icon-button
                      type="button"
                      aria-label="Remove bunny"
                      [disabled]="submitting()"
                      (click)="remove(bunny)"
                    >
                      <mat-icon>delete</mat-icon>
                    </button>
                  </div>
                </article>
              }
            </div>
          } @else {
            <p>No bunnies yet. Add your first bunny to get started.</p>
          }
        </mat-card-content>
      </mat-card>
    </section>
  `,
  styles: [
    `
      .roster-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: var(--uv-space-4);
        flex-wrap: wrap;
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
  private readonly dialog = inject(MatDialog);
  protected readonly bunnies = this.store.bunnies;
  protected readonly submitting = signal(false);
  protected readonly placeholder = BUNNY_PLACEHOLDER;

  protected openAddDialog(): void {
    this.dialog.open(AddBunnyDialog, {
      autoFocus: 'first-tabbable',
      restoreFocus: true,
    });
  }

  protected openEditDialog(bunny: BunnyRecord): void {
    this.dialog.open(EditBunnyDialog, {
      data: bunny,
      autoFocus: 'first-tabbable',
      restoreFocus: true,
    });
  }

  protected async remove(bunny: BunnyRecord): Promise<void> {
    if (this.submitting()) {
      return;
    }

    const confirmed = await firstValueFrom(
      this.dialog
        .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
          data: {
            title: `Remove ${bunny.name}?`,
            message: `This will permanently delete ${bunny.name} and all associated events. This cannot be undone.`,
            confirmLabel: 'Remove',
            destructive: true,
          },
          autoFocus: 'first-tabbable',
          restoreFocus: true,
        })
        .afterClosed(),
    );

    if (!confirmed) {
      return;
    }

    this.submitting.set(true);

    try {
      await this.store.remove(bunny.id);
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
