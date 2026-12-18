#!/bin/bash
# 重新打包平板 APK（macOS）
# 双击运行即可，产物会复制到项目根目录：正贤学习-平板.apk
cd "$(dirname "$0")" || exit 1

export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME="$HOME/Library/Android/sdk"
GRADLE="$HOME/gradle-8.7/bin/gradle"

if [ ! -x "$JAVA_HOME/bin/java" ]; then
  echo "缺少 JDK 17：brew install openjdk@17"
  read -r -p "按回车键关闭…" _
  exit 1
fi
if [ ! -d "$ANDROID_HOME/platforms/android-34" ]; then
  echo "缺少 Android SDK（platforms;android-34 / build-tools;34.0.0）"
  echo "安装命令："
  echo "  sdkmanager --sdk_root=\$HOME/Library/Android/sdk \"platform-tools\" \"platforms;android-34\" \"build-tools;34.0.0\""
  read -r -p "按回车键关闭…" _
  exit 1
fi
if [ ! -x "$GRADLE" ]; then
  echo "缺少 Gradle 8.7：下载解压到 ~/gradle-8.7 即可"
  read -r -p "按回车键关闭…" _
  exit 1
fi

# 把最新离线包（dist-offline）同步进 APK 的 assets
DIST="$(cd .. && pwd)/dist-offline"
if [ ! -f "$DIST/index.html" ]; then
  echo "没找到离线包：$DIST"
  echo "先回项目根目录跑一遍：node scripts/build-offline.mjs"
  read -r -p "按回车键关闭…" _
  exit 1
fi
echo "同步离线包到 assets（约 130MB，稍等）…"
rm -rf app/src/main/assets
mkdir -p app/src/main/assets
cp -R "$DIST/." app/src/main/assets/

"$GRADLE" assembleRelease --no-daemon || {
  echo "构建失败，请把上面的报错发给我。"
  read -r -p "按回车键关闭…" _
  exit 1
}

cp app/build/outputs/apk/release/app-release.apk "../正贤学习-离线平板.apk"
echo
echo "已生成：$(cd .. && pwd)/正贤学习-离线平板.apk"
read -r -p "按回车键关闭…" _
