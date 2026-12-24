# 寻星 · Xunxing

寻星是一款可以离线使用的开源观星应用，支持 Android 和桌面浏览器。选好观测地点和时间，就能对照眼前的夜空认星、看星座插画，或沿着一条游览路线逐颗找星。**无需注册，也无需配置 AI。**

[浏览器预览](#浏览器预览) · [安装到手机](#android-调试版) · [手机自定义 AI](#在手机上直接设置) · [自建手机网关](docs/self-hosted-ai.md)

<p align="center">
  <img src="docs/images/sagittarius.jpg" width="32%" alt="撒哈拉地景上方的银河与人马座插画">
  <img src="docs/images/winter-hexagon.jpg" width="32%" alt="冬季大钻石游览，金线连接六颗亮星">
  <img src="docs/images/pleiades.jpg" width="32%" alt="放大昴星团，查看七姐妹星和天体资料卡">
</p>

## 第一次观星

1. 打开「工具 → 观测地点」，从离线城市列表中选一座城市。手机也可以用系统定位。
2. 打开「工具 → 搜索天体」，搜「冬季大钻石」。从北河三出发，点两次「下一站」，经过南河三抵达天狼星。
3. 退出游览，搜 `M45`，放大昴星团。点「点亮 · 七姐妹」对照星点，再打开「实拍与详情」看照片。

星图可搜索全部 88 个星座，也支持中英文星名、HIP 和 Gaia DR3 编号。点「时间」可以快进、倒放或回到现在。游览会暂时隐藏地景和日光，出门观测前请核对当地时间和目标的地平高度。

## 浏览器预览

下载或克隆仓库后，在仓库根目录运行以下命令。后文的命令也都从这里执行。

```sh
python3 -m http.server 8100 --bind 127.0.0.1 --directory web/assets
```

打开 [本机星图](http://127.0.0.1:8100/)。页面通过 HTTP 加载星表和脚本，直接双击 HTML 文件会导致资源加载失败。这个预览没有聊天入口。想和自己的模型对话，可以直接从下方的[本机配置页](#在电脑上使用)开始。

## Android 调试版

手机需要 Android 9 或更高版本。电脑准备好 Git、Bash、JDK 21、Android SDK Platform 36、Build Tools 36.0.0 和 Platform Tools。设置 `ANDROID_HOME`，将 `$ANDROID_HOME/platform-tools` 加入 `PATH`。

用 USB 连接手机，开启 USB 调试并在手机上授权。连接多台设备时，先用 `adb devices` 查看序列号，再在每个操作手机的终端里执行 `export ANDROID_SERIAL=设备序列号`。

```sh
./dev doctor
./dev build
./dev run app/build/outputs/apk/debug/app-debug.apk
```

最后一条命令会安装并启动应用。覆盖安装会保留数据，要求新旧包签名一致。如果你只想用自己的模型，请在第一次提问前完成[手机设置](#在手机上直接设置)。

## 用自己的 AI 服务

### 在手机上直接设置

Android 正式版和调试版都可以在手机上切换模型，无需连接电脑或重新打包。

1. 在星图同一处**快速连点七下**，进入全屏的「开发者模式」页面。在「自定义 AI」中修改设置，点左上角箭头或系统返回键可放弃修改。
2. 填写**接口地址、模型名称和 API Key**。选择支持工具调用的 Chat Completions 兼容模型。地址可填 `https://ai.example.org/v1` 或 `https://ai.example.org/v1/chat/completions`，请换成服务商提供的实际地址。
3. 点「保存并启用」，再双击星图。对话框顶部会显示当前模型，点它可修改设置。试着问「找到天狼星并居中，再解释为什么恒星会闪烁」。

保存不会发起请求。提问时手机直连所填接口，优先于 USB 配对和内置服务。**失败时不会切回项目服务。** 密钥在本机加密保存，不会回显或随 TOML 导出。地址不变时留空可沿用密钥，换地址需要重新输入。保存设置会清空当前对话。

要停用时，点「恢复默认 → 确认删除」。这会删除自定义配置和密钥，恢复原来的连接方式。调试版如曾配对电脑，会继续使用该配对。

### 如何选择连接方式

| 想怎么用 | 请求经过哪里 | 需要做什么 |
| --- | --- | --- |
| 手机上直接填写 API Key | Android → 你的模型 | [开发者模式](#在手机上直接设置) |
| 电脑浏览器聊天 | 浏览器 → 本机服务 → 你的模型 | [在电脑上使用](#在电脑上使用) |
| 手机聊天，电脑在身边 | Android 调试版 → USB → 本机服务 → 你的模型 | [再配对手机](#通过-usb-连接手机) |
| 为多人管理密钥和额度 | 自行构建的 APK → 你的 HTTPS 网关 → 你的模型 | [部署网关并修改 APK 地址](docs/self-hosted-ai.md) |

未启用自定义 AI 时，正式包和未配对的调试包默认使用项目服务。只改 `features.aiChat.remoteHost` 不会改变手机的请求地址。

### 在电脑上使用

在个人电脑上准备 Node.js 24。无需安装 npm 依赖，运行后保持这个终端开启。

```sh
node scripts/sky-local.cjs
```

1. 打开 [本机配置页](http://127.0.0.1:8788/)，选择模型服务。已有配置时，点「更换配置」。
2. 填写服务商提供的**模型 ID** 和 **API Key**。选用支持工具调用的模型，才能让它搜索天体或转动星图。
3. 点「保存并打开星图」。保存时不会请求模型。在星图下方发送「找到天狼星并居中，再解释为什么恒星会闪烁」，核对星图变化和自己服务端的调用记录。单问「天狼星在哪里」或播放内置游览可能跳过模型，无法验证密钥。

| 配置页选项 | 接口根地址 |
| --- | --- |
| DeepSeek | 使用默认地址，无需填写 |
| OpenAI · Responses | 使用默认地址，无需填写 |
| 其他 · Chat Completions 兼容接口 | 填自己的根地址，例如 `https://ai.example.org/v1` 或本机的 `http://127.0.0.1:9000/v1` |

兼容接口会自动追加 `/chat/completions`。远程地址必须用 HTTPS。本机模型需已启动，若它忽略鉴权，可在必填的 API Key 栏填 `local`。找不到模型或收到 502 时，先检查接口路径、模型 ID、密钥和工具调用支持。

**通过电脑连接时，手机无需保存模型密钥。** 本机服务用密钥向你选择的模型接口鉴权。密钥和自动生成的访问令牌以明文保存在电脑的 `~/.config/fieldsky/local-ai.json`（权限 `0600`）。设置了 `XDG_CONFIG_HOME` 时，文件位于该目录下的 `fieldsky/`。只在可信的个人电脑上运行，勿将配置页暴露到公网，也不要把密钥或令牌写进项目、TOML 或 APK。

### 通过 USB 连接手机

先在电脑配置页完成一次测试，再安装并打开 [Android 调试版](#android-调试版)。如已启用手机自定义 AI，先完成 USB 配对，再在手机自定义设置中恢复默认。配对脚本使用 Bash、Python 3.11+ 和 ADB，适用于 Linux 或 macOS。保持本机服务运行，使用默认网关端口 `8787`。另开终端运行配对命令，确保两个终端的用户和 `XDG_CONFIG_HOME` 一致。

```sh
./dev ai
```

看到「本机 AI 鉴权通过，已配对」后，双击手机星图即可提问。若有旧对话，先点「新对话」。手机只保存本机访问令牌。配对命令检查的是本机网关，模型是否可用要通过实际提问验证。

- **断开 USB** 时，已配对的请求会失败，不会自动回退到项目服务。断开超过两分钟后，重新连接并再次运行 `./dev ai`。
- **停止使用** 时，保持手机连接并运行 `./dev ai stop`。这会停止转发，保留配对。回到本机服务终端按 Ctrl+C 可结束服务。
- **只用自己的服务** 时，请勿运行 `./dev ai remote` 或 `./dev ai tunnel`。前者会清除配对并恢复 APK 内置地址，后者使用项目的 SSH 隧道。清除应用数据或全新安装后，请重新配对再提问。

### 其他接入方式

已有自己的 AI 客户端时，可以通过 [MCP 控制星图](web/GPT.md#通过-mcp-控制整张星图)，由客户端选择模型。命令行直连和网关协议见 [AI 接入文档](web/GPT.md)。`SKY_BASE_URL` 指向模型接口，`SKY_SERVER` 指向寻星网关。命令行直连模型前请执行 `unset SKY_SERVER`。这些环境变量都不会修改 APK 的内置地址。

## 数据与设置

- 打开星图、搜索、阅读百科和播放内置游览可离线完成。查询天气时会向 Open-Meteo 发送保留两位小数的经纬度。
- 使用 AI 时，所选服务可能收到提问、近期对话和星图工具结果，并按其规则收费。切换服务前先点「新对话」，避免把先前的内容带给新模型。
- 寻星内置 AI 网关会[保存完成的问答](scripts/deploy/README.md#对话记录)、角色和时间，保留 30 天。请勿在对话中输入密钥或敏感信息。「新对话」只清空本地记录。使用手机自定义 AI 直连时，问答不会经过寻星网关。
- 功能、布局和主题集中在 [fieldsky.config.toml](web/assets/fieldsky.config.toml)，文件开头的 `[guide]` 说明各项用法。要关闭手机聊天入口，在 `[features.aiChat]` 下设置 `enabled = false`。已安装的调试版会保留旧配置，可用 `./dev config get` 导出，编辑后通过 `./dev config put` 从标准输入导入。

## 参与开发

Android 外壳位于 [app](app/)，星图源码位于 [web/src](web/src/)。Gradle 使用 [web/assets](web/assets/) 中的资源。修改 TypeScript 后，先运行 `npx --yes --package typescript@6.0.3 tsc -p .` 重新生成 JavaScript，再预览或打包。

构建 Android 包时，如能找到 Node.js，会在构建目录里无损重排暗星表、恒星参数表和月面高程，让 APK 压缩得更小。星图在首次使用对应数据时原地还原并校验，浏览器和没有 Node.js 的构建仍读原文件。另有 ImageMagick 时，构建还会尝试将月光和玻璃主题无损转码为更小的 WebP。使用 `./gradlew :app:assembleDebug -PfieldskyRawAssets` 可跳过这两步。普通构建后用 `node scripts/test-packed-data.mjs app/build/outputs/apk/debug/app-debug.apk` 核对三份数据，用 `./dev test apk` 核对主题。

使用 Node.js 22 或更高版本运行 `./dev test` 做快速检查。`./dev test list` 列出全部用例，`./dev test service` 用模拟请求检查 AI 网关和配对脚本，另需 Python 3.11+ 和支持 `node:sqlite` 的 Node.js。

运行 `./dev review`，在电脑上打开 [「那年」审校工具](http://127.0.0.1:8767/)。选星和观测月份查看实际匹配的事件，或从「全部条目」按年份、正文和状态筛选。左右键切换条目，在「直接编辑」中按 Ctrl / ⌘ + Enter 通过并继续。待核、已审和上次位置保存在当前浏览器。关闭服务按 Ctrl+C。

「提建议」里可以只填事件、时代背景或其他意见。按恒星浏览时可勾选「针对整个时段提建议」。未提交草稿只保存在本机浏览器。点「保存建议」后，在聊天里说「扩写我的建议」。打开「我的建议」查看各版，写下新意见后点「追加建议」。点「认可这版」只记录认可，确认要采用时再让助手写入年表。

建议与扩写稿保存在本项目本地的 `.history-review/suggestions.json`，不进 Git 或安装包。助手用 `./dev review pending` 读取待扩写的建议，按[百科规则](web/ENCYCLOPEDIA.md)核实出发年代、事件和背景，区分当年事件与跨年背景。把中英文稿和可核查的 HTTPS 出处作为纯文本，经标准输入交给 `./dev review reply ID REVISION`，用列表中的 id 和 revision 对应原建议。用 `./dev review accepted` 查看认可稿。

「保存修改」会写入工作区。恒星专属事件只改 [百科](web/assets/encyclopedia/index.json) 中对应记录。共享年表修订保存在 [history-edits.json](scripts/history-edits.json)，同时更新 [years.json](web/assets/encyclopedia/years.json)。运行 `node scripts/earth-history.mjs` 会重新应用修订，原文冲突时需人工核对。修改后用 `./dev test details earth-history` 检查，已安装的手机应用需要重新打包更新。

[测试与验收](TESTING.md) · [星空百科写作](web/ENCYCLOPEDIA.md) · [恒星资料](web/STAR-CATALOG.md) · [多语言支持](web/LOCALIZATION.md)

项目采用 [GNU AGPL v3](LICENSE)。星表、影像、地景和字体各有来源与许可，详见[星表与银河](web/assets/sky/CREDITS.md)、[深空实拍](web/assets/deep-sky/CREDITS.md)、[地景](web/assets/terrain/SOURCES.md)和[字体](web/assets/fonts/README.md)。

## 我们的承诺

- **全部源代码开放，包括商业合作产生的通用功能。**
- **星图、百科、插画及本地观星功能永久免费。**
- 不展示开屏广告、横幅广告、弹窗广告。
- 不出售用户数据，不跟踪用户的观星行为。
- 不要求注册账号，保留离线使用能力。
- 不接受付费排名，不因商业合作改变器材评价和推荐排名。
