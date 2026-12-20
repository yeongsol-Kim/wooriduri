import { useCallback, useState } from 'react';

import { api, orNoResponse } from '@/api/client';
import { errorCode, type ErrorCode } from '@/api/errors';
import type { Todo } from '@/todo/types';

type Todos = { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: Todo[] };

/**
 * 할 일 목록(할 일 AC-1, 2, 8). 내 할 일과 지금 커플의 우리 할 일이 서버가 정한 순서로 온다.
 * 탭을 열 때마다 다시 받는다(스토리보드 결정 10). 실패하면 보이던 목록을 그대로 둔다.
 */
export function useTodos() {
  const [todos, setTodos] = useState<Todos>({ status: 'loading' });

  const refresh = useCallback(async () => {
    const { data } = await orNoResponse(api.GET('/todos'));
    if (data) {
      setTodos({ status: 'ready', items: data });
    } else {
      setTodos((previous) => (previous.status === 'ready' ? previous : { status: 'error' }));
    }
  }, []);

  const retry = useCallback(() => {
    setTodos({ status: 'loading' });
    refresh();
  }, [refresh]);

  /** 동그라미를 누르면 완료, 다시 누르면 미완료(할 일 AC-5, 6). 확인을 묻지 않는다(결정 2). 순서는 다시 받아서 서버 것을 쓴다. */
  const toggle = useCallback(
    async (todo: Todo): Promise<{ ok: true } | { ok: false; error: unknown; code: ErrorCode | undefined }> => {
      const path = { params: { path: { todoId: todo.id } } };
      const { data, error } = await orNoResponse(
        todo.doneAt ? api.DELETE('/todos/{todoId}/completion', path) : api.PUT('/todos/{todoId}/completion', path),
      );
      if (data) {
        // 서버가 준 한 줄로 먼저 바꿔 두고, 순서는 목록을 다시 받아 맞춘다
        setTodos((previous) =>
          previous.status === 'ready'
            ? { status: 'ready', items: previous.items.map((item) => (item.id === data.id ? data : item)) }
            : previous,
        );
        await refresh();
        return { ok: true };
      }
      await refresh();
      return { ok: false, error, code: errorCode(error) };
    },
    [refresh],
  );

  return { todos, refresh, retry, toggle };
}
