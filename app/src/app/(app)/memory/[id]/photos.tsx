import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GoneMemory } from '@/feed/Gone';
import { usePost } from '@/feed/usePost';
import { Text } from '@/ui/text';

/** iOS는 ScrollView로 두 손가락 확대가 된다. Android는 확대 없이 넘겨 보기만 한다. */
const ZOOMS = Platform.OS === 'ios';

/** D-05 사진 크게 보기(스토리보드 Photo-Viewer). 원래 비율로 한 장씩 넘겨 본다. */
export default function PhotoViewerScreen() {
  const { id, index } = useLocalSearchParams<{ id: string; index?: string }>();
  const { state } = usePost(Number(id), true);
  const { width, height } = useWindowDimensions();
  // 처음 연 사진. 넘길 때마다 바뀌는 current를 contentOffset에 주면, 아이폰에서 넘기는 도중에 위치를 다시 잡아
  // 다음 사진에 걸친 채 멈췄다(5일차 폰 확인). 처음 위치는 고정한다.
  const [first] = useState(() => Number(index ?? 0));
  const [current, setCurrent] = useState(first);

  if (state.status === 'gone') {
    return <GoneMemory />;
  }
  const post = state.status === 'ready' ? state.post : null;
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(event.nativeEvent.contentOffset.x / width);
    if (post && next !== current && next >= 0 && next < post.photos.length) {
      setCurrent(next);
    }
  };
  const photo = post?.photos[current];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => router.back()} style={styles.close}>
          <Ionicons name="close" size={26} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.count}>{post ? `${current + 1} / ${post.photos.length}` : ''}</Text>
        <View style={styles.close} />
      </View>
      {post ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: width * first, y: 0 }}
          onScroll={onScroll}
          scrollEventThrottle={32}
          style={styles.fill}
        >
          {post.photos.map((item, i) => (
            <ScrollView
              key={item.id}
              maximumZoomScale={ZOOMS ? 4 : 1}
              minimumZoomScale={1}
              centerContent
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              style={{ width }}
              contentContainerStyle={styles.page}
            >
              <Image
                accessibilityLabel={`사진 ${post.photos.length}장 중 ${i + 1}번째`}
                source={{ uri: item.viewUrl }}
                style={{ width, height: height * 0.7 }}
                resizeMode="contain"
              />
            </ScrollView>
          ))}
        </ScrollView>
      ) : (
        <View style={[styles.fill, styles.page]}>
          <ActivityIndicator color="#FFFFFF" />
        </View>
      )}
      <View style={styles.bottom}>
        {photo?.caption ? <Text style={styles.caption}>{photo.caption}</Text> : null}
        <Text style={styles.hint}>
          {ZOOMS ? '두 손가락으로 벌리면 확대돼요 · 옆으로 넘겨 다음 사진' : '옆으로 넘겨 다음 사진'}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#2A1C18' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 8 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  count: { color: '#FFFFFF', fontSize: 15, lineHeight: 22 },
  fill: { flex: 1 },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  bottom: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24, gap: 6 },
  caption: { color: '#FFFFFF', fontSize: 15, lineHeight: 22 },
  hint: { color: '#D8C6B8', fontSize: 13, lineHeight: 20 },
});
