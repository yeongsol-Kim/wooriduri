import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { MAX_PHOTOS, pendingPicks, pickPhotos } from '@/feed/picked';
import { PickingCover } from '@/feed/PickingCover';
import { type NameOf, PostCard } from '@/feed/ui';
import { useFeed } from '@/feed/useFeed';
import { useSession } from '@/session/SessionProvider';
import { AddButton, Body, ButtonRow, CherryNote, PrimaryButton, Screen, SecondaryButton, TextButton } from '@/ui/components';
import { colors } from '@/ui/theme';
import { RoomHeader } from '@/ui/Wall';

/** T-04 추억 (피드 AC-11, 12, 22) */
export default function MemoriesScreen() {
  const { me, reloadMe } = useSession();
  const { feed, refresh, retry, loadMore } = useFeed();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  // 커플이 아니면(서버가 COUPLE_REQUIRED) 연결 상태를 다시 읽는다. 그 사이 해제됐을 수 있다
  const solo = !me?.couple || feed.status === 'solo';
  const hasCouple = Boolean(me?.couple);
  useEffect(() => {
    if (feed.status === 'solo' && hasCouple) {
      reloadMe();
    }
  }, [feed.status, hasCouple, reloadMe]);

  const [picking, setPicking] = useState(false);
  /** 사진 고르기 창은 버튼을 누른 순간에 연다(웹). 고른 사진을 받는 동안 덮개를 보이고, 고르면 작성 화면으로. */
  const write = async () => {
    if (picking) {
      return;
    }
    setPicking(true);
    try {
      const photos = await pickPhotos(MAX_PHOTOS);
      if (photos.length > 0) {
        pendingPicks.set(photos);
        router.push('/memory/new');
      }
    } finally {
      setPicking(false);
    }
  };

  const nameOf: NameOf = (userId) =>
    userId === me?.id ? (me?.nickname ?? '') : (me?.couple?.partner.nickname ?? '');

  return (
    <Screen edges={[]}>
      <RoomHeader title="추억" prop="books" />
      {solo ? (
        <CherryNote
          mood="sleep"
          title="둘만의 추억 앨범이에요"
          body="연인과 연결하면 데이트와 여행 사진을 함께 남기고 리액션을 주고받을 수 있어요"
        >
          <ButtonRow>
            <PrimaryButton label="초대하기" onPress={() => router.push('/invite')} />
            <SecondaryButton label="코드 입력하기" onPress={() => router.push('/code')} />
          </ButtonRow>
        </CherryNote>
      ) : feed.status === 'loading' ? (
        <CherryNote mood="sleep" body="추억을 불러오는 중이에요" />
      ) : feed.status === 'error' ? (
        <CherryNote mood="sad" title="추억을 불러오지 못했어요" body="잠시 후 다시 시도해 주세요">
          <PrimaryButton label="다시 시도" onPress={retry} />
        </CherryNote>
      ) : feed.status === 'ready' && feed.items.length === 0 ? (
        <CherryNote mood="happy" title="아직 추억이 없어요" body="데이트나 여행 사진을 남겨 보세요. 두 사람만 봐요">
          <PrimaryButton label="첫 추억 남기기" onPress={write} />
        </CherryNote>
      ) : feed.status === 'ready' ? (
        <FlatList
          data={feed.items}
          keyExtractor={(post) => String(post.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <PostCard post={item} nameOf={nameOf} onPress={() => router.push(`/memory/${item.id}`)} />
          )}
          ItemSeparatorComponent={() => <View style={styles.line} />}
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await refresh();
            setRefreshing(false);
          }}
          ListFooterComponent={
            feed.more === 'loading' || (feed.nextCursor && feed.more === 'idle') ? (
              <View accessibilityRole="progressbar" style={styles.footer}>
                <ActivityIndicator color={colors.accent} />
                <Body size={14}>더 불러오는 중이에요</Body>
              </View>
            ) : feed.more === 'error' ? (
              <View style={styles.footer}>
                <TextButton label="더 불러오지 못했어요. 다시 시도" onPress={loadMore} />
              </View>
            ) : (
              <View style={styles.footer}>
                <Body size={14}>첫 추억까지 다 봤어요</Body>
              </View>
            )
          }
        />
      ) : null}
      {/* 추억이 하나도 없을 때는 가운데 버튼 하나만 둔다 */}
      {!solo && feed.status === 'ready' && feed.items.length > 0 ? <AddButton label="추억 남기기" onPress={write} /> : null}
      <PickingCover visible={picking} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 100 },
  line: { height: 1, marginVertical: 18, backgroundColor: colors.hairline },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 24 },
});
