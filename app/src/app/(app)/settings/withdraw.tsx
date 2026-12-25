import { useState } from 'react';
import { Text } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { withdrawError } from '@/api/errors';
import { withParticle } from '@/format';
import { useSession } from '@/session/SessionProvider';
import { Bullets, ConfirmDialog, DangerButton, SettingsScreen, settingsStyles } from '@/settings/ui';

/**
 * P-06 회원 탈퇴(계정 AC-27, 설정 스토리보드 P06-*). 안내 → 확인 창, 두 번 묻는다(결정 6).
 * 탈퇴하면 이 기기의 로그인 정보를 지우고 닉네임 입력(S-01)으로 간다. 커플이 아니면 상대 줄을 뺀다(결정 8).
 */
export default function WithdrawScreen() {
  const { me, forgetAccount } = useSession();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const partner = me?.couple?.partner.nickname;

  async function withdraw() {
    setBusy(true);
    setError(null);
    const { response, error: problem } = await orNoResponse(api.DELETE('/me'));
    if (response?.ok) {
      // 로그인 정보가 없어지면 로그인한 화면들의 틀이 닉네임 입력으로 보낸다
      await forgetAccount();
      return;
    }
    setBusy(false);
    setError(withdrawError(problem));
  }

  const items = [
    '내 계정과 내 일정, 내 할 일',
    '내가 남긴 우리 일정, 우리 할 일, 추억과 사진, 리액션',
    partner
      ? `${withParticle(partner, '과', '와')}의 연결도 해제돼요. ${withParticle(partner, '이', '가')} 남긴 우리 데이터는 7일 보관 뒤 지워져요`
      : null,
    '지금은 게스트 계정이라 탈퇴하면 이 계정으로 다시 돌아올 수 없어요',
  ].filter((item): item is string => item !== null);

  return (
    <SettingsScreen title="회원 탈퇴" footer={<DangerButton label="탈퇴하기" onPress={() => setConfirming(true)} />}>
      <Text accessibilityRole="header" style={settingsStyles.heading}>
        탈퇴하면 바로 지워져요
      </Text>
      <Bullets items={items} />
      <ConfirmDialog
        visible={confirming}
        title="정말 탈퇴할까요?"
        body="지워진 데이터는 되돌릴 수 없어요"
        confirmLabel="탈퇴하기"
        error={error}
        busy={busy}
        onCancel={() => {
          setConfirming(false);
          setError(null);
        }}
        onConfirm={withdraw}
      />
    </SettingsScreen>
  );
}
