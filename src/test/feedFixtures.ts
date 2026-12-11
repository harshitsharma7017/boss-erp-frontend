import type { Media, Post } from '@contract';

export const media = (id = 'm1'): Media => ({
  id,
  width: 864,
  height: 1080,
  blurhash: 'L6PZfSi_.AyE_3t7t7R**0o#DgR4',
  variants: {
    full: { url: `/media/u/post/${id}/full.webp`, width: 864, height: 1080 },
    medium: { url: `/media/u/post/${id}/medium.webp`, width: 512, height: 640 },
    thumb: { url: `/media/u/post/${id}/thumb.webp`, width: 400, height: 400 },
  },
});

export const makePost = (over: Partial<Post> = {}): Post => ({
  id: 'p1',
  author: { id: 'u2', firstName: 'Kabir', role: 'member' },
  mine: false,
  caption: 'Leg day done. #legday #gym',
  channel: { id: 'c1', slug: 'general', name: 'General' },
  tags: ['legday', 'gym'],
  media: [media()],
  likeCount: 3,
  commentCount: 0,
  likedByMe: false,
  savedByMe: false,
  createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
  ...over,
});

export const channels = [
  { id: 'c1', slug: 'general', name: 'General' },
  { id: 'c2', slug: 'transformations', name: 'Transformations' },
  { id: 'c3', slug: 'nutrition', name: 'Nutrition' },
  { id: 'c4', slug: 'challenges', name: 'Challenges' },
];
