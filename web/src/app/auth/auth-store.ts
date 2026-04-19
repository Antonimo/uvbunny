import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  Auth,
  authState,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  User,
} from '@angular/fire/auth';
import { map } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class AuthStore {
  private readonly auth = inject(Auth);

  private readonly authStateSnapshot = toSignal(
    authState(this.auth).pipe(map((user) => ({ ready: true, user }))),
    {
      initialValue: {
        ready: false,
        user: null as User | null,
      },
    },
  );

  readonly user = computed(() => this.authStateSnapshot().user);
  readonly isReady = computed(() => this.authStateSnapshot().ready);
  readonly isAuthenticated = computed(() => !!this.user());
  readonly email = computed(() => this.user()?.email ?? null);

  async register(email: string, password: string): Promise<void> {
    await createUserWithEmailAndPassword(this.auth, email, password);
  }

  async login(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(this.auth, email, password);
  }

  async logout(): Promise<void> {
    await signOut(this.auth);
  }
}
