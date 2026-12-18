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

/** 나를 알리는 이름(닉네임#태그). 둘만 보는 화면(홈 D-day 카드, 우리 정보, 연결 완료)에는 닉네임만 쓴다. */
export function displayName(user: { nickname: string; tag: string }): string {
  return `${user.nickname}#${user.tag}`;
}

/** 이름 뒤 조사. 받침이 있으면 withFinal("과", "을"), 없으면 withoutFinal("와", "를"). 한글이 아니면 받침이 없는 쪽. */
export function withParticle(name: string, withFinal: string, withoutFinal: string): string {
  const last = name.charCodeAt(name.length - 1);
  const hangul = last >= 0xac00 && last <= 0xd7a3;
  return `${name}${hangul && (last - 0xac00) % 28 !== 0 ? withFinal : withoutFinal}`;
}
