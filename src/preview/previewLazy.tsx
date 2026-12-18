import { lazy, type ComponentType } from 'react';
import { loadPreviewStrings } from './i18n/load';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyComponent = ComponentType<any>;

/** A lazy component that also waits for the preview strings, so a page never paints with raw keys. */
export function previewLazy<T extends AnyComponent>(importer: () => Promise<{ default: T }>) {
  return lazy(async () => {
    const [mod] = await Promise.all([importer(), loadPreviewStrings()]);
    return mod;
  });
}

/** The same for a react-router route's `lazy` (a default-exported page component). */
export async function previewRoute<T extends AnyComponent>(
  importer: () => Promise<{ default: T }>,
) {
  const [mod] = await Promise.all([importer(), loadPreviewStrings()]);
  return { Component: mod.default as unknown as ComponentType };
}
