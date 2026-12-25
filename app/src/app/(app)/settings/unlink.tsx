import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { errorCode, unlinkError } from '@/api/errors';
import { withParticle } from '@/format';
import { useSession } from '@/session/SessionProvider';
import { Bullets, ConfirmDialog, DangerButton, SettingsScreen, settingsStyles } from '@/settings/ui';

/**
 * P-05 커플 연결 해제(계정 AC-19, 20, 설정 스토리보드 P05-*). 안내 → 확인 창, 두 번 묻는다(결정 6).
 * 해제하면 내 폰은 커플 연결(S-03)로 간다. 상대 폰은 다음에 화면을 열 때 "커플이 아닐 때" 화면들이 보인다(결정 7).
 */
export default function UnlinkScreen() {
  const { me, reloadMe } = useSession();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const partner = me?.couple?.partner.nickname ?? '상대';

  async function unlink() {
    setBusy(true);
    setError(null);
    const { response, error: problem } = await orNoResponse(api.DELETE('/couple'));
    if (response?.ok) {
      await leave();
      return;
    }
    setBusy(false);
    setError(unlinkError(problem));
    // 상대가 먼저 해제했으면(COUPLE_REQUIRED) 문구를 보여 주고, 확인을 누르면 커플 연결 화면으로 간다
    setGone(errorCode(problem) === 'COUPLE_REQUIRED');
  }

  async function leave() {
    await reloadMe();
    router.dismissAll();
    router.replace('/connect');
  }

  return (
    <SettingsScreen
      title="커플 연결 해제"
      footer={<DangerButton label="연결 해제하기" onPress={() => setConfirming(true)} />}
    >
      <Text accessibilityRole="header" style={settingsStyles.heading}>
        {withParticle(partner, '과', '와')} 연결을 해제할까요?
      </Text>
      <Bullets
        items={[
          '두 사람 모두 바로 우리 일정, 우리 할 일, 추억, D-day, 만날 시간을 볼 수 없어요',
          `우리 데이터는 7일 동안 보관돼요. 그 안에 ${withParticle(partner, '과', '와')} 다시 연결하면 그대로 돌아와요`,
          '7일이 지나면 우리 데이터는 영구 삭제돼요',
          '내 일정과 내 할 일은 내 계정에 그대로 남아요',
        ]}
      />
      <ConfirmDialog
        visible={confirming}
        title="정말 연결을 해제할까요?"
        body={`${partner}의 앱에서도 바로 해제돼요`}
        confirmLabel={gone ? '확인' : '해제하기'}
        error={error}
        busy={busy}
        onCancel={
          gone
            ? leave
            : () => {
                setConfirming(false);
                setError(null);
              }
        }
        onConfirm={gone ? leave : unlink}
      />
    </SettingsScreen>
  );
}
