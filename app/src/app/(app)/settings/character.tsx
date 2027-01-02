import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { characters, hairStyles, type HairStyle } from '@/home/art';
import { useSession } from '@/session/SessionProvider';
import { SettingsScreen } from '@/settings/ui';
import { Body, ErrorText, Heading, PrimaryButton } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors } from '@/ui/theme';

/**
 * P-08 내 캐릭터(계정 AC-33~36, 홈 스토리보드). 머리 모양 여섯 가지 중 하나를 크게 미리 보고 저장한다.
 * 옷 색은 사람 색(초대한 사람 주황, 초대받은 사람 파랑)이라 고르지 않는다. 저장하면 내 정보로 돌아간다.
 */
export default function CharacterScreen() {
  const { me, setMe } = useSession();
  const [picked, setPicked] = useState<HairStyle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!me) {
    return null;
  }
  const selected = picked ?? me.hairStyle;
  const role = me.couple?.me.role ?? 'INVITER';

  async function save() {
    setBusy(true);
    setError(null);
    const { data } = await orNoResponse(api.PUT('/me/character', { body: { hairStyle: selected } }));
    setBusy(false);
    if (data) {
      setMe(data);
      router.back();
      return;
    }
    setError('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요');
  }

  return (
    <SettingsScreen
      title="내 캐릭터"
      wall={{ height: 200, picture: <Image source={characters[selected][role].calm} accessible={false} style={styles.big} /> }}
      footer={
        <>
          {error ? <ErrorText>{error}</ErrorText> : null}
          <PrimaryButton label="저장" onPress={save} disabled={selected === me.hairStyle} busy={busy} />
        </>
      }
    >
      <View>
        <Heading center size={18}>
          {me.nickname}
        </Heading>
        {me.couple ? (
          <Body center size={13}>
            연인의 홈에도 이 모습으로 보여요
          </Body>
        ) : null}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="머리 모양" style={styles.grid}>
        {hairStyles.map(({ value, label }) => {
          const on = value === selected;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: on }}
              disabled={busy}
              onPress={() => setPicked(value)}
              style={[styles.option, on && styles.optionOn]}
            >
              <Image source={characters[value][role].calm} style={styles.small} />
              <Text style={[styles.optionLabel, on && { color: colors.accent }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  big: { position: 'absolute', bottom: -6, alignSelf: 'center', width: 128, height: 168 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  option: {
    width: '31.5%',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.soft,
    backgroundColor: colors.soft,
  },
  optionOn: { borderColor: colors.accent, backgroundColor: colors.background },
  small: { width: 64, height: 84 },
  optionLabel: { fontSize: 14, lineHeight: 21, color: colors.text },
});
