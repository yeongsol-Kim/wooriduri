import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, orNoResponse } from '@/api/client';
import { inviteError } from '@/api/errors';
import type { components } from '@/api/schema';
import { formatExpiry } from '@/format';
import { useSession } from '@/session/SessionProvider';
import { Body, ErrorText, Footer, PrimaryButton, Screen, TextButton, Title } from '@/ui/components';
import { goHome } from '@/ui/goHome';
import { Splash } from '@/ui/Splash';
import { colors } from '@/ui/theme';

type InvitePreview = components['schemas']['InvitePreview'];

/** 벽 그림(assets/theme/wall.png)의 가로세로 칸 수 */
const WALL = { width: 130, height: 134 };

/**
 * S-05 초대 수락 (계정 AC-11, 11-1). 초대 링크(https://woolduri.com/i/<링크 값>)나
 * 웹 초대장의 "앱에서 열기"(wooriduri://i/<링크 값>)로 앱을 열면 온다.
 * 아직 닉네임이 없으면 링크 값을 기억해 두고 닉네임 입력으로 보낸다.
 */
export default function AcceptInviteScreen() {
  const { linkToken } = useLocalSearchParams<{ linkToken: string }>();
  const { status, pendingLinkToken, setPendingLinkToken } = useSession();

  useEffect(() => {
    if (status === 'signedOut' && linkToken) {
      setPendingLinkToken(linkToken);
    }
  }, [status, linkToken, setPendingLinkToken]);

  if (status === 'loading') {
    return <Splash />;
  }
  if (status === 'signedOut') {
    return pendingLinkToken === linkToken ? <Redirect href="/nickname" /> : <Splash />;
  }
  return <Accept linkToken={linkToken} />;
}

function Accept({ linkToken }: { linkToken: string }) {
  const { reloadMe } = useSession();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // 낮은 화면에서는 벽의 위쪽을 잘라 초대한 사람 이름이 바로 보이게 한다
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const picture = { width: window.width, height: (window.width / WALL.width) * WALL.height };
  const wallHeight = Math.min(picture.height, (window.height - insets.top) * 0.51);

  useEffect(() => {
    (async () => {
      const { data, error } = await orNoResponse(
        api.GET('/invites/by-link/{linkToken}', { params: { path: { linkToken } } }),
      );
      if (data) {
        setPreview(data);
      } else {
        setError(inviteError(error));
      }
    })();
  }, [linkToken]);

  async function connect() {
    setBusy(true);
    setError(null);
    const { data, error } = await orNoResponse(api.POST('/couple/connect', { body: { linkToken } }));
    if (!data) {
      setBusy(false);
      setError(inviteError(error));
      return;
    }
    await reloadMe();
    router.replace('/connected');
  }

  return (
    <Screen edges={['bottom']}>
      <View style={[styles.wall, { height: wallHeight }]}>
        <Image source={require('../../../assets/theme/wall.png')} accessible={false} style={[styles.picture, picture]} />
      </View>
      <ScrollView contentContainerStyle={styles.body} alwaysBounceVertical={false}>
        {preview ? (
          <>
            {/* #태그 없이 닉네임만(2027-01-01 사람 결정) */}
            <Title center>
              {preview.inviter.nickname}님이{'\n'}초대했어요
            </Title>
            <Body center>연결하면 서로의 일정을 보고 만날 시간을 함께 찾을 수 있어요.</Body>
            <Body center size={13}>
              {formatExpiry(preview.expiresAt)}까지 유효해요
            </Body>
          </>
        ) : error ? null : (
          <ActivityIndicator color={colors.accent} />
        )}
        {error ? <ErrorText>{error}</ErrorText> : null}
      </ScrollView>
      <Footer>
        {preview ? <PrimaryButton label="연결하기" onPress={connect} busy={busy} /> : null}
        <TextButton label="다음에 할게요" onPress={goHome} />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wall: { overflow: 'hidden', backgroundColor: colors.wall },
  picture: { position: 'absolute', left: 0, bottom: 0 },
  body: { flexGrow: 1, paddingHorizontal: 28, paddingTop: 22, paddingBottom: 12, gap: 10 },
});
