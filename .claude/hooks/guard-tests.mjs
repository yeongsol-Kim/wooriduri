#!/usr/bin/env node
// 테스트 보호 훅 (PreToolUse)
//
// 기존 테스트 파일을 고치거나 지우려 하면 사람에게 승인을 요청한다(개발 원칙 4).
// 새 테스트 파일을 만드는 것은 막지 않는다.
// 마지막 방어선은 CI의 "명세 변경 없는 테스트 수정 검사"다. 이 훅은 그 전에 사람이 알게 한다.

import fs from 'node:fs';
import path from 'node:path';

// 테스트 파일로 보는 경로
const TEST_PATTERNS = [
  /(^|\/)backend\/src\/test\//, // 백엔드 테스트
  /\.test\.(ts|tsx|js|jsx)$/, // 앱 단위 테스트
  /(^|\/)__tests__\//, // 앱 단위 테스트
  /(^|\/)\.maestro\//, // 앱 E2E 테스트
];

const isTestPath = (p) => TEST_PATTERNS.some((re) => re.test(p.replaceAll('\\', '/')));

// Bash에서 파일을 바꾸거나 지우는 명령
const MODIFYING_COMMAND =
  /(^|[\s;&|(])(rm|mv|cp|truncate|git\s+(rm|mv|checkout|restore|reset|apply)|sed\s+-i|perl\s+-[a-z]*i)\b|>{1,2}|\btee\b/;
const TEST_PATH_IN_COMMAND = /backend\/src\/test|\.test\.(ts|tsx|js|jsx)|__tests__|\.maestro/;

function ask(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: reason,
      },
    }),
  );
  process.exit(0);
}

let input;
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8'));
} catch {
  process.exit(0); // 입력을 못 읽으면 막지 않는다. 마지막 방어선은 CI다
}

const tool = input.tool_name;
const args = input.tool_input ?? {};
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
  const target = args.file_path || args.notebook_path;
  if (!target) process.exit(0);
  const abs = path.isAbsolute(target) ? target : path.join(projectDir, target);
  const rel = path.relative(projectDir, abs);
  if (isTestPath(rel) && fs.existsSync(abs)) {
    ask(
      `기존 테스트 파일(${rel})을 고치려고 합니다. ` +
        '테스트가 실패하면 구현을 고치는 것이 원칙입니다(CLAUDE.md 6장). ' +
        '테스트가 틀렸다면 그 이유를 사람에게 설명하고 승인을 받으세요.',
    );
  }
}

if (tool === 'Bash') {
  const cmd = String(args.command ?? '');
  if (TEST_PATH_IN_COMMAND.test(cmd) && MODIFYING_COMMAND.test(cmd)) {
    ask(
      '테스트 파일을 바꾸거나 지울 수 있는 명령입니다. ' +
        '기존 테스트 수정은 사람의 승인이 필요합니다(CLAUDE.md 6장).',
    );
  }
}

process.exit(0);
