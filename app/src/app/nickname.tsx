import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { nicknameError } from '@/api/errors';
import { openPrivacy, openTerms } from '@/legal';
import { useSession } from '@/session/SessionProvider';
import { Body, ErrorText, PrimaryButton, Screen, Title } from '@/ui/components';
import { colors } from '@/ui/theme';

/** S-02 닉네임 입력 (계정 AC-1~4, 31). 닉네임 규칙은 서버가 판단한다. */
export default function NicknameScreen() {
  const { createGuest, pendingLinkToken, setPendingLinkToken } = useSession();
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();

  async function start() {
    setBusy(true);
    setError(null);
    const result = await createGuest(nickname);
    setBusy(false);
    if (!result.ok) {
      setError(nicknameError(result.error));
      return;
    }
    // 초대 링크로 앱을 열었다면 커플 연결 화면을 건너뛰고 초대 수락으로 간다(계정 AC-11-1)
    if (pendingLinkToken) {
      setPendingLinkToken(null);
      router.replace({ pathname: '/i/[linkToken]', params: { linkToken: pendingLinkToken } });
    } else {
      router.replace('/connect');
    }
  }

  return (
    <Screen style={{ paddingTop: 72 }}>
      {/* 시작하기 버튼이 키보드 바로 위에 오도록 한다. Android도 edge-to-edge라 behavior가 있어야 한다(Expo 키보드 가이드).
          KeyboardAvoidingView는 부모 안에서의 위치로 계산해서, 부모 위의 안전 영역만큼 키보드 높이를 덜 잡는다 */}
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={insets.top} style={styles.fill}>
        {/* 작은 화면(iPhone SE)에서는 키보드 위 공간보다 내용이 길어 버튼이 키보드에 가렸다. 내용만 스크롤하고 버튼은 키보드 바로 위에 둔다
            (작은 화면 스토리보드, 6일차 사람 결정) */}
        <ScrollView style={styles.fill} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 12 }}>
            <Text style={styles.brand}>우리두리</Text>
            <Title>닉네임을 정해 주세요</Title>
            <Body>가입 절차 없이 바로 시작해요.</Body>
          </View>
          <View style={{ gap: 8 }}>
            <Text nativeID="nicknameLabel" style={styles.label}>
              닉네임
            </Text>
            <TextInput
              testID="nicknameInput"
              accessibilityLabelledBy="nicknameLabel"
              value={nickname}
              onChangeText={setNickname}
              onSubmitEditing={start}
              autoFocus
              returnKeyType="done"
              style={[styles.input, error ? { borderColor: colors.error } : null]}
            />
            {error ? (
              <ErrorText>{error}</ErrorText>
            ) : (
              <View style={styles.helpRow}>
                <Text style={styles.help}>1~10자 · 나중에 바꿀 수 있어요</Text>
                <Text style={styles.help}>{nickname.length}/10</Text>
              </View>
            )}
          </View>
        </ScrollView>
        {/* 시작하기를 누르면 약관에 동의하는 것으로 본다(계정 AC-31). 안내는 버튼 바로 아래, 키보드가 떠도 같이 올라간다(약관 스토리보드) */}
        <View style={styles.bottom}>
          <PrimaryButton label="시작하기" onPress={start} busy={busy} />
          {/* 두 링크를 따로 누를 수 있게 글자를 나눈다. 줄은 덩어리 사이에서 바뀐다. 띄어쓰기는 글자 대신 여백으로 둔다(읽어 주는 글자가 깔끔하다) */}
          <View style={styles.notice}>
            <Text style={[styles.noticeText, styles.space]}>시작하면</Text>
            <Text accessibilityRole="link" onPress={openTerms} style={[styles.noticeText, styles.noticeLink]}>
              이용약관
            </Text>
            <Text style={[styles.noticeText, styles.space]}>과</Text>
            <Text accessibilityRole="link" onPress={openPrivacy} style={[styles.noticeText, styles.noticeLink]}>
              개인정보처리방침
            </Text>
            <Text style={styles.noticeText}>에 동의하는 것으로 봅니다</Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, gap: 28 },
  content: { gap: 28 },
  brand: { fontSize: 15, fontWeight: '700', color: colors.accent },
  label: { fontSize: 14, fontWeight: '500', color: colors.text },
  input: {
    height: 52,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: colors.accent,
    borderRadius: 12,
    fontSize: 17,
    color: colors.text,
  },
  helpRow: { flexDirection: 'row', justifyContent: 'space-between' },
  help: { fontSize: 13, color: colors.subtext },
  bottom: { gap: 10 },
  notice: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: 8 },
  noticeText: { fontSize: 13, lineHeight: 21, color: colors.subtext },
  noticeLink: { textDecorationLine: 'underline' },
  space: { marginRight: 4 },
});
