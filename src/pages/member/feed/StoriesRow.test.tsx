import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Story, StoryGroup } from '@contract';
import { media } from '../../../test/feedFixtures';
import { mockFetch, renderWithProviders } from '../../../test/render';
import { StoriesRow } from './StoriesRow';

afterEach(() => vi.unstubAllGlobals());

const story = (id: string, seen: boolean): Story => ({
  id,
  media: media(id),
  caption: '',
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  isChallenge: false,
  mine: false,
  seen,
});

const group = (id: string, name: string, over: Partial<StoryGroup> = {}): StoryGroup => ({
  author: { id, firstName: name, role: 'member' },
  isChallenge: false,
  allSeen: false,
  stories: [story(`${id}1`, false)],
  ...over,
});

describe('StoriesRow', () => {
  it('says "seen" in the name of a fully seen group, so colour is not the only signal', async () => {
    mockFetch({
      'GET /api/stories': () => ({
        body: {
          groups: [
            group('a', 'Asha'),
            group('b', 'Bela', { allSeen: true, stories: [story('b1', true)] }),
            group('c', 'Boss', {
              isChallenge: true,
              allSeen: true,
              author: { id: 'o', firstName: 'Boss', role: 'owner' },
              stories: [story('c1', true)],
            }),
          ],
        },
      }),
    });
    renderWithProviders(<StoriesRow onOpen={() => {}} />);
    expect(await screen.findByRole('button', { name: 'Story from Asha' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Story from Bela, seen' })).toBeInTheDocument();
    // The challenge group keeps its label whether or not it was seen.
    expect(screen.getByText('Challenge')).toBeInTheDocument();
  });
});
