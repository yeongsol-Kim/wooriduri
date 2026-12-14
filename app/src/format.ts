import { getCalendars } from 'expo-localization';

/** 초대를 만들 때 보내는 기기 시간대(계정 AC-10). 알 수 없으면 서울. */
export function deviceTimezone(): string {
  return getCalendars()[0]?.timeZone ?? 'Asia/Seoul';
}

/**
 * 서버가 준 만료 시각을 기기 시간대로 보여 준다. 남은 시간을 계산하지 않는다(CLAUDE.md 9장, 2026-12-14 결정).
 * 예: "12월 15일 오후 11:34"
 */
export function formatExpiry(expiresAt: string): string {
  return new Date(expiresAt).toLocaleString('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function displayName(user: { nickname: string; tag: string }): string {
  return `${user.nickname}#${user.tag}`;
}
