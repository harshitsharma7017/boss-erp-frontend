interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
}

/** Data saver or a 2g/3g connection: ask for the medium size only. */
export function wantsLightImages(): boolean {
  const c = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  return !!c && (c.saveData === true || ['slow-2g', '2g', '3g'].includes(c.effectiveType ?? ''));
}
