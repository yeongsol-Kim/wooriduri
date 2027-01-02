// 크림과 체리 테마(2027-01-01 사람 결정)의 도트 그림을 만든다: 체리 두 알, 벽, 화면 머리의 물건, 스플래시 그림.
// 실행: node scripts/make-theme.mjs (app/ 에서)
// 스토리보드: https://claude.ai/artifact/8aGbLXLYp7FMhD9fQiajr6
import { savePixels } from './png.mjs';

const CLEAR = null;
const WALL = '#F8E9D6';
const SHELF = '#EBD3BA';
const PAPER = '#FFFCF7';
const SHADE = '#F1DEC8';
const RED = { light: '#DB5A68', base: '#C94456', dark: '#A93247', shine: '#F4A9AE' };
const FACE = { line: '#4A1A24', left: '#E98A92', right: '#DD7480' };
const STEM = '#8A6A45';
const WOOD = '#C9A887';
const INK = '#4A332C';
const LEAF = ['...aaaa..', '.aaaaaaab', 'aabbbbbb.', '.aaaaaa..', '...aaa...'];

class Grid {
  constructor(w, h, color = CLEAR) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h * 4);
    if (color) this.rect(0, 0, w, h, color);
  }

  dot(x, y, color) {
    const X = Math.round(x);
    const Y = Math.round(y);
    if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) {
      const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
      this.data.set([...rgb, 255], (Y * this.w + X) * 4);
    }
    return this;
  }

  dots(points, color) {
    for (const [x, y] of points) this.dot(x, y, color);
    return this;
  }

  rect(x, y, w, h, color) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, color);
    return this;
  }

  circle(cx, cy, r, color) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) < r + 0.35) this.dot(cx + x, cy + y, color);
    return this;
  }

  rows(x, y, lines, colors) {
    lines.forEach((line, j) => [...line].forEach((key, i) => colors[key] && this.dot(x + i, y + j, colors[key])));
    return this;
  }

  curve(points, color) {
    for (let t = 0; t <= 1; t += 0.005) this.dot(...bezier(points, t), color);
    return this;
  }
}

function bezier([a, b, c, d], t) {
  const u = 1 - t;
  return [0, 1].map((i) => u ** 3 * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * d[i]);
}

/** 체리 한 알. 왼쪽 위에서 빛을 받는다. */
function cherryBall(g, cx, cy, r, squash, dimple) {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const inside = squash ? Math.hypot(x / r, y / (r * squash)) <= 1.02 : Math.hypot(x, y) < r + 0.35;
      if (!inside || (dimple && y < -r + 2 && Math.abs(x) < 2)) continue;
      const light = Math.hypot(x / r + 0.3, y / r + 0.35);
      g.dot(cx + x, cy + y, light < 0.5 ? RED.light : light < 1.02 ? RED.base : RED.dark);
    }
  }
}

/** 체리 두 알. mood는 보통, 못 불러왔을 때(sad), 기다릴 때(sleep)의 얼굴이다. */
function cherry(mood) {
  const g = new Grid(50, 52);
  const balls = [
    [12, 38],
    [35, 38],
  ];
  for (const [x, y] of balls) cherryBall(g, x, y, 11);
  g.curve([[27, 6], [23, 14], [14, 20], [12, 28]], STEM).curve([[27, 6], [28, 16], [34, 20], [35, 28]], STEM);
  g.dots([[28, 5], [27, 5], [28, 6]], STEM).rows(29, 3, LEAF, { a: '#8DB07F', b: '#6F9566' });
  for (const [x, y] of balls) {
    g.dots([[x - 5, y - 6], [x - 6, y - 5], [x - 6, y - 4]], RED.shine);
    if (mood === 'sleep') {
      for (const s of [-4, 3]) g.dots([[x + s - 1, y + 1], [x + s, y + 2], [x + s + 1, y + 2], [x + s + 2, y + 1]], FACE.line);
      g.dot(x, y + 4, FACE.line);
    } else {
      for (const s of [-3, 3]) g.dots([[x + s, y + 1], [x + s, y + 2]], FACE.line);
      const mouth = mood === 'sad' ? [[x - 1, y + 5], [x, y + 4], [x + 1, y + 5]] : [[x - 1, y + 3], [x, y + 4], [x + 1, y + 3]];
      g.dots(mouth, FACE.line);
    }
    g.dot(x - 5, y + 4, FACE.left).dot(x + 5, y + 4, FACE.right);
  }
  return g;
}

