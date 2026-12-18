// The water drops live on this phone only (localStorage, one key per Asia/Kolkata day). Home and the Water
// page both read and write them here, so they always show the same day.
const PREFIX = 'boss-erp.water.';

/** One key per Asia/Kolkata day, so a new day starts empty. */
export const waterKey = (day: string) => `${PREFIX}${day}`;

/** Which of the `glasses` drops are filled today. Keys of other days are removed. */
export function loadWater(day: string, glasses: number): boolean[] {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIX) && k !== waterKey(day)) localStorage.removeItem(k);
    }
    const saved: unknown = JSON.parse(localStorage.getItem(waterKey(day)) ?? '[]');
    const on = new Set(Array.isArray(saved) ? saved : []);
    return Array.from({ length: glasses }, (_, i) => on.has(i));
  } catch {
    return Array.from({ length: glasses }, () => false);
  }
}

/** Flips drop `i`, saves the result for the day and returns it. */
export function toggleWater(day: string, filled: boolean[], i: number): boolean[] {
  const next = filled.map((on, j) => (j === i ? !on : on));
  saveWater(day, next);
  return next;
}

/** Saves the filled drops for the day. A full or private store is ignored: the drops still work this visit. */
export function saveWater(day: string, filled: boolean[]) {
  try {
    localStorage.setItem(waterKey(day), JSON.stringify(filled.flatMap((on, j) => (on ? [j] : []))));
  } catch {
    // Private mode or full storage.
  }
}
