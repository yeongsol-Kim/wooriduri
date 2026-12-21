#!/usr/bin/env node
// 명세 변경 없는 테스트 수정 검사 (PRD 원칙 4, CLAUDE.md 6장)
//
// 사용법: node check-test-changes.mjs <기준 ref> <비교 ref>
//   환경 변수 PR_LABELS: PR 라벨 이름을 쉼표로 이어 쓴 것 (CI가 넣는다)
//
// 기존 테스트를 AC 번호 단위로 본다(6일차 회귀 실험에서 명세 파일 단위로는 빈틈이 있었다).
// - 테스트 하나(@DisplayName이 붙은 메서드)가 바뀌거나 없어졌으면,
//   그 이름의 AC([schedule AC-10] → docs/specs/schedule.md의 **AC-10** 문단)가 이 PR에서 함께 바뀌어야 한다.
// - 테스트 메서드 밖의 공통 코드(import, 도우미 메서드, 필드)는 줄을 더하기만 할 수 있다.
//   있던 줄을 고치거나 지우면 모든 테스트에 영향을 줄 수 있으므로 사람의 승인이 필요하다.
// - 메서드로 나눌 수 없는 테스트 파일(앱 테스트 등)은 파일 하나를 테스트 하나로 본다.
// - 사람이 PR에 test-change-approved 라벨을 붙이면 통과한다 (명세가 없는 [infra] 테스트 등).
// 새 테스트(새 파일, 기존 파일의 새 메서드)를 더하는 것은 막지 않는다.

import { git, isTestPath, readAt, SPEC_NAMES } from './test-files.mjs';

export const APPROVAL_LABEL = 'test-change-approved';

// "[schedule AC-10]", "[schedule AC-9-3]" → "schedule AC-10", "schedule AC-9-3"
const AC_REF = new RegExp(`\\[(${SPEC_NAMES.join('|')}) AC-([0-9]+(?:-[0-9]+)*)\\]`, 'g');
const acRefsIn = (text) =>
  [...new Set([...String(text).matchAll(AC_REF)].map((m) => `${m[1]} AC-${m[2]}`))];

// 명세 파일을 AC 문단으로 나눈다. 문단은 "**AC-n ...**" 줄에서 시작해 다음 AC 줄이나 제목(#) 앞에서 끝난다
function acBlocks(specText) {
  const blocks = new Map();
  let current = null;
  for (const line of String(specText ?? '').split('\n')) {
    const start = line.match(/^\*\*AC-([0-9]+(?:-[0-9]+)*)\b/);
    if (start) {
      current = start[1];
      blocks.set(current, []);
    } else if (/^#/.test(line)) {
      current = null;
    }
    if (current) blocks.get(current).push(line.trimEnd());
  }
  return new Map([...blocks].map(([id, lines]) => [id, lines.join('\n').trim()]));
}

