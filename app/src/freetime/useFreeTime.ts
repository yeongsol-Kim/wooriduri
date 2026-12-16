import { useCallback, useEffect, useRef, useState } from 'react';

import { api, orNoResponse } from '@/api/client';
import type { FreeTimeWeek } from '@/freetime/types';

type Loaded =
  | { weekOffset: number; status: 'loading'; data: null }
  | { weekOffset: number; status: 'error'; data: null }
  | { weekOffset: number; status: 'ready'; data: FreeTimeWeek };

/**
 * 한 주의 빈 시간(만날 시간 찾기 AC-1~14). 빈 시간 계산, 주 나누기, 지난 날 판단은 서버가 커플 시간대로 한다.
 * 앱은 받은 시각을 기기 시간대로 바꿔 보여 주기만 한다.
 */
export function useFreeTime(weekOffset: number) {
  const [loaded, setLoaded] = useState<Loaded>({ weekOffset, status: 'loading', data: null });
  const latest = useRef(weekOffset);

  const fetchWeek = useCallback(async () => {
    const { data } = await orNoResponse(api.GET('/free-time', { params: { query: { weekOffset } } }));
    if (latest.current !== weekOffset) {
      return;
    }
    setLoaded((previous) => {
      if (data) {
        return { weekOffset, status: 'ready', data };
      }
      return previous.weekOffset === weekOffset && previous.status === 'ready'
        ? previous
        : { weekOffset, status: 'error', data: null };
    });
  }, [weekOffset]);

  useEffect(() => {
    latest.current = weekOffset;
    (async () => {
      await fetchWeek();
    })();
  }, [weekOffset, fetchWeek]);

  const retry = useCallback(() => {
    setLoaded({ weekOffset, status: 'loading', data: null });
    fetchWeek();
  }, [weekOffset, fetchWeek]);

  const current: Loaded = loaded.weekOffset === weekOffset ? loaded : { weekOffset, status: 'loading', data: null };
  return { status: current.status, data: current.data, refresh: fetchWeek, retry };
}
