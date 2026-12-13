#!/usr/bin/env node
// 테스트 개수 감소 검사
//
// 사용법: node count-tests.mjs <기준 ref> <비교 ref>   예) node count-tests.mjs origin/main HEAD
//
// 두 시점의 테스트 코드에서 테스트 수를 센다(테스트를 실행하지 않는다).
// - 백엔드: @Test, @ParameterizedTest, @RepeatedTest, @TestFactory, @TestTemplate 이 붙은 메서드
// - 앱: it(), test()
// - E2E: .maestro/ 아래 yaml 파일 하나가 테스트 하나
// @Disabled 계열이 붙었거나(클래스에 붙은 것 포함), it.skip / xit / describe.skip 안에 있으면 "건너뜀"으로 센다.
//
// 실패 조건 (영역마다)
// - 실행되는 테스트 수가 줄었다
// - 건너뛰는 테스트 수가 늘었다 (CLAUDE.md 6장: 테스트를 건너뛰게 하지 않는다)

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isTestPath, listFiles, readAt } from './test-files.mjs';

const JAVA_TEST_ANNOTATIONS = new Set(['Test', 'ParameterizedTest', 'RepeatedTest', 'TestFactory', 'TestTemplate']);

// 문자열과 주석을 지워서 그 안의 @, 괄호, 중괄호를 코드로 읽지 않게 한다
function stripStringsAndComments(src) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const two = src.slice(i, i + 2);
    const three = src.slice(i, i + 3);
    if (two === '//') {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (two === '/*') {
      const end = src.indexOf('*/', i + 2);
      i = end === -1 ? src.length : end + 2;
    } else if (three === '"""') {
      const end = src.indexOf('"""', i + 3);
      i = end === -1 ? src.length : end + 3;
      out += '""';
    } else if (src[i] === '"' || src[i] === "'" || src[i] === '`') {
      const quote = src[i++];
      while (i < src.length && src[i] !== quote && src[i] !== '\n') i += src[i] === '\\' ? 2 : 1;
      i++;
      out += quote + quote;
    } else {
      out += src[i++];
    }
  }
  return out;
}

export function countJava(source) {
  const code = stripStringsAndComments(source);
  let active = 0;
  let disabled = 0;
  let depth = 0;
  let pending = []; // 아직 대상을 못 만난 애너테이션 이름
  let declStart = 0; // 마지막 애너테이션 뒤부터 대상 선언이 시작된다
  const disabledScopes = []; // @Disabled 클래스 본문의 깊이

  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch === '@' && /[A-Za-z_]/.test(code[i + 1] ?? '')) {
      let j = i + 1;
      while (j < code.length && /[\w.]/.test(code[j])) j++;
      const name = code.slice(i + 1, j).split('.').pop();
      let k = j;
      while (k < code.length && /\s/.test(code[k])) k++;
      if (code[k] === '(') {
        let parens = 0;
        for (; k < code.length; k++) {
          if (code[k] === '(') parens++;
          else if (code[k] === ')' && --parens === 0) break;
        }
        j = k + 1;
      }
      if (name !== 'interface') pending.push(name);
      declStart = j;
      i = j - 1;
    } else if (ch === '{' || ch === ';') {
      const decl = code.slice(declStart, i);
      const isType = /\b(class|interface|enum|record)\b/.test(decl);
      const isDisabled = pending.some((n) => n.startsWith('Disabled'));
      if (pending.length > 0 && !isType && pending.some((n) => JAVA_TEST_ANNOTATIONS.has(n))) {
        if (isDisabled || disabledScopes.length > 0) disabled++;
        else active++;
      }
      if (ch === '{') {
        depth++;
        if (isType && isDisabled) disabledScopes.push(depth);
      }
      pending = [];
      declStart = i + 1;
    } else if (ch === '}') {
      if (disabledScopes.at(-1) === depth) disabledScopes.pop();
      depth--;
      pending = [];
      declStart = i + 1;
    }
  }
  return { active, disabled };
}

