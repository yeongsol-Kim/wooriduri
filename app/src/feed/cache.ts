import type { Post } from '@/feed/types';

/** 상세에서 받은 추억을 사진 크게 보기와 수정 화면이 다시 받지 않고 쓴다. 보기 URL은 1시간 유효하다(피드 AC-13). */
const posts = new Map<number, Post>();

export const postCache = {
  get: (id: number) => posts.get(id),
  set: (post: Post) => posts.set(post.id, post),
  remove: (id: number) => posts.delete(id),
};
