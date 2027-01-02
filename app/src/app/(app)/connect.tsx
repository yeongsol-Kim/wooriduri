import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useSession } from '@/session/SessionProvider';
import { Cherry } from '@/ui/Cherry';
import { Screen, Spacer, TextButton, Title } from '@/ui/components';
import { goHome } from '@/ui/goHome';
import { Text } from '@/ui/text';
import { colors, fonts } from '@/ui/theme';
import { Wall } from '@/ui/Wall';

/** S-03 커플 연결 (계정 AC-8~17): 초대하기, 코드 입력하기, 나중에 하기 */
export default function ConnectScreen() {
  const { me } = useSession();
  return (
    <Screen edges={['bottom']}>
      <Wall height={210}>
        <Cherry mood="sleep" width={100} style={styles.cherry} />
      </Wall>
      <ScrollView contentContainerStyle={styles.body} alwaysBounceVertical={false}>
        <View style={{ gap: 6 }}>
          {me ? <Text style={styles.greeting}>{me.nickname}님, 반가워요</Text> : null}
          <Title>연인과 연결해 볼까요?</Title>
        </View>
        <View style={{ gap: 12 }}>
          <Choice
            icon="mail-outline"
            title="초대하기"
            description="코드와 링크를 만들어 보내요. 24시간 동안 쓸 수 있어요"
            highlighted
            onPress={() => router.push('/invite')}
          />
          <Choice
            icon="keypad"
            title="코드 입력하기"
            description="연인에게 받은 6자리 코드를 입력해요"
            onPress={() => router.push('/code')}
          />
        </View>
        <Spacer />
        <View style={{ alignItems: 'center' }}>
          <TextButton label="나중에 하기" onPress={goHome} />
          <Text style={styles.later}>연결 없이 먼저 둘러볼 수 있어요</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

function Choice(props: {
  icon: 'mail-outline' | 'keypad';
  title: string;
  description: string;
  highlighted?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.choice,
        { backgroundColor: props.highlighted ? colors.wall : colors.soft },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Ionicons name={props.icon} size={28} color={props.highlighted ? colors.accent : colors.subtext} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={styles.choiceTitle}>{props.title}</Text>
        <Text style={styles.choiceDescription}>{props.description}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cherry: { position: 'absolute', right: 36, bottom: -3 },
  body: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 8, gap: 28 },
  greeting: { fontSize: 15, lineHeight: 24, color: colors.accent },
  later: { fontSize: 13, lineHeight: 21, color: colors.subtext },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 20, paddingHorizontal: 18, borderRadius: 20 },
  choiceTitle: { fontSize: 17, lineHeight: 26, fontFamily: fonts.title, color: colors.text },
  choiceDescription: { fontSize: 13.5, lineHeight: 20, color: colors.subtext },
});
