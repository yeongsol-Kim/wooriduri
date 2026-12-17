import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { memoryDate } from '@/feed/describe';
import { monthCells, monthOf, monthTitle, parseDate, shiftMonth, todayKey, weekdayLabels } from '@/schedule/dates';
import { BottomSheet } from '@/schedule/ui';
import { PrimaryButton } from '@/ui/components';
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

  const cells = monthCells(month);
  const inRange = (key: string) => end !== null && key >= start && key <= end;
  const nextMonthDisabled = shiftMonth(month, 1) > monthOf(today);
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={styles.heading}>
          언제의 추억인가요?
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => onPick(todayRequired ? { start: today, end: null } : { start: null, end: null })}
          style={styles.todayButton}
        >
          <Text style={styles.todayLabel}>오늘</Text>
        </Pressable>
      </View>
      <View style={styles.segment}>
        {(['day', 'range'] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === item }}
            onPress={() => {
              setMode(item);
              setEnd(null);
              setTooLong(false);
            }}
            style={[styles.segmentItem, mode === item && styles.segmentPicked]}
          >
            <Text style={[styles.segmentText, mode === item && styles.segmentTextPicked]}>{item === 'day' ? '하루' : '기간'}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.monthRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="이전 달" onPress={() => setMonth(shiftMonth(month, -1))} style={styles.arrow}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.month}>{monthTitle(month)}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="다음 달"
          accessibilityState={{ disabled: nextMonthDisabled }}
          disabled={nextMonthDisabled}
          onPress={() => setMonth(shiftMonth(month, 1))}
          style={styles.arrow}
        >
          <Ionicons name="chevron-forward" size={22} color={nextMonthDisabled ? colors.disabled : colors.text} />
        </Pressable>
      </View>
      <View style={styles.week}>
        {weekdayLabels.map((day) => (
          <Text key={day} style={styles.weekday}>
            {day}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} style={styles.week}>
          {cells.slice(row * 7, row * 7 + 7).map((cell) => {
            if (!cell.inMonth) {
              return <View key={cell.key} style={styles.day} />;
            }
            const future = cell.key > today;
            const edge = cell.key === start || cell.key === end;
            return (
              <Pressable
                key={cell.key}
                accessibilityRole="button"
                accessibilityLabel={`${cell.day}일`}
                accessibilityState={{ selected: edge, disabled: future }}
                disabled={future}
                onPress={() => tap(cell.key)}
                style={[
                  styles.day,
                  inRange(cell.key) && styles.dayInRange,
                  edge && styles.dayPicked,
                  cell.key === today && !edge && styles.dayToday,
                ]}
              >
                <Text style={[styles.dayText, future && styles.dayFuture, edge && styles.dayTextPicked]}>{cell.day}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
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
  heading: { fontSize: 18, fontWeight: '700', color: colors.text },
  todayButton: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  todayLabel: { fontSize: 15, fontWeight: '700', color: colors.accent },
  segment: { flexDirection: 'row', padding: 3, borderRadius: 12, backgroundColor: '#F1F3F4' },
  segmentItem: { flex: 1, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentPicked: { backgroundColor: colors.background },
  segmentText: { fontSize: 14, color: colors.subtext },
  segmentTextPicked: { color: colors.text, fontWeight: '700' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { fontSize: 16, fontWeight: '700', color: colors.text },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '500', color: colors.subtext },
  day: { flex: 1, height: 42, alignItems: 'center', justifyContent: 'center' },
  dayInRange: { backgroundColor: colors.accentSoft },
  dayPicked: { backgroundColor: colors.accent, borderRadius: 21 },
  dayToday: { borderWidth: 1.5, borderColor: colors.accent, borderRadius: 21 },
  dayText: { fontSize: 15, color: colors.text },
  dayFuture: { color: colors.disabled },
  dayTextPicked: { color: '#FFFFFF', fontWeight: '700' },
  label: { fontSize: 14, color: colors.subtext },
});
