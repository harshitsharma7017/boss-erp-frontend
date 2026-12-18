import { Suspense } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import i18n from '../i18n';
import { loadPreviewStrings } from './i18n/load';
import { previewEnabled } from './flag';
import { previewLazy, previewRoute } from './previewLazy';

function Page() {
  return <p>{i18n.t('common.addedNotSaved', { ns: 'preview' })}</p>;
}

describe('previewLazy', () => {
  it('renders only after the preview strings are loaded', async () => {
    const Lazy = previewLazy(async () => ({ default: Page }));
    render(
      <Suspense fallback={<p>wait</p>}>
        <Lazy />
      </Suspense>,
    );
    expect(await screen.findByText('Added to this preview (not saved)')).toBeInTheDocument();
  });

  it('previewRoute resolves to a Component for a route and loads the strings first', async () => {
    const route = await previewRoute(async () => ({ default: Page }));
    expect(route.Component).toBe(Page);
    expect(i18n.hasResourceBundle('en', 'preview')).toBe(true);
  });

  it('loadPreviewStrings adds Hindi only when Hindi is the active language', async () => {
    await loadPreviewStrings();
    expect(i18n.hasResourceBundle('hi', 'preview')).toBe(false);
    await i18n.changeLanguage('hi');
    try {
      await loadPreviewStrings();
      expect(i18n.t('common.addedNotSaved', { ns: 'preview' })).toContain('सेव नहीं हुआ');
    } finally {
      await i18n.changeLanguage('en');
    }
  });
});

describe('previewEnabled', () => {
  it('is on in tests and off when DEV is off and the variable is not 1', () => {
    expect(previewEnabled()).toBe(true);
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    expect(previewEnabled()).toBe(false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '1');
    expect(previewEnabled()).toBe(true);
    vi.unstubAllEnvs();
  });
});
