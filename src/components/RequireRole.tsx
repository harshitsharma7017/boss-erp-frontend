import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import type { Role } from '@boss/shared';
import { useAuth } from '../lib/auth';
import { homePathFor } from '../lib/home';
import { Loading } from './Loading';

/** Sends signed-out users to /login and users with the wrong role to their own home. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homePathFor(user.role)} replace />;
  return children;
}
