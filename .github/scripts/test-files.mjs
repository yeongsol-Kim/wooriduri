// CI 테스트 검사(개수 감소, 명세 없는 수정)가 함께 쓰는 도구
//
// 테스트 파일로 보는 경로는 .claude/hooks/guard-tests.mjs의 TEST_PATTERNS와 같아야 한다.
// 한쪽을 바꾸면 다른 쪽도 바꾼다.

import { execFileSync } from 'node:child_process';

export const TEST_PATTERNS = [
  /(^|\/)backend\/src\/test\//, // 백엔드 테스트
  /\.test\.(ts|tsx|js|jsx)$/, // 앱 단위 테스트
  /(^|\/)__tests__\//, // 앱 단위 테스트
  /(^|\/)\.maestro\//, // 앱 E2E 테스트
];

export const isTestPath = (p) => TEST_PATTERNS.some((re) => re.test(p));

// 명세 파일 이름 (CLAUDE.md 7장)
export const SPEC_NAMES = ['account-couple', 'schedule', 'free-time', 'dday', 'feed', 'todo'];

// 테스트 이름의 "[schedule AC-3]" 표기에서 명세 파일 이름을 꺼낸다
const AC_TAG = new RegExp(`\\[(${SPEC_NAMES.join('|')}) AC-[0-9]`, 'g');
export const specNamesIn = (text) => new Set([...String(text).matchAll(AC_TAG)].map((m) => m[1]));

export const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

export const listFiles = (ref) => git('ls-tree', '-r', '--name-only', ref).split('\n').filter(Boolean);

export const readAt = (ref, file) => {
  try {
    return git('show', `${ref}:${file}`);
  } catch {
    return null; // 그 시점에 파일이 없다
  }
};
