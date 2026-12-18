import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, orNoResponse } from '@/api/client';
import { errorCode } from '@/api/errors';
import { postCache } from '@/feed/cache';
import { reactionSummary, subject, uploadedAt } from '@/feed/describe';
import { GoneMemory } from '@/feed/Gone';
import { markPostSeen } from '@/feed/seen';
import { EMOJIS, type Post, type ReactionEmoji } from '@/feed/types';
import { Avatar, Meta } from '@/feed/ui';
import { usePost } from '@/feed/usePost';
import { useSession } from '@/session/SessionProvider';
import { CenterDialog } from '@/schedule/ui';
import { BackButton, ErrorText, SecondaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

/** D-05 추억 상세 (피드 AC-13, 14, 16~21) */
export default function MemoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const postId = Number(id);
  const { me } = useSession();
  const { state, setState, load, update } = usePost(postId);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reacting, setReacting] = useState(false);

  // 상세를 열면 본 것으로 기억한다(홈의 새 추억 카드)
  useEffect(() => {
    if (state.status === 'ready') {
      markPostSeen(state.post.id);
    }
  }, [state]);

  if (state.status === 'gone') {
    return <GoneMemory />;
  }

  const handleFailure = (error: unknown, message: string) => {
    const code = errorCode(error);
    if (code === 'NOT_FOUND' || code === 'FORBIDDEN') {
      setConfirming(false);
      setState({ status: 'gone' });
      return;
    }
    setActionError(message);
  };

  const remove = async () => {
    setDeleting(true);
    setActionError(null);
    const { error, response } = await orNoResponse(api.DELETE('/posts/{postId}', { params: { path: { postId } } }));
    setDeleting(false);
    if (response?.ok) {
      postCache.remove(postId);
      setConfirming(false);
      router.back();
      return;
    }
    handleFailure(error, '지우지 못했어요. 잠시 후 다시 시도해 주세요');
  };

  /** 같은 걸 다시 누르면 취소, 다른 걸 누르면 바꾼다(피드 AC-18, 19). */
  const react = async (post: Post, emoji: ReactionEmoji) => {
    if (reacting) {
      return;
    }
    setReacting(true);
    setActionError(null);
    const mine = post.reactions.find((reaction) => reaction.userId === me?.id);
    const path = { params: { path: { postId } } };
    const { data, error } = await orNoResponse(
      mine?.emoji === emoji
        ? api.DELETE('/posts/{postId}/reactions/me', path)
        : api.PUT('/posts/{postId}/reactions/me', { ...path, body: { emoji } }),
    );
    setReacting(false);
    if (data) {
      update(data);
      return;
    }
    handleFailure(error, '리액션을 남기지 못했어요. 잠시 후 다시 시도해 주세요');
  };

  const post = state.status === 'ready' ? state.post : null;
  const partnerName = me?.couple?.partner.nickname ?? '';
  const mine = post?.reactions.find((reaction) => reaction.userId === me?.id)?.emoji;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <BackButton />
        {post?.editable ? (
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={() => router.push(`/memory/${postId}/edit`)} style={styles.action}>
              <Text style={styles.edit}>수정</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setConfirming(true)} style={styles.action}>
              <Text style={styles.delete}>삭제</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      {state.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : state.status === 'error' ? (
        <View style={styles.center}>
          <Text style={styles.bigText}>추억을 불러오지 못했어요</Text>
          <View style={{ width: 160 }}>
            <SecondaryButton label="다시 시도" onPress={load} />
          </View>
        </View>
      ) : post ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <PhotoPager post={post} />
          <View style={styles.body}>
            <View style={{ gap: 6 }}>
              {post.title ? (
                <Text accessibilityRole="header" style={styles.title}>
                  {post.title}
                </Text>
              ) : null}
              <Meta post={post} />
            </View>
            {post.content ? <Text style={styles.content}>{post.content}</Text> : null}
            <View style={styles.author}>
              <Avatar user={post.author} />
              <Text style={styles.sub}>
                {post.author.id === me?.id ? '내가' : subject(post.author.nickname)} {uploadedAt(post.createdAt)}에 올림
              </Text>
            </View>
            <View style={styles.reactions}>
              {EMOJIS.map((emoji) => (
                <Pressable
                  key={emoji}
                  accessibilityRole="button"
                  accessibilityLabel={`${emoji} 리액션${emoji === mine ? ', 내가 남김' : ''}`}
                  accessibilityState={{ selected: emoji === mine, disabled: reacting }}
                  onPress={() => react(post, emoji)}
                  style={[styles.emoji, emoji === mine && styles.emojiMine]}
                >
                  <Text style={styles.emojiText}>{emoji}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.sub}>{reactionSummary(post, me?.id ?? 0, partnerName)}</Text>
            {actionError && !confirming ? <ErrorText>{actionError}</ErrorText> : null}
          </View>
        </ScrollView>
      ) : null}
      <CenterDialog visible={confirming}>
        <Text style={styles.dialogTitle}>이 추억을 지울까요?</Text>
        <Text style={styles.dialogBody}>
          사진과 리액션도 함께 지워지고 {partnerName}의 추억에서도 사라져요. 되돌릴 수 없어요
        </Text>
        {actionError ? <ErrorText>{actionError}</ErrorText> : null}
        <View style={styles.dialogButtons}>
          <View style={styles.flex}>
            <SecondaryButton
              label="취소"
              onPress={() => {
                setConfirming(false);
                setActionError(null);
              }}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: deleting }}
            disabled={deleting}
            onPress={remove}
            style={[styles.flex, styles.danger]}
          >
            {deleting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.dangerLabel}>지우기</Text>}
          </Pressable>
        </View>
      </CenterDialog>
    </SafeAreaView>
  );
}

