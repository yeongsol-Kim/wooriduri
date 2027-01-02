import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { type Me, useSession } from '@/session/SessionProvider';
import { takeCalendarFocus } from '@/schedule/calendarFocus';
import { longDate, monthOf, monthTitle, shiftMonth, todayKey } from '@/schedule/dates';
import { type FillNames, MonthGrid, ScheduleRow } from '@/schedule/ui';
import { useCalendarMonth } from '@/schedule/useCalendarMonth';
import { AddButton, Body, Heading, IconButton, PrimaryButton, Screen, SecondaryButton } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors, fonts, personColors, todoDotColors } from '@/ui/theme';
import { RoomHeader } from '@/ui/Wall';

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
    <Screen edges={[]}>
      <RoomHeader prop="calendar">
        <View style={styles.header}>
          <IconButton icon="chevron-back" size={22} label="이전 달" onPress={() => goMonth(-1)} />
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={styles.month}>
            {monthTitle(month)}
          </Text>
          <IconButton icon="chevron-forward" size={22} label="다음 달" onPress={() => goMonth(1)} />
        </View>
      </RoomHeader>
      <ScrollView contentContainerStyle={styles.screen}>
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
            <Body size={14}>일정을 불러오는 중이에요</Body>
          </View>
        ) : calendar.status === 'error' ? (
          <View style={styles.state}>
            <Heading>일정을 불러오지 못했어요</Heading>
            <Body size={14}>인터넷 연결을 확인하고 다시 시도해 주세요</Body>
            <View style={styles.retry}>
              <PrimaryButton label="다시 시도" height={44} onPress={calendar.retry} />
            </View>
          </View>
        ) : (
          <View style={styles.list}>
            <Heading>{longDate(selected)}</Heading>
            {schedules.length === 0 ? (
              <View style={styles.empty}>
                <Body>이날은 일정이 없어요</Body>
                <SecondaryButton label="일정 추가하기" height={44} onPress={addOn} />
              </View>
            ) : (
              schedules.map((schedule, index) => (
                <View key={schedule.id} style={index > 0 && styles.line}>
                  <ScheduleRow schedule={schedule} day={selected} onPress={() => router.push(`/schedule/${schedule.id}`)} />
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>
      <AddButton label="일정 등록" onPress={addOn} />
    </Screen>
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
      <LegendItem color={personColors.COUPLE.fill} label="함께" />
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
  header: { position: 'absolute', left: 10, bottom: 9, flexDirection: 'row', alignItems: 'center', gap: 2 },
  month: { fontSize: 24, lineHeight: 34, fontFamily: fonts.title, color: colors.text },
  screen: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 110, gap: 10 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 13, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 13, height: 13, borderRadius: 5 },
  todoDot: { width: 6, height: 6, borderRadius: 3 },
  legendLabel: { fontSize: 12, lineHeight: 18, color: colors.subtext },
  state: { alignItems: 'center', gap: 6, paddingTop: 24 },
  retry: { marginTop: 8, width: 140 },
  list: { paddingTop: 8, paddingHorizontal: 4, gap: 2 },
  line: { borderTopWidth: 1, borderTopColor: colors.hairline },
  empty: { alignItems: 'flex-start', gap: 10 },
});
