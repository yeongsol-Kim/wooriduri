import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { errorCode, nicknameError } from '@/api/errors';
import { formatExpiry } from '@/format';
import { characters, hairLabel } from '@/home/art';
import { useSession } from '@/session/SessionProvider';
import { SettingsScreen } from '@/settings/ui';
import { ErrorText, PrimaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

/**
 * P-02 내 정보(계정 AC-7, 7-1, 7-2, 설정 스토리보드 P02-*). 닉네임 규칙과 남은 횟수는 서버가 판단한다.
 * 저장 버튼은 바뀐 게 있을 때만 누를 수 있고, 저장하면 설정 목록으로 돌아간다(결정 4).
 */
export default function MyInfoScreen() {
  const { me, setMe, reloadMe } = useSession();
  const [nickname, setNickname] = useState(me?.nickname ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);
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
        <View style={styles.labelRow}>
          <Text nativeID="nicknameLabel" style={styles.label}>
            닉네임
          </Text>
          <Text style={styles.help}>{nickname.length}/10</Text>
        </View>
        <TextInput
          accessibilityLabelledBy="nicknameLabel"
          value={nickname}
          onChangeText={setNickname}
          onSubmitEditing={changed && !used ? save : undefined}
          editable={!used}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="1~10자"
          placeholderTextColor={colors.disabled}
          returnKeyType="done"
          style={[
            styles.input,
            focused && { borderColor: colors.accent },
            used && styles.inputOff,
            error ? { borderColor: colors.error } : null,
          ]}
        />
        {error ? <ErrorText>{error}</ErrorText> : null}
        {used ? (
          <Text style={[styles.help, { color: colors.error }]}>
            7일 동안 3번 다 바꿨어요.
            {me.nicknameChangeAvailableAt ? ` ${formatExpiry(me.nicknameChangeAvailableAt)}부터 다시 바꿀 수 있어요` : ''}
          </Text>
        ) : (
          <Text style={styles.help}>닉네임은 7일에 3번까지 바꿀 수 있어요 · {me.nicknameChangesLeft}번 남았어요</Text>
        )}
      </View>
      {/* 내 캐릭터(P-08, 계정 AC-34). 옷은 홈의 방과 같은 사람 색이다 */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`내 캐릭터, ${hairLabel(me.hairStyle)}`}
        onPress={() => router.push('/settings/character')}
        style={styles.character}
      >
        <Image source={characters[me.hairStyle][me.couple?.me.role ?? 'INVITER'].calm} style={styles.characterImage} />
        <Text style={[styles.tagLabel, { flex: 1 }]}>내 캐릭터</Text>
        <Text style={styles.characterValue}>{hairLabel(me.hairStyle)}</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
      </Pressable>
      <View style={styles.tagCard}>
        <View style={styles.labelRow}>
          <Text style={styles.tagLabel}>내 태그</Text>
          <Text style={styles.tag}>#{me.tag}</Text>
        </View>
        <Text style={styles.help}>같은 닉네임에 같은 태그가 이미 있으면 새 태그가 붙어요</Text>
      </View>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 14, fontWeight: '700', color: colors.text },
  help: { fontSize: 13, lineHeight: 20, color: colors.subtext },
  input: {
    height: 52,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.background,
    fontSize: 16,
    color: colors.text,
  },
  inputOff: { backgroundColor: '#F1F3F4', color: colors.disabled },
  tagCard: { gap: 6, paddingVertical: 16, paddingHorizontal: 18, borderRadius: 16, backgroundColor: colors.background },
  character: {
    minHeight: 72,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    backgroundColor: colors.background,
  },
  characterImage: { width: 40, height: 52.5 },
  characterValue: { fontSize: 15, color: colors.subtext },
  tagLabel: { fontSize: 15, color: colors.text },
  tag: { fontSize: 15, fontWeight: '700', color: colors.text },
});
