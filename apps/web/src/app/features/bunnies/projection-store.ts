import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  Firestore,
  collectionGroup,
  doc,
  docData,
  query,
  collectionData,
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import type { BunnyProjection } from '@uvbunny/domain';

export interface BunnyProjectionWithId extends BunnyProjection {
  bunnyId: string;
}

@Injectable({ providedIn: 'root' })
export class ProjectionStore {
  private readonly firestore = inject(Firestore);

  /**
   * Per-bunny projection stream. Emits `null` until the reducer has
   * written the projection doc for this bunny.
   */
  projectionFor(bunnyId: string): Observable<BunnyProjection | null> {
    const ref = doc(this.firestore, 'bunnies', bunnyId, 'projection', 'current');
    return docData(ref) as unknown as Observable<BunnyProjection | null>;
  }

  /**
   * All bunnies' projections via a collection-group query. Each doc
   * carries its own `bunnyId` field (written by the reducer).
   */
  readonly all = toSignal(
    collectionData(query(collectionGroup(this.firestore, 'projection'))) as unknown as Observable<
      BunnyProjectionWithId[]
    >,
    { initialValue: [] },
  );
}
