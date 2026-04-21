import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

/**
 * Clients write directly to system/config for snappy UX. This trigger
 * appends a ScoringConfigUpdated event to system/config/events, which
 * configFanOut picks up to enqueue RebuildProjection commands per bunny.
 */
export const scoringConfigUpdated = onDocumentUpdated('system/config', async (event) => {
  const after = event.data?.after.data();
  if (!after) return;

  const { createdAt: _c, updatedAt: _u, ...config } = after;
  void _c;
  void _u;

  const firestore = getFirestore();
  const eventRef = firestore.collection('system/config/events').doc();
  await eventRef.create({
    id: eventRef.id,
    type: 'ScoringConfigUpdated',
    config,
    occurredAt: FieldValue.serverTimestamp(),
  });
  console.log(`[scoringConfigUpdated] appended event ${eventRef.id}`);
});
