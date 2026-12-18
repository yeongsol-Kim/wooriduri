import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { StartedOnSheet } from '@/dday/StartedOnSheet';
import { fullDate } from '@/dday/describe';
import { useDday } from '@/dday/useDday';
import { useSession } from '@/session/SessionProvider';
import { SettingsScreen, settingsStyles } from '@/settings/ui';
import { colors } from '@/ui/theme';

/**
 * P-03 우리 정보(D-day AC-9, 설정 스토리보드 P03-Us, P03-Sheet). 사귄 날은 홈과 같은 창으로 바꾼다(결정 5).
 * 둘만 보는 화면이라 #태그 없이 닉네임만. 커플 시간대는 보여 주지도 바꾸지도 않는다(5일차 사람 결정).
 */
export default function UsScreen() {
  const { me } = useSession();
  const dday = useDday();
  const [picking, setPicking] = useState(false);
  const couple = me?.couple;
  if (!couple) {
    return <SettingsScreen title="우리 정보" />;
  }

  const startedOn = dday.data?.startedOn ?? null;
  return (
    <SettingsScreen title="우리 정보">
      <View style={styles.card}>
        <View style={styles.pair}>
          <Text style={styles.name}>{couple.me.nickname}</Text>
          <Ionicons name="heart" size={18} color={colors.accent} accessibilityLabel="연결됨" />
          <Text style={styles.name}>{couple.partner.nickname}</Text>
        </View>
        {dday.data?.dayCount != null ? <Text style={styles.sub}>함께한 지 {dday.data.dayCount}일째</Text> : null}
      </View>
      <View style={{ gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="사귄 날 고르기 창을 열어요"
          disabled={dday.status !== 'ready'}
          onPress={() => setPicking(true)}
          style={styles.row}
        >
          <Text style={styles.rowLabel}>사귄 날</Text>
          {startedOn ? <Text style={styles.rowValue}>{fullDate(startedOn)}</Text> : null}
          <Text style={styles.action}>{startedOn ? '바꾸기' : '정하기'}</Text>
        </Pressable>
        {dday.status === 'error' ? (
          <Pressable accessibilityRole="button" onPress={dday.retry} style={styles.retry}>
            <Text style={settingsStyles.note}>사귄 날을 불러오지 못했어요 · 다시 시도</Text>
          </Pressable>
        ) : (
          <Text style={settingsStyles.note}>둘 중 누구나 바꿀 수 있어요. 바꾸면 두 사람의 홈에 바로 보여요</Text>
        )}
      </View>
      <StartedOnSheet
        visible={picking}
        initial={startedOn}
        onSave={dday.saveStartedOn}
        onClose={() => setPicking(false)}
      />
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6, paddingVertical: 20, paddingHorizontal: 18, borderRadius: 16, backgroundColor: colors.accentSoft },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 14, color: colors.subtext },
  row: {
    minHeight: 56,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: colors.background,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowLabel: { flex: 1, fontSize: 16, color: colors.text },
  rowValue: { fontSize: 15, color: colors.text },
  action: { fontSize: 14, fontWeight: '700', color: colors.accent },
  retry: { minHeight: 44, justifyContent: 'center' },
});
