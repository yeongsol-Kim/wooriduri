import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useDday } from '@/dday/useDday';
import { displayName, withParticle } from '@/format';
import { openPrivacy, openTerms } from '@/legal';
import { useSession } from '@/session/SessionProvider';
import { Group, Row, SettingsScreen } from '@/settings/ui';

/**
 * P-01 설정(설정 스토리보드 P01-Couple, P01-Solo). 홈 오른쪽 위 설정 버튼으로만 들어온다(결정 1).
 * 커플이 아니면 우리 정보와 연결 해제를 숨긴다(결정 2). 계정 연결은 9일차라 누를 수 없다(결정 3).
 * 이용약관·개인정보처리방침은 계정 연결 아래, 해제·탈퇴 위에 둔다(계정 AC-30, 약관 스토리보드).
 */
export default function SettingsHome() {
  const { me, reloadMe } = useSession();
  // 닉네임을 바꾸고 돌아오거나 상대가 연결을 해제했을 수 있어서 올 때마다 다시 읽는다
  useFocusEffect(
    useCallback(() => {
      reloadMe();
    }, [reloadMe]),
  );
  if (!me) {
    return null;
  }
  const couple = me.couple;
  return (
    <SettingsScreen title="설정">
      <Group>
        <Row label="내 정보" value={displayName(me)} onPress={() => router.push('/settings/me')} last={!couple} />
        {couple ? <UsRow partnerName={couple.partner.nickname} /> : null}
      </Group>
      <Group caption="카카오나 Apple 계정을 연결하면 폰을 바꿔도 이어서 쓸 수 있어요">
        <Row label="계정 연결" value="곧 열려요" last />
      </Group>
      <Group>
        <Row label="이용약관" onPress={openTerms} />
        <Row label="개인정보처리방침" onPress={openPrivacy} last />
      </Group>
      <Group>
        {couple ? <Row label="커플 연결 해제" onPress={() => router.push('/settings/unlink')} /> : null}
        <Row label="회원 탈퇴" danger onPress={() => router.push('/settings/withdraw')} last />
      </Group>
    </SettingsScreen>
  );
}

/** "준호와 99일째". 며칠째인지는 서버가 준 그대로다. 사귄 날이 없으면 이름만. */
function UsRow({ partnerName }: { partnerName: string }) {
  const dday = useDday();
  const { refresh } = dday;
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );
  const count = dday.data?.dayCount;
  const value = count == null ? partnerName : `${withParticle(partnerName, '과', '와')} ${count}일째`;
  return <Row label="우리 정보" value={value} onPress={() => router.push('/settings/us')} last />;
}
