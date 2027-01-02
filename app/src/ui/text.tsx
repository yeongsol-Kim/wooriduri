import type { ComponentProps } from 'react';
import { StyleSheet, Text as NativeText, TextInput as NativeTextInput } from 'react-native';

import { colors, fonts } from '@/ui/theme';

/** 앱의 글자. 글꼴은 고운돋움이고, 제목은 style에 fonts.title을 준다. 아이폰에서는 낱말 가운데에서 줄이 바뀌지 않는다. */
export function Text({ style, ...props }: ComponentProps<typeof NativeText>) {
  return <NativeText lineBreakStrategyIOS="hangul-word" {...props} style={[styles.text, style]} />;
}

export function TextInput({ style, ...props }: ComponentProps<typeof NativeTextInput>) {
  return <NativeTextInput placeholderTextColor={colors.subtext} {...props} style={[styles.input, style]} />;
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.body },
  input: { fontFamily: fonts.body, color: colors.text },
});
