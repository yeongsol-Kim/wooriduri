import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { components } from '@/api/schema';

type TokenPair = components['schemas']['TokenPair'];

const ACCESS = 'wooriduri.accessToken';
const REFRESH = 'wooriduri.refreshToken';

// 토큰은 SecureStore에 둔다(CLAUDE.md 9장). SecureStore는 웹을 지원하지 않아서,
// 개발 확인용 웹에서는 저장하지 않고 메모리에만 둔다(새로고침하면 처음부터).
const memory = new Map<string, string>();
const useMemory = Platform.OS === 'web';

async function get(key: string): Promise<string | null> {
  return useMemory ? (memory.get(key) ?? null) : SecureStore.getItemAsync(key);
}

async function set(key: string, value: string): Promise<void> {
  if (useMemory) {
    memory.set(key, value);
  } else {
    await SecureStore.setItemAsync(key, value);
  }
}

async function remove(key: string): Promise<void> {
  if (useMemory) {
    memory.delete(key);
  } else {
    await SecureStore.deleteItemAsync(key);
  }
}

export const tokenStore = {
  accessToken: () => get(ACCESS),
  refreshToken: () => get(REFRESH),
  async save(tokens: TokenPair) {
    await set(ACCESS, tokens.accessToken);
    await set(REFRESH, tokens.refreshToken);
  },
  async clear() {
    await remove(ACCESS);
    await remove(REFRESH);
  },
};
