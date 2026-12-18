import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { api, orNoResponse } from '@/api/client';
import type { PickedPhoto } from '@/feed/picked';

/** 긴 변 1600px의 JPEG로 압축한다(피드 정책 값, 사진 올리기 흐름 1). */
const LONG_EDGE = 1600;
const QUALITY = 0.8;

async function compress(photo: PickedPhoto): Promise<string> {
  const render = async (resize: boolean, width: number, height: number) => {
    const context = ImageManipulator.manipulate(photo.uri);
    if (resize) {
      // 한쪽만 준다. null을 주면 웹 구현이 그 변을 0으로 만들어 실패한다(빈 키는 비율대로 계산된다)
      context.resize(width >= height ? { width: LONG_EDGE } : { height: LONG_EDGE });
    }
    return context.renderAsync();
  };
  // 고르기 창이 크기를 주지 않으면(0) 한 번 열어서 크기를 본다
  let { width, height } = photo;
  if (!width || !height) {
    const original = await render(false, 0, 0);
    width = original.width;
    height = original.height;
  }
  const image = await render(Math.max(width, height) > LONG_EDGE, width, height);
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY });
  return saved.uri;
}

async function put(url: string, fileUri: string): Promise<boolean> {
  try {
    const body = await (await fetch(fileUri)).blob();
    const response = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body });
    return response.ok;
  } catch {
    return false;
  }
}

export type UploadProgress = { done: number; total: number };

/** 업로드 실패. code가 있으면 서버 에러(openapi ErrorCode), 없으면 저장소에 올리지 못한 것이다. */
export type UploadFailure = { error: unknown };

/**
 * 고른 사진을 압축해서 저장소에 올리고 사진 id를 돌려준다(사진 올리기 흐름 1~4).
 * 이미 올린 사진(uploaded)은 다시 올리지 않는다. 게시물 저장만 실패해 다시 누를 때 쓴다.
 */
export async function uploadPhotos(
  photos: PickedPhoto[],
  uploaded: Map<string, number>,
  onProgress: (progress: UploadProgress) => void,
): Promise<{ ids: number[] } | UploadFailure> {
  const todo = photos.filter((photo) => !uploaded.has(photo.key));
  const total = photos.length;
  onProgress({ done: total - todo.length, total });
  if (todo.length > 0) {
    let files: string[];
    try {
      files = await Promise.all(todo.map(compress));
    } catch {
      return { error: undefined };
    }
    // 업로드 URL은 10분 유효해서 압축을 마친 뒤에 받는다
    const { data, error } = await orNoResponse(api.POST('/photos/upload-urls', { body: { count: todo.length } }));
    if (!data) {
      return { error };
    }
    for (let i = 0; i < todo.length; i += 1) {
      const item = data.items[i];
      if (!(await put(item.uploadUrl, files[i]))) {
        return { error: { code: 'PHOTO_NOT_UPLOADED' } };
      }
      uploaded.set(todo[i].key, item.photoId);
      onProgress({ done: total - todo.length + i + 1, total });
    }
  }
  return { ids: photos.map((photo) => uploaded.get(photo.key) as number) };
}
