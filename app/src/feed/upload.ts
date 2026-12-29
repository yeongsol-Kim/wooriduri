import { File, UploadType } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import { api, orNoResponse } from '@/api/client';
import { JPEG_QUALITY, type PickedPhoto } from '@/feed/picked';

/** 긴 변 1600px의 JPEG로 압축한다(피드 정책 값, 사진 올리기 흐름 1). */
const LONG_EDGE = 1600;
/** 업로드 URL 서명에 들어간 형식. 다르면 저장소가 거부한다(ADR-0003). */
const CONTENT_TYPE = 'image/jpeg';
/** 장당 시간 제한(피드 정책 값, AC-29). 넘으면 멈춘 것으로 보고 올리기를 실패로 끝낸다. */
const COMPRESS_LIMIT_MS = 30_000;
const UPLOAD_LIMIT_MS = 60_000;

const TIMED_OUT = Symbol('timed out');

/**
 * 정한 시간 안에 끝나지 않으면 TIMED_OUT을 돌려준다. 압축과 업로드는 멈출 방법이 없어서 기다리기만 그만둔다.
 * 늦게 끝난 업로드는 사진 id를 받지 않으므로 게시물에 쓰이지 않고, 쓰이지 않은 사진으로 정리된다(피드 AC-10, 30).
 */
async function within<T>(work: Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<typeof TIMED_OUT>((resolve) => {
    timer = setTimeout(() => resolve(TIMED_OUT), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function compress(photo: PickedPhoto): Promise<string> {
  // 고르기 창이 이미 JPEG로 저장했고 긴 변이 1600 이하면 그대로 올린다(pickPhotos 설명)
  const small = photo.width > 0 && photo.height > 0 && Math.max(photo.width, photo.height) <= LONG_EDGE;
  if (photo.jpegReady && small) {
    return photo.uri;
  }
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
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  return saved.uri;
}

/**
 * 압축한 파일을 업로드 URL로 그대로 올린다. 폰은 expo-file-system이 파일 내용을 몸통으로 보낸다.
 * Android에서 fetch에 blob을 몸통으로 주면 파일 내용이 아니라 14바이트만 올라갔다(5일차 폰 확인).
 * expo-file-system은 웹을 지원하지 않아 웹은 fetch로 올린다.
 */
async function put(url: string, fileUri: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      const body = await (await fetch(fileUri)).blob();
      const response = await fetch(url, { method: 'PUT', headers: { 'Content-Type': CONTENT_TYPE }, body });
      return response.ok;
    }
    const result = await new File(fileUri).upload(url, {
      httpMethod: 'PUT',
      uploadType: UploadType.BINARY_CONTENT,
      headers: { 'Content-Type': CONTENT_TYPE },
    });
    return result.status >= 200 && result.status < 300;
  } catch {
    return false;
  }
}

export type UploadProgress = { done: number; total: number };

/** 업로드 실패. code가 있으면 서버 에러(openapi ErrorCode)이거나 저장소에 올리지 못한 것(PHOTO_NOT_UPLOADED)이다. */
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
    // 한 장씩 압축한다. 시간 제한이 장당이라서, 한꺼번에 돌리면 뒤의 사진이 앞의 사진을 기다린 시간까지 세게 된다
    const files: string[] = [];
    for (const photo of todo) {
      let file: string | typeof TIMED_OUT;
      try {
        file = await within(compress(photo), COMPRESS_LIMIT_MS);
      } catch {
        return { error: undefined };
      }
      if (file === TIMED_OUT) {
        return { error: { code: 'PHOTO_NOT_UPLOADED' } };
      }
      files.push(file);
    }
    // 업로드 URL은 10분 유효해서 압축을 마친 뒤에 받는다
    const { data, error } = await orNoResponse(api.POST('/photos/upload-urls', { body: { count: todo.length } }));
    if (!data) {
      return { error };
    }
    for (let i = 0; i < todo.length; i += 1) {
      const item = data.items[i];
      if ((await within(put(item.uploadUrl, files[i]), UPLOAD_LIMIT_MS)) !== true) {
        return { error: { code: 'PHOTO_NOT_UPLOADED' } };
      }
      uploaded.set(todo[i].key, item.photoId);
      onProgress({ done: total - todo.length + i + 1, total });
    }
  }
  return { ids: photos.map((photo) => uploaded.get(photo.key) as number) };
}
