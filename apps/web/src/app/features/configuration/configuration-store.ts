import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Firestore, doc, docData } from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { map } from 'rxjs';
import type { ScoringConfig } from '@uvbunny/domain';

export type ScoringState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'loaded'; config: ScoringConfig };

interface UpdateScoringConfigResponse {
  eventId: string;
}

@Injectable({
  providedIn: 'root',
})
export class ConfigurationStore {
  private readonly firestore = inject(Firestore);
  private readonly functions = inject(Functions);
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

  async save(config: ScoringConfig): Promise<string> {
    const fn = httpsCallable<{ config: ScoringConfig }, UpdateScoringConfigResponse>(
      this.functions,
      'updateScoringConfig',
    );
    const response = await fn({ config });
    return response.data.eventId;
  }
}

function stripMeta(data: Record<string, unknown>): ScoringConfig {
  const { createdAt: _c, updatedAt: _u, ...rest } = data;
  void _c;
  void _u;
  return rest as unknown as ScoringConfig;
}
