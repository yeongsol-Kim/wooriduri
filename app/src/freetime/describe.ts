import { deviceTimezone } from '@/format';
import { clock24, localDateOf, parseDate, weekdayLabels } from '@/schedule/dates';
import type { FreeTimeDay, FreeTimeWeek, TimeSlot } from '@/freetime/types';

/** 조회할 수 있는 마지막 주(openapi.yaml weekOffset 0~4, 스토리보드 결정 7). */
export const LAST_WEEK_OFFSET = 4;

const WEEK_TITLES = ['이번 주', '다음 주', '2주 뒤', '3주 뒤', '4주 뒤'];

export function weekTitle(weekOffset: number): string {
  return WEEK_TITLES[weekOffset] ?? `${weekOffset}주 뒤`;
}

/** "12월 14일 ~ 20일", 달이 바뀌면 "12월 28일 ~ 1월 3일", 올해가 아니면 연도를 붙인다. 날짜는 서버가 준 주의 첫날과 끝날이다. */
export function weekRange(week: FreeTimeWeek, thisYear: number): string {
  const first = parseDate(week.days[0].date);
  const last = parseDate(week.days[week.days.length - 1].date);
  const head = `${first.year !== thisYear ? `${first.year}년 ` : ''}${first.month}월 ${first.day}일`;
  const tail = first.year !== last.year
    ? `${last.year}년 ${last.month}월 ${last.day}일`
    : first.month !== last.month
      ? `${last.month}월 ${last.day}일`
      : `${last.day}일`;
  return `${head} ~ ${tail}`;
}

/** 날짜 칸의 요일. 서버가 준 날짜를 글자로 바꿀 뿐이다. */
export function weekdayOf(date: string): string {
  const { year, month, day } = parseDate(date);
  return weekdayLabels[new Date(year, month - 1, day).getDay()];
}

/** 이번 주에서 오늘은 지남이 아닌 첫날이다. 지난 날은 서버가 PAST로 준다. */
export function todayOf(week: FreeTimeWeek): string | null {
  if (week.weekOffset !== 0) {
    return null;
  }
  return week.days.find((day) => day.status !== 'PAST')?.date ?? null;
}

/**
 * 빈 시간 "12:00~14:00". 시각은 기기 시간대로 보여 준다. 날짜 줄(커플 시간대)의 다음 날 0시에 끝나면 "24:00"이다.
 * 기기 시간대로 날짜 줄과 다른 날이면 "(다음 날)", "(전날)"을 붙인다(스토리보드 결정 6).
 */
export function slotText(slot: TimeSlot, date: string): string {
  return `${clockOn(slot.start, date, false)}~${clockOn(slot.end, date, true)}`;
}

/** 홈 벽시계의 "14:00부터"에 쓰는 시작 시각. slotText와 같은 규칙이다. */
export function slotStart(slot: TimeSlot, date: string): string {
  return clockOn(slot.start, date, false);
}

function clockOn(iso: string, date: string, isEnd: boolean): string {
  const local = localDateOf(iso);
  const clock = clock24(iso);
  if (local === date) {
    return clock;
  }
  if (local > date) {
    if (isEnd && clock === '00:00' && local === nextDay(date)) {
      return '24:00';
    }
    return `${clock}(다음 날)`;
  }
  return `${clock}(전날)`;
}

function nextDay(date: string): string {
  const { year, month, day } = parseDate(date);
  const next = new Date(year, month - 1, day + 1);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
}

const CITY: Record<string, string> = { 'Asia/Seoul': '서울' };

/** 폰 시간대가 커플 시간대와 다르면 "날짜는 서울 기준이에요"(스토리보드 결정 6). */
export function timezoneNote(week: FreeTimeWeek): string | null {
  if (week.timezone === deviceTimezone()) {
    return null;
  }
  return `날짜는 ${CITY[week.timezone] ?? week.timezone} 기준이에요`;
}

/** 이번 주 가장 가까운 빈 시간(스토리보드 결정 1). 서버가 준 날짜 순서대로 첫 빈 시간을 고를 뿐이다. */
export function nearestFree(week: FreeTimeWeek): { day: FreeTimeDay; slot: TimeSlot } | null {
  for (const day of week.days) {
    if (day.slots.length > 0) {
      return { day, slot: day.slots[0] };
    }
  }
  return null;
}
