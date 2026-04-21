import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './auth/auth-guards';

export const routes: Routes = [
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/dashboard/dashboard-page').then((m) => m.DashboardPage),
  },
  {
    path: 'bunnies',
    canActivate: [authGuard],
    loadComponent: () => import('./features/bunnies/bunnies-page').then((m) => m.BunniesPage),
  },
  {
    path: 'bunnies/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/bunnies/bunny-detail-page').then((m) => m.BunnyDetailPage),
  },
  {
    path: 'simulation',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/simulation/simulation-page').then((m) => m.SimulationPage),
  },
  {
    path: 'configuration',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/configuration/configuration-page').then((m) => m.ConfigurationPage),
  },
  {
    path: 'welcome',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/welcome-page').then((m) => m.WelcomePage),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register-page').then((m) => m.RegisterPage),
  },
];
