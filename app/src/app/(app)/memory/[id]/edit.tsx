import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { errorCode, memoryError } from '@/api/errors';
import { GoneMemory } from '@/feed/Gone';
import { MemoryForm, type MemoryValues } from '@/feed/MemoryForm';
import type { Post } from '@/feed/types';
import { usePost } from '@/feed/usePost';
import { ErrorText, PrimaryButton } from '@/ui/components';
import { colors } from '@/ui/theme';

const blank = (text: string) => (text.trim() === '' ? null : text);

function valuesOf(post: Post): MemoryValues {
  return {
    captions: Object.fromEntries(post.photos.map((photo) => [String(photo.id), photo.caption ?? ''])),
    title: post.title ?? '',
    dates: { start: post.startDate, end: post.endDate },
    place: post.place ?? '',
    content: post.content ?? '',
  };
}

/** D-05 추억 수정 (피드 AC-15, 17). 사진만 빼고 고칠 수 있다. 보낸 값으로 모두 바꾼다. */
export default function EditMemoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const postId = Number(id);
  const { state, setState } = usePost(postId, true);
  const [values, setValues] = useState<MemoryValues | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state.status === 'gone') {
    return <GoneMemory />;
  }
  if (state.status !== 'ready') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  const post = state.post;
  const current = values ?? valuesOf(post);

  const save = async () => {
    setSaving(true);
    setError(null);
    const { data, error: saveError } = await orNoResponse(
      api.PATCH('/posts/{postId}', {
        params: { path: { postId } },
        body: {
          title: blank(current.title),
          startDate: current.dates.start ?? post.startDate,
          endDate: current.dates.end,
          place: blank(current.place),
          captions: post.photos.map((photo) => blank(current.captions[String(photo.id)] ?? '')),
          content: blank(current.content),
        },
      }),
    );
    setSaving(false);
    if (data) {
      router.back();
      return;
    }
    const code = errorCode(saveError);
    if (code === 'NOT_FOUND' || code === 'FORBIDDEN') {
      setState({ status: 'gone' });
      return;
    }
    setError(memoryError(saveError));
  };

  return (
    <MemoryForm
      heading="추억 수정"
      photos={post.photos.map((photo) => ({ key: String(photo.id), uri: photo.viewUrl }))}
      values={current}
      onChange={setValues}
      note="사진은 바꿀 수 없어요. 나머지는 고칠 수 있어요"
      dateRequired
      locked={saving}
      bottom={
        <>
          {error ? <ErrorText>{error}</ErrorText> : null}
          <PrimaryButton label="저장" busy={saving} onPress={save} compact />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
