// Imports only `api` and the contract (shell chunks may import from here).
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  BatchDto,
  BusinessSettings,
  Catalog,
  CreateBatch,
  CreateMembership,
  CreateMemberResponse,
  CreateMemberWithMembership,
  CreateMode,
  CreateOffer,
  CreatePlan,
  MemberDetail,
  MembershipResponse,
  MembersPage,
  MemberView,
  ModeDto,
  OfferDto,
  PaymentResponse,
  PaymentsPage,
  PlanDto,
  RecordPayment,
  Receipt,
  TrainerClients,
  TrainerLoad,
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

/** The members console: a view (all, due, dues and so on), a search and an optional trainer, 20 a page. */
export const useMembers = (view: MemberView, q: string, trainerId: string) =>
  useInfiniteQuery({
    queryKey: [...FINANCE_KEY, 'members', view, q, trainerId],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ view });
      if (q) params.set('q', q);
      if (trainerId) params.set('trainerId', trainerId);
      if (pageParam) params.set('cursor', pageParam);
      return api<MembersPage>(`/admin/members?${params}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });

/** One member for staff: the only response with a phone number. */
export const useMemberDetail = (id: string) =>
  useQuery({
    queryKey: [...FINANCE_KEY, 'member', id],
    queryFn: () => api<MemberDetail>(`/admin/members/${id}`),
    retry: false,
  });

/** The payment ledger. Owner: any range (default the last 30 days); admin: today only (`from` = `to` = today). */
export const usePayments = (range: { from: string; to: string } | null, enabled = true) =>
  useInfiniteQuery({
    enabled,
    queryKey: [...FINANCE_KEY, 'payments', range?.from ?? '', range?.to ?? ''],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams();
      if (range) {
        params.set('from', range.from);
        params.set('to', range.to);
      }
      if (pageParam) params.set('cursor', pageParam);
      const qs = params.toString();
      return api<PaymentsPage>(`/admin/payments${qs ? `?${qs}` : ''}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });

/** Clients per trainer against the gym-wide limit, and whether anyone is over it (owner and admin). */
export const useTrainerLoad = () =>
  useQuery({
    queryKey: [...FINANCE_KEY, 'trainer-load'],
    queryFn: () => api<TrainerLoad>('/admin/trainers/load'),
    retry: false,
  });

/** One trainer's current clients and past ones with from and to (no money, no phone). */
export const useTrainerClients = (id: string) =>
  useQuery({
    queryKey: [...FINANCE_KEY, 'trainer-clients', id],
    queryFn: () => api<TrainerClients>(`/admin/trainers/${id}/clients`),
    retry: false,
  });

/** Owner only: the gym-wide client limit per trainer. */
export function useTrainerLimitMutation() {
  const refresh = useRefreshFinance();
  return useMutation({
    mutationFn: (trainerClientLimit: number) =>
      api<BusinessSettings>('/admin/business-settings', {
        method: 'PATCH',
        body: { trainerClientLimit },
      }),
    onSuccess: refresh,
  });
}
