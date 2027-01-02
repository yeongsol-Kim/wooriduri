import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';

import type { components } from '@/api/schema';
import { addMinutes, clockKorean, localDateOf, minutesOf, shortDate, toInstant } from '@/schedule/dates';
import { DatePickerSheet, TimePickerSheet } from '@/schedule/pickers';
import type { Schedule, ScheduleKind, ScheduleVisibility } from '@/schedule/types';
import {
  Body,
  CheckMark,
  ErrorText,
  Field,
  Footer,
  LineInput,
  PickerField,
  PrimaryButton,
  Screen,
  Segment,
  Toggle,
  TopBar,
} from '@/ui/components';
import { Text } from '@/ui/text';
import { colors } from '@/ui/theme';
import { useKeyboardShown } from '@/ui/useKeyboardShown';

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
    <Footer>
      <PrimaryButton label={submitLabel} busy={busy} onPress={() => onSubmit(values)} />
    </Footer>
  );

  return (
    <Screen>
      <TopBar title={heading} left="close" />
      {/* 두 플랫폼 모두 padding이어야 안드로이드(edge-to-edge)에서도 입력칸이 키보드 위로 온다(Expo 키보드 가이드) */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          onLayout={showMemo}
        >
          <View style={{ gap: 6 }}>
            {kindLocked ? (
              <View style={styles.locked}>
                <Text style={styles.lockedText}>{values.kind === 'COUPLE' ? '우리 일정' : '내 일정'}</Text>
              </View>
            ) : (
              <Segment
                label="종류"
                role="radio"
                options={[
                  { value: 'PERSONAL', label: '내 일정' },
                  { value: 'COUPLE', label: '우리 일정', disabled: !coupleAvailable },
                ]}
                value={values.kind}
                // 우리 일정은 나만 보기를 쓸 수 없어 같이 보기로 되돌린다(나만 보기 스토리보드 결정 2, 일정 AC-26)
                onChange={(kind) => set(kind === 'COUPLE' ? { kind, visibility: 'SHARED' } : { kind })}
              />
            )}
            {kindLocked ? (
              <Body size={13}>종류는 바꿀 수 없어요</Body>
            ) : !coupleAvailable ? (
              <Body size={13}>연인과 연결하면 우리 일정을 만들 수 있어요</Body>
            ) : null}
          </View>

          {values.kind === 'PERSONAL' ? (
            <View style={{ gap: 6 }}>
              <SwitchRow
                icon="lock-closed-outline"
                label="나만 보기"
                note={
                  values.visibility === 'PRIVATE'
                    ? `${partnerName ?? '상대'}에게는 시간만 보여요. 제목, 장소, 메모는 나만 봐요`
                    : `켜면 ${partnerName ?? '상대'}에게는 시간만 보여요`
                }
                value={values.visibility === 'PRIVATE'}
                onChange={(on) => set({ visibility: on ? 'PRIVATE' : 'SHARED' })}
              />
              {errors.fields.visibility ? <ErrorText>{errors.fields.visibility}</ErrorText> : null}
            </View>
          ) : null}

          <Field label="제목" error={errors.fields.title}>
            <LineInput
              accessibilityLabel="제목"
              value={values.title}
              onChangeText={(title) => set({ title })}
              invalid={Boolean(errors.fields.title)}
              returnKeyType="done"
            />
          </Field>

          <SwitchRow label="종일" value={values.allDay} onChange={toggleAllDay} />

          {values.allDay ? (
            <View style={{ gap: 6 }}>
              <View style={styles.pair}>
                <PickerCell label="시작 날짜" value={shortDate(values.startDate)} onPress={() => setPicker('startDate')} />
                <PickerCell label="끝 날짜" value={shortDate(values.endDate)} invalid={Boolean(endError)} onPress={() => setPicker('endDate')} />
              </View>
              {startError ? <ErrorText>{startError}</ErrorText> : null}
              {endError ? <ErrorText>{endError}</ErrorText> : null}
            </View>
          ) : (
            <>
              <View style={{ gap: 6 }}>
                <View style={styles.pair}>
                  <PickerCell label="날짜" value={shortDate(values.startDate)} onPress={() => setPicker('startDate')} />
                  <PickerCell
                    label="시작 시각"
                    value={clockKorean(values.startMinutes)}
                    invalid={Boolean(startError)}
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
                <CheckMark on={values.hasEnd} />
                <Text style={styles.switchLabel}>끝나는 시간 설정</Text>
              </Pressable>
              {values.hasEnd ? (
                <View style={{ gap: 6 }}>
                  <View style={styles.pair}>
                    <PickerCell label="끝 날짜" value={shortDate(values.endDate)} onPress={() => setPicker('endDate')} />
                    <PickerCell
                      label="끝 시각"
                      value={clockKorean(values.endMinutes)}
                      invalid={Boolean(endError)}
                      onPress={() => setPicker('endTime')}
                    />
                  </View>
                  {endError ? <ErrorText>{endError}</ErrorText> : null}
                </View>
              ) : null}
            </>
          )}

          {/* 시간 바로 아래, 내 일정과 우리 일정 모두(바쁘지 않음 스토리보드 결정 1, 2, 일정 AC-27, 30) */}
          <SwitchRow
            icon="cafe-outline"
            label="바쁘지 않음"
            note={
              values.notBusy
                ? '만날 시간 찾기에서 이 시간을 비어 있는 시간으로 봐요. 캘린더에는 그대로 보여요'
                : '켜면 만날 시간 찾기에서 이 일정을 빼요'
            }
            value={values.notBusy}
            onChange={(notBusy) => set({ notBusy })}
          />

          <Field label="장소 (선택)" error={errors.fields.location}>
            <LineInput
              accessibilityLabel="장소"
              value={values.location}
              onChangeText={(location) => set({ location })}
              placeholder="예: 집 앞"
              invalid={Boolean(errors.fields.location)}
            />
          </Field>
          <Field label="메모 (선택)" error={errors.fields.memo}>
            <LineInput
              accessibilityLabel="메모"
              value={values.memo}
              onChangeText={(memo) => set({ memo })}
              placeholder="메모를 남겨 보세요"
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
              invalid={Boolean(errors.fields.memo)}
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
    </Screen>
  );
}

/** 켜고 끄는 한 줄 */
function SwitchRow({
  icon,
  label,
  note,
  value,
  onChange,
}: {
  icon?: 'lock-closed-outline' | 'cafe-outline';
  label: string;
  note?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.switchRow}>
      <View style={{ flex: 1 }}>
        <View style={styles.switchTitle}>
          {icon ? <Ionicons name={icon} size={17} color={colors.text} /> : null}
          <Text style={styles.switchLabel}>{label}</Text>
        </View>
        {note ? <Body size={13}>{note}</Body> : null}
      </View>
      <Toggle label={label} value={value} onChange={onChange} />
    </View>
  );
}

function PickerCell(props: { label: string; value: string; invalid?: boolean; onPress: () => void }) {
  return (
    <View style={{ flex: 1 }}>
      <PickerField {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 6, paddingBottom: 16, gap: 17 },
  locked: { height: 48, borderRadius: 16, backgroundColor: colors.wall, alignItems: 'center', justifyContent: 'center' },
  lockedText: { fontSize: 15, lineHeight: 22, color: colors.accent },
  switchRow: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  switchLabel: { fontSize: 16, lineHeight: 24, color: colors.text },
  pair: { flexDirection: 'row', gap: 16 },
  checkRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
