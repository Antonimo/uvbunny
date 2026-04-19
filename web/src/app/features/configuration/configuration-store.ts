import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  Firestore,
  Timestamp,
  doc,
  docData,
  serverTimestamp,
  setDoc,
} from '@angular/fire/firestore';
import { map } from 'rxjs';

export interface PointRule {
  key: string;
  label: string;
  points: number;
  visual?: string;
}

export interface SocialRule extends PointRule {
  repeatMultiplier: number;
  requiresPartner?: boolean;
}

export interface ScoringConfig {
  foods: PointRule[];
  socialInteractions: SocialRule[];
  ambientEvents: PointRule[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type ScoringState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'loaded'; config: ScoringConfig };

@Injectable({
  providedIn: 'root',
})
export class ConfigurationStore {
  private readonly firestore = inject(Firestore);
  private readonly scoringDoc = doc(this.firestore, 'config', 'scoring');

  readonly state = toSignal(
    docData(this.scoringDoc).pipe(
      map((data): ScoringState =>
        data
          ? { status: 'loaded', config: data as ScoringConfig }
          : { status: 'missing' },
      ),
    ),
    { initialValue: { status: 'loading' } as ScoringState },
  );

  async save(
    update: Pick<ScoringConfig, 'foods' | 'socialInteractions' | 'ambientEvents'>,
  ): Promise<void> {
    const current = this.state();
    const existingCreatedAt =
      current.status === 'loaded' ? current.config.createdAt ?? null : null;
    await setDoc(this.scoringDoc, {
      ...update,
      createdAt: existingCreatedAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}