/** 사진을 옆으로 넘겨 본다. 누르면 크게 보기(스토리보드 결정 8). */
function PhotoPager({ post }: { post: Post }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    if (next !== index && next >= 0 && next < post.photos.length) {
      setIndex(next);
    }
  };
  const photo = post.photos[index];
  return (
    <View>
      <View>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32}>
          {post.photos.map((item, i) => (
            <Pressable
              key={item.id}
              accessibilityRole="imagebutton"
              accessibilityLabel={`사진 ${post.photos.length}장 중 ${i + 1}번째. 누르면 크게 보기`}
              onPress={() => router.push(`/memory/${post.id}/photos?index=${i}`)}
            >
              <Image source={{ uri: item.viewUrl }} style={{ width, height: 360, backgroundColor: '#ECEDEF' }} resizeMode="cover" />
            </Pressable>
          ))}
        </ScrollView>
        <Text style={styles.badge}>
          {index + 1} / {post.photos.length}
        </Text>
      </View>
      <View style={styles.under}>
        {post.photos.length > 1 ? (
          <View style={styles.dots}>
            {post.photos.map((item, i) => (
              <View key={item.id} style={[styles.dot, i === index && styles.dotOn]} />
            ))}
          </View>
        ) : null}
        {photo?.caption ? <Text style={styles.caption}>{photo.caption}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 4 },
  actions: { flexDirection: 'row' },
  action: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  edit: { fontSize: 15, fontWeight: '700', color: colors.accent },
  delete: { fontSize: 15, fontWeight: '700', color: colors.error },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  bigText: { fontSize: 17, fontWeight: '700', color: colors.text },
  scroll: { paddingBottom: 32 },
  badge: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'rgba(32, 33, 36, 0.6)',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  under: { paddingHorizontal: 20, paddingTop: 10, gap: 8 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { backgroundColor: colors.text },
  caption: { fontSize: 14, lineHeight: 21, color: '#3C4043' },
  body: { paddingHorizontal: 20, paddingTop: 16, gap: 12 },
  title: { fontSize: 21, fontWeight: '700', color: colors.text },
  content: { fontSize: 16, lineHeight: 26, color: colors.text },
  author: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sub: { fontSize: 13, lineHeight: 20, color: colors.subtext },
  reactions: { flexDirection: 'row', justifyContent: 'space-between' },
  emoji: {
    width: 56,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiMine: { borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  emojiText: { fontSize: 22 },
  dialogTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  dialogBody: { fontSize: 15, lineHeight: 24, color: colors.subtext },
  dialogButtons: { flexDirection: 'row', gap: 10, marginTop: 8 },
  flex: { flex: 1 },
  danger: { height: 52, borderRadius: 14, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center' },
  dangerLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
