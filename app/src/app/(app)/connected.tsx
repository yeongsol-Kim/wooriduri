import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { displayName } from '@/format';
import { useSession } from '@/session/SessionProvider';
import { Body, PrimaryButton, Screen, SecondaryButton, Spacer, Title } from '@/ui/components';
import { colors } from '@/ui/theme';

/**
 * S-06 연결 완료 (D-day AC-1, 계정 AC-24).
 * 사귄 날과 계정 연결은 서버가 아직 없어서 자리만 둔다(2026-12-14 결정).
 */
export default function ConnectedScreen() {
  const { me } = useSession();
  const couple = me?.couple;
  return (
    <Screen style={{ paddingTop: 64 }}>
      <View style={{ alignItems: 'center', gap: 14 }}>
        {couple ? (
          <View style={styles.pair}>
            <Text style={[styles.chip, { backgroundColor: colors.accentSoft }]}>{displayName(couple.me)}</Text>
            <Ionicons name="heart" size={28} color={colors.accent} accessibilityLabel="연결됨" />
            <Text style={[styles.chip, { backgroundColor: colors.partnerSoft }]}>{displayName(couple.partner)}</Text>
          </View>
        ) : null}
        <Title center>연결됐어요</Title>
        <Text style={styles.center}>이제 서로의 일정을 보고, 만날 시간을 찾고, 둘만의 피드를 쓸 수 있어요.</Text>
      </View>
      <View style={{ gap: 12 }}>
        <Later title="사귄 날" description="정하면 홈에 D-day가 보여요" action="날짜 고르기" />
        <Later
          title="계정 지키기"
          description="카카오나 Apple 계정을 연결하면 폰을 바꿔도 이어서 쓸 수 있어요"
          action="계정 연결하기"
        />
      </View>
      <Spacer />
      <PrimaryButton label="시작하기" onPress={() => router.replace('/home')} />
    </Screen>
  );
}

function Later({ title, description, action }: { title: string; description: string; action: string }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardNote}>곧 열려요</Text>
      </View>
      <Body>{description}</Body>
      <SecondaryButton label={action} onPress={() => {}} disabled />
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  center: { fontSize: 15, lineHeight: 24, color: colors.subtext, textAlign: 'center' },
  card: { gap: 10, padding: 18, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  cardNote: { fontSize: 13, color: colors.subtext },
});
