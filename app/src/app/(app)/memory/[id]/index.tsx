import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, orNoResponse } from '@/api/client';
import { errorCode } from '@/api/errors';
import { postCache } from '@/feed/cache';
import { reactionSummary, subject, uploadedAt } from '@/feed/describe';
import { GoneMemory } from '@/feed/Gone';
import { ReportSheet } from '@/feed/ReportSheet';
import { markPostSeen } from '@/feed/seen';
import { EMOJIS, type Post, type ReactionEmoji, type ReportReason } from '@/feed/types';
import { Avatar, Meta, PhotoCount } from '@/feed/ui';
import { usePost } from '@/feed/usePost';
import { useSession } from '@/session/SessionProvider';
import { withParticle } from '@/format';
import { CenterDialog } from '@/schedule/ui';
import {
  Body,
  ButtonRow,
  CherryNote,
  DangerButton,
  ErrorText,
  Heading,
  IconButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
  Title,
  TopBar,
} from '@/ui/components';
import { Text } from '@/ui/text';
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
    <Screen>
      <TopBar right={post ? <IconButton icon="ellipsis-vertical" size={22} label="더 보기" onPress={() => setMenuOpen(true)} /> : undefined} />
      {state.status === 'loading' ? (
        <CherryNote mood="sleep" />
      ) : state.status === 'error' ? (
        <CherryNote mood="sad" title="추억을 불러오지 못했어요">
          <PrimaryButton label="다시 시도" onPress={load} />
        </CherryNote>
      ) : post ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <PhotoPager post={post} />
          <View style={styles.body}>
            <View style={{ gap: 6 }}>
              {post.title ? <Title size={24}>{post.title}</Title> : null}
              <Meta post={post} />
            </View>
            {post.content ? <Text style={styles.content}>{post.content}</Text> : null}
            <View style={styles.author}>
              <Avatar user={post.author} />
              <Body size={13}>
                {post.author.id === me?.id ? '내가' : subject(post.author.nickname)} {uploadedAt(post.createdAt)}에 올림
              </Body>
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
            <Body size={13}>{reactionSummary(post, me?.id ?? 0, partnerName)}</Body>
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
        <Heading center size={19}>
          신고를 보냈어요
        </Heading>
        <Body center>
          운영자가 확인하고, 문제가 있으면 이 추억을 지워요. {withParticle(partnerName, '과', '와')} 더 나누고 싶지 않다면
          설정에서 커플 연결을 해제할 수 있어요
        </Body>
        <View style={{ marginTop: 8 }}>
          <PrimaryButton label="확인" height={50} onPress={() => setReport('closed')} />
        </View>
      </CenterDialog>
      <CenterDialog visible={confirming}>
        <Heading center size={19}>
          이 추억을 지울까요?
        </Heading>
        <Body center>
          사진과 리액션도 함께 지워지고 {partnerName}의 추억에서도 사라져요. 되돌릴 수 없어요
        </Body>
        {actionError ? <ErrorText>{actionError}</ErrorText> : null}
        <View style={{ marginTop: 8 }}>
          <ButtonRow>
            <SecondaryButton
              label="취소"
              height={50}
              onPress={() => {
                setConfirming(false);
                setActionError(null);
              }}
            />
            <DangerButton label="지우기" height={50} busy={deleting} onPress={remove} />
          </ButtonRow>
        </View>
      </CenterDialog>
    </Screen>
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
              <Image source={{ uri: item.viewUrl }} style={{ width, height: 340, backgroundColor: colors.wall }} resizeMode="cover" />
            </Pressable>
          ))}
        </ScrollView>
        <PhotoCount index={index} total={post.photos.length} />
      </View>
      <View style={styles.under}>
        {post.photos.length > 1 ? (
          <View style={styles.dots}>
            {post.photos.map((item, i) => (
              <View key={item.id} style={[styles.dot, i === index && styles.dotOn]} />
            ))}
          </View>
        ) : null}
        {photo?.caption ? (
          <Body center size={14}>
            {photo.caption}
          </Body>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  menuBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  menu: {
    position: 'absolute',
    right: 16,
    minWidth: 150,
    paddingVertical: 4,
    borderRadius: 18,
    backgroundColor: colors.background,
    shadowColor: colors.text,
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16 },
  menuText: { fontSize: 16, lineHeight: 24, color: colors.text },
  menuLine: { height: 1, marginHorizontal: 12, backgroundColor: colors.hairline },
  scroll: { paddingBottom: 24 },
  under: { paddingHorizontal: 24, paddingTop: 12, gap: 6 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.shelf },
  dotOn: { backgroundColor: colors.accent },
  body: { paddingHorizontal: 24, paddingTop: 12, gap: 14 },
  content: { fontSize: 16, lineHeight: 26, color: colors.text },
  author: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reactions: { flexDirection: 'row', justifyContent: 'space-between' },
  emoji: {
    width: 56,
    height: 50,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: colors.wall,
    backgroundColor: colors.wall,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiMine: { borderColor: colors.accent },
  // 이모지는 기기 글꼴로 그린다
  emojiText: { fontFamily: undefined, fontSize: 24, lineHeight: 32 },
});
