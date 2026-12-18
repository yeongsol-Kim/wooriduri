import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton, SecondaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

/** D-05 볼 수 없는 추억(스토리보드 Detail-Gone). 지워졌거나(404) 볼 수 없을 때(403, 피드 AC-14, 17). */
export function GoneMemory() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        <BackButton />
      </View>
      <View style={styles.center}>
        <Text accessibilityRole="header" style={styles.title}>
          볼 수 없는 추억이에요
        </Text>
        <Text style={styles.body}>지워졌거나 볼 수 없는 추억이에요</Text>
        <View style={styles.button}>
          <SecondaryButton label="추억으로 돌아가기" onPress={() => router.navigate('/feed')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  top: { paddingHorizontal: 20, paddingTop: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, lineHeight: 24, color: colors.subtext, textAlign: 'center' },
  button: { marginTop: 12, width: 200 },
});
