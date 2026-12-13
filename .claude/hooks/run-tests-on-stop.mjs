#!/usr/bin/env node
// 종료 시 테스트 훅 (Stop)
//
// AI가 작업을 끝내려 할 때, 백엔드나 앱 코드가 바뀌었으면 테스트를 직접 돌린다.
// 실패하면 AI가 멈추지 못하고 계속 고치게 한다(CLAUDE.md 5장 6~7번).
// - 바뀐 기준: origin/main과 갈라진 지점 이후의 변경 + 커밋 안 한 변경
// - 같은 상태로 이미 통과했으면 다시 돌리지 않는다(.claude/.state/)
// - 한 번 막은 뒤에도 실패하면 더 막지 않고 사람에게 알린다(무한 반복 방지)

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync, spawnSync } from 'node:child_process';

let input = {};
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8'));
} catch {}

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const stateDir = path.join(root, '.claude', '.state');

const git = (args) => {
  try {
    return execSync(`git ${args}`, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return '';
  }
};

const base = git('merge-base HEAD origin/main').trim() || git('rev-parse HEAD').trim();
if (!base) process.exit(0); // git 레포가 아니면 아무것도 하지 않는다

const changed = [
  ...git(`diff --name-only ${base}`).split('\n'),
  ...git('ls-files --others --exclude-standard').split('\n'),
].filter(Boolean);

// 검사 대상: 바뀐 파일이 있고, 프로젝트가 만들어져 있을 때만
const checks = [
  {
    name: '백엔드 테스트',
    dir: 'backend',
    ready: fs.existsSync(path.join(root, 'backend', 'gradlew')),
    commands: [['./gradlew', ['test', '--console=plain']]],
  },
  {
    name: '앱 타입 체크와 테스트',
    dir: 'app',
    ready: fs.existsSync(path.join(root, 'app', 'package.json')),
    commands: [
      ['npm', ['run', '--if-present', 'typecheck']],
      ['npm', ['run', '--if-present', 'test']],
    ],
  },
].filter((c) => c.ready && changed.some((f) => f.startsWith(`${c.dir}/`)));

if (checks.length === 0) process.exit(0);

// 지금 상태의 지문: 이 상태로 이미 통과했다면 다시 돌리지 않는다
const fingerprint = (dir) =>
  crypto
    .createHash('sha256')
    .update(git('rev-parse HEAD'))
    .update(git(`diff HEAD -- ${dir}`))
    .update(
      git(`ls-files --others --exclude-standard -- ${dir}`)
        .split('\n')
        .filter(Boolean)
        .map((f) => {
          try {
            return f + fs.readFileSync(path.join(root, f));
          } catch {
            return f;
          }
        })
        .join('\n'),
    )
    .digest('hex');

fs.mkdirSync(stateDir, { recursive: true });
const failures = [];

for (const check of checks) {
  const fp = fingerprint(check.dir);
  const passFile = path.join(stateDir, `${check.dir}.passed`);
  if (fs.existsSync(passFile) && fs.readFileSync(passFile, 'utf8') === fp) continue;

  let failedOutput = null;
  for (const [cmd, args] of check.commands) {
    const r = spawnSync(cmd, args, { cwd: path.join(root, check.dir), encoding: 'utf8' });
    if (r.status !== 0) {
      const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.trim().split('\n').slice(-40).join('\n');
      failedOutput = `$ ${cmd} ${args.join(' ')}\n${out}`;
      break;
    }
  }
  if (failedOutput) failures.push(`[${check.name} 실패]\n${failedOutput}`);
  else fs.writeFileSync(passFile, fp);
}

if (failures.length === 0) process.exit(0);

const report = failures.join('\n\n');
if (input.stop_hook_active) {
  // 이미 한 번 막았는데도 실패: 더 막지 않고 사람에게 알린다
  process.stdout.write(
    JSON.stringify({ systemMessage: `테스트가 아직 실패한 상태로 작업이 끝났습니다.\n${report}` }),
  );
  process.exit(0);
}

process.stdout.write(
  JSON.stringify({
    decision: 'block',
    reason:
      '바뀐 코드의 테스트가 실패했습니다. 기존 테스트를 고치지 말고 구현을 고쳐서 통과시킨 뒤 끝내세요. ' +
      '테스트가 틀렸다고 생각되면 고치지 말고 사람에게 이유를 설명하세요.\n\n' +
      report,
  }),
);
process.exit(0);
