import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { commandIdFor } from '@uvbunny/domain';

/**
 * Config changes aren't scoped to a bunny. When a ScoringConfigUpdated
 * event lands in system/config/events, fan out one RebuildProjection
 * command per bunny. Each bunny's commandHandle trigger then re-runs
 * the reducer with the new config.
 */
export const configFanOut = onDocumentCreated('system/config/events/{eventId}', async (event) => {
  const { eventId } = event.params;
  console.log(`[configFanOut] config event ${eventId}`);
  const firestore = getFirestore();
  const bunniesSnap = await firestore.collection('bunnies').get();

  if (bunniesSnap.empty) {
    console.log(`[configFanOut] no bunnies — nothing to rebuild`);
    return;
  }

  const batch = firestore.batch();
  for (const bunnyDoc of bunniesSnap.docs) {
    const cmdId = commandIdFor(eventId, 'RebuildProjection');
    const cmdRef = firestore.doc(`bunnies/${bunnyDoc.id}/commands/${cmdId}`);
    batch.create(cmdRef, {
      id: cmdId,
      type: 'RebuildProjection',
      triggeredByEventIds: [eventId],
      status: 'pending',
      result: null,
      error: null,
      attempts: 0,
      createdAt: FieldValue.serverTimestamp(),
      startedAt: null,
      completedAt: null,
    });
  }

  try {
    await batch.commit();
    console.log(`[configFanOut] enqueued RebuildProjection for ${bunniesSnap.size} bunnies`);
  } catch (err) {
    console.warn(`[configFanOut] commit skipped for ${eventId}:`, err);
  }
});
