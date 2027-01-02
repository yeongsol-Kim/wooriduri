import { router } from 'expo-router';

import { CherryNote, PrimaryButton, Screen } from '@/ui/components';

/** D-03 볼 수 없는 일정. 지워졌거나(404) 커플 연결이 바뀌어 권한이 없을 때(403, 스토리보드 결정 2). */
export function Gone() {
  return (
    <Screen>
      <CherryNote mood="sad" title="볼 수 없는 일정이에요" body={'삭제됐거나, 커플 연결이 바뀌어서\n더 이상 볼 수 없어요.'}>
        <PrimaryButton label="캘린더로 돌아가기" onPress={() => router.dismissTo('/calendar')} />
      </CherryNote>
    </Screen>
  );
}
