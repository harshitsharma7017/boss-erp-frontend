import { createContext, useContext, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { PublicUser } from '@boss/shared';
import { ApiError, api } from './api';

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  requestCode: (phone: string) => Promise<void>;
  login: (phone: string, code: string) => Promise<PublicUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: ['me'],
    retry: false,
    staleTime: Infinity,
    queryFn: async () => {
      try {
        return (await api<{ user: PublicUser }>('/api/auth/me')).user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
  });

  const value: AuthContextValue = {
    user: data ?? null,
    loading: isPending,
    requestCode: async (phone) => {
      await api('/api/auth/otp/request', { method: 'POST', body: { phone } });
    },
    login: async (phone, code) => {
      const { user } = await api<{ user: PublicUser }>('/api/auth/otp/verify', {
        method: 'POST',
        body: { phone, code },
      });
      queryClient.setQueryData(['me'], user);
      return user;
    },
    logout: async () => {
      await api('/api/auth/logout', { method: 'POST' });
      queryClient.clear();
      queryClient.setQueryData(['me'], null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
