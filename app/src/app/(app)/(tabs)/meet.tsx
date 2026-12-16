import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LAST_WEEK_OFFSET, slotText, timezoneNote, todayOf, weekRange, weekTitle, weekdayOf } from '@/freetime/describe';
import type { FreeTimeDay } from '@/freetime/types';
import { useFreeTime } from '@/freetime/useFreeTime';
import { parseDate, todayKey } from '@/schedule/dates';
import { useSession } from '@/session/SessionProvider';
import { colors } from '@/ui/theme';

/** T-03 만날 시간(만날 시간 찾기 AC-1~15, 스토리보드 Meet-*). 커플이 아니면 기능 설명과 초대 버튼(AC-15). */
export default function MeetScreen() {
  const { me } = useSession();
  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <Text accessibilityRole="header" style={styles.title}>
        만날 시간
      </Text>
      {me?.couple ? <Week /> : <Solo />}
    </SafeAreaView>
  );
}

function Week() {
  const [weekOffset, setWeekOffset] = useState(0);
  const week = useFreeTime(weekOffset);
  const { refresh } = week;
  // 탭에 돌아올 때마다 다시 불러온다. 일정이 바뀌면 바로 반영된다(AC-12, 스토리보드 결정 7)
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const thisYear = parseDate(todayKey()).year;
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.nav}>
        <Arrow label="이전 주" icon="chevron-back" enabled={weekOffset > 0} onPress={() => setWeekOffset(weekOffset - 1)} />
        <View style={styles.navCenter}>
          <Text style={styles.weekTitle}>{weekTitle(weekOffset)}</Text>
          <Text style={styles.sub}>{week.data ? weekRange(week.data, thisYear) : ' '}</Text>
        </View>
        <Arrow
          label="다음 주"
          icon="chevron-forward"
          enabled={weekOffset < LAST_WEEK_OFFSET}
          onPress={() => setWeekOffset(weekOffset + 1)}
        />
      </View>
      {week.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.sub}>둘 다 비어 있는 시간을 찾는 중이에요</Text>
        </View>
      ) : week.status === 'error' || !week.data ? (
        <View style={styles.center}>
          <Text style={styles.centerTitle}>만날 시간을 불러오지 못했어요</Text>
          <Text style={styles.sub}>인터넷 연결을 확인하고 다시 시도해 주세요</Text>
          <Pressable accessibilityRole="button" onPress={week.retry} style={styles.filled}>
            <Text style={styles.filledLabel}>다시 시도</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          <Text style={styles.caption}>둘 다 비어 있는 시간이에요 · 09:00~24:00, 2시간 이상</Text>
          {timezoneNote(week.data) ? <Text style={styles.caption}>{timezoneNote(week.data)}</Text> : null}
          {week.data.days.map((day) => (
            <DayRow key={day.date} day={day} today={day.date === todayOf(week.data!)} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function DayRow({ day, today }: { day: FreeTimeDay; today: boolean }) {
  const past = day.status === 'PAST';
  return (
    <View
      accessible
      style={[styles.row, past && styles.rowPast, today && styles.rowToday]}
    >
      <View style={styles.dayLabel}>
        <Text style={[styles.weekday, today && styles.weekdayToday]}>{today ? '오늘' : weekdayOf(day.date)}</Text>
        <Text style={[styles.dayNumber, past && { color: colors.mutedText }]}>{parseDate(day.date).day}</Text>
      </View>
      <View style={styles.slots}>
        {day.status === 'PAST' ? (
          <Text style={styles.muted}>지남</Text>
        ) : day.status === 'NONE' ? (
          <Text style={styles.sub}>없음</Text>
        ) : day.status === 'ALL_DAY' ? (
          <Text style={[styles.pill, styles.allDay]}>하루 종일 가능</Text>
        ) : (
          day.slots.map((slot) => (
            <Text key={slot.start} style={[styles.pill, styles.slot]}>
              {slotText(slot, day.date)}
            </Text>
          ))
        )}
      </View>
    </View>
  );
}

function Arrow({
  label,
  icon,
  enabled,
  onPress,
}: {
  label: string;
  icon: 'chevron-back' | 'chevron-forward';
  enabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onPress}
      style={styles.arrow}
    >
      <Ionicons name={icon} size={22} color={enabled ? colors.text : colors.disabled} />
    </Pressable>
  );
}

/** 커플이 아닐 때(AC-15, 스토리보드 Meet-Solo). */
function Solo() {
  return (
    <View style={[styles.center, { paddingHorizontal: 28 }]}>
      <Ionicons name="time-outline" size={56} color={colors.accent} />
      <Text style={styles.centerTitle}>둘이 함께 비는 시간을 찾아 드려요</Text>
      <Text style={[styles.sub, { textAlign: 'center', lineHeight: 24, fontSize: 15 }]}>
        연인과 연결하면 두 사람의 일정을 겹쳐서 이번 주에 만날 수 있는 시간을 보여 줘요
      </Text>
      <View style={styles.soloButtons}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/invite')} style={[styles.filled, { flex: 1 }]}>
          <Text style={styles.filledLabel}>초대하기</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/code')} style={[styles.outline, { flex: 1 }]}>
          <Text style={styles.outlineLabel}>코드 입력하기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.backgroundMuted },
  title: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 6, fontSize: 20, fontWeight: '700', color: colors.text },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  navCenter: { alignItems: 'center' },
  weekTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  caption: { fontSize: 13, color: colors.subtext, textAlign: 'center' },
  list: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 20, gap: 8 },
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingLeft: 4,
    paddingRight: 14,
    borderRadius: 14,
    backgroundColor: colors.background,
  },
  rowPast: { backgroundColor: '#F1F3F4' },
  rowToday: { borderWidth: 1.5, borderColor: colors.accent },
  dayLabel: { width: 58, alignItems: 'center' },
  weekday: { fontSize: 13, color: colors.subtext },
  weekdayToday: { color: colors.accent, fontWeight: '700' },
  dayNumber: { fontSize: 17, fontWeight: '700', color: colors.text },
  slots: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, overflow: 'hidden', fontSize: 14, fontWeight: '700' },
  slot: { backgroundColor: colors.accentSoft, color: '#8C1D33' },
  allDay: { backgroundColor: '#E6F4EA', color: '#0D652D' },
  muted: { fontSize: 14, color: colors.mutedText },
  sub: { fontSize: 14, color: colors.subtext },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  centerTitle: { fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' },
  soloButtons: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 10 },
  filled: { height: 52, paddingHorizontal: 22, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  filledLabel: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  outline: { height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  outlineLabel: { fontSize: 16, fontWeight: '700', color: colors.accent },
});
