import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { api, orNoResponse } from '@/api/client';
import { errorCode } from '@/api/errors';
import { postCache } from '@/feed/cache';
import type { Post } from '@/feed/types';

export type PostState = { status: 'loading' } | { status: 'gone' } | { status: 'error' } | { status: 'ready'; post: Post };

/**
 * 추억 하나(피드 AC-14). 지워졌거나(404) 다른 커플 것이면(403) gone. 화면에 올 때마다 다시 받는다(보기 URL은 1시간 유효).
 * useCache면 상세에서 받아 둔 것을 먼저 쓴다(사진 크게 보기, 수정).
 */
export function usePost(postId: number, useCache = false) {
  const [state, setState] = useState<PostState>(() => {
    const cached = useCache ? postCache.get(postId) : undefined;
    return cached ? { status: 'ready', post: cached } : { status: 'loading' };
  });

  const load = useCallback(async () => {
    const { data, error } = await orNoResponse(api.GET('/posts/{postId}', { params: { path: { postId } } }));
    if (data) {
      postCache.set(data);
      setState({ status: 'ready', post: data });
      return;
    }
    const code = errorCode(error);
    if (code === 'NOT_FOUND' || code === 'FORBIDDEN') {
      postCache.remove(postId);
      setState({ status: 'gone' });
    } else {
      setState((previous) => (previous.status === 'ready' ? previous : { status: 'error' }));
    }
  }, [postId]);

  useFocusEffect(
    useCallback(() => {
      if (!useCache || !postCache.get(postId)) {
        load();
      }
    }, [load, postId, useCache]),
  );

  const update = useCallback((post: Post) => {
    postCache.set(post);
    setState({ status: 'ready', post });
  }, []);

  return { state, setState, load, update };
}
