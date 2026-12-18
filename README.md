<p align="center">
  <img src="docs/images/首页-童趣.jpg" alt="正贤学习平台 · 安卓平板版" width="100%" />
</p>

<h1 align="center">正贤学习平台 · 安卓平板离线版</h1>

<p align="center">
  小学 1–6 年级 · 语文 / 数学 / 英语 · 完全离线<br />
  练习 · 考试 · 错题本 · 线下组卷打印 · 英语跟读评分 · 熊猫奖励
</p>

<p align="center">
  Android 7.0+ 平板 APK ｜ Vue 3.5 + TypeScript ｜ 题库 74115 题 ｜ MIT
</p>

---

## 这是什么

这是对 [132465798a/zx-study](https://github.com/132465798a/zx-study)（Windows / Electron 桌面版）的**安卓平板移植与体验升级版**。

原版是"一台电脑 + 鼠标键盘"的桌面软件；这个分支把它改成了**平板上一块屏就能用完的离线 App**：不联网、不用电脑、不用账号服务器，题库、英语发音库和语音识别模型全部打包在 APK 里。

主要新增内容：

- **完全离线 APK**：题库 74115 题、1748 个英文单词发音、sherpa-onnx 语音识别模型全部内置，飞行模式可正常做题、听发音、跟读评分。
- **平板化界面**：一屏装下、不出现滚动条、去掉浏览器式交互；单词表分页、设置页收纳。
- **英语跟读评分**：WebAudio 录音 + 本地识别打分，录完可以**回放自己刚才的录音**；下一题自动朗读。
- **打印 / 导出**：预览页可「打印 / 导出 PDF」（走系统打印，可另存 PDF），也可「导出 Word」——真正的 `.docx`，落在平板「下载/正贤学习」，可分享到微信或用 WPS 继续编辑。
- **童趣皮肤 + 护眼配色**：糖果色卡片、圆角按钮、侧栏彩色图标、熊猫吉祥物；底色三档（暖米黄 / 浅豆绿 / 纯白）。
- **熊猫奖励机制**：每做满 30 道题弹出熊猫庆祝动画（彩纸 + 音效），累计称号从「熊猫小跟班」到「传说小学神」，首页常驻进度条。

## 界面截图

| 首页（童趣 + 熊猫进度） | 熊猫奖励弹窗 |
| --- | --- |
| ![](docs/images/首页-童趣.jpg) | ![](docs/images/熊猫奖励弹窗.jpg) |

| 英语跟读评分 | 设置 · 外观与奖励 |
| --- | --- |
| ![](docs/images/英语跟读评分.jpg) | ![](docs/images/设置-外观与奖励.jpg) |

| 英语听力（分页单词表） | 打印预览（导出 PDF / Word） |
| --- | --- |
| ![](docs/images/英语听力.jpg) | ![](docs/images/打印预览-导出PDF与Word.jpg) |

护眼底色可一键切换（浅豆绿示例）：

![](docs/images/首页-浅豆绿护眼.jpg)

## 下载安装

到 [Releases](../../releases/latest) 下载 `zx-study-tablet-v0.2.0.apk`（约 132MB，安装后应用名显示为「正贤学习」）。

1. 把 APK 传到平板（微信文件传输助手 / QQ / 数据线 / U 盘都行），点开安装；系统会问「是否允许安装未知应用」，允许一次。
2. 打开「正贤学习」，首次启动会花几秒建本地库。
3. 第一次点「开始跟读」会请求麦克风权限，选允许。

系统要求：Android 7.0 及以上；建议系统 WebView / Chrome 内核 ≥ 90（老平板先在应用商店更新「Android System WebView」）。

## 功能一览

| 模块 | 说明 |
| --- | --- |
| 练习 | 按学科/年级/题型/难度组卷，10–50 题，随机抽题或错题优先，答题即时判分给解析 |
| 考试 | 限时套卷，交卷统一判分，成绩留档 |
| 错题本 | 自动收集错题，可按「已掌握」归档，支持错题重练 |
| 线下学习 | 生成可打印练习卷、口算题卡、字帖、英语书写纸，支持双栏/答案页/答题卡 |
| 英语听力 | 单词表分页浏览、听音选义/选词/听写填空/句子听力/跟读评分 |
| 统计与激励 | 成长值、等级、连续天数、学习日历、成就、每日一题 |
| 设置 | 发音引擎、跟读年级、练习默认值、题库统计、护眼底色、奖励动画与音效、导出说明 |

## 从源码构建

### 1. 电脑网页版（开发调试）

```bash
npm install
node scripts/build-web.mjs      # → out-web/server.cjs + dist-web/
node out-web/server.cjs         # 浏览器打开 http://localhost:7789
```

需要 https 才能用麦克风（平板跟读），`scripts/make-cert.mjs` 会生成本地自签证书。

### 2. 安卓离线 APK

```bash
npm install
node scripts/build-web.mjs
node scripts/build-offline.mjs --skip-web     # → dist-offline/（约 158MB，内含题库/发音/识别模型）

cd android-app
rsync -a --delete ../dist-offline/ app/src/main/assets/
./gradlew assembleRelease                      # 或 ~/gradle-8.7/bin/gradle assembleRelease
```

环境要求（macOS 实测）：JDK 17、Android SDK（`platform-tools`、`platforms;android-34`、`build-tools;34.0.0`）、Gradle 8.7。

详细步骤、签名配置、装机验证见 **[docs/构建安卓离线版.md](docs/构建安卓离线版.md)**。

### 3. Windows 桌面版

沿用上游 Electron 流程：`npm run dev` / `npm run dist`（需要 Windows 环境与 `better-sqlite3` 重编译）。

## 目录结构

```
src/                 Vue 3 前端（页面、组件、状态、样式）
  styles/            tokens.css 变量 / base.css 布局 / kids.css 童趣皮肤
  components/rewards/  熊猫头像与庆祝动画
  stores/reward.store.ts  熊猫奖励的里程碑与设置
electron/            原 Electron 主进程业务（83 个 IPC 通道）
offline/             离线运行层：sql.js 数据库、内存文件系统、sherpa-onnx 识别
server/              Node HTTP 服务层（网页版用）
shared/              前后端共享类型与常量（题库数据结构、打印文档结构）
android-app/         安卓壳工程（WebView + WebViewAssetLoader + 原生导出桥）
scripts/             构建脚本（网页版 / 离线包 / 题库 / 模型 / 证书）
resources/           题库 bank.db、英文发音、识别模型
docs/                构建与适配文档、截图
使用说明.md           给家长的使用手册
```

## 数据与隐私

- 所有学习数据（账号、答题、错题、设置）都存在**平板本地**，不上传任何服务器，App 内无联网逻辑。
- 卸载 App 会清空本地数据；目前没有账号迁移入口。
- 仓库里**不含**任何真实学习记录（`data/` 已在 `.gitignore` 中排除）。

## 已知限制

- 「打印 / 导出 PDF」依赖平板自带的打印服务（设置 → 打印 里有默认打印服务才行）。个别精简 ROM / 模拟器没有，会提示改用「导出 Word」。
- 「导出 Word」生成的是仅存储模式的 docx，不含复杂公式排版；数学算式以文本形式呈现。
- 离线包里 `print:batch`（一次导出多套卷）仍未开放。
- APK 体积约 132MB，首次加载跟读模型（44MB）冷启约 6–7 秒。

## 路线

- [x] 安卓离线 APK（题库/发音/识别全内置）
- [x] 平板一屏布局、单词分页、设置页
- [x] 跟读录音回放、下一题自动发音、答题不抖动
- [x] 打印 / 导出 PDF / 导出 Word（可分享、可编辑）
- [x] 童趣皮肤、护眼配色、熊猫奖励机制
- [ ] PDF 直存（不依赖系统打印服务）
- [ ] 学习数据导出 / 备份与换机迁移

## License

MIT，见 [LICENSE](LICENSE)。上游版权归原作者所有；本仓库的改动同样以 MIT 发布。

## 致谢

- 上游项目：[132465798a/zx-study](https://github.com/132465798a/zx-study)
- 语音识别：[sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)（nemo-ctc-en-conformer-small）
- 数据库：[sql.js](https://github.com/sql-js/sql.js)（浏览器内 SQLite）
- UI：[PrimeVue](https://primevue.org/) · [Vue 3](https://vuejs.org/) · [Vite](https://vite.dev/)
