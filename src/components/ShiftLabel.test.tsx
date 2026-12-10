import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../i18n';
import { mockFetch } from '../test/render';
import { ShiftLabel } from './ShiftLabel';

afterEach(() => vi.unstubAllGlobals());

const show = (code: string) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ShiftLabel code={code} segments={[{ start: '12:00', end: '18:00' }]} />
    </QueryClientProvider>,
  );

describe('ShiftLabel with owner-made types', () => {
  it('shows the stored name, also for an archived type', async () => {
    mockFetch({
      'GET /api/shift-types/catalog': () => ({
        body: {
          shiftTypes: [
            { code: 'X_ABCD1234', name: 'Late', color: 'teal', builtIn: false, active: false },
          ],
        },
      }),
    });
    show('X_ABCD1234');
    expect(await screen.findByText('Late')).toBeInTheDocument();
    expect(screen.getByText(/12:00/)).toBeInTheDocument();
  });

  it('falls back to "Custom" plus the times when the catalog has no such type', async () => {
    mockFetch({});
    show('X_UNKNOWN0');
    expect(await screen.findByText('Custom')).toBeInTheDocument();
    expect(screen.getByText(/12:00/)).toBeInTheDocument();
  });
});
