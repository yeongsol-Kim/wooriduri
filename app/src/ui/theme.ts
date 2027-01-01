// 스토리보드(2026-12-14)의 색. 글자 대비 4.5:1 이상인 값만 쓴다.
export const colors = {
  accent: '#C2334C',
  accentSoft: '#FDE8EC',
  partnerSoft: '#E8F0FE',
  text: '#202124',
  subtext: '#5F6368',
  border: '#DADCE0',
  background: '#FFFFFF',
  backgroundMuted: '#F8F9FA',
  error: '#B3261E',
  /** 완료 표시("정했어요"). 흰 바탕 대비 4.5:1 이상 */
  done: '#1E7E34',
  /** 지난 날짜("지남"). 회색 바탕 #F1F3F4 위에서도 4.5:1 이상 */
  mutedText: '#5F6368',
  /** 쓸 수 없는 화살표. 꺼진 상태라 대비 기준에서 빠진다 */
  disabled: '#9AA0A6',
  /** 스플래시 바탕. 앱 아이콘 바탕(scripts/make-icons.mjs)과 app.json 스플래시 바탕과 같은 크림색. 강조색 글자 대비 4.5:1 이상 */
  splashBackground: '#FFF6E9',
};

// 일정 스토리보드(2026-12-16)의 사람 색. 날짜칸은 칠하기, 칩은 연한 배경 + 진한 글자(대비 4.5:1 이상), 점은 진한 색.
export const personColors = {
  INVITER: { fill: '#FFD7AE', chip: '#FFE9D2', chipText: '#8A4300', dot: '#E8710A' },
  INVITEE: { fill: '#C6DBFB', chip: '#E1ECFD', chipText: '#174EA6', dot: '#1A73E8' },
  COUPLE: { fill: '#FFE88A', chip: '#FFF3C2', chipText: '#6B5300' },
} as const;

// 홈의 도트 방(2027-01-01 스토리보드)에서 쓰는 사람 색. 캐릭터 옷(scripts/make-room.mjs)과 같은 색이다.
export const roomColors = { INVITER: '#F08A2C', INVITEE: '#4C8DEB', COUPLE: '#FFD45E' } as const;

// 캘린더 할 일 점의 색(할 일 AC-11-2, 2026-12-20 사람 결정). 우리 할 일은 분홍(앱 강조색), 내 할 일은 진회색.
export const todoDotColors = {
  COUPLE: '#C2334C',
  PERSONAL: '#3C4043',
} as const;
