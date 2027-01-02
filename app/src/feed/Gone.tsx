import { router } from 'expo-router';

import { CherryNote, PrimaryButton, Screen, TopBar } from '@/ui/components';

/** D-05 볼 수 없는 추억(스토리보드 Detail-Gone). 지워졌거나(404) 볼 수 없을 때(403, 피드 AC-14, 17). */
export function GoneMemory() {
  return (
    <Screen>
      <TopBar />
      <CherryNote mood="sad" title="볼 수 없는 추억이에요" body="지워졌거나 볼 수 없는 추억이에요">
        <PrimaryButton label="추억으로 돌아가기" onPress={() => router.dismissTo('/feed')} />
      </CherryNote>
    </Screen>
  );
}
