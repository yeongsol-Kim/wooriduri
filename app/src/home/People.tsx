import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, useAnimatedValue } from 'react-native';

import { art, characters, type HairStyle, type PersonRole } from '@/home/art';
import type { Frame, RoomLayout } from '@/home/layout';
import { idleOffset } from '@/home/motion';
import { ROOM_FONT_SCALE } from '@/home/pixels';
import { Text } from '@/ui/text';
import { colors } from '@/ui/theme';

type Person = { nickname: string; hairStyle: HairStyle; role: PersonRole };

const HAPPY_MS = 1400;

/**
 * 방에 선 두 사람(계정 AC-33, 34, 36). 왼쪽이 나, 오른쪽이 연인이다. 커플이 아니면 오른쪽은 흐린 "연인의 자리".
 * 연인 사이에는 작은 하트가 있다. 누르면 폴짝 뛰고 하트가 떠오른다. 기념일에는 계속 웃는다.
 */
export function People({
  me,
  partner,
  layout,
  clock,
  still,
  party,
}: {
  me: Person;
  partner: Person | null;
  layout: RoomLayout;
  clock: Animated.Value;
  still: boolean;
  party: boolean;
}) {
  const [petted, setPetted] = useState(false);
  const jump = useAnimatedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  function pet() {
    if (timer.current) {
      clearTimeout(timer.current);
    }
    setPetted(true);
    timer.current = setTimeout(() => setPetted(false), HAPPY_MS);
    if (!still) {
      jump.setValue(0);
      Animated.timing(jump, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }).start();
    }
  }

  const { unit, left, right, heart } = layout;
  const offset = still
    ? 0
    : petted
      ? jump.interpolate({ inputRange: [0, 0.17, 0.33, 0.5, 0.67, 1], outputRange: [0, -4 * unit, 0, -3 * unit, 0, 0] })
      : idleOffset(clock, unit);
  const happy = petted || party;
  const look = (person: Person) => characters[person.hairStyle][person.role][happy ? 'happy' : 'calm'];
  // 두 사람을 함께 덮는 버튼
  const area = { left: left.left, top: left.top, width: right.left + right.width - left.left, height: left.height };
  const inArea = (frame: Frame) => ({ ...frame, left: frame.left - area.left, top: frame.top - area.top });

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={partner ? `${me.nickname}, ${partner.nickname} 캐릭터` : `${me.nickname} 캐릭터`}
        accessibilityHint="누르면 폴짝 뛰어요"
        onPress={pet}
        style={[styles.absolute, area]}
      >
        {partner ? null : <Image source={art.ghost} style={[styles.absolute, inArea(right)]} />}
        <Animated.View style={{ transform: [{ translateY: offset }] }}>
          <Image source={look(me)} style={[styles.absolute, inArea(left)]} />
          {partner ? <Image source={look(partner)} style={[styles.absolute, inArea(right)]} /> : null}
        </Animated.View>
        {petted || partner ? (
          <Animated.Image
            source={art.heart}
            style={[
              styles.absolute,
              inArea(heart),
              {
                transform: [
                  { translateY: still || !petted ? 0 : jump.interpolate({ inputRange: [0, 1], outputRange: [0, -6 * unit] }) },
                ],
              },
            ]}
          />
        ) : null}
      </Pressable>
      <Name text={me.nickname} color={colors.text} frame={left} layout={layout} />
      <Name
        text={partner ? partner.nickname : '연인의 자리'}
        color={partner ? colors.text : colors.subtext}
        frame={right}
        layout={layout}
      />
    </>
  );
}

function Name({ text, color, frame, layout }: { text: string; color: string; frame: Frame; layout: RoomLayout }) {
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      maxFontSizeMultiplier={ROOM_FONT_SCALE}
      style={[styles.name, { left: frame.left, top: layout.names * layout.unit, width: frame.width, color }]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  // 긴 이름 둘이 붙어 한 이름처럼 보이지 않게 양옆을 띄운다
  name: { position: 'absolute', paddingHorizontal: 4, fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
