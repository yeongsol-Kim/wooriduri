import Ionicons from '@expo/vector-icons/Ionicons';
import { type ReactNode, type Ref, useEffect, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  type TextInputInstance,
  View,
} from 'react-native';

import { memoryDate } from '@/feed/describe';
import { MemoryDateSheet, type MemoryDates } from '@/feed/MemoryDateSheet';
import { MAX_PHOTOS } from '@/feed/picked';
import { PhotoCount } from '@/feed/ui';
import { todayKey } from '@/schedule/dates';
import { Body, Field, Footer, LineInput, PickerField, Screen, TopBar } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors } from '@/ui/theme';
import { useKeyboardShown } from '@/ui/useKeyboardShown';

/** 작성 화면의 사진 한 장. uri는 고른 사진(작성) 또는 보기 URL(수정)이다. */
export type FormPhoto = { key: string; uri: string };

export type MemoryValues = {
  captions: Record<string, string>;
  title: string;
  dates: MemoryDates;
  place: string;
  content: string;
};

/**
 * D-04 추억 남기기와 D-05 추억 수정이 함께 쓰는 입력 화면(스토리보드 Write-*, Edit-Text).
 * 고른 사진, 사진 줄, 그 사진의 설명, 제목, 날짜와 장소, 글 순서다.
 */
export function MemoryForm({
  heading,
  photos,
  values,
  onChange,
  onRemove,
  onAdd,
  note,
  dateRequired,
  locked,
  bottom,
  cover,
}: {
  heading: string;
  photos: FormPhoto[];
  values: MemoryValues;
  onChange: (values: MemoryValues) => void;
  /** 작성에서만. 수정에서는 사진을 바꿀 수 없다(피드 AC-15). */
  onRemove?: (key: string) => void;
  onAdd?: () => void;
  note?: string;
  dateRequired: boolean;
  /** 올리는 중에는 고칠 수 없다. */
  locked: boolean;
  bottom: ReactNode;
  /** 화면 전체를 덮는 것(고른 사진을 불러오는 중). */
  cover?: ReactNode;
}) {
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [dateOpen, setDateOpen] = useState(false);
  const keyboardShown = useKeyboardShown();
  const scroll = useRef<ScrollViewInstance>(null);
  const captionInput = useRef<TextInputInstance>(null);
  const captionBottom = useRef(0);
  const scrollHeight = useRef(0);
  const captionFocused = useRef(false);

  /**
   * 안드로이드: 사진 설명칸을 누르면 스크롤이 확 내려가 사진이 안 보였다(5일차 폰 확인). 설명칸이 키보드에
   * 가리지 않을 만큼만 내린다. 키보드가 올라온 뒤 스크롤 영역 높이가 줄어들 때 다시 맞춘다. 아이폰은 괜찮아서 두지 않는다.
   */
  const keepCaptionVisible = () => {
    if (Platform.OS !== 'android' || !captionFocused.current || scrollHeight.current === 0) {
      return;
    }
    const margin = 12;
    const target = Math.max(0, captionBottom.current + margin - scrollHeight.current);
    scroll.current?.scrollTo({ y: target, animated: false });
  };
  useEffect(() => {
    if (Platform.OS !== 'android') {
      return undefined;
    }
    const shown = Keyboard.addListener('keyboardDidShow', () => setTimeout(keepCaptionVisible, 0));
    return () => shown.remove();
  });

  /** 사진 줄에서 사진을 누른다. 키보드가 올라와 있으면 내리지 않고, 그 사진 설명을 바로 쓰게 한다(5일차 폰 확인). */
  const choose = (key: string) => {
    setCurrentKey(key);
    if (Keyboard.isVisible() && !locked) {
      captionInput.current?.focus();
    }
  };
  const current = photos.find((photo) => photo.key === currentKey) ?? photos[0];
  const index = current ? photos.indexOf(current) : -1;

  const set = (patch: Partial<MemoryValues>) => onChange({ ...values, ...patch });
  const dateText = values.dates.start
    ? memoryDate(values.dates.start, values.dates.end)
    : `오늘 · ${memoryDate(todayKey(), null)}`;

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <TopBar title={heading} left="close" />
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
          onLayout={(event) => {
            scrollHeight.current = event.nativeEvent.layout.height;
            keepCaptionVisible();
          }}
        >
          {current ? (
            <View style={[styles.preview, locked && styles.dim]}>
              <Image
                accessibilityLabel={`고른 사진 ${index + 1}, 크게 보기`}
                source={{ uri: current.uri }}
                style={styles.fill}
                resizeMode="cover"
              />
              <PhotoCount index={index} total={photos.length} />
            </View>
          ) : (
            <View style={[styles.preview, styles.empty]}>
              <Body size={14}>사진을 1장 이상 골라 주세요</Body>
            </View>
          )}
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
            style={styles.stripRow}
            contentContainerStyle={styles.strip}
          >
            {photos.map((photo, i) => (
              // 고르기 버튼과 빼기 버튼은 형제로 둔다. 버튼 안에 버튼을 넣지 않는다(4일차 홈 카드에서 겪은 것)
              <View key={photo.key} style={[styles.thumb, locked && styles.dim]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`고른 사진 ${i + 1}`}
                  accessibilityState={{ selected: photo === current }}
                  onPress={() => choose(photo.key)}
                  style={styles.fill}
                >
                  <Image source={{ uri: photo.uri }} style={styles.fill} resizeMode="cover" />
                </Pressable>
                {photo === current ? <View pointerEvents="none" style={styles.ring} /> : null}
                {onRemove && !locked ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`사진 ${i + 1} 빼기`}
                    hitSlop={8}
                    onPress={() => onRemove(photo.key)}
                    style={styles.remove}
                  >
                    <Ionicons name="close" size={13} color="#FFFFFF" />
                  </Pressable>
                ) : null}
              </View>
            ))}
            {onAdd && !locked && photos.length < MAX_PHOTOS ? (
              <Pressable accessibilityRole="button" accessibilityLabel="사진 더 고르기" onPress={onAdd} style={styles.add}>
                <Ionicons name="add" size={22} color={colors.subtext} />
                <Text maxFontSizeMultiplier={1.2} style={styles.addText}>
                  {photos.length}/{MAX_PHOTOS}
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
          {current ? (
            <View
              onLayout={(event) => {
                captionBottom.current = event.nativeEvent.layout.y + event.nativeEvent.layout.height;
              }}
            >
              <TextField
                inputRef={captionInput}
                label="이 사진 설명 (선택)"
                value={values.captions[current.key] ?? ''}
                limit={100}
                placeholder="이 사진에 대해 적어 보세요"
                editable={!locked}
                small
                onFocusChange={(focused) => {
                  captionFocused.current = focused;
                  if (focused) {
                    setTimeout(keepCaptionVisible, 0);
                  }
                }}
                onChangeText={(text) => set({ captions: { ...values.captions, [current.key]: text } })}
              />
            </View>
          ) : null}
          {note ? <Body size={13}>{note}</Body> : null}
          <TextField
            label="제목 (선택)"
            value={values.title}
            limit={30}
            placeholder="예: 성수동 카페 데이트"
            editable={!locked}
            onChangeText={(title) => set({ title })}
          />
          <View style={styles.pair}>
            <View style={styles.fill}>
              <PickerField
                label="날짜"
                value={dateText}
                accessibilityLabel={`날짜 고르기, ${dateText}`}
                disabled={locked}
                onPress={() => setDateOpen(true)}
              />
            </View>
            <View style={styles.fill}>
              <TextField
                label="장소 (선택)"
                value={values.place}
                half
                limit={50}
                placeholder="예: 성수동"
                editable={!locked}
                onChangeText={(place) => set({ place })}
              />
            </View>
          </View>
          <TextField
            label="글 (선택)"
            value={values.content}
            limit={300}
            placeholder="그날 있었던 일을 적어 보세요"
            editable={!locked}
            multiline
            onChangeText={(content) => set({ content })}
          />
        </ScrollView>
      </KeyboardAvoidingView>
      {/* 아래 버튼은 키보드를 따라 올라오지 않는다. 글을 쓰다 큰 버튼을 누르게 됐다(5일차 폰 확인 뒤 사람 결정).
          안드로이드는 키보드가 올라오면 화면이 줄어 버튼이 따라 올라오므로, 키보드가 있는 동안 숨긴다 */}
      {keyboardShown ? null : <Footer>{bottom}</Footer>}
      {cover}
      <MemoryDateSheet
        visible={dateOpen}
        value={values.dates}
        todayRequired={dateRequired}
        onPick={(dates) => {
          setDateOpen(false);
          set({ dates });
        }}
        onClose={() => setDateOpen(false)}
      />
    </Screen>
  );
}

