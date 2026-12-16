import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

/** D-03 볼 수 없는 일정. 지워졌거나(404) 커플 연결이 바뀌어 권한이 없을 때(403, 스토리보드 결정 2). */
export function Gone() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.center}>
        <Text accessibilityRole="header" style={styles.title}>
          볼 수 없는 일정이에요
        </Text>
        <Text style={styles.body}>{'삭제됐거나, 커플 연결이 바뀌어서\n더 이상 볼 수 없어요.'}</Text>
        <View style={styles.button}>
          <PrimaryButton label="캘린더로 돌아가기" onPress={() => router.navigate('/calendar')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  title: { fontSize: 21, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, lineHeight: 24, color: colors.subtext, textAlign: 'center' },
  button: { marginTop: 12, alignSelf: 'stretch' },
});
