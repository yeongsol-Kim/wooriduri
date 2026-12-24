import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { type ReactNode, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { components } from '@/api/schema';
import { addMinutes, clockKorean, localDateOf, minutesOf, shortDate, toInstant } from '@/schedule/dates';
import { DatePickerSheet, TimePickerSheet } from '@/schedule/pickers';
import type { Schedule, ScheduleKind, ScheduleVisibility } from '@/schedule/types';
import { ErrorText, PrimaryButton } from '@/ui/components';
import { useKeyboardShown } from '@/ui/useKeyboardShown';
import { colors } from '@/ui/theme';

type ScheduleFields = components['schemas']['ScheduleFields'];

/** 입력 화면의 값. 시각은 기기 시간대의 날짜와 0시부터 센 분으로 들고 있다가 보낼 때 UTC 시각으로 바꾼다. */
export type FormValues = {
  kind: ScheduleKind;
  /** 공개 범위. 나만 보기는 내 일정에만 쓴다(일정 AC-21, 26). */
  visibility: ScheduleVisibility;
  /** 바쁘지 않음. 켜면 만날 시간 찾기에서 바쁜 시간으로 치지 않는다(일정 AC-27~31). */
  notBusy: boolean;
  title: string;
  allDay: boolean;
  startDate: string;
  startMinutes: number;
  hasEnd: boolean;
  endDate: string;
  endMinutes: number;
  location: string;
  memo: string;
};

export type FormErrors = { fields: Record<string, string>; general: string | null };

export const noErrors: FormErrors = { fields: {}, general: null };

export function newValues(date: string, startMinutes: number): FormValues {
  return {
    kind: 'PERSONAL',
    // 기본은 같이 보기(일정 AC-22)
    visibility: 'SHARED',
    // 기본은 끔(일정 AC-28)
    notBusy: false,
    title: '',
    allDay: false,
    startDate: date,
    startMinutes,
    hasEnd: false,
    endDate: date,
    endMinutes: startMinutes,
    location: '',
    memo: '',
  };
}

/** 불러온 일정을 입력 화면 값으로. */
export function valuesOf(schedule: Schedule): FormValues {
  if (schedule.allDay && schedule.startDate && schedule.endDate) {
    return {
      ...newValues(schedule.startDate, 19 * 60),
      kind: schedule.kind,
      visibility: schedule.visibility,
      notBusy: schedule.notBusy,
      title: schedule.title,
      allDay: true,
      endDate: schedule.endDate,
      location: schedule.location ?? '',
      memo: schedule.memo ?? '',
    };
  }
  const start = schedule.startAt as string;
  const startDate = localDateOf(start);
  const startMinutes = minutesOf(start);
  return {
    kind: schedule.kind,
    visibility: schedule.visibility,
    notBusy: schedule.notBusy,
    title: schedule.title,
    allDay: false,
    startDate,
    startMinutes,
    hasEnd: Boolean(schedule.endAt),
    endDate: schedule.endAt ? localDateOf(schedule.endAt) : startDate,
    endMinutes: schedule.endAt ? minutesOf(schedule.endAt) : startMinutes,
    location: schedule.location ?? '',
    memo: schedule.memo ?? '',
  };
}

/** 서버에 보낼 칸. 시간 일정은 시각만, 종일 일정은 날짜만 채운다(일정 명세 "일정 항목"). 규칙 검사는 서버가 한다. */
export function fieldsOf(values: FormValues): ScheduleFields {
  const optional = (text: string) => (text.trim() === '' ? null : text);
  const common = { title: values.title, location: optional(values.location), memo: optional(values.memo) };
  if (values.allDay) {
    return { ...common, allDay: true, startDate: values.startDate, endDate: values.endDate, startAt: null, endAt: null };
  }
  return {
    ...common,
    allDay: false,
    startAt: toInstant(values.startDate, values.startMinutes),
    endAt: values.hasEnd ? toInstant(values.endDate, values.endMinutes) : null,
    startDate: null,
    endDate: null,
  };
}

type Picker = 'startDate' | 'startTime' | 'endDate' | 'endTime' | null;

/** D-02 일정 등록·수정 화면 (일정 AC-1~6, 14). */
export function ScheduleForm({
  heading,
  submitLabel,
  initial,
  kindLocked,
  coupleAvailable,
  partnerName,
  errors,
  busy,
  onSubmit,
}: {
  heading: string;
  submitLabel: string;
  initial: FormValues;
  /** 수정 화면. 종류는 바꿀 수 없다(계약). */
  kindLocked: boolean;
  coupleAvailable: boolean;
  /** 나만 보기 설명에 쓰는 상대 닉네임. 커플이 아니면 없다. */
  partnerName?: string;
  errors: FormErrors;
  busy: boolean;
  onSubmit: (values: FormValues) => void;
}) {
  const [values, setValues] = useState(initial);
  const [picker, setPicker] = useState<Picker>(null);
  const keyboardShown = useKeyboardShown();
  // 마지막 칸인 메모를 쓸 때는 저장 버튼이 키보드 위로 따라온다. 다른 칸을 쓸 때는 숨긴다(5일차 폰 확인 뒤 사람 결정)
  const [memoFocused, setMemoFocused] = useState(false);
  // 메모는 마지막 칸이라, 메모를 쓸 때는 화면도 맨 아래로 따라가 키보드 위 저장 버튼에 메모 칸이 가리지 않게 한다.
  // 키보드가 올라오거나 버튼이 들어와 스크롤 영역이 줄어들 때마다 다시 맞춘다(5일차 폰 확인 뒤 사람 결정)
  const scroll = useRef<ScrollViewInstance>(null);
  const followMemo = useRef(false);
  const showMemo = () => {
    if (followMemo.current) {
      scroll.current?.scrollToEnd({ animated: true });
    }
  };
  const set = (patch: Partial<FormValues>) => setValues((current) => ({ ...current, ...patch }));

  const toggleAllDay = (allDay: boolean) => {
    // 종일 일정의 끝 날짜 기본값은 시작 날짜다(일정 명세 "입력 화면")
    set(allDay ? { allDay, endDate: values.startDate } : { allDay, hasEnd: false });
  };
  const toggleEnd = () => {
    if (values.hasEnd) {
      // 끄면 입력했던 끝 시각은 지운다(일정 명세 "입력 화면")
      set({ hasEnd: false, endDate: values.startDate, endMinutes: values.startMinutes });
      return;
    }
    const end = addMinutes(values.startDate, values.startMinutes, 60);
    set({ hasEnd: true, endDate: end.date, endMinutes: end.minutes });
  };
  const pickStartDate = (date: string) => {
    set(values.allDay && values.endDate < date ? { startDate: date, endDate: date } : { startDate: date });
  };

  const startError = errors.fields.startAt ?? errors.fields.startDate;
  const endError = errors.fields.endAt ?? errors.fields.endDate;

  const footer = (
    <View style={styles.footer}>
      <PrimaryButton label={submitLabel} busy={busy} onPress={() => onSubmit(values)} />
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.bar}>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => router.back()} style={styles.close}>
          <Ionicons name="close" size={24} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>
          {heading}
        </Text>
        <View style={styles.close} />
      </View>
      {/* 두 플랫폼 모두 padding이어야 안드로이드(edge-to-edge)에서도 입력칸이 키보드 위로 온다(Expo 키보드 가이드) */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          onLayout={showMemo}
        >
          {kindLocked ? (
            <View style={styles.lockedKind}>
              <View style={styles.segment}>
                <View style={[styles.segmentItem, styles.segmentOn]}>
                  <Text style={[styles.segmentText, styles.segmentTextOn]}>
                    {values.kind === 'COUPLE' ? '우리 일정' : '내 일정'}
                  </Text>
                </View>
              </View>
              <Text style={styles.note}>종류는 바꿀 수 없어요</Text>
            </View>
          ) : (
            <View style={styles.lockedKind}>
              <View accessibilityRole="radiogroup" accessibilityLabel="종류" style={styles.segment}>
                <KindOption label="내 일정" on={values.kind === 'PERSONAL'} onPress={() => set({ kind: 'PERSONAL' })} />
                <KindOption
                  label="우리 일정"
                  on={values.kind === 'COUPLE'}
                  disabled={!coupleAvailable}
                  // 우리 일정은 나만 보기를 쓸 수 없어 같이 보기로 되돌린다(나만 보기 스토리보드 결정 2, 일정 AC-26)
                  onPress={() => set({ kind: 'COUPLE', visibility: 'SHARED' })}
                />
              </View>
              {!coupleAvailable ? <Text style={styles.note}>연인과 연결하면 우리 일정을 만들 수 있어요</Text> : null}
            </View>
          )}

          {values.kind === 'PERSONAL' ? (
            <View style={{ gap: 6 }}>
              <View style={styles.privateRow}>
                <View style={styles.privateText}>
                  <View style={styles.privateLabel}>
                    <Ionicons name="lock-closed-outline" size={16} color={colors.text} />
                    <Text style={styles.switchLabel}>나만 보기</Text>
                  </View>
                  <Text style={styles.note}>
                    {values.visibility === 'PRIVATE'
                      ? `${partnerName ?? '상대'}에게는 시간만 보여요. 제목, 장소, 메모는 나만 봐요`
                      : `켜면 ${partnerName ?? '상대'}에게는 시간만 보여요`}
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="나만 보기"
                  value={values.visibility === 'PRIVATE'}
                  onValueChange={(on) => set({ visibility: on ? 'PRIVATE' : 'SHARED' })}
                  trackColor={{ true: colors.accent, false: colors.border }}
                  thumbColor="#FFFFFF"
                />
              </View>
              {errors.fields.visibility ? <ErrorText>{errors.fields.visibility}</ErrorText> : null}
            </View>
          ) : null}

          <Field label="제목" error={errors.fields.title}>
            <TextInput
              accessibilityLabel="제목"
              value={values.title}
              onChangeText={(title) => set({ title })}
              style={[styles.input, errors.fields.title && styles.inputError]}
              returnKeyType="done"
            />
          </Field>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>종일</Text>
            <Switch
              accessibilityLabel="종일"
              value={values.allDay}
              onValueChange={toggleAllDay}
              trackColor={{ true: colors.accent, false: colors.border }}
              thumbColor="#FFFFFF"
            />
          </View>

          {values.allDay ? (
            <View style={{ gap: 6 }}>
              <View style={styles.pair}>
                <PickerButton label="시작 날짜" value={shortDate(values.startDate)} onPress={() => setPicker('startDate')} />
                <PickerButton label="끝 날짜" value={shortDate(values.endDate)} error={Boolean(endError)} onPress={() => setPicker('endDate')} />
              </View>
              {startError ? <ErrorText>{startError}</ErrorText> : null}
              {endError ? <ErrorText>{endError}</ErrorText> : null}
            </View>
          ) : (
            <>
              <View style={{ gap: 6 }}>
                <View style={styles.pair}>
                  <PickerButton label="날짜" value={shortDate(values.startDate)} onPress={() => setPicker('startDate')} />
                  <PickerButton
                    label="시작 시각"
                    value={clockKorean(values.startMinutes)}
                    error={Boolean(startError)}
                    onPress={() => setPicker('startTime')}
                  />
                </View>
                {startError ? <ErrorText>{startError}</ErrorText> : null}
              </View>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: values.hasEnd }}
                onPress={toggleEnd}
                style={styles.checkRow}
              >
                <Ionicons
                  name={values.hasEnd ? 'checkbox' : 'square-outline'}
                  size={24}
                  color={values.hasEnd ? colors.accent : colors.subtext}
                />
                <Text style={styles.switchLabel}>끝나는 시간 설정</Text>
              </Pressable>
              {values.hasEnd ? (
                <View style={{ gap: 6 }}>
                  <View style={styles.pair}>
                    <PickerButton label="끝 날짜" value={shortDate(values.endDate)} onPress={() => setPicker('endDate')} />
                    <PickerButton
                      label="끝 시각"
                      value={clockKorean(values.endMinutes)}
                      error={Boolean(endError)}
                      onPress={() => setPicker('endTime')}
                    />
                  </View>
                  {endError ? <ErrorText>{endError}</ErrorText> : null}
                </View>
              ) : null}
            </>
          )}

          {/* 시간 바로 아래, 내 일정과 우리 일정 모두(바쁘지 않음 스토리보드 결정 1, 2, 일정 AC-27, 30) */}
          <View style={styles.privateRow}>
            <View style={styles.privateText}>
              <View style={styles.privateLabel}>
                <Ionicons name="cafe-outline" size={16} color={colors.text} />
                <Text style={styles.switchLabel}>바쁘지 않음</Text>
              </View>
              <Text style={styles.note}>
                {values.notBusy
                  ? '만날 시간 찾기에서 이 시간을 비어 있는 시간으로 봐요. 캘린더에는 그대로 보여요'
                  : '켜면 만날 시간 찾기에서 이 일정을 빼요'}
              </Text>
            </View>
            <Switch
              accessibilityLabel="바쁘지 않음"
              value={values.notBusy}
              onValueChange={(notBusy) => set({ notBusy })}
              trackColor={{ true: colors.accent, false: colors.border }}
              thumbColor="#FFFFFF"
            />
          </View>

          <Field label="장소 (선택)" error={errors.fields.location}>
            <TextInput
              accessibilityLabel="장소"
              value={values.location}
              onChangeText={(location) => set({ location })}
              style={[styles.input, errors.fields.location && styles.inputError]}
            />
          </Field>
          <Field label="메모 (선택)" error={errors.fields.memo}>
            <TextInput
              accessibilityLabel="메모"
              value={values.memo}
              onChangeText={(memo) => set({ memo })}
              placeholder="메모를 남겨 보세요"
              placeholderTextColor="#80868B"
              onFocus={() => {
                followMemo.current = true;
                setMemoFocused(true);
                setTimeout(showMemo, 0);
              }}
              onBlur={() => {
                followMemo.current = false;
                setMemoFocused(false);
              }}
              multiline
              style={[styles.input, styles.memo, errors.fields.memo && styles.inputError]}
            />
          </Field>
          {errors.general ? <ErrorText>{errors.general}</ErrorText> : null}
        </ScrollView>
        {memoFocused ? footer : null}
      </KeyboardAvoidingView>
      {/* 다른 칸을 쓰는 동안 저장 버튼은 키보드를 따라오지 않는다. 글을 쓰다 누르게 됐다(5일차 폰 확인 뒤 사람 결정) */}
      {!memoFocused && !keyboardShown ? footer : null}

      <DatePickerSheet
        visible={picker === 'startDate' || picker === 'endDate'}
        value={picker === 'endDate' ? values.endDate : values.startDate}
        onClose={() => setPicker(null)}
        onPick={(date) => {
          if (picker === 'endDate') {
            set({ endDate: date });
          } else {
            pickStartDate(date);
          }
          setPicker(null);
        }}
      />
      <TimePickerSheet
        visible={picker === 'startTime' || picker === 'endTime'}
        value={picker === 'endTime' ? values.endMinutes : values.startMinutes}
        onClose={() => setPicker(null)}
        onPick={(minutes) => {
          set(picker === 'endTime' ? { endMinutes: minutes } : { startMinutes: minutes });
          setPicker(null);
        }}
      />
    </SafeAreaView>
  );
}

