import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, setSignedOutHandler } from '@/api/client';
import type { components } from '@/api/schema';
import { tokenStore } from '@/auth/tokenStore';

export type Me = components['schemas']['Me'];

type Status = 'loading' | 'signedOut' | 'signedIn';

type Session = {
  status: Status;
  me: Me | null;
  /** 닉네임을 만들기 전에 초대 링크로 앱을 열었을 때 기억해 둔 링크 값(계정 AC-11-1). */
  pendingLinkToken: string | null;
  setPendingLinkToken: (token: string | null) => void;
  /** 게스트 계정을 만든다(계정 AC-1). 실패하면 서버의 에러 본문을 돌려준다. */
  createGuest: (nickname: string) => Promise<{ error?: unknown }>;
  /** 서버에서 내 정보를 다시 읽는다. 커플이 됐는지 확인할 때 쓴다. */
  reloadMe: () => Promise<Me | null>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [me, setMe] = useState<Me | null>(null);
  const [pendingLinkToken, setPendingLinkToken] = useState<string | null>(null);

  const signOut = useCallback(() => {
    setMe(null);
    setStatus('signedOut');
  }, []);

  const reloadMe = useCallback(async () => {
    const { data } = await api.GET('/me');
    if (data) {
      setMe(data);
      setStatus('signedIn');
    }
    return data ?? null;
  }, []);

  // S-01 스플래시: 저장된 토큰이 있으면 내 정보를 읽고, 없거나 쓸 수 없으면 닉네임 입력으로(계정 AC-5, 6)
  useEffect(() => {
    setSignedOutHandler(signOut);
    (async () => {
      if (!(await tokenStore.refreshToken())) {
        setStatus('signedOut');
        return;
      }
      const loaded = await reloadMe();
      if (!loaded) {
        setStatus('signedOut');
      }
    })();
  }, [reloadMe, signOut]);

  const createGuest = useCallback(async (nickname: string) => {
    const { data, error } = await api.POST('/auth/guest', { body: { nickname } });
    if (!data) {
      return { error };
    }
    await tokenStore.save(data.tokens);
    setMe(data.me);
    setStatus('signedIn');
    return {};
  }, []);

  const value = useMemo(
    () => ({ status, me, pendingLinkToken, setPendingLinkToken, createGuest, reloadMe }),
    [status, me, pendingLinkToken, createGuest, reloadMe],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error('SessionProvider 안에서만 쓴다');
  }
  return session;
}
