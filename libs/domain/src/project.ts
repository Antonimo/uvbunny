import type { ScoringConfig } from './config.js';
import type { BunnyEvent } from './events.js';
import { emptyProjection, type BunnyProjection, type PlaymateStats } from './projection.js';
import { compareTimestamps } from './timestamp.js';

/**
 * Pure reducer. Folds a bunny's event stream through scoring config
 * to produce the derived happiness projection, including breakdowns
 * by event type, per-food contribution, and playmate tallies.
 *
 * No side effects, no async, no Firebase. Runs identically on server
 * (inside a Cloud Function) and in tests.
 */
export function project(events: BunnyEvent[], config: ScoringConfig): BunnyProjection {
  const sorted = [...events].sort((a, b) => {
    const byTime = compareTimestamps(a.occurredAt, b.occurredAt);
    return byTime !== 0 ? byTime : a.id.localeCompare(b.id);
  });

  const p = emptyProjection();

  for (const event of sorted) {
    const delta = scoreFor(event, config, p.playmates);
    p.happiness += delta;
    p.happinessByType[event.type] += delta;
    p.counts[event.type] += 1;

    switch (event.type) {
      case 'BunnyFed':
        p.happinessByFood[event.food] = (p.happinessByFood[event.food] ?? 0) + delta;
        break;
      case 'BunniesPlayed': {
        const prior: PlaymateStats = p.playmates[event.partnerBunnyId] ?? {
          plays: 0,
          happiness: 0,
        };
        p.playmates[event.partnerBunnyId] = {
          plays: prior.plays + 1,
          happiness: prior.happiness + delta,
        };
        break;
      }
      default:
        break;
    }

    p.lastAppliedEventId = event.id;
  }

  p.eventCount = sorted.length;
  return p;
}

function scoreFor(
  event: BunnyEvent,
  config: ScoringConfig,
  playmates: Record<string, PlaymateStats>,
): number {
  switch (event.type) {
    case 'BunnyFed': {
      const food = config.BunnyFed.foods[event.food];
      return food?.points ?? 0;
    }
    case 'BunniesPlayed': {
      const base = config.BunniesPlayed.points;
      const hasPlayedBefore = (playmates[event.partnerBunnyId]?.plays ?? 0) > 0;
      const multiplier = hasPlayedBefore ? config.BunniesPlayed.repeatMultiplier : 1;
      return base * multiplier;
    }
    case 'BunnyPetted':
      return config.BunnyPetted.points;
    case 'BunnyPooped':
      return config.BunnyPooped.points;
    case 'PoopCleaned':
      return config.PoopCleaned.points;
    case 'BunnyFellAsleep':
      return config.BunnyFellAsleep.points;
    case 'BunnyWokeUp':
      return config.BunnyWokeUp.points;
  }
}
