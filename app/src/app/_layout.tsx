import { GowunBatang_700Bold } from '@expo-google-fonts/gowun-batang/700Bold';
import { GowunDodum_400Regular } from '@expo-google-fonts/gowun-dodum/400Regular';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/session/SessionProvider';
import { Cherry } from '@/ui/Cherry';
import { colors } from '@/ui/theme';

export default function RootLayout() {
  const [loaded, failed] = useFonts({ GowunBatang_700Bold, GowunDodum_400Regular });
  // 글꼴을 읽는 잠깐 동안은 기기 스플래시와 같은 체리만 보인다. 글꼴을 못 읽어도 기기 글꼴로 앱은 열린다
  if (!loaded && !failed) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.wall }}>
        <Cherry width={150} />
      </View>
    );
  }
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
        <StatusBar style="dark" />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
