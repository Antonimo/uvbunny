import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import {
  project,
  type BunnyEvent,
  type ComputeHappinessResult,
  type ScoringConfig,
} from '@uvbunny/domain';

/**
 * Loads all events for a bunny, loads current scoring config, folds via
 * the pure project() reducer, writes the result to the bunny's projection
 * doc inside a transaction. Idempotent — running it repeatedly produces
 * the same output.
 *
 * Transaction reads the projection doc too so concurrent invocations
 * serialize and never clobber each other.
 */
export async function computeHappiness(bunnyId: string): Promise<ComputeHappinessResult> {
  const firestore = getFirestore();
  const eventsRef = firestore.collection(`bunnies/${bunnyId}/events`);
  const configRef = firestore.doc('system/config');
  const projectionRef = firestore.doc(`bunnies/${bunnyId}/projection/current`);

  return firestore.runTransaction(async (tx) => {
    const [eventsSnap, configSnap] = await Promise.all([
      tx.get(eventsRef),
      tx.get(configRef),
      tx.get(projectionRef),
    ]);
    const config = configSnap.data() as ScoringConfig | undefined;
    if (!config) {
      throw new Error('Missing system/config scoring document');
    }
    const events = eventsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as BunnyEvent);

    const projection = project(events, config);
    console.log(
      `[computeHappiness] bunnyId=${bunnyId} folded ${events.length} events → happiness=${projection.happiness}`,
    );
    tx.set(projectionRef, {
      ...projection,
      bunnyId,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      happiness: projection.happiness,
      eventCount: projection.eventCount,
      lastAppliedEventId: projection.lastAppliedEventId,
    };
  });
}
