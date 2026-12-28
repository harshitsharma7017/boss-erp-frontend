import { createContext, useContext, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthSession } from '@contract';
import { ApiError, api } from './api';
import { NATIVE, setSessionToken } from './nativeSession';
import { unsubscribePush } from './push';
import { uploadQueue } from './uploads/uploadQueue';
import { setGymChoice } from './gymChoice';

interface AuthContextValue {
  user: AuthSession['user'] | null;
  /** True right after a staff-issued temporary password: only change-password is allowed. */
  mustChangePassword: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthSession>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthSession>;
  updatePhone: (phone: string) => Promise<AuthSession>;
  /** Replaces the cached signed-in user (new photo): the drawer, header and avatars update at once. */
  setSession: (session: AuthSession) => void;
  removeAvatar: () => Promise<AuthSession>;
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
        return await api<AuthSession>('/auth/me');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
  });

  const value: AuthContextValue = {
    user: data?.user ?? null,
    mustChangePassword: data?.mustChangePassword ?? false,
    loading: isPending,
    login: async (email, password) => {
      const session = await api<AuthSession>('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      // Only the owner chooses a gym; a choice left by an earlier owner sign-in would be refused.
      if (session.user.role !== 'owner') setGymChoice(null);
      queryClient.setQueryData(['me'], session);
      return session;
    },
    changePassword: async (currentPassword, newPassword) => {
      const session = await api<AuthSession>('/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      queryClient.setQueryData(['me'], session);
      return session;
    },
    updatePhone: async (phone) => {
      const session = await api<AuthSession>('/auth/me', { method: 'PATCH', body: { phone } });
      queryClient.setQueryData(['me'], session);
      return session;
    },
    setSession: (session) => queryClient.setQueryData(['me'], session),
    removeAvatar: async () => {
      const session = await api<AuthSession>('/users/me/avatar', { method: 'DELETE' });
      queryClient.setQueryData(['me'], session);
      return session;
    },
    logout: async () => {
      await unsubscribePush(); // needs the session, so before sign-out
      await api('/auth/logout', { method: 'POST' });
      if (NATIVE) await setSessionToken(null); // forget the bearer kept in secure storage
      await uploadQueue.clear(); // queued photos belong to this sign-in (shared phones)
      if (typeof caches !== 'undefined') await caches.delete('boss-media'); // private photos
      // Drop cached private data, but keep the mounted 'me' query so observers see the sign-out.
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
      queryClient.setQueryData(['me'], null);
      setGymChoice(null);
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
