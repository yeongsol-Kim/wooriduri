import type { components } from '@/api/schema';

export type Post = components['schemas']['Post'];
export type PostPage = components['schemas']['PostPage'];
export type ReactionEmoji = components['schemas']['ReactionEmoji'];
export type ReportReason = components['schemas']['ReportPostRequest']['reason'];

/** 리액션 종류(피드 정책 값, openapi.yaml ReactionEmoji). 이 순서로 보여 준다. */
export const EMOJIS: ReactionEmoji[] = ['❤️', '😂', '😮', '😢', '👍'];
