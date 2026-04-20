import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { commandIdFor, dispatchRules, type BunnyEvent } from '@uvbunny/domain';

/**
 * Runs whenever a new event is appended to a bunny's stream.
 * Looks up the dispatch registry and creates one command doc per
 * command type the rules list. batch.create() makes the dispatch
 * idempotent: a duplicate trigger delivery for the same event hits
 * ALREADY_EXISTS instead of producing duplicate commands.
 */
export const eventDispatch = onDocumentCreated(
  'bunnies/{bunnyId}/events/{eventId}',
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;
    const { bunnyId, eventId } = event.params;
    const data = snapshot.data() as BunnyEvent;

    console.log(`[eventDispatch] event ${data.type} bunnyId=${bunnyId} eventId=${eventId}`);

    const commandTypes = dispatchRules[data.type];
    if (!commandTypes || commandTypes.length === 0) {
      console.log(`[eventDispatch] no dispatch rules for ${data.type}, skipping`);
      return;
    }

    const firestore = getFirestore();
    const batch = firestore.batch();
    for (const type of commandTypes) {
      const cmdId = commandIdFor(eventId, type);
      const cmdRef = firestore.doc(`bunnies/${bunnyId}/commands/${cmdId}`);
      batch.create(cmdRef, {
        id: cmdId,
        type,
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
      console.log(
        `[eventDispatch] dispatched ${commandTypes.length} command(s) for ${eventId}: ${commandTypes.join(', ')}`,
      );
    } catch (err) {
      // ALREADY_EXISTS is expected on duplicate trigger delivery.
      console.warn(`[eventDispatch] commit skipped for ${eventId}:`, err);
    }
  },
);
