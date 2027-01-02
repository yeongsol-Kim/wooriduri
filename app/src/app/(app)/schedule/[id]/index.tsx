import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { type ComponentProps, useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { errorCode } from '@/api/errors';
import { withParticle } from '@/format';
import { useSession } from '@/session/SessionProvider';
import { whenLines } from '@/schedule/describe';
import { Gone } from '@/schedule/Gone';
import type { Schedule } from '@/schedule/types';
import { BottomSheet, Chip } from '@/schedule/ui';
import {
  Body,
  ButtonRow,
  CherryNote,
  DangerButton,
  ErrorText,
  Footer,
  Heading,
  PrimaryButton,
  Screen,
  SecondaryButton,
  Title,
  TopBar,
} from '@/ui/components';
import { Text } from '@/ui/text';
import { colors } from '@/ui/theme';

type State = { status: 'loading' } | { status: 'gone' } | { status: 'error' } | { status: 'ready'; schedule: Schedule };

/** D-03 일정 상세 (일정 AC-10, 15~17, 19~21, 23) */
export default function ScheduleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me } = useSession();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // 수정하고 돌아오면 바뀐 내용을 다시 읽는다
  useFocusEffect(
    useCallback(() => {
      (async () => {
        const { data, error } = await orNoResponse(
          api.GET('/schedules/{scheduleId}', { params: { path: { scheduleId: Number(id) } } }),
        );
        if (data) {
          setState({ status: 'ready', schedule: data });
        } else {
          const code = errorCode(error);
          setState({ status: code === 'NOT_FOUND' || code === 'FORBIDDEN' ? 'gone' : 'error' });
        }
      })();
    }, [id]),
  );

  if (state.status === 'gone') {
    return <Gone />;
  }

  const remove = async () => {
    setDeleting(true);
    setDeleteError(null);
    const { error, response } = await orNoResponse(
      api.DELETE('/schedules/{scheduleId}', { params: { path: { scheduleId: Number(id) } } }),
    );
    setDeleting(false);
    if (response?.ok) {
      setConfirming(false);
      router.back();
      return;
    }
    const code = errorCode(error);
    if (code === 'NOT_FOUND' || code === 'FORBIDDEN') {
      setConfirming(false);
      setState({ status: 'gone' });
      return;
    }
    setDeleteError('삭제하지 못했어요. 잠시 후 다시 시도해 주세요');
  };

  const schedule = state.status === 'ready' ? state.schedule : null;
  const partner = me?.couple?.partner;
  const mine = schedule?.owner.id === me?.id;

  let chipLabel = '';
  if (schedule) {
    if (schedule.kind === 'COUPLE') {
      chipLabel = '우리 일정';
    } else if (mine) {
      chipLabel = `${schedule.owner.nickname} · 내 일정`;
    } else {
      chipLabel = `${schedule.owner.nickname}의 일정`;
    }
  }

  return (
    <Screen>
      <TopBar />
      {state.status === 'loading' ? (
        <CherryNote mood="sleep" />
      ) : state.status === 'error' || !schedule ? (
        <CherryNote mood="sad" title="일정을 불러오지 못했어요" />
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            <View style={styles.heading}>
              <View style={styles.chips}>
                <Chip label={chipLabel} schedule={schedule} large />
                {schedule.visibility === 'PRIVATE' ? (
                  <View style={styles.badge}>
                    <Ionicons name="lock-closed-outline" size={14} color={colors.text} />
                    <Text style={styles.badgeText}>나만 보기</Text>
                  </View>
                ) : null}
                {/* 서버가 준 notBusy로만 그린다. 상대의 나만 보기 일정이어도 보인다(바쁘지 않음 스토리보드 결정 3, 일정 AC-27, 32) */}
                {schedule.notBusy ? (
                  <View style={[styles.badge, { backgroundColor: '#DFEAD8' }]}>
                    <Ionicons name="cafe-outline" size={14} color="#2F5A2B" />
                    <Text style={[styles.badgeText, { color: '#2F5A2B' }]}>바쁘지 않음</Text>
                  </View>
                ) : null}
              </View>
              <Title>{schedule.title}</Title>
            </View>
            <View style={styles.facts}>
              <Fact icon="time-outline" label="시간">
                {whenLines(schedule).join('\n')}
              </Fact>
              {schedule.location ? (
                <Fact icon="location-outline" label="장소">
                  {schedule.location}
                </Fact>
              ) : null}
              {schedule.memo ? (
                <Fact icon="document-text-outline" label="메모">
                  {schedule.memo}
                </Fact>
              ) : null}
            </View>
          </ScrollView>
          {schedule.editable ? (
            <Footer>
              {schedule.notBusy ? (
                // 바쁘지 않음 스토리보드 결정 4
                <Body center size={14}>
                  만날 시간 찾기에서는 이 일정을 빼고 계산해요
                </Body>
              ) : null}
              <ButtonRow>
                <SecondaryButton label="삭제" color={colors.error} onPress={() => setConfirming(true)} />
                <PrimaryButton label="수정" onPress={() => router.push(`/schedule/${schedule.id}/edit`)} />
              </ButtonRow>
            </Footer>
          ) : (
            <Text style={styles.readOnly}>
              {/* 상대의 나만 보기 일정은 서버가 제목을 "비공개 일정"으로, 장소·메모를 비워 보낸다(일정 AC-23) */}
              {schedule.visibility === 'PRIVATE'
                ? `${withParticle(schedule.owner.nickname, '이', '가')} 나만 보기로 둔 일정이에요\n시간만 볼 수 있어요`
                : schedule.notBusy
                  ? // 바쁘지 않음 스토리보드 결정 4
                    `${withParticle(schedule.owner.nickname, '이', '가')} 바쁘지 않다고 표시한 일정이에요\n만날 시간 찾기에서는 빼고 계산해요`
                  : `${schedule.owner.nickname}의 일정은 볼 수만 있어요`}
            </Text>
          )}

          <BottomSheet visible={confirming} onClose={() => setConfirming(false)}>
            <View style={{ gap: 6 }}>
              <Heading size={19}>{schedule.title} 일정을 삭제할까요?</Heading>
              <Body>{partner ? `${partner.nickname}의 캘린더에서도 사라지고, 되돌릴 수 없어요.` : '되돌릴 수 없어요.'}</Body>
            </View>
            {deleteError ? <ErrorText>{deleteError}</ErrorText> : null}
            <ButtonRow>
              <SecondaryButton label="취소" onPress={() => setConfirming(false)} />
              <DangerButton label="삭제" busy={deleting} onPress={remove} />
            </ButtonRow>
          </BottomSheet>
        </>
      )}
    </Screen>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

function Fact({ icon, label, children }: { icon: IconName; label: string; children: string }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={22} color={colors.subtext} accessibilityLabel={label} style={{ marginTop: 1 }} />
      <Text style={styles.factText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 4, paddingBottom: 16, gap: 26 },
  heading: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: colors.wall,
  },
  badgeText: { fontSize: 14, lineHeight: 21, color: colors.text },
  facts: { gap: 18 },
  fact: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  factText: { flex: 1, fontSize: 16, lineHeight: 25, color: colors.text },
  readOnly: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, fontSize: 14, color: colors.subtext, textAlign: 'center', lineHeight: 21 },
});
