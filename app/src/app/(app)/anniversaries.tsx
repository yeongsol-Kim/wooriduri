import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StartedOnSheet } from '@/dday/StartedOnSheet';
import { anniversaryName, fullDate, fullDateWithWeekday } from '@/dday/describe';
import { useDday } from '@/dday/useDday';
import { BackButton } from '@/ui/components';
import { colors } from '@/ui/theme';

/**
 * D-01 기념일 목록(D-day AC-5, 9, 스토리보드 결정 4). 다가오는 기념일 5개는 서버가 준 순서 그대로다.
 * 설정 화면(P-03)이 생기기 전까지 사귄 날은 여기 아래에서 바꾼다.
 */
export default function AnniversariesScreen() {
  const dday = useDday();
  const { refresh } = dday;
  const [picking, setPicking] = useState(false);
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <BackButton />
        <Text accessibilityRole="header" style={styles.title}>
          기념일
        </Text>
      </View>
      {dday.status === 'loading' ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
      ) : dday.status === 'error' || !dday.data ? (
        <View style={styles.center}>
          <Text style={styles.sub}>기념일을 불러오지 못했어요</Text>
          <Pressable accessibilityRole="button" onPress={dday.retry} style={styles.retry}>
            <Text style={styles.retryLabel}>다시 시도</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {dday.data.dayCount != null && dday.data.startedOn ? (
            <View style={styles.summary}>
              <Text style={styles.countLine}>
                우리 함께한 지 <Text style={styles.count}>{dday.data.dayCount}일째</Text>
              </Text>
              <Text style={styles.sub}>사귄 날 {fullDate(dday.data.startedOn)}</Text>
            </View>
          ) : (
            <View style={styles.summary}>
              <Text style={styles.sub}>사귄 날을 정하면 다가오는 기념일이 보여요</Text>
            </View>
          )}
          {dday.data.todayAnniversaries.length > 0 ? (
            <>
              <Text accessibilityRole="header" style={styles.section}>
                오늘
              </Text>
              {dday.data.todayAnniversaries.map((anniversary) => (
                <Row key={`${anniversary.kind}-${anniversary.number}`} name={anniversaryName(anniversary)} date={fullDateWithWeekday(anniversary.date)} left="오늘" />
              ))}
            </>
          ) : null}
          {dday.data.upcoming.length > 0 ? (
            <Text accessibilityRole="header" style={styles.section}>
              다가오는 기념일
            </Text>
          ) : null}
          {dday.data.upcoming.map((anniversary) => (
            <Row
              key={`${anniversary.kind}-${anniversary.number}`}
              name={anniversaryName(anniversary)}
              date={fullDateWithWeekday(anniversary.date)}
              left={`D-${anniversary.daysLeft}`}
            />
          ))}
          <View style={{ flexGrow: 1 }} />
          <Pressable accessibilityRole="button" onPress={() => setPicking(true)} style={styles.change}>
            <Text style={styles.changeLabel}>{dday.data.startedOn ? '사귄 날 바꾸기' : '사귄 날 정하기'}</Text>
          </Pressable>
          <StartedOnSheet
            visible={picking}
            initial={dday.data.startedOn ?? null}
            onSave={dday.saveStartedOn}
            onClose={() => setPicking(false)}
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Row({ name, date, left }: { name: string; date: string; left: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowName}>{name}</Text>
      <Text style={styles.rowDate}>{date}</Text>
      <Text style={styles.rowLeft}>{left}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.backgroundMuted },
  header: { height: 56, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  content: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap: 12 },
  summary: { gap: 6, paddingVertical: 20, paddingHorizontal: 22, borderRadius: 20, backgroundColor: colors.accentSoft },
  countLine: { fontSize: 16, color: colors.text },
  count: { fontSize: 26, fontWeight: '700', color: colors.accent },
  sub: { fontSize: 14, lineHeight: 21, color: colors.subtext },
  section: { marginTop: 8, fontSize: 15, fontWeight: '700', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, paddingHorizontal: 18, borderRadius: 14, backgroundColor: colors.background },
  rowName: { width: 64, fontSize: 17, fontWeight: '700', color: colors.text },
  rowDate: { flex: 1, fontSize: 14, color: colors.subtext },
  rowLeft: { fontSize: 15, fontWeight: '700', color: colors.accent },
  change: { height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  changeLabel: { fontSize: 16, fontWeight: '700', color: colors.accent },
  center: { alignItems: 'center', gap: 8, marginTop: 40 },
  retry: { minHeight: 44, paddingHorizontal: 20, justifyContent: 'center' },
  retryLabel: { fontSize: 15, fontWeight: '700', color: colors.accent },
});
