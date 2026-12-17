import { useState } from 'react';
import type {
  BatchDto,
  Catalog,
  CreateMembership,
  MembershipSummary,
  ModeDto,
  OfferDto,
  PlanDto,
} from '@contract';
import { todayIst } from '../../lib/dates';

/**
 * What the sale form shows as the discount. Display only: the API recomputes price, discount and
 * dates from the plan and offer, and its answer is what is stored.
 */
export function displayDiscount(offer: OfferDto | undefined, feePaise: number): number {
  if (!offer) return 0;
  return offer.kind === 'percent'
    ? Math.round((feePaise * offer.value) / 100)
    : Math.min(offer.value, feePaise);
}

/** Active offers that cover this plan on this day (the API checks again at sale). */
export function offersFor(catalog: Catalog, planId: string, day: string): OfferDto[] {
  return catalog.offers.filter(
    (o) =>
      o.active &&
      o.validFrom <= day &&
      day <= o.validTo &&
      (o.planIds.length === 0 || o.planIds.includes(planId)),
  );
}

export interface MembershipFormState {
  modeId: string;
  planId: string;
  batchId: string;
  trainerId: string;
  offerId: string;
  startDate: string;
  note: string;
}

export interface MembershipForm extends MembershipFormState {
  mode: ModeDto | undefined;
  plan: PlanDto | undefined;
  offer: OfferDto | undefined;
  plans: PlanDto[];
  batches: BatchDto[];
  offers: OfferDto[];
  feePaise: number;
  discountPaise: number;
  pricePaise: number;
  setModeId: (id: string) => void;
  setPlanId: (id: string) => void;
  setBatchId: (id: string) => void;
  set: <K extends keyof MembershipFormState>(key: K, value: MembershipFormState[K]) => void;
  /** The request body (without the member) once a plan is chosen. */
  body: (extra?: {
    soldOn?: string;
    previousMembershipId?: string;
  }) => Omit<CreateMembership, 'memberId' | 'clientId'> | null;
}

/**
 * The sale form's state. Choosing a mode copies the mode's preset into plan, batch, trainer and
 * fee, and every filled field stays editable. `renewFrom` starts it on the previous plan.
 */
export function useMembershipForm(
  catalog: Catalog,
  opts: { startDate: string; renewFrom?: MembershipSummary | null; optional?: boolean },
): MembershipForm {
  const { renewFrom, optional } = opts;
  const fill = (mode: ModeDto | undefined) => {
    const preset = mode?.preset;
    const planId =
      preset?.planId ?? catalog.plans.find((p) => p.modeId === mode?.id && p.active)?.id ?? '';
    return { planId, batchId: preset?.batchId ?? '', trainerId: preset?.trainerId ?? '' };
  };
  const [state, setState] = useState<MembershipFormState>(() => {
    if (renewFrom) {
      return {
        modeId: renewFrom.plan.modeId,
        planId: renewFrom.plan.id,
        batchId: renewFrom.batch?.id ?? '',
        trainerId: renewFrom.trainer?.id ?? '',
        offerId: '',
        startDate: opts.startDate,
        note: '',
      };
    }
    const first = optional ? undefined : catalog.modes.find((m) => m.active);
    return {
      modeId: first?.id ?? '',
      ...fill(first),
      offerId: '',
      startDate: opts.startDate,
      note: '',
    };
  });
  const set: MembershipForm['set'] = (key, value) => setState((s) => ({ ...s, [key]: value }));
  const mode = catalog.modes.find((m) => m.id === state.modeId);
  const plan = catalog.plans.find((p) => p.id === state.planId);
  const plans = catalog.plans.filter(
    (p) => p.modeId === state.modeId && (p.active || p.id === state.planId),
  );
  const batches = catalog.batches.filter(
    (b) => b.modeId === state.modeId && (b.active || b.id === state.batchId),
  );
  const offers = plan ? offersFor(catalog, plan.id, todayIst()) : [];
  const offer = offers.find((o) => o.id === state.offerId);
  const feePaise = plan?.feePaise ?? 0;
  const discountPaise = displayDiscount(offer, feePaise);

  return {
    ...state,
    mode,
    plan,
    offer,
    plans,
    batches,
    offers,
    feePaise,
    discountPaise,
    pricePaise: feePaise - discountPaise,
    set,
    setModeId: (id) =>
      setState((s) => ({
        ...s,
        modeId: id,
        ...fill(catalog.modes.find((m) => m.id === id)),
        offerId: '',
      })),
    // A plan that the offer does not cover drops the offer.
    setPlanId: (id) =>
      setState((s) => ({
        ...s,
        planId: id,
        offerId: offersFor(catalog, id, todayIst()).some((o) => o.id === s.offerId)
          ? s.offerId
          : '',
      })),
    // The batch brings its own trainer; the trainer stays editable afterwards.
    setBatchId: (id) =>
      setState((s) => ({
        ...s,
        batchId: id,
        trainerId: id ? (catalog.batches.find((b) => b.id === id)?.trainer?.id ?? '') : s.trainerId,
      })),
    body: (extra) =>
      state.planId
        ? {
            planId: state.planId,
            batchId: state.batchId || null,
            trainerId: state.trainerId || null,
            offerId: state.offerId || null,
            startDate: state.startDate,
            ...(state.note.trim() ? { note: state.note.trim() } : {}),
            ...extra,
          }
        : null,
  };
}
