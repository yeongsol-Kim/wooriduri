import { useState } from 'react';

import { monthOf, todayKey } from '@/schedule/dates';
import { MonthPicker } from '@/schedule/MonthPicker';
import { BottomSheet } from '@/schedule/ui';
import { ButtonRow, Heading, PrimaryButton, SecondaryButton } from '@/ui/components';

/**
 * 마감일 고르기(스토리보드 D06-Due, 결정 6). 날짜를 누르고 확인을 누르거나, "마감일 없음"으로 뺀다(확인 문구는 5일차 폰 확인 뒤 사람 결정).
 * 지난 날짜도 고를 수 있다(명세에 제한이 없다).
 */
export function DueDateSheet({
  visible,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  value: string | null;
  onPick: (date: string | null) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(value);
  const [month, setMonth] = useState(monthOf(value ?? todayKey()));
  const [opened, setOpened] = useState(false);
  // 열 때마다 지금 마감일(없으면 이번 달)에서 시작한다
  if (visible && !opened) {
    setOpened(true);
    setPicked(value);
    setMonth(monthOf(value ?? todayKey()));
  } else if (!visible && opened) {
    setOpened(false);
  }
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Heading center size={20}>
        마감일
      </Heading>
      <MonthPicker month={month} onMonth={setMonth} isPicked={(key) => key === picked} onPick={setPicked} />
      <ButtonRow>
        <SecondaryButton label="마감일 없음" onPress={() => onPick(null)} />
        <PrimaryButton label="확인" disabled={!picked} onPress={() => onPick(picked)} />
      </ButtonRow>
    </BottomSheet>
  );
}
