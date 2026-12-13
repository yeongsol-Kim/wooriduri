import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

// 2일차: 휴대폰에서 앱이 뜨는지 확인하는 첫 화면.
// 화면은 3일차부터 docs/screens.md 순서대로 만든다.
export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>우리두리</Text>
      <Text style={styles.subtitle}>둘만의 일정, 둘만의 피드</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
});
