// 홈의 도트 방(T-01)과 캐릭터 그림을 만든다. 그림을 바꾸려면 아래를 고치고 다시 돌린다.
// 실행: node scripts/make-room.mjs (app/ 에서)
// 시안: https://claude.ai/artifact/SU5nWPfkBDceLg5u3izaNc (울두리 도트 집 홈 스토리보드)
// 앱의 배치 숫자(src/home/layout.ts)도 도트 한 칸 단위라, 물건 크기나 자리를 바꾸면 함께 고친다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const C = {
  line: '#6B4A2F', // 테두리
  ink: '#3A2A1C',
  paper: '#FFFDF8',
  cream: '#FFF6E9',
  gray: '#D8CDBF',
  red: '#C2334C', // 앱 강조색
  redDark: '#8E1F33',
  pink: '#F6B7BF',
  pinkDark: '#E08D9A',
  pinkLight: '#FBD5DA',
  yellow: '#FFD45E',
  leaf: '#3E9B4F',
  leafDark: '#2A6E37',
  mint: '#A9D8C0',
  mintDark: '#7DB89B',
  mintLight: '#C6E8D6',
  sky: '#BFE4F7',
  wall: '#FFEBD3',
  wallStripe: '#FFE2C4',
  wainscot: '#F7D3B0',
  wainscotDark: '#E2B48A',
  floor: '#DDA873',
  floorLight: '#D39B64',
  floorDark: '#BF8650',
  wood: '#B97A48',
  woodDark: '#96602F',
  woodLight: '#D29A66',
  skin: '#FFDFC4',
  skinDark: '#F3BFA0',
  blush: '#F79AA0',
  hair: '#6A4330',
  hairDark: '#4C2D1F',
  hairLight: '#8A5B42',
  jeans: '#56688F',
  // 사람 색: 초대한 사람 주황, 초대받은 사람 파랑(일정 AC-9-1과 같은 사람 색)
  inviter: '#F08A2C',
  inviterDark: '#C96A14',
  invitee: '#4C8DEB',
  inviteeDark: '#2C68C4',
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** 도트 그림판. 좌표 한 칸이 도트 하나다. */
class Canvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h * 4);
  }

  dot(x, y, color, alpha = 255) {
    const X = Math.round(x);
    const Y = Math.round(y);
    if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) {
      this.data.set([...rgb(color), alpha], (Y * this.w + X) * 4);
    }
    return this;
  }

  filled(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.data[(y * this.w + x) * 4 + 3] > 0;
  }

  rect(x, y, w, h, color) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, color);
    return this;
  }

  /** 테두리가 있는 네모 */
  box(x, y, w, h, fill, line = C.line) {
    return this.rect(x, y, w, h, line).rect(x + 1, y + 1, w - 2, h - 2, fill);
  }

  /** 모서리를 한 칸씩 깎은 네모 */
  roundBox(x, y, w, h, fill, line = C.line) {
    this.rect(x + 1, y, w - 2, h, line).rect(x, y + 1, w, h - 2, line);
    return this.rect(x + 1, y + 1, w - 2, h - 2, fill);
  }

  ellipse(cx, cy, rx, ry, color) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.dot(x, y, color);
      }
    }
    return this;
  }

  stroke(x0, y0, x1, y1, color) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) this.dot(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, color);
    return this;
  }

  /** 글자 그림. '.'은 비운다. */
  rows(x, y, rows, palette) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => palette[ch] && this.dot(x + i, y + j, palette[ch])));
    return this;
  }

  /** 그려진 곳의 바깥 둘레에 한 칸 테두리를 두른다. */
  outline(color = C.line) {
    const edge = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const near = this.filled(x - 1, y) || this.filled(x + 1, y) || this.filled(x, y - 1) || this.filled(x, y + 1);
        if (!this.filled(x, y) && near) edge.push([x, y]);
      }
    }
    edge.forEach(([x, y]) => this.dot(x, y, color));
    return this;
  }

  put(other, x, y) {
    for (let j = 0; j < other.h; j++) {
      for (let i = 0; i < other.w; i++) {
        const from = (j * other.w + i) * 4;
        if (other.data[from + 3] && x + i >= 0 && y + j >= 0 && x + i < this.w && y + j < this.h) {
          this.data.set(other.data.subarray(from, from + 4), ((y + j) * this.w + x + i) * 4);
        }
      }
    }
    return this;
  }

  tint(change) {
    for (let i = 0; i < this.data.length; i += 4) {
      if (this.data[i + 3]) this.data.set(change(this.data[i], this.data[i + 1], this.data[i + 2]), i);
    }
    return this;
  }
}

