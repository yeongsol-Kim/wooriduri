import type { ReactNode } from 'react';
import { Animated, Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import type { Frame } from '@/home/layout';
import { glowOpacity, liftOffset } from '@/home/motion';
import { DarkLabel } from '@/home/pixels';

/**
 * 방 안의 누를 수 있는 물건(벽 달력, 벽시계, 메모판, 다이어리).
 * 은은하게 빛나고 차례로 살짝 들썩여 누를 수 있음을 알린다(2027-01-01 사람 결정). 누르는 동안에는 떠오르고 가장 밝다.
 */
export function RoomObject({
  frame,
  unit,
  image,
  glow,
  clock,
  still,
  turn,
  lines,
  labelWidth,
  labelTop,
  accessibilityLabel,
  onPress,
  children,
}: {
  frame: Frame;
  unit: number;
  image: ImageSourcePropType;
  glow: ImageSourcePropType;
  clock: Animated.Value;
  still: boolean;
  /** 움직이는 차례(0~1) */
  turn: number;
  lines: string[];
  labelWidth: number;
  /** 물건 위쪽에서 이름표까지(도트) */
  labelTop: number;
  accessibilityLabel: string;
  onPress: () => void;
  /** 물건 위에 올리는 것(달력의 날짜) */
  children?: ReactNode;
}) {
  // 이름표도 함께 눌리도록 물건과 이름표를 모두 덮는 자리를 잡는다
  const width = Math.max(frame.width, labelWidth);
  const inset = (width - frame.width) / 2;
  const height = labelTop * unit + lines.length * 18 + 6;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{ position: 'absolute', left: frame.left - inset, top: frame.top, width, height }}
    >
      {({ pressed }) => (
        <>
          <Animated.View
            style={{
              position: 'absolute',
              left: inset,
              width: frame.width,
              height: frame.height,
              transform: [{ translateY: pressed ? -unit : still ? 0 : liftOffset(clock, turn, unit) }],
            }}
          >
            <Animated.Image
              source={glow}
              style={{
                position: 'absolute',
                left: -3 * unit,
                top: -3 * unit,
                width: frame.width + 6 * unit,
                height: frame.height + 6 * unit,
                opacity: pressed ? 1 : still ? 0.8 : glowOpacity(clock, turn),
              }}
            />
            <Image source={image} style={styles.image} />
            {children}
          </Animated.View>
          <View style={[styles.label, { top: labelTop * unit }]}>
            <DarkLabel lines={lines} width={labelWidth} />
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
  label: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
