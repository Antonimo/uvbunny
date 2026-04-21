import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Firestore, doc, docData, serverTimestamp, setDoc } from '@angular/fire/firestore';
import { map } from 'rxjs';
import type { ScoringConfig } from '@uvbunny/domain';

export type ScoringState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'loaded'; config: ScoringConfig };

@Injectable({
  providedIn: 'root',
})
export class ConfigurationStore {
  private readonly firestore = inject(Firestore);
  private readonly scoringDoc = doc(this.firestore, 'system', 'config');

  readonly state = toSignal(
    docData(this.scoringDoc).pipe(
      map(
        (data): ScoringState =>
          data
            ? { status: 'loaded', config: stripMeta(data as Record<string, unknown>) }
            : { status: 'missing' },
      ),
    ),
    { initialValue: { status: 'loading' } as ScoringState },
  );

  async save(config: ScoringConfig): Promise<void> {
    await setDoc(this.scoringDoc, { ...config, updatedAt: serverTimestamp() }, { merge: true });
  }
}

function stripMeta(data: Record<string, unknown>): ScoringConfig {
  const { createdAt: _c, updatedAt: _u, ...rest } = data;
  void _c;
  void _u;
  return rest as unknown as ScoringConfig;
}
