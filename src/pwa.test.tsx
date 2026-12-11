import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './i18n';
import { InstallBanner } from './components/InstallBanner';
import { OfflineBanner } from './components/OfflineBanner';
import { focusExisting, isMediaImage, parsePush } from './sw-handlers';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('InstallBanner', () => {
  it('shows an Install button after beforeinstallprompt and triggers the prompt', async () => {
    render(<InstallBanner />);
    expect(screen.queryByText('Install BOSS Fitness')).not.toBeInTheDocument();
    const prompt = vi.fn(async () => {});
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    act(() => void window.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    await userEvent.click(await screen.findByRole('button', { name: 'Install' }));
    expect(prompt).toHaveBeenCalled();
  });

  it('shows Share, then Add to Home Screen steps on iPhone', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1',
    );
    render(<InstallBanner />);
    expect(screen.getByText('Tap Share, then Add to Home Screen.')).toBeInTheDocument();
  });

  it('can be dismissed', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    render(<InstallBanner />);
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByText('Install BOSS Fitness')).not.toBeInTheDocument();
  });

  it('renders nothing on desktop browsers without the prompt', () => {
    const { container } = render(<InstallBanner />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('OfflineBanner', () => {
  it('appears when the browser goes offline and hides when back online', () => {
    render(<OfflineBanner />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    act(() => void window.dispatchEvent(new Event('offline')));
    expect(screen.getByRole('status')).toHaveTextContent('You are offline');
    act(() => void window.dispatchEvent(new Event('online')));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('service worker helpers', () => {
  it('parses a push payload and falls back for bad data', () => {
    expect(
      parsePush(
        JSON.stringify({
          title: 'Your shift changed',
          body: 'x',
          url: '/trainer/roster',
          tag: 't',
        }),
      ),
    ).toEqual({ title: 'Your shift changed', body: 'x', url: '/trainer/roster', tag: 't' });
    expect(parsePush('not json').title).toBe('BOSS Fitness');
    expect(parsePush(undefined).url).toBe('/');
    // A push can never send the user to another site.
    expect(parsePush(JSON.stringify({ url: 'https://evil.example' })).url).toBe('/');
  });

  it('focuses an open window and navigates it, or reports none open', async () => {
    const focus = vi.fn(async () => {});
    const navigate = vi.fn(async () => {});
    const win = { url: 'https://app.example/trainer/scan', focus, navigate };
    expect(await focusExisting([win], '/trainer/roster')).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/trainer/roster');
    expect(focus).toHaveBeenCalled();
    expect(await focusExisting([], '/trainer/roster')).toBe(false);
  });

  it('the media cache matches only same-origin /media/u images', () => {
    const o = 'https://app.example';
    const m = (path: string, dest = 'image', origin = o) =>
      isMediaImage(new URL(path, origin), o, dest);
    expect(m('/media/u/x.webp')).toBe(true);
    expect(m('/api/feed')).toBe(false);
    expect(m('/media/u/x.webp', 'document')).toBe(false);
    expect(m('/media/u/x.webp', 'image', 'https://cdn.example')).toBe(false);
    expect(m('/media/other/x.webp')).toBe(false);
  });
});
