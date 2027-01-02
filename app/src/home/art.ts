import type { components } from '@/api/schema';

export type HairStyle = components['schemas']['HairStyle'];
export type PersonRole = components['schemas']['PersonRole'];

/** 도트 그림(scripts/make-room.mjs가 만든다). */
export const art = {
  room: require('../../assets/room/room.png'),
  signs: {
    30: require('../../assets/room/sign-30.png'),
    32: require('../../assets/room/sign-32.png'),
    34: require('../../assets/room/sign-34.png'),
  },
  calendar: require('../../assets/room/calendar.png'),
  calendarGlow: require('../../assets/room/calendar-glow.png'),
  clock: require('../../assets/room/clock.png'),
  clockGlow: require('../../assets/room/clock-glow.png'),
  diary: require('../../assets/room/diary.png'),
  diaryGlow: require('../../assets/room/diary-glow.png'),
  todo: require('../../assets/room/todo.png'),
  todoGlow: require('../../assets/room/todo-glow.png'),
  bunting: require('../../assets/room/bunting.png'),
  cake: require('../../assets/room/cake.png'),
  sparkle: require('../../assets/room/sparkle.png'),
  heart: require('../../assets/room/heart.png'),
  ghost: require('../../assets/room/ghost.png'),
  digits: [
    require('../../assets/room/digit-0.png'),
    require('../../assets/room/digit-1.png'),
    require('../../assets/room/digit-2.png'),
    require('../../assets/room/digit-3.png'),
    require('../../assets/room/digit-4.png'),
    require('../../assets/room/digit-5.png'),
    require('../../assets/room/digit-6.png'),
    require('../../assets/room/digit-7.png'),
    require('../../assets/room/digit-8.png'),
    require('../../assets/room/digit-9.png'),
  ],
};

/** 캐릭터(계정 AC-33~36). 머리 모양은 서버가 준 값, 옷 색은 일정에서 쓰는 사람 색(역할)이다. */
export const characters: Record<HairStyle, Record<PersonRole, { calm: number; happy: number }>> = {
  SHORT: {
    INVITER: {
      calm: require('../../assets/room/short-inviter.png'),
      happy: require('../../assets/room/short-inviter-happy.png'),
    },
    INVITEE: {
      calm: require('../../assets/room/short-invitee.png'),
      happy: require('../../assets/room/short-invitee-happy.png'),
    },
  },
  PART: {
    INVITER: {
      calm: require('../../assets/room/part-inviter.png'),
      happy: require('../../assets/room/part-inviter-happy.png'),
    },
    INVITEE: {
      calm: require('../../assets/room/part-invitee.png'),
      happy: require('../../assets/room/part-invitee-happy.png'),
    },
  },
  CURLY: {
    INVITER: {
      calm: require('../../assets/room/curly-inviter.png'),
      happy: require('../../assets/room/curly-inviter-happy.png'),
    },
    INVITEE: {
      calm: require('../../assets/room/curly-invitee.png'),
      happy: require('../../assets/room/curly-invitee-happy.png'),
    },
  },
  BOB: {
    INVITER: {
      calm: require('../../assets/room/bob-inviter.png'),
      happy: require('../../assets/room/bob-inviter-happy.png'),
    },
    INVITEE: {
      calm: require('../../assets/room/bob-invitee.png'),
      happy: require('../../assets/room/bob-invitee-happy.png'),
    },
  },
  LONG: {
    INVITER: {
      calm: require('../../assets/room/long-inviter.png'),
      happy: require('../../assets/room/long-inviter-happy.png'),
    },
    INVITEE: {
      calm: require('../../assets/room/long-invitee.png'),
      happy: require('../../assets/room/long-invitee-happy.png'),
    },
  },
  PONY: {
    INVITER: {
      calm: require('../../assets/room/pony-inviter.png'),
      happy: require('../../assets/room/pony-inviter-happy.png'),
    },
    INVITEE: {
      calm: require('../../assets/room/pony-invitee.png'),
      happy: require('../../assets/room/pony-invitee-happy.png'),
    },
  },
};

/** 내 캐릭터 화면에서 고르는 순서와 이름(계정 AC-34). */
export const hairStyles: { value: HairStyle; label: string }[] = [
  { value: 'SHORT', label: '짧은 머리' },
  { value: 'PART', label: '가르마' },
  { value: 'CURLY', label: '곱슬머리' },
  { value: 'BOB', label: '단발' },
  { value: 'LONG', label: '긴 머리' },
  { value: 'PONY', label: '묶은 머리' },
];

export function hairLabel(value: HairStyle): string {
  return hairStyles.find((style) => style.value === value)?.label ?? '';
}
