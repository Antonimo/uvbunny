import type { FoodKey } from './events.js';

export interface FoodConfig {
  label: string;
  visual?: string;
  points: number;
}

export interface PointConfig {
  label: string;
  visual?: string;
  points: number;
}

export interface BunnyFedConfig {
  label: string;
  visual?: string;
  foods: Record<FoodKey, FoodConfig>;
}

export interface BunniesPlayedConfig {
  label: string;
  visual?: string;
  points: number;
  repeatMultiplier: number;
}

export interface ScoringConfig {
  BunnyFed: BunnyFedConfig;
  BunniesPlayed: BunniesPlayedConfig;
  BunnyPetted: PointConfig;
  BunnyPooped: PointConfig;
  PoopCleaned: PointConfig;
  BunnyFellAsleep: PointConfig;
  BunnyWokeUp: PointConfig;
}
