import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MAX_PHOTOS, pendingPicks, pickPhotos } from '@/feed/picked';
import { PickingCover } from '@/feed/PickingCover';
import { type NameOf, PostCard } from '@/feed/ui';
import { useFeed } from '@/feed/useFeed';
import { useSession } from '@/session/SessionProvider';
import { PrimaryButton, SecondaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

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
      const picked = await pickPhotos(MAX_PHOTOS);
      if (picked.photos.length > 0) {
        pendingPicks.set(picked);
        router.push('/memory/new');
      }
    } finally {
      setPicking(false);
    }
  };

  const nameOf: NameOf = (userId) =>
    userId === me?.id ? (me?.nickname ?? '') : (me?.couple?.partner.nickname ?? '');

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          추억
        </Text>
        {solo ? null : (
          <Pressable accessibilityRole="button" accessibilityLabel="추억 남기기" onPress={write} style={styles.plus}>
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </Pressable>
        )}
      </View>
      {solo ? (
        <Center>
          <Ionicons name="images-outline" size={56} color={colors.accent} />
          <Text style={styles.bigText}>둘만의 추억 앨범이에요</Text>
          <Text style={styles.sub}>연인과 연결하면 데이트와 여행 사진을 함께 남기고 리액션을 주고받을 수 있어요</Text>
          <View style={styles.buttons}>
            <View style={styles.flex}>
              <PrimaryButton label="초대하기" onPress={() => router.push('/invite')} />
            </View>
            <View style={styles.flex}>
              <SecondaryButton label="코드 입력하기" onPress={() => router.push('/code')} />
            </View>
          </View>
        </Center>
      ) : feed.status === 'loading' ? (
        <Center>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.sub}>추억을 불러오는 중이에요</Text>
        </Center>
      ) : feed.status === 'error' ? (
        <Center>
          <Text style={styles.bigText}>추억을 불러오지 못했어요</Text>
          <Text style={styles.sub}>잠시 후 다시 시도해 주세요</Text>
          <View style={styles.retry}>
            <SecondaryButton label="다시 시도" onPress={retry} />
          </View>
        </Center>
      ) : feed.status === 'ready' && feed.items.length === 0 ? (
        <Center>
          <Ionicons name="images-outline" size={56} color={colors.accent} />
          <Text style={styles.bigText}>아직 추억이 없어요</Text>
          <Text style={styles.sub}>데이트나 여행 사진을 남겨 보세요. 두 사람만 봐요</Text>
          <View style={styles.wide}>
            <PrimaryButton label="첫 추억 남기기" onPress={write} />
          </View>
        </Center>
      ) : feed.status === 'ready' ? (
        <FlatList
          data={feed.items}
          keyExtractor={(post) => String(post.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <PostCard post={item} nameOf={nameOf} onPress={() => router.push(`/memory/${item.id}`)} />
          )}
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
                <Text style={styles.sub}>더 불러오는 중이에요</Text>
              </View>
            ) : feed.more === 'error' ? (
              <Pressable accessibilityRole="button" onPress={loadMore} style={styles.footer}>
                <Text style={styles.link}>더 불러오지 못했어요. 다시 시도</Text>
              </Pressable>
            ) : (
              <View style={styles.footer}>
                <Text style={styles.sub}>첫 추억까지 다 봤어요</Text>
              </View>
            )
          }
        />
      ) : null}
      <PickingCover visible={picking} />
    </SafeAreaView>
  );
}

function Center({ children }: { children: ReactNode }) {
  return <View style={styles.center}>{children}</View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.backgroundMuted },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 68,
  },
  title: { fontSize: 20, fontWeight: '700', color: colors.text },
  plus: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 28 },
  bigText: { fontSize: 19, fontWeight: '700', color: colors.text, textAlign: 'center' },
  sub: { fontSize: 15, lineHeight: 24, color: colors.subtext, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 10 },
  flex: { flex: 1 },
  wide: { alignSelf: 'stretch', marginTop: 10 },
  retry: { width: 160, marginTop: 8 },
  list: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 8, paddingBottom: 20 },
  link: { fontSize: 14, fontWeight: '500', color: colors.accent },
});
