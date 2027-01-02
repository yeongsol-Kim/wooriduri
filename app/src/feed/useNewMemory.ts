import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { api, orNoResponse } from '@/api/client';
import { lastSeenPostId } from '@/feed/seen';
import type { Post } from '@/feed/types';

/**
 * 홈의 "새 추억"(screens.md T-01, 피드 스토리보드 확정 메모 2). 홈에 올 때마다 다시 읽는다.
 * 올린 순으로 가장 최근 추억을 받아(피드 AC-28), 상대가 올렸고 이 기기에서 아직 열어 보지 않았으면 돌려준다.
 * 상세를 열면 상세가 본 것으로 기억한다. 커플이 아니면 읽지 않는다.
 */
export function useNewMemory(meId: number | undefined, inCouple: boolean): Post | null {
  const [latest, setLatest] = useState<Post | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (meId == null || !inCouple) {
        return;
      }
      let active = true;
      (async () => {
        const { data } = await orNoResponse(api.GET('/posts', { params: { query: { order: 'uploaded' } } }));
        const newest = data?.items[0];
        const seen = await lastSeenPostId();
        if (active) {
          setLatest(newest && newest.author.id !== meId && newest.id > seen ? newest : null);
        }
      })();
      return () => {
        active = false;
      };
    }, [meId, inCouple]),
  );
  return inCouple ? latest : null;
}
