// 크림과 체리 테마(2027-01-01 사람 결정)의 색. 글자 대비 4.5:1 이상인 값만 쓴다.
export const colors = {
  accent: '#C2334C',
  /** 고른 기간처럼 강조색을 옅게 깔 때 */
  accentSoft: '#F7DDD8',
  text: '#4A332C',
  subtext: '#7A5F55',
  /** 벽. 화면 머리, 보조 버튼, 나눔 단추의 바탕. 스플래시 바탕(app.json)과 같은 색 */
  wall: '#F8E9D6',
  /** 벽과 바닥 사이의 선 */
  shelf: '#EBD3BA',
  background: '#FFFCF7',
  /** 묶음 상자의 바탕 */
  soft: '#FAF0E2',
  /** 목록 줄 사이의 선 */
  hairline: '#F0E1CF',
  /** 입력칸 밑줄과 고르지 않은 동그라미 */
  border: '#CDB49C',
  error: '#B3261E',
  /** 누를 수 없는 버튼의 바탕. 꺼진 상태라 대비 기준에서 빠진다 */
  buttonOff: '#EAD9C6',
  /** 쓸 수 없는 화살표와 날짜. 꺼진 상태라 대비 기준에서 빠진다 */
  disabled: '#B09A89',
  switchOff: '#D9C4AE',
  /** 창 뒤를 덮는 그늘 */
  shade: 'rgba(74, 51, 44, 0.45)',
  /** 사진 위 글자판 */
  photoBadge: 'rgba(40, 26, 20, 0.68)',
};

/** 글꼴(src/app/_layout.tsx에서 불러온다). 굵기가 하나뿐이라 fontWeight를 같이 쓰지 않는다. */
export const fonts = {
  /** 제목과 큰 숫자: 고운바탕 */
  title: 'GowunBatang_700Bold',
  /** 나머지 글자: 고운돋움 */
  body: 'GowunDodum_400Regular',
} as const;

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
