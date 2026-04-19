import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  Firestore,
  addDoc,
  collection,
  collectionData,
  orderBy,
  query,
  serverTimestamp,
} from '@angular/fire/firestore';
import { BunnyEvent, BunnyEventDraft, participantsFor } from './bunny-event';

@Injectable({ providedIn: 'root' })
export class BunnyEventStore {
  private readonly firestore = inject(Firestore);
  private readonly eventsCollection = collection(this.firestore, 'bunnyEvents');

  readonly events = toSignal(
    collectionData(
      query(this.eventsCollection, orderBy('occurredAt', 'asc')),
      { idField: 'id' },
    ) as unknown as import('rxjs').Observable<BunnyEvent[]>,
    { initialValue: [] },
  );

  async record(draft: BunnyEventDraft): Promise<void> {
    const base = {
      type: draft.type,
      ruleKey: draft.ruleKey,
      participants: participantsFor(draft),
      occurredAt: serverTimestamp(),
    };
    const payload =
      draft.type === 'social'
        ? { ...base, partnerBunnyId: draft.partnerBunnyId }
        : base;
    await addDoc(this.eventsCollection, payload);
  }
}
