import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import type {
  FeedMe,
  FeedPage,
  LikeState,
  Post,
  SaveState,
  SavedPage,
  StoriesResponse,
} from '@contract';
import { api } from '../../../lib/api';

export const FEED_ME_KEY = ['feed', 'me'] as const;
export const feedKey = (channel?: string, tag?: string) =>
  ['feed', 'list', { channel: channel ?? null, tag: tag ?? null }] as const;
export const postKey = (id: string) => ['post', id] as const;
export const SAVED_KEY = ['saved'] as const;
export const STORIES_KEY = ['stories'] as const;

const qs = (params: Record<string, string | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `?${s}` : '';
};

export const useFeedMe = () =>
  useQuery({ queryKey: FEED_ME_KEY, queryFn: () => api<FeedMe>('/feed/me'), retry: false });

/** Infinite feed. No refetch on focus: it would re-download every loaded page. */
export const useFeed = (opts: { channel?: string; tag?: string }, enabled = true) =>
  useInfiniteQuery({
    queryKey: feedKey(opts.channel, opts.tag),
    queryFn: ({ pageParam }) =>
      api<FeedPage>(`/feed${qs({ cursor: pageParam, channel: opts.channel, tag: opts.tag })}`),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchOnWindowFocus: false,
    retry: false,
    enabled,
  });

export const usePost = (id: string, enabled = true) =>
  useQuery({
    queryKey: postKey(id),
    queryFn: () => api<{ post: Post }>(`/posts/${id}`),
    retry: false,
    enabled,
  });

export const useSaved = () =>
  useInfiniteQuery({
    queryKey: SAVED_KEY,
    queryFn: ({ pageParam }) => api<SavedPage>(`/saved${qs({ cursor: pageParam })}`),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchOnWindowFocus: false,
    retry: false,
  });

export const useStories = (enabled = true) =>
  useQuery({
    queryKey: STORIES_KEY,
    queryFn: () => api<StoriesResponse>('/stories'),
    staleTime: 60_000,
    retry: false,
    enabled,
  });

type PostFn = (p: Post) => Post;
type Snapshot = [readonly unknown[], unknown][];

/** Applies fn to the post in every cached feed page, saved page and post detail. Returns what to roll back to. */
export function patchPost(qc: QueryClient, id: string, fn: PostFn): Snapshot {
  const snapshot: Snapshot = [
    ...qc.getQueriesData({ queryKey: ['feed', 'list'] }),
    ...qc.getQueriesData({ queryKey: SAVED_KEY }),
    ...qc.getQueriesData({ queryKey: postKey(id) }),
  ];
  const mapPages = <T extends { posts: Post[] }>(data: InfiniteData<T> | undefined) =>
    data && {
      ...data,
      pages: data.pages.map((pg) => ({
        ...pg,
        posts: pg.posts.map((p) => (p.id === id ? fn(p) : p)),
      })),
    };
  qc.setQueriesData<InfiniteData<FeedPage>>({ queryKey: ['feed', 'list'] }, mapPages);
  qc.setQueriesData<InfiniteData<SavedPage>>({ queryKey: SAVED_KEY }, mapPages);
  qc.setQueryData<{ post: Post }>(postKey(id), (d) => d && { post: fn(d.post) });
  return snapshot;
}

const rollback = (qc: QueryClient, snapshot: Snapshot) => {
  for (const [key, data] of snapshot) qc.setQueryData(key, data);
};

/** Like or unlike: optimistic, rolled back on error, and the server's count wins. */
export function useLike() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, liked }: { id: string; liked: boolean }) =>
      api<LikeState>(`/posts/${id}/like`, { method: liked ? 'POST' : 'DELETE' }),
    onMutate: async ({ id, liked }) => {
      await Promise.all([
        qc.cancelQueries({ queryKey: ['feed', 'list'] }),
        qc.cancelQueries({ queryKey: SAVED_KEY }),
      ]);
      return patchPost(qc, id, (p) =>
        p.likedByMe === liked
          ? p
          : { ...p, likedByMe: liked, likeCount: Math.max(0, p.likeCount + (liked ? 1 : -1)) },
      );
    },
    onError: (_e, _v, snapshot) => snapshot && rollback(qc, snapshot),
    onSuccess: (res, { id }) =>
      patchPost(qc, id, (p) => ({ ...p, likedByMe: res.liked, likeCount: res.likeCount })),
  });
}

export function useSave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, saved }: { id: string; saved: boolean }) =>
      api<SaveState>(`/posts/${id}/save`, { method: saved ? 'POST' : 'DELETE' }),
    onMutate: ({ id, saved }) => patchPost(qc, id, (p) => ({ ...p, savedByMe: saved })),
    onError: (_e, _v, snapshot) => snapshot && rollback(qc, snapshot),
    // A change in what is saved changes the Saved list itself.
    onSettled: () => qc.invalidateQueries({ queryKey: SAVED_KEY }),
  });
}

export function useDeletePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/posts/${id}`, { method: 'DELETE' }),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['feed', 'list'] }),
        qc.invalidateQueries({ queryKey: SAVED_KEY }),
        qc.invalidateQueries({ queryKey: ['post'] }),
      ]),
  });
}

export function useDeleteStory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/stories/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: STORIES_KEY }),
  });
}

/** Block from a post menu: everything this person made disappears from every Community and Buddy list. */
export function useBlockAuthor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => api('/blocks', { method: 'POST', body: { userId } }),
    onSuccess: () =>
      Promise.all(
        [
          ['feed', 'list'],
          STORIES_KEY,
          SAVED_KEY,
          ['post'],
          ['comments'],
          ['replies'],
          ['buddy'],
          ['notifications'],
        ].map((queryKey) => qc.invalidateQueries({ queryKey })),
      ),
  });
}
