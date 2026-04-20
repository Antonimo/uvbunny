import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthStore } from '../../auth/auth-store';

@Component({
  selector: 'app-login-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  template: `
    <section class="uv-page">
      <section class="uv-page-header">
        <p class="uv-eyebrow">Authentication</p>
        <h1>Log in</h1>
        <p class="uv-lede">Use Firebase Authentication to sign in to UVbunny.</p>
      </section>

      <mat-card appearance="outlined" class="uv-card uv-auth-card">
        <mat-card-content>
          <form class="uv-form" [formGroup]="form" (ngSubmit)="submit()">
            <mat-form-field appearance="outline">
              <mat-label>Email</mat-label>
              <input matInput type="email" formControlName="email" autocomplete="email" />
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Password</mat-label>
              <input
                matInput
                type="password"
                formControlName="password"
                autocomplete="current-password"
              />
            </mat-form-field>

            @if (error()) {
              <p class="uv-error">{{ error() }}</p>
            }

            <div class="uv-actions">
              <button mat-flat-button type="submit" [disabled]="form.invalid || pending()">
                {{ pending() ? 'Logging in...' : 'Log in' }}
              </button>
              <a mat-button routerLink="/register">Create account</a>
            </div>
          </form>
        </mat-card-content>
      </mat-card>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)],
    }),
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.pending()) {
      return;
    }

    this.pending.set(true);
    this.error.set(null);

    try {
      await this.authStore.login(
        this.form.controls.email.value.trim(),
        this.form.controls.password.value,
      );
      await this.router.navigateByUrl('/');
    } catch (error) {
      this.error.set(extractFirebaseMessage(error));
    } finally {
      this.pending.set(false);
    }
  }
}

function extractFirebaseMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return 'Authentication failed.';
}
