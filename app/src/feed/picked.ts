import * as ImagePicker from 'expo-image-picker';

/** 기기에서 고른 사진. 압축 전 원본이다. */
export type PickedPhoto = { key: string; uri: string; width: number; height: number };

export const MAX_PHOTOS = 20;

let counter = 0;

/** 사진 고르기 창을 연다(기기 기본 창). 여러 장, 남은 장수까지. 취소하면 빈 배열. */
export async function pickPhotos(remaining: number): Promise<PickedPhoto[]> {
  if (remaining <= 0) {
    return [];
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: remaining,
    orderedSelection: true,
    quality: 1,
  });
  if (result.canceled) {
    return [];
  }
  return result.assets.slice(0, remaining).map((asset) => ({
    key: `picked-${(counter += 1)}`,
    uri: asset.uri,
    width: asset.width,
    height: asset.height,
  }));
}

/**
 * 추억 탭의 + 버튼에서 고른 사진을 작성 화면으로 넘긴다. 웹에서는 사진 주소가 길어서 경로 값으로 넘기지 않는다.
 * 사진 고르기 창은 버튼을 누른 그 순간에 열어야 해서(웹), 작성 화면을 열기 전에 고른다.
 */
let pending: PickedPhoto[] = [];

export const pendingPicks = {
  set: (photos: PickedPhoto[]) => {
    pending = photos;
  },
  take: () => {
    const photos = pending;
    pending = [];
    return photos;
  },
};
