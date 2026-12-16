/**
 * 일정을 저장한 뒤 캘린더가 그 날짜를 보여 주게 한다(스토리보드 결정 5).
 * 입력 화면이 닫히며 캘린더로 돌아갈 때 캘린더가 한 번 꺼내 쓴다.
 */
let pending: string | null = null;

export function focusCalendarOn(date: string) {
  pending = date;
}

export function takeCalendarFocus(): string | null {
  const date = pending;
  pending = null;
  return date;
}
