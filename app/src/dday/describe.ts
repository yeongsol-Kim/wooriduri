import { parseDate, shortDate } from '@/schedule/dates';
import type { Anniversary, Dday } from '@/dday/types';

/** "100일", "1주년" */
export function anniversaryName(anniversary: Anniversary): string {
  return anniversary.kind === 'YEARS' ? `${anniversary.number}주년` : `${anniversary.number}일`;
}

/** 같은 날의 기념일을 붙인다: "1주년·400일" (스토리보드 결정 5). 순서는 서버가 준 대로다. */
export function joinedNames(anniversaries: Anniversary[]): string {
  return anniversaries.map(anniversaryName).join('·');
}

/** "2026년 12월 18일" */
export function fullDate(key: string): string {
  const { year, month, day } = parseDate(key);
  return `${year}년 ${month}월 ${day}일`;
}

/** "2026년 12월 18일 (금)" */
export function fullDateWithWeekday(key: string): string {
  return `${parseDate(key).year}년 ${shortDate(key)}`;
}

/** 다가오는 기념일 중 맨 앞 날짜의 것들. 홈 한 줄에 쓴다. */
export function nextAnniversaries(dday: Dday): Anniversary[] {
  const first = dday.upcoming[0];
  return first ? dday.upcoming.filter((anniversary) => anniversary.date === first.date) : [];
}

/** "100일까지 D-2 (2026년 12월 18일)" */
export function nextLine(dday: Dday): string | null {
  const next = nextAnniversaries(dday);
  if (next.length === 0) {
    return null;
  }
  return `${joinedNames(next)}까지 D-${next[0].daysLeft} (${fullDate(next[0].date)})`;
}
