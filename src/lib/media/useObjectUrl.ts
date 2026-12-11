import { useEffect, useState } from 'react';

/** A blob: URL for a Blob, revoked when the blob changes or the component unmounts. Safe under StrictMode. */
export function useObjectUrl(blob: Blob | null): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    // The object URL is an external resource that must be created and released with the effect.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!blob) {
      setUrl(undefined);
      return;
    }
    const u = URL.createObjectURL(blob);
    setUrl(u);
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}
