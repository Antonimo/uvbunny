export interface FirestoreTimestamp {
  seconds: number;
  nanoseconds: number;
}

export function compareTimestamps(a: FirestoreTimestamp, b: FirestoreTimestamp): number {
  const s = a.seconds - b.seconds;
  if (s !== 0) return s;
  return a.nanoseconds - b.nanoseconds;
}
