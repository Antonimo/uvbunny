import type { CommandType } from './commands.js';
import type { BunnyEventType } from './events.js';

/**
 * Maps each domain event type to the commands it should fan out to.
 * Adding a new reaction is a one-line registry change plus the handler.
 */
export const dispatchRules: Record<BunnyEventType, readonly CommandType[]> = {
  BunnyFed: ['ComputeHappiness'],
  BunniesPlayed: ['ComputeHappiness'],
  BunnyPetted: ['ComputeHappiness'],
  BunnyPooped: ['ComputeHappiness'],
  PoopCleaned: ['ComputeHappiness'],
  BunnyFellAsleep: ['ComputeHappiness'],
  BunnyWokeUp: ['ComputeHappiness'],
};