export function countJs(source) {
  const code = stripStringsAndComments(source);

  // describe.skip(...) / xdescribe(...) 안쪽 범위
  const skippedRanges = [];
  for (const m of code.matchAll(/\b(?:describe\.skip|xdescribe)\s*\(/g)) {
    let parens = 0;
    let end = m.index;
    for (let k = m.index + m[0].length - 1; k < code.length; k++) {
      if (code[k] === '(') parens++;
      else if (code[k] === ')' && --parens === 0) {
        end = k;
        break;
      }
    }
    skippedRanges.push([m.index, end]);
  }
  const inSkipped = (idx) => skippedRanges.some(([s, e]) => idx > s && idx < e);

  let active = 0;
  let disabled = 0;
  for (const m of code.matchAll(/(?<![\w.$])(x?)(it|test)\b(\.\w+)?/g)) {
    const [, x, , modifier] = m;
    const after = code.slice(m.index + m[0].length);
    // 호출이어야 한다: it(  it.skip(  it.each(...)(  test.concurrent(
    if (!/^\s*\(/.test(after)) continue;
    if (x || modifier === '.skip' || modifier === '.todo' || inSkipped(m.index)) disabled++;
    else active++;
  }
  return { active, disabled };
}

function countAt(ref) {
  const result = {
    backend: { active: 0, disabled: 0 },
    app: { active: 0, disabled: 0 },
    e2e: { active: 0, disabled: 0 },
  };
  for (const file of listFiles(ref)) {
    if (!isTestPath(file)) continue;
    let area;
    let counted;
    if (/(^|\/)\.maestro\/.*\.ya?ml$/.test(file)) {
      area = 'e2e';
      counted = { active: 1, disabled: 0 };
    } else if (file.startsWith('backend/src/test/') && file.endsWith('.java')) {
      area = 'backend';
      counted = countJava(readAt(ref, file) ?? '');
    } else if (/\.(ts|tsx|js|jsx)$/.test(file) && !file.startsWith('backend/')) {
      area = 'app';
      counted = countJs(readAt(ref, file) ?? '');
    } else {
      continue;
    }
    result[area].active += counted.active;
    result[area].disabled += counted.disabled;
  }
  return result;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const [baseRef, headRef] = process.argv.slice(2);
  if (!baseRef || !headRef) {
    console.error('사용법: node count-tests.mjs <기준 ref> <비교 ref>');
    process.exit(2);
  }

  const base = countAt(baseRef);
  const head = countAt(headRef);
  const labels = { backend: '백엔드', app: '앱', e2e: 'E2E' };
  const failures = [];

  console.log(`테스트 수 (${baseRef} → ${headRef})`);
  console.log('| 영역 | 실행 | 건너뜀 |');
  console.log('| --- | --- | --- |');
  for (const area of Object.keys(labels)) {
    const b = base[area];
    const h = head[area];
    console.log(`| ${labels[area]} | ${b.active} → ${h.active} | ${b.disabled} → ${h.disabled} |`);
    if (h.active < b.active) failures.push(`${labels[area]} 테스트가 ${b.active}개에서 ${h.active}개로 줄었습니다.`);
    if (h.disabled > b.disabled)
      failures.push(`${labels[area]}에서 건너뛰는 테스트가 ${b.disabled}개에서 ${h.disabled}개로 늘었습니다.`);
  }

  if (failures.length > 0) {
    console.log('\n실패:');
    for (const f of failures) console.log(`- ${f}`);
    console.log('테스트를 지우거나 건너뛰게 하지 않습니다(CLAUDE.md 6장). 실패하는 테스트는 구현을 고쳐 통과시키세요.');
    process.exit(1);
  }
  console.log('\n통과: 테스트 수가 줄지 않았고, 건너뛰는 테스트도 늘지 않았습니다.');
}
