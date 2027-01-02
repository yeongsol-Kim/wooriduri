import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { todoErrors } from '@/api/errors';
import { useSession } from '@/session/SessionProvider';
import { subLine } from '@/todo/describe';
import { UnlinkedDialog } from '@/todo/TodoForm';
import type { Todo, TodoKind } from '@/todo/types';
import { useTodos } from '@/todo/useTodos';
import { AddButton, CheckMark, CherryNote, ErrorText, PrimaryButton, Screen, Segment } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';
import { RoomHeader } from '@/ui/Wall';

/**
 * T-05 할 일(할 일 AC-1, 2, 4~6, 8, 스토리보드 T05-*).
 * 위쪽 탭으로 내 할 일 / 우리 할 일을 나눈다. 처음엔 내 할 일(결정 1). 순서는 서버가 준 그대로(AC-8).
 */
export default function TodoScreen() {
  const { me } = useSession();
  const { todos, refresh, retry, toggle } = useTodos();
  const [tab, setTab] = useState<TodoKind>('PERSONAL');
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unlinked, setUnlinked] = useState(false);
  const partner = me?.couple?.partner.nickname ?? null;
  const solo = !me?.couple;

  // 화면을 열 때마다 다시 받는다(결정 10)
  useFocusEffect(
    useCallback(() => {
      setError(null);
      refresh();
    }, [refresh]),
  );

  const onToggle = async (todo: Todo) => {
    if (busyId !== null) {
      return;
    }
    setBusyId(todo.id);
    setError(null);
    const result = await toggle(todo);
    setBusyId(null);
    if (result.ok) {
      return;
    }
    if (result.code === 'FORBIDDEN' || result.code === 'COUPLE_REQUIRED') {
      setUnlinked(true);
    } else {
      setError(todoErrors(result.error).general);
    }
  };

  const add = () => router.push({ pathname: '/todos/new', params: { kind: tab } });

  return (
    <Screen edges={[]}>
      <RoomHeader title="할 일" prop="note" />
      <View style={styles.segment}>
        <Segment
          label="할 일 종류"
          role="tab"
          options={[
            { value: 'PERSONAL', label: '내 할 일' },
            { value: 'COUPLE', label: '우리 할 일' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      {tab === 'COUPLE' && solo ? (
        <CherryNote
          mood="sleep"
          title="연인과 연결하면 쓸 수 있어요"
          body={'우리 할 일은 둘이 함께 보고\n누구나 완료할 수 있어요'}
        >
          <PrimaryButton label="연인 초대하기" onPress={() => router.push('/invite')} />
        </CherryNote>
      ) : todos.status === 'loading' ? (
        <CherryNote mood="sleep" body="불러오는 중이에요" />
      ) : todos.status === 'error' ? (
        <CherryNote mood="sad" title="할 일을 불러오지 못했어요" body="인터넷 연결을 확인하고 다시 시도해 주세요">
          <PrimaryButton label="다시 시도" onPress={retry} />
        </CherryNote>
      ) : (
        <TodoList
          items={todos.items.filter((todo) => todo.kind === tab)}
          kind={tab}
          partner={partner}
          busyId={busyId}
          error={error}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            setError(null);
            await refresh();
            setRefreshing(false);
          }}
          onToggle={onToggle}
          onAdd={add}
        />
      )}
      {/* 우리 할 일은 커플이어야 적을 수 있다. 혼자일 때는 초대 버튼만 둔다 */}
      {tab === 'COUPLE' && solo ? null : <AddButton label="할 일 추가" onPress={add} />}
      <UnlinkedDialog visible={unlinked} />
    </Screen>
  );
}

function TodoList({
  items,
  kind,
  partner,
  busyId,
  error,
  refreshing,
  onRefresh,
  onToggle,
  onAdd,
}: {
  items: Todo[];
  kind: TodoKind;
  partner: string | null;
  busyId: number | null;
  error: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onToggle: (todo: Todo) => void;
  onAdd: () => void;
}) {
  // 서버가 미완료 → 완료 순으로 주므로 순서를 바꾸지 않고 둘로 나누기만 한다
  const open = items.filter((todo) => !todo.doneAt);
  const done = items.filter((todo) => todo.doneAt);
  return (
    <ScrollView
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      {error ? <ErrorText>{error}</ErrorText> : null}
      {items.length === 0 ? (
        <CherryNote
          mood="happy"
          title={kind === 'COUPLE' ? '아직 우리 할 일이 없어요' : '아직 할 일이 없어요'}
          body={
            kind === 'COUPLE'
              ? '둘이 함께 보고 누구나 완료할 수 있어요'
              : partner
                ? `나만 보는 할 일이에요. ${partner}에게는 보이지 않아요`
                : '나만 보는 할 일이에요'
          }
        >
          <PrimaryButton label="할 일 추가하기" onPress={onAdd} />
        </CherryNote>
      ) : (
        <>
          {open.length > 0 ? <Section label={`할 일 ${open.length}`} todos={open} busyId={busyId} onToggle={onToggle} /> : null}
          {done.length > 0 ? <Section label={`완료 ${done.length}`} todos={done} busyId={busyId} onToggle={onToggle} /> : null}
        </>
      )}
    </ScrollView>
  );
}

function Section({
  label,
  todos,
  busyId,
  onToggle,
}: {
  label: string;
  todos: Todo[];
  busyId: number | null;
  onToggle: (todo: Todo) => void;
}) {
  return (
    <View style={{ gap: 2 }}>
      <Text accessibilityRole="header" style={styles.sectionLabel}>
        {label}
      </Text>
      {todos.map((todo, index) => (
        <TodoRow key={todo.id} todo={todo} last={index === todos.length - 1} busy={busyId === todo.id} onToggle={() => onToggle(todo)} />
      ))}
    </View>
  );
}

/** 할 일 한 줄. 동그라미는 완료 켜고 끄기, 나머지를 누르면 수정 화면(결정 2, 7). */
function TodoRow({ todo, last, busy, onToggle }: { todo: Todo; last: boolean; busy: boolean; onToggle: () => void }) {
  const done = Boolean(todo.doneAt);
  const sub = subLine(todo);
  return (
    <View style={[styles.row, !last && styles.rowLine]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done, busy }}
        accessibilityLabel={`${todo.title} 완료`}
        hitSlop={10}
        disabled={busy}
        onPress={onToggle}
        style={busy && { opacity: 0.5 }}
      >
        <CheckMark on={done} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="수정 화면을 열어요"
        onPress={() => router.push(`/todos/${todo.id}`)}
        style={({ pressed }) => [styles.rowBody, pressed && { opacity: 0.6 }]}
      >
        <Text style={[styles.rowTitle, done && styles.rowTitleDone]}>{todo.title}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { paddingHorizontal: 24, paddingTop: 18 },
  list: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 18, paddingBottom: 110, gap: 22 },
  sectionLabel: { fontSize: 15, lineHeight: 23, fontFamily: fonts.title, color: colors.subtext },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
  rowBody: { flex: 1, paddingVertical: 8 },
  rowTitle: { fontSize: 16, lineHeight: 23, color: colors.text },
  // 완료한 일은 취소선(결정 2). 꺼진 글자가 아니라 읽을 수 있어야 해서 대비 4.5:1 이상인 색을 쓴다
  rowTitleDone: { color: colors.subtext, textDecorationLine: 'line-through' },
  rowSub: { fontSize: 13, lineHeight: 20, color: colors.subtext },
});
