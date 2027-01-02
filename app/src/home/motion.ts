import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, useAnimatedValue } from 'react-native';

/** 방의 움직임이 한 바퀴 도는 시간. 물건은 한 바퀴에 한 번씩 차례로 살짝 들썩인다(홈 스토리보드). */
const ROUND_MS = 5400;

/** 기기의 "동작 줄이기". 켜져 있으면 방이 움직이지 않는다(screens.md T-01). */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (active) {
        setReduce(on);
      }
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduce;
}

/** 방 전체가 함께 쓰는 시계(0→1 반복). 홈이 보일 때만 돈다. */
export function useRoomClock(still: boolean): Animated.Value {
  const clock = useAnimatedValue(0);
  useFocusEffect(
    useCallback(() => {
      clock.setValue(0);
      if (still) {
        return;
      }
      const loop = Animated.loop(
        Animated.timing(clock, { toValue: 1, duration: ROUND_MS, easing: Easing.linear, useNativeDriver: true }),
      );
      loop.start();
      return () => loop.stop();
    }, [clock, still]),
  );
  return clock;
}

const SAMPLES = 24;

/** 은은하게 밝아졌다 어두워지는 빛. 한 바퀴에 두 번. turn(0~1)만큼 늦게 시작해 물건마다 어긋난다. */
export function glowOpacity(clock: Animated.Value, turn: number) {
  const points = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES);
  return clock.interpolate({
    inputRange: points,
    outputRange: points.map((p) => 0.675 - 0.325 * Math.cos(2 * Math.PI * (2 * p - turn))),
  });
}

/** turn 자리에서 잠깐 들썩인다. 도트답게 끊어서 움직인다. */
export function liftOffset(clock: Animated.Value, turn: number, height: number) {
  const start = 0.1 + turn * 0.6;
  return clock.interpolate({
    inputRange: [0, start, start + 0.001, start + 0.07, start + 0.071, 1],
    outputRange: [0, 0, -height, -height, 0, 0],
  });
}

/** 두 사람이 숨 쉬듯 한 칸씩 오르내린다. 한 바퀴에 네 번. */
export function idleOffset(clock: Animated.Value, height: number) {
  const inputRange: number[] = [];
  const outputRange: number[] = [];
  for (let k = 0; k < 4; k++) {
    inputRange.push(k / 4 + (k ? 0.001 : 0), k / 4 + 0.125, k / 4 + 0.126, (k + 1) / 4);
    outputRange.push(0, 0, -height, -height);
  }
  return clock.interpolate({ inputRange, outputRange });
}
