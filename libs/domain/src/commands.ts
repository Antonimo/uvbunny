import type { FirestoreTimestamp } from './timestamp.js';

export type CommandType = 'ComputeHappiness' | 'RebuildProjection';

export type CommandStatus = 'pending' | 'running' | 'succeeded' | 'failed';

export interface Command<TResult = unknown> {
  id: string;
  type: CommandType;
  triggeredByEventIds: string[];
  status: CommandStatus;
  result: TResult | null;
  error: { message: string } | null;
  attempts: number;
  createdAt: FirestoreTimestamp;
  startedAt: FirestoreTimestamp | null;
  completedAt: FirestoreTimestamp | null;
}

export interface ComputeHappinessResult {
  happiness: number;
  eventCount: number;
  lastAppliedEventId: string | null;
}

/**
 * Deterministic command ID. Duplicate trigger deliveries for the same
 * event+type collapse to the same command doc, so the handler runs once.
 */
export function commandIdFor(triggeringEventId: string, type: CommandType): string {
  return `${triggeringEventId}__${type}`;
}
