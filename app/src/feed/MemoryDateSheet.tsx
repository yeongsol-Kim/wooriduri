import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { memoryDate } from '@/feed/describe';
import { monthOf, parseDate, todayKey } from '@/schedule/dates';
import { MonthPicker } from '@/schedule/MonthPicker';
import { BottomSheet } from '@/schedule/ui';
import { Heading, PrimaryButton, Segment } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors } from '@/ui/theme';

/** 추억 날짜. start가 null이면 "오늘"(앱은 보내지 않고 서버가 커플 시간대의 오늘로 정한다, 피드 AC-25). */
export type MemoryDates = { start: string | null; end: string | null };

/** 기간은 시작 날과 끝 날을 포함해 30일까지(피드 정책 값). 달력에서 막고, 서버도 확인한다(AC-27). */
const MAX_DAYS = 30;

function daysBetween(start: string, end: string): number {
  const a = parseDate(start);
  const b = parseDate(end);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000) + 1;
}

/**
 * D-04 날짜 고르기(스토리보드 Write-Date, Write-Range). 하루 또는 기간. 오늘 뒤의 날짜는 누를 수 없다.
 * todayRequired면(수정) "오늘"이 기기의 오늘 날짜로 정해진다.
 */
export function MemoryDateSheet({
  visible,
  value,
  todayRequired,
  onPick,
  onClose,
}: {
  visible: boolean;
  value: MemoryDates;
  todayRequired: boolean;
  onPick: (dates: MemoryDates) => void;
  onClose: () => void;
}) {
  const today = todayKey();
  const [mode, setMode] = useState<'day' | 'range'>(value.end ? 'range' : 'day');
  const [start, setStart] = useState<string>(value.start ?? today);
  const [end, setEnd] = useState<string | null>(value.end);
  const [month, setMonth] = useState(monthOf(value.start ?? today));
  const [tooLong, setTooLong] = useState(false);
  const [openedFor, setOpenedFor] = useState<MemoryDates | null>(null);
  // 열 때마다 지금 값에서 시작한다
  if (visible && openedFor !== value) {
    setOpenedFor(value);
    setMode(value.end ? 'range' : 'day');
    setStart(value.start ?? today);
    setEnd(value.end);
    setMonth(monthOf(value.start ?? today));
    setTooLong(false);
  }

  const tap = (key: string) => {
    setTooLong(false);
    if (mode === 'day') {
      setStart(key);
      setEnd(null);
      return;
    }
    // 기간: 시작 날, 끝 날을 차례로 누른다. 끝을 정한 뒤 다시 누르면 새 시작이다
    if (end !== null || key < start) {
      setStart(key);
      setEnd(null);
    } else if (daysBetween(start, key) > MAX_DAYS) {
      setTooLong(true);
    } else {
      setEnd(key === start ? null : key);
    }
  };

  const label =
    mode === 'day'
      ? `${memoryDate(start, null)} · 오늘 뒤의 날짜는 고를 수 없어요`
      : tooLong
        ? '기간은 30일까지예요'
        : end
          ? `${memoryDate(start, end)} (${daysBetween(start, end)}일)`
          : `${memoryDate(start, null)}부터 · 시작과 끝 날을 차례로 눌러요`;

  const inRange = (key: string) => end !== null && key >= start && key <= end;
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.top}>
        <Heading size={20}>언제의 추억인가요?</Heading>
        <Pressable
          accessibilityRole="button"
          onPress={() => onPick(todayRequired ? { start: today, end: null } : { start: null, end: null })}
          style={styles.todayButton}
        >
          <Text style={styles.todayLabel}>오늘</Text>
        </Pressable>
      </View>
      <Segment
        label="하루 또는 기간"
        role="radio"
        options={[
          { value: 'day', label: '하루' },
          { value: 'range', label: '기간' },
        ]}
        value={mode}
        onChange={(next) => {
          setMode(next);
          setEnd(null);
          setTooLong(false);
        }}
      />
      <MonthPicker
        month={month}
        onMonth={setMonth}
        isPicked={(key) => key === start || key === end}
        isInRange={inRange}
        lastDay={today}
        onPick={tap}
      />
      <Text style={[styles.label, tooLong && { color: colors.error }]}>{label}</Text>
      <PrimaryButton
        label="확인"
        disabled={mode === 'range' && end === null}
        onPress={() => onPick({ start, end: mode === 'range' ? end : null })}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  todayButton: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  todayLabel: { fontSize: 15, lineHeight: 22, color: colors.accent },
  label: { fontSize: 14, lineHeight: 22, textAlign: 'center', color: colors.subtext },
});
