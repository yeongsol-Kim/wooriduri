import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { type Edge, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cherry } from '@/ui/Cherry';
import { Text, TextInput } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';
import { useKeyboardShown } from '@/ui/useKeyboardShown';

/** 화면 바탕. 맨 위가 벽(Wall)인 화면은 벽이 안전 영역까지 칠하므로 edges에서 top을 뺀다. */
export function Screen({ children, edges }: { children: ReactNode; edges?: Edge[] }) {
  return (
    <SafeAreaView edges={edges} style={styles.screen}>
      {children}
    </SafeAreaView>
  );
}

/** 맨 아래 버튼 자리. 키보드가 올라와 있으면 키보드와 조금 띄운다. */
export function Footer({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const keyboardShown = useKeyboardShown();
  const gap = !keyboardShown && Platform.OS === 'ios' && insets.bottom > 0 ? 0 : 14;
  return <View style={[styles.footer, { paddingBottom: gap }]}>{children}</View>;
}

/** 안쪽 화면의 머리: 왼쪽에 뒤로(닫기), 가운데 제목. */
export function TopBar({ title, left = 'back', right }: { title?: string; left?: 'back' | 'close'; right?: ReactNode }) {
  return (
    <View style={styles.bar}>
      <IconButton
        icon={left === 'close' ? 'close' : 'chevron-back'}
        label={left === 'close' ? '닫기' : '뒤로'}
        onPress={() => router.back()}
      />
      {title ? (
        <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1.4} style={styles.barTitle}>
          {title}
        </Text>
      ) : null}
      {right ?? <View style={styles.icon} />}
    </View>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

export function IconButton({
  icon,
  label,
  size = 24,
  color = colors.text,
  disabled,
  onPress,
}: {
  icon: IconName;
  label: string;
  size?: number;
  color?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.icon}
    >
      <Ionicons name={icon} size={size} color={disabled ? colors.disabled : color} />
    </Pressable>
  );
}

export function Title({ children, center, size = 26 }: { children: ReactNode; center?: boolean; size?: number }) {
  return (
    <Text
      accessibilityRole="header"
      style={[styles.title, { fontSize: size, lineHeight: Math.round(size * 1.35) }, center && styles.center]}
    >
      {children}
    </Text>
  );
}

/** 화면 안의 작은 제목 */
export function Heading({ children, center, size = 16 }: { children: ReactNode; center?: boolean; size?: number }) {
  return (
    <Text
      accessibilityRole="header"
      style={[styles.title, { fontSize: size, lineHeight: Math.round(size * 1.5) }, center && styles.center]}
    >
      {children}
    </Text>
  );
}

export function Body({ children, center, size = 15 }: { children: ReactNode; center?: boolean; size?: number }) {
  return <Text style={[styles.body, { fontSize: size, lineHeight: Math.round(size * 1.6) }, center && styles.center]}>{children}</Text>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <View accessibilityRole="alert" style={styles.errorRow}>
      <Ionicons name="alert-circle-outline" size={18} color={colors.error} style={{ marginTop: 2 }} />
      <Text style={styles.errorText}>{children}</Text>
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  height?: number;
  /** 글자색. 보조 버튼에서 지우기처럼 조심할 일에 쓴다 */
  color?: string;
};

function Button({
  label,
  onPress,
  disabled,
  busy,
  height = 56,
  background,
  color,
}: ButtonProps & { background: string; color: string }) {
  const off = disabled && !busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { height, backgroundColor: off ? colors.buttonOff : background },
        pressed && { opacity: 0.85 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.4}
          style={{ fontSize: height > 50 ? 17 : 15, color: off ? colors.subtext : color }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function PrimaryButton(props: ButtonProps) {
  return <Button {...props} background={colors.accent} color="#FFFFFF" />;
}

export function SecondaryButton(props: ButtonProps) {
  return <Button {...props} background={colors.wall} color={props.color ?? colors.text} />;
}

/** 빨간 버튼. 삭제·해제·탈퇴처럼 되돌리기 어려운 일에 쓴다. */
export function DangerButton(props: ButtonProps) {
  return <Button {...props} background={colors.error} color="#FFFFFF" />;
}

/** 나란한 버튼 두 개 */
export function ButtonRow({ children }: { children: [ReactNode, ReactNode] }) {
  return (
    <View style={styles.buttonRow}>
      <View style={styles.flex}>{children[0]}</View>
      <View style={styles.flex}>{children[1]}</View>
    </View>
  );
}

export function TextButton({ label, onPress }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.textButton}>
      <Text style={styles.textButtonLabel}>{label}</Text>
    </Pressable>
  );
}

/** 오른쪽 아래에 떠 있는 더하기 버튼 */
export function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.add, { bottom: Math.max(insets.bottom, 20) }, pressed && { opacity: 0.85 }]}
    >
      <Ionicons name="add" size={30} color="#FFFFFF" />
    </Pressable>
  );
}

export function Spacer() {
  return <View style={{ flexGrow: 1 }} />;
}

// ───────── 입력 ─────────

