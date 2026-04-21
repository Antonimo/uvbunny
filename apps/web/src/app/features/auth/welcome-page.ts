import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

@Component({
  selector: 'app-welcome-page',
  imports: [RouterLink, MatButtonModule, MatCardModule],
  template: `
    <section class="uv-page">
      <section class="uv-page-header">
        <p class="uv-eyebrow">Welcome</p>
        <h1>UVbunny</h1>
        <p class="uv-lede">Track your bunnies' happiness and welcome new ones to the family.</p>
      </section>

      <mat-card appearance="outlined" class="uv-card uv-auth-card">
        <mat-card-content>
          <p>Log in or create an account to get started.</p>
          <div class="uv-actions">
            <a mat-flat-button routerLink="/login">Log in</a>
            <a mat-stroked-button routerLink="/register">Create account</a>
          </div>
        </mat-card-content>
      </mat-card>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomePage {}