/** 벽에 비친 나뭇가지 그림자 한 줄기. */
function branch(g, points, count, length, side) {
  g.curve(points, SHADE);
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    const [x, y] = bezier(points, t);
    const [px, py] = bezier(points, Math.max(0, t - 0.02));
    const angle = Math.atan2(y - py, x - px) + (i === count ? 0 : (i % 2 ? 1 : -1) * side);
    const L = length * (1 - 0.25 * t);
    const W = L * 0.27;
    const cx = x + Math.cos(angle) * (L / 2 + 1);
    const cy = y + Math.sin(angle) * (L / 2 + 1);
    for (let j = -L; j <= L; j++) {
      for (let k = -L; k <= L; k++) {
        const X = Math.round(cx) + k;
        const Y = Math.round(cy) + j;
        const u = ((X - cx) * Math.cos(angle) + (Y - cy) * Math.sin(angle)) / (L / 2);
        const v = (-(X - cx) * Math.sin(angle) + (Y - cy) * Math.cos(angle)) / W;
        if (Math.abs(u) < 1 && Math.abs(v) < (1 - u * u) * (1 - 0.15 * u)) g.dot(X, Y, SHADE);
      }
    }
  }
}

/** 나뭇가지 그림자가 비친 벽과 탁자 위 체리 두 알(S-02, S-05). table은 탁자 선의 높이. */
function wall({ height, table, branches, stem }) {
  const g = new Grid(130, height, WALL);
  for (const args of branches) branch(g, ...args);
  g.rect(0, table, 130, 1, SHELF).rect(0, table + 1, 130, height - table - 1, PAPER);
  g.rect(24, table + 2, 59, 1, '#F4E6D6').rect(30, table + 1, 50, 1, '#EFDCC8').rect(30, table + 3, 50, 1, '#F8EEE2');
  const r = 11;
  const cy = table - r + 2;
  for (const cx of [54, 75]) {
    cherryBall(g, cx, cy, r, 0.96, true);
    g.dots([[cx - 4, cy - 5], [cx - 5, cy - 4], [cx - 5, cy - 3]], RED.shine);
    for (const s of [-3, 3]) g.dots([[cx + s, cy + 1], [cx + s, cy + 2]], FACE.line);
    g.dots([[cx - 1, cy + 3], [cx, cy + 4], [cx + 1, cy + 3]], FACE.line);
    g.dot(cx - 5, cy + 3, FACE.left).dot(cx + 5, cy + 3, FACE.right);
  }
  const { top, bend } = stem;
  g.curve([top, [top[0] - 4, bend[0]], [56, bend[1]], [54, cy - r + 2]], STEM);
  g.curve([top, [top[0], bend[0]], [76, bend[1]], [75, cy - r + 2]], STEM);
  g.dots([[top[0], top[1] - 1], [top[0] + 1, top[1] - 1], [top[0] + 1, top[1]]], STEM);
  return g.rows(top[0] + 2, top[1] - 3, LEAF, { a: '#8DB07F', b: '#6F9566' });
}

// ───────── 화면 머리의 선반에 놓는 물건 (T-02~T-05, S-07) ─────────

function calendar() {
  const g = new Grid(20, 20);
  g.rect(1, 2, 18, 17, WOOD).rect(2, 3, 16, 15, PAPER).rect(1, 2, 18, 5, RED.base).rect(1, 2, 18, 1, RED.light);
  g.rect(5, 0, 2, 4, STEM).rect(13, 0, 2, 4, STEM);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) g.rect(4 + i * 3, 9 + j * 3, 2, 2, i === 2 && j === 1 ? RED.base : SHELF);
  return g.rect(1, 19, 18, 1, '#B08C69');
}

