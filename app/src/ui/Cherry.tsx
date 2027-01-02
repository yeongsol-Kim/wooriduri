import { Image, type ImageStyle, type StyleProp } from 'react-native';

const moods = {
  happy: require('../../assets/theme/cherry.png'),
  sad: require('../../assets/theme/cherry-sad.png'),
  sleep: require('../../assets/theme/cherry-sleep.png'),
};

/** 도트 체리 두 알(50×52칸). width는 50의 배수일 때 가장 또렷하다. */
export function Cherry({ mood = 'happy', width, style }: { mood?: keyof typeof moods; width: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={moods[mood]} accessible={false} style={[{ width, height: (width / 50) * 52 }, style]} />;
}
