import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api, orNoResponse } from '@/api/client';
import { errorCode, todoErrors } from '@/api/errors';
import { useSession } from '@/session/SessionProvider';
import { noTodoErrors, type TodoErrors, TodoForm, type TodoValues, UnlinkedDialog } from '@/todo/TodoForm';

/**
 * D-06 새 할 일(할 일 AC-1~4, 13). 종류의 처음 값은 보고 있던 탭(스토리보드 결정 5).
 * 커플이 아니면 내 할 일만 만든다(AC-4). 저장하면 목록으로 돌아간다.
 */
export default function NewTodoScreen() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const { me } = useSession();
  const solo = !me?.couple;
  const [initial] = useState<TodoValues>(() => ({
    title: '',
    kind: !solo && kind === 'COUPLE' ? 'COUPLE' : 'PERSONAL',
    dueDate: null,
  }));
  const [errors, setErrors] = useState<TodoErrors>(noTodoErrors);
  const [busy, setBusy] = useState(false);
  const [unlinked, setUnlinked] = useState(false);

  const submit = async (values: TodoValues) => {
    setBusy(true);
    setErrors(noTodoErrors);
    const { data, error } = await orNoResponse(
      api.POST('/todos', { body: { title: values.title, kind: values.kind, dueDate: values.dueDate } }),
    );
    setBusy(false);
    if (data) {
      router.back();
      return;
    }
    if (values.kind === 'COUPLE' && errorCode(error) === 'COUPLE_REQUIRED') {
      setUnlinked(true);
      return;
    }
    setErrors(todoErrors(error));
  };

  return (
    <>
      <TodoForm
        heading="새 할 일"
        closeIcon="close"
        initial={initial}
        fixedKind={solo ? '내 할 일 · 나만 봐요' : null}
        requireChange={false}
        errors={errors}
        busy={busy}
        onSubmit={submit}
      />
      <UnlinkedDialog visible={unlinked} />
    </>
  );
}