function clock() {
  const g = new Grid(21, 22);
  g.rect(4, 19, 3, 3, STEM).rect(14, 19, 3, 3, STEM);
  g.circle(10, 10, 10, '#B08C69').circle(10, 10, 9, WOOD).circle(10, 10, 7, PAPER);
  g.dots([[10, 4], [16, 10], [10, 16], [4, 10]], WOOD);
  for (let i = 0; i < 5; i++) g.dot(10, 10 - i, INK);
  for (let i = 0; i < 4; i++) g.dot(10 + i, 10 + Math.floor(i / 2), RED.base);
  return g.dot(10, 10, INK);
}

function books() {
  const g = new Grid(26, 18);
  g.rect(0, 11, 26, 7, RED.dark).rect(0, 11, 26, 1, RED.base).rect(3, 13, 23, 3, '#FFF6E6').rect(3, 14, 23, 1, SHELF);
  g.rect(3, 4, 21, 7, '#7E9C72').rect(3, 4, 21, 1, '#8DB07F').rect(5, 6, 19, 3, '#FFF6E6').rect(5, 7, 19, 1, SHELF);
  return g.rect(17, 11, 2, 6, '#F2C14E').rows(7, 0, ['.a.a.', 'aaaaa', '.aaa.', '..a..'], { a: RED.base });
}

function note() {
  const g = new Grid(22, 21);
  g.rect(1, 2, 15, 19, WOOD).rect(2, 3, 13, 17, PAPER);
  for (let i = 0; i < 5; i++) g.rect(2 + i * 3, 0, 1, 4, STEM);
  for (let j = 0; j < 3; j++) g.rect(3, 7 + j * 4, 3, 3, j === 0 ? RED.base : SHELF).rect(8, 8 + j * 4, 6, 1, WOOD);
  for (let i = 0; i < 11; i++) {
    const x = 20 - Math.floor(i / 3);
    g.dot(x, 6 + i, '#F2C14E').dot(x + 1, 6 + i, '#E0A93A');
  }
  return g.dot(16, 17, INK).dot(17, 17, '#F4D9B8').dot(20, 5, FACE.left).dot(21, 5, FACE.left);
}

const save = (name, grid, cell = 9) => savePixels(new URL(`../assets/theme/${name}.png`, import.meta.url), grid, cell);

save('cherry', cherry());
save('cherry-sad', cherry('sad'));
save('cherry-sleep', cherry('sleep'));
save('wall', wall({
  height: 134,
  table: 120,
  branches: [
    [[[134, 34], [118, 36], [102, 42], [90, 55]], 7, 18, 0.85],
    [[[134, 68], [126, 70], [117, 77], [112, 89]], 5, 15, 0.85],
  ],
  stem: { top: [71, 74], bend: [84, 94] },
}));
// 글자를 쓰는 화면(S-02)은 벽이 낮다
save('wall-low', wall({
  height: 94,
  table: 80,
  branches: [
    [[[134, 12], [119, 13], [104, 18], [94, 30]], 7, 14, 0.85],
    [[[134, 44], [127, 45], [119, 51], [114, 61]], 5, 12, 0.85],
  ],
  stem: { top: [70, 45], bend: [52, 56] },
}));
save('calendar', calendar());
save('clock', clock());
save('books', books());
save('note', note());

// 기기 스플래시. 바탕색은 app.json의 expo-splash-screen backgroundColor(WALL과 같은 값)가 칠한다.
// 안드로이드가 정사각형 그림을 쓰므로 양옆을 한 칸씩 비운다. Splash.tsx의 체리와 같은 크기(도트 한 칸 3dp, 너비 156)로 보인다.
const splash = new Grid(52, 52);
const picture = cherry();
for (let y = 0; y < 52; y++) splash.data.set(picture.data.subarray(y * 50 * 4, (y + 1) * 50 * 4), (y * 52 + 1) * 4);
savePixels(new URL('../assets/splash-icon.png', import.meta.url), splash, 18);
