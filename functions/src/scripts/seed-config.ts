import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const PROJECT_ID = "uvbunny-f0974";
const FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";

const SEED_SCORING_CONFIG = {
  foods: [
    { key: "lettuce", label: "Lettuce", visual: "🥬", points: 1 },
    { key: "carrot", label: "Carrot", visual: "🥕", points: 3 },
  ],
  socialInteractions: [
    { key: "play", label: "Play with another bunny", visual: "🐇", points: 2, repeatMultiplier: 2, requiresPartner: true },
    { key: "pet", label: "Petted by player", visual: "🫶", points: 1, repeatMultiplier: 1, requiresPartner: false },
  ],
  ambientEvents: [
    { key: "sleep", label: "Fell asleep", visual: "😴", points: 1 },
    { key: "poop", label: "Pooped", visual: "💩", points: -1 },
    { key: "poopCleaned", label: "Poop cleaned up", visual: "🧽", points: 1 },
  ],
} as const;

async function main(): Promise<void> {
  const targetEmulator = process.env.SEED_TARGET !== "prod";

  if (targetEmulator && !process.env.FIRESTORE_EMULATOR_HOST) {
    process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR_HOST;
  }

  initializeApp({ projectId: PROJECT_ID });
  const firestore = getFirestore();

  const ref = firestore.doc("config/scoring");
  const force = process.argv.includes("--force");
  const existing = await ref.get();

  if (existing.exists && !force) {
    console.log(
      `config/scoring already exists (${targetEmulator ? "emulator" : "prod"}). ` +
        "Pass --force to overwrite.",
    );
    return;
  }

  const now = FieldValue.serverTimestamp();
  const existingCreatedAt = existing.exists
    ? existing.get("createdAt") ?? now
    : now;
  await ref.set({
    ...SEED_SCORING_CONFIG,
    createdAt: existingCreatedAt,
    updatedAt: now,
  });
  console.log(
    `Seeded config/scoring into ${targetEmulator ? "emulator" : "prod"} ` +
      `(${PROJECT_ID}).`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
