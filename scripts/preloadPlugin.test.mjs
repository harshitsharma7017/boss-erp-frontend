// @vitest-environment jsdom
/* global window, document */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { feedFiles, preloadScript } from './preloadPlugin';

const run = (path) => {
  window.history.pushState({}, '', path);
  new Function(preloadScript('/api', ['/assets/FeedPage-1.js'], ['/assets/FeedPage-1.css']))();
  return [...document.head.querySelectorAll('link')].map((l) => l.getAttribute('href'));
};

const variants = { medium: { url: '/m.webp', width: 540 }, full: { url: '/f.webp', width: 1080 } };
let fetched;
beforeEach(() => {
  fetched = vi.fn(async () => Response.json({ posts: [{ media: [{ variants }] }] }));
  vi.stubGlobal('fetch', fetched);
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete window.__early;
  document.head.innerHTML = '';
  document.cookie = 'csrf=; max-age=0; path=/';
  localStorage.clear();
});

const CHUNKS = ['/assets/FeedPage-1.js', '/assets/FeedPage-1.css'];

describe('preload script', () => {
  it('a signed-in cold open of the feed preloads the session, the feed and its chunk', () => {
    document.cookie = 'csrf=abc; path=/';
    expect(run('/member/feed')).toEqual([
      '/api/auth/me',
      ...CHUNKS,
      '/api/feed/me',
      '/api/stories',
    ]);
    const me = document.head.querySelector('link');
    expect([me.rel, me.as, me.crossOrigin]).toEqual(['preload', 'fetch', 'use-credentials']);
  });

  it('fetches the feed once, preloads its first photo and keeps the reply for the app', async () => {
    document.cookie = 'csrf=abc; path=/';
    run('/member/feed');
    expect(fetched.mock.calls.map((c) => c[0])).toEqual(['/api/feed']);
    // jsdom has no attribute behind `as` or `imageSrcset`: read the properties.
    const image = () => [...document.head.querySelectorAll('link')].find((l) => l.as === 'image');
    await vi.waitFor(() => expect(image()).toBeDefined());
    const link = image();
    expect(link.getAttribute('href')).toBe('/m.webp');
    expect(link.imageSrcset).toBe('/m.webp 540w, /f.webp 1080w');
    expect(await (await window.__early['/feed']).json()).toHaveProperty('posts');
  });

  it('a failed feed reply is not handed over', async () => {
    fetched.mockResolvedValue(new Response('{}', { status: 401 }));
    document.cookie = 'csrf=abc; path=/';
    run('/member/feed');
    expect(await window.__early['/feed']).toBeNull();
  });

  it('a tag filter skips the unfiltered feed', () => {
    document.cookie = 'csrf=abc; path=/';
    run('/member/feed?tag=legs');
    expect(fetched).not.toHaveBeenCalled();
  });

  it('other pages preload the session only', () => {
    document.cookie = 'csrf=abc; path=/';
    expect(run('/login')).toEqual(['/api/auth/me']);
  });

  it('a signed-out visitor to the feed gets no feed requests', () => {
    expect(run('/member/feed')).toEqual(['/api/auth/me', ...CHUNKS]);
  });

  it('does nothing when a gym is chosen, since a preload cannot send that header', () => {
    localStorage.setItem('boss.gym', 'all');
    document.cookie = 'csrf=abc; path=/';
    expect(run('/member/feed')).toEqual([]);
  });
});

describe('feedFiles', () => {
  const chunk = (fileName, extra = {}) => ({ type: 'chunk', fileName, ...extra });

  it('lists the chunk with its static imports and CSS, leaving out the entry', () => {
    const bundle = {
      'a/index.js': chunk('a/index.js', { isEntry: true }),
      'a/shared.js': chunk('a/shared.js', { viteMetadata: { importedCss: new Set(['a/s.css']) } }),
      'a/feed.js': chunk('a/feed.js', {
        moduleIds: ['/x/src/pages/member/feed/FeedPage.tsx'],
        imports: ['a/index.js', 'a/shared.js'],
      }),
    };
    expect(feedFiles(bundle)).toEqual({
      scripts: ['/a/feed.js', '/a/shared.js'],
      styles: ['/a/s.css'],
    });
  });

  it('fails the build if the chunk has moved', () => {
    expect(() => feedFiles({})).toThrow(/FeedPage/);
  });
});
