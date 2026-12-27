import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/ui/theme';

/** 기기 스플래시(app.json expo-splash-screen)와 같은 크기. 그림이 화면 한가운데 그대로 있어야 넘어갈 때 흔들리지 않는다. */
const ICON_SIZE = 128;

/** S-01 스플래시(2026-12-27 시안 B): 크림 바탕에 도트 체리 아이콘, 그 아래 이름과 로딩. */
export function Splash() {
  return (
    <View style={styles.container}>
      <Image
        source={require('../../assets/splash-icon.png')}
        style={styles.icon}
        accessibilityIgnoresInvertColors
        accessible={false}
      />
      <View style={styles.below}>
        <Text style={styles.logo}>울두리</Text>
        <ActivityIndicator color={colors.accent} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.splashBackground },
  icon: { width: ICON_SIZE, height: ICON_SIZE },
  // 그림을 밀어 올리지 않도록 이름과 로딩은 그림 바로 아래에 띄워 둔다
  below: { position: 'absolute', top: '50%', marginTop: ICON_SIZE / 2 + 20, alignItems: 'center', gap: 16 },
  logo: { fontSize: 32, fontWeight: '700', color: colors.accent },
});
