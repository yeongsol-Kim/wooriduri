import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { errorCode, scheduleErrors } from '@/api/errors';
import { useSession } from '@/session/SessionProvider';
import { Gone } from '@/schedule/Gone';
import { type FormErrors, type FormValues, fieldsOf, noErrors, ScheduleForm, valuesOf } from '@/schedule/ScheduleForm';
import type { Schedule } from '@/schedule/types';
import { CenterDialog } from '@/schedule/ui';
import { Body, CherryNote, Heading, PrimaryButton, Screen, TopBar } from '@/ui/components';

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
      <Screen>
        <TopBar title="일정 수정" left="close" />
        {state.status === 'loading' ? <CherryNote mood="sleep" /> : <CherryNote mood="sad" title="일정을 불러오지 못했어요" />}
      </Screen>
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
        <Heading center size={19}>
          그 사이 일정이 바뀌었어요
        </Heading>
        <Body center>
          다른 곳에서 이 일정을 먼저 고쳤어요. 최신 내용을 불러와서 다시 고쳐 주세요. 지금 고친 내용은 저장되지 않았어요.
        </Body>
        <View style={{ marginTop: 10 }}>
          <PrimaryButton label="최신 내용 불러오기" height={50} onPress={reload} />
        </View>
      </CenterDialog>
    </>
  );
}