function TextField({
  inputRef,
  label,
  value,
  limit,
  placeholder,
  editable,
  multiline,
  small,
  half,
  onFocusChange,
  onChangeText,
}: {
  inputRef?: Ref<TextInputInstance>;
  label: string;
  value: string;
  limit: number;
  placeholder: string;
  editable: boolean;
  multiline?: boolean;
  small?: boolean;
  /** 반 칸짜리. 이름표 옆이 좁아 글자 수를 적지 않는다 */
  half?: boolean;
  onFocusChange?: (focused: boolean) => void;
  onChangeText: (text: string) => void;
}) {
  return (
    <Field label={label} count={half ? undefined : `${value.length}/${limit}`}>
      <LineInput
        ref={inputRef}
        accessibilityLabel={label}
        value={value}
        maxLength={limit}
        placeholder={placeholder}
        editable={editable}
        multiline={multiline}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        onChangeText={onChangeText}
        style={[(small || multiline) && { fontSize: 16 }, !editable && { color: colors.subtext }]}
      />
    </Field>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { paddingHorizontal: 24, paddingTop: 2, paddingBottom: 16, gap: 16 },
  preview: {
    alignSelf: 'center',
    width: 250,
    height: 210,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.wall,
  },
  empty: { alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
  stripRow: { marginHorizontal: -24, flexGrow: 0 },
  strip: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 8 },
  thumb: { width: 62, height: 62, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.wall },
  ring: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: colors.accent,
  },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.photoBadge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    width: 62,
    height: 62,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#BFA48B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { fontSize: 11, lineHeight: 15, color: colors.subtext },
  pair: { flexDirection: 'row', gap: 16 },
});
