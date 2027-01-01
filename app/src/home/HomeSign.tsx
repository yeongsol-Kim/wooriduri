import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { StartedOnSheet } from '@/dday/StartedOnSheet';
import { joinedNames, nextLine } from '@/dday/describe';
import { useDday } from '@/dday/useDday';
import { art } from '@/home/art';
import type { RoomLayout } from '@/home/layout';
import { ROOM_FONT_SCALE } from '@/home/pixels';
import type { Me } from '@/session/SessionProvider';
import { colors } from '@/ui/theme';

type Couple = NonNullable<Me['couple']>;

/** 나무 간판 틀. 글자는 종이 안쪽에만 놓는다. */
function Board({ layout, children }: { layout: RoomLayout; children?: ReactNode }) {
  const { sign, signHeight, unit } = layout;
  const paper = { left: 5 * unit, right: 5 * unit, top: 8 * unit + 3, height: (signHeight - 6) * unit - 6 };
  return (
    <>
      <Image source={art.signs[signHeight]} style={{ width: sign.width, height: sign.height }} />
      <View style={[styles.paper, paper]}>{children}</View>
    </>
  );
}

/**
 * 커플의 간판(D-day AC-2~4, 10, 홈 스토리보드). 숫자와 기념일은 서버가 준 그대로다.
 * 누르면 기념일 목록(D-01). 사귄 날이 없으면 "사귄 날을 알려주세요"로 바로 고른다.
 * 둘만 보는 화면이라 #태그 없이 닉네임만 보여 준다(5일차 사람 결정).
 */
export function CoupleSign({
  couple,
  layout,
  onParty,
}: {
  couple: Couple;
  layout: RoomLayout;
  /** 오늘이 기념일인지 알린다. 방을 꾸미는 데 쓴다 */
  onParty: (party: boolean) => void;
}) {
  const dday = useDday();
  const { refresh, data } = dday;
  const [picking, setPicking] = useState(false);
  // 상대가 사귄 날을 바꿨을 수 있어서 홈에 올 때마다 다시 읽는다(AC-9)
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );
  const party = (data?.todayAnniversaries.length ?? 0) > 0;
  useEffect(() => {
    onParty(party);
  }, [onParty, party]);

  const names = (
    <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={ROOM_FONT_SCALE} style={styles.names}>
      {couple.me.nickname} <Ionicons name="heart" size={12} color={colors.accent} accessibilityLabel="연결됨" />{' '}
      {couple.partner.nickname}
    </Text>
  );

  if (dday.status === 'loading') {
    return (
      <View style={[styles.sign, layout.sign]}>
        <Board layout={layout}>{names}</Board>
      </View>
    );
  }
  if (dday.status === 'error' || !data) {
    return (
      <Pressable accessibilityRole="button" onPress={dday.retry} style={[styles.sign, layout.sign]}>
        <Board layout={layout}>
          {names}
          <Line style={styles.message}>D-day를 불러오지 못했어요 · 다시 시도</Line>
        </Board>
      </Pressable>
    );
  }
  if (data.dayCount == null) {
    return (
      <View style={[styles.sign, layout.sign]}>
        <Board layout={layout}>
          {names}
          <Pressable
            accessibilityRole="button"
            onPress={() => setPicking(true)}
            hitSlop={layout.small ? 2 : 0}
            style={[styles.dateButton, layout.small && { height: 40 }]}
          >
            <Text maxFontSizeMultiplier={ROOM_FONT_SCALE} style={[styles.buttonLabel, { color: '#FFFFFF' }]}>
              사귄 날을 알려주세요
            </Text>
          </Pressable>
        </Board>
        <StartedOnSheet visible={picking} initial={null} onSave={dday.saveStartedOn} onClose={() => setPicking(false)} />
      </View>
    );
  }

  const next = nextLine(data);
  const count = `D+${data.dayCount}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="기념일 목록을 열어요"
      onPress={() => router.push('/anniversaries')}
      style={[styles.sign, layout.sign]}
    >
      <Board layout={layout}>
        {names}
        {party ? (
          <>
            <Line style={[styles.today, layout.small && styles.countSmall]}>
              오늘은 <Text style={{ color: colors.accent }}>{joinedNames(data.todayAnniversaries)}</Text>이에요
            </Line>
            <Line style={styles.sub}>{count}</Line>
          </>
        ) : (
          <>
            <Line style={[styles.count, layout.small && styles.countSmall]}>{count}</Line>
            {next ? <Line style={styles.sub}>{next}</Line> : null}
          </>
        )}
      </Board>
    </Pressable>
  );
}

/** 커플이 아닐 때의 간판(screens.md "커플이 아닐 때의 화면"). */
export function SoloSign({ layout }: { layout: RoomLayout }) {
  return (
    <View style={[styles.sign, layout.sign]}>
      <Board layout={layout}>
        <Line style={styles.soloTitle}>연인과 연결해 보세요</Line>
        <View style={styles.soloButtons}>
          <SignButton label="초대하기" filled small={layout.small} onPress={() => router.push('/invite')} />
          <SignButton label="코드 입력하기" small={layout.small} onPress={() => router.push('/code')} />
        </View>
      </Board>
    </View>
  );
}

/** 간판 한 줄. 자리를 넘으면 글자를 줄인다. */
function Line({ children, style }: { children: ReactNode; style: object }) {
  return (
    <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={ROOM_FONT_SCALE} style={style}>
      {children}
    </Text>
  );
}

function SignButton({
  label,
  filled,
  small,
  onPress,
}: {
  label: string;
  filled?: boolean;
  small: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      // 작은 화면에서는 보이는 높이만 줄이고 누르는 자리는 44를 지킨다
      hitSlop={small ? 2 : 0}
      style={[styles.signButton, small && { height: 40 }, filled ? { backgroundColor: colors.accent } : styles.outline]}
    >
      <Text maxFontSizeMultiplier={ROOM_FONT_SCALE} style={[styles.buttonLabel, { color: filled ? '#FFFFFF' : colors.accent }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sign: { position: 'absolute' },
  paper: { position: 'absolute', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  names: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.text },
  count: { fontSize: 26, lineHeight: 32, fontWeight: '700', color: colors.accent },
  countSmall: { fontSize: 22, lineHeight: 26 },
  today: { fontSize: 19, lineHeight: 28, fontWeight: '700', color: colors.text },
  sub: { fontSize: 12, lineHeight: 16, color: colors.subtext },
  message: { fontSize: 13, lineHeight: 22, color: colors.subtext },
  dateButton: {
    height: 44,
    marginTop: 3,
    paddingHorizontal: 18,
    borderRadius: 10,
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  buttonLabel: { fontSize: 15, fontWeight: '700' },
  soloTitle: { fontSize: 16, lineHeight: 20, fontWeight: '700', color: colors.text },
  soloButtons: { flexDirection: 'row', gap: 8, marginTop: 4, alignSelf: 'stretch', paddingHorizontal: 2 },
  signButton: { flex: 1, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  outline: { borderWidth: 1.5, borderColor: colors.accent, backgroundColor: '#FFFDF8' },
});
