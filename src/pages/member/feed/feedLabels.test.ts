import { describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { ApiError } from '../../../lib/api';
import { channelLabel, feedErrorMessage } from './feedLabels';

const t = i18n.getFixedT('en');

describe('feedLabels', () => {
  it('labels known channels from i18n and unknown ones from the API name', () => {
    expect(channelLabel(t, { slug: 'nutrition', name: 'Nutrition' })).toBe('Nutrition');
    expect(channelLabel(t, { slug: 'recipes', name: 'Recipes' })).toBe('Recipes');
    expect(channelLabel(i18n.getFixedT('hi'), { slug: 'nutrition', name: 'Nutrition' })).toBe(
      'पोषण',
    );
  });

  it('maps rejection reasons and error codes to friendly text, never the server message', () => {
    const video = new ApiError(
      415,
      'Only photos (JPEG, PNG or WebP) can be uploaded',
      'unsupported_image',
      {
        reason: 'video',
      },
    );
    expect(feedErrorMessage(t, video)).toBe('Only photos can be posted.');
    const heic = new ApiError(415, 'x', 'unsupported_image', { reason: 'heic' });
    expect(feedErrorMessage(t, heic)).toMatch(/HEIC photos are not supported/);
    expect(
      feedErrorMessage(t, new ApiError(400, 'raw server text', 'caption_contact_info')),
    ).toMatch(/phone numbers/);
    expect(feedErrorMessage(t, new ApiError(500, 'raw server text', 'weird'))).toBe(
      'Something went wrong. Try again.',
    );
    expect(feedErrorMessage(t, new Error('boom'))).toBe('Something went wrong. Try again.');
  });
});
