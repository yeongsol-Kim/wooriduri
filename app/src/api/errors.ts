import type { components } from '@/api/schema';

type Problem = components['schemas']['Problem'];
export type ErrorCode = Problem['code'];

// 스토리보드에서 확인받은 문구(2026-12-14). 앱은 message가 아니라 code로 분기한다(openapi.yaml Problem).
const NICKNAME: Partial<Record<ErrorCode, string>> = {
  VALIDATION_FAILED: '닉네임은 1~10자로 입력해 주세요',
  TOO_MANY_REQUESTS: '잠시 후 다시 시도해 주세요',
  // 설정 스토리보드(2026-12-18). 그 사이 다른 기기에서 3번을 다 썼을 때
  NICKNAME_CHANGE_LIMIT_EXCEEDED: '닉네임은 7일에 3번까지 바꿀 수 있어요',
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

// 일정 스토리보드(2026-12-16)의 문구. 칸마다 서버가 준 fieldErrors의 field로 고른다.
const SCHEDULE_FIELDS: Record<string, string> = {
  title: '제목은 1~30자로 입력해 주세요',
  startAt: '시작 시각을 정해 주세요',
  startDate: '시작 날짜를 정해 주세요',
  endAt: '끝나는 시간은 시작보다 뒤, 30일 안이어야 해요',
  endDate: '끝 날짜는 시작 날짜와 같거나 뒤, 30일 안이어야 해요',
  location: '장소는 50자까지 쓸 수 있어요',
  memo: '메모는 500자까지 쓸 수 있어요',
  // 나만 보기 스토리보드(2026-12-21). 화면은 우리 일정에서 스위치를 숨기므로 보통은 나오지 않는다(일정 AC-26)
  visibility: '우리 일정은 나만 보기로 할 수 없어요',
};

const SCHEDULE: Partial<Record<ErrorCode, string>> = {
  VALIDATION_FAILED: '입력한 내용을 확인해 주세요',
  COUPLE_REQUIRED: '연인과 연결하면 우리 일정을 만들 수 있어요',
};

/** 일정 입력 에러를 칸 이름별 문구로. 칸이 없는 에러는 general에 담는다. */
export function scheduleErrors(error: unknown): { fields: Record<string, string>; general: string | null } {
  const problem = error as Partial<Problem> | undefined;
  const fields: Record<string, string> = {};
  for (const fieldError of problem?.fieldErrors ?? []) {
    fields[fieldError.field] = SCHEDULE_FIELDS[fieldError.field] ?? FALLBACK;
  }
  return { fields, general: Object.keys(fields).length > 0 ? null : messageFrom(SCHEDULE, error) };
}

export function errorCode(error: unknown): ErrorCode | undefined {
  return (error as Partial<Problem> | undefined)?.code;
}

export const nicknameError = (error: unknown) => messageFrom(NICKNAME, error);
export const inviteError = (error: unknown) => messageFrom(INVITE, error);

// D-day 스토리보드(2026-12-16)의 문구
const STARTED_ON: Partial<Record<ErrorCode, string>> = {
  OUT_OF_RANGE: '사귄 날은 1950년 1월 1일부터 오늘까지 고를 수 있어요',
  VALIDATION_FAILED: '날짜를 골라 주세요',
  COUPLE_REQUIRED: '연인과 연결하면 사귄 날을 정할 수 있어요',
};

export const startedOnError = (error: unknown) => messageFrom(STARTED_ON, error);

// 추억 스토리보드(2026-12-17)의 문구. 칸 에러는 field로 고른다.
const MEMORY_LENGTH = '글은 300자, 제목은 30자, 장소는 50자, 사진 설명은 100자까지 쓸 수 있어요';
const MEMORY_DATE = '날짜를 확인해 주세요. 오늘 뒤의 날짜는 고를 수 없고, 기간은 30일까지예요';

const MEMORY: Partial<Record<ErrorCode, string>> = {
  VALIDATION_FAILED: MEMORY_LENGTH,
  PHOTO_QUOTA_EXCEEDED: '사진을 더 올릴 수 없어요. 우리 사진은 1,000장까지예요. 예전 추억을 지우면 다시 올릴 수 있어요',
  PHOTO_NOT_UPLOADED: '사진을 올리지 못했어요. 다시 올려 주세요',
  PHOTO_TOO_LARGE: '사진이 너무 커요. 다른 사진을 골라 주세요',
  COUPLE_REQUIRED: '연인과 연결하면 추억을 남길 수 있어요',
};

/** 추억 남기기·수정 에러 문구. 날짜 칸 에러면 날짜 문구를 준다. */
export function memoryError(error: unknown): string {
  const problem = error as Partial<Problem> | undefined;
  const fields = (problem?.fieldErrors ?? []).map((fieldError) => fieldError.field);
  if (problem?.code === 'VALIDATION_FAILED' && fields.some((field) => field === 'startDate' || field === 'endDate')) {
    return MEMORY_DATE;
  }
  return messageFrom(MEMORY, error);
}

// 설정 스토리보드(2026-12-18)의 문구. 이미 해제됐으면 커플 연결 화면으로 보낸다
const UNLINK: Partial<Record<ErrorCode, string>> = {
  COUPLE_REQUIRED: '이미 연결이 해제됐어요',
};

export const unlinkError = (error: unknown) => messageFrom(UNLINK, error);
export const withdrawError = (error: unknown) => messageFrom({}, error);

// 할 일 스토리보드(2026-12-19)의 문구. 제목 칸 에러는 제목 칸 아래에, 나머지는 화면 아래에 보여 준다
const TODO_TITLE = '제목은 1~50자로 입력해 주세요';

const TODO: Partial<Record<ErrorCode, string>> = {
  VALIDATION_FAILED: TODO_TITLE,
  TODO_LIMIT_EXCEEDED: '끝내지 않은 할 일은 200개까지 만들 수 있어요. 다 한 일을 완료로 바꾸거나 지워 주세요',
  // 그 사이 연결이 해제됐으면 우리 할 일을 만들거나(COUPLE_REQUIRED) 고칠 수 없다(FORBIDDEN, 할 일 AC-14)
  COUPLE_REQUIRED: '이미 연결이 해제됐어요',
  FORBIDDEN: '이미 연결이 해제됐어요',
  NOT_FOUND: '이미 지워진 할 일이에요',
};

/** 할 일 저장·완료·지우기 에러. title은 제목 칸 아래에, general은 화면 아래에 보여 준다. */
export function todoErrors(error: unknown): { title: string | null; general: string | null } {
  const problem = error as Partial<Problem> | undefined;
  if ((problem?.fieldErrors ?? []).some((fieldError) => fieldError.field === 'title')) {
    return { title: TODO_TITLE, general: null };
  }
  return { title: null, general: messageFrom(TODO, error) };
}
