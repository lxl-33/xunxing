# 寻星测试与验收标准

## 每次改动怎么测

1. **动手前**记下当前版本、已有改动和预期行为。修缺陷先用最小用例复现，再验证同一用例转绿。做优化先留基线和对应 APK。不要覆盖其他工作的代码、配置、暂存区或设备数据。
2. **应用改动**跑 `./dev test` 和下表中受影响的专项。新增功能至少覆盖正常操作、一个边界、一个失败或禁用场景。跨模块或发布前跑 `./dev test all`，再验收打包和真机。脚本改动验证成功与失败分支，纯文档核对链接、命令及描述，不要求为此试装。
3. **提交前**检查改动范围和 `git diff --check`。新失败须定位并修复。若疑似已有问题，用改前版本同环境复现并记录。偶发失败保留首次证据、重复次数和原因，不能用一次重跑通过抹去。缺依赖、超时、未连接设备和未运行要单列。按 [AGENTS.md](AGENTS.md) 分功能提交。

### 统一入口

从仓库根目录执行。默认快速测试仅需 Bash 和 Node.js 22 维护版或更新版本。脚本分进程串行运行，默认使用上海时区，可组合组名和用例名，同一用例一次只跑一遍。

```sh
./dev test                         # quick，时钟、投影、地景、配置、连线、观测、百科、星名和性能判定
./dev test list                    # 查看本次检出的脚本和分组
./dev test quick pan deep-zoom     # 快速检查加两项浏览器回归
./dev test js unit                 # 编译比对和完整的逻辑、数据测试
./dev test all                     # js、unit、service、assets、browser。另测 APK 和真机
```

- **TypeScript** 改 `web/src` 后用 `npx --yes --package typescript@6.0.3 tsc -p .` 生成 `web/assets/js`，检查并一并提交对应产物。Gradle 直接打包 JS。[CI](.github/workflows/android.yml) 在构建前执行 `./dev test js quick`。`js` 通过 npx 使用同版本编译器，首次可能需要下载。离线可设 `TSC` 为现有同版本编译器的可执行路径。检查只编译到临时目录，再用 `diff` 核对新增、缺失和变化的文件，排除 `vendor`。
- **依赖** `service` 需 Python 3.11+、内置 `node:sqlite` 的 Node 和本机回环端口。`assets` 需 FFmpeg 和 ImageMagick 的 `identify`、`convert`。`browser` 需 Google Chrome、项目可解析的 `playwright-core`，其中 `sky-local` 需本机 18787、18788 端口空闲。AI 测试用模拟服务与测试数据，不提交密钥、对话或真实位置。
- **新增测试** 放在 `scripts/test-名称.*` 或 `scripts/art/test-名称.*`，支持 mjs、cjs、py、sh。用断言和非零退出码表示失败，确保能单独运行。用 `list` 确认归组，特殊依赖在 [运行器](scripts/run-tests.mjs) 登记。退出码 0 表示所选全部通过，1 表示失败或无法执行，2 表示选择无效。

### 按改动补测

下表列出可接在 `./dev test` 后的用例或分组。选取覆盖实际改动的项，缺覆盖时补用例。右栏包括需要人工核对的结果。

| 改动 | 专项示例 | 验收重点 |
| --- | --- | --- |
| 投影、天体、星表、观测 | `unit gaia-search deep-sky zoom-stars below-horizon` | 固定地点、日期和时区，核对已知星位、跨北、极区、昼夜、地平线和两种投影。按[星表规则](web/STAR-CATALOG.md)核对 ID 精度、缺测与离线回退 |
| 手势、时间、跟踪、定位 | `pan speed deep-zoom star-model target-tracking location` | 拖动、双指缩放、点选、暂停、恢复与退出跟踪不互相误触。实机检查传感器、定位拒绝及手动选址 |
| 渲染、图层、地景、主题 | `assets galaxy-render layer-modes terrain-picker living-landscape` | 昼夜切换、停稳后恢复原分辨率、无 WebGL 或素材缺失时回退。检查星点与插画锚点、遮挡和接缝，再跑性能对照 |
| 配置、界面、阅读、音频 | `readout shortcuts interface-style reading-colors music music-picker` | 默认值、关停、旧配置迁移、保存和重启。手机尺寸检查中英文、横竖屏、夜视、键盘、长文、返回及前后台切换 |
| 百科、星语、资料卡 | `details sky-reference detail-page star-cards bright-guides earth-history verse` | 按[百科规则](web/ENCYCLOPEDIA.md)核对原典、双语、关联跳转、滚动及日期边界。字体变更另跑 `python3 scripts/check-reading-fonts.py`，需 fonttools 和 brotli |
| AI、网关、工具与游览 | `service sky-tools sky-mcp sky-local phone-chat tour tour-batch` | 正常调用、参数越界、功能关闭、超时、断网、配额、历史隔离和本地降级。模拟结果与线上验证分开记录 |

### Android 与交付

