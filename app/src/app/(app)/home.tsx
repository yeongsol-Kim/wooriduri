import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Animated, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { subject } from '@/feed/describe';
import { useNewMemory } from '@/feed/useNewMemory';
import { nearestFree, slotStart, todayOf, weekdayOf } from '@/freetime/describe';
import { useFreeTime } from '@/freetime/useFreeTime';
import { art } from '@/home/art';
import { CoupleSign, SoloSign } from '@/home/HomeSign';
import { CALENDAR_SCALE, roomLayout, type RoomLayout } from '@/home/layout';
import { useReduceMotion, useRoomClock } from '@/home/motion';
import { People } from '@/home/People';
import { PixelBox, PixelNumber, ROOM_FONT_SCALE } from '@/home/pixels';
import { RoomObject } from '@/home/RoomObject';
import { TodayDialog } from '@/home/TodayDialog';
import { useSession, type Me } from '@/session/SessionProvider';
import { monthOf, parseDate, todayKey } from '@/schedule/dates';
import type { CalendarDay } from '@/schedule/types';
import { useCalendarMonth } from '@/schedule/useCalendarMonth';
import { Text } from '@/ui/text';
import { colors, fonts, roomColors } from '@/ui/theme';

/**
 * T-01 홈: 도트로 그린 둘만의 방(홈 스토리보드, 2027-01-01 사람 결정).
 * 간판(D-day), 벽 달력(캘린더), 벽시계(만날 시간), 메모판(할 일), 다이어리(추억), 두 사람, 대화창(오늘 일정).
 * 아래 메뉴는 없다. 방의 물건을 눌러 드나든다. 꾸밈은 창문뿐이고 나중에 직접 꾸민다(2027-01-01 사람 결정).
 * 오른쪽 위 설정 버튼으로 설정(P-01)에 들어간다(설정 스토리보드 결정 1).
 */
export default function HomeScreen() {
  const { me, reloadMe } = useSession();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  // 다른 화면에 있는 동안 상대가 연결했거나 머리 모양을 바꿨을 수 있어서 홈에 올 때마다 다시 읽는다
  useFocusEffect(
    useCallback(() => {
      reloadMe();
    }, [reloadMe]),
  );

  return (
    <View
      style={styles.screen}
      onLayout={({ nativeEvent }) => {
        const { width, height } = nativeEvent.layout;
        setSize((previous) => (previous?.width === width && previous.height === height ? previous : { width, height }));
      }}
    >
      {me && size ? <Room me={me} width={size.width} height={size.height} /> : null}
    </View>
  );
}

