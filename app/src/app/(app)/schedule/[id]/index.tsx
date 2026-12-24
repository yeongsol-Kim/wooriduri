import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { type ComponentProps, useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, orNoResponse } from '@/api/client';
import { errorCode } from '@/api/errors';
import { withParticle } from '@/format';
import { useSession } from '@/session/SessionProvider';
import { whenLines } from '@/schedule/describe';
import { Gone } from '@/schedule/Gone';
import type { Schedule } from '@/schedule/types';
import { BottomSheet, Chip } from '@/schedule/ui';
import { BackButton, ErrorText } from '@/ui/components';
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
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <BackButton />
      </View>
      {state.status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : state.status === 'error' || !schedule ? (
        <View style={styles.center}>
          <Text style={styles.stateText}>일정을 불러오지 못했어요</Text>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            <View style={styles.heading}>
              <View style={styles.chips}>
                <Chip label={chipLabel} schedule={schedule} large />
                {schedule.visibility === 'PRIVATE' ? (
                  <View style={styles.privateBadge}>
                    <Ionicons name="lock-closed-outline" size={14} color="#3C4043" />
                    <Text style={styles.privateBadgeText}>나만 보기</Text>
                  </View>
                ) : null}
                {/* 서버가 준 notBusy로만 그린다. 상대의 나만 보기 일정이어도 보인다(바쁘지 않음 스토리보드 결정 3, 일정 AC-27, 32) */}
                {schedule.notBusy ? (
                  <View style={[styles.privateBadge, styles.notBusyBadge]}>
                    <Ionicons name="cafe-outline" size={14} color="#1E6B34" />
                    <Text style={[styles.privateBadgeText, styles.notBusyBadgeText]}>바쁘지 않음</Text>
                  </View>
                ) : null}
              </View>
              <Text accessibilityRole="header" style={styles.title}>
                {schedule.title}
              </Text>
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
                <Fact icon="document-text-outline" label="메모" muted>
                  {schedule.memo}
                </Fact>
              ) : null}
            </View>
          </ScrollView>
          {schedule.editable && schedule.notBusy ? (
            // 바쁘지 않음 스토리보드 결정 4
            <Text style={styles.notBusyNote}>만날 시간 찾기에서는 이 일정을 빼고 계산해요</Text>
          ) : null}
          {schedule.editable ? (
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setConfirming(true)}
                style={[styles.action, styles.deleteOutline]}
              >
                <Text style={styles.deleteLabel}>삭제</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/schedule/${schedule.id}/edit`)}
                style={[styles.action, styles.edit]}
              >
                <Text style={styles.editLabel}>수정</Text>
              </Pressable>
            </View>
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
            <Text accessibilityRole="header" style={styles.sheetTitle}>
              {schedule.title} 일정을 삭제할까요?
            </Text>
            <Text style={styles.sheetBody}>
              {partner ? `${partner.nickname}의 캘린더에서도 사라지고, 되돌릴 수 없어요.` : '되돌릴 수 없어요.'}
            </Text>
            {deleteError ? <ErrorText>{deleteError}</ErrorText> : null}
            <View style={styles.sheetActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setConfirming(false)}
                style={[styles.action, styles.cancel]}
              >
                <Text style={styles.cancelLabel}>취소</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: deleting }}
                disabled={deleting}
                onPress={remove}
                style={[styles.action, styles.deleteFilled]}
              >
                {deleting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.editLabel}>삭제</Text>}
              </Pressable>
            </View>
          </BottomSheet>
        </>
      )}
    </SafeAreaView>
  );
}

type IconName = ComponentProps<typeof Ionicons>['name'];

function Fact({ icon, label, muted, children }: { icon: IconName; label: string; muted?: boolean; children: string }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={22} color={colors.subtext} accessibilityLabel={label} style={{ marginTop: 1 }} />
      <Text style={[styles.factText, muted && { color: '#3C4043' }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  top: { height: 56, paddingHorizontal: 18, justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stateText: { fontSize: 15, color: colors.subtext },
  body: { paddingHorizontal: 24, paddingTop: 8, gap: 24 },
  heading: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  privateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F1F3F4',
  },
  privateBadgeText: { fontSize: 13, fontWeight: '700', color: '#3C4043' },
  notBusyBadge: { backgroundColor: '#E6F4EA' },
  notBusyBadgeText: { color: '#1E6B34' },
  notBusyNote: { paddingHorizontal: 24, paddingTop: 12, fontSize: 14, color: colors.subtext, textAlign: 'center', lineHeight: 21 },
  title: { fontSize: 26, lineHeight: 35, fontWeight: '700', color: colors.text },
  facts: { gap: 18 },
  fact: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  factText: { flex: 1, fontSize: 16, lineHeight: 24, color: colors.text },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
  action: { flex: 1, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  deleteOutline: { borderWidth: 1.5, borderColor: colors.border },
  deleteLabel: { color: colors.error, fontSize: 16, fontWeight: '700' },
  edit: { backgroundColor: colors.accent },
  editLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  readOnly: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, fontSize: 14, color: colors.subtext, textAlign: 'center', lineHeight: 21 },
  sheetTitle: { fontSize: 19, fontWeight: '700', color: colors.text },
  sheetBody: { fontSize: 15, lineHeight: 24, color: colors.subtext },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancel: { borderWidth: 1.5, borderColor: colors.border },
  cancelLabel: { color: colors.text, fontSize: 16, fontWeight: '500' },
  deleteFilled: { backgroundColor: colors.error },
});
