import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LAST_WEEK_OFFSET, slotText, timezoneNote, todayOf, weekRange, weekTitle, weekdayOf } from '@/freetime/describe';
import type { FreeTimeDay } from '@/freetime/types';
import { useFreeTime } from '@/freetime/useFreeTime';
import { parseDate, todayKey } from '@/schedule/dates';
import { useSession } from '@/session/SessionProvider';
import { Body, ButtonRow, CherryNote, Heading, IconButton, PrimaryButton, Screen, SecondaryButton } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';
import { RoomHeader } from '@/ui/Wall';

/** T-03 만날 시간(만날 시간 찾기 AC-1~15, 스토리보드 Meet-*). 커플이 아니면 기능 설명과 초대 버튼(AC-15). */
export default function MeetScreen() {
  const { me } = useSession();
  return (
    <Screen edges={[]}>
      <RoomHeader title="만날 시간" prop="clock" />
      {me?.couple ? <Week /> : <Solo />}
    </Screen>
  );
}

function Week() {
  const [weekOffset, setWeekOffset] = useState(0);
  const week = useFreeTime(weekOffset);
  const { refresh } = week;
  // 화면에 돌아올 때마다 다시 불러온다. 일정이 바뀌면 바로 반영된다(AC-12, 스토리보드 결정 7)
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const insets = useSafeAreaInsets();
  const thisYear = parseDate(todayKey()).year;
  return (
    <View style={{ flex: 1 }}>
      <View style={styles.nav}>
        <IconButton
          icon="chevron-back"
          size={22}
          label="이전 주"
          disabled={weekOffset === 0}
          onPress={() => setWeekOffset(weekOffset - 1)}
        />
        <View>
          <Heading center size={17}>
            {weekTitle(weekOffset)}
          </Heading>
          <Body center size={13}>
            {week.data ? weekRange(week.data, thisYear) : ' '}
          </Body>
        </View>
        <IconButton
          icon="chevron-forward"
          size={22}
          label="다음 주"
          disabled={weekOffset >= LAST_WEEK_OFFSET}
          onPress={() => setWeekOffset(weekOffset + 1)}
        />
      </View>
      {week.status === 'loading' ? (
        <CherryNote mood="sleep" body="둘 다 비어 있는 시간을 찾는 중이에요" />
      ) : week.status === 'error' || !week.data ? (
        <CherryNote mood="sad" title="만날 시간을 불러오지 못했어요" body="인터넷 연결을 확인하고 다시 시도해 주세요">
          <PrimaryButton label="다시 시도" onPress={week.retry} />
        </CherryNote>
      ) : (
        <ScrollView contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 20 }]}>
          <Body center size={13}>
            둘 다 비어 있는 시간이에요 · 09:00~24:00, 2시간 이상
          </Body>
          {timezoneNote(week.data) ? (
            <Body center size={13}>
              {timezoneNote(week.data)}
            </Body>
          ) : null}
          <View>
            {week.data.days.map((day, index) => (
              <DayRow key={day.date} day={day} today={day.date === todayOf(week.data!)} first={index === 0} />
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function DayRow({ day, today, first }: { day: FreeTimeDay; today: boolean; first: boolean }) {
  const past = day.status === 'PAST';
  return (
    <View accessible style={[styles.row, !first && styles.line]}>
      <View style={styles.dayLabel}>
        <Text style={[styles.weekday, today && { color: colors.accent }]}>{today ? '오늘' : weekdayOf(day.date)}</Text>
        <Text style={[styles.dayNumber, !past && styles.dayNumberOpen]}>{parseDate(day.date).day}</Text>
      </View>
      <View style={styles.slots}>
        {day.status === 'PAST' ? (
          <Body size={14}>지남</Body>
        ) : day.status === 'NONE' ? (
          <Body size={14}>없음</Body>
        ) : day.status === 'ALL_DAY' ? (
          <Pill allDay>하루 종일 가능</Pill>
        ) : (
          day.slots.map((slot) => <Pill key={slot.start}>{slotText(slot, day.date)}</Pill>)
        )}
      </View>
    </View>
  );
}

function Pill({ children, allDay }: { children: string; allDay?: boolean }) {
  return (
    <View style={[styles.pill, allDay && { backgroundColor: '#DFEAD8' }]}>
      <Text style={[styles.pillText, allDay && { color: '#2F5A2B' }]}>{children}</Text>
    </View>
  );
}

/** 커플이 아닐 때(AC-15, 스토리보드 Meet-Solo). */
function Solo() {
  return (
    <CherryNote
      mood="sleep"
      title="둘이 함께 비는 시간을 찾아 드려요"
      body="연인과 연결하면 두 사람의 일정을 겹쳐서 이번 주에 만날 수 있는 시간을 보여 줘요"
    >
      <ButtonRow>
        <PrimaryButton label="초대하기" onPress={() => router.push('/invite')} />
        <SecondaryButton label="코드 입력하기" onPress={() => router.push('/code')} />
      </ButtonRow>
    </CherryNote>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  list: { paddingHorizontal: 24, gap: 8 },
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 8 },
  line: { borderTopWidth: 1, borderTopColor: colors.hairline },
  dayLabel: { width: 40, alignItems: 'center' },
  weekday: { fontSize: 12, lineHeight: 17, color: colors.subtext },
  dayNumber: { fontSize: 19, lineHeight: 25, color: colors.subtext },
  dayNumberOpen: { fontFamily: fonts.title, color: colors.text },
  slots: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 13, backgroundColor: colors.wall },
  pillText: { fontSize: 15, lineHeight: 21, color: colors.text },
});