/** 둘레에 한 칸 여백을 두고 테두리를 두른 그림 */
function framed(canvas) {
  return new Canvas(canvas.w + 2, canvas.h + 2).put(canvas, 1, 1).outline();
}

// ───────── 방 ─────────

const ROOM = { width: 130, above: 170, below: 130 }; // above: 바닥 선 위 벽, below: 바닥 선 아래 마루

/** 화면 높이가 달라도 쓰도록 벽과 마루를 넉넉히 그린다. 앱이 바닥 선을 맞추고 넘치는 곳은 잘라 낸다. */
function room({ window: windowUp, rug, table }) {
  const { width, above: f, below } = ROOM;
  const height = f + below;
  const b = new Canvas(width, height);
  // 벽지: 세로 줄무늬와 작은 체리
  for (let x = 0; x < width; x++) b.rect(x, 0, 1, f, (x >> 3) % 2 ? C.wall : C.wallStripe);
  for (let y = 6, k = 0; y < f - 20; y += 22, k++) {
    for (let x = 4 + (k % 2) * 16; x < width; x += 32) {
      b.dot(x + 1, y, '#F2C39D').dot(x, y + 1, '#F2C39D').dot(x + 2, y + 1, '#F2C39D');
      b.dot(x, y + 2, '#F3AFAF').dot(x + 2, y + 2, '#F3AFAF');
    }
  }
  // 벽 아래 나무 판
  b.rect(0, f - 15, width, 2, C.paper).rect(0, f - 13, width, 1, C.wainscotDark).rect(0, f - 12, width, 9, C.wainscot);
  for (let x = 3; x < width; x += 12) b.rect(x, f - 12, 1, 9, C.wainscotDark);
  b.rect(0, f - 3, width, 3, C.paper).rect(0, f - 1, width, 1, C.wainscotDark);
  // 마루
  b.rect(0, f, width, below, C.floor);
  for (let y = f, k = 0; y < height; y += 9, k++) {
    b.rect(0, y + 8, width, 1, C.floorDark);
    for (let x = (k % 2) * 22 + 8; x < width; x += 44) b.rect(x, y, 1, 8, C.floorDark);
    for (let x = (k % 3) * 13; x < width; x += 39) b.rect(x + 3, y + 3, 9, 1, C.floorLight);
  }
  b.rect(0, f, width, 2, C.floorDark);
  drawWindow(b, 57, f - windowUp, 34, 38);
  // 러그
  const cx = 54;
  const ry = f + rug;
  b.ellipse(cx, ry, 43.4, 14.4, C.pinkDark).ellipse(cx, ry - 1, 42.4, 13.4, C.pinkLight);
  b.ellipse(cx, ry - 1, 37.4, 10.4, C.pink).ellipse(cx, ry - 1, 35.4, 9.4, C.pinkLight);
  b.put(sofa(), cx - 32, f - 16).put(plant(), 2, f - 22);
  // 다이어리를 올려 둘 탁자
  const ty = f + table;
  b.ellipse(108, ty + 31, 22, 3, C.floorDark).put(desk(), 88, ty);
  return b;
}

function drawWindow(b, x, y, w, h) {
  b.roundBox(x, y, w, h, C.paper).rect(x + 3, y + 3, w - 6, h - 6, C.sky);
  b.rect(x + 7, y + 10, 10, 3, '#FFFFFF').rect(x + 9, y + 8, 5, 2, '#FFFFFF');
  b.rect(x + w - 16, y + 20, 9, 3, '#FFFFFF').rect(x + w - 14, y + 18, 5, 2, '#FFFFFF');
  b.rect(x + w / 2 - 1, y + 2, 2, h - 4, C.paper).rect(x + 2, y + h / 2 - 1, w - 4, 2, C.paper);
  b.rect(x - 4, y - 3, w + 8, 3, C.wood).rect(x - 4, y - 1, w + 8, 1, C.woodDark);
  // 커튼: 아래로 갈수록 좁아진다
  for (let k = 0; k < h + 2; k++) {
    const depth = Math.max(2, 7 - Math.floor(k / 6));
    for (let i = 0; i < depth; i++) {
      const color = i % 3 === 2 ? C.pinkDark : C.pink;
      b.dot(x - 2 + i, y + k, color).dot(x + w + 1 - i, y + k, color);
    }
  }
  b.rect(x - 2, y + h, w + 4, 3, C.woodLight).rect(x - 2, y + h + 2, w + 4, 1, C.woodDark);
}

