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

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.accent }}>
      <Tabs.Screen name="home" options={{ title: '홈', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="calendar" options={{ title: '캘린더', tabBarIcon: icon('calendar-outline') }} />
      <Tabs.Screen name="meet" options={{ title: '만날 시간', tabBarIcon: icon('time-outline') }} />
      <Tabs.Screen name="feed" options={{ title: '추억', tabBarIcon: icon('images-outline') }} />
      <Tabs.Screen name="todo" options={{ title: '할 일', tabBarIcon: icon('checkbox-outline') }} />
    </Tabs>
  );
}
