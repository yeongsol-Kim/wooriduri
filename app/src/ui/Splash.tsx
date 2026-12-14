import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/ui/theme';

export function Splash() {
  return (
    <View style={styles.container}>
      <Text style={styles.logo}>우리두리</Text>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, backgroundColor: colors.background },
  logo: { fontSize: 32, fontWeight: '700', color: colors.accent },
});
