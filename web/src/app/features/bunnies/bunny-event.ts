import { Timestamp } from '@angular/fire/firestore';

export type BunnyEventType = 'food' | 'social' | 'ambient';

interface BunnyEventBase {
  id: string;
  type: BunnyEventType;
  ruleKey: string;
  participants: string[];
  occurredAt: Timestamp | null;
}

export interface FoodBunnyEvent extends BunnyEventBase {
  type: 'food';
}

export interface AmbientBunnyEvent extends BunnyEventBase {
  type: 'ambient';
}

export interface SocialBunnyEvent extends BunnyEventBase {
  type: 'social';
  partnerBunnyId: string;
}

export type BunnyEvent = FoodBunnyEvent | AmbientBunnyEvent | SocialBunnyEvent;

export interface BunnyEventDraft {
  type: BunnyEventType;
  ruleKey: string;
  bunnyId: string;
  partnerBunnyId?: string;
}

export function participantsFor(draft: BunnyEventDraft): string[] {
  if (draft.type === 'social' && draft.partnerBunnyId) {
    return [draft.bunnyId, draft.partnerBunnyId];
  }
  return [draft.bunnyId];
}
