import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import type { ScoringConfig } from '@uvbunny/domain';

interface UpdateScoringConfigRequest {
  config: ScoringConfig;
}

interface UpdateScoringConfigResponse {
  eventId: string;
}

/**
 * Atomically updates the live scoring config and appends a
 * ScoringConfigUpdated event to system/config/events. The event
 * write triggers configFanOut, which enqueues a RebuildProjection
 * command for every bunny.
 */
export const updateScoringConfig = onCall<
  UpdateScoringConfigRequest,
  Promise<UpdateScoringConfigResponse>
>(async (request) => {
  const config = request.data?.config;
  if (!config) {
    throw new HttpsError('invalid-argument', 'Missing config payload');
  }

  console.log(`[updateScoringConfig] called by uid=${request.auth?.uid ?? 'anon'}`);

  const firestore = getFirestore();
  const configRef = firestore.doc('system/config');
  const eventRef = firestore.collection('system/config/events').doc();

  const batch = firestore.batch();
  batch.set(
    configRef,
    {
      ...config,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  batch.create(eventRef, {
    id: eventRef.id,
    type: 'ScoringConfigUpdated',
    config,
    occurredAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();
  console.log(`[updateScoringConfig] wrote config + event ${eventRef.id}`);

  return { eventId: eventRef.id };
});
