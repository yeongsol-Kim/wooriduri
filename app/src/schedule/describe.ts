import { clock24, localDateOf, shortDate } from '@/schedule/dates';
import type { Schedule } from '@/schedule/types';

/**
 * 상세 화면의 시간 두 줄. 예: ["12월 24일 (목)", "10:00 ~ 11:00"], ["12월 27일 (일) ~ 12월 28일 (월)", "종일"].
 * 시각은 기기 시간대로 보여 준다(일정 AC-12). 종일 일정은 날짜 그대로다(AC-13).
 */
export function whenLines(schedule: Schedule): [string, string] {
  if (schedule.allDay && schedule.startDate && schedule.endDate) {
    const range =
      schedule.startDate === schedule.endDate
        ? shortDate(schedule.startDate)
        : `${shortDate(schedule.startDate)} ~ ${shortDate(schedule.endDate)}`;
    return [range, '종일'];
  }
  const start = schedule.startAt as string;
  const startDay = localDateOf(start);
  if (!schedule.endAt) {
    return [shortDate(startDay), `${clock24(start)} ~`];
  }
  const endDay = localDateOf(schedule.endAt);
  if (endDay === startDay) {
    return [shortDate(startDay), `${clock24(start)} ~ ${clock24(schedule.endAt)}`];
  }
  return [`${shortDate(startDay)} ${clock24(start)} ~`, `${shortDate(endDay)} ${clock24(schedule.endAt)}`];
}
