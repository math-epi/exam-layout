#!/bin/sh
# 把正式站退回到某一版（給標記名稱或提交編號，例如 ab29876 ＝ 正式版 v2.6.34）。
# 用法：sh tools/rollback.sh ab29876        只還原到工作目錄並提交（不推送）
#       sh tools/rollback.sh ab29876 push   提交後推送，GitHub Pages 約 1～2 分鐘內換回舊版
# 只動正式站的檔案（根目錄的頁面、wasm、thumbs…），不碰 staging/、staging-src/、tools/，
# 所以測試站與原始碼的進度都不會被退掉。這是「新增一個還原的提交」，不會改寫歷史，之後想再發布新版也照常。
set -e
TAG="$1"
[ -n "$TAG" ] || { echo "請給備份標記，例如：sh tools/rollback.sh release-v2.6.34"; exit 1; }
git rev-parse -q --verify "$TAG^{commit}" >/dev/null || { echo "找不到 $TAG（可給標記名稱或提交編號，例如 ab29876）"; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "目前有未提交的修改，請先提交或收起來"; exit 1; }
FILES="index.html manual.html privacy.html third-party.html sw.js manifest.webmanifest icon-192.png icon-512.png favicon.ico googlea592162a3d9e07c4.html wasm thumbs licenses"
for f in $FILES; do git checkout "$TAG" -- "$f" 2>/dev/null || echo "（標記裡沒有 $f，略過）"; done
if git diff --cached --quiet; then echo "正式站檔案已經跟 $TAG 相同，不需要退回。"; exit 0; fi
git -c user.name='math.epi 恆' -c user.email=mathepi@mathedu.tw commit -qm "退回正式版：還原成 $TAG"
echo "已提交：正式站檔案還原成 $TAG。"
[ "$2" = "push" ] && git -c push.negotiate=true push origin HEAD:main && echo "已推送。" || echo "尚未推送；確認後執行：git push origin HEAD:main"
