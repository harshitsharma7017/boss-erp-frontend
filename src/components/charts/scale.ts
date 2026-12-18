export interface Scale {
  min: number;
  max: number;
  step: number;
  /** From `min` up to `max`, always including 0. */
  ticks: number[];
}

const STEPS = [1, 2, 2.5, 5, 10];

/**
 * A value axis that always contains zero, so a loss (a negative value) has room below the baseline.
 * Steps are 1, 2, 2.5 or 5 times a power of ten and give about `target` intervals. Money is in paise
 * with `minStep` ₹1 (100). A count chart passes `minStep` 1: steps then stay whole numbers (never 2.5).
 * With no data (all zeros) it spans 1,000 steps' worth: ₹0 to ₹1,000 for money.
 */
export function niceScale(values: number[], target = 4, minStep = 100): Scale {
  let lo = Math.min(0, ...values);
  let hi = Math.max(0, ...values);
  if (lo === 0 && hi === 0) hi = 1000 * minStep;
  const raw = Math.max(minStep, (hi - lo) / target);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step =
    STEPS.map((s) => s * magnitude).find((v) => v >= raw && Number.isInteger(v)) ?? 10 * magnitude;
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += step) ticks.push(v);
  return { min: lo, max: hi, step, ticks };
}

/**
 * A plain value axis that does not have to include zero (weight in kg): the data range padded a little,
 * rounded out to a 0.5, 1, 2, 5 or 10 step, with about `target` intervals. A flat series still gets a range.
 */
export function lineScale(values: number[], target = 4): Scale {
  const lo0 = Math.min(...values);
  const hi0 = Math.max(...values);
  const span = Math.max(hi0 - lo0, 1);
  const raw = (span * 1.2) / target;
  const step = [0.5, 1, 2, 5, 10, 20, 50, 100].find((s) => s >= raw) ?? 100;
  const mid = (lo0 + hi0) / 2;
  let lo = Math.floor((mid - (span * 1.2) / 2) / step) * step;
  let hi = Math.ceil((mid + (span * 1.2) / 2) / step) * step;
  if (hi - lo < step * 2) {
    lo -= step;
    hi += step;
  }
  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  return { min: lo, max: hi, step, ticks };
}
