import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { StartedOnSheet } from '@/dday/StartedOnSheet';
import { joinedNames, nextLine } from '@/dday/describe';
import { useDday } from '@/dday/useDday';
import { displayName } from '@/format';
import type { Me } from '@/session/SessionProvider';
import { colors } from '@/ui/theme';

type Couple = NonNullable<Me['couple']>;

/**
 * 홈의 D-day 카드(D-day AC-2~4, 10, 스토리보드 Main·Home-Today·Home-NoDate). 숫자와 기념일은 서버가 준 그대로다.
 * 누르면 기념일 목록(D-01). 사귄 날이 없으면 "사귄 날을 알려주세요"로 바로 고른다.
 */
export function DdayCard({ couple }: { couple: Couple }) {
  const dday = useDday();
  const { refresh } = dday;
  const [picking, setPicking] = useState(false);
  // 상대가 사귄 날을 바꿨을 수 있어서 홈에 올 때마다 다시 읽는다(AC-9)
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const names = (
    <View style={styles.pair}>
      <Text style={styles.name}>{displayName(couple.me)}</Text>
      <Ionicons name="heart" size={20} color={colors.accent} accessibilityLabel="연결됨" />
      <Text style={styles.name}>{displayName(couple.partner)}</Text>
    </View>
  );

  if (dday.status === 'loading') {
    return <View style={styles.card}>{names}</View>;
  }
  if (dday.status === 'error' || !dday.data) {
    return (
      <View style={styles.card}>
        {names}
        <Pressable accessibilityRole="button" onPress={dday.retry} style={styles.retry}>
          <Text style={styles.sub}>D-day를 불러오지 못했어요 · 다시 시도</Text>
        </Pressable>
      </View>
    );
  }

  const data = dday.data;
  if (data.dayCount == null) {
    return (
      <View style={styles.card}>
        {names}
        <Text style={styles.sub}>사귄 날을 정하면 며칠째인지와 다가오는 기념일이 보여요</Text>
        <Pressable accessibilityRole="button" onPress={() => setPicking(true)} style={styles.button}>
          <Text style={styles.buttonLabel}>사귄 날을 알려주세요</Text>
        </Pressable>
        <StartedOnSheet visible={picking} initial={null} onSave={dday.saveStartedOn} onClose={() => setPicking(false)} />
      </View>
    );
  }

  const next = nextLine(data);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="기념일 목록을 열어요"
      onPress={() => router.push('/anniversaries')}
      style={styles.card}
    >
      <View style={styles.top}>
        {names}
        <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
      </View>
      {data.todayAnniversaries.length > 0 ? (
        <>
          <Text style={styles.todayLine}>
            오늘은 <Text style={{ color: colors.accent }}>{joinedNames(data.todayAnniversaries)}</Text>이에요
          </Text>
          <Text style={styles.sub}>
            우리 함께한 지 {data.dayCount}일째{next ? ` · ${next}` : ''}
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.countLine}>
            우리 함께한 지 <Text style={styles.count}>{data.dayCount}일째</Text>
          </Text>
          {next ? <Text style={styles.sub}>{next}</Text> : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 22, borderRadius: 20, backgroundColor: colors.accentSoft },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flexShrink: 1 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  countLine: { fontSize: 16, color: colors.text },
  count: { fontSize: 30, fontWeight: '700', color: colors.accent },
  todayLine: { fontSize: 22, fontWeight: '700', color: colors.text },
  sub: { fontSize: 14, lineHeight: 21, color: colors.subtext },
  retry: { minHeight: 44, justifyContent: 'center' },
  button: { alignSelf: 'flex-start', height: 44, paddingHorizontal: 18, borderRadius: 12, justifyContent: 'center', backgroundColor: colors.accent },
  buttonLabel: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
});
