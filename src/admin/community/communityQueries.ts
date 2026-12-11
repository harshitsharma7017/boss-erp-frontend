import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminComment,
  AdminPost,
  AdminPostsPage,
  AdminStory,
  ContentStatus,
  CreateChallengeStory,
  CreateStaffPost,
} from '@contract';
import { api } from '../../lib/api';

export type PostTab = ContentStatus | 'all';
export const COMMUNITY_KEY = ['admin', 'community'] as const;
export const adminPostKey = (id: string) => [...COMMUNITY_KEY, 'post', id] as const;
export const adminCommentsKey = (postId: string, parentId?: string) =>
  [...COMMUNITY_KEY, 'comments', postId, parentId ?? null] as const;
export const ADMIN_STORIES_KEY = [...COMMUNITY_KEY, 'stories'] as const;

export const useAdminPosts = (status: PostTab) =>
  useInfiniteQuery({
    queryKey: [...COMMUNITY_KEY, 'posts', status],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      api<AdminPostsPage>(
        `/admin/community/posts?status=${status}${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ''}`,
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });

export const useAdminPost = (id: string) =>
  useQuery({
    queryKey: adminPostKey(id),
    queryFn: () => api<{ post: AdminPost }>(`/admin/posts/${id}`),
    retry: false,
  });

export const useAdminComments = (postId: string, parentId?: string) =>
  useInfiniteQuery({
    queryKey: adminCommentsKey(postId, parentId),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      const q = new URLSearchParams();
      if (parentId) q.set('parentId', parentId);
      if (pageParam) q.set('cursor', pageParam);
      const s = q.toString();
      return api<{ comments: AdminComment[]; nextCursor: string | null }>(
        `/admin/posts/${postId}/comments${s ? `?${s}` : ''}`,
      );
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });

export const useAdminStories = () =>
  useQuery({
    queryKey: ADMIN_STORIES_KEY,
    queryFn: () => api<{ stories: AdminStory[] }>('/admin/community/stories'),
    retry: false,
  });

export type ModerationOp = 'hide' | 'unhide' | 'delete';
export type ModerationKind = 'posts' | 'stories' | 'comments';

/** Hide, unhide or delete a post, story or comment. Everything under Community and Moderation refetches. */
export function useModerate(kind: ModerationKind) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, op, note }: { id: string; op: ModerationOp; note?: string }) =>
      op === 'delete'
        ? api(`/admin/${kind}/${id}`, { method: 'DELETE', body: note ? { note } : {} })
        : api(`/admin/${kind}/${id}/${op}`, { method: 'POST', body: note ? { note } : {} }),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: COMMUNITY_KEY }),
        qc.invalidateQueries({ queryKey: ['admin', 'reports'] }),
      ]),
  });
}

/** Pause or resume a member's Community access. */
export function useFeedRestriction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, restrict }: { memberId: string; restrict: boolean }) =>
      api<null>(`/admin/feed/${memberId}/${restrict ? 'restrict' : 'unrestrict'}`, {
        method: 'POST',
      }),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: COMMUNITY_KEY }),
        qc.invalidateQueries({ queryKey: ['users'] }),
      ]),
  });
}

export function useCreateStaffPost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateStaffPost) =>
      api<{ post: AdminPost }>('/admin/posts', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: COMMUNITY_KEY }),
  });
}

export function useCreateChallengeStory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateChallengeStory) =>
      api<{ story: AdminStory }>('/admin/stories/challenge', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: COMMUNITY_KEY }),
  });
}
