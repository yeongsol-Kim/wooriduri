import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, orNoResponse } from '@/api/client';
import { errorCode } from '@/api/errors';
import { postCache } from '@/feed/cache';
import { reactionSummary, subject, uploadedAt } from '@/feed/describe';
import { GoneMemory } from '@/feed/Gone';
import { ReportSheet } from '@/feed/ReportSheet';
import { markPostSeen } from '@/feed/seen';
import { EMOJIS, type Post, type ReactionEmoji, type ReportReason } from '@/feed/types';
import { Avatar, Meta } from '@/feed/ui';
import { usePost } from '@/feed/usePost';
import { useSession } from '@/session/SessionProvider';
import { withParticle } from '@/format';
import { CenterDialog } from '@/schedule/ui';
import { BackButton, ErrorText, PrimaryButton, SecondaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

/** D-05 추억 상세 (피드 AC-13, 14, 16~21, 31~33) */
export default function MemoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const postId = Number(id);
  const { me } = useSession();
  const { state, setState, load, update } = usePost(postId);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reacting, setReacting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [report, setReport] = useState<'closed' | 'choosing' | 'sending' | 'done'>('closed');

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
      setReport('closed');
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

  /** 상대 추억 신고(피드 AC-31~33). 실패하면 고른 이유를 남겨 두고 다시 누를 수 있다. */
  const sendReport = async (reason: ReportReason) => {
    setReport('sending');
    setActionError(null);
    const { error, response } = await orNoResponse(
      api.PUT('/posts/{postId}/reports/me', { params: { path: { postId } }, body: { reason } }),
    );
    if (response?.ok) {
      setReport('done');
      return;
    }
    setReport('choosing');
    handleFailure(error, '신고를 보내지 못했어요. 잠시 후 다시 시도해 주세요');
  };

  const post = state.status === 'ready' ? state.post : null;
  const partnerName = me?.couple?.partner.nickname ?? '';
  const mine = post?.reactions.find((reaction) => reaction.userId === me?.id)?.emoji;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <BackButton />
        {post ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="더 보기"
            hitSlop={6}
            onPress={() => setMenuOpen(true)}
            style={styles.more}
          >
            <Ionicons name="ellipsis-vertical" size={22} color={colors.text} />
          </Pressable>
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
            {actionError && !confirming && report === 'closed' ? <ErrorText>{actionError}</ErrorText> : null}
          </View>
        </ScrollView>
      ) : null}
      <MoreMenu
        visible={menuOpen}
        mine={post?.editable ?? false}
        onClose={() => setMenuOpen(false)}
        onEdit={() => {
          setMenuOpen(false);
          router.push(`/memory/${postId}/edit`);
        }}
        onDelete={() => {
          setMenuOpen(false);
          setConfirming(true);
        }}
        onReport={() => {
          setMenuOpen(false);
          setActionError(null);
          setReport('choosing');
        }}
      />
      <ReportSheet
        visible={report === 'choosing' || report === 'sending'}
        partnerName={partnerName}
        sending={report === 'sending'}
        error={actionError}
        onReport={sendReport}
        onClose={() => {
          setReport('closed');
          setActionError(null);
        }}
      />
      <CenterDialog visible={report === 'done'}>
        <Text style={styles.dialogTitle}>신고를 보냈어요</Text>
        <Text style={styles.dialogBody}>
          운영자가 확인하고, 문제가 있으면 이 추억을 지워요. {withParticle(partnerName, '과', '와')} 더 나누고 싶지 않다면
          설정에서 커플 연결을 해제할 수 있어요
        </Text>
        <PrimaryButton label="확인" onPress={() => setReport('closed')} />
      </CenterDialog>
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

/**
 * 오른쪽 위 ⋮ 버튼을 누르면 나오는 메뉴. 내 추억이면 수정·삭제(피드 AC-15~17), 상대 추억이면 신고하기(AC-31)다.
 * 글자 버튼 두 개 대신 메뉴로 모았다(5일차 폰 확인 뒤 사람 결정). 메뉴 밖을 누르면 닫힌다.
 */
function MoreMenu({
  visible,
  mine,
  onClose,
  onEdit,
  onDelete,
  onReport,
}: {
  visible: boolean;
  mine: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onReport: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* 배경이 메뉴를 감싸면 화면 읽기가 메뉴 항목을 고를 수 없다. 나란히 둔다 */}
      <Pressable accessibilityLabel="메뉴 닫기" style={styles.menuBackdrop} onPress={onClose} />
      <View accessibilityRole="menu" style={[styles.menu, { top: insets.top + 48 }]}>
        {mine ? (
          <>
            <Pressable accessibilityRole="menuitem" onPress={onEdit} style={styles.menuItem}>
              <Ionicons name="create-outline" size={20} color={colors.text} />
              <Text style={styles.menuText}>수정</Text>
            </Pressable>
            <View style={styles.menuLine} />
            <Pressable accessibilityRole="menuitem" onPress={onDelete} style={styles.menuItem}>
              <Ionicons name="trash-outline" size={20} color={colors.error} />
              <Text style={[styles.menuText, { color: colors.error }]}>삭제</Text>
            </Pressable>
          </>
        ) : (
          <Pressable accessibilityRole="menuitem" onPress={onReport} style={styles.menuItem}>
            <Ionicons name="flag-outline" size={20} color={colors.error} />
            <Text style={[styles.menuText, { color: colors.error }]}>신고하기</Text>
          </Pressable>
        )}
      </View>
    </Modal>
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
  more: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  menuBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  menu: {
    position: 'absolute',
    right: 16,
    minWidth: 150,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: colors.background,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16 },
  menuText: { fontSize: 16, fontWeight: '500', color: colors.text },
  menuLine: { height: StyleSheet.hairlineWidth, marginHorizontal: 12, backgroundColor: colors.border },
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
