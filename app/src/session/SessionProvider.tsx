import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, orNoResponse, setSignedOutHandler } from '@/api/client';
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
  /** 게스트 계정을 만든다(계정 AC-1). 실패하면 ok가 false이고 error에 서버의 에러 본문이 있다(서버에 닿지 않았으면 비어 있다). */
  createGuest: (nickname: string) => Promise<{ ok: boolean; error?: unknown }>;
  /** 서버에서 내 정보를 다시 읽는다. 커플이 됐는지 확인할 때 쓴다. */
  reloadMe: () => Promise<Me | null>;
  /** 바뀐 내 정보를 서버 응답 그대로 넣는다(닉네임 바꾸기). */
  setMe: (me: Me) => void;
  /** 탈퇴한 뒤 이 기기의 로그인 정보를 지우고 닉네임 입력으로 보낸다(계정 AC-27, 설정 스토리보드 결정 8). */
  forgetAccount: () => Promise<void>;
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
    // 서버에 닿지 않으면 에러 코드 없이 돌아가 닉네임 화면이 "다시 시도" 문구를 보여 준다
    const { data, error } = await orNoResponse(api.POST('/auth/guest', { body: { nickname } }));
    if (!data) {
      return { ok: false, error };
    }
    await tokenStore.save(data.tokens);
    setMe(data.me);
    setStatus('signedIn');
    return { ok: true };
  }, []);

  const forgetAccount = useCallback(async () => {
    await tokenStore.clear();
    signOut();
  }, [signOut]);

  const value = useMemo(
    () => ({ status, me, pendingLinkToken, setPendingLinkToken, createGuest, reloadMe, setMe, forgetAccount }),
    [status, me, pendingLinkToken, createGuest, reloadMe, forgetAccount],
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
