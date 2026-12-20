import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '@/ui/theme';

export function Screen({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.screen, style]}>{children}</View>
    </SafeAreaView>
  );
}

export function BackButton() {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="뒤로" onPress={() => router.back()} style={styles.back}>
      <Ionicons name="chevron-back" size={26} color={colors.text} />
    </Pressable>
  );
}

export function Title({ children, center }: { children: ReactNode; center?: boolean }) {
  return (
    <Text accessibilityRole="header" style={[styles.title, center && { textAlign: 'center' }]}>
      {children}
    </Text>
  );
}

export function Body({ children }: { children: ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <View accessibilityRole="alert" style={styles.errorRow}>
      <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
      <Text style={styles.errorText}>{children}</Text>
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  /** 글을 여러 칸 쓰는 화면의 아래 버튼. 조금 낮다(5일차 폰 확인 뒤 사람 결정). */
  compact?: boolean;
};

export function PrimaryButton({ label, onPress, disabled, busy, compact }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={[styles.primary, compact && styles.compact, (disabled || busy) && styles.dimmed]}
    >
      {busy ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text style={[styles.primaryLabel, compact && styles.compactLabel]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, disabled }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.secondary, disabled && styles.dimmed]}
    >
      <Text style={styles.secondaryLabel}>{label}</Text>
    </Pressable>
  );
}

export function TextButton({ label, onPress }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.textButton}>
      <Text style={styles.textButtonLabel}>{label}</Text>
    </Pressable>
  );
}

export function Spacer() {
  return <View style={{ flexGrow: 1 }} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16, gap: 28 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, lineHeight: 35, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, lineHeight: 24, color: colors.subtext },
  errorRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  errorText: { flex: 1, fontSize: 14, lineHeight: 21, color: colors.error },
  primary: {
    height: 56,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  compact: { height: 46, borderRadius: 12 },
  // 낮은 버튼에서 글자가 아래로 치우쳐 보였다(5일차 폰 확인). 안드로이드 글꼴 위 여백을 빼고, 줄 높이는 주지 않는다.
  // 줄 높이를 주면 아이폰에서 남는 공간이 글자 위에 붙어 글자가 내려갈 수 있다(두 번째 폰 확인에서도 어긋났다)
  compactLabel: { fontSize: 16, includeFontPadding: false, textAlignVertical: 'center' },
  secondary: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: { color: colors.text, fontSize: 16, fontWeight: '500' },
  textButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  textButtonLabel: { color: colors.subtext, fontSize: 15, textDecorationLine: 'underline' },
  dimmed: { opacity: 0.5 },
});
