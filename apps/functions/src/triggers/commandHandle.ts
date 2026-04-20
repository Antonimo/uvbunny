import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { FieldValue } from 'firebase-admin/firestore';
import type { Command } from '@uvbunny/domain';
import { computeHappiness } from '../handlers/computeHappiness.js';

/**
 * Executes a dispatched command: flips its status to running, runs the
 * handler for the command type, writes back status + result (or error).
 * Short-circuits if the command is already past pending, so redelivered
 * triggers don't re-run completed work.
 */
export const commandHandle = onDocumentCreated(
  'bunnies/{bunnyId}/commands/{commandId}',
  async (event) => {
    const snapshot = event.data;
    if (!snapshot) return;
    const { bunnyId } = event.params;
    const command = snapshot.data() as Command;

    if (command.status !== 'pending') {
      console.log(
        `[commandHandle] skipping ${command.type} ${command.id} status=${command.status}`,
      );
      return;
    }

    console.log(`[commandHandle] running ${command.type} bunnyId=${bunnyId} cmdId=${command.id}`);

    await snapshot.ref.update({
      status: 'running',
      startedAt: FieldValue.serverTimestamp(),
      attempts: FieldValue.increment(1),
    });

    try {
      let result: unknown = null;
      switch (command.type) {
        case 'ComputeHappiness':
        case 'RebuildProjection':
          result = await computeHappiness(bunnyId);
          break;
      }
      await snapshot.ref.update({
        status: 'succeeded',
        result,
        completedAt: FieldValue.serverTimestamp(),
      });
      console.log(`[commandHandle] succeeded ${command.type} bunnyId=${bunnyId}`, result);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[commandHandle] failed ${command.type} bunnyId=${bunnyId}: ${message}`);
      await snapshot.ref.update({
        status: 'failed',
        error: { message },
        completedAt: FieldValue.serverTimestamp(),
      });
    }
  },
);