const HEART = ['rr.rr', 'rrrrr', 'rrrrr', '.rrr.', '..r..'];

function sofa() {
  const s = new Canvas(68, 36);
  s.rect(5, 1, 56, 20, C.mint).rect(5, 1, 56, 2, C.mintLight).rect(32, 3, 1, 14, C.mintDark);
  s.rect(1, 9, 9, 20, C.mint).rect(56, 9, 9, 20, C.mint).rect(1, 9, 9, 2, C.mintLight).rect(56, 9, 9, 2, C.mintLight);
  s.rect(10, 17, 46, 8, C.mintLight).rect(10, 24, 46, 5, C.mintDark).rect(32, 17, 1, 8, C.mintDark);
  s.rect(3, 29, 4, 4, C.woodDark).rect(59, 29, 4, 4, C.woodDark);
  s.rect(12, 8, 10, 10, C.cream).rect(12, 17, 10, 1, C.gray).rows(14, 10, HEART, { r: C.pinkDark });
  return s.outline();
}

function plant() {
  const p = new Canvas(20, 40);
  p.ellipse(9, 9, 7, 7, C.leaf).ellipse(4, 14, 4, 5, C.leaf).ellipse(14, 14, 4, 5, C.leaf);
  p.stroke(9, 6, 9, 24, C.leafDark).stroke(9, 14, 5, 11, C.leafDark).stroke(9, 16, 13, 12, C.leafDark);
  p.rect(4, 24, 11, 10, C.inviter).rect(3, 22, 13, 3, '#F5A65C').rect(5, 32, 9, 2, C.inviterDark);
  return p.outline();
}

function desk() {
  const t = new Canvas(42, 36);
  t.rect(1, 8, 39, 5, C.woodLight).rect(1, 12, 39, 2, C.woodDark).rect(4, 14, 4, 18, C.wood).rect(33, 14, 4, 18, C.wood);
  t.rect(8, 20, 25, 3, C.woodDark).rect(1, 6, 39, 3, '#E2B27F');
  return t.outline();
}

// ───────── 방 안의 물건 ─────────

/** 벽 달력. 달과 날짜, 일정 색 점은 앱이 그 위에 올린다. */
function calendar() {
  const b = new Canvas(42, 46);
  b.rect(20, 0, 2, 3, C.gray).roundBox(0, 3, 42, 43, C.paper).rect(1, 4, 40, 9, C.red).rect(1, 12, 40, 1, C.redDark);
  for (const x of [8, 32]) b.box(x, 1, 3, 6, C.gray);
  return b.rect(33, 38, 8, 7, C.wallStripe).stroke(33, 45, 40, 38, C.gray);
}

function diary() {
  const b = new Canvas(34, 26);
  b.roundBox(1, 2, 31, 23, C.red).rect(2, 3, 4, 21, C.redDark).rect(3, 24, 28, 1, C.redDark);
  b.rect(30, 4, 2, 19, C.paper).rect(31, 5, 1, 17, C.gray).box(9, 6, 18, 12, C.cream, C.redDark);
  const cherries = ['....oo.....', '...o..o....', '..o....o...', '.rr....rr..', 'rwrr..rwrr.', 'rrrr..rrrr.', '.rr....rr..'];
  b.rows(12, 8, cherries, { o: C.line, r: C.red, w: C.paper });
  return b.rect(22, 0, 3, 9, C.yellow).rect(22, 8, 1, 2, C.yellow).rect(24, 8, 1, 2, C.yellow);
}

