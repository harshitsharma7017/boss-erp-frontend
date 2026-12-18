import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createPreviewStore, resetPreviewStores, usePreviewStore } from './store';

const counter = createPreviewStore(() => ({ n: 1 }));
afterEach(() => resetPreviewStores());

describe('createPreviewStore', () => {
  it('shares one value between hooks and updates them together', () => {
    const a = renderHook(() => usePreviewStore(counter));
    const b = renderHook(() => usePreviewStore(counter));
    act(() => a.result.current[1]((prev) => ({ n: prev.n + 1 })));
    expect(a.result.current[0].n).toBe(2);
    expect(b.result.current[0].n).toBe(2);
  });

  it('resetPreviewStores brings back the sample, built again from the factory', () => {
    counter.set({ n: 9 });
    resetPreviewStores();
    expect(counter.get()).toEqual({ n: 1 });
  });

  it('takes a plain value too', () => {
    const plain = createPreviewStore(5);
    plain.set(6);
    expect(plain.get()).toBe(6);
    plain.reset();
    expect(plain.get()).toBe(5);
  });
});
