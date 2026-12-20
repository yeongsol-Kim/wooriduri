import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/**
 * 키보드가 올라와 있는지. 글을 여러 칸 쓰는 화면에서 키보드가 올라오면 아래 버튼을 숨기는 데 쓴다.
 * 안드로이드(Expo Go)에서는 키보드가 올라오면 화면이 줄어들어, 화면 아래 버튼이 키보드를 따라 올라왔다(5일차 폰 확인).
 */
export function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}
