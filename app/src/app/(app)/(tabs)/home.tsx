import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { displayName } from '@/format';
import { useSession } from '@/session/SessionProvider';
import { colors } from '@/ui/theme';

/** T-01 홈. 지금은 커플 연결 상태만 보여 준다. D-day와 일정은 그 기능을 만들 때 채운다. */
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
      <View style={styles.screen}>
        <Text style={styles.brand}>우리두리</Text>
        {couple ? (
          <View style={[styles.card, { backgroundColor: colors.accentSoft }]}>
            <View style={styles.pair}>
              <Text style={styles.name}>{displayName(couple.me)}</Text>
              <Ionicons name="heart" size={20} color={colors.accent} accessibilityLabel="연결됨" />
              <Text style={styles.name}>{displayName(couple.partner)}</Text>
            </View>
            <Text style={styles.sub}>사귄 날을 정하면 여기에 D-day가 보여요</Text>
          </View>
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
        <View style={[styles.card, { backgroundColor: colors.background }]}>
          <Text style={styles.sectionTitle}>오늘 {couple ? '우리' : '내'} 일정</Text>
          <Text style={styles.sub}>일정 기능을 만들면 여기에 보여요</Text>
        </View>
      </View>
    </SafeAreaView>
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
  screen: { flex: 1, padding: 20, gap: 20 },
  brand: { fontSize: 20, fontWeight: '700', color: colors.accent, paddingVertical: 10 },
  card: { gap: 12, padding: 22, borderRadius: 20 },
  cardTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 14, lineHeight: 21, color: colors.subtext },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { fontSize: 18, fontWeight: '700', color: colors.text },
  smallButton: { flex: 1, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  smallOutline: { borderWidth: 1.5, borderColor: colors.accent, backgroundColor: colors.background },
  smallLabel: { fontSize: 15, fontWeight: '700' },
});
