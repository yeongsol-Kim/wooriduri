import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { errorCode, nicknameError } from '@/api/errors';
import { formatExpiry } from '@/format';
import { characters, hairLabel } from '@/home/art';
import { useSession } from '@/session/SessionProvider';
import { Group, Row, SettingsScreen } from '@/settings/ui';
import { Body, Field, LineInput, PrimaryButton } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';

/**
 * P-02 내 정보(계정 AC-7, 7-1, 7-2, 설정 스토리보드 P02-*). 닉네임 규칙과 남은 횟수는 서버가 판단한다.
 * 저장 버튼은 바뀐 게 있을 때만 누를 수 있고, 저장하면 설정 목록으로 돌아간다(결정 4).
 */
export default function MyInfoScreen() {
  const { me, setMe, reloadMe } = useSession();
  const [nickname, setNickname] = useState(me?.nickname ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!me) {
    return null;
  }

  const used = me.nicknameChangesLeft === 0;
  const changed = nickname !== me.nickname;

  async function save() {
    setBusy(true);
    setError(null);
    const { data, error: problem } = await orNoResponse(api.PATCH('/me', { body: { nickname } }));
    setBusy(false);
    if (data) {
      setMe(data);
      router.back();
      return;
    }
    setError(nicknameError(problem));
    // 그 사이 다른 기기에서 3번을 다 썼으면 남은 횟수를 새로 받아 "3번 다 바꿈"으로 보여 준다
    if (errorCode(problem) === 'NICKNAME_CHANGE_LIMIT_EXCEEDED') {
      const fresh = await reloadMe();
      if (fresh) {
        setNickname(fresh.nickname);
      }
    }
  }

  return (
    <SettingsScreen
      title="내 정보"
      footer={<PrimaryButton label="저장" onPress={save} disabled={used || !changed} busy={busy} />}
    >
      <View style={{ gap: 8 }}>
        <Field label="닉네임" count={`${nickname.length}/10`} error={error}>
          <LineInput
            accessibilityLabel="닉네임"
            value={nickname}
            onChangeText={setNickname}
            onSubmitEditing={changed && !used ? save : undefined}
            editable={!used}
            placeholder="1~10자"
            returnKeyType="done"
            invalid={Boolean(error)}
            style={[{ fontSize: 20 }, used && { color: colors.subtext }]}
          />
        </Field>
        {used ? (
          <Text style={styles.used}>
            7일 동안 3번 다 바꿨어요.
            {me.nicknameChangeAvailableAt ? ` ${formatExpiry(me.nicknameChangeAvailableAt)}부터 다시 바꿀 수 있어요` : ''}
          </Text>
        ) : (
          <Body size={13}>닉네임은 7일에 3번까지 바꿀 수 있어요 · {me.nicknameChangesLeft}번 남았어요</Body>
        )}
      </View>
      {/* 내 캐릭터(P-08, 계정 AC-34). 옷은 홈의 방과 같은 사람 색이다 */}
      <Group>
        <Row
          label="내 캐릭터"
          value={hairLabel(me.hairStyle)}
          picture={characters[me.hairStyle][me.couple?.me.role ?? 'INVITER'].calm}
          accessibilityLabel={`내 캐릭터, ${hairLabel(me.hairStyle)}`}
          onPress={() => router.push('/settings/character')}
          last
        />
      </Group>
      <Group>
        <View style={{ padding: 16 }}>
          <View style={styles.tagRow}>
            <Text style={styles.tagLabel}>내 태그</Text>
            <Text style={styles.tag}>#{me.tag}</Text>
          </View>
          <Body size={13}>같은 닉네임에 같은 태그가 이미 있으면 새 태그가 붙어요</Body>
        </View>
      </Group>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  used: { fontSize: 13, lineHeight: 21, color: colors.error },
  tagRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tagLabel: { fontSize: 16, lineHeight: 26, color: colors.text },
  tag: { fontSize: 18, lineHeight: 27, fontFamily: fonts.title, color: colors.text },
});
