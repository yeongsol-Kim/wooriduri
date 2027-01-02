import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { PixelBox } from '@/home/pixels';
import { longDate } from '@/schedule/dates';
import type { Schedule } from '@/schedule/types';
import { Chip, timeLines, useShortOwnerLabel } from '@/schedule/ui';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';

/** 홈에는 오늘 일정을 2개까지 보여 준다(일정 AC-33). 나머지는 캘린더에서 본다. */
const SHOWN = 2;

/** 방 아래 대화창의 오늘 일정(일정 AC-23, 33). 어떤 일정이 오늘인지와 순서는 서버가 준 그대로다. */
export function TodayDialog({
  title,
  today,
  status,
  schedules,
  small,
}: {
  title: string;
  today: string;
  status: 'loading' | 'error' | 'ready';
  schedules: Schedule[];
  small: boolean;
}) {
  const more = schedules.length - SHOWN;
  const link = (
    <Pressable accessibilityRole="button" hitSlop={13} onPress={() => router.push('/calendar')} style={styles.link}>
      <Text style={styles.linkLabel}>{more > 0 ? `외 ${more}개 더 보기` : '캘린더에서 보기'}</Text>
    </Pressable>
  );
  const message =
    status === 'error' ? '일정을 불러오지 못했어요' : status === 'ready' && schedules.length === 0 ? '오늘은 일정이 없어요' : null;
  return (
    <PixelBox color="#8A6A45" style={[styles.dialog, small && styles.dialogSmall]}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {small ? link : <Text style={styles.date}>{longDate(today)}</Text>}
      </View>
      <View style={styles.body}>
        {message ? <Text style={styles.message}>{message}</Text> : null}
        {schedules.slice(0, SHOWN).map((schedule) => (
          <Row key={schedule.id} schedule={schedule} day={today} />
        ))}
      </View>
      {small ? null : link}
    </PixelBox>
  );
}

function Row({ schedule, day }: { schedule: Schedule; day: string }) {
  const shortLabel = useShortOwnerLabel();
  const [time] = timeLines(schedule, day);
  const isPrivate = schedule.visibility === 'PRIVATE';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${time} ${isPrivate ? '나만 보기 ' : ''}${schedule.title}, ${shortLabel(schedule)}`}
      onPress={() => router.push(`/schedule/${schedule.id}`)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <Text style={styles.time}>{time}</Text>
      {isPrivate ? <Ionicons name="lock-closed-outline" size={13} color={colors.text} /> : null}
      <Text numberOfLines={1} style={styles.name}>
        {schedule.title}
      </Text>
      <Chip label={shortLabel(schedule)} schedule={schedule} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dialog: { flexGrow: 1, paddingVertical: 11, paddingHorizontal: 15, gap: 6 },
  dialogSmall: { paddingVertical: 8, paddingHorizontal: 14, gap: 4 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 15, lineHeight: 22, fontFamily: fonts.title, color: colors.text },
  date: { fontSize: 12, color: colors.subtext },
  body: { flexGrow: 1, justifyContent: 'center' },
  message: { fontSize: 14, lineHeight: 21, color: colors.subtext },
  row: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 8 },
  time: { minWidth: 46, fontSize: 14, color: colors.subtext },
  name: { flex: 1, fontSize: 14, color: colors.text },
  link: { alignSelf: 'flex-start' },
  linkLabel: { fontSize: 12.5, lineHeight: 18, color: colors.accent },
});
