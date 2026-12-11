import { useMemo, useState } from 'react';
import type { Media } from '@contract';
import { blurhashToDataUrl } from '../../../lib/media/blurhash';
import { wantsLightImages } from '../../../lib/media/network';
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
}: {
  media: Media;
  alt: string;
  priority?: boolean;
  /** Fill the parent slot (snap feed) instead of using the photo's own aspect ratio. */
  fill?: boolean;
}) {
  const { medium, full } = media.variants;
  // Keyed by URL so a recycled card never shows the previous photo's loaded state.
  const [loadedUrl, setLoadedUrl] = useState('');
  const [failedUrl, setFailedUrl] = useState('');
  const loaded = loadedUrl === medium.url;
  const failed = failedUrl === medium.url;
  const light = useMemo(() => wantsLightImages(), []);
  const placeholder = useMemo(() => blurhashToDataUrl(media.blurhash), [media.blurhash]);
  return (
    <div
      className={fill ? styles.mediaFill : styles.mediaBox}
      style={{
        ...(fill ? {} : { aspectRatio: `${media.width} / ${media.height}` }),
        ...(placeholder ? { backgroundImage: `url(${placeholder})` } : {}),
      }}
    >
      {!failed && (
        <img
          className={loaded ? `${styles.img} ${styles.imgLoaded}` : styles.img}
          src={medium.url}
          {...(light
            ? {}
            : { srcSet: `${medium.url} ${medium.width}w, ${full.url} ${full.width}w` })}
          sizes="(min-width: 600px) 560px, 100vw"
          width={media.width}
          height={media.height}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          {...(priority ? { fetchPriority: 'high' as const } : {})}
          draggable={false}
          onLoad={() => setLoadedUrl(medium.url)}
          onError={() => setFailedUrl(medium.url)}
        />
      )}
    </div>
  );
}
