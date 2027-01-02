/** 방 그림의 폭(도트). 화면 폭에 맞춰 도트 한 칸의 크기(unit)를 정한다. */
const ROOM_WIDTH = 130;
/** 방 그림에서 바닥 선까지의 높이와 전체 높이(도트). scripts/make-room.mjs의 ROOM과 같다. */
const ROOM_ABOVE = 170;
const ROOM_HEIGHT = 300;
/** 벽 달력은 그림의 4분의 3 크기로 건다(2027-01-01 사람 결정) */
export const CALENDAR_SCALE = 0.75;

export type Frame = { left: number; top: number; width: number; height: number };

/**
 * 방 안의 자리(홈 스토리보드). 위에서부터 이름 줄, 간판, 벽(달력·창문·시계), 바닥(메모판·두 사람·다이어리), 대화창 순서다.
 * 화면 높이가 남으면 벽과 대화창에 나눠 준다. 아이폰 SE처럼 낮은 화면은 사이를 좁힌 배치(small)를 쓴다.
 * unit은 도트 한 칸의 크기이고, 결과는 모두 화면 크기(dp)다.
 */
export function roomLayout({
  width,
  height,
  safeTop,
  safeBottom,
  solo,
}: {
  width: number;
  height: number;
  safeTop: number;
  safeBottom: number;
  solo: boolean;
}) {
  const unit = width / ROOM_WIDTH;
  const top = safeTop / unit;
  const bottom = Math.max(safeBottom, 12);
  const bigNeeds = safeTop + (128 + 68) * unit + 128 + bottom;
  const smallNeeds = safeTop + (113 + 67) * unit + 92 + bottom;
  const small = height < bigNeeds;
  const spare = Math.max(0, height - (small ? smallNeeds : bigNeeds)) / unit;

  const floor = top + (small ? 113 : 128) + spare * 0.62;
  const signTop = top + (small ? 5 : 11 + spare * 0.25);
  const signHeight = small ? (solo ? 32 : 30) : solo ? 34 : 32;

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
    sign: at(13, signTop, 104, signHeight + 6),
    signHeight: signHeight as 30 | 32 | 34,
    bunting: at(0, floor - 76, ROOM_WIDTH, 12),
    calendar: at(5, floor - 67.33, 42 * CALENDAR_SCALE, 46 * CALENDAR_SCALE),
    clock: at(101, floor - 63, 24, 24),
    todo: at(6.67, floor + 20, 28, 32),
    diary: at(93, floor + 23, 34, 26),
    sparkles: [at(86, floor + 17, 9, 9), at(121, floor + 33, 9, 9)],
    left: at(39.67, floor - 1, 26.67, 35),
    right: at(66.33, floor - 1, 26.67, 35),
    heart: at(63, floor - 5.67, 7, 7),
    cake: at(53, floor + 43, 24, 24),
    names: floor + 36,
    dialogTop: (floor + (small ? 67 : 68) + spare * 0.085) * unit,
    dialogBottom: bottom,
  };
}

export type RoomLayout = ReturnType<typeof roomLayout>;
