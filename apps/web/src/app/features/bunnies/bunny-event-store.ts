import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  addDoc,
  collection,
  collectionData,
  doc,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import type { BunnyEvent, BunnyEventPayload } from '@uvbunny/domain';

@Injectable({ providedIn: 'root' })
export class BunnyEventStore {
  private readonly firestore = inject(Firestore);

  eventsFor(bunnyId: string): Observable<BunnyEvent[]> {
    const ref = collection(this.firestore, 'bunnies', bunnyId, 'events');
    return collectionData(query(ref, orderBy('occurredAt', 'asc')), {
      idField: 'id',
    }) as unknown as Observable<BunnyEvent[]>;
  }

  async record(bunnyId: string, payload: BunnyEventPayload): Promise<void> {
    if (payload.type === 'BunniesPlayed') {
      return this.recordPlay(bunnyId, payload.partnerBunnyId);
    }
    const ref = collection(this.firestore, 'bunnies', bunnyId, 'events');
    await addDoc(ref, {
      ...payload,
      occurredAt: serverTimestamp(),
    });
  }

  private async recordPlay(bunnyIdA: string, bunnyIdB: string): Promise<void> {
    const playId = newPlayId();
    const refA = doc(collection(this.firestore, 'bunnies', bunnyIdA, 'events'));
    const refB = doc(collection(this.firestore, 'bunnies', bunnyIdB, 'events'));
    const batch = writeBatch(this.firestore);
    const occurredAt = serverTimestamp();
    batch.set(refA, {
      type: 'BunniesPlayed',
      playId,
      partnerBunnyId: bunnyIdB,
      occurredAt,
    });
    batch.set(refB, {
      type: 'BunniesPlayed',
      playId,
      partnerBunnyId: bunnyIdA,
      occurredAt,
    });
    await batch.commit();
  }
}

function newPlayId(): string {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
