import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DdayCard } from '@/dday/DdayCard';
import { NewMemoryCard } from '@/feed/NewMemoryCard';
import { MeetCard } from '@/freetime/MeetCard';
import { useSession } from '@/session/SessionProvider';
import { longDate, monthOf, todayKey } from '@/schedule/dates';
import { ScheduleRow } from '@/schedule/ui';
import { useCalendarMonth } from '@/schedule/useCalendarMonth';
import { colors } from '@/ui/theme';

/**
 * T-01 홈. D-day(커플일 때), 상대의 새 추억(커플일 때), 오늘 일정, 이번 주 가장 가까운 만날 시간(커플일 때).
 * 오른쪽 위 설정 버튼으로 설정(P-01)에 들어간다(설정 스토리보드 결정 1).
 */
export default function HomeScreen() {
  const { me, reloadMe } = useSession();

  // 다른 화면에 있는 동안 상대가 연결했을 수 있어서 홈에 올 때마다 다시 읽는다
  useFocusEffect(
    useCallback(() => {
      reloadMe();
    }, [reloadMe]),
  );

  const couple = me?.couple;
  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.screen}>
        <View style={styles.top}>
          <Text style={styles.brand}>우리두리</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="설정"
            onPress={() => router.push('/settings')}
            style={styles.gear}
          >
            <Ionicons name="settings-outline" size={24} color={colors.text} />
          </Pressable>
        </View>
        {couple ? (
          <>
            <DdayCard couple={couple} />
            {me ? <NewMemoryCard meId={me.id} /> : null}
          </>
        ) : (
          <View style={[styles.card, { backgroundColor: colors.accentSoft }]}>
            <Text style={styles.cardTitle}>연인과 연결해 보세요</Text>
            <Text style={styles.sub}>연결하면 D-day, 둘의 일정, 만날 시간을 함께 볼 수 있어요</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SmallButton label="초대하기" filled onPress={() => router.push('/invite')} />
              <SmallButton label="코드 입력하기" onPress={() => router.push('/code')} />
            </View>
          </View>
        )}
        <TodayCard title={`오늘 ${couple ? '우리' : '내'} 일정`} />
        {couple ? <MeetCard /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

/** 오늘 일정(스토리보드 Home-Couple, Home-Solo). 오늘 날짜칸의 일정 목록은 서버가 정한다. */
function TodayCard({ title }: { title: string }) {
  const today = todayKey();
  const calendar = useCalendarMonth(monthOf(today));
  const { refresh } = calendar;
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const day = calendar.data?.days.find((item) => item.date === today);
  const byId = new Map((calendar.data?.schedules ?? []).map((schedule) => [schedule.id, schedule]));
  const schedules = (day?.scheduleIds ?? []).flatMap((id) => byId.get(id) ?? []);

  return (
    <View style={[styles.card, { backgroundColor: colors.background }]}>
      <View style={{ gap: 2 }}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {title}
        </Text>
        <Text style={styles.sub}>{longDate(today)}</Text>
      </View>
      {calendar.status === 'loading' ? (
        <ActivityIndicator color={colors.accent} style={{ alignSelf: 'flex-start' }} />
      ) : calendar.status === 'error' ? (
        <Text style={styles.sub}>일정을 불러오지 못했어요</Text>
      ) : schedules.length === 0 ? (
        <Text style={styles.sub}>오늘은 일정이 없어요</Text>
      ) : (
        <View style={{ gap: 8 }}>
          {schedules.map((schedule) => (
            <ScheduleRow
              key={schedule.id}
              schedule={schedule}
              day={today}
              onPress={() => router.push(`/schedule/${schedule.id}`)}
            />
          ))}
        </View>
      )}
      <Pressable accessibilityRole="button" onPress={() => router.navigate('/calendar')} style={styles.link}>
        <Text style={styles.linkLabel}>캘린더에서 보기</Text>
      </Pressable>
    </View>
  );
}

function SmallButton({ label, filled, onPress }: { label: string; filled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.smallButton, filled ? { backgroundColor: colors.accent } : styles.smallOutline]}
    >
      <Text style={[styles.smallLabel, { color: filled ? '#FFFFFF' : colors.accent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.backgroundMuted },
  screen: { flexGrow: 1, padding: 20, gap: 20 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontSize: 20, fontWeight: '700', color: colors.accent, paddingVertical: 10 },
  gear: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  card: { gap: 12, padding: 22, borderRadius: 20 },
  cardTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 14, lineHeight: 21, color: colors.subtext },
  smallButton: { flex: 1, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  smallOutline: { borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.background },
  smallLabel: { fontSize: 15, fontWeight: '700' },
  link: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  linkLabel: { fontSize: 14, fontWeight: '500', color: colors.accent },
});
