import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';

import { clockKorean, monthCells, monthOf, monthTitle, shiftMonth, todayKey, weekdayLabels } from '@/schedule/dates';
import { BottomSheet } from '@/schedule/ui';
import { PrimaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

/** 날짜 고르기. 앱 안에서 그리는 달력이라 휴대폰과 웹에서 모양이 같다(스토리보드 결정 8). */
export function DatePickerSheet({
  visible,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  value: string;
  onPick: (key: string) => void;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(monthOf(value));
  const [shownFor, setShownFor] = useState(value);
  // 다른 칸을 열면 그 칸의 달에서 시작한다
  if (visible && shownFor !== value) {
    setShownFor(value);
    setMonth(monthOf(value));
  }
  const cells = monthCells(month);
  const today = todayKey();
  return (
    <BottomSheet visible={visible} onClose={onClose}>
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
                accessibilityState={{ selected: cell.key === value }}
                accessibilityLabel={`${cell.day}일`}
                onPress={() => onPick(cell.key)}
                style={[styles.day, cell.key === value && styles.dayPicked, cell.key === today && cell.key !== value && styles.dayToday]}
              >
                <Text style={[styles.dayText, cell.key === value && styles.dayTextPicked]}>{cell.day}</Text>
              </Pressable>
            ) : (
              <View key={cell.key} style={styles.day} />
            ),
          )}
        </View>
      ))}
    </BottomSheet>
  );
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const MINUTES = Array.from({ length: 12 }, (_, step) => step * 5);

/** 시각 고르기. 시와 5분 단위 분을 고른다. */
export function TimePickerSheet({
  visible,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  value: number;
  onPick: (minutes: number) => void;
  onClose: () => void;
}) {
  const [hour, setHour] = useState(Math.floor(value / 60));
  const [minute, setMinute] = useState(value % 60);
  const [shownFor, setShownFor] = useState(value);
  const hourList = useRef<ScrollViewInstance>(null);
  const minuteList = useRef<ScrollViewInstance>(null);
  if (visible && shownFor !== value) {
    setShownFor(value);
    setHour(Math.floor(value / 60));
    setMinute(value % 60);
  }
  const minuteChoices = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b);
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text accessibilityRole="header" style={styles.month}>
        {clockKorean(hour * 60 + minute)}
      </Text>
      <View style={styles.columns}>
        <ScrollView
          ref={hourList}
          onLayout={() => hourList.current?.scrollTo({ y: centeredOffset(HOURS.indexOf(hour)), animated: false })}
          style={styles.column}
          contentContainerStyle={styles.columnContent}
        >
          {HOURS.map((item) => (
            <Choice key={item} label={clockKorean(item * 60).replace(':00', '시')} picked={item === hour} onPress={() => setHour(item)} />
          ))}
        </ScrollView>
        <ScrollView
          ref={minuteList}
          onLayout={() => minuteList.current?.scrollTo({ y: centeredOffset(minuteChoices.indexOf(minute)), animated: false })}
          style={styles.column}
          contentContainerStyle={styles.columnContent}
        >
          {minuteChoices.map((item) => (
            <Choice key={item} label={`${String(item).padStart(2, '0')}분`} picked={item === minute} onPress={() => setMinute(item)} />
          ))}
        </ScrollView>
      </View>
      <PrimaryButton label="확인" onPress={() => onPick(hour * 60 + minute)} />
    </BottomSheet>
  );
}

// 열 높이 240, 칸 높이 44, 칸 사이 4, 위 여백 6 (styles와 같다)
const COLUMN_HEIGHT = 240;
const CHOICE_HEIGHT = 44;
const CHOICE_STEP = CHOICE_HEIGHT + 4;

/** 시트를 열면 고른 칸이 열 가운데에 오게 한다. 오후 7시가 기본인데 맨 위(오전 12시)부터 보이면 찾기 어렵다. */
function centeredOffset(index: number): number {
  return Math.max(0, 6 + index * CHOICE_STEP - (COLUMN_HEIGHT - CHOICE_HEIGHT) / 2);
}

function Choice({ label, picked, onPress }: { label: string; picked: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: picked }}
      onPress={onPress}
      style={[styles.choice, picked && styles.choicePicked]}
    >
      <Text style={[styles.choiceText, picked && styles.choiceTextPicked]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' },
  week: { flexDirection: 'row', gap: 4 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '500', color: colors.subtext },
  day: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dayPicked: { backgroundColor: colors.accent },
  dayToday: { borderWidth: 1.5, borderColor: colors.accent },
  dayText: { fontSize: 15, color: colors.text },
  dayTextPicked: { color: '#FFFFFF', fontWeight: '700' },
  columns: { flexDirection: 'row', gap: 10, height: COLUMN_HEIGHT },
  column: { flex: 1, borderRadius: 12, backgroundColor: colors.backgroundMuted },
  columnContent: { padding: 6, gap: 4 },
  choice: { height: CHOICE_HEIGHT, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  choicePicked: { backgroundColor: colors.accent },
  choiceText: { fontSize: 15, color: colors.text },
  choiceTextPicked: { color: '#FFFFFF', fontWeight: '700' },
});
