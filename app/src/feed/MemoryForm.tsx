import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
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
  Text,
  TextInput,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { memoryDate } from '@/feed/describe';
import { MemoryDateSheet, type MemoryDates } from '@/feed/MemoryDateSheet';
import { MAX_PHOTOS } from '@/feed/picked';
import { todayKey } from '@/schedule/dates';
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
 * 사진을 크게 보여 주고(올라갈 모양 그대로), 그 사진의 설명, 사진 줄, 제목, 날짜, 장소, 글 순서다.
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
  const { width } = useWindowDimensions();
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
  const previewSize = Math.min(width, 520);

  const set = (patch: Partial<MemoryValues>) => onChange({ ...values, ...patch });
  const dateText = values.dates.start
    ? `${memoryDate(values.dates.start, values.dates.end)}${values.dates.end ? '' : ' (하루)'}`
    : `오늘 · ${memoryDate(todayKey(), null)}`;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <View style={styles.top}>
          <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => router.back()} style={styles.close}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
          <Text accessibilityRole="header" style={styles.heading}>
            {heading}
          </Text>
        </View>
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
            <View style={[styles.preview, locked && styles.dim, { width: previewSize, height: previewSize }]}>
              <Image
                accessibilityLabel={`고른 사진 ${index + 1}, 크게 보기`}
                source={{ uri: current.uri }}
                style={styles.fill}
                resizeMode="cover"
              />
              <Text style={styles.badge}>
                {index + 1} / {photos.length}
              </Text>
            </View>
          ) : (
            <View style={[styles.preview, styles.empty, { width: previewSize, height: previewSize * 0.6 }]}>
              <Text style={styles.sub}>사진을 1장 이상 골라 주세요</Text>
            </View>
          )}
          {current ? (
            <View
              onLayout={(event) => {
                captionBottom.current = event.nativeEvent.layout.y + event.nativeEvent.layout.height;
              }}
            >
              <Field
                inputRef={captionInput}
                label="이 사진 설명 (선택)"
                value={values.captions[current.key] ?? ''}
                limit={100}
                placeholder="이 사진에 대해 적어 보세요"
                editable={!locked}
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
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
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
                <Text style={styles.addText}>
                  {photos.length}/{MAX_PHOTOS}
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
          {note ? <Text style={styles.note}>{note}</Text> : null}
          <Field
            label="제목 (선택)"
            value={values.title}
            limit={30}
            placeholder="예: 성수동 카페 데이트"
            editable={!locked}
            onChangeText={(title) => set({ title })}
          />
          <View style={styles.field}>
            <Text style={styles.label}>날짜</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`날짜 고르기, ${dateText}`}
              disabled={locked}
              onPress={() => setDateOpen(true)}
              style={[styles.input, styles.dateInput, dateOpen && styles.focused]}
            >
              <View style={styles.dateValue}>
                <Ionicons name="calendar-outline" size={16} color={colors.subtext} />
                <Text style={[styles.inputText, locked && styles.lockedText]}>{dateText}</Text>
              </View>
              <Text style={styles.sub}>바꾸기</Text>
            </Pressable>
          </View>
          <Field
            label="장소 (선택)"
            value={values.place}
            limit={50}
            placeholder="예: 성수동"
            editable={!locked}
            onChangeText={(place) => set({ place })}
          />
          <Field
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
      {keyboardShown ? null : <View style={styles.bottom}>{bottom}</View>}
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
    </SafeAreaView>
  );
}

function Field({
  inputRef,
  label,
  value,
  limit,
  placeholder,
  editable,
  multiline,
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
  onFocusChange?: (focused: boolean) => void;
  onChangeText: (text: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.count}>
          {value.length}/{limit}
        </Text>
      </View>
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        value={value}
        maxLength={limit}
        placeholder={placeholder}
        placeholderTextColor={colors.disabled}
        editable={editable}
        multiline={multiline}
        onFocus={() => {
          setFocused(true);
          onFocusChange?.(true);
        }}
        onBlur={() => {
          setFocused(false);
          onFocusChange?.(false);
        }}
        onChangeText={onChangeText}
        style={[styles.input, styles.inputText, multiline && styles.tall, focused && styles.focused, !editable && styles.lockedText]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  close: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  scroll: { paddingBottom: 16 },
  preview: { alignSelf: 'center', backgroundColor: '#ECEDEF' },
  empty: { alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
  badge: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'rgba(32, 33, 36, 0.6)',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  strip: { paddingHorizontal: 20, paddingTop: 12, gap: 8 },
  thumb: { width: 60, height: 60, borderRadius: 10, overflow: 'hidden', backgroundColor: '#ECEDEF' },
  ring: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: colors.accent,
  },
  remove: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(32, 33, 36, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    width: 60,
    height: 60,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { fontSize: 11, color: colors.subtext },
  note: { paddingHorizontal: 20, paddingTop: 8, fontSize: 13, color: colors.subtext },
  field: { paddingHorizontal: 20, paddingTop: 14, gap: 6 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 13, fontWeight: '700', color: colors.text },
  count: { fontSize: 13, color: colors.subtext },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  inputText: { fontSize: 15, lineHeight: 22, color: colors.text },
  lockedText: { color: colors.disabled },
  tall: { minHeight: 96, textAlignVertical: 'top' },
  focused: { borderColor: colors.accent },
  dateInput: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateValue: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sub: { fontSize: 13, color: colors.subtext },
  bottom: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F3F4',
    backgroundColor: colors.background,
  },
});
