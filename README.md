# 寻星 · Xunxing

> 把抬头看到的天空，变成一张可以探索的星图。

寻星是一款开源、离线优先的观星应用，提供 Android 应用和桌面浏览器版本。它可以根据地点和时间还原星空，帮助你认星、找星座、阅读百科，也可以沿着一条路线逐站认识夜空。

**无需注册。核心观星功能无需网络。没有广告，也不要求配置 AI。**

<p align="center">
  <img src="docs/images/sagittarius.jpg" width="32%" alt="撒哈拉地景上方的银河与人马座插画">
  <img src="docs/images/winter-hexagon.jpg" width="32%" alt="冬季大钻石游览，金线连接六颗亮星">
  <img src="docs/images/pleiades.jpg" width="32%" alt="放大昴星团，查看七姐妹星和天体资料卡">
</p>

## 你可以用寻星做什么

- **对照真实天空认星**：按城市或 GPS 设置观测地点，调整日期、时间、倍速、投影和视场。
- **从亮星一路找到暗星**：支持 88 个星座、中英文名称、HIP 和 Gaia DR3 编号，以及按需加载的暗星表。
- **放大看深空目标**：搜索 M45、NGC 2068 等星团、星云和星系，查看离线实拍与资料卡。
- **跟着路线学习**：离线游览冬季大钻石、五大行星等路线，也可以用 AI 或 MCP 创建自己的路线。
- **阅读星空故事**：星座、恒星、日月百科，诗词与「星语」，以及按年份整理的「那年」时间线。
- **换成喜欢的观感**：浮光、Hello Kitty、小王子三种界面风格，古典、玻璃、月光和线描主题，另有地景、红光夜视和离线音乐。
- **按需要接入 AI**：使用寻星服务、电脑本地服务、USB 配对，或在 Android 上直接填写自己的兼容接口。

## 五分钟开始观星

### 1. 浏览器预览

在仓库根目录运行：

```sh
python3 -m http.server 8100 --bind 127.0.0.1 --directory web/assets
```

打开 [本机星图](http://127.0.0.1:8100/)。请使用 HTTP 访问，不要直接双击 HTML 文件，否则浏览器会拦截脚本和星表。浏览器预览包含完整星图和百科，不包含 Android 专属的聊天入口。

### 2. 第一次找星

1. 打开「工具 → 观测地点」，选择城市，或允许手机使用系统定位。
2. 搜索「冬季大钻石」，按「下一站」从北河三、南河三走到天狼星。
3. 退出游览，搜索 `M45`，放大昴星团，点「点亮 · 七姐妹」对照星点。

游览会暂时隐藏地景和日光。出门观测前，请核对当地时间、天气和目标的地平高度。

## 安装 Android 调试版

当前调试包最低支持 **Android 9（API 28）**。电脑需要 Git、Bash、JDK 21、Android SDK Platform 36、Build Tools 36.0.0、Platform Tools 和 Node.js 22 或更新版本。

连接已开启 USB 调试的手机后运行：

```sh
./dev doctor
./dev build
./dev run app/build/outputs/apk/debug/app-debug.apk
```

`./dev run` 会覆盖安装并启动应用，通常会保留现有数据。多台设备同时连接时，先用 `adb devices` 查看序列号，再设置 `ANDROID_SERIAL`。如果只想使用自己的模型，请在第一次提问前完成下方的 AI 设置。

## AI、工具与 MCP

AI 是可选能力。关闭 AI 时，搜索、星图控制、观测计算、百科和游览仍可离线使用。

| 使用方式 | 适合场景 | 入口 |
| --- | --- | --- |
| 寻星服务 | Android 开箱即用 | 安装后双击星图，或从「工具」打开 AI |
| 手机自定义 AI | 手机直连自己的兼容接口 | 星图同一处快速连点七下 →「自定义 AI」 |
| 电脑本地服务 | 在电脑浏览器中配置模型 | `node scripts/sky-local.cjs`，然后打开 [本机配置页](http://127.0.0.1:8788/) |
| USB 配对 | 手机使用电脑上的模型密钥 | 先启动本地服务，再运行 `./dev ai` |
| MCP | 由外部客户端控制星图 | 参阅 [MCP 与 AI 接入文档](web/GPT.md) |
| 自托管网关 | 自己管理密钥、额度和部署 | 参阅 [自建手机网关](docs/self-hosted-ai.md) |

手机自定义 AI 需要填写兼容 Chat Completions 的 HTTPS 地址、模型名称和 API Key。密钥由 Android Keystore 保护，不会写入配置文件。电脑本地服务的配置保存在 `~/.config/xunxing/local-ai.json`，仅应在可信电脑上运行。

## 配置与主题

功能开关、默认值、界面风格、阅读颜色、地景、音乐和 AI 入口集中在 [`web/assets/xunxing.config.toml`](web/assets/xunxing.config.toml)。文件开头的 `[guide]` 逐项说明了可配置内容。

调试版可以直接导出或导入配置：

```sh
./dev config get > my-config.toml
./dev config put < my-config.toml
```

在应用中快速连点星图七下，可以打开开发者模式，调整星图显示、手势、性能诊断和自定义 AI。配置文件中的密钥字段不会被应用读取，也不应提交到 Git。

## 参与开发

Android 外壳在 [`app/`](app/)，星图源码在 [`web/src/`](web/src/)，浏览器和 APK 共用 [`web/assets/`](web/assets/) 中的资源。

修改 TypeScript 后重新生成并核对 JavaScript：

```sh
npx --yes --package typescript@6.0.3 tsc -p .
./dev test js
```

常用命令：

```sh
./dev test              # 快速检查
./dev test list         # 查看测试分组和用例
./dev test all          # 完整检查
./dev build             # 构建调试 APK
./dev review            # 打开「那年」百科审校工具
```

提交前请阅读 [测试与验收标准](TESTING.md)。涉及渲染、启动、加载、缓存或内存时，按标准使用 `./dev bench` 做真机对照。百科内容请遵循 [星空百科写作与接入规则](web/ENCYCLOPEDIA.md)，星表变更请阅读 [星表规则](web/STAR-CATALOG.md)。

## 数据、隐私与许可

- 星图、搜索、百科和内置游览可以离线使用。天气查询会向 Open-Meteo 发送保留两位小数的经纬度。
- 使用 AI 时，提问、近期对话和必要的星图工具结果会发送给所选模型服务。不同服务的收费和隐私规则由服务商决定。
- 寻星内置 AI 网关会保存完成的问答、角色和时间 30 天。请勿在对话中输入密钥或敏感信息。
- 项目采用 [GNU AGPL v3](LICENSE)。星表、影像、地景和字体有各自的来源与许可，请查看 [星表与银河](web/assets/sky/CREDITS.md)、[深空实拍](web/assets/deep-sky/CREDITS.md)、[地景来源](web/assets/terrain/SOURCES.md) 和 [字体说明](web/assets/fonts/README.md)。

## 我们的承诺

- 源代码开放，核心观星和本地阅读功能永久免费。
- 不展示开屏广告、横幅广告或弹窗广告。
- 不出售用户数据，不跟踪观星行为，不要求注册账号。
- 不接受付费排名，不因商业合作改变器材评价和推荐排名。
