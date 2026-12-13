#!/usr/bin/env node
// 명세 변경 없는 테스트 수정 검사 (PRD 원칙 4, CLAUDE.md 6장)
//
// 사용법: node check-test-changes.mjs <기준 ref> <비교 ref>
//   환경 변수 PR_LABELS: PR 라벨 이름을 쉼표로 이어 쓴 것 (CI가 넣는다)
//
// 기존 테스트 파일이 바뀌거나 지워지거나 이름이 바뀌었으면, 아래 둘 중 하나를 만족해야 통과한다.
// 1. 그 파일의 테스트 이름에 적힌 명세([schedule AC-3] → docs/specs/schedule.md)가 이 PR에서 함께 바뀌었다
// 2. 사람이 PR에 test-change-approved 라벨을 붙였다 (명세가 없는 [infra] 테스트 등)
// 새 테스트 파일을 추가하는 것은 막지 않는다.

import { git, isTestPath, readAt, specNamesIn } from './test-files.mjs';

export const APPROVAL_LABEL = 'test-change-approved';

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

const changedSpecs = new Set(
  entries
    .flatMap((e) => [e.oldPath, e.newPath])
    .map((p) => p.match(/^docs\/specs\/([\w-]+)\.md$/)?.[1])
    .filter(Boolean),
);

const KIND = { M: '수정', D: '삭제', R: '이름 변경', T: '종류 변경' };
const touchedTests = entries.filter((e) => KIND[e.status] && isTestPath(e.oldPath));

if (touchedTests.length === 0) {
  console.log('통과: 기존 테스트 파일을 바꾸지 않았습니다.');
  process.exit(0);
}

const unexplained = [];
for (const e of touchedTests) {
  const specs = new Set([
    ...specNamesIn(readAt(baseRef, e.oldPath) ?? ''),
    ...specNamesIn(readAt(headRef, e.newPath) ?? ''),
  ]);
  const missing = [...specs].filter((s) => !changedSpecs.has(s));
  const name = e.status === 'R' ? `${e.oldPath} → ${e.newPath}` : e.oldPath;
  if (specs.size > 0 && missing.length === 0) {
    console.log(`- ${KIND[e.status]}: ${name} (명세 ${[...specs].join(', ')} 함께 바뀜)`);
  } else {
    const reason =
      specs.size === 0
        ? '테스트 이름에 [명세파일 AC-번호] 표기가 없어서 연결된 명세가 없음'
        : `docs/specs/${missing.join('.md, docs/specs/')}.md 가 바뀌지 않음`;
    unexplained.push(`${KIND[e.status]}: ${name} — ${reason}`);
  }
}

if (unexplained.length === 0) {
  console.log('\n통과: 바뀐 테스트마다 해당 명세도 함께 바뀌었습니다.');
  process.exit(0);
}

console.log('\n명세 변경 없이 바뀐 기존 테스트:');
for (const u of unexplained) console.log(`- ${u}`);

if (approved) {
  console.log(`\n통과: 사람이 '${APPROVAL_LABEL}' 라벨로 승인했습니다.`);
  process.exit(0);
}
console.log(
  [
    '',
    '실패: 기존 테스트는 명세가 바뀔 때만 고칩니다(CLAUDE.md 6장).',
    '- 테스트가 실패해서 고쳤다면, 테스트를 되돌리고 구현을 고치세요.',
    '- 명세가 바뀐 것이라면, 사람이 docs/specs/의 해당 명세를 같은 PR에서 고칩니다.',
    `- 명세와 관계없는 수정이면, 사람이 확인한 뒤 PR에 '${APPROVAL_LABEL}' 라벨을 붙입니다.`,
  ].join('\n'),
);
process.exit(1);
