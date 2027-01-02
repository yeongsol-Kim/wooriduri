import { useCallback, useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { parseDate, todayKey } from '@/schedule/dates';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';

const FIRST_YEAR = 1950;
const ROWS = 5;

const pad = (value: number) => String(value).padStart(2, '0');
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);
const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();

/**
 * 년·월·일을 굴려서 고른다(사귄 날, D-day AC-1, 8, 9). 줄을 눌러도 그 줄로 굴러간다.
 * 고를 수 있는 날을 앱이 막지 않는다. 범위는 서버가 판단하고, 벗어나면 서버 에러를 문구로 보여 준다.
 */
export function DateWheel({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const { year, month, day } = parseDate(value);
  const thisYear = parseDate(todayKey()).year;
  // 낮은 화면(iPhone SE)에서는 줄을 좁힌다
  const row = useWindowDimensions().height < 720 ? 40 : 48;
  const pick = (next: { year?: number; month?: number; day?: number }) => {
    const y = next.year ?? year;
    const m = next.month ?? month;
    // 31일에서 2월로 굴리면 그달의 마지막 날이 된다
    const d = Math.min(next.day ?? day, daysIn(y, m));
    onChange(`${y}-${pad(m)}-${pad(d)}`);
  };
  return (
    <View style={[styles.wheel, { height: row * ROWS }]}>
      <View style={[styles.band, { top: row * 2, height: row }]} />
      <Column
        unit="년"
        width={116}
        row={row}
        items={range(FIRST_YEAR, Math.max(thisYear, year))}
        value={year}
        onChange={(next) => pick({ year: next })}
      />
      <Column unit="월" width={84} row={row} items={range(1, 12)} value={month} onChange={(next) => pick({ month: next })} />
      <Column unit="일" width={84} row={row} items={range(1, daysIn(year, month))} value={day} onChange={(next) => pick({ day: next })} />
    </View>
  );
}

function Column({
  unit,
  width,
  row,
  items,
  value,
  onChange,
}: {
  unit: string;
  width: number;
  row: number;
  items: number[];
  value: number;
  onChange: (value: number) => void;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const index = Math.max(0, items.indexOf(value));
  // 굴리는 동안 가운데 온 줄. 글자 모양만 바꾸고, 멈추면 고른 값이 된다
  const [center, setCenter] = useState(index);
  const at = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    Math.min(items.length - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.y / row)));
  const settle = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = at(event);
    if (items[next] !== value) {
      onChange(items[next]);
    }
  };
  // 처음 그릴 때와 줄 수가 바뀔 때(달마다 날 수가 다르다) 고른 줄을 가운데에 둔다
  const place = useCallback(() => scroll.current?.scrollTo({ y: index * row, animated: false }), [index, row]);

  return (
    <ScrollView
      ref={scroll}
      style={{ width, height: row * ROWS, flexGrow: 0 }}
      contentContainerStyle={{ paddingVertical: row * 2 }}
      showsVerticalScrollIndicator={false}
      snapToInterval={row}
      decelerationRate="fast"
      nestedScrollEnabled
      scrollEventThrottle={16}
      onLayout={place}
      onContentSizeChange={place}
      onScroll={(event) => {
        const next = at(event);
        if (next !== center) {
          setCenter(next);
        }
      }}
      onMomentumScrollEnd={settle}
      onScrollEndDrag={(event) => {
        // 손을 떼자마자 멈추면 굴러가는 일이 없어 위의 일이 오지 않는다
        if (Math.abs(event.nativeEvent.velocity?.y ?? 0) < 0.01) {
          settle(event);
        }
      }}
    >
      {items.map((item, i) => {
        const away = Math.abs(i - center);
        return (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: item === value }}
            accessibilityLabel={`${item}${unit}`}
            onPress={() => {
              scroll.current?.scrollTo({ y: i * row, animated: true });
              onChange(item);
            }}
            style={[styles.row, { height: row }]}
          >
            <Text maxFontSizeMultiplier={1.2} style={away === 0 ? styles.picked : away === 1 ? styles.near : styles.far}>
              {item}
              {unit}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wheel: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  band: { position: 'absolute', left: 0, right: 0, borderRadius: 16, backgroundColor: colors.wall },
  row: { alignItems: 'center', justifyContent: 'center' },
  picked: { fontSize: 23, lineHeight: 32, fontFamily: fonts.title, color: colors.text },
  near: { fontSize: 19, lineHeight: 28, color: colors.subtext },
  far: { fontSize: 17, lineHeight: 26, color: '#86705F' },
});
