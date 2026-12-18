import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CenterDialog } from '@/schedule/ui';
import { BackButton, ErrorText, SecondaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

/** 설정 화면들의 틀(설정 스토리보드). 위에 뒤로 버튼과 제목, 아래에 버튼 자리. 키보드가 올라오면 버튼이 키보드 위로 온다(P02-Keyboard). */
export function SettingsScreen({ title, children, footer }: { title: string; children?: ReactNode; footer?: ReactNode }) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <BackButton />
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** 흰 상자에 묶인 줄들. 아래에 설명을 붙일 수 있다. */
export function Group({ children, caption }: { children: ReactNode; caption?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.group}>{children}</View>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

/** 설정 목록의 한 줄. onPress가 없으면 누를 수 없는 줄(계정 연결 "곧 열려요"). */
export function Row({
  label,
  value,
  onPress,
  danger,
  last,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  last?: boolean;
}) {
  const disabled = !onPress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.row, !last && styles.rowDivider]}
    >
      <Text style={[styles.rowLabel, danger && { color: colors.error }, disabled && { color: colors.disabled }]}>
        {label}
      </Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      {disabled ? null : <Ionicons name="chevron-forward" size={18} color={colors.subtext} />}
    </Pressable>
  );
}

/** 해제·탈퇴 안내의 점 목록. */
export function Bullets({ items }: { items: string[] }) {
  return (
    <View style={styles.bullets}>
      {items.map((item) => (
        <View key={item} style={styles.bulletRow}>
          <View style={styles.dot} />
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

/** 빨간 버튼. 해제·탈퇴처럼 되돌리기 어려운 일에 쓴다. */
export function DangerButton({
  label,
  onPress,
  busy,
  compact,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  /** 창 안에서 취소 버튼과 높이를 맞춘다 */
  compact?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={[styles.danger, compact && { height: 52 }, busy && { opacity: 0.5 }]}
    >
      <Text style={styles.dangerLabel}>{label}</Text>
    </Pressable>
  );
}

/** 한 번 더 묻는 창(설정 스토리보드 결정 6). 바깥을 눌러도 닫히지 않는다. */
export function ConfirmDialog({
  visible,
  title,
  body,
  confirmLabel,
  error,
  busy,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  error: string | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <CenterDialog visible={visible}>
      <Text style={styles.dialogTitle}>{title}</Text>
      <Text style={styles.dialogBody}>{body}</Text>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <View style={styles.dialogButtons}>
        <View style={{ flex: 1 }}>
          <SecondaryButton label="취소" onPress={onCancel} disabled={busy} />
        </View>
        <View style={{ flex: 1 }}>
          <DangerButton label={confirmLabel} onPress={onConfirm} busy={busy} compact />
        </View>
      </View>
    </CenterDialog>
  );
}

export const settingsStyles = StyleSheet.create({
  heading: { marginTop: 8, fontSize: 22, lineHeight: 31, fontWeight: '700', color: colors.text },
  note: { paddingHorizontal: 6, fontSize: 13, lineHeight: 20, color: colors.subtext },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.backgroundMuted },
  header: { height: 56, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, gap: 20 },
  footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16 },
  group: { borderRadius: 16, backgroundColor: colors.background, overflow: 'hidden' },
  caption: { paddingHorizontal: 6, fontSize: 13, lineHeight: 20, color: colors.subtext },
  row: { minHeight: 56, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: '#F1F3F4' },
  rowLabel: { flex: 1, fontSize: 16, color: colors.text },
  rowValue: { fontSize: 15, color: colors.subtext },
  bullets: { gap: 12, padding: 18, borderRadius: 16, backgroundColor: colors.background },
  bulletRow: { flexDirection: 'row', gap: 10 },
  dot: { width: 6, height: 6, marginTop: 10, borderRadius: 3, backgroundColor: colors.subtext },
  bulletText: { flex: 1, fontSize: 15, lineHeight: 24, color: colors.text },
  danger: { height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.error },
  dangerLabel: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  dialogTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  dialogBody: { fontSize: 15, lineHeight: 24, color: colors.subtext },
  dialogButtons: { marginTop: 8, flexDirection: 'row', gap: 10 },
});
