import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/**
 * 기기에서 고른 사진. 압축 전 원본이다.
 * jpegReady면 고르기 창이 이미 JPEG_QUALITY의 JPEG로 저장한 사진이다(아이폰의 JPEG 사진).
 */
export type PickedPhoto = { key: string; uri: string; width: number; height: number; jpegReady?: boolean };

export const MAX_PHOTOS = 20;

/** JPEG 압축 품질. 고르기 창(아이폰)과 올릴 때 압축이 같은 값을 쓴다. */
export const JPEG_QUALITY = 0.8;

let counter = 0;

/**
 * 사진 고르기 창을 연다(기기 기본 창). 여러 장, 남은 장수까지. 취소하면 빈 배열.
 * 장수 제한은 선택 창이 지킨다. 안드로이드 선택 창의 "최대 20개" 알림 문구와 위치, 완료 버튼 위치는 앱이 바꿀 수 없다.
 * 앱이 대신 자르는 방법도 써 봤지만 더 불편해서 되돌렸다(5일차 폰 확인 뒤 사람 결정).
 * 아이폰은 고른 사진을 지금 모양(HEIC 등) 그대로 받아 변환 시간을 줄인다. JPEG 압축은 올릴 때 한다.
 * 다만 아이폰의 JPEG 사진은 고르기 창이 바로 JPEG_QUALITY로 다시 저장한다(HEIC·PNG는 그대로 둔다).
 * 작은 JPEG는 올릴 때 압축 모듈을 건너뛰게 하려는 것이다. 압축 모듈은 가장 낮은 우선순위로 돌아서
 * 기기가 바쁘면 600px 사진 두 장에 2분 넘게 걸렸다(12/27 CI 시간 기록, 로컬 0.7초).
 * 안드로이드는 quality를 낮추면 모든 사진을 원본 크기로 다시 저장하고 위치 정보도 남겨서 1 그대로 둔다.
 */
export async function pickPhotos(remaining: number): Promise<PickedPhoto[]> {
  if (remaining <= 0) {
    return [];
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: remaining,
    orderedSelection: true,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    quality: Platform.OS === 'ios' ? JPEG_QUALITY : 1,
  });
  if (result.canceled) {
    return [];
  }
  return result.assets.slice(0, remaining).map((asset) => ({
    key: `picked-${(counter += 1)}`,
    uri: asset.uri,
    width: asset.width,
    height: asset.height,
    jpegReady: Platform.OS === 'ios' && asset.mimeType === 'image/jpeg',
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
