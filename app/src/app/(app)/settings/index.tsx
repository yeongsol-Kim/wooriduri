import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { useDday } from '@/dday/useDday';
import { displayName, withParticle } from '@/format';
import { openPrivacy, openTerms } from '@/legal';
import { useSession } from '@/session/SessionProvider';
import { Group, Row, SettingsScreen } from '@/settings/ui';
import { Cherry } from '@/ui/Cherry';

/**
 * 게스트 계정은 이 기기에 저장된 토큰으로만 들어온다(계정 AC-6). 잃으면 돌아올 수 없음을 알린다.
 * 커플이면 리프레시 토큰이 끝나는 90일, 커플이 아니면 방치 게스트로 지워지는 7일(계정 AC-28)이다.
 */
const guestNote = (days: number) =>
  `지금은 게스트 계정이에요. 앱을 지우거나 폰을 바꾸면, 또는 ${days}일 동안 앱을 열지 않으면 이 계정으로 돌아올 수 없어요`;

/**
 * P-01 설정(설정 스토리보드 P01-Couple, P01-Solo). 홈 오른쪽 위 설정 버튼으로만 들어온다(결정 1).
 * 커플이 아니면 우리 정보와 연결 해제를 숨긴다(결정 2).
 * 계정 연결 줄(결정 3, "곧 열려요")은 뺐다. 게스트로 먼저 출시하므로 누를 수 없는 자리를 두지 않는다(2026-12-28 사람 결정).
 * 그 자리(내 정보·우리 정보 묶음 아래)에는 게스트 계정을 잃으면 돌아올 수 없다는 안내를 둔다(2026-12-28 사람 결정).
 * 계정 연결(계정 AC-24~26, P-04)을 만들 때 이 안내 대신 계정 연결 줄을 다시 넣는다.
 * 이용약관·개인정보처리방침은 해제·탈퇴 위에 둔다(계정 AC-30, 약관 스토리보드).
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
      <Group caption={guestNote(couple ? 90 : 7)}>
        <Row label="내 정보" value={displayName(me)} onPress={() => router.push('/settings/me')} last={!couple} />
        {couple ? <UsRow partnerName={couple.partner.nickname} /> : null}
      </Group>
      <Group>
        <Row label="이용약관" onPress={openTerms} />
        <Row label="개인정보처리방침" onPress={openPrivacy} last />
      </Group>
      <Group>
        {couple ? <Row label="커플 연결 해제" onPress={() => router.push('/settings/unlink')} /> : null}
        <Row label="회원 탈퇴" danger onPress={() => router.push('/settings/withdraw')} last />
      </Group>
      <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
        <Cherry width={50} />
      </View>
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
