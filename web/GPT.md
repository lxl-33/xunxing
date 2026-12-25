# 用自己的 AI 服务操作寻星

星图负责查星表、校验参数和执行动作。Android 用户可以直接[在手机上设置模型](#手机直连模型)。电脑端可以直连模型，也可以通过自己的服务器调用模型。后一种方式只需在服务器修改配置并重启服务即可切换模型，客户端和 APK 无需跟着更新。普通启动和离线模式不调用模型。

## 服务器部署

使用 Node.js 24。在服务器上保留仓库目录结构，服务只依赖 Node.js 内置模块及随仓库提供的 JS 文件，无需安装 Chrome。以下命令在仓库根目录运行。

```bash
export SKY_PROVIDER=deepseek
read -rp '支持工具调用的模型 ID ' SKY_MODEL
read -rsp '模型 API Key ' SKY_API_KEY && echo
read -rsp '客户端访问令牌 ' SKY_TOKEN && echo
export SKY_MODEL SKY_API_KEY SKY_TOKEN
node scripts/sky-server.cjs
```

用密码管理器生成并保存独立的随机 SKY_TOKEN，例如用 `openssl rand -hex 32` 生成。令牌至少 32 个非空白 ASCII 字符。只把这个访问令牌交给自己信任的客户端。模型密钥保留在服务端。长期部署请用服务管理器注入环境变量，避免写入仓库或日志。

| SKY_PROVIDER | API 格式 | SKY_BASE_URL 默认值 |
| --- | --- | --- |
| openai（默认） | [Responses](https://developers.openai.com/api/docs/guides/function-calling) | https://api.openai.com/v1 |
| deepseek | [DeepSeek 工具调用](https://api-docs.deepseek.com/guides/tool_calls/) | https://api.deepseek.com |
| chat | 兼容 Chat Completions 的工具调用 | 必填，例如本机 http://127.0.0.1:9000/v1 |

SKY_BASE_URL 填到版本前缀，程序追加 /responses 或 /chat/completions。自定义地址必须显式设置 SKY_API_KEY。更换供应商时一起更新 SKY_MODEL、SKY_API_KEY，并清除不再使用的 SKY_BASE_URL。选择支持 tools 和 tool_calls 的模型。DeepSeek [思考模式](https://api-docs.deepseek.com/guides/thinking_mode/) 的工具调用上下文只在服务器与模型间传递。

服务默认监听 127.0.0.1:8787，端口可用 SKY_PORT 修改。云端用 HTTPS 反向代理转发 POST /v1/sky，保留 Authorization 请求头，读取超时建议 105 秒。关闭请求正文和鉴权头日志，按使用量设置限流和费用上限。共享令牌仅用于可信客户端。启用手机免配对服务时使用[带配额的部署配置](../scripts/deploy/README.md)，不能把共享令牌打包进 APK。

## 电脑端连接

电脑端使用 Node.js 24 和 Google Chrome。首次运行先安装 Playwright Core。将示例域名换成自己的 HTTPS 服务地址。本机联调用 http://127.0.0.1:8787。

```bash
npm install --no-save --package-lock=false playwright-core@1.62.1
export SKY_SERVER=https://sky.example.org
read -rsp '客户端访问令牌 ' SKY_TOKEN && echo
export SKY_TOKEN
node scripts/xunxing-gpt.cjs
```

电脑会打开独立的临时星图窗口。在终端输入「暂停时间，找到天狼星并居中，打开夜视」。连续输入可追问，输入 `/new` 清空对话，不改变星图。输入 `/quit` 退出。初次使用请在星图中设置观测地点。居中地平线以下的对象并不表示当地可见。

未设置 SKY_SERVER 时，电脑端按上表直接调用模型。原有 OPENAI_MODEL 和 OPENAI_API_KEY 仍可用于默认 OpenAI 地址，默认 DeepSeek 地址也支持 DEEPSEEK_API_KEY。模型调用可能产生费用。服务和模型会收到指令、工具结果等数据，状态中包含观测时间、视角、目标，不含观测经纬度。不要在指令中输入密钥。

## 自有客户端协议

每次请求均为 POST /v1/sky，附带 `Authorization: Bearer <SKY_TOKEN>` 和 `Content-Type: application/json`。客户端无需提供模型名和供应商密钥。首次请求可带 `"persona":"dongpo"` 指定苏东坡，也支持 `fox`、`cat`、`fomalhaut`。省略角色时仍用北落师门。首次请求可省略历史，追问时可传 `{"prompt":"它在哪个星座？","history":[{"question":"找天狼星","answer":"已找到天狼星。"}]}`。历史最多 20 轮，只允许 question、answer 两个字段。

1. 发送 `{"prompt":"找到天狼星"}`。
2. 收到 `{"name":"sky_search","args":{"query":"天狼星"},"cursor":"…"}`，在当前页面调用 `window.xunxingTool(name,args)`。只执行已登记动作，禁止执行模型生成的脚本。
3. 发送 `{"cursor":"…","result":{"matches":[{"id":"HIP 32349","zh":"天狼星","en":"Sirius"}]}}`，result 使用实际返回值，包括工具错误。后续若有居中等动作，重复本步骤并使用新 cursor。
4. 收到 `{"text":"…"}` 后结束。单次最多 10 轮模型请求、10 个动作。已执行的动作不会自动撤销。

游标只能使用一次，等待客户端回传的时限是 120 秒。会话驻留单进程内存，重启后失效。请求体上限 32 KiB，指令最多 4000 个 UTF-16 代码单元，同时最多 32 个会话。401 表示令牌错误，410 表示游标过期或已使用，429 表示繁忙，502 表示模型调用失败或超过轮数限制。中断时先检查星图状态，避免重复执行。

运行 `node scripts/test-sky-server.cjs` 可在本机用模拟供应商验证两种协议、鉴权和防重放。

## Android 调试版

用 `./dev build` 打包，在已授权 USB 调试的设备上安装并打开调试版，保持星图在前台。确认 ADB 服务已启动且 WebView 支持调试，然后运行 `node scripts/xunxing-gpt.cjs --android`。多设备时设置 ANDROID_SERIAL。脚本只连接 org.xunxing.app，不会自动安装或覆盖应用。手机上视角、夜视等变化沿用原有偏好保存规则。

旧配置如果缺少下列段落，用 `./dev config get` 导出配置，补全后用 `./dev config put` 从标准输入导入。关闭或删除该段并重启可停用页面接口。无需在手机上保存密钥。

```toml
[features.skyTools]
enabled = true
```

## 离线检查与复用

运行 `node scripts/test-sky-tools.cjs` 测试浏览器及模拟模型调用。运行 `node scripts/xunxing-gpt.cjs --offline` 可直接逐行输入以下 JSON，也可加 `--android`。

```json
["sky_state",{}]
["sky_search",{"query":"天狼星"}]
["sky_center",{"id":"HIP 32349"}]
["sky_view",{"azimuth":180,"altitude":30,"fov":45}]
["sky_night",{"on":true}]
["sky_speed",{"rate":0}]
["sky_live",{}]
```

已有 Node.js 服务可从 `scripts/xunxing-gpt.cjs` 导入 skyTools 作为 Responses 的 tools 参数。用 `const execute = await connect(page)` 绑定受信任的 Playwright 星图页面。对 function_call 调用 `await execute(call.name, JSON.parse(call.arguments))`，将返回值序列化为 function_call_output 并保留原 call_id。完整循环见 scripts/sky-model.cjs 的 conversation 函数。禁止将模型文本当作脚本执行。

搜索返回 matches 数组，空数组表示无结果。居中和调整视角返回 state，游览动作返回 tour。失败返回 error，如 unknown_target、invalid_arguments、invalid_fov、feature_disabled、page_hidden。搜索和居中受 search 开关约束，夜视、倍速和恢复现在分别受 night、speed、time 开关约束。

## 本机配置页

在个人电脑上运行 `node scripts/sky-local.cjs`，打开 [本机配置页](http://127.0.0.1:8788/)。填写模型 ID 和密钥，保存后即可在浏览器星图下方发送指令。保存不验证密钥，不产生模型请求。更换配置需要重新填写密钥。

配置和自动生成的访问令牌以明文写入当前用户的 `~/.config/xunxing/local-ai.json`（如设置了 XDG_CONFIG_HOME 则使用该目录），权限为 0600。模型接口监听本机 8787，未配置时返回 503。配置页监听本机 8788，允许同机用户操作，不要将它代理到公网或部署在多人共享主机上。可用 SKY_PORT、SKY_UI_PORT 修改端口。浏览器测试运行 `node scripts/test-sky-local.cjs`。

## 手机上的星图 AI

### 手机直连模型

正式版和调试版都支持。在星图同一处快速连点七下，打开「开发者模式 → 自定义 AI」。填写 HTTPS 接口地址、模型名称和 API Key，点「保存并启用」。双击星图提问，点对话框顶部的模型名称可重新编辑。

- 地址可以是 `https://ai.example.org/v1` 这样的根地址，也可以包含完整的 `/chat/completions` 路径。请使用真实服务商提供的地址，不能带账号、查询参数或片段。只支持 Chat Completions 兼容接口，选择能调用工具的模型。寻星网关的 `/v1/sky` 和 Responses 的 `/responses` 都不适用。
- 保存时不请求模型。发送问题时手机用 Bearer 密钥直接请求所填地址，包含问题、近期问答和必要的工具结果。服务可能收费。密钥由 Android Keystore 保护，保存在本机私有目录，不回显、不随配置导出。接口地址不变可留空沿用，换地址必须重新输入。
- 自定义服务优先于调试配对和内置服务。网络失败、鉴权失败、限额或返回格式错误都不会自动改用其他服务。点「恢复默认」并确认删除，才会移除手机自定义设置。保存或删除会清空本页对话。调试版已有的 USB 或 SSH 配对会保留。
- `features.aiChat.allowCustom` 默认开启，旧配置没有此字段也可用。关闭后不能新增或编辑自定义设置，已启用的配置仍能使用和删除。开关不存放凭据。模拟回归运行 `./dev test custom-ai custom-settings phone-chat`。

### 默认服务与调试配对

未启用手机自定义 AI 或调试配对时，默认服务使用设备签名。首次使用时系统密钥库创建安装密钥，手机对 HTTPS 请求逐次签名。服务端用安装公钥、应用范围内的设备标识摘要和网络来源限流，不接收原始 Android ID。设备每天 50 次、连续 60 秒最多 8 次，同一公网 IPv4 或 IPv6 /64 每天合计 100 次。每天北京时间零点重置。一次提问中的多步操作不另扣提问额度。具体限制见[服务部署说明](../scripts/deploy/README.md)。

以下是开发者可选的调试流程。运行 `./dev ai remote` 可切回默认的寻星云服务。需要本机调试时，先在电脑上启动本机配置页并保存模型设置。连接已授权 USB 调试的手机，安装并启动新调试包后，在仓库根目录执行 `./dev ai`。多台设备时先设置 ANDROID_SERIAL。脚本将手机的 8787 端口通过 ADB 转发到电脑的同一端口，只将本地服务的访问令牌写入应用私有文件。配对时会验证本机网关令牌，不调用模型。后台每两秒检查一次同一台设备的转发，短暂断线会自动恢复。连续离线超过两分钟后后台退出，重新连接或更换令牌后请再运行 `./dev ai`。手机在线时可用 `./dev ai stop` 停止自动恢复并移除转发。

点击「工具」里的角色名，或双击星图打开对话框。默认与北落师门对话。留空发送「你的光要走多远，才能遇见我？」时，北落师门会讲起约 25 光年的距离和星光出发那年的一件往事。手机按星图当地年份倒推 25 年，缺少当年记录时交给 AI 回答。问「今晚月亮几点升起？」会按星图时刻和观测地查询。想直接转动星图，可输入「找到天狼星并居中」。关闭面板可查看星图，已发送的请求仍会继续。重新打开可接着问「它在哪个星座？」。点「新对话」清空当前页面的记录和上下文，保留星图视角。

`interface.assistantByStyle` 可为不同界面指定角色。小王子和浮光默认用北落师门（`fomalhaut`），Kitty 用哆啦美（`cat`）。想改回列那狐或苏东坡，可设置 `prince = "fox"` 或 `mist = "dongpo"`。切换界面会保留对话，下一条消息交给新角色。手机直连和网关共用 [北落师门提示词](src/fomalhaut-prompt.ts)，分别在 `web/src/custom-ai.ts` 和 `scripts/sky-model.cjs` 中追加各自的工具规则。

北落师门的模板包含共用规则、人格设定和对话示例。定稿时将[审阅页](../scripts/persona-review.html)中北落师门的完整提示词同步到 `fomalhautPrompt`，不包含审阅意见或网页试聊专用限制。按[测试标准](../TESTING.md)重新生成 JS，运行 `./dev test js custom-ai sky-server persona-review`。手机直连需重新打包安装，网关需一并部署 `scripts/sky-model.cjs` 和 `web/assets/js/fomalhaut-prompt.js` 后重启服务。

页面重载或应用进程结束后，手机不保留本页历史。界面最多显示 20 组消息，默认向模型提供最近 10 轮成功问答和操作摘要，可通过 `features.aiChat.historyTurns` 设置 0–20，0 关闭记忆。长回复截取前 3000 个字符，接近请求体限制时优先舍弃较早的轮次。更换模型前请先清空对话，以免将历史发给新的服务商。聊天内容、视角和工具结果会经所选服务发给已配置的模型，可能产生费用。通过网关连接时手机不保存模型密钥。

寻星内置网关将每轮完成的提问、回答、角色和时间保留 30 天。点「新对话」或关闭本地记忆不会删除这些记录。自托管网关通过 `SKY_CHAT_DB` 单独开启，详见[对话记录](../scripts/deploy/README.md#对话记录)。手机自定义 AI 直连不经过该网关。

入口受 features.aiChat 和 features.skyTools 控制。菜单位置由 layout.top 中的 aiChat 配置。升级时，旧的可见首页入口会移到工具菜单。仅调试版支持 USB 配对。普通网页不显示手机聊天入口。浏览器模拟测试运行 `node scripts/test-phone-chat.cjs`。

### 逐句审阅推荐语

在仓库根目录运行 `node scripts/chat-review.mjs`，浏览器打开生成的 `build/chat-review.html` 即可离线审阅。命令末尾可附旧版 `chat-prompts.json` 的路径，按语言、角色和同组序号对照，序号相同的问句可能讨论不同话题。

页面按语言分别保存改写、批注和审阅意见。批注只保存在当前浏览器，换设备或交还意见时选「导出审阅稿」。导出的审阅稿可在同版问句库中导入。下载问句库会保留未审和需修改的问句，剔除建议删除的轮换项，四个角色都需保留开场白。网页不会改写应用文件。要更新应用可用现有的 `python3 scripts/chat-picker.py` 编辑器，或核对下载的问句库后替换 `web/assets/chat-prompts.json`，按需同步内置备用问句并重新打包。

### 星际游览

开启 `features.tour` 和 `features.search` 后，在手机的星图 AI 里输入「带我游历冬季大钻石」或「我要找冬季大钻石」。第一站先看六星全景，沿金线找到北河三。点「下一站」平移到小犬座的南河三，再点一次移到天狼星。逐星换站保留当前缩放，点「上一站」可回看。最后点「看全景」回到整颗钻石。全景视场角由 `features.tour.winterFov` 设置，默认 92°。输入「带我游览太阳系行星」可依次看水星、金星、火星、木星和土星。这些口令在手机上离线可用。也可以打开「搜索天体」，直接选择内置路线。

游览会临时隐藏地景和日光，不调整观测地点和日期。设好观测地点后，卡片会提示白昼或地平线下的目标。拖动星图后可点准星回到本站。点扬声器可听设备的离线语音朗读，换站或退出即停止。设备缺少对应语音时可阅读文字。

连接模型后，可以说「带我依次看火星、木星和土星，每站讲一个辨认线索」。模型一次安排好路线和每站的讲解，换站无需再请求模型。星图中居中显示的目标在当地可能还没升起。

在离线控制台或 MCP 中，`sky_tour` 启动内置路线，`sky_tour_custom` 接受 1–40 字的标题和 2–12 站。每站的 `target` 填星表中恒星、日月或行星的准确名称或 ID，`intro` 填 1–200 字的纯文本讲解。可用 `sky_search` 先核对名称。

```jsonl
["sky_tour",{"route":"winter-hexagon"}]
["sky_tour_step",{"action":"next"}]
["sky_tour_step",{"action":"previous"}]
["sky_tour_step",{"action":"recenter"}]
["sky_tour_step",{"action":"exit"}]
["sky_tour",{"route":"planets"}]
["sky_tour_custom",{"title":"火星与木星","stops":[{"target":"Mars","intro":"先找火星暖红的色调。"},{"target":"Jupiter","intro":"再看木星，和刚才的火星比一比颜色。"}]}]
```

游览动作返回 `tour`。其中 `index` 从 1 开始，`count` 为总站数，`overview` 表示是否在看全景。退出后 `tour` 为 `null`。用户可自行换站，追问时用 `sky_state` 读取最新的 `state.tour`。每次只按用户要求前进或后退一站。

### 用 MCP 批量制作游览

给已连接寻星的 AI 一句话就能开始制作。

> 帮我做一组冬夜辨星游览，主题是冬季大三角、猎户的肩与脚、双子座的两兄弟。每条从最容易认的星开始，每站写一句辨认提示，再引向下一站。先查星表，最后用 sky_tour_batch 一次保存，暂时不要播放。

AI 负责编排和撰写，寻星用本地星表核对目标。要在手机上保存，用 `--android` 连接正在前台运行的调试版。保存后，打开「工具 → 搜索天体」可直接选路线，也能输入标题筛选。在手机上对北落师门说「我要找冬季大三角之旅」可以离线打开同名路线。播放从第一站开始，点「下一站」继续。

下面是一次 `sky_tour_batch` 调用的参数示例。

```json
{
  "tours": [
    {
      "id": "winter-triangle",
      "title": "冬季大三角之旅",
      "stops": [
        {"target": "天狼星", "intro": "先找夜空中最亮的恒星。把它记作三角形的第一个角。"},
        {"target": "南河三", "intro": "从天狼星向北看，找到小犬座的南河三。还差一颗颜色偏红的星。"},
        {"target": "参宿四", "intro": "猎户肩头的参宿四泛着橙红色。把它连回天狼星，冬季大三角就闭合了。"}
      ]
    },
    {
      "id": "orion-pair",
      "title": "猎户的肩与脚",
      "stops": [
        {"target": "参宿四", "intro": "找到猎户腰带上排成一线的三颗星。先看腰带一侧的橙红色肩星。"},
        {"target": "参宿七", "intro": "斜着越过腰带，就到了猎户脚边。对比刚才的肩星，参宿七的蓝白色显眼吗？"}
      ]
    }
  ]
}
```

- 每批 1–20 条，本机最多保存 128 条。每条的 `id` 由小写字母开头，只用小写字母、数字和连字符，最长 40 字符。标题、目标和讲解的长度限制与 `sky_tour_custom` 相同。每条路线中同一颗星只能出现一次。
- 成功时 `saved` 列出新增路线，原样重试的路线在 `unchanged` 中。不能覆盖既有 ID 或重用标题。失败时整批不写入。目标错误会给出 `route`、从 1 开始的 `stop` 和原始 `target`。可先用 `sky_search` 核实，改好后整批重试。
- `sky_tour_list` 传 `{}` 查看目录。`sky_tour_read` 传 `{"route":"winter-triangle"}` 读回各站的标准 ID 和讲解。要播放时，给 `sky_tour` 传相同参数。保存、列出和读回都不会打断当前游览。
- 桌面 MCP 和桌面离线控制台共用 `$XDG_DATA_HOME/xunxing/tours.json`，未设置时使用 `~/.local/share/xunxing/tours.json`。手机和普通浏览器各自在本地保存，不会自动同步。跨设备复制时，将读回的自制路线 `itinerary` 放进目标端的 `tours` 数组。若另一会话已更新目录，重启当前 MCP 后重试。
- 开启 `features.tour`、`features.search` 和 `features.skyTools`。将 `features.tour.allowBatch` 设为 `false` 可禁止批量写入，已保存的路线仍能观看。

## 通过 MCP 控制整张星图

已安装上文 Playwright Core 的电脑可使用 [MCP stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)。手机打开寻星调试版、允许 ADB，客户端启动命令用 node，参数为仓库中 scripts/sky-mcp.cjs 的绝对路径和 --android。多台设备时在客户端环境设置 ANDROID_SERIAL。不传 --android 则打开独立 Chrome 星图。MCP 客户端自己负责模型，无需配置本机模型密钥。服务仅用标准输入输出，支持 initialize、ping、tools/list、tools/call。仅将它提供给信任的客户端。

手机聊天、电脑配置页和 MCP 共用同一份工具定义。原有视角、搜索、夜视和倍速工具继续可用。

| 需求 | 工具与行为 |
| --- | --- |
| 找星座 | `sky_search` 可用中文名、英文名或缩写查全部 88 个星座。例如「小犬座」「Canis Minor」「CMi」均返回 `CMi`。问「小犬座在哪里」会直接调用 `sky_center` 居中。明确说「只告诉我方位，不要转动星图」时用 `sky_position` 查询。百科关闭或缺少条目时仍可查找。 |
| 查询目标 | `sky_position` 按 `id` 查目标的星座、方位角、高度角、是否在地平线上和画面内。`sky_separation` 传 `id` 和 `otherId`，返回两者在天球上的角距（度）。星座以名称锚点代表。 |
| 找亮星 | `sky_visible` 的 `scope` 取 `view`（画面内，遵守星图当前星等筛选）或 `sky`（全天），`limit` 填 1–20。只取地平线以上，按视星等从亮到暗列出恒星，另列日月行星。 |
| 规划观测 | `sky_plan` 按 `id` 估算从星图时刻开始 24 小时内的升落、最高点和夜间窗口。每个窗口有自己的最高点。时间戳使用 UTC，`timezone` 是设备时区。 |
| 读百科与辨星 | `sky_read` 传条目 `id`，读取当前语言的简介、事实、关联条目和辨星图形，未收录时返回 `no_entry`。`sky_guides` 按中英文名称搜索图形，`query` 填 `*` 最多列出 12 个。只有 `sky_guide` 会按返回的 `id` 展开百科、居中并点亮星群。 |
| 跟踪与缩放 | `sky_track` 的 `on` 设置是否持续跟踪已选天体。尚未选择时先用 `sky_center`。开启时退出举机跟随，关闭时保留选中目标。`sky_zoom` 的 `fov` 直接指定视场角，越小越放大，保留跟踪和朝向。 |
| 相对调时 | `sky_shift` 的 `minutes` 填整数，正值快进，负值后退。保留暂停或当前倍速，越过配置的年份范围时返回 `time_out_of_range`。 |
| 改观测地 | sky_cities 列出离线城市。sky_city 按城市设置，sky_coordinates 按用户给定经纬度设置，sky_gps 请求手机系统定位。无法定位时保留原值。 |
| 查天气 | sky_weather 的 city 填城市名或 current。不改变观测地。查询现实天气和未来七天中的推荐时段，使用 Open-Meteo，传两位小数经纬度。网络不可用时返回错误。 |
| 改时间 | sky_time 使用手机本地时间 YYYY-MM-DDTHH:mm，保留当前倍速。sky_speed 接受 −1101 至 2003 的整数，负数后退，正数前进，0 暂停，sky_live 恢复现在和 1 倍速。 |
| 改外观 | sky_layer 控制星座名称、插画、连线和边界。sky_adjust 调亮度、星等、面板透明度和模糊。sky_accent 设置强调色。sky_layout 的 mode 选择 bottom（底部横排）、top（顶部横排）、left（左侧竖排居中）、right（右侧竖排居中）或 free（自由排版）。sky_dock 控制自由排版和底部横排。sky_move 切到自由布局后用百分比移动主页按钮，拒绝重叠。沿排版方向拖动可以换序。工具菜单的「自动重排」也可切换排版。sky_home 可临时隐藏首页控件，保留 AI 入口，点星空恢复。sky_theme 可切换配置中已登记的主题，sky_adjust 的 artOpacity 调整插画透明度。 |
| 其他功能 | sky_switch 切换音乐、跟随、方位、星名、大气、地景、银河和彩色星点，后六项为本次会话开关。黄道线用 ecliptic，开关随偏好保存。sky_terrain 更换地景，sky_details 打开百科，sky_panel 打开指定面板。 |

sky_state 的 display 可查询当前外观。恢复默认面板样式可要求「强调色改回 #e4c592，面板不透明度 0.68，模糊 12」。启用记忆偏好时，观测地、外观、图层与按钮位置等会随应用配置保存。模型只调用登记的动作，无法执行任意脚本、改系统权限或获取密钥。

### 让北落师门查自己的位置

先设置观测地。下面是离线控制台可直接输入的示例。MCP 客户端将每行第一项作为工具名，第二项作为参数。查询不改变时间、跟踪或视角。

```jsonl
["sky_search",{"query":"北落师门"}]
["sky_position",{"id":"HIP 113368"}]
["sky_plan",{"id":"HIP 113368"}]
["sky_visible",{"scope":"view","limit":5}]
["sky_separation",{"id":"HIP 113368","otherId":"Moon"}]
```

上述四种观测查询依赖 `features.search`。缺少地点时返回 `location_required`，不会自动申请 GPS。离线计算使用星图的模拟时间、星表和近似星历，方位角从北向东计。星图可能正在加速或倒放，查现实天气前请先核对日期。计划超出可用年份（默认 1800–2050）时返回 `time_out_of_range`。

`sky_plan` 以 5 分钟为间隔采样，再细化升落和极值。仅当目标高于几何地平线、太阳低于地平线的角度超过 `features.skyTools.sunBelow`（默认 12°）时才列入 `windows`。窗口可能为空或跨日。结果未计入天气、地形、光污染或大气折射，不能保证肉眼可见。

要在星图上演示，按需调用以下操作。查看百科或检索图形不会自动点亮。

```jsonl
["sky_read",{"id":"Ori"}]
["sky_guides",{"query":"腰带三星"}]
["sky_guide",{"id":"Ori"}]
["sky_center",{"id":"HIP 113368"}]
["sky_track",{"on":true}]
["sky_zoom",{"fov":25}]
["sky_shift",{"minutes":90}]
["sky_track",{"on":false}]
```

### 特殊天体

开启 features.discovery 后，手动搜索「最大」「最远」「孤独」或名称可查看三组离线资料。点照片放大，再点收起。× 移除临时标记。星图只标出方向，不增加恒星亮点。资料来源见 [观测照片与坐标](assets/discovery/CREDITS.md)。

- `sky_discover` 接受 query，传专题、名称或 `*`。返回 matches，含 J2000 赤经赤纬（度）、中英文说明、核验日和来源。空数组表示未收录。查询不改视角。
- 用户要求展示时，将返回的 id 交给 `sky_center`，可用 `sky_position` 查询地平高度。需开启 search。位置类型为 marker，星等为空。
- `sky_locate` 需要 search 和 discovery。传 ra（0–360 度）、dec（−90 至 90 度）和 label，替换上一个自定义标记。返回 state，selected 为 J2000。越界返回 invalid_arguments。关闭功能返回 feature_disabled。请勿用模型猜测的坐标。
