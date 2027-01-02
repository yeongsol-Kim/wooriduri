import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Image, type ImageSourcePropType, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CenterDialog } from '@/schedule/ui';
import { Body, ButtonRow, DangerButton, ErrorText, Footer, Heading, Screen, SecondaryButton, TopBar } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors } from '@/ui/theme';
import { BarWall } from '@/ui/Wall';

/**
 * 설정 화면들의 틀(설정 스토리보드). 위에 뒤로 버튼과 제목, 아래에 버튼 자리. 키보드가 올라오면 버튼이 키보드 위로 온다(P02-Keyboard).
 * wall을 주면 제목 줄 아래까지 벽이 이어지고 그 위에 그림을 놓는다.
 */
export function SettingsScreen({
  title,
  wall,
  children,
  footer,
}: {
  title: string;
  wall?: { height: number; picture: ReactNode };
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Screen edges={wall ? ['bottom'] : undefined}>
      {wall ? (
        <BarWall title={title} height={wall.height}>
          {wall.picture}
        </BarWall>
      ) : (
        <TopBar title={title} />
      )}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer ? <Footer>{footer}</Footer> : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** 한 상자에 묶인 줄들. 아래에 설명을 붙일 수 있다. */
export function Group({ children, caption }: { children: ReactNode; caption?: string }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.group}>{children}</View>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

/** 설정 목록의 한 줄. */
export function Row({
  label,
  value,
  picture,
  accessibilityLabel,
  onPress,
  danger,
  last,
}: {
  label: string;
  value?: string;
  /** 이름 앞의 작은 그림(내 캐릭터) */
  picture?: ImageSourcePropType;
  accessibilityLabel?: string;
  onPress: () => void;
  danger?: boolean;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.rowDivider, pressed && { opacity: 0.6 }]}
    >
      {picture ? <Image source={picture} style={styles.picture} /> : null}
      <Text style={[styles.rowLabel, danger && { color: colors.error }]}>{label}</Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      <Ionicons name="chevron-forward" size={16} color={colors.subtext} />
    </Pressable>
  );
}

/** 해제·탈퇴 안내의 점 목록. */
export function Bullets({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 14 }}>
      {items.map((item) => (
        <View key={item} style={styles.bulletRow}>
          <View style={styles.dot} />
          <Text style={styles.bulletText}>{item}</Text>
        </View>
      ))}
    </View>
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
      <Heading center size={19}>
        {title}
      </Heading>
      <Body center>{body}</Body>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <View style={{ marginTop: 8 }}>
        <ButtonRow>
          <SecondaryButton label="취소" height={50} onPress={onCancel} disabled={busy} />
          <DangerButton label={confirmLabel} height={50} onPress={onConfirm} busy={busy} />
        </ButtonRow>
      </View>
    </CenterDialog>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 14, paddingBottom: 20, gap: 22 },
  group: { borderRadius: 20, backgroundColor: colors.soft, overflow: 'hidden' },
  caption: { paddingHorizontal: 6, fontSize: 13, lineHeight: 21, color: colors.subtext },
  row: { minHeight: 56, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.shelf },
  picture: { width: 32, height: 42, marginVertical: 8, marginRight: 4 },
  rowLabel: { flex: 1, fontSize: 16, lineHeight: 24, color: colors.text },
  rowValue: { flexShrink: 1, fontSize: 14, lineHeight: 21, color: colors.subtext },
  bulletRow: { flexDirection: 'row', gap: 12 },
  dot: { width: 6, height: 6, marginTop: 9, backgroundColor: colors.accent },
  bulletText: { flex: 1, fontSize: 15, lineHeight: 25, color: colors.text },
});
