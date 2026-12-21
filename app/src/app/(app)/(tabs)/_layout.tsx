import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { colors } from '@/ui/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function icon(name: IconName) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  }
  return TabIcon;
}

/** 앱을 열면 홈. 다른 탭에서 안드로이드 뒤로 가기를 누르면 홈으로 온다. */
export const unstable_settings = { initialRouteName: 'home' };

/** 탭 순서: 캘린더 · 만날 시간 · 홈 · 추억 · 할 일. 홈이 가운데다(2026-12-20 사람 결정, screens.md). */
export default function TabsLayout() {
  return (
    <Tabs backBehavior="initialRoute" screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.accent }}>
      <Tabs.Screen name="calendar" options={{ title: '캘린더', tabBarIcon: icon('calendar-outline') }} />
      <Tabs.Screen name="meet" options={{ title: '만날 시간', tabBarIcon: icon('time-outline') }} />
      <Tabs.Screen name="home" options={{ title: '홈', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="feed" options={{ title: '추억', tabBarIcon: icon('images-outline') }} />
      <Tabs.Screen name="todo" options={{ title: '할 일', tabBarIcon: icon('checkbox-outline') }} />
    </Tabs>
  );
}
