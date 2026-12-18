#!/bin/bash
# 正贤学习平台 · 网页版启动器（macOS 双击运行）
cd "$(dirname "$0")" || exit 1

export PORT="${PORT:-7788}"
export STUDY_USER_DATA="$PWD/data"
export STUDY_RESOURCES="$PWD/resources"
export STUDY_WEB_ROOT="$PWD/dist-web"

echo "============================================================"
echo "  正贤学习平台 网页版"
echo "  启动后请不要关闭本窗口；关闭窗口即停止服务。"
echo "============================================================"
echo

if ! command -v node >/dev/null 2>&1; then
  echo "没有找到 Node.js。请先安装 Node.js 18 以上版本：https://nodejs.org"
  echo
  read -r -p "按回车键关闭窗口…" _
  exit 1
fi

if [ ! -f "$PWD/out-web/server.cjs" ]; then
  echo "还没有构建过网页版，正在构建（第一次约需 1 分钟）…"
  node "$PWD/scripts/build-web.mjs" || {
    echo "构建失败，请把上面的报错发给我。"
    read -r -p "按回车键关闭窗口…" _
    exit 1
  }
fi

# 平板要能录音（跟读评分）就得走 https；证书缺了或换了网络会自动重签
node "$PWD/scripts/make-cert.mjs" || echo "证书生成失败：只提供 http，平板将无法使用跟读评分"

node "$PWD/out-web/server.cjs"

echo
read -r -p "服务已停止，按回车键关闭窗口…" _
