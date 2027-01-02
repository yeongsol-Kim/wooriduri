import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { DateWheel } from '@/dday/DateWheel';
import { useDday } from '@/dday/useDday';
import { todayKey } from '@/schedule/dates';
import { Body, ErrorText, Footer, PrimaryButton, Screen, TextButton, Title } from '@/ui/components';
import { goHome } from '@/ui/goHome';
import { Wall } from '@/ui/Wall';

/**
 * S-07 사귄 날 정하기(D-day AC-1, 8). 연결 완료(S-06) 다음에 온다. 연인이 먼저 정했으면 이 화면을 건너뛴다.
 * 오늘에서 시작하고, 범위는 서버가 판단한다.
 */
export default function StartedOnScreen() {
  const { saveStartedOn } = useDday();
  const [picked, setPicked] = useState(todayKey);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError(null);
    const message = await saveStartedOn(picked);
    setBusy(false);
    if (message) {
      setError(message);
    } else {
      goHome();
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Wall height={243}>
        <Image source={require('../../../assets/theme/calendar.png')} accessible={false} style={styles.calendar} />
      </Wall>
      <View style={styles.body}>
        <View style={{ gap: 2 }}>
          <Title center size={24}>
            사귄 날을 알려주세요
          </Title>
          <Body center size={14}>
            정하면 홈에 D-day가 보여요
          </Body>
        </View>
        <DateWheel
          value={picked}
          onChange={(key) => {
            setPicked(key);
            setError(null);
          }}
        />
        {error ? <ErrorText>{error}</ErrorText> : null}
      </View>
      <Footer>
        <View style={{ gap: 4 }}>
          <PrimaryButton label="시작하기" onPress={save} busy={busy} />
          <TextButton label="나중에 하기" onPress={goHome} />
        </View>
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  calendar: { position: 'absolute', bottom: 0, alignSelf: 'center', width: 80, height: 80 },
  body: { flex: 1, paddingHorizontal: 24, paddingTop: 24, gap: 20 },
});
