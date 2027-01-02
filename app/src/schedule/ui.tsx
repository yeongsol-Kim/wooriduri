import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/session/SessionProvider';
import { clock24, localDateOf, monthCells, parseDate, todayKey, weekdayLabels } from '@/schedule/dates';
import type { CalendarDay, Schedule } from '@/schedule/types';
import { Text } from '@/ui/text';
import { colors, fonts, personColors, todoDotColors } from '@/ui/theme';

/** 칩에 쓸 색과 글자. 우리 일정은 노랑, 내 일정은 만든 사람의 색이다. 색은 서버가 준 역할(owner.role)로 고른다. */
export function chipStyle(schedule: Schedule) {
  return schedule.kind === 'COUPLE' ? personColors.COUPLE : personColors[schedule.owner.role];
}

export function Chip({ label, schedule, large }: { label: string; schedule: Schedule; large?: boolean }) {
  const palette = chipStyle(schedule);
  return (
    <View style={[styles.chip, large && styles.chipLarge, { backgroundColor: palette.chip }]}>
      <Text style={[styles.chipText, large && styles.chipTextLarge, { color: palette.chipText }]}>{label}</Text>
    </View>
  );
}

/** 목록의 짧은 칩: "함께", 만든 사람 닉네임, 커플이 아니면 "나". 닉네임이 "우리"인 사람과 헷갈리지 않게 "함께"로 쓴다(일정 AC-7). */
export function useShortOwnerLabel() {
  const { me } = useSession();
  return (schedule: Schedule) => {
    if (schedule.kind === 'COUPLE') {
      return '함께';
    }
    return me?.couple ? schedule.owner.nickname : '나';
  };
}

/**
 * 목록에서 그날의 시간 칸. 그날 시작하지 않은 일정(전날부터 이어짐)은 "이어서", 그날 안 끝나면 끝 날짜를 보여 준다.
 */
export function timeLines(schedule: Schedule, day: string): [string, string | null] {
  if (schedule.allDay || !schedule.startAt) {
    return ['종일', null];
  }
  const startsToday = localDateOf(schedule.startAt) === day;
  const top = startsToday ? clock24(schedule.startAt) : '이어서';
  if (!schedule.endAt) {
    return [`${top}~`, null];
  }
  const endDay = localDateOf(schedule.endAt);
  if (endDay === day) {
    return [top, `~${clock24(schedule.endAt)}`];
  }
  const { month, day: date } = parseDate(endDay);
  return [top, `~${month}/${date}`];
}

/** 캘린더의 일정 한 줄. 줄 사이는 가는 선으로 나눈다. */
export function ScheduleRow({ schedule, day, onPress }: { schedule: Schedule; day: string; onPress: () => void }) {
  const shortLabel = useShortOwnerLabel();
  const [top, bottom] = timeLines(schedule, day);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${top} ${schedule.visibility === 'PRIVATE' ? '나만 보기 ' : ''}${schedule.title}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.rowTime}>
        <Text style={styles.rowTimeTop}>{top}</Text>
        {bottom ? <Text style={styles.rowTimeBottom}>{bottom}</Text> : null}
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowTitleLine}>
          {/* 나만 보기 일정은 제목 앞에 자물쇠. 서버가 준 visibility로만 그린다(나만 보기 스토리보드 결정 3) */}
          {schedule.visibility === 'PRIVATE' ? (
            <Ionicons name="lock-closed-outline" size={14} color={colors.text} accessibilityLabel="나만 보기" />
          ) : null}
          <Text style={styles.rowTitle} numberOfLines={1}>
            {schedule.title}
          </Text>
        </View>
        {schedule.location ? (
          <Text style={styles.rowSub} numberOfLines={1}>
            {schedule.location}
          </Text>
        ) : null}
      </View>
      <Chip label={shortLabel(schedule)} schedule={schedule} />
    </Pressable>
  );
}

const FILL: Record<CalendarDay['fill'], string> = {
  NONE: colors.background,
  INVITER: personColors.INVITER.fill,
  INVITEE: personColors.INVITEE.fill,
  BOTH: colors.background,
  COUPLE: personColors.COUPLE.fill,
};

/**
 * 달력. 그달 칸의 색, 점, 할 일 체크는 서버가 준 days 그대로 그린다(일정 AC-9-1~9-5, 할 일 AC-11, 11-1).
 * days가 없으면(불러오는 중) 칠하지 않는다.
 * 앞뒤 달 칸은 흐리게만 보여 주고 칠하지 않는다.
 */
