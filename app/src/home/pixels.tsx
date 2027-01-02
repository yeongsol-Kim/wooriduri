import type { ReactNode } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { art } from '@/home/art';
import { Text } from '@/ui/text';
import { colors } from '@/ui/theme';

/** 방 글자는 정해진 자리에 들어가야 해서 기기의 큰 글자를 조금만 따른다. 같은 내용은 각 화면에서 큰 글자로 볼 수 있다. */
export const ROOM_FONT_SCALE = 1.1;

/** 도트 테두리 상자. 모서리가 한 칸씩 비어 있다. */
export function PixelBox({ color, children, style }: { color: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.box, style]}>
      <View style={[styles.edge, { top: -3, left: 0, right: 0, height: 3, backgroundColor: color }]} />
      <View style={[styles.edge, { bottom: -3, left: 0, right: 0, height: 3, backgroundColor: color }]} />
      <View style={[styles.edge, { left: -3, top: 0, bottom: 0, width: 3, backgroundColor: color }]} />
      <View style={[styles.edge, { right: -3, top: 0, bottom: 0, width: 3, backgroundColor: color }]} />
      {children}
    </View>
  );
}

/** 물건 이름표: 살짝 비치는 어두운 바탕에 흰 글자, 테두리 없음(2027-01-01 사람 결정). 모서리를 한 칸씩 깎는다. */
export function DarkLabel({ lines, width }: { lines: string[]; width: number }) {
  return (
    <View style={{ width }}>
      <View style={[styles.dark, { height: 3, marginHorizontal: 3 }]} />
      <View style={[styles.dark, { height: lines.length * 18 }]} />
      <View style={[styles.dark, { height: 3, marginHorizontal: 3 }]} />
      <View style={styles.darkText}>
        {lines.map((line) => (
          <Text
            key={line}
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={ROOM_FONT_SCALE}
            style={styles.darkLine}
          >
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** 도트 숫자. cell은 숫자의 도트 한 칸 크기. */
export function PixelNumber({ value, cell, color }: { value: number; cell: number; color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: cell }}>
      {[...String(value)].map((digit, index) => (
        <Image
          key={index}
          source={art.digits[Number(digit)]}
          tintColor={color}
          style={{ width: cell * 3, height: cell * 5 }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.background },
  edge: { position: 'absolute' },
  dark: { backgroundColor: colors.photoBadge },
  darkText: { position: 'absolute', left: 3, right: 3, top: 3 },
  darkLine: { fontSize: 12, lineHeight: 18, color: '#FFFFFF', textAlign: 'center' },
});
