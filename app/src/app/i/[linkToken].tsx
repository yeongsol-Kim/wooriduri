import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { inviteError } from '@/api/errors';
import type { components } from '@/api/schema';
import { displayName, formatExpiry } from '@/format';
import { useSession } from '@/session/SessionProvider';
import { ErrorText, PrimaryButton, Screen, Spacer, TextButton, Title } from '@/ui/components';
import { goHome } from '@/ui/goHome';
import { Splash } from '@/ui/Splash';
import { colors } from '@/ui/theme';

type InvitePreview = components['schemas']['InvitePreview'];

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

  const inviter = preview ? displayName(preview.inviter) : null;
  return (
    <Screen style={{ paddingTop: 96 }}>
      <View style={styles.center}>
        <View style={styles.avatar}>
          <Ionicons name="mail-outline" size={40} color={colors.accent} />
        </View>
        {inviter ? (
          <>
            <Title center>{inviter}님이{'\n'}초대했어요</Title>
            <Text style={styles.body}>연결하면 서로의 일정을 보고 만날 시간을 함께 찾을 수 있어요.</Text>
            <Text style={styles.expiry}>{formatExpiry(preview!.expiresAt)}까지 유효해요</Text>
          </>
        ) : error ? null : (
          <ActivityIndicator color={colors.accent} />
        )}
      </View>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Spacer />
      <View style={{ gap: 10 }}>
        {preview ? <PrimaryButton label="연결하기" onPress={connect} busy={busy} /> : null}
        <TextButton label="다음에 할게요" onPress={goHome} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: 18 },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { fontSize: 15, lineHeight: 24, color: colors.subtext, textAlign: 'center' },
  expiry: { fontSize: 14, color: colors.subtext },
});
