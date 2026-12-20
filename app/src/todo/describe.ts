import { withParticle } from '@/format';
import { shortDate } from '@/schedule/dates';
import type { Todo } from '@/todo/types';

/**
 * 할 일 한 줄의 아래 글자: 마감일 "12월 20일 (일)"과, 우리 할 일이면 완료한 사람 "준호가 완료"(스토리보드 결정 3, 4).
 * 오늘과 비교하지 않는다("오늘까지", "지남" 없음). 완료한 사람이 탈퇴했으면(doneBy가 null) 이름을 붙이지 않는다.
 */
export function subLine(todo: Todo): string {
  const parts: string[] = [];
  if (todo.dueDate) {
    parts.push(shortDate(todo.dueDate));
  }
  if (todo.kind === 'COUPLE' && todo.doneAt && todo.doneBy) {
    parts.push(`${withParticle(todo.doneBy.nickname, '이', '가')} 완료`);
  }
  return parts.join(' · ');
}
