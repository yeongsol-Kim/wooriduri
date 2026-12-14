import type { components } from '@/api/schema';

type Problem = components['schemas']['Problem'];
export type ErrorCode = Problem['code'];

// 스토리보드에서 확인받은 문구(2026-12-14). 앱은 message가 아니라 code로 분기한다(openapi.yaml Problem).
const NICKNAME: Partial<Record<ErrorCode, string>> = {
  VALIDATION_FAILED: '닉네임은 1~10자로 입력해 주세요',
  TOO_MANY_REQUESTS: '잠시 후 다시 시도해 주세요',
};

const INVITE: Partial<Record<ErrorCode, string>> = {
  VALIDATION_FAILED: '6자리 숫자를 입력해 주세요',
  INVITE_EXPIRED: '만료된 초대예요. 상대에게 새 초대를 부탁해 주세요',
  INVITE_INVALID: '쓸 수 없는 코드예요. 코드를 다시 확인해 주세요',
  NOT_FOUND: '쓸 수 없는 코드예요. 코드를 다시 확인해 주세요',
  INVITE_SELF: '내 초대 코드는 입력할 수 없어요',
  ALREADY_IN_COUPLE: '이미 커플로 연결돼 있어요',
  TOO_MANY_REQUESTS: '코드를 여러 번 틀렸어요. 1분 뒤에 다시 시도해 주세요',
};

const FALLBACK = '문제가 생겼어요. 잠시 후 다시 시도해 주세요';

function messageFrom(table: Partial<Record<ErrorCode, string>>, error: unknown): string {
  const code = (error as Partial<Problem> | undefined)?.code;
  return (code && table[code]) || FALLBACK;
}

export const nicknameError = (error: unknown) => messageFrom(NICKNAME, error);
export const inviteError = (error: unknown) => messageFrom(INVITE, error);
