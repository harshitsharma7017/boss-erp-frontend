import { useMemo, useState } from 'react';
import type { Media } from '@contract';
import { blurhashToDataUrl } from '../../../lib/media/blurhash';
import { photoSources } from './photoSources';
import styles from './Feed.module.css';

/**
 * The photo box. The slot has a fixed size (or an aspect-ratio on the detail page), so nothing moves
 * when the image arrives. A blurhash fills it first, then the image fades in over 120 ms.
 */
export function PostMedia({
  media,
  alt,
  priority,
  fill,
  hold,
  onSettled,
}: {
  media: Media;
  alt: string;
  priority?: boolean;
  /** Fill the parent slot (snap feed) instead of using the photo's own aspect ratio. */
  fill?: boolean;
  /** Keep to the placeholder for now, so another photo has the whole connection. */
  hold?: boolean;
  /** The photo arrived, or never will. */
  onSettled?: () => void;
}) {
  const { medium } = media.variants;
  // Keyed by URL so a recycled card never shows the previous photo's loaded state.
  const [loadedUrl, setLoadedUrl] = useState('');
  const [failedUrl, setFailedUrl] = useState('');
  const loaded = loadedUrl === medium.url;
  const failed = failedUrl === medium.url;
  const sources = useMemo(() => photoSources(media), [media]);
  const placeholder = useMemo(() => blurhashToDataUrl(media.blurhash), [media.blurhash]);
  return (
    <div
      className={fill ? styles.mediaFill : styles.mediaBox}
      style={{
        ...(fill ? {} : { aspectRatio: `${media.width} / ${media.height}` }),
        ...(placeholder ? { backgroundImage: `url(${placeholder})` } : {}),
      }}
    >
      {!failed && !hold && (
        <img
          className={loaded ? `${styles.img} ${styles.imgLoaded}` : styles.img}
          {...sources}
          width={media.width}
          height={media.height}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          {...(priority ? { fetchPriority: 'high' as const } : {})}
          draggable={false}
          onLoad={() => {
            setLoadedUrl(medium.url);
            onSettled?.();
          }}
          onError={() => {
            setFailedUrl(medium.url);
            onSettled?.();
          }}
        />
      )}
    </div>
  );
}
