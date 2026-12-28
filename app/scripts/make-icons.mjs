// 앱 아이콘 그림을 도트 원본에서 만든다. 아이콘을 바꾸려면 아래 GRID를 고치고 다시 돌린다.
// 실행: node scripts/make-icons.mjs (app/ 에서)
// 시안: https://claude.ai/artifact/Gadq1bWHNYHfhWT1aD59nw (도트 체리 둥근 시안)
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// 32×32 도트. 달력 안에 한 꼭지에 붙은 체리 두 알(PRD 5장 컨셉).
const GRID = [
  '................................',
  '................................',
  '........ooo..........ooo........',
  '........ooo..........ooo........',
  '........ooo..........ooo........',
  '.oooooooooooooooooooooooooooooo.',
  '.orrrrrrooorrrrrrrrrrooorrrrrro.',
  '.orrrrrrooorrrrrrrrrrooorrrrrro.',
  '.orrrrrrrrrrrrrrrrrrrrrrrrrrrro.',
  '.orrrrrrrrrrrrrrrrrrrrrrrrrrrro.',
  '.orrrrrrrrrrrrrrrrrrrrrrrrrrrro.',
  '.owwwwwwwwwwwwwwwgggwwwwwwwwwwo.',
  '.owwwwwwwwwwwwwooggggkwwwwwwwwo.',
  '.owwwwwwwwwwwwwoowggkwwwwwwwwwo.',
  '.owwwwwwwwwwwwowwowwwwwwwwwwwwo.',
  '.owwwwwwwwwwwowwwwowwwwwwwwwwwo.',
  '.owwwwwwwwwwowwwwwwowwwwwwwwwwo.',
  '.owwwwwwwrrrrwwwwwwrrrrwwwwwwwo.',
  '.owwwwwrrrrrrrrwwrrrrrrrrwwwwwo.',
  '.owwwwwrhhrrrrrwwrrrrrhhrwwwwwo.',
  '.owwwwrrhrrrrrrmmrrrrrrhrrwwwwo.',
  '.owwwwrrrrrrrrrmmrrrrrrrrrwwwwo.',
  '.owwwwrrrrrrrrrmmrrrrrrrrrwwwwo.',
  '.owwwwddrrrrrrrmmrrrrrrrddwwwwo.',
  '.owwwwwdrrrrrrrwwrrrrrrrdwwwwwo.',
  '.owwwwwddddddddwwddddddddwwwwwo.',
  '.owwwwwwwddddwwwwwwddddwwwwwwwo.',
  '.owwwwwwwwwwwwwwwwwwwwwwwwwwwwo.',
  '.owwwwwwwwwwwwwwwwwwwwwwwwwwwwo.',
  '.owwwwwwwwwwwwwwwwwwwwwwwwwwwwo.',
  '.oooooooooooooooooooooooooooooo.',
  '................................',
];

const BACKGROUND = '#FFF6E9';
const COLORS = {
  o: '#6B4A2F', // 테두리, 꼭지
  r: '#C2334C', // 달력 머리, 체리 (앱 강조색)
  w: '#FFFDF8', // 달력 종이
  d: '#8E1F33', // 체리 그림자
  m: '#A62A43', // 두 알이 맞닿은 곳
  h: '#FFFFFF', // 반짝임
  g: '#3E9B4F', // 잎
  k: '#2A6E37', // 잎 그림자
};

function hex(c) {
  return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
}

// size×size RGBA. 도트 한 칸을 cell px로 키워 offset 만큼 띄워 그린다.
// bg가 없으면 바깥은 투명하다. mono면 그림이 있는 칸을 모두 흰색으로 칠한다.
function render({ size, cell, offset, bg, mono = false, empty = false }) {
  const px = new Uint8Array(size * size * 4);
  const fill = bg ? [...hex(bg), 255] : [0, 0, 0, 0];
  for (let i = 0; i < size * size; i++) px.set(fill, i * 4);
  if (empty) return px;
  for (let gy = 0; gy < GRID.length; gy++) {
    for (let gx = 0; gx < GRID[gy].length; gx++) {
      const ch = GRID[gy][gx];
      if (ch === '.') continue;
      const rgba = mono ? [255, 255, 255, 255] : [...hex(COLORS[ch]), 255];
      for (let y = 0; y < cell; y++) {
        for (let x = 0; x < cell; x++) {
          const X = offset + gx * cell + x;
          const Y = offset + gy * cell + y;
          px.set(rgba, (Y * size + X) * 4);
        }
      }
    }
  }
  return px;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

// alpha가 false면 RGB로 저장한다(iOS 아이콘은 투명 칸이 없어야 한다).
function png(size, px, alpha) {
  const ch = alpha ? 4 : 3;
  const raw = Buffer.alloc(size * (size * ch + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * ch + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const s = (y * size + x) * 4;
      const d = y * (size * ch + 1) + 1 + x * ch;
      for (let i = 0; i < ch; i++) raw[d + i] = px[s + i];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = alpha ? 6 : 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = (name, size, opts, alpha = true) =>
  writeFileSync(new URL(`../assets/${name}`, import.meta.url), png(size, render({ size, ...opts }), alpha));

// iOS·기본 아이콘: 1024. iOS가 모서리를 둥글게 잘라 내므로 한 칸 28px로 그리고 64px 띄운다
// (꽉 채우면 달력 아래 모서리 테두리가 잘린다).
out('icon.png', 1024, { cell: 28, offset: 64, bg: BACKGROUND }, false);
// Android 적응형: 기기가 동그랗게 잘라 낼 수 있어 가운데 안전 영역(108 중 지름 66, 반지름 313px) 안에 그린다.
// 한 칸 14px이면 달력 모서리가 가운데에서 약 297px이다.
out('android-icon-foreground.png', 1024, { cell: 14, offset: 288 });
out('android-icon-monochrome.png', 1024, { cell: 14, offset: 288, mono: true });
out('android-icon-background.png', 1024, { cell: 1, offset: 0, bg: BACKGROUND, empty: true });
// 웹 파비콘: 48. 칸을 나눌 수 없어 한 칸 1px로 그리고 8px 띄운다.
out('favicon.png', 48, { cell: 1, offset: 8, bg: BACKGROUND });
// 스플래시(S-01): 바탕 없이 32칸을 1024에 꽉 채운다. app.json에서 128 크기로 띄워 한 칸이 4가 된다.
// 바탕색은 app.json의 expo-splash-screen backgroundColor(BACKGROUND와 같은 값)가 칠한다.
out('splash-icon.png', 1024, { cell: 32, offset: 0 });
