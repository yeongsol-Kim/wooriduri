import createClient from 'openapi-fetch';

import type { components, paths } from '@/api/schema';
import { tokenStore } from '@/auth/tokenStore';
import { API_URL } from '@/config';

type TokenPair = components['schemas']['TokenPair'];

let refreshing: Promise<boolean> | null = null;
let onSignedOut: () => void = () => {};

/** 리프레시 토큰도 쓸 수 없을 때(계정 AC-6) 부른다. 세션이 닉네임 입력으로 돌려보낸다. */
export function setSignedOutHandler(handler: () => void) {
  onSignedOut = handler;
}

/** 액세스 토큰이 만료되면 리프레시 토큰으로 한 번 갱신한다(계정 AC-5). 동시에 여러 요청이 와도 한 번만 갱신한다. */
function refreshTokens(): Promise<boolean> {
  refreshing ??= (async () => {
    const refreshToken = await tokenStore.refreshToken();
    if (!refreshToken) {
      return false;
    }
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) {
      return false;
    }
    await tokenStore.save((await response.json()) as TokenPair);
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function withAccessToken(request: Request): Promise<Request> {
  const token = await tokenStore.accessToken();
  if (token) {
    request.headers.set('Authorization', `Bearer ${token}`);
  }
  return request;
}

async function authFetch(input: Request): Promise<Response> {
  const retry = input.clone();
  const response = await fetch(await withAccessToken(input));
  if (response.status !== 401 || new URL(input.url).pathname.startsWith('/auth/')) {
    return response;
  }
  if (!(await refreshTokens())) {
    await tokenStore.clear();
    onSignedOut();
    return response;
  }
  return fetch(await withAccessToken(retry));
}

/** openapi.yaml에서 생성한 타입으로 서버를 부른다. 타입을 손으로 쓰지 않는다. */
export const api = createClient<paths>({ baseUrl: API_URL, fetch: authFetch });
