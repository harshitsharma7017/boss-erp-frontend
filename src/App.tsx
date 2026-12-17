import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createBrowserRouter } from 'react-router';
import { InstallBanner } from './components/InstallBanner';
import { LanguageBanner } from './components/LanguageBanner';
import { OfflineBanner } from './components/OfflineBanner';
import { AuthProvider } from './lib/auth';
import { routes } from './routes';

const router = createBrowserRouter(routes);

export function App() {
  const [queryClient] = useState(() => new QueryClient());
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
