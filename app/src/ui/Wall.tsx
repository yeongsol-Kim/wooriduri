import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopBar } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';

/** 스토리보드 화면(390×844)의 위쪽 안전 영역과, 그 아래 높이 */
const BOARD_TOP = 47;
const BOARD_HEIGHT = 797;

/** 화면 위쪽의 벽과 선반. height는 스토리보드의 높이(안전 영역 포함)이고, 낮은 화면에서는 그만큼 줄인다. */
export function Wall({ height, children }: { height: number; children?: ReactNode }) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scale = Math.min(1, (window.height - insets.top) / BOARD_HEIGHT);
  return (
    <View style={[styles.wall, { height: Math.round((height - BOARD_TOP) * scale) + insets.top + 3, paddingTop: insets.top }]}>
      {children}
    </View>
  );
}

/** 안쪽 화면의 제목 줄 아래까지 이어진 벽(기념일, 우리 정보, 내 캐릭터). height는 제목 줄 아래의 높이다. */
export function BarWall({ title, height, children }: { title: string; height: number; children?: ReactNode }) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wall, { paddingTop: insets.top }]}>
      <TopBar title={title} />
      {/* 낮은 화면(iPhone SE)에서는 위의 빈 벽만 줄인다 */}
      <View style={{ height: window.height < 720 ? Math.round(height * 0.84) : height }}>{children}</View>
    </View>
  );
}

const props = {
  calendar: { source: require('../../assets/theme/calendar.png'), width: 60, height: 60 },
  clock: { source: require('../../assets/theme/clock.png'), width: 63, height: 66 },
  books: { source: require('../../assets/theme/books.png'), width: 78, height: 54 },
  note: { source: require('../../assets/theme/note.png'), width: 66, height: 63 },
};

/**
 * 캘린더·만날 시간·추억·할 일의 머리: 벽과 선반 위의 작은 물건. 왼쪽 위 집 버튼으로 홈에 돌아간다.
 * 아래 메뉴를 없애고 홈의 물건으로 드나든다(2027-01-01 사람 결정).
 */
export function RoomHeader({ title, prop, children }: { title?: string; prop: keyof typeof props; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { source, width, height } = props[prop];
  return (
    <View style={[styles.wall, { height: insets.top + 106 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="홈으로"
        onPress={() => router.dismissTo('/home')}
        style={[styles.home, { top: insets.top + 3 }]}
      >
        <Ionicons name="home-outline" size={23} color={colors.text} />
      </Pressable>
      <Image source={source} accessible={false} style={[styles.prop, { width, height }]} />
      {title ? (
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.title}>
          {title}
        </Text>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wall: { backgroundColor: colors.wall, borderBottomWidth: 3, borderBottomColor: colors.shelf },
  home: { position: 'absolute', left: 10, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  prop: { position: 'absolute', right: 28, bottom: 0 },
  title: { position: 'absolute', left: 24, bottom: 14, fontSize: 26, lineHeight: 36, fontFamily: fonts.title, color: colors.text },
});