function clock() {
  const b = new Canvas(24, 24);
  b.ellipse(11.5, 11.5, 11.6, 11.6, C.line).ellipse(11.5, 11.5, 10.4, 10.4, C.woodLight);
  b.ellipse(11.5, 11.5, 8.6, 8.6, C.paper);
  for (const [x, y] of [[11, 4], [11, 18], [4, 11], [18, 11]]) b.rect(x, y, 2, 2, C.line);
  return b.rect(11, 7, 2, 6, C.ink).rect(12, 11, 5, 2, C.red);
}

/** 물건 둘레의 은은한 빛. 누를 수 있다는 표시다. */
function halo(object) {
  const b = new Canvas(object.w + 6, object.h + 6);
  const near = (x, y, reach) => {
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        if (Math.abs(i) + Math.abs(j) <= reach && object.filled(x + i, y + j)) return true;
      }
    }
    return false;
  };
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      if (object.filled(x - 3, y - 3)) continue;
      const alpha = near(x - 3, y - 3, 1) ? 235 : near(x - 3, y - 3, 2) ? 120 : near(x - 3, y - 3, 3) ? 50 : 0;
      if (alpha) b.dot(x, y, '#FFF3B0', alpha);
    }
  }
  return b;
}

/** 나무 간판. 위 두 줄로 매달려 있다. */
function sign(height) {
  const w = 104;
  const b = new Canvas(w, height + 6);
  b.rect(14, 0, 1, 6, C.gray).rect(w - 15, 0, 1, 6, C.gray).roundBox(0, 5, w, height, C.woodLight);
  b.rect(1, height + 2, w - 2, 2, C.woodDark).rect(2, 6, w - 4, 1, '#E6BC8C');
  return b.roundBox(4, 8, w - 8, height - 6, C.paper, C.woodDark);
}

function cake() {
  const b = new Canvas(24, 24);
  b.rect(2, 12, 20, 10, C.paper).rect(2, 12, 20, 3, C.pink).rect(2, 19, 20, 2, C.pinkLight);
  b.rect(4, 15, 2, 2, C.pink).rect(10, 15, 3, 2, C.pink).rect(17, 15, 2, 3, C.pink);
  b.rect(7, 8, 2, 4, C.mint).rect(15, 8, 2, 4, C.mint).rect(11, 7, 2, 5, C.yellow);
  return b.rect(7, 5, 2, 2, C.inviter).rect(15, 5, 2, 2, C.inviter).rect(11, 4, 2, 2, C.inviter).outline();
}

/** 기념일에 거는 가랜드 */
function bunting() {
  const b = new Canvas(ROOM.width, 12);
  for (let x = 0; x < b.w; x++) {
    const y = Math.round(3 * Math.sin((x / b.w) * Math.PI * 3) ** 2);
    b.dot(x, y, C.line);
    if (x % 12 === 4) {
      const color = [C.red, C.yellow, C.invitee, C.mint][Math.floor(x / 12) % 4];
      b.rect(x, y + 1, 6, 2, color).rect(x + 1, y + 3, 4, 2, color).rect(x + 2, y + 5, 2, 2, color);
    }
  }
  return b;
}

function heart() {
  const rows = ['rr.rr', 'rwrrr', 'rrrrr', '.rrr.', '..r..'];
  return new Canvas(7, 7).rows(1, 1, rows, { r: C.red, w: C.paper }).outline(C.redDark);
}

function sparkle() {
  const rows = [
    '....y....', '....y....', '...yyy...', '..ywwwy..', 'yyywwwyyy', '..ywwwy..', '...yyy...', '....y....', '....y....',
  ];
  return new Canvas(9, 9).rows(0, 0, rows, { y: C.yellow, w: C.paper });
}

const DIGITS = [
  '###|#.#|#.#|#.#|###', '.#.|##.|.#.|.#.|###', '###|..#|###|#..|###', '###|..#|###|..#|###', '#.#|#.#|###|..#|..#',
  '###|#..|###|..#|###', '###|#..|###|#.#|###', '###|..#|..#|.#.|.#.', '###|#.#|###|#.#|###', '###|#.#|###|..#|###',
];

/** 달력 숫자. 앱이 tintColor로 색을 입힌다. */
const digit = (n) => new Canvas(3, 5).rows(0, 0, DIGITS[n].split('|'), { '#': '#FFFFFF' });

