import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import type { components } from '@/api/schema';
import { memoryDate } from '@/feed/describe';
import type { Post } from '@/feed/types';
import { colors, personColors } from '@/ui/theme';

type UserSummary = components['schemas']['UserSummary'];

/** 올린 사람 동그라미. 색은 일정과 같은 사람 색(역할)이다. */
export function Avatar({ user, size = 22 }: { user: UserSummary; size?: number }) {
  const color = personColors[user.role];
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: color.chip }]}>
      <Text style={{ color: color.chipText, fontSize: Math.round(size * 0.45), fontWeight: '700' }}>{user.nickname[0]}</Text>
    </View>
  );
}

/** 추억 날짜와 장소 한 줄. */
export function Meta({ post }: { post: Post }) {
  return (
    <View style={styles.meta}>
      <View style={styles.metaItem}>
        <Ionicons name="calendar-outline" size={13} color={colors.subtext} />
        <Text style={styles.metaText}>{memoryDate(post.startDate, post.endDate)}</Text>
      </View>
      {post.place ? (
        <View style={styles.metaItem}>
          <Ionicons name="location-outline" size={13} color={colors.subtext} />
          <Text style={styles.metaText}>{post.place}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** 목록의 사진(스토리보드 안 A). 1장은 크게, 2장은 나란히, 3장은 왼쪽 크게, 4장 이상은 네 칸과 +남은 장수. */
export function Collage({ post, height }: { post: Post; height: number }) {
  const photos = post.photos;
  const cell = (index: number) => (
    <Image key={photos[index].id} source={{ uri: photos[index].viewUrl }} style={styles.fill} resizeMode="cover" />
  );
  const label = `사진 ${photos.length}장`;
  if (photos.length === 1) {
    return <Image accessibilityLabel={label} source={{ uri: photos[0].viewUrl }} style={{ height }} resizeMode="cover" />;
  }
  if (photos.length === 2) {
    return (
      <View accessibilityLabel={label} style={[styles.row, { height }]}>
        <View style={styles.flex}>{cell(0)}</View>
        <View style={styles.flex}>{cell(1)}</View>
      </View>
    );
  }
  if (photos.length === 3) {
    return (
      <View accessibilityLabel={label} style={[styles.row, { height }]}>
        <View style={styles.flex}>{cell(0)}</View>
        <View style={[styles.flex, styles.column]}>
          <View style={styles.flex}>{cell(1)}</View>
          <View style={styles.flex}>{cell(2)}</View>
        </View>
      </View>
    );
  }
  const more = photos.length - 4;
  return (
    <View accessibilityLabel={label} style={[styles.column, { height }]}>
      <View style={[styles.flex, styles.row]}>
        <View style={styles.flex}>{cell(0)}</View>
        <View style={styles.flex}>{cell(1)}</View>
      </View>
      <View style={[styles.flex, styles.row]}>
        <View style={styles.flex}>{cell(2)}</View>
        <View style={styles.flex}>
          {cell(3)}
          {more > 0 ? (
            <View style={styles.more}>
              <Text style={styles.moreText}>+{more}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** T-04 목록의 추억 한 개. 누르면 상세(D-05). */
export function PostCard({ post, nameOf, onPress }: { post: Post; nameOf: NameOf; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.card}>
      <View style={styles.head}>
        {post.title ? <Text style={styles.title}>{post.title}</Text> : null}
        <Meta post={post} />
      </View>
      <Collage post={post} height={post.photos.length === 1 ? 260 : 240} />
      <View style={styles.foot}>
        {post.content ? <Text style={styles.content}>{post.content}</Text> : null}
        <View style={styles.footRow}>
          <View style={styles.author}>
            <Avatar user={post.author} />
            <Text style={styles.metaText}>{post.author.nickname}</Text>
          </View>
          <ReactionChips post={post} nameOf={nameOf} />
        </View>
      </View>
    </Pressable>
  );
}

/** 리액션을 남긴 사람의 이름. 커플 두 사람 중 한 명이다. */
export type NameOf = (userId: number) => string;

function ReactionChips({ post, nameOf }: { post: Post; nameOf: NameOf }) {
  if (post.reactions.length === 0) {
    return null;
  }
  return (
    <View accessibilityLabel="리액션" style={styles.chips}>
      {post.reactions.map((reaction) => (
        <Text key={reaction.userId} style={styles.chip}>
          {reaction.emoji} {nameOf(reaction.userId)}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, color: colors.subtext },
  fill: { flex: 1, backgroundColor: '#ECEDEF' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 2 },
  column: { flexDirection: 'column', gap: 2 },
  more: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(32, 33, 36, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { color: '#FFFFFF', fontSize: 26, fontWeight: '700' },
  card: { borderRadius: 20, backgroundColor: colors.background, overflow: 'hidden' },
  head: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, gap: 6 },
  title: { fontSize: 17, fontWeight: '700', color: colors.text },
  foot: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 10 },
  content: { fontSize: 15, lineHeight: 24, color: colors.text },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  author: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F1F3F4',
    fontSize: 13,
    color: colors.text,
    overflow: 'hidden',
  },
});
