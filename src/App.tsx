import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createBrowserRouter } from 'react-router';
import { InstallBanner } from './components/InstallBanner';
import { LanguageBanner } from './components/LanguageBanner';
import { Loading } from './components/Loading';
import { OfflineBanner } from './components/OfflineBanner';
import { AuthProvider } from './lib/auth';
import { routes } from './routes';

// The fallback shows while a lazy route's chunk loads on the first visit; without it the page is empty.
const router = createBrowserRouter([{ HydrateFallback: Loading, children: routes }]);

export function App() {
  const [queryClient] = useState(() => new QueryClient());
  // A tapped notification in the native apps opens its page (see native/push.ts).
  useEffect(() => {
    const open = (e: Event) => void router.navigate((e as CustomEvent<string>).detail);
    window.addEventListener('boss:navigate', open);
    return () => window.removeEventListener('boss:navigate', open);
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <OfflineBanner />
      <LanguageBanner />
      <InstallBanner />
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>
  );
}
