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
};

// 일정 스토리보드(2026-12-16)의 사람 색. 날짜칸은 칠하기, 칩은 연한 배경 + 진한 글자(대비 4.5:1 이상), 점은 진한 색.
export const personColors = {
  INVITER: { fill: '#FFD7AE', chip: '#FFE9D2', chipText: '#8A4300', dot: '#E8710A' },
  INVITEE: { fill: '#C6DBFB', chip: '#E1ECFD', chipText: '#174EA6', dot: '#1A73E8' },
  COUPLE: { fill: '#FFE88A', chip: '#FFF3C2', chipText: '#6B5300' },
} as const;
