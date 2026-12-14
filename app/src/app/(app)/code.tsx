import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { api } from '@/api/client';
import { inviteError } from '@/api/errors';
import { useSession } from '@/session/SessionProvider';
import { BackButton, Body, ErrorText, PrimaryButton, Screen, Spacer, Title } from '@/ui/components';
import { colors } from '@/ui/theme';

/** S-03 코드 입력 (계정 AC-10, 13~17). 코드가 맞는지는 서버가 판단한다. */
export default function CodeScreen() {
  const { reloadMe } = useSession();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function connect() {
    setBusy(true);
    setError(null);
    const { data, error } = await api.POST('/couple/connect', { body: { code } });
    if (!data) {
      setBusy(false);
      setError(inviteError(error));
      return;
    }
    await reloadMe();
    router.replace('/connected');
  }

  return (
    <Screen>
      <BackButton />
      <View style={{ gap: 12 }}>
        <Title>초대 코드를 입력하세요</Title>
        <Body>연인에게 받은 6자리 숫자예요.</Body>
      </View>
      <View style={{ gap: 10 }}>
        <Text nativeID="codeLabel" style={styles.label}>
          초대 코드
        </Text>
        <TextInput
          accessibilityLabelledBy="codeLabel"
          value={code}
          onChangeText={setCode}
          onSubmitEditing={connect}
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
          style={[styles.input, error ? { borderColor: colors.error } : null]}
        />
        {error ? <ErrorText>{error}</ErrorText> : null}
      </View>
      <Spacer />
      <PrimaryButton label="연결하기" onPress={connect} busy={busy} disabled={code.length === 0} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '500', color: colors.text },
  input: {
    height: 60,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: colors.accent,
    borderRadius: 12,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 10,
    textAlign: 'center',
    color: colors.text,
  },
});
