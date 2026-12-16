import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { monthCells, monthOf, monthTitle, shiftMonth, todayKey, weekdayLabels } from '@/schedule/dates';
import { BottomSheet } from '@/schedule/ui';
import { ErrorText, PrimaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

const FIRST_YEAR = 1950;

/**
 * 사귄 날 고르기(D-day AC-1, 8, 9, 스토리보드 결정 8). 일정의 날짜 시트에 연도 줄을 더했다.
 * 고를 수 있는 날을 앱이 막지 않는다. 범위는 서버가 판단하고, 벗어나면 서버 에러를 문구로 보여 준다.
 */
export function StartedOnSheet({
  visible,
  initial,
  onSave,
  onClose,
}: {
  visible: boolean;
  /** 이미 정한 사귄 날. 없으면 오늘에서 시작한다 */
  initial: string | null;
  /** 저장하고, 실패하면 보여 줄 문구를 돌려준다 */
  onSave: (startedOn: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const start = initial ?? todayKey();
  const [picked, setPicked] = useState(start);
  const [month, setMonth] = useState(monthOf(start));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);
  // 열 때마다 정해 둔 날짜에서 다시 시작한다
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setPicked(start);
      setMonth(monthOf(start));
      setError(null);
    }
  }

  const year = Number(month.slice(0, 4));
  const thisYear = Number(todayKey().slice(0, 4));
  const years = Array.from({ length: thisYear - FIRST_YEAR + 1 }, (_, index) => thisYear - index);
  const cells = monthCells(month);

  const save = async () => {
    setBusy(true);
    const message = await onSave(picked);
    setBusy(false);
    if (message) {
      setError(message);
    } else {
      onClose();
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text accessibilityRole="header" style={styles.title}>
        사귄 날
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.years}>
        {years.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: item === year }}
            onPress={() => setMonth(`${item}-${month.slice(5)}`)}
            style={[styles.year, item === year && styles.yearPicked]}
          >
            <Text style={[styles.yearText, item === year && styles.yearTextPicked]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="이전 달" onPress={() => setMonth(shiftMonth(month, -1))} style={styles.arrow}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.month}>{monthTitle(month)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="다음 달" onPress={() => setMonth(shiftMonth(month, 1))} style={styles.arrow}>
          <Ionicons name="chevron-forward" size={22} color={colors.text} />
        </Pressable>
      </View>
      <View style={styles.week}>
        {weekdayLabels.map((label) => (
          <Text key={label} style={styles.weekday}>
            {label}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} style={styles.week}>
          {cells.slice(row * 7, row * 7 + 7).map((cell) =>
            cell.inMonth ? (
              <Pressable
                key={cell.key}
                accessibilityRole="button"
                accessibilityState={{ selected: cell.key === picked }}
                accessibilityLabel={`${cell.day}일`}
                onPress={() => {
                  setPicked(cell.key);
                  setError(null);
                }}
                style={[styles.day, cell.key === picked && styles.dayPicked]}
              >
                <Text style={[styles.dayText, cell.key === picked && styles.dayTextPicked]}>{cell.day}</Text>
              </Pressable>
            ) : (
              <View key={cell.key} style={styles.day} />
            ),
          )}
        </View>
      ))}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <PrimaryButton label="저장" onPress={save} busy={busy} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' },
  years: { gap: 8 },
  year: { minHeight: 36, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', backgroundColor: colors.backgroundMuted },
  yearPicked: { backgroundColor: colors.text },
  yearText: { fontSize: 14, color: colors.text },
  yearTextPicked: { color: '#FFFFFF', fontWeight: '700' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { fontSize: 16, fontWeight: '700', color: colors.text },
  week: { flexDirection: 'row', gap: 4 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '500', color: colors.subtext },
  day: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dayPicked: { backgroundColor: colors.accent },
  dayText: { fontSize: 15, color: colors.text },
  dayTextPicked: { color: '#FFFFFF', fontWeight: '700' },
});
