import { CherryNote, Screen } from '@/ui/components';

/** 아직 만들지 않은 화면. 그 기능의 스토리보드를 확인받은 뒤 채운다. */
export function NotYet({ title }: { title: string }) {
  return (
    <Screen>
      <CherryNote mood="sleep" title={title} body="이 화면은 아직 만들고 있어요" />
    </Screen>
  );
}
