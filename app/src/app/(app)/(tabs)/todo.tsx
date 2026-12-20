import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { todoErrors } from '@/api/errors';
import { useSession } from '@/session/SessionProvider';
import { subLine } from '@/todo/describe';
import { UnlinkedDialog } from '@/todo/TodoForm';
import type { Todo, TodoKind } from '@/todo/types';
import { useTodos } from '@/todo/useTodos';
import { ErrorText, PrimaryButton, SecondaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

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

  // 탭을 열 때마다 다시 받는다(결정 10)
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
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          할 일
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="할 일 추가" onPress={add} style={styles.plus}>
          <Ionicons name="add" size={28} color={colors.accent} />
        </Pressable>
      </View>
      <View accessibilityRole="tablist" style={styles.segment}>
        <TabButton label="내 할 일" on={tab === 'PERSONAL'} onPress={() => setTab('PERSONAL')} />
        <TabButton label="우리 할 일" on={tab === 'COUPLE'} onPress={() => setTab('COUPLE')} />
      </View>

      {tab === 'COUPLE' && solo ? (
        <Center
          title="연인과 연결하면 쓸 수 있어요"
          sub={'우리 할 일은 둘이 함께 보고\n누구나 완료할 수 있어요'}
          action={<PrimaryButton label="연인 초대하기" onPress={() => router.push('/invite')} />}
        />
      ) : todos.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.sub}>불러오는 중이에요</Text>
        </View>
      ) : todos.status === 'error' ? (
        <Center
          title="할 일을 불러오지 못했어요"
          sub="인터넷 연결을 확인하고 다시 시도해 주세요"
          action={<SecondaryButton label="다시 시도" onPress={retry} />}
        />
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
      <UnlinkedDialog visible={unlinked} />
    </SafeAreaView>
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
        <Center
          title={kind === 'COUPLE' ? '아직 우리 할 일이 없어요' : '아직 할 일이 없어요'}
          sub={
            kind === 'COUPLE'
              ? '둘이 함께 보고 누구나 완료할 수 있어요'
              : partner
                ? `나만 보는 할 일이에요. ${partner}에게는 보이지 않아요`
                : '나만 보는 할 일이에요'
          }
          action={<PrimaryButton label="할 일 추가하기" onPress={onAdd} />}
        />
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
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionLabel}>
        {label}
      </Text>
      <View style={styles.card}>
        {todos.map((todo, index) => (
          <TodoRow key={todo.id} todo={todo} last={index === todos.length - 1} busy={busyId === todo.id} onToggle={() => onToggle(todo)} />
        ))}
      </View>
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
        style={[styles.check, done && styles.checkOn, busy && { opacity: 0.5 }]}
      >
        {done ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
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

function TabButton({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.segmentItem, on && styles.segmentOn]}
    >
      <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{label}</Text>
    </Pressable>
  );
}

function Center({ title, sub, action }: { title: string; sub: string; action?: ReactNode }) {
  return (
    <View style={styles.center}>
      <Text style={styles.bigText}>{title}</Text>
      <Text style={styles.sub}>{sub}</Text>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.backgroundMuted },
  header: {
    paddingLeft: 20,
    paddingRight: 10,
    paddingTop: 12,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  plus: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  segment: { marginHorizontal: 20, padding: 4, borderRadius: 13, backgroundColor: '#ECEEF0', flexDirection: 'row', gap: 4 },
  segmentItem: { flex: 1, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentOn: {
    backgroundColor: colors.background,
    shadowColor: '#000000',
    shadowOpacity: 0.15,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  segmentText: { fontSize: 15, color: colors.subtext },
  segmentTextOn: { fontWeight: '700', color: colors.text },
  list: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 24, gap: 18 },
  section: { gap: 10 },
  sectionLabel: { paddingHorizontal: 6, fontSize: 13, fontWeight: '700', color: colors.subtext },
  card: { borderRadius: 16, backgroundColor: colors.background, overflow: 'hidden' },
  row: { minHeight: 60, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: '#F1F3F4' },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { borderColor: colors.accent, backgroundColor: colors.accent },
  rowBody: { flex: 1, paddingVertical: 10, gap: 2 },
  rowTitle: { fontSize: 16, color: colors.text },
  // 완료한 일은 회색 취소선(결정 2). 꺼진 글자가 아니라 읽을 수 있어야 해서 대비 4.5:1 이상인 회색을 쓴다
  rowTitleDone: { color: colors.mutedText, textDecorationLine: 'line-through' },
  rowSub: { fontSize: 13, color: colors.subtext },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 28, paddingBottom: 60 },
  bigText: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'center' },
  sub: { fontSize: 14, lineHeight: 22, color: colors.subtext, textAlign: 'center' },
  action: { marginTop: 12, width: 220 },
});
