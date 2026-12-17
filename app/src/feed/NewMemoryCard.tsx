import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { memoryDate, subject } from '@/feed/describe';
import { lastSeenPostId } from '@/feed/seen';
import type { Post } from '@/feed/types';
import { colors } from '@/ui/theme';

/**
 * T-01 홈의 새 추억 카드(스토리보드 Home-NewPost, 확정 메모 2).
 * 올린 순으로 가장 최근 추억을 받아(피드 AC-28), 상대가 올렸고 이 기기에서 아직 열어 보지 않았으면 보인다.
 * 누르면 그 추억의 상세로 가고, 상세가 본 것으로 기억한다.
 */
export function NewMemoryCard({ meId }: { meId: number }) {
  const [latest, setLatest] = useState<Post | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const { data } = await orNoResponse(api.GET('/posts', { params: { query: { order: 'uploaded' } } }));
        const newest = data?.items[0];
        const seen = await lastSeenPostId();
        if (active) {
          setLatest(newest && newest.author.id !== meId && newest.id > seen ? newest : null);
        }
      })();
      return () => {
        active = false;
      };
    }, [meId]),
  );

  if (!latest) {
    return null;
  }
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/memory/${latest.id}`)} style={styles.card}>
      <Image
        accessibilityLabel={`${latest.author.nickname}의 새 추억 첫 사진`}
        source={{ uri: latest.photos[0]?.viewUrl }}
        style={styles.thumb}
        resizeMode="cover"
      />
      <View style={styles.text}>
        <Text style={styles.title}>{subject(latest.author.nickname)} 새 추억을 남겼어요</Text>
        <Text style={styles.sub} numberOfLines={1}>
          {latest.title ?? memoryDate(latest.startDate, latest.endDate)} · 사진 {latest.photos.length}장
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 20,
    backgroundColor: colors.background,
  },
  thumb: { width: 64, height: 64, borderRadius: 12, backgroundColor: '#ECEDEF' },
  text: { flex: 1, gap: 4 },
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.subtext },
});
