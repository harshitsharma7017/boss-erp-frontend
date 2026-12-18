// Imports only `api` and the contract. Expenses and the finance report hang under FINANCE_KEY, so a
// new or voided expense, payment or membership refreshes every finance figure on screen.
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateExpense, ExpenseCategory, ExpenseResponse, ExpensesPage } from '@contract';
import { api } from '../../lib/api';
import { FINANCE_KEY } from './financeQueries';

/** A month's expenses (newest day first, 50 a page), optionally one category. The total covers the whole month. */
export const useExpenses = (month: string, category: ExpenseCategory | '') =>
  useInfiniteQuery({
    queryKey: [...FINANCE_KEY, 'expenses', month, category],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ month });
      if (category) params.set('category', category);
      if (pageParam) params.set('cursor', pageParam);
      return api<ExpensesPage>(`/admin/expenses?${params}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });

/** Owner only: record an expense, or void one with a reason. */
export function useExpenseMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: FINANCE_KEY });
  return {
    create: useMutation({
      mutationFn: (body: CreateExpense) =>
        api<ExpenseResponse>('/admin/expenses', { method: 'POST', body }),
      onSuccess: refresh,
    }),
    void: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason: string }) =>
        api<ExpenseResponse>(`/admin/expenses/${id}/void`, { method: 'POST', body: { reason } }),
      onSuccess: refresh,
    }),
  };
}
