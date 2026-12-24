import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { type Me, useSession } from '@/session/SessionProvider';
import { takeCalendarFocus } from '@/schedule/calendarFocus';
import { longDate, monthOf, monthTitle, shiftMonth, todayKey } from '@/schedule/dates';
import { type FillNames, MonthGrid, ScheduleRow } from '@/schedule/ui';
import { useCalendarMonth } from '@/schedule/useCalendarMonth';
import { colors, personColors, todoDotColors } from '@/ui/theme';

/** T-02 캘린더 (일정 AC-7~13, 19) */
export default function CalendarScreen() {
  const { me } = useSession();
  const [selected, setSelected] = useState(todayKey());
  const month = monthOf(selected);
  const calendar = useCalendarMonth(month);
  const { refresh } = calendar;

  // 다른 화면에서 돌아오면 다시 읽는다. 일정을 저장하고 왔으면 그 날짜로 간다
  useFocusEffect(
    useCallback(() => {
      const focus = takeCalendarFocus();
      if (focus) {
        setSelected(focus);
      }
      refresh();
    }, [refresh]),
  );

  // 이번 달이면 오늘, 다른 달이면 1일을 고른다(스토리보드 결정 4)
  const goMonth = (delta: number) => {
    const next = shiftMonth(month, delta);
    setSelected(next === monthOf(todayKey()) ? todayKey() : `${next}-01`);
  };

  const day = calendar.data?.days.find((item) => item.date === selected);
  const byId = new Map((calendar.data?.schedules ?? []).map((schedule) => [schedule.id, schedule]));
  const schedules = (day?.scheduleIds ?? []).flatMap((id) => byId.get(id) ?? []);
  const addOn = () => router.push({ pathname: '/schedule/new', params: { date: selected } });

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.screen}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="이전 달" onPress={() => goMonth(-1)} style={styles.arrow}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.month}>
            {monthTitle(month)}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel="다음 달" onPress={() => goMonth(1)} style={styles.arrow}>
            <Ionicons name="chevron-forward" size={22} color={colors.text} />
          </Pressable>
        </View>

        <Legend couple={me?.couple ?? null} />

        <MonthGrid
          month={month}
          days={calendar.data?.days ?? null}
          fillNames={fillNames(me?.couple ?? null)}
          selected={selected}
          onSelect={setSelected}
        />

        {calendar.status === 'loading' ? (
          <View style={styles.state}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.stateText}>일정을 불러오는 중이에요</Text>
          </View>
        ) : calendar.status === 'error' ? (
          <View style={styles.state}>
            <Text style={styles.stateTitle}>일정을 불러오지 못했어요</Text>
            <Text style={styles.stateText}>인터넷 연결을 확인하고 다시 시도해 주세요</Text>
            <Pressable accessibilityRole="button" onPress={calendar.retry} style={styles.retry}>
              <Text style={styles.retryLabel}>다시 시도</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.list}>
            <Text accessibilityRole="header" style={styles.dayTitle}>
              {longDate(selected)}
            </Text>
            {schedules.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyText}>이날은 일정이 없어요</Text>
                <Pressable accessibilityRole="button" onPress={addOn} style={styles.addOutline}>
                  <Text style={styles.addOutlineLabel}>일정 추가하기</Text>
                </Pressable>
              </View>
            ) : (
              schedules.map((schedule) => (
                <ScheduleRow
                  key={schedule.id}
                  schedule={schedule}
                  day={selected}
                  onPress={() => router.push(`/schedule/${schedule.id}`)}
                />
              ))
            )}
          </View>
        )}
      </ScrollView>

      <Pressable accessibilityRole="button" accessibilityLabel="일정 등록" onPress={addOn} style={styles.fab}>
        <Ionicons name="add" size={30} color="#FFFFFF" />
      </Pressable>
    </SafeAreaView>
  );
}

/** 날짜칸 이름표에 쓰는 이름. 범례와 같다: 커플이 아니면 "내 일정", 커플이면 사람 닉네임 */
function fillNames(couple: Me['couple']): FillNames {
  if (!couple) {
    return { INVITER: '내', INVITEE: '상대' };
  }
  const inviter = couple.me.role === 'INVITER' ? couple.me : couple.partner;
  const invitee = couple.me.role === 'INVITER' ? couple.partner : couple.me;
  return { INVITER: inviter.nickname, INVITEE: invitee.nickname };
}

/** 색 설명. 커플이 아니면 내 일정(주황)만 있다(일정 명세 "캘린더 화면"). 작은 점은 할 일 마감(할 일 AC-11-2). */
function Legend({ couple }: { couple: Me['couple'] }) {
  if (!couple) {
    return (
      <View style={styles.legend}>
        <LegendItem color={personColors.INVITER.fill} label="내 일정" />
        <TodoLegend color={todoDotColors.PERSONAL} label="내 할 일" />
      </View>
    );
  }
  const inviter = couple.me.role === 'INVITER' ? couple.me : couple.partner;
  const invitee = couple.me.role === 'INVITER' ? couple.partner : couple.me;
  return (
    <View style={styles.legend}>
      <LegendItem color={personColors.INVITER.fill} label={inviter.nickname} />
      <LegendItem color={personColors.INVITEE.fill} label={invitee.nickname} />
      <LegendItem color={personColors.COUPLE.fill} label="우리" />
      <TodoLegend color={todoDotColors.COUPLE} label="우리 할 일" />
      <TodoLegend color={todoDotColors.PERSONAL} label="내 할 일" />
    </View>
  );
}

function TodoLegend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.todoDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.backgroundMuted },
  screen: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 96, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { fontSize: 20, fontWeight: '700', color: colors.text },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  todoDot: { width: 6, height: 6, borderRadius: 3 },
  legendLabel: { fontSize: 13, color: colors.subtext },
  state: { alignItems: 'center', gap: 8, paddingTop: 28 },
  stateTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  stateText: { fontSize: 14, lineHeight: 22, color: colors.subtext, textAlign: 'center' },
  retry: {
    marginTop: 6,
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  list: { gap: 10, paddingTop: 8 },
  dayTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  empty: { alignItems: 'center', gap: 12, paddingTop: 20 },
  emptyText: { fontSize: 15, color: colors.subtext },
  addOutline: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.accent,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addOutlineLabel: { color: colors.accent, fontSize: 15, fontWeight: '700' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
});