export function MonthGrid({
  month,
  days,
  selected,
  onSelect,
  fillNames = { INVITER: '내', INVITEE: '상대' },
}: {
  month: string;
  days: CalendarDay[] | null;
  selected: string;
  onSelect: (key: string) => void;
  /** 칸 색을 화면 읽기 이름표로도 알려 줄 때 쓰는 이름. 캘린더 범례와 같다 */
  fillNames?: FillNames;
}) {
  const today = todayKey();
  const byDate = new Map((days ?? []).map((day) => [day.date, day]));
  const cells = monthCells(month);
  return (
    <View style={styles.grid}>
      <View style={styles.week}>
        {weekdayLabels.map((label) => (
          <Text key={label} style={styles.weekday}>
            {label}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, row) => (
        <View key={row} style={styles.week}>
          {cells.slice(row * 7, row * 7 + 7).map((cell) => {
            if (!cell.inMonth) {
              return (
                <View key={cell.key} style={styles.cell}>
                  <Text style={styles.outside}>{cell.day}</Text>
                </View>
              );
            }
            const info = byDate.get(cell.key);
            const isToday = cell.key === today;
            const isSelected = cell.key === selected;
            return (
              <Pressable
                key={cell.key}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${cell.day}일${isToday ? ', 오늘' : ''}${fillLabel(info?.fill ?? 'NONE', fillNames)}${todoLabel(info?.todoDots ?? [])}`}
                onPress={() => onSelect(cell.key)}
                style={[
                  styles.cell,
                  { backgroundColor: info ? FILL[info.fill] : colors.background },
                  isSelected && styles.selected,
                ]}
              >
                {info?.fill === 'BOTH' ? (
                  <View style={styles.halves} pointerEvents="none">
                    <View style={{ flex: 1, backgroundColor: personColors.INVITER.fill }} />
                    <View style={{ flex: 1, backgroundColor: personColors.INVITEE.fill }} />
                  </View>
                ) : null}
                <Text style={[styles.dayNumber, isToday && styles.todayNumber]}>{cell.day}</Text>
                {/* 할 일 점: 서버가 준 순서와 개수 그대로(우리 먼저, 최대 3개). 사람 점은 그 아래 */}
                <View style={styles.todoDots}>
                  {(info?.todoDots ?? []).map((kind, i) => (
                    <View key={i} style={[styles.todoDot, { backgroundColor: todoDotColors[kind] }]} />
                  ))}
                </View>
                <View style={styles.dots}>
                  {(info?.dots ?? []).map((role) => (
                    <View key={role} style={[styles.dot, { backgroundColor: personColors[role].dot }]} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** 할 일 점의 읽기 문구. 점은 3개까지라 개수는 읽지 않는다. 예: ", 우리 할 일 마감, 내 할 일 마감" */
export type FillNames = { INVITER: string; INVITEE: string };

/** 칸 색(서버 값)을 범례와 같은 말로 옮긴다. 색을 볼 수 없는 화면 읽기에서도 누구 일정인지 알 수 있게 한다 */
function fillLabel(fill: CalendarDay['fill'], names: FillNames): string {
  switch (fill) {
    case 'INVITER':
      return `, ${names.INVITER} 일정`;
    case 'INVITEE':
      return `, ${names.INVITEE} 일정`;
    case 'BOTH':
      return `, ${names.INVITER}·${names.INVITEE} 일정`;
    case 'COUPLE':
      return ', 우리 일정';
    default:
      return '';
  }
}

function todoLabel(dots: readonly ('PERSONAL' | 'COUPLE')[]): string {
  return `${dots.includes('COUPLE') ? ', 우리 할 일 마감' : ''}${dots.includes('PERSONAL') ? ', 내 할 일 마감' : ''}`;
}

/** 아래에서 올라오는 시트. 날짜·시각 고르기에 쓴다. 화면보다 길면(큰 글자) 안에서 밀어 본다. */
export function BottomSheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="닫기" style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { maxHeight: height - insets.top - 20 }]}>
        <ScrollView
          alwaysBounceVertical={false}
          contentContainerStyle={[styles.sheetBody, { paddingBottom: Math.max(insets.bottom, 24) }]}
        >
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** 가운데 뜨는 알림. 수정 충돌에 쓴다. 바깥을 눌러도 닫히지 않는다. */
export function CenterDialog({ visible, children }: { visible: boolean; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.centerBackdrop}>
        <View accessibilityRole="alert" style={styles.dialog}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, alignSelf: 'center' },
  chipLarge: { paddingHorizontal: 12, alignSelf: 'flex-start' },
  chipText: { fontSize: 12, lineHeight: 18 },
  chipTextLarge: { fontSize: 14, lineHeight: 21 },
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  rowTime: { width: 52 },
  rowTimeTop: { fontSize: 14, lineHeight: 20, color: colors.text },
  rowTimeBottom: { fontSize: 12.5, lineHeight: 18, color: colors.subtext },
  rowBody: { flex: 1 },
  rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowTitle: { flexShrink: 1, fontSize: 16, lineHeight: 24, color: colors.text },
  rowSub: { fontSize: 13, lineHeight: 19, color: colors.subtext },
  grid: { gap: 4 },
  week: { flexDirection: 'row', gap: 4 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, lineHeight: 26, color: colors.subtext },
  cell: { flex: 1, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  halves: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  // 이번 달 숫자와 같은 높이에 놓는다(숫자 아래에 점 자리 12가 있다)
  outside: { marginBottom: 12, fontSize: 14, lineHeight: 20, color: colors.disabled },
  todoDots: { flexDirection: 'row', gap: 2, height: 5 },
  todoDot: { width: 5, height: 5, borderRadius: 3 },
  dayNumber: { fontSize: 15, lineHeight: 20, color: colors.text },
  todayNumber: { fontFamily: fonts.title, color: colors.accent },
  selected: { borderWidth: 2, borderColor: colors.text },
  dots: { flexDirection: 'row', gap: 3, height: 6, marginTop: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.shade },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: 'hidden',
  },
  sheetBody: { paddingHorizontal: 24, paddingTop: 26, gap: 16 },
  centerBackdrop: {
    flex: 1,
    backgroundColor: colors.shade,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  dialog: {
    width: '100%',
    maxWidth: 326,
    backgroundColor: colors.background,
    borderRadius: 24,
    paddingTop: 26,
    paddingHorizontal: 22,
    paddingBottom: 22,
    gap: 8,
  },
});
