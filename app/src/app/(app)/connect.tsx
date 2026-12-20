import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { displayName } from '@/format';
import { useSession } from '@/session/SessionProvider';
import { Body, Screen, Spacer, TextButton, Title } from '@/ui/components';
import { goHome } from '@/ui/goHome';
import { colors } from '@/ui/theme';

/** S-03 커플 연결 (계정 AC-8~17): 초대하기, 코드 입력하기, 나중에 하기 */
export default function ConnectScreen() {
  const { me } = useSession();
  return (
    <Screen style={{ paddingTop: 72, gap: 32 }}>
      <View style={{ gap: 12 }}>
        {me ? <Text style={styles.greeting}>{displayName(me)}님, 반가워요</Text> : null}
        <Title>연인과 연결해 볼까요?</Title>
        <Body>초대를 만들어 보내거나, 받은 코드를 입력하면 둘이 연결돼요.</Body>
      </View>
      <View style={{ gap: 12 }}>
        <Choice
          icon="share-outline"
          title="초대하기"
          description="코드와 링크를 만들어 보내요. 24시간 동안 쓸 수 있어요"
          highlighted
          onPress={() => router.push('/invite')}
        />
        <Choice
          icon="keypad-outline"
          title="코드 입력하기"
          description="연인에게 받은 6자리 코드를 입력해요"
          onPress={() => router.push('/code')}
        />
      </View>
      <Spacer />
      <View style={{ alignItems: 'center', gap: 4 }}>
        <TextButton label="나중에 하기" onPress={goHome} />
        <Text style={styles.later}>연결 없이 먼저 둘러볼 수 있어요</Text>
      </View>
    </Screen>
  );
}

function Choice(props: {
  icon: 'share-outline' | 'keypad-outline';
  title: string;
  description: string;
  highlighted?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      style={[styles.choice, props.highlighted ? styles.choiceHighlighted : styles.choicePlain]}
    >
      <Ionicons name={props.icon} size={36} color={props.highlighted ? colors.accent : colors.text} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.choiceTitle}>{props.title}</Text>
        <Text style={styles.choiceDescription}>{props.description}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  greeting: { fontSize: 15, fontWeight: '500', color: colors.subtext },
  later: { fontSize: 13, color: colors.subtext },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20, borderRadius: 16 },
  choiceHighlighted: { backgroundColor: colors.accentSoft },
  choicePlain: { borderWidth: 1.5, borderColor: colors.border },
  choiceTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  choiceDescription: { fontSize: 14, lineHeight: 20, color: colors.subtext },
});
