import { router } from 'expo-router';
import { Image, StyleSheet, View } from 'react-native';

import { useDday } from '@/dday/useDday';
import { art } from '@/home/art';
import { useSession } from '@/session/SessionProvider';
import { Cherry } from '@/ui/Cherry';
import { Body, Footer, PrimaryButton, Screen, Title } from '@/ui/components';
import { goHome } from '@/ui/goHome';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';
import { Wall } from '@/ui/Wall';

/**
 * S-06 연결 완료. 축하만 하고, 사귄 날은 다음 화면(S-07)에서 정한다(2027-01-01 사람 결정).
 * 연인이 이미 사귄 날을 정했으면 S-07을 건너뛰고 홈으로 간다.
 * 계정 연결 안내 카드는 뺐다. 게스트로 먼저 출시하므로, 누를 수 없는 "곧 열려요" 자리를 두지 않는다(2026-12-28 사람 결정).
 * 계정 연결(계정 AC-24)을 만들 때 다시 넣는다. 두 사람 이름은 #태그 없이 닉네임만(5일차 사람 결정).
 */
export default function ConnectedScreen() {
  const { me } = useSession();
  const couple = me?.couple;
  const dday = useDday();
  const next = () => {
    // 못 불러왔으면 사귄 날이 있는지 알 수 없다. 홈 간판에서 다시 불러오고 정할 수 있다
    if (dday.data && !dday.data.startedOn) {
      router.replace('/started-on');
    } else {
      goHome();
    }
  };
  return (
    <Screen edges={['bottom']}>
      <Wall height={340}>
        <Cherry width={150} style={styles.cherry} />
      </Wall>
      <View style={styles.body}>
        <Title center>연결됐어요</Title>
        {couple ? (
          <View style={styles.pair}>
            <Text style={styles.name}>{couple.me.nickname}</Text>
            <Image source={art.heart} accessibilityLabel="연결됨" style={styles.heart} />
            <Text style={styles.name}>{couple.partner.nickname}</Text>
          </View>
        ) : null}
        <Body center>이제 서로의 일정을 보고, 만날 시간을 찾고, 둘만의 추억을 남길 수 있어요.</Body>
      </View>
      <Footer>
        <PrimaryButton label="다음" onPress={next} busy={dday.status === 'loading'} />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cherry: { position: 'absolute', bottom: -3, alignSelf: 'center' },
  body: { flex: 1, paddingHorizontal: 24, paddingTop: 26, gap: 10 },
  pair: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
  name: { fontSize: 18, lineHeight: 27, fontFamily: fonts.title, color: colors.text },
  heart: { width: 21, height: 21 },
});
