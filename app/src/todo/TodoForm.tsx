import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { shortDate } from '@/schedule/dates';
import { CenterDialog } from '@/schedule/ui';
import { useSession } from '@/session/SessionProvider';
import { DueDateSheet } from '@/todo/DueDateSheet';
import type { TodoKind } from '@/todo/types';
import { ErrorText, PrimaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

export type TodoValues = { title: string; kind: TodoKind; dueDate: string | null };
export type TodoErrors = { title: string | null; general: string | null };
export const noTodoErrors: TodoErrors = { title: null, general: null };

/** 제목 칸 옆 글자 수. 이모지도 한 글자로 센다(서버와 같은 기준). 길이 검사는 서버가 한다. */
const length = (text: string) => Array.from(text).length;

/**
 * D-06 할 일 등록·수정 화면(할 일 AC-1~4, 9, 스토리보드 D06-*).
 * 종류는 새로 만들 때만 고른다. 수정 화면과 커플이 아닐 때는 글자로만 보여 준다(fixedKind).
 */
export function TodoForm({
  heading,
  closeIcon,
  initial,
  fixedKind,
  requireChange,
  errors,
  busy,
  onSubmit,
  footer,
}: {
  heading: string;
  closeIcon: 'close' | 'back';
  initial: TodoValues;
  /** 종류를 고를 수 없을 때 보여 줄 글자. 예: "내 할 일 · 나만 봐요" */
  fixedKind: string | null;
  /** 수정 화면. 바꾼 것이 없으면 저장을 끈다 */
  requireChange: boolean;
  errors: TodoErrors;
  busy: boolean;
  onSubmit: (values: TodoValues) => void;
  footer?: ReactNode;
}) {
  const [values, setValues] = useState(initial);
  const [picking, setPicking] = useState(false);
  const set = (patch: Partial<TodoValues>) => setValues((current) => ({ ...current, ...patch }));

  const changed = values.title !== initial.title || values.dueDate !== initial.dueDate;
  const canSave = values.title.length > 0 && (!requireChange || changed);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeIcon === 'close' ? '닫기' : '뒤로'}
          onPress={() => router.back()}
          style={styles.icon}
        >
          <Ionicons name={closeIcon === 'close' ? 'close' : 'chevron-back'} size={24} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>
          {heading}
        </Text>
      </View>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.field}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>제목</Text>
              <Text style={styles.count}>{length(values.title)}/50</Text>
            </View>
            <TextInput
              accessibilityLabel="제목"
              value={values.title}
              onChangeText={(title) => set({ title })}
              placeholder="예: 여행 숙소 예약"
              placeholderTextColor="#80868B"
              autoFocus={!requireChange}
              returnKeyType="done"
              style={[styles.input, errors.title ? styles.inputError : null]}
            />
            {errors.title ? <ErrorText>{errors.title}</ErrorText> : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>누구의 할 일</Text>
            {fixedKind ? (
              <Text style={styles.fixed}>{fixedKind}</Text>
            ) : (
              <View accessibilityRole="radiogroup" accessibilityLabel="누구의 할 일" style={styles.kinds}>
                <KindOption label="내 할 일" desc="나만 봐요" on={values.kind === 'PERSONAL'} onPress={() => set({ kind: 'PERSONAL' })} />
                <KindOption label="우리 할 일" desc="둘이 함께 봐요" on={values.kind === 'COUPLE'} onPress={() => set({ kind: 'COUPLE' })} />
              </View>
            )}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>마감일</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`마감일 ${values.dueDate ? shortDate(values.dueDate) : '없음'}`}
              onPress={() => setPicking(true)}
              style={styles.due}
            >
              <Text style={[styles.dueText, !values.dueDate && styles.dueEmpty]}>
                {values.dueDate ? shortDate(values.dueDate) : '없음'}
              </Text>
              <Text style={styles.dueAction}>{values.dueDate ? '바꾸기' : '정하기'}</Text>
            </Pressable>
          </View>

          {errors.general ? <ErrorText>{errors.general}</ErrorText> : null}
        </ScrollView>
        <View style={styles.footer}>
          <PrimaryButton label="저장" disabled={!canSave} busy={busy} onPress={() => onSubmit(values)} />
          {footer}
        </View>
      </KeyboardAvoidingView>

      <DueDateSheet
        visible={picking}
        value={values.dueDate}
        onClose={() => setPicking(false)}
        onPick={(dueDate) => {
          set({ dueDate });
          setPicking(false);
        }}
      />
    </SafeAreaView>
  );
}

function KindOption({ label, desc, on, onPress }: { label: string; desc: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${label}, ${desc}`}
      onPress={onPress}
      style={[styles.kind, on && styles.kindOn]}
    >
      <Text style={styles.kindLabel}>{label}</Text>
      <Text style={styles.kindDesc}>{desc}</Text>
    </Pressable>
  );
}

/**
 * 그 사이 커플 연결이 해제돼 우리 할 일을 만들거나 고칠 수 없을 때(COUPLE_REQUIRED, 403).
 * 확인을 누르면 커플 연결 화면으로 간다(설정의 연결 해제와 같다).
 */
export function UnlinkedDialog({ visible }: { visible: boolean }) {
  const { reloadMe } = useSession();
  const leave = async () => {
    await reloadMe();
    router.dismissAll();
    router.replace('/connect');
  };
  return (
    <CenterDialog visible={visible}>
      <Text accessibilityRole="header" style={styles.dialogTitle}>
        이미 연결이 해제됐어요
      </Text>
      <Text style={styles.dialogBody}>우리 할 일은 연인과 다시 연결하면 볼 수 있어요</Text>
      <View style={{ marginTop: 8 }}>
        <PrimaryButton label="확인" onPress={leave} />
      </View>
    </CenterDialog>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.backgroundMuted },
  flex: { flex: 1 },
  bar: { paddingHorizontal: 10, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  body: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, gap: 18 },
  field: { gap: 8 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 13, fontWeight: '700', color: colors.text },
  count: { fontSize: 13, color: colors.subtext },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.background,
    fontSize: 16,
    color: colors.text,
  },
  inputError: { borderColor: colors.error },
  fixed: { fontSize: 15, color: colors.text },
  kinds: { flexDirection: 'row', gap: 10 },
  kind: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    gap: 2,
  },
  kindOn: { borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  kindLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  kindDesc: { fontSize: 12, color: colors.subtext },
  due: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dueText: { fontSize: 15, color: colors.text },
  dueEmpty: { color: '#80868B' },
  dueAction: { fontSize: 14, fontWeight: '700', color: colors.accent },
  footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16, gap: 10 },
  dialogTitle: { fontSize: 19, fontWeight: '700', color: colors.text },
  dialogBody: { fontSize: 15, lineHeight: 24, color: colors.subtext },
});
