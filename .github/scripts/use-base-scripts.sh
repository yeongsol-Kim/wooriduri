#!/usr/bin/env bash
# 테스트 보호 검사는 PR 쪽이 아니라 기준 브랜치(main)에 있는 검사 스크립트로 돌린다.
# PR 안에서 검사 스크립트를 느슨하게 고쳐도 그 PR의 검사에는 쓰이지 않는다.
# 스크립트를 바꾼 내용은 사람이 리뷰하고 머지한 뒤부터 적용된다.
#
# 필요한 환경 변수: BASE_SHA(기준 커밋), GUARD_DIR(스크립트를 꺼낼 폴더)
set -euo pipefail

FILES=(.github/scripts/test-files.mjs .github/scripts/count-tests.mjs .github/scripts/check-test-changes.mjs)
mkdir -p "$GUARD_DIR"

for f in "${FILES[@]}"; do
  if ! git cat-file -e "$BASE_SHA:$f" 2>/dev/null; then
    # 검사를 처음 도입하는 PR: 기준 브랜치에 스크립트가 아직 없다
    echo "::warning::기준 브랜치에 $f 가 없어 이 PR의 검사 스크립트를 씁니다(검사를 처음 들여오는 PR)."
    cp -R .github "$GUARD_DIR/"
    exit 0
  fi
done

git archive "$BASE_SHA" "${FILES[@]}" | tar -x -C "$GUARD_DIR"
echo "기준 브랜치(${BASE_SHA:0:7})의 검사 스크립트를 씁니다."
