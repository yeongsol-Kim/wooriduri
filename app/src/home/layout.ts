/** 방 그림의 폭(도트). 화면 폭에 맞춰 도트 한 칸의 크기(unit)를 정한다. */
const ROOM_WIDTH = 130;
/** 방 그림에서 바닥 선까지의 높이와 전체 높이(도트). scripts/make-room.mjs의 ROOM과 같다. */
const ROOM_ABOVE = 170;
const ROOM_HEIGHT = 300;

export type Frame = { left: number; top: number; width: number; height: number };

/**
 * 방 안의 자리(홈 스토리보드). 위에서부터 이름 줄, 간판, 벽(달력·창문·시계), 두 사람과 탁자, 대화창 순서다.
 * 화면 높이가 남으면 벽과 대화창에 나눠 준다. 아이폰 SE처럼 낮은 화면은 사이를 좁힌 배치(small)를 쓴다.
 * unit은 도트 한 칸의 크기이고, 결과는 모두 화면 크기(dp)다.
 */
export function roomLayout({ width, height, safeTop, solo }: { width: number; height: number; safeTop: number; solo: boolean }) {
  const unit = width / ROOM_WIDTH;
  const top = safeTop / unit;
  const bigNeeds = safeTop + (122 + 60 + 4) * unit + 140;
  const smallNeeds = safeTop + (108 + 54 + 4) * unit + 98;
  const small = height < bigNeeds;
  const spare = Math.max(0, height - (small ? smallNeeds : bigNeeds)) / unit;

  const floor = top + (small ? 108 : 122) + spare * 0.4;
  const dialog = floor + (small ? 54 : 60) + spare * 0.1;
  const signTop = top + (small ? 11 : 16);
  const signHeight = small ? (solo ? 32 : 30) : solo ? 34 : 32;
  const wall = small ? { calendar: 64, clock: 57, window: 59 } : { calendar: 71, clock: 63, window: 67 };
  const people = floor + (small ? 1 : 8);
  const table = floor + (small ? 9 : 16);

  const at = (left: number, y: number, w: number, h: number): Frame => ({
    left: left * unit,
    top: y * unit,
    width: w * unit,
    height: h * unit,
  });
  return {
    unit,
    small,
    room: at(0, floor - ROOM_ABOVE, ROOM_WIDTH, ROOM_HEIGHT),
    sign: at(13, signTop - 5, 104, signHeight + 6),
    signHeight: signHeight as 30 | 32 | 34,
    bunting: at(0, floor - wall.window - 9, ROOM_WIDTH, 12),
    calendar: at(5, floor - wall.calendar, 42, 46),
    clock: at(ROOM_WIDTH - 29, floor - wall.clock, 24, 24),
    diary: at(92, table - 18, 34, 26),
    sparkles: [at(85, table - 24, 9, 9), at(121, table - 8, 9, 9)],
    left: at(22, people, 32, 42),
    right: at(56, people, 32, 42),
    heart: at(51, people - 5, 7, 7),
    cake: at(1, floor + (small ? 15 : 23), 24, 24),
    names: people + (small ? 43 : 44),
    dialogTop: dialog * unit,
  };
}

export type RoomLayout = ReturnType<typeof roomLayout>;
