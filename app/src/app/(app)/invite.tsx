import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Share, StyleSheet, Text, View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { inviteError } from '@/api/errors';
import type { components } from '@/api/schema';
import { deviceTimezone, formatExpiry } from '@/format';
import { useSession } from '@/session/SessionProvider';
import {
  BackButton,
  Body,
  ErrorText,
  PrimaryButton,
  Screen,
  SecondaryButton,
  Spacer,
  TextButton,
  Title,
} from '@/ui/components';
import { colors } from '@/ui/theme';

type Invite = components['schemas']['Invite'];

/** 상대가 연결했는지 확인하는 간격(2026-12-14 결정: 화면이 떠 있는 동안 5초마다, 앱으로 돌아올 때) */
const CHECK_INTERVAL_MS = 5000;

/** S-04 초대 공유 (계정 AC-8, 9, 11) */
export default function InviteScreen() {
  const { reloadMe } = useSession();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const createInvite = useCallback(async () => {
    setError(null);
    const { data, error } = await orNoResponse(api.POST('/invites', { body: { timezone: deviceTimezone() } }));
    if (data) {
      setInvite(data);
    } else {
      setError(inviteError(error));
    }
  }, []);

  // 다시 열면 아직 유효한 초대를 그대로 보여 준다. 없으면 새로 만든다
  useEffect(() => {
    (async () => {
      // 서버에 닿지 않으면 새로 만들기로 넘어가고, 그것도 실패하면 "다시 시도" 문구를 보여 준다
      const { data } = await orNoResponse(api.GET('/invites/current'));
      if (data) {
        setInvite(data);
      } else {
        await createInvite();
      }
    })();
  }, [createInvite]);

  useFocusEffect(
    useCallback(() => {
      async function checkConnected() {
        const me = await reloadMe();
        if (me?.couple) {
          router.replace('/connected');
        }
      }
      const timer = setInterval(checkConnected, CHECK_INTERVAL_MS);
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          checkConnected();
        }
      });
      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, [reloadMe]),
  );

  async function share() {
    if (!invite) return;
    // 카카오 SDK 대신 휴대폰 기본 공유 창을 쓴다(2026-12-14 결정). 공유 창에서 카카오톡을 고를 수 있다
    await Share.share({ message: `우리두리에서 연결해요\n초대 코드: ${invite.code}\n${invite.link}` });
  }

  async function copy() {
    if (!invite) return;
    await Clipboard.setStringAsync(invite.link);
    setCopied(true);
  }

  return (
    <Screen>
      <BackButton />
      <View style={{ gap: 12 }}>
        <Title>연인에게 초대를 보내세요</Title>
        <Body>링크를 보내거나 코드를 알려 주세요. 연인이 연결하면 바로 다음 화면으로 넘어가요.</Body>
      </View>
      <View style={styles.codeCard}>
        <Text style={styles.codeLabel}>초대 코드</Text>
        {invite ? (
          <>
            <Text accessibilityLabel={`초대 코드 ${invite.code.split('').join(' ')}`} style={styles.code}>
              {invite.code}
            </Text>
            <Text style={styles.codeLabel}>{formatExpiry(invite.expiresAt)}까지 쓸 수 있어요</Text>
          </>
        ) : error ? null : (
          <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} />
        )}
      </View>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <View style={{ gap: 12 }}>
        <PrimaryButton label="링크 공유하기" onPress={share} disabled={!invite} />
        <SecondaryButton label={copied ? '복사했어요' : '링크 복사'} onPress={copy} disabled={!invite} />
      </View>
      <Spacer />
      <View style={styles.waiting}>
        <Ionicons name="hourglass-outline" size={18} color={colors.subtext} />
        <Text style={styles.waitingText}>연인이 연결하기를 기다리고 있어요</Text>
      </View>
      <TextButton label="새 코드 만들기" onPress={createInvite} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  codeCard: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 28,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
  },
  codeLabel: { fontSize: 14, color: colors.subtext },
  code: { fontSize: 44, fontWeight: '700', letterSpacing: 8, color: colors.text },
  waiting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  waitingText: { fontSize: 14, color: colors.subtext },
});
