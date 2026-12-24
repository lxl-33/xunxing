# 让手机直接连接自己的 AI 网关

个人使用可以直接在手机上[连点七下设置模型](../README.md#在手机上直接设置)，不需要服务器或重新打包。本文介绍如何为多台设备统一管理密钥和额度。你需要一台手机能访问的服务器、自己的 HTTPS 域名和自行编译的 APK。

手机将问题发送到你的 `POST /v1/sky`。仓库里的 [Node.js 网关](../scripts/sky-server.cjs) 验证设备签名、调用模型，把要执行的星图操作交还手机。模型密钥只交给网关。

| 地址 | 由谁使用 | 示例 |
| --- | --- | --- |
| 寻星网关的完整地址 | Android 客户端 | `https://sky.example.org/v1/sky` |
| 模型接口根地址 | 网关的 `SKY_BASE_URL` | `https://ai.example.org/v1` |

请把示例域名换成自己的。这里修改的是内置网关地址，使用寻星协议。手机开发者模式里的「自定义 AI」才接受模型接口地址。

## 1. 在服务器上启动网关

准备 Node.js 24 和一份仓库副本。以下 Bash 示例用于前台试运行，使用支持工具调用的 Chat Completions 兼容模型。在服务器的仓库根目录运行，按提示填写模型信息。

```bash
(
  set -eu
  umask 077
  export SKY_PROVIDER=chat SKY_PORT=8787
  read -rp '模型接口根地址（含版本前缀） ' SKY_BASE_URL
  read -rp '模型 ID ' SKY_MODEL
  read -rsp '模型 API Key ' SKY_API_KEY
  echo
  export SKY_BASE_URL SKY_MODEL SKY_API_KEY
  export SKY_TOKEN="$(node -p "require('node:crypto').randomBytes(32).toString('hex')")"
  mkdir -p "$HOME/.local/share/fieldsky"
  export SKY_USAGE_DB="$HOME/.local/share/fieldsky/usage.sqlite"
  exec node scripts/sky-server.cjs
)
```

- `chat` 会在根地址后追加 `/chat/completions`。若用 DeepSeek 或 OpenAI Responses，将 `SKY_PROVIDER` 换成 `deepseek` 或 `openai`，在根地址提示处直接回车，使用对应的默认地址。非本机接口须用 HTTPS。
- **保留 `SKY_USAGE_DB`。** 网关需要可写的 SQLite 文件来启用手机签名验证、配额和防重放。省略此项时只接受共享令牌，手机签名请求会收到 401。
- 如需记录已完成的问答，在启动命令前添加 `export SKY_CHAT_DB="$HOME/.local/share/fieldsky/chat.sqlite"`。未设置时关闭，启用后默认保留 30 天。配置、查询与清理见[对话记录](../scripts/deploy/README.md#对话记录)。
- `SKY_TOKEN` 是网关要求的独立访问令牌，示例每次启动都会生成新值。手机自己签名，无需得到它。长期运行时由服务管理器保管固定令牌和模型密钥，可参考 [systemd 单元](../scripts/deploy/fieldsky.service)和[环境变量模板](../scripts/deploy/gateway.env.example)，按实际路径部署。

## 2. 配置自己的 HTTPS 入口

网关监听 `127.0.0.1:8787`。在同一台服务器上通过反向代理只开放 `POST /v1/sky`，保留请求正文及 `X-Sky-*` 签名头，读取超时设为 105 秒。由直接接收手机请求的代理覆盖 `X-Sky-IP`，避免客户端自行指定限流地址。不要对外开放 8787 或本机配置页 8788，也不要记录请求正文和鉴权头。

若使用仓库的 [Caddyfile](../scripts/deploy/Caddyfile)，请在副本中保留 `(sky_api)` 和域名站点，将站点名改成自己的域名，删除全局的 `default_sni` 行和整个内测 IP 站点。仓库原配置中的域名、IP 和 SSH 别名属于项目现有部署。多层代理还需按实际网络拓扑处理可信来源。

**设备签名不能限制只有你本人使用网关。** 私人服务可限制到自己的 VPN 或受信网络。公开部署前请设置[调用配额](../scripts/deploy/README.md#免配对和限额)和模型供应商的消费上限。

用下列命令检查自己的 HTTPS 入口。未签名请求应返回 `401`，不会调用模型。此步只能确认入口有鉴权。

```sh
curl -sS -o /dev/null -w '%{http_code}\n' -X POST https://sky.example.org/v1/sky
```

## 3. 让两种构建都使用你的地址

在自己的代码副本中，编辑 [LocalChat.kt](../app/src/main/java/org/xunxing/app/LocalChat.kt)，将文件开头的两项地址一起改为以下形式。这样正式版和调试版都使用自己的域名，旧配置里的 `native.debugAiIp` 也不会把请求送往原内测 IP。

```kotlin
private const val domainUrl = "https://sky.example.org/v1/sky"
private const val testUrl = domainUrl
```

保留路径 `/v1/sky`，手机签名会用到它。只改 `features.aiChat.remoteHost` 不会改变原生请求地址。请勿把 `SKY_API_KEY` 或 `SKY_TOKEN` 写进 APK。

按 [Android 调试版步骤](../README.md#android-调试版)重新构建、安装并启动。全新安装无需配对。已启用的手机自定义 AI 优先级最高，测试网关前请在手机上恢复默认。若覆盖安装保留了旧的 USB 或 SSH 配对，它会优先于新地址。**仅在确认已安装更改过两个地址的新包后**，运行 `./dev ai stop`，再用 `./dev ai remote` 清除旧配对。此命令恢复的是当前 APK 的内置地址，脚本会检查仓库里原有的 `remoteHost` 值。

## 4. 验证实际去向

拔掉 USB，双击星图，清空旧对话，发送「找到天狼星并居中，再解释为什么恒星会闪烁」。确认手机完成操作、你的网关收到 `POST /v1/sky`，并在自己的模型服务中看到调用。以后仅更换模型时，更新服务端配置并重启网关即可。

若收到 401，检查设备时间、`SKY_USAGE_DB` 和代理传递的签名头。429 表示服务繁忙或达到限额。502 时检查模型地址、密钥、模型 ID 和工具调用支持。可在仓库根目录运行 `node scripts/test-sky-server.cjs` 和 `node scripts/test-sky-access.cjs`，用本地模拟请求检查网关协议和手机签名。