// ───────── 캐릭터 (계정 AC-33~36) ─────────

const HAIR_STYLES = ['short', 'part', 'curly', 'bob', 'long', 'pony'];

function person(style, role, happy = false) {
  const [body, bodyDark] = role === 'inviter' ? [C.inviter, C.inviterDark] : [C.invitee, C.inviteeDark];
  const h = C.hair;
  const d = C.hairDark;
  const b = new Canvas(30, 40);
  // 뒷머리
  if (style === 'long') {
    b.ellipse(14.5, 16, 12.4, 11.4, h).rect(3, 16, 24, 12, h).rect(3, 26, 4, 3, h).rect(23, 26, 4, 3, h);
    b.rect(4, 28, 3, 1, d).rect(23, 28, 3, 1, d).rect(3, 20, 1, 7, d).rect(26, 20, 1, 7, d);
  }
  if (style === 'bob') {
    b.ellipse(14.5, 15.5, 12.4, 11.4, h).rect(3, 15, 24, 8, h).rect(3, 22, 24, 2, d);
    b.rect(4, 24, 4, 1, d).rect(22, 24, 4, 1, d);
  }
  if (style === 'pony') {
    b.ellipse(26, 8, 3.4, 3.4, h).rect(26, 9, 4, 14, h).rect(27, 22, 2, 4, h).rect(29, 10, 1, 12, d).rect(27, 24, 2, 2, d);
  }
  // 다리와 신발
  b.rect(10, 33, 4, 4, C.jeans).rect(16, 33, 4, 4, C.jeans).rect(9, 37, 5, 2, C.paper).rect(16, 37, 5, 2, C.paper);
  b.rect(9, 38, 5, 1, C.gray).rect(16, 38, 5, 1, C.gray);
  // 후드티
  b.rect(9, 25, 12, 8, body).rect(8, 27, 14, 5, body).rect(9, 32, 12, 1, bodyDark);
  b.rect(6, 27, 3, 4, body).rect(21, 27, 3, 4, body).rect(8, 28, 1, 3, bodyDark).rect(21, 28, 1, 3, bodyDark);
  b.rect(6, 31, 3, 2, C.skin).rect(21, 31, 3, 2, C.skin);
  b.rect(12, 25, 6, 1, bodyDark).rect(13, 26, 1, 3, C.paper).rect(16, 26, 1, 3, C.paper).rect(12, 30, 6, 1, bodyDark);
  // 머리와 귀
  b.ellipse(14.5, 14.5, 11.4, 10.6, h).ellipse(14.5, 17, 9.6, 7.4, C.skin);
  if (style !== 'long' && style !== 'bob') {
    b.rect(3, 16, 2, 4, C.skin).rect(25, 16, 2, 4, C.skin).dot(4, 19, C.skinDark).dot(25, 19, C.skinDark);
  }
  // 앞머리
  if (style === 'short') {
    const bangs = ['hhhhhh.hhhh..hhhhh', 'hhhh....hh....hhhh', 'hh..............hh', 'h................h'];
    b.rect(6, 8, 18, 4, h).rows(6, 12, bangs, { h });
  }
  if (style === 'part') {
    const bangs = [
      'hhhhhhhhhhhh..hhhhhh', 'hhhhhhhhhh......hhhh', 'hhhhhhhh.........hhh',
      'hhhhh.............hh', 'hhh................h', 'hh.................h',
    ];
    b.rect(6, 7, 18, 3, h).rows(5, 10, bangs, { h }).stroke(17, 4, 18, 9, d);
  }
  if (style === 'curly') {
    const curls = [
      [5, 12, 3.4], [6, 7, 3.8], [11, 4, 3.8], [17, 4, 3.8], [22, 7, 3.8], [24, 12, 3.4], [9, 9, 3], [14.5, 8, 3.4], [20, 9, 3],
    ];
    curls.forEach(([x, y, r]) => b.ellipse(x, y, r, r, h));
    [[7, 8], [12, 5], [18, 6], [22, 9], [15, 9], [5, 13], [24, 13]].forEach(([x, y]) => b.rect(x, y, 2, 1, d));
  }
  if (style === 'bob') {
    b.rect(6, 7, 18, 6, h).rect(7, 13, 16, 1, d).rect(4, 13, 3, 10, h).rect(22, 13, 3, 10, h);
  }
  if (style === 'long') {
    const bangs = [
      'hhhhhhhhh..hhhhhhhhh', 'hhhhhhh......hhhhhhh', 'hhhhh..........hhhhh',
      'hhh..............hhh', 'hh................hh', 'hh................hh',
    ];
    b.rect(6, 7, 18, 3, h).rows(5, 10, bangs, { h });
    b.rect(3, 15, 3, 11, h).rect(23, 15, 3, 11, h).stroke(14, 4, 14, 8, d);
  }
  if (style === 'pony') {
    const bangs = [
      'hhhhhhhhhhhhhhhhhhh', 'hhhhhhhh..hhhhhhhhh', 'hhh..hh....hh...hhh', 'hh...............hh', 'h.................h',
    ];
    b.rect(6, 7, 18, 4, h).rows(5, 11, bangs, { h }).rect(24, 6, 2, 4, C.red);
  }
  // 머리 윤기
  if (style === 'curly') b.rect(10, 3, 2, 1, C.hairLight).rect(5, 6, 2, 1, C.hairLight).rect(16, 3, 2, 1, C.hairLight);
  else b.rect(8, 6, 4, 1, C.hairLight).rect(7, 7, 2, 1, C.hairLight);
  // 얼굴
  if (happy) {
    for (const x of [9, 18]) b.dot(x, 18, C.ink).dot(x + 1, 17, C.ink).dot(x + 2, 18, C.ink);
  } else {
    b.rect(10, 16, 2, 4, C.ink).rect(18, 16, 2, 4, C.ink).dot(10, 16, C.paper).dot(18, 16, C.paper);
  }
  b.rect(7, 20, 3, 2, C.blush).rect(20, 20, 3, 2, C.blush);
  b.dot(13, 20, C.ink).dot(14, 21, C.ink).dot(15, 21, C.ink).dot(16, 20, C.ink);
  return framed(b);
}

