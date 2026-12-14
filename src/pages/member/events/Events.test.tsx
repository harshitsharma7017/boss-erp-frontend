import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { todayIst } from '../../../lib/dates';

afterEach(() => vi.unstubAllGlobals());

const base = {
  description: '',
  startTime: '06:00',
  endTime: '07:00',
  location: 'Boss Gandhipark',
  photo: null,
  status: 'scheduled',
};
const future = { startsAt: '2099-01-01T00:30:00.000Z', endsAt: '2099-01-01T01:30:00.000Z' };
const photo = {
  id: 'm',
  width: 1080,
  height: 1350,
  blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj',
  variants: {
    full: { url: '/media/u/f.webp', width: 1080, height: 1350 },
    medium: { url: '/media/u/m.webp', width: 640, height: 800 },
    thumb: { url: '/media/u/t.webp', width: 400, height: 400 },
  },
};

describe('member events (E-05)', () => {
  it('lists events with photos, date blocks and a Cancelled badge', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/events': () => ({
        body: {
          events: [
            { ...base, ...future, id: 'a', title: 'HYROX Bootcamp', date: todayIst(), photo },
            { ...base, ...future, id: 'b', title: 'Yoga', date: '2099-01-01', status: 'cancelled' },
          ],
          nextCursor: null,
        },
      }),
    });
    renderApp('/member/events');
    const hyrox = await screen.findByRole('link', { name: /HYROX Bootcamp/ });
    expect(hyrox).toHaveTextContent('Today, 6:00 AM – 7:00 AM');
    expect(hyrox.querySelector('img')).toHaveAttribute('src', '/media/u/t.webp');
    const yoga = screen.getByRole('link', { name: /Yoga/ });
    expect(within(yoga).getByText('Cancelled')).toBeInTheDocument();
    expect(yoga).toHaveAttribute('href', '/member/events/b');
  });

  it('shows the empty state', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/events': () => ({ body: { events: [], nextCursor: null } }),
    });
    renderApp('/member/events');
    expect(await screen.findByText('No events planned yet.')).toBeInTheDocument();
  });

  it('detail: photo, time, place and plain-text description; past events still open', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/events/a': () => ({
        body: {
          event: {
            ...base,
            id: 'a',
            title: 'Deadlift Clinic',
            date: '2026-12-07',
            startsAt: '2026-12-07T12:30:00.000Z',
            endsAt: '2026-12-07T14:00:00.000Z',
            description: 'Set-up\nbracing <b>x</b>',
            photo,
          },
        },
      }),
    });
    renderApp('/member/events/a');
    const article = await screen.findByRole('article');
    expect(within(article).getByRole('heading', { name: /Deadlift Clinic/ })).toBeInTheDocument();
    expect(within(article).getByText('Ended')).toBeInTheDocument();
    expect(article).toHaveTextContent('Mon 7 Dec, 6:00 AM – 7:00 AM');
    expect(article).toHaveTextContent('Location: Boss Gandhipark');
    expect(within(article).getByText(/bracing <b>x<\/b>/)).toBeInTheDocument();
    expect(article.querySelector('img')).toHaveAttribute('src', '/media/u/m.webp');
  });

  it('detail: unknown id says not found', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/events/zz': () => ({ status: 404, body: { error: { code: 'event_not_found' } } }),
    });
    renderApp('/member/events/zz');
    expect(await screen.findByText('This event was not found.')).toBeInTheDocument();
  });
});
