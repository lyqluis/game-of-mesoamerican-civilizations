#!/usr/bin/env bash
set -euo pipefail

SOURCE_BRANCH="${SOURCE_BRANCH:-dev}"
TARGET_BRANCH="${TARGET_BRANCH:-main}"

cd "$(git rev-parse --show-toplevel)"

for branch in "$SOURCE_BRANCH" "$TARGET_BRANCH"; do
  if ! git show-ref --verify --quiet "refs/heads/$branch"; then
    echo "缺少分支: $branch" >&2
    exit 1
  fi
done

if [ -n "$(git status --porcelain)" ]; then
  echo "工作区不干净，请先提交或 stash" >&2
  exit 1
fi

if [ -n "$(git log "$TARGET_BRANCH" --oneline -- docs)" ]; then
  echo "$TARGET_BRANCH 历史中已包含 docs/，请先重建 main" >&2
  exit 1
fi

git switch "$TARGET_BRANCH"
git read-tree -u --reset "$SOURCE_BRANCH"
git rm -r --ignore-unmatch --cached docs >/dev/null
rm -rf docs

if [ -n "$(git ls-files docs)" ]; then
  echo "docs/ 仍未从索引移除" >&2
  exit 1
fi

if git diff --cached --quiet; then
  echo "没有需要同步的非 docs 变更"
  exit 0
fi

git commit -m "release: sync $SOURCE_BRANCH $(git rev-parse --short "$SOURCE_BRANCH")"

echo
echo "同步完成。推送前确认："
echo "  git log $TARGET_BRANCH --oneline -- docs"
echo "  git rev-list --objects $TARGET_BRANCH | grep -F 'docs/'"
echo "然后执行：git push origin $TARGET_BRANCH"
