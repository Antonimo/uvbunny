import type { FirestoreTimestamp } from './timestamp.js';

export type FoodKey = string;

interface EventBase {
  id: string;
  occurredAt: FirestoreTimestamp;
}

export interface BunnyFedEvent extends EventBase {
  type: 'BunnyFed';
  food: FoodKey;
}

export interface BunniesPlayedEvent extends EventBase {
  type: 'BunniesPlayed';
  playId: string;
  partnerBunnyId: string;
}

export interface BunnyPettedEvent extends EventBase {
  type: 'BunnyPetted';
}

export interface BunnyPoopedEvent extends EventBase {
  type: 'BunnyPooped';
}

export interface PoopCleanedEvent extends EventBase {
  type: 'PoopCleaned';
}

export interface BunnyFellAsleepEvent extends EventBase {
  type: 'BunnyFellAsleep';
}

export interface BunnyWokeUpEvent extends EventBase {
  type: 'BunnyWokeUp';
}

export type BunnyEvent =
  | BunnyFedEvent
  | BunniesPlayedEvent
  | BunnyPettedEvent
  | BunnyPoopedEvent
  | PoopCleanedEvent
  | BunnyFellAsleepEvent
  | BunnyWokeUpEvent;

export type BunnyEventType = BunnyEvent['type'];

export const BUNNY_EVENT_TYPES: readonly BunnyEventType[] = [
  'BunnyFed',
  'BunniesPlayed',
  'BunnyPetted',
  'BunnyPooped',
  'PoopCleaned',
  'BunnyFellAsleep',
  'BunnyWokeUp',
] as const;

export type BunnyEventPayload =
  | { type: 'BunnyFed'; food: FoodKey }
  | { type: 'BunniesPlayed'; partnerBunnyId: string }
  | { type: 'BunnyPetted' }
  | { type: 'BunnyPooped' }
  | { type: 'PoopCleaned' }
  | { type: 'BunnyFellAsleep' }
  | { type: 'BunnyWokeUp' };