function Room({ me, width, height }: { me: Me; width: number; height: number }) {
  const couple = me.couple;
  const insets = useSafeAreaInsets();
  const layout = roomLayout({ width, height, safeTop: insets.top, safeBottom: insets.bottom, solo: !couple });
  const still = useReduceMotion();
  const clock = useRoomClock(still);
  const [party, setParty] = useState(false);

  const today = todayKey();
  const calendar = useCalendarMonth(monthOf(today));
  const { refresh } = calendar;
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );
  // 오늘 날짜칸의 일정 목록과 색은 서버가 정한다
  const day = calendar.data?.days.find((item) => item.date === today);
  const byId = new Map((calendar.data?.schedules ?? []).map((schedule) => [schedule.id, schedule]));
  const schedules = (day?.scheduleIds ?? []).flatMap((id) => byId.get(id) ?? []);

  const { unit } = layout;
  const shared = { unit, clock, still };
  const celebrating = party && couple != null;
  return (
    <ScrollView alwaysBounceVertical={false} contentContainerStyle={{ minHeight: height }} style={styles.scroll}>
      <Image source={art.room} style={[styles.absolute, layout.room]} />
      {celebrating ? <Image source={art.bunting} style={[styles.absolute, layout.bunting]} /> : null}
      <View style={[styles.top, { top: insets.top + (layout.small ? -4 : 2) }]}>
        <Text maxFontSizeMultiplier={ROOM_FONT_SCALE} style={styles.brand}>
          울두리
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="설정"
          onPress={() => router.push('/settings')}
          style={styles.gear}
        >
          <Ionicons name="settings-outline" size={24} color={colors.text} />
        </Pressable>
      </View>
      {couple ? <CoupleSign couple={couple} layout={layout} onParty={setParty} /> : <SoloSign layout={layout} />}
      <RoomObject
        {...shared}
        frame={layout.calendar}
        image={art.calendar}
        glow={art.calendarGlow}
        turn={0}
        lines={['캘린더']}
        labelWidth={56}
        labelTop={37.33}
        accessibilityLabel="캘린더 열기"
        onPress={() => router.push('/calendar')}
      >
        <WallDate today={today} day={day} unit={unit * CALENDAR_SCALE} />
      </RoomObject>
      {couple ? (
        <MeetClock {...shared} layout={layout} />
      ) : (
        <RoomObject
          {...shared}
          frame={layout.clock}
          image={art.clock}
          glow={art.clockGlow}
          turn={0.5}
          lines={['만날 시간']}
          labelWidth={70}
          labelTop={27}
          accessibilityLabel="만날 시간 열기"
          onPress={() => router.push('/meet')}
        />
      )}
      <RoomObject
        {...shared}
        frame={layout.todo}
        image={art.todo}
        glow={art.todoGlow}
        turn={0.25}
        lines={['할 일']}
        labelWidth={52}
        labelTop={37}
        accessibilityLabel="할 일 열기"
        onPress={() => router.push('/todo')}
      />
      <People
        // 혼자일 때는 초대한 사람 색(주황)이다. 캘린더의 내 일정 색과 같다
        me={{ nickname: me.nickname, hairStyle: me.hairStyle, role: couple?.me.role ?? 'INVITER' }}
        partner={
          couple
            ? { nickname: couple.partner.nickname, hairStyle: couple.partnerHairStyle, role: couple.partner.role }
            : null
        }
        layout={layout}
        clock={clock}
        still={still}
        party={celebrating}
      />
      <Diary {...shared} meId={me.id} inCouple={couple != null} layout={layout} />
      {celebrating ? <Image source={art.cake} style={[styles.absolute, styles.untouchable, layout.cake]} /> : null}
      <View style={[styles.dialog, { marginTop: layout.dialogTop + 3, marginBottom: layout.dialogBottom + 3 }]}>
        <TodayDialog
          title={`오늘 ${couple ? '우리' : '내'} 일정`}
          today={today}
          status={calendar.status}
          schedules={schedules}
          small={layout.small}
        />
      </View>
    </ScrollView>
  );
}

type Shared = { unit: number; clock: Animated.Value; still: boolean };

/** 벽 달력의 달, 날짜, 오늘 일정 색 점. 색은 서버가 준 오늘 칸의 색과 점 그대로다(일정 AC-9-1~9-3). */
function WallDate({ today, day, unit }: { today: string; day: CalendarDay | undefined; unit: number }) {
  const date = parseDate(today);
  const fills = !day || day.fill === 'NONE' ? [] : day.fill === 'BOTH' ? (['INVITER', 'INVITEE'] as const) : [day.fill];
  const dots = [...fills, ...(day?.dots ?? [])];
  return (
    <>
      <View style={[styles.wall, { top: 6 * unit }]}>
        <PixelNumber value={date.month} cell={unit} color="#FFFDF8" />
      </View>
      <View style={[styles.wall, { top: 17 * unit }]}>
        <PixelNumber value={date.day} cell={3 * unit} color="#3A2A1C" />
      </View>
      <View style={[styles.wall, { top: 36 * unit, gap: 2 * unit }]}>
        {dots.map((who) => (
          <View key={who} style={{ width: 5 * unit, height: 5 * unit, backgroundColor: roomColors[who] }} />
        ))}
      </View>
    </>
  );
}

