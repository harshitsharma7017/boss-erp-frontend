// Imports only `api` and the contract (shell chunks may import from here).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  BatchDto,
  Catalog,
  CreateBatch,
  CreateMembership,
  CreateMemberResponse,
  CreateMemberWithMembership,
  CreateMode,
  CreateOffer,
  CreatePlan,
  MembershipResponse,
  ModeDto,
  OfferDto,
  PaymentResponse,
  PlanDto,
  RecordPayment,
  Receipt,
  UpdateBatch,
  UpdateMembership,
  UpdateMode,
  UpdateOffer,
  UpdatePlan,
  UserListItem,
} from '@contract';
import { api } from '../../lib/api';

export const FINANCE_KEY = ['admin', 'finance'] as const;
export const CATALOG_KEY = [...FINANCE_KEY, 'catalog'] as const;

/** Modes, plans, batches and offers (owner and admin read). */
export const useCatalog = () =>
  useQuery({
    queryKey: CATALOG_KEY,
    queryFn: () => api<Catalog>('/admin/catalog'),
    retry: false,
  });

/** Active trainers for the batch trainer select. Shares the Staff Directory's cached list. */
export const useTrainerOptions = () =>
  useQuery({
    queryKey: ['users'],
    queryFn: () => api<{ users: UserListItem[] }>('/users'),
    select: (d) => d.users.filter((u) => u.role === 'trainer' && u.status === 'active'),
  });

export type CatalogKind = 'mode' | 'plan' | 'batch' | 'offer';
const PATH: Record<CatalogKind, string> = {
  mode: 'modes',
  plan: 'plans',
  batch: 'batches',
  offer: 'offers',
};

interface CatalogBodies {
  mode: { create: CreateMode; update: UpdateMode; result: { mode: ModeDto } };
  plan: { create: CreatePlan; update: UpdatePlan; result: { plan: PlanDto } };
  batch: { create: CreateBatch; update: UpdateBatch; result: { batch: BatchDto } };
  offer: { create: CreateOffer; update: UpdateOffer; result: { offer: OfferDto } };
}

/** Owner writes. Any change refreshes the catalog (a mode's preset depends on its plans and batches). */
export function useCatalogMutations<K extends CatalogKind>(kind: K) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: CATALOG_KEY });
  return {
    create: useMutation({
      mutationFn: (body: CatalogBodies[K]['create']) =>
        api<CatalogBodies[K]['result']>(`/admin/${PATH[kind]}`, { method: 'POST', body }),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: CatalogBodies[K]['update'] & { id: string }) =>
        api<CatalogBodies[K]['result']>(`/admin/${PATH[kind]}/${id}`, { method: 'PATCH', body }),
      onSuccess: refresh,
    }),
  };
}

/** Every finance read (members, detail, payments, load, catalog) hangs under FINANCE_KEY. */
function useRefreshFinance() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: FINANCE_KEY });
}

/** Sell, change or void a membership. Voiding is owner only (the API refuses others). */
export function useMembershipMutations() {
  const refresh = useRefreshFinance();
  return {
    create: useMutation({
      mutationFn: (body: CreateMembership) =>
        api<MembershipResponse>('/admin/memberships', { method: 'POST', body }),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: UpdateMembership & { id: string }) =>
        api<MembershipResponse>(`/admin/memberships/${id}`, { method: 'PATCH', body }),
      onSuccess: refresh,
    }),
    void: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        api<MembershipResponse>(`/admin/memberships/${id}/void`, {
          method: 'POST',
          body: { reason },
        }),
      onSuccess: refresh,
    }),
  };
}

/** Record a payment against a membership, or void one (owner only). */
export function usePaymentMutations() {
  const refresh = useRefreshFinance();
  return {
    record: useMutation({
      mutationFn: ({ membershipId, ...body }: RecordPayment & { membershipId: string }) =>
        api<PaymentResponse>(`/admin/memberships/${membershipId}/payments`, {
          method: 'POST',
          body,
        }),
      onSuccess: refresh,
    }),
    void: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        api<PaymentResponse>(`/admin/payments/${id}/void`, { method: 'POST', body: { reason } }),
      onSuccess: refresh,
    }),
  };
}

/** Add a member with a membership (and a first payment) in one step. The Staff Directory list refreshes too. */
export function useCreateMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateMemberWithMembership) =>
      api<CreateMemberResponse>('/admin/members', { method: 'POST', body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      return queryClient.invalidateQueries({ queryKey: FINANCE_KEY });
    },
  });
}

/** A receipt: staff read any (`/admin/payments/:id/receipt`), a member only their own. */
export const useReceipt = (id: string, scope: 'admin' | 'member') =>
  useQuery({
    queryKey: [...FINANCE_KEY, 'receipt', scope, id],
    queryFn: () =>
      api<Receipt>(
        scope === 'admin' ? `/admin/payments/${id}/receipt` : `/members/me/payments/${id}/receipt`,
      ),
    retry: false,
  });
