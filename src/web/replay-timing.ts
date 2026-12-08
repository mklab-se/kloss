/**
 * When each kloss starts to fall in a replay ("Drop again"). The whole model drops in a few
 * seconds whatever its size: small models one kloss at a time, big ones with many in the air at
 * once, always in the order they were dropped.
 */
export const REPLAY_FALL_MS = 550;

/** How long the starts are spread over, for `n` klossar. */
export function replaySpreadMs(n: number): number {
  return Math.round(Math.min(12_000, Math.max(1_200, n * 110)));
}

/** When kloss `i` (0-based, of `n`) starts to fall, in ms after the replay began. */
export function replayStart(i: number, n: number): number {
  if (n <= 1) return 0;
  return Math.round((i / (n - 1)) * replaySpreadMs(n));
}
