import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { ReportReason } from '@/feed/types';
import { BottomSheet } from '@/schedule/ui';
import { ErrorText, SecondaryButton } from '@/ui/components';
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
  const disabled = !reason || sending;

  return (
    <BottomSheet visible={visible} onClose={close}>
      <Text accessibilityRole="header" style={styles.title}>
        이 추억을 신고할까요?
      </Text>
      <Text style={styles.body}>
        신고하면 운영자가 이 추억의 사진과 글을 확인해요. {partnerName}에게는 알리지 않아요
      </Text>
      <View accessibilityRole="radiogroup" style={styles.reasons}>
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
              style={[styles.reason, selected && styles.reasonOn]}
            >
              <View style={[styles.circle, selected && styles.circleOn]}>
                {selected ? <View style={styles.circleDot} /> : null}
              </View>
              <Text style={styles.reasonText}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <SecondaryButton label="취소" disabled={sending} onPress={close} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => reason && onReport(reason)}
          style={[styles.flex, styles.report, !reason && styles.reportOff]}
        >
          {sending ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={[styles.reportLabel, !reason && styles.reportLabelOff]}>신고하기</Text>
          )}
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, lineHeight: 23, color: colors.subtext },
  reasons: { gap: 8, marginTop: 4 },
  reason: {
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  reasonOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  reasonText: { flex: 1, fontSize: 16, color: colors.text },
  circle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#80868B',
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleOn: { borderColor: colors.accent },
  circleDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 4 },
  flex: { flex: 1 },
  report: { height: 52, borderRadius: 14, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center' },
  reportOff: { backgroundColor: '#E8EAED' },
  reportLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  reportLabelOff: { color: colors.subtext },
});