// Java 코드에서 문자열, 문자, 주석을 건너뛰며 중괄호 짝을 찾는다
function matchingBrace(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (src.startsWith('//', i)) {
      i = src.indexOf('\n', i);
      if (i < 0) return -1;
    } else if (src.startsWith('/*', i)) {
      i = src.indexOf('*/', i + 2) + 1;
      if (i <= 0) return -1;
    } else if (src.startsWith('"""', i)) {
      i = src.indexOf('"""', i + 3) + 2;
      if (i <= 1) return -1;
    } else if (c === '"' || c === "'") {
      for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++;
    } else if (c === '{') {
      depth++;
    } else if (c === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

// 테스트 파일을 테스트 단위로 나눈다. 반환: { units: Map(이름 → 본문), shared: 공통 코드 줄 }
// 단위는 @DisplayName이 붙은 메서드다(위쪽 애너테이션부터 메서드 끝 중괄호까지).
// 클래스에 붙은 @DisplayName처럼 메서드가 아닌 것은 공통 코드로 남는다.
function splitTests(file, text) {
  const src = String(text ?? '');
  if (!file.endsWith('.java')) {
    return { units: new Map(src ? [[file, src]] : []), shared: [], whole: true };
  }
  const units = new Map();
  const ranges = [];
  const re = /@DisplayName\(\s*"((?:[^"\\]|\\.)*)"\s*\)/g;
  for (const m of src.matchAll(re)) {
    // 애너테이션 다음의 첫 { 또는 ; 를 본다. ; 가 먼저면 메서드가 아니다(추상 메서드 등)
    const after = src.slice(m.index + m[0].length);
    const brace = after.search(/[{;]/);
    if (brace < 0 || after[brace] !== '{') continue;
    if (/\b(class|interface|enum|record)\b/.test(after.slice(0, brace))) continue; // 클래스 이름표
    const open = m.index + m[0].length + brace;
    const close = matchingBrace(src, open);
    if (close < 0) continue;
    // 위쪽으로 붙은 애너테이션 줄(@Test 등)까지 단위에 넣는다
    let start = src.lastIndexOf('\n', m.index) + 1;
    for (;;) {
      const prevEnd = start - 1;
      if (prevEnd <= 0) break;
      const prevStart = src.lastIndexOf('\n', prevEnd - 1) + 1;
      if (!/^\s*@/.test(src.slice(prevStart, prevEnd))) break;
      start = prevStart;
    }
    const end = close + 1;
    if (ranges.some(([s, e]) => start < e && s < end)) continue; // 겹치면 바깥 단위만 쓴다
    ranges.push([start, end]);
    units.set(m[1], src.slice(start, end));
  }
  ranges.sort((a, b) => a[0] - b[0]);
  let rest = '';
  let at = 0;
  for (const [s, e] of ranges) {
    rest += src.slice(at, s);
    at = e;
  }
  rest += src.slice(at);
  // 주석 줄은 빼고, 목록에 항목을 더할 때 생기는 끝 쉼표 차이는 무시한다
  const shared = rest
    .split('\n')
    .map((l) => l.trim().replace(/,$/, ''))
    .filter((l) => l && !/^(\/\/|\/\*|\*)/.test(l));
  return { units, shared, whole: false };
}

// before의 줄이 after에 같은 순서로 모두 있으면 줄을 더하기만 한 것이다
const onlyAdded = (before, after) => {
  let j = 0;
  for (const line of after) if (j < before.length && line === before[j]) j++;
  return j === before.length;
};

function main() {
  const [baseRef, headRef] = process.argv.slice(2);
  if (!baseRef || !headRef) {
    console.error('사용법: node check-test-changes.mjs <기준 ref> <비교 ref>');
    process.exit(2);
  }
  const labels = (process.env.PR_LABELS ?? '')
    .split(',')
    .map((l) => l.trim())
    .filter(Boolean);
  const approved = labels.includes(APPROVAL_LABEL);

  // git diff --name-status: "M\tpath", "D\tpath", "R087\told\tnew"
  const entries = git('diff', '--name-status', '-M', baseRef, headRef)
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [status, ...paths] = line.split('\t');
      return { status: status[0], oldPath: paths[0], newPath: paths.at(-1) };
    });

  const KIND = { M: '수정', D: '삭제', R: '이름 변경', T: '종류 변경' };
  const touchedTests = entries.filter((e) => KIND[e.status] && isTestPath(e.oldPath));

  if (touchedTests.length === 0) {
    console.log('통과: 기존 테스트 파일을 바꾸지 않았습니다.');
    process.exit(0);
  }

  // 이 PR에서 바뀐 AC (문단이 달라졌거나, 새로 생겼거나, 없어졌다)
  const changedAcs = new Set();
  for (const spec of SPEC_NAMES) {
    const file = `docs/specs/${spec}.md`;
    const before = acBlocks(readAt(baseRef, file));
    const after = acBlocks(readAt(headRef, file));
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      if (before.get(id) !== after.get(id)) changedAcs.add(`${spec} AC-${id}`);
    }
  }
  console.log(`이 PR에서 바뀐 AC: ${changedAcs.size ? [...changedAcs].join(', ') : '없음'}\n`);

  const passed = [];
  const unexplained = [];
  for (const e of touchedTests) {
    const fileName = e.status === 'R' ? `${e.oldPath} → ${e.newPath}` : e.oldPath;
    const before = splitTests(e.oldPath, readAt(baseRef, e.oldPath));
    const after = splitTests(e.newPath, e.status === 'D' ? null : readAt(headRef, e.newPath));

    for (const [name, body] of before.units) {
      const now = after.units.get(name);
      if (now === body) continue;
      const kind = now === undefined ? '없어짐' : '바뀜';
      const label = before.whole ? `파일 ${fileName}` : `${fileName} 의 "${name}"`;
      const acs = acRefsIn(before.whole ? `${body}\n${now ?? ''}` : name);
      const missing = acs.filter((ac) => !changedAcs.has(ac));
      if (acs.length > 0 && missing.length === 0) {
        passed.push(`${kind}: ${label} (${acs.join(', ')} 함께 바뀜)`);
      } else if (acs.length === 0) {
        unexplained.push(`${kind}: ${label} — 이름에 [명세파일 AC-번호] 표기가 없어서 연결된 AC가 없음`);
      } else {
        unexplained.push(`${kind}: ${label} — ${missing.join(', ')} 가 이 PR에서 바뀌지 않음`);
      }
    }
    if (!onlyAdded(before.shared, after.shared)) {
      unexplained.push(
        `공통 코드 수정: ${fileName} — 테스트 메서드 밖의 줄(import, 도우미, 필드)을 고치거나 지움. 모든 테스트에 영향을 줄 수 있음`,
      );
    }
  }

  for (const p of passed) console.log(`- ${p}`);

  if (unexplained.length === 0) {
    console.log(
      passed.length > 0
        ? '\n통과: 바뀐 기존 테스트마다 해당 AC도 함께 바뀌었습니다.'
        : '\n통과: 기존 테스트는 그대로이고, 새 테스트나 줄만 더해졌습니다.',
    );
    process.exit(0);
  }

  console.log('\nAC 변경 없이 바뀐 기존 테스트:');
  for (const u of unexplained) console.log(`- ${u}`);

  if (approved) {
    console.log(`\n통과: 사람이 '${APPROVAL_LABEL}' 라벨로 승인했습니다.`);
    process.exit(0);
  }
  console.log(
    [
      '',
      '실패: 기존 테스트는 그 테스트의 AC가 바뀔 때만 고칩니다(CLAUDE.md 6장).',
      '- 테스트가 실패해서 고쳤다면, 테스트를 되돌리고 구현을 고치세요.',
      '- AC가 바뀐 것이라면, 사람이 docs/specs/의 해당 AC 문단을 같은 PR에서 고칩니다.',
      `- AC와 관계없는 수정이면(공통 코드 정리 등), 사람이 확인한 뒤 PR에 '${APPROVAL_LABEL}' 라벨을 붙입니다.`,
    ].join('\n'),
  );
  process.exit(1);
}

main();
