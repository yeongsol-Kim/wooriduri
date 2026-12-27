import * as WebBrowser from 'expo-web-browser';

import { API_URL } from '@/config';

/**
 * 이용약관·개인정보처리방침은 서버 웹 페이지다(계정 AC-29). 앱 안 브라우저로 열고, 완료를 누르면 앱으로 돌아온다
 * (약관 스토리보드 P07-Sheet, 9일차 사람 결정). 내용은 서버가 정하고 앱은 주소만 안다.
 */
export function openTerms() {
  return WebBrowser.openBrowserAsync(`${API_URL}/terms`);
}

export function openPrivacy() {
  return WebBrowser.openBrowserAsync(`${API_URL}/privacy`);
}
