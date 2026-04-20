import type { BunnyEventType, FoodKey } from './events.js';
import type { FirestoreTimestamp } from './timestamp.js';

export interface PlaymateStats {
  plays: number;
  happiness: number;
}

export interface BunnyProjection {
  happiness: number;
  eventCount: number;
  lastAppliedEventId: string | null;
  updatedAt: FirestoreTimestamp | null;
  counts: Record<BunnyEventType, number>;
  happinessByType: Record<BunnyEventType, number>;
  happinessByFood: Record<FoodKey, number>;
  playmates: Record<string, PlaymateStats>;
}

function zeroByType(): Record<BunnyEventType, number> {
  return {
    BunnyFed: 0,
    BunniesPlayed: 0,
    BunnyPetted: 0,
    BunnyPooped: 0,
    PoopCleaned: 0,
    BunnyFellAsleep: 0,
    BunnyWokeUp: 0,
  };
}

export function emptyProjection(): BunnyProjection {
  return {
    happiness: 0,
    eventCount: 0,
    lastAppliedEventId: null,
    updatedAt: null,
    counts: zeroByType(),
    happinessByType: zeroByType(),
    happinessByFood: {},
    playmates: {},
  };
}

// Kept for existing callers; a fresh copy every access.
export const EMPTY_PROJECTION = Object.freeze(emptyProjection());
