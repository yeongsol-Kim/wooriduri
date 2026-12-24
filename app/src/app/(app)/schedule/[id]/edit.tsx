import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { errorCode, scheduleErrors } from '@/api/errors';
import { useSession } from '@/session/SessionProvider';
import { Gone } from '@/schedule/Gone';
import { type FormErrors, type FormValues, fieldsOf, noErrors, ScheduleForm, valuesOf } from '@/schedule/ScheduleForm';
import type { Schedule } from '@/schedule/types';
import { CenterDialog } from '@/schedule/ui';
import { PrimaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

type State = { status: 'loading' } | { status: 'gone' } | { status: 'error' } | { status: 'ready'; schedule: Schedule };

/** D-02 일정 수정 (일정 AC-14, 16~18). 그 사이 누가 고쳤으면(409) 최신 내용을 다시 불러온다(스토리보드 결정 6). */
export default function EditScheduleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me } = useSession();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [errors, setErrors] = useState<FormErrors>(noErrors);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await orNoResponse(
      api.GET('/schedules/{scheduleId}', { params: { path: { scheduleId: Number(id) } } }),
    );
    if (data) {
      setState({ status: 'ready', schedule: data });
      return;
    }
    const code = errorCode(error);
    setState({ status: code === 'NOT_FOUND' || code === 'FORBIDDEN' ? 'gone' : 'error' });
  }, [id]);

  useEffect(() => {
    (async () => {
      await load();
    })();
  }, [load]);

  if (state.status === 'gone') {
    return <Gone />;
  }
  if (state.status !== 'ready') {
    return (
      <View style={styles.center}>
        {state.status === 'loading' ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <Text style={styles.stateText}>일정을 불러오지 못했어요</Text>
        )}
      </View>
    );
  }

  const { schedule } = state;
  const submit = async (values: FormValues) => {
    setBusy(true);
    setErrors(noErrors);
    const { data, error } = await orNoResponse(
      api.PUT('/schedules/{scheduleId}', {
        params: { path: { scheduleId: schedule.id } },
        body: { ...fieldsOf(values), visibility: values.visibility, notBusy: values.notBusy, version: schedule.version },
      }),
    );
    setBusy(false);
    if (data) {
      router.back();
      return;
    }
    const code = errorCode(error);
    if (code === 'SCHEDULE_CONFLICT') {
      setConflict(true);
    } else if (code === 'NOT_FOUND' || code === 'FORBIDDEN') {
      setState({ status: 'gone' });
    } else {
      setErrors(scheduleErrors(error));
    }
  };

  const reload = async () => {
    await load();
    setErrors(noErrors);
    setConflict(false);
  };

  return (
    <>
      <ScheduleForm
        // 최신 내용을 불러오면 version이 바뀌어 입력 칸을 새 내용으로 다시 채운다
        key={schedule.version}
        heading="일정 수정"
        submitLabel="수정 저장"
        initial={valuesOf(schedule)}
        kindLocked
        coupleAvailable={Boolean(me?.couple)}
        partnerName={me?.couple?.partner.nickname}
        errors={errors}
        busy={busy}
        onSubmit={submit}
      />
      <CenterDialog visible={conflict}>
        <Text accessibilityRole="header" style={styles.dialogTitle}>
          그 사이 일정이 바뀌었어요
        </Text>
        <Text style={styles.dialogBody}>
          다른 곳에서 이 일정을 먼저 고쳤어요. 최신 내용을 불러와서 다시 고쳐 주세요. 지금 고친 내용은 저장되지 않았어요.
        </Text>
        <View style={{ marginTop: 8 }}>
          <PrimaryButton label="최신 내용 불러오기" onPress={reload} />
        </View>
      </CenterDialog>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  stateText: { fontSize: 15, color: colors.subtext },
  dialogTitle: { fontSize: 19, fontWeight: '700', color: colors.text },
  dialogBody: { fontSize: 15, lineHeight: 24, color: colors.subtext },
});
