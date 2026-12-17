import { parseDate, todayKey } from '@/schedule/dates';
import type { Post } from '@/feed/types';

/**
 * 추억 날짜 표시(스토리보드 확정 메모 1). 날짜는 서버가 준 값을 그대로 보여 주기만 한다.
 * 올해면 "12월 14일", 다른 해면 "2025년 12월 14일". 기간은 "9월 12일 ~ 14일", 달이 다르면 "9월 30일 ~ 10월 2일".
 */
export function memoryDate(startDate: string, endDate: string | null, today: string = todayKey()): string {
  const thisYear = parseDate(today).year;
  const start = parseDate(startDate);
  const withYear = (date: { year: number; month: number; day: number }, showYear: boolean) =>
    `${showYear ? `${date.year}년 ` : ''}${date.month}월 ${date.day}일`;
  if (!endDate) {
    return withYear(start, start.year !== thisYear);
  }
  const end = parseDate(endDate);
  const showYear = start.year !== thisYear || end.year !== thisYear;
  const left = withYear(start, showYear);
  if (start.year === end.year && start.month === end.month) {
    return `${left} ~ ${end.day}일`;
  }
  return `${left} ~ ${withYear(end, showYear && start.year !== end.year)}`;
}

/** 올린 시각을 기기 시간대로. 예: "12월 16일 오후 7:40" */
export function uploadedAt(iso: string): string {
  return new Date(iso).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** 이름 뒤의 "이/가". 받침이 있으면 "이". */
export function subject(name: string): string {
  const last = name.charCodeAt(name.length - 1);
  const hangul = last >= 0xac00 && last <= 0xd7a3;
  return `${name}${hangul && (last - 0xac00) % 28 !== 0 ? '이' : '가'}`;
}

/** 상세 리액션 아래 문구. 예: "준호가 😂를 남겼어요", "내가 ❤️를 남겼어요 · 같은 걸 다시 누르면 취소돼요" */
export function reactionSummary(post: Post, meId: number, partnerName: string): string {
  const mine = post.reactions.find((reaction) => reaction.userId === meId);
  const theirs = post.reactions.find((reaction) => reaction.userId !== meId);
  const parts: string[] = [];
  if (theirs) {
    parts.push(`${subject(partnerName)} ${theirs.emoji}를 남겼어요`);
  }
  if (mine) {
    parts.push(`내가 ${mine.emoji}를 남겼어요`, '같은 걸 다시 누르면 취소돼요');
  }
  return parts.length > 0 ? parts.join(' · ') : '눌러서 리액션을 남겨 보세요';
}