/** 이름표, 글자 수, 입력칸, 에러 한 묶음 */
export function Field({ label, count, error, children }: { label: string; count?: string; error?: string | null; children: ReactNode }) {
  return (
    <View style={{ gap: 2 }}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {count ? <Text style={styles.label}>{count}</Text> : null}
      </View>
      {children}
      {error ? (
        <View style={{ marginTop: 6 }}>
          <ErrorText>{error}</ErrorText>
        </View>
      ) : null}
    </View>
  );
}

/** 밑줄 입력칸. 쓰는 동안 밑줄이 진해진다. */
export function LineInput({ invalid, style, onFocus, onBlur, ...props }: ComponentProps<typeof TextInput> & { invalid?: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...props}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={[styles.input, props.multiline && styles.inputTall, focused && styles.inputFocused, invalid && styles.inputError, style]}
    />
  );
}

/** 누르면 고르는 창이 열리는 밑줄 칸(날짜, 시각). */
export function PickerField({
  label,
  value,
  action,
  muted,
  invalid,
  disabled,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  value: string;
  /** 오른쪽의 빨간 글자(바꾸기, 정하기) */
  action?: string;
  muted?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? `${label} ${value}`}
        disabled={disabled}
        onPress={onPress}
        style={[styles.input, styles.picker, invalid && styles.inputError]}
      >
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.pickerText, (muted || disabled) && { color: colors.subtext }]}>
          {value}
        </Text>
        {action ? <Text style={styles.pickerAction}>{action}</Text> : null}
      </Pressable>
    </View>
  );
}

/** 둘 중 하나를 고르는 나눔 단추. role은 화면 안 탭이면 tab, 값 고르기면 radio다. */
export function Segment<T extends string>({
  label,
  role,
  options,
  value,
  onChange,
}: {
  label: string;
  role: 'tab' | 'radio';
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole={role === 'tab' ? 'tablist' : 'radiogroup'} accessibilityLabel={label} style={styles.segment}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole={role}
            accessibilityState={role === 'tab' ? { selected: on } : { checked: on, disabled: option.disabled }}
            disabled={option.disabled}
            onPress={() => onChange(option.value)}
            style={[styles.segmentItem, on && { backgroundColor: colors.background }]}
          >
            <Text style={[styles.segmentText, on && { color: colors.accent }, option.disabled && { color: colors.disabled }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 네모난 확인 표시. 누르는 일은 바깥이 맡는다. */
export function CheckMark({ on }: { on: boolean }) {
  return <View style={[styles.check, on && styles.checkOn]}>{on ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}</View>;
}

/** 하나만 고르는 동그라미. 누르는 일은 바깥이 맡는다. */
export function RadioMark({ on }: { on: boolean }) {
  return <View style={[styles.radio, on && styles.radioOn]} />;
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      trackColor={{ true: colors.accent, false: colors.switchOff }}
      ios_backgroundColor={colors.switchOff}
      thumbColor="#FFFFFF"
    />
  );
}

// ───────── 비었을 때, 못 불러왔을 때, 불러오는 중 ─────────

/** 화면 가운데의 체리와 짧은 글. 불러오는 중에는 제목 없이 잠든 체리만 둔다. */
export function CherryNote({
  mood,
  title,
  body,
  children,
}: {
  mood: 'happy' | 'sad' | 'sleep';
  title?: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.note}>
      <Cherry mood={mood} width={100} style={{ marginBottom: 16 }} />
      {title ? (
        <Heading center size={19}>
          {title}
        </Heading>
      ) : null}
      {body ? <Body center>{body}</Body> : null}
      {children ? <View style={styles.noteAction}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  footer: { paddingHorizontal: 24, paddingTop: 12, gap: 10 },
  bar: {
    height: 56,
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  barTitle: { flex: 1, textAlign: 'center', fontSize: 18, lineHeight: 26, fontFamily: fonts.title, color: colors.text },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.title, color: colors.text },
  body: { color: colors.subtext },
  errorRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  errorText: { flex: 1, fontSize: 14, lineHeight: 21, color: colors.error },
  button: { paddingHorizontal: 12, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  buttonRow: { flexDirection: 'row', gap: 12 },
  textButton: { minHeight: 44, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  textButtonLabel: { fontSize: 15, color: colors.subtext, textDecorationLine: 'underline' },
  add: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  label: { fontSize: 13, lineHeight: 21, color: colors.subtext },
  input: {
    minHeight: 44,
    paddingHorizontal: 2,
    paddingVertical: 0,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.border,
    fontSize: 18,
  },
  inputTall: { minHeight: 84, paddingVertical: 8, lineHeight: 27, textAlignVertical: 'top' },
  inputFocused: { borderBottomWidth: 2, borderBottomColor: colors.text },
  inputError: { borderBottomColor: colors.error },
  picker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pickerText: { flexShrink: 1, fontSize: 17, color: colors.text },
  pickerAction: { fontSize: 14, color: colors.accent },
  check: {
    width: 24,
    height: 24,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { borderColor: colors.accent, backgroundColor: colors.accent },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.border },
  radioOn: { borderWidth: 7, borderColor: colors.accent },
  segment: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 16, backgroundColor: colors.wall },
  segmentItem: { flex: 1, minHeight: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 15, color: colors.subtext },
  note: { flexGrow: 1, paddingHorizontal: 32, paddingBottom: 60, alignItems: 'center', justifyContent: 'center', gap: 8 },
  noteAction: { alignSelf: 'stretch', marginTop: 18 },
});
