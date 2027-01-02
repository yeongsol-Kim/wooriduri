import { Pressable, StyleSheet, View } from 'react-native';

import { monthCells, monthTitle, shiftMonth, todayKey, weekdayLabels } from '@/schedule/dates';
import { IconButton } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';

/** 시트 안에서 날짜를 누르는 달력(일정, 추억, 마감일). 앱 안에서 그려서 휴대폰과 웹에서 모양이 같다(스토리보드 결정 8). */
export function MonthPicker({
  month,
  onMonth,
  isPicked,
  isInRange,
  lastDay,
  onPick,
}: {
  month: string;
  onMonth: (month: string) => void;
  isPicked: (key: string) => boolean;
  /** 고른 기간 안의 날 */
  isInRange?: (key: string) => boolean;
  /** 이 날 뒤로는 고를 수 없다 */
  lastDay?: string;
  onPick: (key: string) => void;
}) {
  const cells = monthCells(month);
  const today = todayKey();
  const next = shiftMonth(month, 1);
  return (
    <View>
      <View style={styles.header}>
        <IconButton icon="chevron-back" size={22} label="이전 달" onPress={() => onMonth(shiftMonth(month, -1))} />
        <Text maxFontSizeMultiplier={1.3} style={styles.month}>
          {monthTitle(month)}
        </Text>
        <IconButton
          icon="chevron-forward"
          size={22}
          label="다음 달"
          disabled={lastDay !== undefined && `${next}-01` > lastDay}
          onPress={() => onMonth(next)}
        />
      </View>
      <View style={styles.week}>
        {weekdayLabels.map((label) => (
          <Text key={label} maxFontSizeMultiplier={1.3} style={styles.weekday}>
            {label}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} style={styles.week}>
          {cells.slice(row * 7, row * 7 + 7).map((cell) => {
            if (!cell.inMonth) {
              return <View key={cell.key} style={styles.day} />;
            }
            const picked = isPicked(cell.key);
            const off = lastDay !== undefined && cell.key > lastDay;
            return (
              <Pressable
                key={cell.key}
                accessibilityRole="button"
                accessibilityLabel={`${cell.day}일`}
                accessibilityState={{ selected: picked, disabled: off }}
                disabled={off}
                onPress={() => onPick(cell.key)}
                style={[styles.day, isInRange?.(cell.key) && styles.inRange]}
              >
                <View style={[styles.mark, picked && styles.picked]}>
                  <Text
                    maxFontSizeMultiplier={1.3}
                    style={[
                      styles.dayText,
                      cell.key === today && styles.today,
                      off && { color: colors.disabled },
                      picked && { color: '#FFFFFF' },
                    ]}
                  >
                    {cell.day}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: -8 },
  month: { minWidth: 116, textAlign: 'center', fontSize: 18, lineHeight: 27, fontFamily: fonts.title, color: colors.text },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, lineHeight: 26, color: colors.subtext },
  // 사이 여백까지 눌리도록 칸은 붙이고, 고른 표시만 작게 그린다
  day: { flex: 1, height: 44, alignItems: 'stretch', justifyContent: 'center' },
  inRange: { backgroundColor: colors.accentSoft },
  mark: { height: 40, marginHorizontal: 2, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  picked: { backgroundColor: colors.accent },
  dayText: { fontSize: 15, lineHeight: 22, color: colors.text },
  today: { fontFamily: fonts.title, color: colors.accent },
});
