import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { StartedOnSheet } from '@/dday/StartedOnSheet';
import { anniversaryName, fullDate, fullDateWithWeekday } from '@/dday/describe';
import { useDday } from '@/dday/useDday';
import { Cherry } from '@/ui/Cherry';
import { Body, CherryNote, Footer, Heading, PrimaryButton, Screen, SecondaryButton } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';
import { BarWall } from '@/ui/Wall';

/**
 * D-01 기념일 목록(D-day AC-5, 9, 스토리보드 결정 4). 다가오는 기념일 5개는 서버가 준 순서 그대로다.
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

  const data = dday.data;
  return (
    <Screen edges={['bottom']}>
      <BarWall title="기념일" height={132}>
        {data ? (
          <View style={styles.summary}>
            {data.dayCount != null && data.startedOn ? (
              <>
                <Text maxFontSizeMultiplier={1.2} style={styles.count}>
                  D+{data.dayCount}
                </Text>
                <Body size={14}>사귄 날 {fullDate(data.startedOn)}</Body>
              </>
            ) : (
              <Body size={14}>사귄 날을 정하면 다가오는 기념일이 보여요</Body>
            )}
          </View>
        ) : null}
        {dday.status === 'error' ? null : <Cherry width={100} style={styles.cherry} />}
      </BarWall>
      {dday.status === 'loading' ? null : dday.status === 'error' || !data ? (
        <CherryNote mood="sad" title="기념일을 불러오지 못했어요">
          <PrimaryButton label="다시 시도" onPress={dday.retry} />
        </CherryNote>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            {data.todayAnniversaries.length > 0 ? (
              <View>
                <Heading>오늘</Heading>
                {data.todayAnniversaries.map((anniversary) => (
                  <Row key={`${anniversary.kind}-${anniversary.number}`} name={anniversaryName(anniversary)} date={fullDateWithWeekday(anniversary.date)} left="오늘" />
                ))}
              </View>
            ) : null}
            {data.upcoming.length > 0 ? (
              <View>
                <Heading>다가오는 기념일</Heading>
                {data.upcoming.map((anniversary) => (
                  <Row
                    key={`${anniversary.kind}-${anniversary.number}`}
                    name={anniversaryName(anniversary)}
                    date={fullDateWithWeekday(anniversary.date)}
                    left={`D-${anniversary.daysLeft}`}
                  />
                ))}
              </View>
            ) : null}
          </ScrollView>
          <Footer>
            <SecondaryButton label={data.startedOn ? '사귄 날 바꾸기' : '사귄 날 정하기'} height={52} onPress={() => setPicking(true)} />
          </Footer>
          <StartedOnSheet
            visible={picking}
            initial={data.startedOn ?? null}
            onSave={dday.saveStartedOn}
            onClose={() => setPicking(false)}
          />
        </>
      )}
    </Screen>
  );
}

function Row({ name, date, left }: { name: string; date: string; left: string }) {
  return (
    <View accessible style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowName}>{name}</Text>
        <Body size={13}>{date}</Body>
      </View>
      <Text style={styles.rowLeft}>{left}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { position: 'absolute', left: 24, right: 140, bottom: 20 },
  count: { fontSize: 38, lineHeight: 48, fontFamily: fonts.title, color: colors.accent },
  cherry: { position: 'absolute', right: 28, bottom: -3 },
  content: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 12, gap: 20 },
  row: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  rowName: { fontSize: 16, lineHeight: 24, color: colors.text },
  rowLeft: { fontSize: 17, lineHeight: 25, fontFamily: fonts.title, color: colors.accent },
});
