import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { StartedOnSheet } from '@/dday/StartedOnSheet';
import { fullDate } from '@/dday/describe';
import { useDday } from '@/dday/useDday';
import { withParticle } from '@/format';
import { art, characters } from '@/home/art';
import { useSession } from '@/session/SessionProvider';
import { Group, SettingsScreen } from '@/settings/ui';
import { Body, TextButton, Title } from '@/ui/components';
import { Text } from '@/ui/text';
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
    <SettingsScreen
      title="우리 정보"
      wall={{
        height: 190,
        picture: (
          <View style={styles.people}>
            <Image source={art.heart} accessible={false} style={styles.heart} />
            <Image source={characters[me.hairStyle][couple.me.role].calm} accessible={false} style={styles.person} />
            <Image source={characters[couple.partnerHairStyle][couple.partner.role].calm} accessible={false} style={styles.person} />
          </View>
        ),
      }}
    >
      <View style={{ gap: 2, marginTop: 8 }}>
        <Title center size={24}>
          {withParticle(couple.me.nickname, '과', '와')} {couple.partner.nickname}
        </Title>
        {dday.data?.dayCount != null ? <Body center>함께한 지 {dday.data.dayCount}일째</Body> : null}
      </View>
      {dday.status === 'error' ? (
        <TextButton label="사귄 날을 불러오지 못했어요 · 다시 시도" onPress={dday.retry} />
      ) : (
        <Group caption="둘 중 누구나 바꿀 수 있어요. 바꾸면 두 사람의 홈에 바로 보여요">
          <Pressable
            accessibilityRole="button"
            accessibilityHint="사귄 날 고르기 창을 열어요"
            disabled={dday.status !== 'ready'}
            onPress={() => setPicking(true)}
            style={styles.row}
          >
            <Text style={styles.rowLabel}>사귄 날</Text>
            {startedOn ? <Body>{fullDate(startedOn)}</Body> : null}
            <Text style={styles.action}>{startedOn ? '바꾸기' : '정하기'}</Text>
          </Pressable>
        </Group>
      )}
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
  people: { position: 'absolute', left: 0, right: 0, bottom: -6, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  person: { width: 96, height: 126 },
  heart: { position: 'absolute', alignSelf: 'flex-end', bottom: 134, width: 21, height: 21 },
  row: { minHeight: 58, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowLabel: { flex: 1, fontSize: 16, lineHeight: 24, color: colors.text },
  action: { fontSize: 14, lineHeight: 21, color: colors.accent },
});
