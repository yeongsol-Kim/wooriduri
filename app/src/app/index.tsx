import { Redirect } from 'expo-router';

import { useSession } from '@/session/SessionProvider';
import { Splash } from '@/ui/Splash';

/** S-01 스플래시: 계정이 있으면 홈으로, 없으면 닉네임 입력으로(계정 AC-5, 6). */
export default function Index() {
  const { status } = useSession();
  if (status === 'loading') {
    return <Splash />;
  }
  return <Redirect href={status === 'signedIn' ? '/home' : '/nickname'} />;
}
