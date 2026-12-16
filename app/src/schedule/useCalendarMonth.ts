import { useCallback, useEffect, useRef, useState } from 'react';

import { api, orNoResponse } from '@/api/client';
import { deviceTimezone } from '@/format';
import type { CalendarMonth } from '@/schedule/types';

type Loaded =
  | { month: string; status: 'loading'; data: null }
  | { month: string; status: 'error'; data: null }
  | { month: string; status: 'ready'; data: CalendarMonth };

/** 한 달 캘린더를 기기 시간대로 불러온다(일정 AC-7, 12). */
export function useCalendarMonth(month: string) {
  const [loaded, setLoaded] = useState<Loaded>({ month, status: 'loading', data: null });
  const latest = useRef(month);

  const fetchMonth = useCallback(async () => {
    const { data } = await orNoResponse(
      api.GET('/calendar', { params: { query: { month, timezone: deviceTimezone() } } }),
    );
    // 그 사이 다른 달로 넘겼으면 버린다
    if (latest.current !== month) {
      return;
    }
    setLoaded((previous) => {
      if (data) {
        return { month, status: 'ready', data };
      }
      // 돌아올 때 조용히 다시 불러오다 실패하면 보이던 내용을 그대로 둔다
      return previous.month === month && previous.status === 'ready' ? previous : { month, status: 'error', data: null };
    });
  }, [month]);

  useEffect(() => {
    latest.current = month;
    (async () => {
      await fetchMonth();
    })();
  }, [month, fetchMonth]);

  /** 다른 화면에서 돌아올 때 조용히 다시 불러온다. 지금 보이는 내용은 그대로 둔다. */
  const refresh = fetchMonth;

  /** 불러오지 못했을 때 "다시 시도". */
  const retry = useCallback(() => {
    setLoaded({ month, status: 'loading', data: null });
    fetchMonth();
  }, [month, fetchMonth]);

  // 달을 넘긴 직후에는 새 달을 받기 전까지 불러오는 중이다
  const current: Loaded = loaded.month === month ? loaded : { month, status: 'loading', data: null };
  return { status: current.status, data: current.data, refresh, retry };
}
