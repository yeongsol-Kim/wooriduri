import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { monthCells, monthOf, monthTitle, shiftMonth, todayKey, weekdayLabels } from '@/schedule/dates';
import { BottomSheet } from '@/schedule/ui';
import { PrimaryButton, SecondaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

/**
 * 마감일 고르기(스토리보드 D06-Due, 결정 6). 날짜를 누르고 확인을 누르거나, "마감일 없음"으로 뺀다(확인 문구는 5일차 폰 확인 뒤 사람 결정).
 * 지난 날짜도 고를 수 있다(명세에 제한이 없다).
 */
export function DueDateSheet({
  visible,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  value: string | null;
  onPick: (date: string | null) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(value);
  const [month, setMonth] = useState(monthOf(value ?? todayKey()));
  const [opened, setOpened] = useState(false);
  // 열 때마다 지금 마감일(없으면 이번 달)에서 시작한다
  if (visible && !opened) {
    setOpened(true);
    setPicked(value);
    setMonth(monthOf(value ?? todayKey()));
  } else if (!visible && opened) {
    setOpened(false);
  }
  const cells = monthCells(month);
  const today = todayKey();
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text accessibilityRole="header" style={styles.title}>
        마감일
      </Text>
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
                onPress={() => setPicked(cell.key)}
                style={[styles.day, cell.key === picked && styles.dayPicked, cell.key === today && cell.key !== picked && styles.dayToday]}
              >
                <Text style={[styles.dayText, cell.key === picked && styles.dayTextPicked]}>{cell.day}</Text>
              </Pressable>
            ) : (
              <View key={cell.key} style={styles.day} />
            ),
          )}
        </View>
      ))}
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <SecondaryButton label="마감일 없음" onPress={() => onPick(null)} />
        </View>
        <View style={styles.flex}>
          <PrimaryButton label="확인" disabled={!picked} onPress={() => onPick(picked)} />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { fontSize: 16, fontWeight: '700', color: colors.text },
  week: { flexDirection: 'row', gap: 4 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '500', color: colors.subtext },
  day: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dayPicked: { backgroundColor: colors.accent },
  dayToday: { borderWidth: 1.5, borderColor: colors.accent },
  dayText: { fontSize: 15, color: colors.text },
  dayTextPicked: { color: '#FFFFFF', fontWeight: '700' },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 4 },
  flex: { flex: 1 },
});
