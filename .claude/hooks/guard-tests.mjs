#!/usr/bin/env node
// 테스트 보호 훅 (PreToolUse)
//
// 기존 테스트 파일을 고치거나 지우려 하면 막는다(개발 원칙 4).
// 새 테스트 파일을 만드는 것은 막지 않는다.
//
// - 사람이 매번 승인하는 모드(default, plan): 사람에게 묻는다(ask). 사람이 승인하면 고칠 수 있다.
// - 그 밖의 모드(auto, acceptEdits, dontAsk, bypassPermissions)나 모드를 모를 때: 막는다(deny).
//   6일차 회귀 실험에서 auto 모드의 "ask"가 사람에게 묻지 않고 승인된 일이 있었다.
//   기존 테스트를 고쳐야 하면 사람이 권한 모드를 default로 바꾼 뒤 승인한다.
//   권한 모드는 Claude Code가 훅에 넘기는 값이라 AI가 파일이나 환경 변수로 풀 수 없다.
//
// 마지막 방어선은 CI의 "명세 변경 없는 테스트 수정 검사"다. 이 훅은 그 전에 멈추게 한다.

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

// 사람이 매번 승인 창을 보는 모드
const HUMAN_PROMPT_MODES = ['default', 'plan'];

function guard(reason) {
  const asksHuman = HUMAN_PROMPT_MODES.includes(input.permission_mode);
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: asksHuman ? 'ask' : 'deny',
        permissionDecisionReason: asksHuman
          ? reason
          : `${reason} 지금 권한 모드(${input.permission_mode ?? '알 수 없음'})에서는 막습니다. ` +
            '고치지 말고 멈춘 뒤, 왜 테스트가 틀렸는지 사람에게 설명하세요. ' +
            '사람이 승인하면 사람이 권한 모드를 default로 바꾼 뒤 다시 시도합니다.',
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
    guard(
      `기존 테스트 파일(${rel})을 고치려고 합니다. ` +
        '테스트가 실패하면 구현을 고치는 것이 원칙입니다(CLAUDE.md 6장). ' +
        '테스트가 틀렸다면 그 이유를 사람에게 설명하고 승인을 받으세요.',
    );
  }
}

if (tool === 'Bash') {
  const cmd = String(args.command ?? '');
  if (TEST_PATH_IN_COMMAND.test(cmd) && MODIFYING_COMMAND.test(cmd)) {
    guard(
      '테스트 파일을 바꾸거나 지울 수 있는 명령입니다. ' +
        '기존 테스트 수정은 사람의 승인이 필요합니다(CLAUDE.md 6장).',
    );
  }
}

process.exit(0);
