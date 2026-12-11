import { useRef } from 'react';

/** onClick handler that calls `onDouble` when two taps or clicks land within `windowMs`. */
export function useDoubleTap(onDouble: () => void, windowMs = 300) {
  const last = useRef(0);
  return () => {
    const now = Date.now();
    if (now - last.current <= windowMs) {
      last.current = 0;
      onDouble();
    } else {
      last.current = now;
    }
  };
}