function KindOption({ label, on, disabled, onPress }: { label: string; on: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.segmentItem, on && styles.segmentOn]}
    >
      <Text style={[styles.segmentText, on && styles.segmentTextOn, disabled && { color: '#9AA0A6' }]}>{label}</Text>
    </Pressable>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </View>
  );
}

function PickerButton({ label, value, error, onPress }: { label: string; value: string; error?: boolean; onPress: () => void }) {
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} ${value}`}
        onPress={onPress}
        style={[styles.input, styles.pickerButton, error && styles.inputError]}
      >
        <Text style={styles.pickerText}>{value}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  bar: {
    height: 56,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#ECEDEF',
  },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16, gap: 16 },
  lockedKind: { gap: 8 },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 12, backgroundColor: '#F1F3F4' },
  segmentItem: { flex: 1, height: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segmentOn: {
    backgroundColor: colors.background,
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  segmentText: { fontSize: 15, fontWeight: '500', color: colors.subtext },
  segmentTextOn: { fontWeight: '700', color: colors.text },
  note: { fontSize: 13, color: colors.subtext },
  label: { fontSize: 13, fontWeight: '500', color: colors.subtext },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    fontSize: 16,
    color: colors.text,
  },
  inputError: { borderColor: colors.error },
  memo: { height: 72, paddingTop: 12, textAlignVertical: 'top' },
  switchRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontSize: 15, color: colors.text },
  privateRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  privateText: { flex: 1, gap: 2 },
  privateLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pair: { flexDirection: 'row', gap: 10 },
  pickerButton: { justifyContent: 'center' },
  pickerText: { fontSize: 15, color: colors.text },
  checkRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
});
