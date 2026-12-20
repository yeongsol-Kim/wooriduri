import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { memoryError } from '@/api/errors';
import { MemoryForm, type MemoryValues } from '@/feed/MemoryForm';
import { MAX_PHOTOS, pendingPicks, type PickedPhoto, pickPhotos, TRIMMED_NOTE } from '@/feed/picked';
import { PickingCover } from '@/feed/PickingCover';
import { type UploadProgress, uploadPhotos } from '@/feed/upload';
import { ErrorText, PrimaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

const blank = (text: string) => (text.trim() === '' ? null : text);

/** D-04 추억 남기기 (피드 AC-1~9, 23~27). 사진은 추억 탭에서 고른 뒤 들어온다. */
export default function NewMemoryScreen() {
  const [first] = useState(() => pendingPicks.take());
  const [photos, setPhotos] = useState<PickedPhoto[]>(first.photos);
  const [trimmed, setTrimmed] = useState(first.trimmed);
  const [picking, setPicking] = useState(false);
  const [values, setValues] = useState<MemoryValues>({
    captions: {},
    title: '',
    dates: { start: null, end: null },
    place: '',
    content: '',
  });
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 게시물 저장만 실패했을 때 사진을 다시 올리지 않는다
  const uploaded = useRef(new Map<string, number>());

  const submit = async () => {
    setError(null);
    setProgress({ done: 0, total: photos.length });
    const result = await uploadPhotos(photos, uploaded.current, setProgress);
    if (!('ids' in result)) {
      setProgress(null);
      setError(memoryError(result.error));
      return;
    }
    const { data, error: postError } = await orNoResponse(
      api.POST('/posts', {
        body: {
          photos: result.ids.map((photoId, i) => ({ photoId, caption: blank(values.captions[photos[i].key] ?? '') })),
          title: blank(values.title),
          // 날짜를 고르지 않으면 보내지 않는다. 서버가 커플 시간대의 오늘로 정한다(피드 AC-25)
          startDate: values.dates.start,
          endDate: values.dates.end,
          place: blank(values.place),
          content: blank(values.content),
        },
      }),
    );
    setProgress(null);
    if (data) {
      router.back();
      return;
    }
    setError(memoryError(postError));
  };

  const busy = progress !== null;
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <MemoryForm
      heading="추억 남기기"
      photos={photos}
      values={values}
      onChange={setValues}
      onRemove={(key) => setPhotos(photos.filter((photo) => photo.key !== key))}
      onAdd={async () => {
        if (picking) {
          return;
        }
        setPicking(true);
        try {
          const more = await pickPhotos(MAX_PHOTOS - photos.length);
          setPhotos((current) => [...current, ...more.photos]);
          setTrimmed(more.trimmed);
        } finally {
          setPicking(false);
        }
      }}
      note={trimmed ? TRIMMED_NOTE : undefined}
      cover={<PickingCover visible={picking} />}
      dateRequired={false}
      locked={busy}
      bottom={
        busy ? (
          <View accessibilityRole="progressbar" style={styles.progress}>
            <View style={styles.progressRow}>
              <Text style={styles.progressTitle}>
                사진 올리는 중 {Math.min(progress.done + 1, progress.total)}/{progress.total}
              </Text>
              <Text style={styles.sub}>{percent}%</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.bar, { width: `${percent}%` }]} />
            </View>
            <Text style={styles.sub}>다 올라갈 때까지 이 화면에 있어 주세요</Text>
          </View>
        ) : (
          <>
            {error ? <ErrorText>{error}</ErrorText> : null}
            <PrimaryButton label={error ? '다시 올리기' : '올리기'} disabled={photos.length === 0} onPress={submit} compact />
          </>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  progress: { gap: 10, paddingBottom: 6 },
  progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.subtext },
  track: { height: 8, borderRadius: 999, backgroundColor: '#F3C5CE', overflow: 'hidden' },
  bar: { height: '100%', backgroundColor: colors.accent },
});