/** 아직 비어 있는 연인의 자리: 분홍으로 흐리게 */
function ghost() {
  return person('short', 'invitee', true).tint((r, g, b) => {
    const t = Math.max(0, Math.min(1, (r * 0.3 + g * 0.59 + b * 0.11 - 60) / 180));
    return [214 + 38 * t, 134 + 100 * t, 148 + 88 * t];
  });
}

// ───────── 저장 ─────────

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  let crc = 0xffffffff;
  for (const byte of body) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}

const folder = new URL('../assets/room/', import.meta.url);
mkdirSync(folder, { recursive: true });

/** 도트 한 칸을 cell px로 키워 저장한다. 앱이 줄여 그리므로 크게 만들어 두어야 가장자리가 또렷하다. */
function save(name, canvas, cell = 9) {
  const w = canvas.w * cell;
  const h = canvas.h * cell;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = (Math.floor(y / cell) * canvas.w + Math.floor(x / cell)) * 4;
      raw.set(canvas.data.subarray(from, from + 4), y * (w * 4 + 1) + 1 + x * 4);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = 6;
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const file = [signature, chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))];
  writeFileSync(new URL(`${name}.png`, folder), Buffer.concat(file));
}

// 바닥 선에서 창문까지, 러그와 탁자까지의 거리. 작은 화면은 사이를 좁힌다.
save('room', room({ window: 67, rug: 47, table: 16 }));
save('room-small', room({ window: 59, rug: 39, table: 9 }));
for (const height of [30, 32, 34]) save(`sign-${height}`, sign(height));
for (const [name, object] of Object.entries({ calendar: calendar(), clock: clock(), diary: diary() })) {
  save(name, object);
  save(`${name}-glow`, halo(object));
}
save('bunting', bunting());
save('cake', cake());
save('sparkle', sparkle());
save('heart', heart());
for (let n = 0; n < 10; n++) save(`digit-${n}`, digit(n));
for (const style of HAIR_STYLES) {
  for (const role of ['inviter', 'invitee']) {
    // 내 캐릭터 화면(P-08)에서 두 배로 크게 보인다
    save(`${style}-${role}`, person(style, role), 18);
    save(`${style}-${role}-happy`, person(style, role, true));
  }
}
save('ghost', ghost());
