import { router } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { nicknameError } from '@/api/errors';
import { openPrivacy, openTerms } from '@/legal';
import { useSession } from '@/session/SessionProvider';
import { ErrorText, Footer, LineInput, PrimaryButton, Screen } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';

/** 벽 그림(assets/theme/wall-low.png)의 가로세로 칸 수 */
const WALL = { width: 130, height: 94 };

/** S-02 닉네임 입력 (계정 AC-1~4, 31). 닉네임 규칙은 서버가 판단한다. */
export default function NicknameScreen() {
  const { createGuest, pendingLinkToken, setPendingLinkToken } = useSession();
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const picture = { width, height: (width / WALL.width) * WALL.height };
  const [wallHeight, setWallHeight] = useState(picture.height);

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
    <Screen edges={['bottom']}>
      {/* 시작하기 버튼이 키보드 바로 위에 오도록 한다. Android도 edge-to-edge라 behavior가 있어야 한다(Expo 키보드 가이드) */}
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        {/* 키보드가 올라오면 벽 그림이 위에서부터 접혀 입력칸과 버튼이 모두 보인다. 작은 화면(iPhone SE)에서도 가리지 않는다 */}
        <View style={[styles.wall, { height: picture.height }]} onLayout={(event) => setWallHeight(event.nativeEvent.layout.height)}>
          <Image source={require('../../assets/theme/wall-low.png')} accessible={false} style={[styles.picture, picture]} />
        </View>
        {/* 접힌 벽에서 이름이 체리와 겹치면 이름을 감춘다 */}
        {wallHeight > picture.height * 0.56 + insets.top + 40 ? (
          <Text maxFontSizeMultiplier={1.3} style={[styles.brand, { top: insets.top + 15 }]}>
            울두리
          </Text>
        ) : null}
        <View style={styles.body}>
          <LineInput
            testID="nicknameInput"
            accessibilityLabel="닉네임"
            value={nickname}
            onChangeText={setNickname}
            onSubmitEditing={start}
            placeholder="이름을 입력해 주세요"
            autoFocus
            returnKeyType="done"
            maxFontSizeMultiplier={1.4}
            invalid={Boolean(error)}
            style={styles.input}
          />
          {error ? <ErrorText>{error}</ErrorText> : <Text style={styles.count}>{nickname.length}/10</Text>}
        </View>
        <View style={{ flexGrow: 1 }} />
        {/* 시작하기를 누르면 약관에 동의하는 것으로 본다(계정 AC-31). 안내는 버튼 바로 아래, 키보드가 떠도 같이 올라간다(약관 스토리보드) */}
        <Footer>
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
        </Footer>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wall: { flexShrink: 1, overflow: 'hidden', backgroundColor: colors.wall },
  picture: { position: 'absolute', left: 0, bottom: 0 },
  brand: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 19,
    lineHeight: 28,
    fontFamily: fonts.title,
    color: colors.accent,
  },
  body: { paddingHorizontal: 28, paddingTop: 26, gap: 10 },
  input: { minHeight: 48, fontSize: 21 },
  count: { fontSize: 13, lineHeight: 21, textAlign: 'right', color: colors.subtext },
  notice: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 4, marginHorizontal: -8 },
  noticeText: { fontSize: 12.5, lineHeight: 20, color: colors.subtext },
  noticeLink: { textDecorationLine: 'underline' },
  space: { marginRight: 4 },
});
