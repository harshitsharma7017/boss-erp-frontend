import type { Media } from '@contract';
import { wantsLightImages } from '../../../lib/media/network';
import { PHOTO_SIZES } from './photoSizes';

/**
 * Which file a feed photo loads. The card, the prefetch and the preload in scripts/preloadPlugin.ts must
 * agree, or both sizes get downloaded.
 */
export function photoSources(media: Media) {
  const { medium, full } = media.variants;
  return {
    sizes: PHOTO_SIZES,
    ...(wantsLightImages()
      ? {}
      : { srcSet: `${medium.url} ${medium.width}w, ${full.url} ${full.width}w` }),
    src: medium.url,
  };
}
