import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { shortDate } from '@/schedule/dates';
import { CenterDialog } from '@/schedule/ui';
import { useSession } from '@/session/SessionProvider';
import { DueDateSheet } from '@/todo/DueDateSheet';
import type { TodoKind } from '@/todo/types';
import { Body, ErrorText, Field, Footer, Heading, LineInput, PickerField, PrimaryButton, Screen, TopBar } from '@/ui/components';
import { Text } from '@/ui/text';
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
    <Screen>
      <TopBar title={heading} left={closeIcon} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Field label="제목" count={`${length(values.title)}/50`} error={errors.title}>
            <LineInput
              accessibilityLabel="제목"
              value={values.title}
              onChangeText={(title) => set({ title })}
              placeholder="예: 여행 숙소 예약"
              autoFocus={!requireChange}
              returnKeyType="done"
              invalid={Boolean(errors.title)}
            />
          </Field>

          <View style={{ gap: 6 }}>
            <Body size={13}>누구의 할 일</Body>
            {fixedKind ? (
              <Text style={styles.fixed}>{fixedKind}</Text>
            ) : (
              <View accessibilityRole="radiogroup" accessibilityLabel="누구의 할 일" style={styles.kinds}>
                <KindOption label="내 할 일" desc="나만 봐요" on={values.kind === 'PERSONAL'} onPress={() => set({ kind: 'PERSONAL' })} />
                <KindOption label="우리 할 일" desc="둘이 함께 봐요" on={values.kind === 'COUPLE'} onPress={() => set({ kind: 'COUPLE' })} />
              </View>
            )}
          </View>

          <PickerField
            label="마감일"
            value={values.dueDate ? shortDate(values.dueDate) : '없음'}
            muted={!values.dueDate}
            action={values.dueDate ? '바꾸기' : '정하기'}
            onPress={() => setPicking(true)}
          />

          {errors.general ? <ErrorText>{errors.general}</ErrorText> : null}
        </ScrollView>
        <Footer>
          <PrimaryButton label="저장" disabled={!canSave} busy={busy} onPress={() => onSubmit(values)} />
          {footer}
        </Footer>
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
    </Screen>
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
      <Body size={13}>{desc}</Body>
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
      <Heading center size={19}>
        이미 연결이 해제됐어요
      </Heading>
      <Body center>우리 할 일은 연인과 다시 연결하면 볼 수 있어요</Body>
      <View style={{ marginTop: 8 }}>
        <PrimaryButton label="확인" height={50} onPress={leave} />
      </View>
    </CenterDialog>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20, gap: 28 },
  fixed: { fontSize: 16, lineHeight: 26, color: colors.text },
  kinds: { flexDirection: 'row', gap: 10 },
  kind: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.wall,
    backgroundColor: colors.wall,
  },
  kindOn: { borderColor: colors.accent, backgroundColor: colors.background },
  kindLabel: { fontSize: 16, lineHeight: 24, color: colors.text },
});
