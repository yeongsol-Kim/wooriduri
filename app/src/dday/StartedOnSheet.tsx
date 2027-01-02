import { useState } from 'react';

import { DateWheel } from '@/dday/DateWheel';
import { todayKey } from '@/schedule/dates';
import { BottomSheet } from '@/schedule/ui';
import { ErrorText, Heading, PrimaryButton } from '@/ui/components';

/** 사귄 날 바꾸기(D-day AC-1, 8, 9). 기념일(D-01), 우리 정보(P-03), 홈 간판에서 같이 쓴다. */
export function StartedOnSheet({
  visible,
  initial,
  onSave,
  onClose,
}: {
  visible: boolean;
  /** 이미 정한 사귄 날. 없으면 오늘에서 시작한다 */
  initial: string | null;
  /** 저장하고, 실패하면 보여 줄 문구를 돌려준다 */
  onSave: (startedOn: string) => Promise<string | null>;
  onClose: () => void;
}) {
  const start = initial ?? todayKey();
  const [picked, setPicked] = useState(start);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);
  // 열 때마다 정해 둔 날짜에서 다시 시작한다
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setPicked(start);
      setError(null);
    }
  }

  const save = async () => {
    setBusy(true);
    const message = await onSave(picked);
    setBusy(false);
    if (message) {
      setError(message);
    } else {
      onClose();
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Heading size={20}>사귄 날</Heading>
      <DateWheel
        value={picked}
        onChange={(key) => {
          setPicked(key);
          setError(null);
        }}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <PrimaryButton label="저장" onPress={save} busy={busy} />
    </BottomSheet>
  );
}
