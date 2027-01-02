import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Cherry } from '@/ui/Cherry';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';

/** 기기 스플래시(app.json expo-splash-screen)의 체리와 같은 크기. 그림이 화면 한가운데 그대로 있어야 넘어갈 때 흔들리지 않는다. */
const CHERRY_WIDTH = 150;

/** S-01 스플래시: 벽 색 바탕에 체리 두 알, 그 아래 이름과 로딩. */
export function Splash() {
  return (
    <View style={styles.container}>
      <Cherry width={CHERRY_WIDTH} />
      <View style={styles.below}>
        <Text style={styles.logo}>울두리</Text>
        <ActivityIndicator color={colors.accent} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.wall },
  // 그림을 밀어 올리지 않도록 이름과 로딩은 그림 바로 아래에 띄워 둔다
  below: { position: 'absolute', top: '50%', marginTop: 78 + 22, alignItems: 'center', gap: 16 },
  logo: { fontSize: 28, lineHeight: 38, fontFamily: fonts.title, color: colors.accent },
});