- 每次更新应用按 [安卓试装约定](AGENTS.md) 执行 `./dev build`，成功后执行 `./dev run app/build/outputs/apk/debug/app-debug.apk`。分别记录构建、覆盖安装、启动及实际交互结果。无明确设备就说明原因，禁止卸载或清数据。
- 主题打包变动在新包上加跑 `./dev test apk`，需 unzip 和 ImageMagick。记录实际转码数量，0 个替换只证明原图路径。改原生或构建流程时核对包名、版本、包内资源与启动日志，涉及正式版差异再验 release。
- 真机基本流程为离线进入星图、手动选址、搜索并点选天狼星、拖动和缩放、切图层、打开详情再返回、后台恢复和重启。核对设置按预期保留、没有崩溃、黑屏或阻塞操作的异常。首次使用和升级分别在合适的测试设备或模拟器检查，不清空现用设备来模拟首次启动。
- 提交正文和交付说明写清**改了什么、验证命令及结果、未测项和原因**。性能相关再写 **A/B 版本、设备与环境、有效轮数、逐场景中位数与差值、结论和原始记录位置**。大日志、截图和原始性能文件留在 `build/`，关键数字随提交保存。

## Android 性能对照

改动绘制、动画、时钟、拖动、缩放或跟随时测 **帧表现**。改动启动、加载、内存、缓存、地景或大资源时测 **资源**。跨两类就都测。新增热点另补真实操作场景，例如首次与再次搜索、缩放到暗星、离开详情后回收资源。只跑通功能用例不能证明性能提升。

### 如何采样

1. A 取改动前可复现的版本，B 取候选版。记录两版提交号、未提交差异、APK 标识和构建类型。两版使用同一测试脚本、同一份本地 TOML、同一台手机和 WebView，固定屏幕方向、刷新率、亮度、供电、节电和温度条件。关闭系统「减少动态效果」，每版待设备温度稳定再测。不要清数据或卸载。
2. 从仓库根目录运行。需要 PATH 中的 `adb`、Node.js 22+、`playwright-core` 和已授权真机。多设备用 `ANDROID_SERIAL`。各版按项目约定保留数据安装对应调试包，确认星图在前台且屏幕常亮。脚本从电脑注入临时配置，正常退出时恢复页面。测量中勿触屏、切应用或录屏。
3. 每条采样命令跑 **3 轮**。下面以两类都受影响为例。将原始输出留在已忽略的 `build/`，每次使用新的文件名。先采 A，再装 B，切勿对同一个包重复测量后当成两版。

```sh
mkdir -p build/bench
# 基线 APK 已启动
./dev bench all       > build/bench/A-frames.jsonl
./dev bench resources > build/bench/A-resources.jsonl
# 换成候选 APK 并确认启动后
./dev bench all       > build/bench/B-frames.jsonl
./dev bench resources > build/bench/B-resources.jsonl
./dev bench compare build/bench/A-frames.jsonl build/bench/B-frames.jsonl
./dev bench compare build/bench/A-resources.jsonl build/bench/B-resources.jsonl
```

### 测什么

- **场景**固定北纬 31°、东经 120°，方位 180°，视场 64°，固定投影，星等 3.9，动态木屋、古典主题和居中插画、连线、名称，关闭星语与音乐。关闭地景随主题，核对实际地景。按北京时间 2026-06-21 设置观测时刻。
- **帧表现**以 300 倍速依次跑夏夜静视、夏夜水平拖动（23 时，高度 27°）、白天静视（12 时，高度 16°）。每场预热 1.4 秒，再采 5 秒。以 Android `DisplayPresentTime` 去重后的 `presented` 为准。分场景看 FPS、帧间隔 P95、P99 和超过 25 ms 的间隔占比 `over25 / (frames - 1)`。保留 `raf` 回调和 `render` 绘制记录用于定位，二者不能替代实际显示。桌面 Chrome、模拟时钟、模拟 ADB 的数据须单独标明。
- **资源**记录 WebView 重载到首次绘制的耗时。暂停在夏夜，测木屋、长江与木屋交替切换 8 次后、月光主题每隔 30° 环视一周后三个阶段。PSS 只汇总应用与匹配的 WebView 子进程，每阶段采 3 次取中位数，记录进程数。切换耗时按 8 次工具调用的中位数计。涉及冷启动时另测进程未运行到可操作星图的耗时，单列系统启动时间、WebView 首绘与可交互时间。
- **有效性**要求各版各场景至少 3 轮有效且轮数相同。触屏、切后台、场景未生效、拖动未移动、显示时间戳覆盖不足 85%、进程口径不一致或采样失败均须说明并重测。保留异常记录，不能只挑最快一轮。脚本可查环境字段，仍需人工核实同一台手机、刷新率、温度和实际画面。

### 判定与复测

各指标先逐轮计算，再取各轮中位数。每个场景单独判定。下表是项目初始回退阈值，适用于同机同条件对照。后续根据稳定真机样本调整时，同步更新文档、比较脚本和边界用例，注明依据。

| 指标 | B 相对 A 触发复测的条件 |
| --- | --- |
| 实际显示 FPS | 下降超过 5% |
| 帧间隔 P95 | 增加超过 10% 且超过 2 ms。P99 单列观察 |
| 超过 25 ms 的间隔占比 | 上升超过 2 个百分点 |
| WebView 首绘、地景切换耗时 | 增加超过 10%，且分别超过 50 ms、20 ms 的增量 |
| 各阶段 PSS | 增加超过 10% |

`compare` 退出码 0 表示未超阈值，1 表示需复测，2 表示记录不可比。超限先排除温控、画质或后台负载差异，交换 A/B 顺序各补 3 轮。重复出现同项超限判为回退，结果冲突则标为不确定，保留两组。无基线只记录现值。无设备、未完成对照或样本无效时写明「真机性能未验证」及原因。任何漏绘、错位、触控失准、降低最终清晰度或持续内存增长都须独立处理。
