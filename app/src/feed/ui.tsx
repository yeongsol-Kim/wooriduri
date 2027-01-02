import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import type { components } from '@/api/schema';
import { memoryDate } from '@/feed/describe';
import type { Post } from '@/feed/types';
import { Text } from '@/ui/text';
import { colors, fonts, personColors } from '@/ui/theme';

type UserSummary = components['schemas']['UserSummary'];

/** 올린 사람 동그라미. 색은 일정과 같은 사람 색(역할)이다. */
export function Avatar({ user, size = 26 }: { user: UserSummary; size?: number }) {
  const color = personColors[user.role];
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: color.chip }]}>
      <Text style={{ color: color.chipText, fontSize: Math.round(size * 0.46) }}>{user.nickname[0]}</Text>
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

/** 사진 오른쪽 아래의 "1/3" */
export function PhotoCount({ index, total }: { index: number; total: number }) {
  return (
    <View pointerEvents="none" style={styles.badge}>
      <Text maxFontSizeMultiplier={1.3} style={styles.badgeText}>
        {index + 1}/{total}
      </Text>
    </View>
  );
}

/** T-04 목록의 추억 한 개. 누르면 상세(D-05). */
export function PostCard({ post, nameOf, onPress }: { post: Post; nameOf: NameOf; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.card}>
      <View style={{ gap: 2 }}>
        {post.title ? <Text style={styles.title}>{post.title}</Text> : null}
        <Meta post={post} />
      </View>
      <View style={styles.photos}>
        <Collage post={post} height={post.photos.length === 1 ? 230 : post.photos.length === 2 ? 190 : 230} />
      </View>
      {post.content ? <Text style={styles.content}>{post.content}</Text> : null}
      <View style={styles.footRow}>
        <View style={styles.author}>
          <Avatar user={post.author} />
          <Text style={styles.metaText}>{post.author.nickname}</Text>
        </View>
        <ReactionChips post={post} nameOf={nameOf} />
      </View>
    </Pressable>
  );
}

/** 리액션을 남긴 사람의 이름. 커플 두 사람 중 한 명이다. */
export type NameOf = (userId: number) => string;

/** 목록에는 이모지만 보인다. 누가 남겼는지는 읽어 주는 글자와 상세(D-05)에 있다. */
function ReactionChips({ post, nameOf }: { post: Post; nameOf: NameOf }) {
  if (post.reactions.length === 0) {
    return null;
  }
  return (
    <View accessibilityLabel="리액션" style={styles.chips}>
      {post.reactions.map((reaction) => (
        <View key={reaction.userId} style={styles.chip}>
          <Text accessibilityLabel={`${reaction.emoji} ${nameOf(reaction.userId)}`} style={[styles.chipText, { fontFamily: undefined }]}>
            {reaction.emoji}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, lineHeight: 20, color: colors.subtext },
  fill: { flex: 1, backgroundColor: colors.wall },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 4 },
  column: { flexDirection: 'column', gap: 4 },
  more: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.photoBadge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { color: '#FFFFFF', fontSize: 24, fontFamily: fonts.title },
  badge: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 11,
    backgroundColor: colors.photoBadge,
  },
  badgeText: { fontSize: 13, lineHeight: 20, color: '#FFFFFF' },
  card: { gap: 10 },
  photos: { borderRadius: 18, overflow: 'hidden' },
  title: { fontSize: 18, lineHeight: 27, fontFamily: fonts.title, color: colors.text },
  content: { fontSize: 15, lineHeight: 24, color: colors.text },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  author: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 11, backgroundColor: colors.wall },
  chipText: { fontSize: 14, lineHeight: 21, color: colors.text },
});
