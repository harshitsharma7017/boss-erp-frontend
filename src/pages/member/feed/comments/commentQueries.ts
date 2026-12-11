import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import type { Comment, CommentsPage, CreateCommentResponse } from '@contract';
import { api } from '../../../../lib/api';
import { patchPost } from '../feedQueries';

export const commentsKey = (postId: string) => ['comments', postId] as const;
export const repliesKey = (commentId: string) => ['replies', commentId] as const;

const qs = (cursor: string | undefined) => (cursor ? `?cursor=${encodeURIComponent(cursor)}` : '');

/** Top-level comments, oldest first. Disabled until the sheet is open. */
export const useComments = (postId: string, enabled = true) =>
  useInfiniteQuery({
    queryKey: commentsKey(postId),
    queryFn: ({ pageParam }) => api<CommentsPage>(`/posts/${postId}/comments${qs(pageParam)}`),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchOnWindowFocus: false,
    retry: false,
    enabled,
  });

/** Replies to one root comment, oldest first. Enabled when the thread is expanded. */
export const useReplies = (postId: string, commentId: string, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: repliesKey(commentId),
    queryFn: ({ pageParam }) =>
      api<CommentsPage>(`/posts/${postId}/comments/${commentId}/replies${qs(pageParam)}`),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchOnWindowFocus: false,
    retry: false,
    enabled,
  });

type Pages = InfiniteData<CommentsPage>;

const withComment = (data: Pages | undefined, comment: Comment): Pages | undefined => {
  if (!data || data.pages.some((p) => p.comments.some((c) => c.id === comment.id))) return data;
  const lastIndex = data.pages.length - 1;
  // More pages to load: the new comment is on a later page and will arrive with it.
  if (data.pages[lastIndex]?.nextCursor) return data;
  return {
    ...data,
    pages: data.pages.map((p, i) =>
      i === lastIndex ? { ...p, comments: [...p.comments, comment] } : p,
    ),
  };
};

const mapComments = (data: Pages | undefined, fn: (c: Comment) => Comment | null) =>
  data && {
    ...data,
    pages: data.pages.map((p) => ({
      ...p,
      comments: p.comments.flatMap((c) => {
        const next = fn(c);
        return next ? [next] : [];
      }),
    })),
  };

/** Puts a server-confirmed comment into the cached lists. Replies go under the root. */
export function addCommentToCache(qc: QueryClient, comment: Comment) {
  if (comment.parentId) {
    const root = comment.parentId;
    qc.setQueryData<Pages>(repliesKey(root), (d) => withComment(d, comment));
    qc.setQueryData<Pages>(commentsKey(comment.postId), (d) =>
      mapComments(d, (c) => (c.id === root ? { ...c, replyCount: c.replyCount + 1 } : c)),
    );
  } else {
    qc.setQueryData<Pages>(commentsKey(comment.postId), (d) => withComment(d, comment));
  }
}

export interface AddCommentVars {
  clientId: string;
  body: string;
  /** Always the ROOT comment id: the API rejects a reply to a reply with 400 invalid_parent. */
  parentId?: string;
}

/** The optimistic "Sending…" row lives in the sheet; the cache only gets the confirmed comment. */
export function useAddComment(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: AddCommentVars) =>
      api<CreateCommentResponse>(`/posts/${postId}/comments`, { method: 'POST', body: vars }),
    onSuccess: ({ comment, commentCount }) => {
      addCommentToCache(qc, comment);
      patchPost(qc, postId, (p) => ({ ...p, commentCount }));
    },
  });
}

export function useDeleteComment(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (comment: Comment) =>
      api<null>(`/posts/${postId}/comments/${comment.id}`, { method: 'DELETE' }),
    onSuccess: (_r, comment) => {
      // A root takes its replies with it.
      const removed = comment.parentId ? 1 : 1 + comment.replyCount;
      patchPost(qc, postId, (p) => ({ ...p, commentCount: Math.max(0, p.commentCount - removed) }));
      if (comment.parentId) {
        const root = comment.parentId;
        qc.setQueryData<Pages>(repliesKey(root), (d) =>
          mapComments(d, (c) => (c.id === comment.id ? null : c)),
        );
        qc.setQueryData<Pages>(commentsKey(postId), (d) =>
          mapComments(d, (c) =>
            c.id === root ? { ...c, replyCount: Math.max(0, c.replyCount - 1) } : c,
          ),
        );
      } else {
        qc.setQueryData<Pages>(commentsKey(postId), (d) =>
          mapComments(d, (c) => (c.id === comment.id ? null : c)),
        );
        qc.removeQueries({ queryKey: repliesKey(comment.id) });
      }
    },
  });
}
