import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api, orNoResponse } from '@/api/client';
import { scheduleErrors } from '@/api/errors';
import { useSession } from '@/session/SessionProvider';
import { focusCalendarOn } from '@/schedule/calendarFocus';
import { defaultStartMinutes, todayKey } from '@/schedule/dates';
import { type FormErrors, type FormValues, fieldsOf, newValues, noErrors, ScheduleForm } from '@/schedule/ScheduleForm';

/** D-02 일정 등록 (일정 AC-1~6). 기본값은 내 일정, 고른 날짜, 오늘이면 다음 정시·다른 날이면 오후 7:00(스토리보드 결정 5). */
export default function NewScheduleScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const { me } = useSession();
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayKey();
  const [initial] = useState(() => newValues(day, defaultStartMinutes(day)));
  const [errors, setErrors] = useState<FormErrors>(noErrors);
  const [busy, setBusy] = useState(false);

  const submit = async (values: FormValues) => {
    setBusy(true);
    setErrors(noErrors);
    const { data, error } = await orNoResponse(
      api.POST('/schedules', { body: { ...fieldsOf(values), kind: values.kind, visibility: values.visibility, notBusy: values.notBusy } }),
    );
    setBusy(false);
    if (!data) {
      setErrors(scheduleErrors(error));
      return;
    }
    // 저장하면 캘린더의 그 날짜로 간다(스토리보드 결정 5)
    focusCalendarOn(values.startDate);
    router.back();
  };

  return (
    <ScheduleForm
      heading="새 일정"
      submitLabel="저장"
      initial={initial}
      kindLocked={false}
      coupleAvailable={Boolean(me?.couple)}
      partnerName={me?.couple?.partner.nickname}
      errors={errors}
      busy={busy}
      onSubmit={submit}
    />
  );
}
