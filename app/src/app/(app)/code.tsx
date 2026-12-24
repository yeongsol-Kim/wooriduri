import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, type TextInputInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, orNoResponse } from '@/api/client';
import { inviteError } from '@/api/errors';
import { useSession } from '@/session/SessionProvider';
import { BackButton, Body, ErrorText, PrimaryButton, Screen, Title } from '@/ui/components';
import { colors } from '@/ui/theme';

const CODE_LENGTH = 6;

/**
 * S-03 코드 입력 (계정 AC-10, 13~17). 코드가 맞는지는 서버가 판단한다.
 * 4일차 폰 확인 스토리보드: 6칸 밑줄, 6자리가 되면 바로 연결, "연결하기"는 키보드 바로 위, 에러 뒤에는 키보드를 다시 올린다.
 */
export default function CodeScreen() {
  const { reloadMe } = useSession();
  const input = useRef<TextInputInstance>(null);
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // 에러가 나면 숫자는 그대로 두고 키보드를 다시 올려 바로 고칠 수 있게 한다(결정 4)
  useEffect(() => {
    if (error && !busy) {
      input.current?.focus();
    }
  }, [error, busy]);

  async function connect(value: string) {
    Keyboard.dismiss();
    setBusy(true);
    setError(null);
    const { data, error } = await orNoResponse(api.POST('/couple/connect', { body: { code: value } }));
    if (!data) {
      setBusy(false);
      setError(inviteError(error));
      return;
    }
    await reloadMe();
    router.replace('/connected');
  }

  function change(text: string) {
    // 붙여넣은 "381 204"처럼 숫자 밖의 글자는 빼고 6자리까지만 받는다(결정 1)
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    if (digits === code) {
      return;
    }
    setCode(digits);
    setError(null);
    if (digits.length === CODE_LENGTH) {
      connect(digits); // 6자리가 되면 바로 연결한다(결정 2)
    }
  }

  const active = focused && !busy ? Math.min(code.length, CODE_LENGTH - 1) : -1;

  return (
    <Screen>
      {/* 버튼이 키보드 바로 위에 오도록 한다. Android도 edge-to-edge라 behavior가 있어야 한다(Expo 키보드 가이드).
          KeyboardAvoidingView는 부모 안에서의 위치로 계산해서, 부모 위의 안전 영역만큼 키보드 높이를 덜 잡는다 */}
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={insets.top} style={styles.fill}>
        <BackButton />
        {/* 작은 화면(iPhone SE)에서는 키보드 위 공간보다 내용이 길어 버튼이 키보드에 가렸다. 내용만 스크롤하고 버튼은 키보드 바로 위에 둔다
            (작은 화면 스토리보드, 6일차 사람 결정) */}
        <ScrollView style={styles.fill} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 12 }}>
            <Title>초대 코드를 입력하세요</Title>
            <Body>연인에게 받은 6자리 숫자예요. 다 넣으면 바로 연결돼요.</Body>
          </View>
          <View style={{ gap: 10 }}>
            <Text style={styles.label}>초대 코드</Text>
            <View style={styles.slots}>
              {Array.from({ length: CODE_LENGTH }, (_, index) => {
                const digit = code[index] ?? '';
                const line = error ? colors.error : index === active ? colors.accent : digit ? colors.text : colors.border;
                return (
                  <View
                    key={index}
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                    style={[styles.slot, { borderBottomColor: line }]}
                  >
                    <Text style={[styles.digit, busy && { color: colors.disabled }]}>{digit}</Text>
                    {index === active && !digit ? <View style={styles.caret} /> : null}
                  </View>
                );
              })}
              {/* 실제 입력은 칸 위에 겹친 보이지 않는 입력창 하나가 받는다. 칸을 누르면 키보드가 오르고, 붙여넣기도 된다 */}
              <TextInput
                ref={input}
                accessibilityLabel="초대 코드"
                value={code}
                onChangeText={change}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                keyboardType="number-pad"
                maxLength={CODE_LENGTH + 2}
                editable={!busy}
                autoFocus
                caretHidden
                style={styles.hiddenInput}
              />
            </View>
            {busy ? (
              <View accessibilityRole="progressbar" accessibilityLabel="연결하는 중이에요" style={styles.status}>
                <Text style={styles.statusText}>연결하는 중이에요</Text>
              </View>
            ) : null}
            {error ? <ErrorText>{error}</ErrorText> : null}
          </View>
        </ScrollView>
        <View style={styles.bottom}>
          <PrimaryButton
            label="연결하기"
            onPress={() => connect(code)}
            busy={busy}
            disabled={code.length < CODE_LENGTH}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, gap: 28 },
  content: { gap: 28 },
  label: { fontSize: 14, fontWeight: '500', color: colors.text },
  slots: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  slot: { width: 44, height: 60, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3 },
  digit: { fontSize: 32, fontWeight: '700', color: colors.text },
  caret: { position: 'absolute', bottom: 12, width: 2, height: 30, backgroundColor: colors.accent },
  hiddenInput: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0, color: 'transparent' },
  status: { alignItems: 'center' },
  statusText: { fontSize: 15, color: colors.mutedText },
  bottom: { paddingBottom: 8 },
});
