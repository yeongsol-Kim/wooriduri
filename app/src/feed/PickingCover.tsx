import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/ui/theme';

/**
 * 사진 고르기 창을 닫은 뒤 고른 사진을 받아 오는 동안 화면을 덮는다. 많이 고르면 기종에 따라 몇 초 걸리는데,
 * 그동안 뒤 화면이 그대로 보여 안 된 줄 알고 다시 고르게 됐다(5일차 폰 확인). 고르기 창이 열린 동안에는 창에 가려 안 보인다.
 */
export function PickingCover({ visible }: { visible: boolean }) {
  if (!visible) {
    return null;
  }
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="고른 사진을 불러오는 중" style={styles.cover}>
      <ActivityIndicator size="large" color={colors.accent} />
      <Text style={styles.title}>고른 사진을 불러오는 중이에요</Text>
      <Text style={styles.sub}>사진이 많으면 조금 걸려요</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
  },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.subtext },
});
