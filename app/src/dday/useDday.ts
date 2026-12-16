import { useCallback, useEffect, useState } from 'react';

import { api, orNoResponse } from '@/api/client';
import { startedOnError } from '@/api/errors';
import type { Dday } from '@/dday/types';

type Loaded = { status: 'loading'; data: null } | { status: 'error'; data: null } | { status: 'ready'; data: Dday };

/**
 * D-day (D-day AC-2~7, 10). 며칠째인지와 기념일은 서버가 커플 시간대로 계산해서 준다. 앱은 그대로 보여 준다.
 */
export function useDday() {
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading', data: null });

  const fetchDday = useCallback(async () => {
    const { data } = await orNoResponse(api.GET('/dday'));
    // 돌아올 때 조용히 다시 불러오다 실패하면 보이던 내용을 그대로 둔다
    setLoaded((previous) =>
      data ? { status: 'ready', data } : previous.status === 'ready' ? previous : { status: 'error', data: null },
    );
  }, []);

  useEffect(() => {
    (async () => {
      await fetchDday();
    })();
  }, [fetchDday]);

  const retry = useCallback(() => {
    setLoaded({ status: 'loading', data: null });
    fetchDday();
  }, [fetchDday]);

  /** 사귄 날을 정하거나 바꾼다(D-day AC-1, 8, 9). 실패하면 보여 줄 문구를 돌려준다. */
  const saveStartedOn = useCallback(async (startedOn: string): Promise<string | null> => {
    const { data, error } = await orNoResponse(api.PUT('/couple/started-on', { body: { startedOn } }));
    if (data) {
      setLoaded({ status: 'ready', data });
      return null;
    }
    return startedOnError(error);
  }, []);

  return { status: loaded.status, data: loaded.data, refresh: fetchDday, retry, saveStartedOn };
}
