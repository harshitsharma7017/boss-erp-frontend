import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import './i18n';

it('a first visit to a lazy route shows Loading, not an empty page', async () => {
  vi.stubGlobal('fetch', () => new Promise(() => {}));
  window.history.pushState({}, '', '/member/feed');
  const { App } = await import('./App');
  render(<App />);
  expect(screen.getByRole('status')).toHaveTextContent('Loading');
  vi.unstubAllGlobals();
});
