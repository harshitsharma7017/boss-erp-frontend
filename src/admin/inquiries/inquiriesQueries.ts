// Imports only `api` and the contract: the shell chunk loads `useDueInquiryCount` for the nav badge.
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AddFollowUp,
  CreateInquiry,
  EnrollResponse,
  InquiriesPage,
  Inquiry,
  InquiryResponse,
  InquiryView,
  LoseInquiry,
  UpdateInquiry,
} from '@contract';
import { api } from '../../lib/api';

export const INQUIRIES_KEY = ['admin', 'inquiries'] as const;

export const useInquiries = (view: InquiryView, q: string) =>
  useInfiniteQuery({
    queryKey: [...INQUIRIES_KEY, 'list', view, q],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ view });
      if (q) params.set('q', q);
      if (pageParam) params.set('cursor', pageParam);
      return api<InquiriesPage>(`/admin/inquiries?${params}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });

export const useInquiry = (id: string) =>
  useQuery({
    queryKey: [...INQUIRIES_KEY, id],
    queryFn: () => api<InquiryResponse>(`/admin/inquiries/${id}`),
    select: (d) => d.inquiry,
    retry: false,
  });

/** Follow-ups due today or overdue, for the nav badge; only for owner and admin. */
export const useDueInquiryCount = (enabled: boolean) =>
  useQuery({
    queryKey: [...INQUIRIES_KEY, 'due-count'],
    queryFn: () => api<{ count: number }>('/admin/inquiries/due-count'),
    enabled,
    refetchInterval: 60_000,
    select: (d) => d.count,
  });

/** The enrol form's fields as sent: `dateOfBirth` is a YYYY-MM-DD string (the API coerces it). */
export interface EnrollBody {
  email: string;
  firstName: string;
  phone: string;
  gender?: 'male' | 'female' | 'other';
  dateOfBirth?: string;
}

type Saved = { inquiry: Inquiry };

/** Every mutation refreshes the lists, the detail and the due count; enrol and link also the users. */
export function useInquiryMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: INQUIRIES_KEY });
  const refreshWithUsers = () => {
    void queryClient.invalidateQueries({ queryKey: ['users'] });
    return refresh();
  };
  return {
    create: useMutation({
      mutationFn: (body: CreateInquiry) => api<Saved>('/admin/inquiries', { method: 'POST', body }),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: UpdateInquiry & { id: string }) =>
        api<Saved>(`/admin/inquiries/${id}`, { method: 'PATCH', body }),
      onSuccess: refresh,
    }),
    addFollowUp: useMutation({
      mutationFn: ({ id, ...body }: AddFollowUp & { id: string }) =>
        api<Saved>(`/admin/inquiries/${id}/follow-ups`, { method: 'POST', body }),
      onSuccess: refresh,
    }),
    lose: useMutation({
      mutationFn: ({ id, ...body }: LoseInquiry & { id: string }) =>
        api<Saved>(`/admin/inquiries/${id}/lose`, { method: 'POST', body }),
      onSuccess: refresh,
    }),
    enroll: useMutation({
      mutationFn: ({ id, ...body }: EnrollBody & { id: string }) =>
        api<EnrollResponse>(`/admin/inquiries/${id}/enroll`, {
          method: 'POST',
          body,
        }),
      onSuccess: refreshWithUsers,
    }),
    link: useMutation({
      mutationFn: ({ id, userId }: { id: string; userId: string }) =>
        api<Saved>(`/admin/inquiries/${id}/link`, { method: 'POST', body: { userId } }),
      onSuccess: refreshWithUsers,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api<null>(`/admin/inquiries/${id}`, { method: 'DELETE' }),
      onSuccess: refresh,
    }),
  };
}
