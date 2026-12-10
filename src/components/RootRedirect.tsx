import { Navigate } from 'react-router';
import { useAuth } from '../lib/auth';
import { homePathFor } from '../lib/home';
import { Loading } from './Loading';

export function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  return <Navigate to={user ? homePathFor(user.role) : '/login'} replace />;
}
