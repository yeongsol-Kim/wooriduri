import { router } from 'expo-router';

/**
 * 홈 탭으로 가면서 그 아래에 쌓인 화면(커플 연결, 초대, 연결 완료)을 모두 치운다.
 * replace만 하면 맨 아래 연결 화면이 남아, 아이폰에서 밀거나 안드로이드 뒤로 가기로 돌아갈 수 있었다(5일차 폰 확인).
 */
export function goHome() {
  if (router.canDismiss()) {
    router.dismissAll();
  }
  router.replace('/home');
}
