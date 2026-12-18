import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * 홈의 새 추억 카드를 위해, 이 기기에서 본 가장 최근 추억 id를 기억한다(피드 "관련 기능", 스토리보드 결정 7).
 * 서버는 읽음 상태를 저장하지 않는다. 웹(개발 확인용)은 SecureStore가 없어서 메모리에만 둔다.
 */
const KEY = 'wooriduri.lastSeenPostId';
let memory = 0;

export async function lastSeenPostId(): Promise<number> {
  if (Platform.OS === 'web') {
    return memory;
  }
  return Number((await SecureStore.getItemAsync(KEY)) ?? 0);
}

/** 상세를 열면 본 것으로 기억한다. 더 작은 id로 되돌리지 않는다. */
export async function markPostSeen(postId: number): Promise<void> {
  if (postId <= (await lastSeenPostId())) {
    return;
  }
  if (Platform.OS === 'web') {
    memory = postId;
  } else {
    await SecureStore.setItemAsync(KEY, String(postId));
  }
}
