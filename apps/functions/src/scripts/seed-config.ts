import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import type { ScoringConfig } from '@uvbunny/domain';

const EMULATOR_PROJECT_ID = 'demo-uvbunny';
const FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
const PROJECT_IDS: Record<string, string> = {
  staging: 'uvbunny-staging',
  prod: 'uvbunny-f0974',
};

const SEED_SCORING_CONFIG: ScoringConfig = {
  BunnyFed: {
    label: 'Fed',
    visual: '🍽️',
    foods: {
      lettuce: { label: 'Lettuce', visual: '🥬', points: 1 },
      carrot: { label: 'Carrot', visual: '🥕', points: 3 },
    },
  },
  BunniesPlayed: {
    label: 'Played with another bunny',
    visual: '🐇',
    points: 2,
    repeatMultiplier: 2,
  },
  BunnyPetted: { label: 'Petted', visual: '🫶', points: 1 },
  BunnyPooped: { label: 'Pooped', visual: '💩', points: -1 },
  PoopCleaned: { label: 'Poop cleaned up', visual: '🧽', points: 1 },
  BunnyFellAsleep: { label: 'Fell asleep', visual: '😴', points: 1 },
  BunnyWokeUp: { label: 'Woke up', visual: '🌞', points: 0 },
};

async function main(): Promise<void> {
  const target = process.env.SEED_TARGET ?? 'emulator';
  const targetEmulator = target === 'emulator';

  if (!targetEmulator && !(target in PROJECT_IDS)) {
    throw new Error(
      `Unknown SEED_TARGET="${target}". Use one of: emulator, staging, prod.`,
    );
  }

  if (targetEmulator && !process.env.FIRESTORE_EMULATOR_HOST) {
    process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR_HOST;
  }

  const projectId = targetEmulator ? EMULATOR_PROJECT_ID : PROJECT_IDS[target];
  initializeApp({ projectId });
  const firestore = getFirestore();

  const ref = firestore.doc('system/config');
  const force = process.argv.includes('--force');
  const existing = await ref.get();

  if (existing.exists && !force) {
    console.log(
      `system/config already exists (${target}). Pass --force to overwrite.`,
    );
    return;
  }

  const now = FieldValue.serverTimestamp();
  const existingCreatedAt = existing.exists ? (existing.get('createdAt') ?? now) : now;
  await ref.set({
    ...SEED_SCORING_CONFIG,
    createdAt: existingCreatedAt,
    updatedAt: now,
  });
  console.log(`Seeded system/config into ${target} (${projectId}).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
