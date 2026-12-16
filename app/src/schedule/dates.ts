/**
 * 일정 화면의 날짜·시각 표시. 시각은 기기 시간대로 바꿔서 보여 주기만 한다(CLAUDE.md 9장).
 * 어느 날에 어떤 일정이 있는지, 무슨 색인지는 서버가 정한다(캘린더 응답의 days). 여기서 계산하지 않는다.
 *
 * 날짜는 "2026-12-24" 같은 문자열로 주고받는다. 서버의 종일 일정 날짜, 캘린더 날짜칸과 같은 모양이다.
 */

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export const weekdayLabels = WEEKDAYS;

const pad = (value: number) => String(value).padStart(2, '0');

export function dateKey(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function parseDate(key: string): { year: number; month: number; day: number } {
  const [year, month, day] = key.split('-').map(Number);
  return { year, month, day };
}

/** 기기 시간대의 오늘. */
export function todayKey(now: Date = new Date()): string {
  return dateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** 서버가 준 시각(UTC)의 기기 시간대 날짜. */
export function localDateOf(iso: string): string {
  return todayKey(new Date(iso));
}

/** "2026-12" */
export function monthOf(key: string): string {
  return key.slice(0, 7);
}

export function shiftMonth(month: string, delta: number): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(year, m - 1 + delta, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** "2026년 12월" */
export function monthTitle(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return `${year}년 ${m}월`;
}

function weekdayOf(key: string): number {
  const { year, month, day } = parseDate(key);
  return new Date(year, month - 1, day).getDay();
}

/** "12월 24일 목요일" */
export function longDate(key: string): string {
  const { month, day } = parseDate(key);
  return `${month}월 ${day}일 ${WEEKDAYS[weekdayOf(key)]}요일`;
}

/** "12월 24일 (목)" */
export function shortDate(key: string): string {
  const { month, day } = parseDate(key);
  return `${month}월 ${day}일 (${WEEKDAYS[weekdayOf(key)]})`;
}

/** 24시간 표기 "19:00" (스토리보드 결정 4) */
export function clock24(iso: string): string {
  const date = new Date(iso);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 입력 화면의 시각 "오후 7:00". minutes는 0시부터 센 분이다. */
export function clockKorean(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const half = hour < 12 ? '오전' : '오후';
  const shown = hour % 12 === 0 ? 12 : hour % 12;
  return `${half} ${shown}:${pad(minute)}`;
}

/** 서버가 준 시각을 기기 시간대의 0시부터 센 분으로. */
export function minutesOf(iso: string): number {
  const date = new Date(iso);
  return date.getHours() * 60 + date.getMinutes();
}

/** 기기 시간대의 날짜와 시각을 서버에 보낼 시각(ISO, UTC)으로. */
export function toInstant(key: string, minutes: number): string {
  const { year, month, day } = parseDate(key);
  return new Date(year, month - 1, day, Math.floor(minutes / 60), minutes % 60).toISOString();
}

/** 날짜에 분을 더한 기기 시간대의 날짜와 시각. 끝나는 시간 기본값(시작 + 1시간)에 쓴다. */
export function addMinutes(key: string, minutes: number, delta: number): { date: string; minutes: number } {
  const instant = new Date(toInstant(key, minutes));
  instant.setMinutes(instant.getMinutes() + delta);
  return { date: todayKey(instant), minutes: instant.getHours() * 60 + instant.getMinutes() };
}

/** 새 일정의 기본 시작 시각: 오늘이면 다음 정시, 다른 날이면 오후 7:00 (스토리보드 결정 5). */
export function defaultStartMinutes(key: string, now: Date = new Date()): number {
  if (key !== todayKey(now)) {
    return 19 * 60;
  }
  return Math.min((now.getHours() + 1) * 60, 23 * 60);
}

/**
 * 달력 모양. 일요일부터 시작하는 주 단위 칸(스토리보드 결정 4). 앞뒤 달 칸은 inMonth가 false다.
 * 칠하기는 하지 않는다. 그달 칸의 색은 서버가 준 days로 칠한다.
 */
export function monthCells(month: string): { key: string; day: number; inMonth: boolean }[] {
  const [year, m] = month.split('-').map(Number);
  const first = new Date(year, m - 1, 1);
  const lead = first.getDay();
  const length = new Date(year, m, 0).getDate();
  const rows = Math.ceil((lead + length) / 7);
  const cells = [];
  for (let i = 0; i < rows * 7; i++) {
    const date = new Date(year, m - 1, 1 - lead + i);
    cells.push({
      key: todayKey(date),
      day: date.getDate(),
      inMonth: date.getMonth() === m - 1,
    });
  }
  return cells;
}
