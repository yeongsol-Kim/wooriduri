import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, orNoResponse } from '@/api/client';
import { errorCode, todoErrors } from '@/api/errors';
import { withParticle } from '@/format';
import { useSession } from '@/session/SessionProvider';
import { ConfirmDialog } from '@/settings/ui';
import { noTodoErrors, type TodoErrors, TodoForm, UnlinkedDialog } from '@/todo/TodoForm';
import type { Todo } from '@/todo/types';
import { BackButton, SecondaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

type State = { status: 'loading' } | { status: 'error' } | { status: 'gone' } | { status: 'ready'; todo: Todo };

/**
 * D-06 할 일 수정·지우기(할 일 AC-9, 10, 스토리보드 D06-Edit, Delete, Gone).
 * 계약에 할 일 하나를 읽는 API가 없어서 목록에서 찾는다. 목록에 없으면 이미 지워진 할 일이다.
 */
export default function EditTodoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me } = useSession();
  const partner = me?.couple?.partner.nickname ?? null;
  const [state, setState] = useState<State>({ status: 'loading' });
  const [errors, setErrors] = useState<TodoErrors>(noTodoErrors);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [unlinked, setUnlinked] = useState(false);

  const load = useCallback(async () => {
    const { data } = await orNoResponse(api.GET('/todos'));
    if (!data) {
      setState({ status: 'error' });
      return;
    }
    const todo = data.find((item) => item.id === Number(id));
    setState(todo ? { status: 'ready', todo } : { status: 'gone' });
  }, [id]);

  useEffect(() => {
    (async () => {
      await load();
    })();
  }, [load]);

  /** 404면 지워진 화면, 403·COUPLE_REQUIRED면 연결 해제 안내. 처리했으면 true. */
  const handled = (error: unknown) => {
    const code = errorCode(error);
    if (code === 'NOT_FOUND') {
      setConfirming(false);
      setState({ status: 'gone' });
      return true;
    }
    if (code === 'FORBIDDEN' || code === 'COUPLE_REQUIRED') {
      setConfirming(false);
      setUnlinked(true);
      return true;
    }
    return false;
  };

  if (state.status === 'gone') {
    return <GoneTodo partner={partner} />;
  }
  if (state.status !== 'ready') {
    return (
      <SafeAreaView style={styles.safe}>
        <EditBar />
        <View style={styles.center}>
          {state.status === 'loading' ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            <>
              <Text style={styles.title}>할 일을 불러오지 못했어요</Text>
              <Text style={styles.body}>인터넷 연결을 확인하고 다시 시도해 주세요</Text>
              <View style={styles.button}>
                <SecondaryButton label="다시 시도" onPress={load} />
              </View>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const { todo } = state;
  const couple = todo.kind === 'COUPLE';

  const submit = async (values: { title: string; dueDate: string | null }) => {
    setBusy(true);
    setErrors(noTodoErrors);
    const { data, error } = await orNoResponse(
      api.PATCH('/todos/{todoId}', {
        params: { path: { todoId: todo.id } },
        body: { title: values.title, dueDate: values.dueDate },
      }),
    );
    setBusy(false);
    if (data) {
      router.back();
    } else if (!handled(error)) {
      setErrors(todoErrors(error));
    }
  };

  const remove = async () => {
    setBusy(true);
    setDeleteError(null);
    const { response, error } = await orNoResponse(
      api.DELETE('/todos/{todoId}', { params: { path: { todoId: todo.id } } }),
    );
    setBusy(false);
    if (response?.ok) {
      setConfirming(false);
      router.back();
    } else if (!handled(error)) {
      setDeleteError(todoErrors(error).general);
    }
  };

  return (
    <>
      <TodoForm
        heading="할 일 수정"
        closeIcon="back"
        initial={{ title: todo.title, kind: todo.kind, dueDate: todo.dueDate }}
        fixedKind={couple ? `우리 할 일 · ${withParticle(todo.owner.nickname, '이', '가')} 만들었어요` : '내 할 일 · 나만 봐요'}
        requireChange
        errors={errors}
        busy={busy && !confirming}
        onSubmit={submit}
        footer={
          <Pressable accessibilityRole="button" onPress={() => setConfirming(true)} style={styles.delete}>
            <Text style={styles.deleteLabel}>지우기</Text>
          </Pressable>
        }
      />
      <ConfirmDialog
        visible={confirming}
        title="할 일을 지울까요?"
        body={couple && partner ? `우리 할 일이라 ${partner}의 목록에서도 사라져요` : '지운 할 일은 되돌릴 수 없어요'}
        confirmLabel="지우기"
        error={deleteError}
        busy={busy}
        onCancel={() => {
          setConfirming(false);
          setDeleteError(null);
        }}
        onConfirm={remove}
      />
      <UnlinkedDialog visible={unlinked} />
    </>
  );
}

function EditBar() {
  return (
    <View style={styles.top}>
      <BackButton />
      <Text accessibilityRole="header" style={styles.heading}>
        할 일 수정
      </Text>
    </View>
  );
}

/** 이미 지워진 할 일(스토리보드 D06-Gone). 상대가 먼저 지웠거나 다른 기기에서 지웠을 때. */
function GoneTodo({ partner }: { partner: string | null }) {
  return (
    <SafeAreaView style={styles.safe}>
      <EditBar />
      <View style={styles.center}>
        <Text accessibilityRole="header" style={styles.title}>
          이미 지워진 할 일이에요
        </Text>
        <Text style={styles.body}>
          {partner ? `${withParticle(partner, '이', '가')} 먼저 지웠을 수 있어요` : '다른 기기에서 먼저 지웠을 수 있어요'}
        </Text>
        <View style={styles.button}>
          <SecondaryButton label="목록으로" onPress={() => router.back()} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.backgroundMuted },
  top: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24, paddingBottom: 84 },
  title: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'center' },
  body: { fontSize: 14, lineHeight: 22, color: colors.subtext, textAlign: 'center' },
  button: { marginTop: 12, width: 220 },
  delete: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteLabel: { fontSize: 16, fontWeight: '700', color: colors.error },
});
