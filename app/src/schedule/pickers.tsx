import { useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';

import { clockKorean, monthOf } from '@/schedule/dates';
import { MonthPicker } from '@/schedule/MonthPicker';
import { BottomSheet } from '@/schedule/ui';
import { PrimaryButton } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';

/** 일정의 날짜 고르기. 누르면 바로 정해진다. */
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
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <MonthPicker month={month} onMonth={setMonth} isPicked={(key) => key === value} onPick={onPick} />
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
  month: { fontSize: 20, lineHeight: 30, fontFamily: fonts.title, color: colors.text, textAlign: 'center' },
  columns: { flexDirection: 'row', gap: 10, height: COLUMN_HEIGHT },
  column: { flex: 1, borderRadius: 20, backgroundColor: colors.soft },
  columnContent: { padding: 6, gap: 4 },
  choice: { height: CHOICE_HEIGHT, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  choicePicked: { backgroundColor: colors.accent },
  choiceText: { fontSize: 15, lineHeight: 22, color: colors.text },
  choiceTextPicked: { color: '#FFFFFF' },
});
