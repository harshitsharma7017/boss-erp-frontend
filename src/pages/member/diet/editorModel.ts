import { ITEM_LIMITS, MEAL_ITEM_NAME_MAX, type MealItem, type MealItemInput } from '@contract';

/** One item while it is being edited: the numbers are the text the member typed. */
export interface DraftItem {
  key: number;
  name: string;
  portion: string;
  grams: number | null;
  kcal: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
  confidence: MealItem['confidence'];
  fromLabel: boolean;
}

export type NumField = 'kcal' | 'proteinG' | 'carbsG' | 'fatG';
export const NUM_FIELDS: readonly NumField[] = ['kcal', 'proteinG', 'carbsG', 'fatG'];
export const FIELD_MAX: Record<NumField, number> = {
  kcal: ITEM_LIMITS.kcal,
  proteinG: ITEM_LIMITS.macroG,
  carbsG: ITEM_LIMITS.macroG,
  fatG: ITEM_LIMITS.macroG,
};

const text = (n: number) => String(Math.round(n * 10) / 10);

export function toDraft(item: MealItem, key: number): DraftItem {
  return {
    key,
    name: item.name,
    portion: item.portion,
    grams: item.grams,
    kcal: String(item.kcal),
    proteinG: text(item.proteinG),
    carbsG: text(item.carbsG),
    fatG: text(item.fatG),
    confidence: item.confidence,
    fromLabel: item.fromLabel,
  };
}

export const blankDraft = (key: number): DraftItem => ({
  key,
  name: '',
  portion: '',
  grams: null,
  kcal: '',
  proteinG: '',
  carbsG: '',
  fatG: '',
  confidence: null,
  fromLabel: false,
});

/** A typed number, or null when it is not a number. An empty macro is 0; an empty kcal is a mistake. */
function parseNum(raw: string, empty: number | null): number | null {
  const s = raw.trim().replace(',', '.');
  if (s === '') return empty;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export type ItemErrors = Partial<Record<'name' | NumField, 'name' | 'range'>>;

/** The checked item, or the errors by field. Mirrors the contract bounds; the server checks again. */
export function parseDraft(d: DraftItem): { item: MealItemInput | null; errors: ItemErrors } {
  const errors: ItemErrors = {};
  const name = d.name.trim().slice(0, MEAL_ITEM_NAME_MAX);
  if (!name) errors.name = 'name';
  const nums = {} as Record<NumField, number>;
  for (const f of NUM_FIELDS) {
    const n = parseNum(d[f], f === 'kcal' ? null : 0);
    if (n === null || n < 0 || n > FIELD_MAX[f]) errors[f] = 'range';
    else nums[f] = f === 'kcal' ? Math.round(n) : Math.round(n * 10) / 10;
  }
  if (Object.keys(errors).length) return { item: null, errors };
  return {
    item: {
      name,
      portion: d.portion.trim(),
      grams: d.grams,
      kcal: nums.kcal,
      proteinG: nums.proteinG,
      carbsG: nums.carbsG,
      fatG: nums.fatG,
      confidence: d.confidence,
      fromLabel: d.fromLabel,
    },
    errors,
  };
}

/** A display-only preview of the total: the server recomputes the stored totals. */
export function previewTotal(items: DraftItem[]) {
  const total = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const d of items) {
    total.kcal += parseNum(d.kcal, 0) ?? 0;
    total.p += parseNum(d.proteinG, 0) ?? 0;
    total.c += parseNum(d.carbsG, 0) ?? 0;
    total.f += parseNum(d.fatG, 0) ?? 0;
  }
  const r = (n: number) => Math.round(n * 10) / 10;
  return { kcal: Math.round(total.kcal), p: r(total.p), c: r(total.c), f: r(total.f) };
}
