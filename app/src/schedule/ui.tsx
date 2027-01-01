import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useSession } from '@/session/SessionProvider';
import { clock24, localDateOf, monthCells, parseDate, todayKey, weekdayLabels } from '@/schedule/dates';
import type { CalendarDay, Schedule } from '@/schedule/types';
import { colors, personColors, todoDotColors } from '@/ui/theme';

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

/** 캘린더의 일정 한 줄. */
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
                  isToday && styles.today,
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

/** 아래에서 올라오는 시트. 삭제 확인, 날짜·시각 고르기에 쓴다. */
export function BottomSheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="닫기" style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>{children}</View>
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
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'center' },
  chipLarge: { paddingHorizontal: 12, alignSelf: 'flex-start' },
  chipText: { fontSize: 12, fontWeight: '700' },
  chipTextLarge: { fontSize: 13 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: '#ECEDEF',
  },
  rowTime: { width: 56 },
  rowTimeTop: { fontSize: 14, fontWeight: '700', color: colors.text },
  rowTimeBottom: { fontSize: 12, color: colors.subtext },
  rowBody: { flex: 1, gap: 2 },
  rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowTitle: { flexShrink: 1, fontSize: 15, fontWeight: '500', color: colors.text },
  rowSub: { fontSize: 13, color: colors.subtext },
  grid: { gap: 6 },
  week: { flexDirection: 'row', gap: 6 },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '500', color: colors.subtext },
  cell: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    overflow: 'hidden',
  },
  halves: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row' },
  outside: { fontSize: 14, color: '#80868B' },
  todoDots: { flexDirection: 'row', gap: 2, height: 4 },
  todoDot: { width: 4, height: 4, borderRadius: 2 },
  dayNumber: { fontSize: 14, fontWeight: '500', color: colors.text },
  today: { borderWidth: 1.5, borderColor: colors.accent },
  todayNumber: { fontWeight: '700', textDecorationLine: 'underline' },
  selected: { borderWidth: 2, borderColor: colors.text },
  dots: { flexDirection: 'row', gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(32, 33, 36, 0.5)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 36,
    gap: 12,
  },
  centerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(32, 33, 36, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.background,
    borderRadius: 20,
    padding: 24,
    gap: 12,
  },
});
