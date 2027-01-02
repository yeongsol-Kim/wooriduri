import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ReportReason } from '@/feed/types';
import { BottomSheet } from '@/schedule/ui';
import { Body, ButtonRow, DangerButton, ErrorText, Heading, RadioMark, SecondaryButton } from '@/ui/components';
import { Text } from '@/ui/text';
import { colors } from '@/ui/theme';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'INAPPROPRIATE', label: '불쾌하거나 성적인 내용' },
  { value: 'VIOLENT', label: '폭력적이거나 위협하는 내용' },
  { value: 'OTHER', label: '그 밖의 이유' },
];

/** D-05 신고 이유 고르기(신고 스토리보드 D05-Report-*, 피드 AC-31, 32). 이유를 골라야 신고할 수 있다. */
export function ReportSheet({
  visible,
  partnerName,
  sending,
  error,
  onReport,
  onClose,
}: {
  visible: boolean;
  partnerName: string;
  sending: boolean;
  error: string | null;
  onReport: (reason: ReportReason) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [wasVisible, setWasVisible] = useState(false);
  // 열 때마다 고르기 전에서 시작한다
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setReason(null);
    }
  }
  const close = () => {
    if (!sending) {
      onClose();
    }
  };

  return (
    <BottomSheet visible={visible} onClose={close}>
      <View style={{ gap: 6 }}>
        <Heading size={20}>이 추억을 신고할까요?</Heading>
        <Body size={14}>신고하면 운영자가 이 추억의 사진과 글을 확인해요. {partnerName}에게는 알리지 않아요</Body>
      </View>
      <View accessibilityRole="radiogroup">
        {REASONS.map(({ value, label }) => {
          const selected = value === reason;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected, disabled: sending }}
              disabled={sending}
              onPress={() => setReason(value)}
              style={styles.reason}
            >
              <RadioMark on={selected} />
              <Text style={styles.reasonText}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <ButtonRow>
        <SecondaryButton label="취소" disabled={sending} onPress={close} />
        <DangerButton label="신고하기" disabled={!reason} busy={sending} onPress={() => reason && onReport(reason)} />
      </ButtonRow>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  reason: {
    minHeight: 50,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  reasonText: { flex: 1, fontSize: 16, lineHeight: 24, color: colors.text },
});
