import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { nearestFree, slotText, todayOf, weekdayOf } from '@/freetime/describe';
import { useFreeTime } from '@/freetime/useFreeTime';
import { parseDate } from '@/schedule/dates';
import { colors } from '@/ui/theme';

/** 홈의 "이번 주 가장 가까운 만날 시간"(스토리보드 결정 1). 서버가 준 이번 주의 첫 빈 시간을 보여 준다. 누르면 만날 시간 탭. */
export function MeetCard() {
  const week = useFreeTime(0);
  const { refresh } = week;
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const title = (
    <Text accessibilityRole="header" style={styles.title}>
      이번 주 가장 가까운 만날 시간
    </Text>
  );

  let body;
  if (week.status === 'loading') {
    body = <ActivityIndicator color={colors.accent} style={{ alignSelf: 'flex-start' }} />;
  } else if (week.status === 'error' || !week.data) {
    // 버튼 안에 버튼을 두지 않도록, 에러일 때는 카드 대신 "다시 시도"만 누를 수 있다(D-day 카드와 같다)
    return (
      <View style={styles.card}>
        {title}
        <Pressable accessibilityRole="button" onPress={week.retry} style={styles.retry}>
          <Text style={styles.sub}>만날 시간을 불러오지 못했어요 · 다시 시도</Text>
        </Pressable>
      </View>
    );
  } else {
    const found = nearestFree(week.data);
    if (!found) {
      body = <Text style={styles.sub}>이번 주는 둘 다 비는 시간이 없어요</Text>;
    } else {
      const { month, day } = parseDate(found.day.date);
      const label = found.day.date === todayOf(week.data) ? '오늘' : `${month}월 ${day}일`;
      body = (
        <View style={styles.found}>
          <Text style={styles.day}>
            {label} ({weekdayOf(found.day.date)})
          </Text>
          <Text style={styles.slot}>
            {found.day.status === 'ALL_DAY' ? '하루 종일 가능' : slotText(found.slot, found.day.date)}
          </Text>
        </View>
      );
    }
  }

  return (
    <Pressable accessibilityRole="button" onPress={() => router.navigate('/meet')} style={styles.card}>
      <View style={styles.top}>
        {title}
        <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
      </View>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 22, borderRadius: 20, backgroundColor: colors.background },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '700', color: colors.text, flexShrink: 1 },
  found: { flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' },
  day: { fontSize: 14, color: colors.subtext },
  slot: { fontSize: 20, fontWeight: '700', color: colors.text },
  sub: { fontSize: 14, lineHeight: 21, color: colors.subtext },
  retry: { minHeight: 44, justifyContent: 'center' },
});
