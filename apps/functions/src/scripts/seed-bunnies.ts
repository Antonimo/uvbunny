import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const EMULATOR_PROJECT_ID = 'demo-uvbunny';
const FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
const PROJECT_IDS: Record<string, string> = {
  staging: 'uvbunny-staging',
  prod: 'uvbunny-f0974',
};

interface BunnySeed {
  name: string;
  ageMonths: number;
  notes: string;
}

const SEED_BUNNIES: BunnySeed[] = [
  { name: 'Mochi', ageMonths: 6, notes: '' },
  { name: 'Thistle', ageMonths: 14, notes: '' },
  { name: 'Pip', ageMonths: 3, notes: '' },
  { name: 'Niblet', ageMonths: 9, notes: '' },
  { name: 'Clover', ageMonths: 18, notes: '' },
  { name: 'Brisket', ageMonths: 24, notes: '' },
  { name: 'Tundra', ageMonths: 12, notes: '' },
  { name: 'Pixel', ageMonths: 4, notes: '' },
  { name: 'Vex', ageMonths: 20, notes: '' },
];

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
  const force = process.argv.includes('--force');

  const bunniesCol = firestore.collection('bunnies');
  const existing = await bunniesCol.get();
  const existingNames = new Set(
    existing.docs.map((d) => (d.get('name') as string | undefined) ?? ''),
  );

  let added = 0;
  let skipped = 0;

  for (const seed of SEED_BUNNIES) {
    if (existingNames.has(seed.name) && !force) {
      skipped++;
      continue;
    }

    const now = FieldValue.serverTimestamp();
    await bunniesCol.add({
      ...seed,
      photoUrl: null,
      createdAt: now,
      updatedAt: now,
    });
    added++;
  }

  console.log(
    `Seeded bunnies into ${target} (${projectId}): ${added} added, ${skipped} skipped` +
      (skipped && !force ? ' (pass --force to add duplicates).' : '.'),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
