import { useCallback, useRef, useState } from 'react';

import { api, orNoResponse } from '@/api/client';
import { errorCode } from '@/api/errors';
import type { Post } from '@/feed/types';

type Feed =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'solo' }
  | { status: 'ready'; items: Post[]; nextCursor: string | null; more: 'idle' | 'loading' | 'error' };

/** 추억 목록(피드 AC-11, 12). 추억 날짜 최신순 20개씩, 서버가 준 커서로 이어서 받는다. */
export function useFeed() {
  const [feed, setFeed] = useState<Feed>({ status: 'loading' });
  const loadingMore = useRef(false);

  /** 첫 20개. 다른 화면에서 돌아오면 조용히 다시 받는다. 실패하면 보이던 목록을 그대로 둔다. */
  const refresh = useCallback(async () => {
    const { data, error } = await orNoResponse(api.GET('/posts'));
    if (data) {
      setFeed({ status: 'ready', items: data.items, nextCursor: data.nextCursor, more: 'idle' });
    } else if (errorCode(error) === 'COUPLE_REQUIRED') {
      setFeed({ status: 'solo' });
    } else {
      setFeed((previous) => (previous.status === 'ready' ? previous : { status: 'error' }));
    }
  }, []);

  const retry = useCallback(() => {
    setFeed({ status: 'loading' });
    refresh();
  }, [refresh]);

  /** 아래 끝에 닿으면 다음 20개(피드 AC-12). */
  const loadMore = useCallback(async () => {
    if (feed.status !== 'ready' || !feed.nextCursor || loadingMore.current) {
      return;
    }
    loadingMore.current = true;
    const cursor = feed.nextCursor;
    setFeed({ ...feed, more: 'loading' });
    const { data } = await orNoResponse(api.GET('/posts', { params: { query: { cursor } } }));
    loadingMore.current = false;
    setFeed((previous) => {
      if (previous.status !== 'ready' || previous.nextCursor !== cursor) {
        return previous;
      }
      if (!data) {
        return { ...previous, more: 'error' };
      }
      return { status: 'ready', items: [...previous.items, ...data.items], nextCursor: data.nextCursor, more: 'idle' };
    });
  }, [feed]);

  return { feed, refresh, retry, loadMore };
}
