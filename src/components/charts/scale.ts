export interface Scale {
  min: number;
  max: number;
  step: number;
  /** From `min` up to `max`, always including 0. */
  ticks: number[];
}

const STEPS = [1, 2, 2.5, 5, 10];

/**
 * A value axis in paise that always contains zero, so a loss (a negative value) has room below the
 * baseline. Steps are 1, 2, 2.5 or 5 times a power of ten, never below ₹1, and give about `target`
 * intervals. With no data (all zeros) it spans ₹0 to ₹1,000.
 */
export function niceScale(values: number[], target = 4): Scale {
  let lo = Math.min(0, ...values);
  let hi = Math.max(0, ...values);
  if (lo === 0 && hi === 0) hi = 100_000;
  const raw = Math.max(100, (hi - lo) / target);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = Math.round((STEPS.find((s) => s * magnitude >= raw) ?? 10) * magnitude);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += step) ticks.push(v);
  return { min: lo, max: hi, step, ticks };
}
