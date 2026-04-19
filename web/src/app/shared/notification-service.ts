import { Injectable, inject } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

const SUCCESS_DURATION_MS = 3500;
const ERROR_DURATION_MS = 6000;
const INFO_DURATION_MS = 4000;

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string): void {
    this.open(message, 'uv-snack-success', SUCCESS_DURATION_MS);
  }

  error(message: string): void {
    this.open(message, 'uv-snack-error', ERROR_DURATION_MS);
  }

  info(message: string): void {
    this.open(message, 'uv-snack-info', INFO_DURATION_MS);
  }

  private open(message: string, panelClass: string, duration: number): void {
    const config: MatSnackBarConfig = {
      duration,
      panelClass: ['uv-snack', panelClass],
      horizontalPosition: 'end',
      verticalPosition: 'bottom',
    };
    this.snackBar.open(message, 'Dismiss', config);
  }
}
