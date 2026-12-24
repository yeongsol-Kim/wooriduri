import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { StartedOnSheet } from '@/dday/StartedOnSheet';
import { fullDate } from '@/dday/describe';
import { useDday } from '@/dday/useDday';
import { useSession } from '@/session/SessionProvider';
import { Body, PrimaryButton, Screen, SecondaryButton, Title } from '@/ui/components';
import { goHome } from '@/ui/goHome';
import { colors } from '@/ui/theme';

/**
 * S-06 연결 완료 (D-day AC-1, 계정 AC-24). 여기서 사귄 날을 정할 수 있다(D-day 스토리보드 S06-Date).
 * 계정 연결은 서버가 아직 없어서 자리만 둔다(2026-12-14 결정). 두 사람 이름은 #태그 없이 닉네임만(5일차 사람 결정).
 */
export default function ConnectedScreen() {
  const { me } = useSession();
  const couple = me?.couple;
  // 작은 화면(iPhone SE 등)에서는 내용이 길어 시작하기가 화면 밖으로 밀렸다. 내용만 스크롤하고 버튼은 아래에 고정한다.
  // 내용이 버튼 뒤로 이어질 때만 버튼 위에 선을 보인다(작은 화면 스토리보드, 6일차 사람 결정)
  const [boxHeight, setBoxHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const overflows = boxHeight > 0 && contentHeight > boxHeight + 1;
  return (
    <Screen style={styles.screen}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        onLayout={(e) => setBoxHeight(e.nativeEvent.layout.height)}
        onContentSizeChange={(_, h) => setContentHeight(h)}
      >
        <View style={{ alignItems: 'center', gap: 14 }}>
          {couple ? (
            <View style={styles.pair}>
              <Text style={[styles.chip, { backgroundColor: colors.accentSoft }]}>{couple.me.nickname}</Text>
              <Ionicons name="heart" size={28} color={colors.accent} accessibilityLabel="연결됨" />
              <Text style={[styles.chip, { backgroundColor: colors.partnerSoft }]}>{couple.partner.nickname}</Text>
            </View>
          ) : null}
          <Title center>연결됐어요</Title>
          <Text style={styles.center}>이제 서로의 일정을 보고, 만날 시간을 찾고, 둘만의 추억을 남길 수 있어요.</Text>
        </View>
        <View style={{ gap: 12 }}>
          <StartedOnCard />
          <Later
            title="계정 지키기"
            description="카카오나 Apple 계정을 연결하면 폰을 바꿔도 이어서 쓸 수 있어요"
            action="계정 연결하기"
          />
        </View>
      </ScrollView>
      <View style={[styles.footer, overflows && styles.footerLine]}>
        <PrimaryButton label="시작하기" onPress={goHome} />
      </View>
    </Screen>
  );
}

/** 사귄 날 카드. 정하면 "정했어요"와 날짜·며칠째(서버 값)를 보여 주고 바꿀 수 있다. */
function StartedOnCard() {
  const dday = useDday();
  const [picking, setPicking] = useState(false);
  const startedOn = dday.data?.startedOn ?? null;
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>사귄 날</Text>
        {startedOn ? <Text style={[styles.cardNote, { color: colors.done, fontWeight: '700' }]}>정했어요</Text> : null}
      </View>
      {dday.status === 'error' ? (
        <Body>D-day를 불러오지 못했어요. 홈에서 다시 정할 수 있어요</Body>
      ) : startedOn && dday.data?.dayCount != null ? (
        <Text style={styles.chosen}>
          {fullDate(startedOn)} · 오늘 {dday.data.dayCount}일째
        </Text>
      ) : (
        <Body>정하면 홈에 D-day가 보여요</Body>
      )}
      <SecondaryButton
        label={startedOn ? '바꾸기' : '날짜 고르기'}
        onPress={() => setPicking(true)}
        disabled={dday.status !== 'ready'}
      />
      <StartedOnSheet visible={picking} initial={startedOn} onSave={dday.saveStartedOn} onClose={() => setPicking(false)} />
    </View>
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
  screen: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, gap: 0 },
  content: { paddingHorizontal: 24, paddingTop: 64, paddingBottom: 16, gap: 28 },
  footer: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 16 },
  footerLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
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
  chosen: { fontSize: 15, color: colors.text },
});
