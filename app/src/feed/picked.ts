import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/** 기기에서 고른 사진. 압축 전 원본이다. */
export type PickedPhoto = { key: string; uri: string; width: number; height: number };

export const MAX_PHOTOS = 20;

let counter = 0;

/** 고른 사진. trimmed면 남은 장수보다 많이 골라서 고른 순서대로 앞의 것만 넣었다. */
export type Picked = { photos: PickedPhoto[]; trimmed: boolean };

/** 남은 장수보다 많이 골랐을 때 보여 줄 문구(안드로이드). */
export const TRIMMED_NOTE = `사진은 최대 ${MAX_PHOTOS}장까지 올릴 수 있어요. 고른 순서대로 앞의 사진만 넣었어요`;

/**
 * 사진 고르기 창을 연다(기기 기본 창). 여러 장, 남은 장수까지. 취소하면 빈 배열.
 * 안드로이드는 선택 창에 장수 제한을 걸지 않는다. 걸면 창이 "최대 20개 사진을 선택하세요" 알림을 띄우는데,
 * 앱이 문구와 위치를 바꿀 수 없고 알림이 추가 버튼을 가린다. 대신 앱이 자르고 TRIMMED_NOTE로 알린다(5일차 사람 결정).
 * 아이폰은 선택 창이 제한을 지키게 두고, 지금 모양(HEIC 등)을 그대로 받아 변환 시간을 줄인다. 압축은 올릴 때 한다.
 */
export async function pickPhotos(remaining: number): Promise<Picked> {
  if (remaining <= 0) {
    return { photos: [], trimmed: false };
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: Platform.OS === 'android' ? 0 : remaining,
    orderedSelection: true,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    quality: 1,
  });
  if (result.canceled) {
    return { photos: [], trimmed: false };
  }
  const photos = result.assets.slice(0, remaining).map((asset) => ({
    key: `picked-${(counter += 1)}`,
    uri: asset.uri,
    width: asset.width,
    height: asset.height,
  }));
  return { photos, trimmed: result.assets.length > remaining };
}

/**
 * 추억 탭의 + 버튼에서 고른 사진을 작성 화면으로 넘긴다. 웹에서는 사진 주소가 길어서 경로 값으로 넘기지 않는다.
 * 사진 고르기 창은 버튼을 누른 그 순간에 열어야 해서(웹), 작성 화면을 열기 전에 고른다.
 */
let pending: Picked = { photos: [], trimmed: false };

export const pendingPicks = {
  set: (picked: Picked) => {
    pending = picked;
  },
  take: (): Picked => {
    const picked = pending;
    pending = { photos: [], trimmed: false };
    return picked;
  },
};
