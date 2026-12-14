import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/session/SessionProvider';
import { Splash } from '@/ui/Splash';

/** 계정이 있어야 들어오는 화면들. 계정이 없거나 리프레시 토큰도 쓸 수 없으면 닉네임 입력으로(계정 AC-6). */
export default function SignedInLayout() {
  const { status } = useSession();
  if (status === 'loading') {
    return <Splash />;
  }
  if (status === 'signedOut') {
    return <Redirect href="/nickname" />;
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}