/** 벽시계와 이번 주 가장 가까운 만날 시간(만날 시간 스토리보드 결정 1). 서버가 준 이번 주의 첫 빈 시간이다. */
function MeetClock({ layout, ...shared }: Shared & { layout: RoomLayout }) {
  const week = useFreeTime(0);
  const { refresh } = week;
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const failed = week.status === 'error';
  let lines = ['만날 시간'];
  if (failed) {
    lines = ['못 불러왔어요', '다시 시도'];
  } else if (week.data) {
    const found = nearestFree(week.data);
    if (found) {
      const { month, day } = parseDate(found.day.date);
      const label = found.day.date === todayOf(week.data) ? '오늘' : `${month}월 ${day}일`;
      lines = [
        `${label} (${weekdayOf(found.day.date)})`,
        found.day.status === 'ALL_DAY' ? '하루 종일' : `${slotStart(found.slot, found.day.date)}부터`,
      ];
    } else {
      lines = ['이번 주는', '빈 시간 없음'];
    }
  }
  return (
    <RoomObject
      {...shared}
      frame={layout.clock}
      image={art.clock}
      glow={art.clockGlow}
      turn={0.5}
      lines={lines}
      labelWidth={lines.length === 1 ? 70 : 86}
      labelTop={27}
      accessibilityLabel={
        failed
          ? '만날 시간을 불러오지 못했어요, 다시 시도'
          : lines.length === 1
            ? '만날 시간 열기'
            : `만날 시간 열기, 이번 주 가장 가까운 만날 시간 ${lines.join(' ')}`
      }
      onPress={failed ? week.retry : () => router.push('/meet')}
    />
  );
}

/** 바닥의 다이어리. 상대의 새 추억이 있으면 반짝이고 말풍선이 뜨며, 누르면 그 추억으로 간다(피드 AC-28). */
function Diary({ meId, inCouple, layout, ...shared }: Shared & { meId: number; inCouple: boolean; layout: RoomLayout }) {
  const fresh = useNewMemory(meId, inCouple);
  const openFresh = () => {
    if (fresh) {
      router.push(`/memory/${fresh.id}`);
    }
  };
  const { diary } = layout;
  return (
    <>
      <RoomObject
        {...shared}
        frame={diary}
        image={art.diary}
        glow={art.diaryGlow}
        turn={0.75}
        lines={['추억']}
        labelWidth={44}
        labelTop={34}
        accessibilityLabel={fresh ? '새 추억 열기' : '추억 열기'}
        onPress={fresh ? openFresh : () => router.push('/feed')}
      />
      {fresh ? (
        <>
          {layout.sparkles.map((frame, index) => (
            <Image key={index} source={art.sparkle} style={[styles.absolute, styles.untouchable, frame]} />
          ))}
          {/* 연인의 얼굴을 가리지 않게 두 줄로 다이어리 바로 위에 띄운다 */}
          <Pressable
            accessibilityRole="button"
            onPress={openFresh}
            hitSlop={8}
            style={[styles.bubble, { top: diary.top - 54, right: 9 }]}
          >
            <PixelBox color={colors.accent} style={styles.bubbleBox}>
              <Text numberOfLines={2} maxFontSizeMultiplier={ROOM_FONT_SCALE} style={styles.bubbleText}>
                {subject(fresh.author.nickname)} 새 추억을{'\n'}남겼어요
              </Text>
            </PixelBox>
            <View style={styles.tail} />
          </Pressable>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.wall },
  scroll: { flex: 1 },
  absolute: { position: 'absolute' },
  untouchable: { pointerEvents: 'none' },
  top: {
    position: 'absolute',
    left: 10,
    right: 10,
    height: 44,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'box-none',
  },
  brand: { fontSize: 19, lineHeight: 28, fontFamily: fonts.title, color: colors.accent },
  gear: { position: 'absolute', right: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  wall: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  bubble: { position: 'absolute' },
  bubbleBox: { paddingVertical: 4, paddingHorizontal: 8 },
  bubbleText: { fontSize: 12.5, lineHeight: 17, textAlign: 'center', color: colors.accent },
  tail: { position: 'absolute', bottom: -9, right: 44, width: 15, height: 6, backgroundColor: colors.accent },
  dialog: { flexGrow: 1, marginHorizontal: 18 },
});
