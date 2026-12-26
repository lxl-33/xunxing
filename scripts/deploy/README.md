# 寻星 AI 服务

本文介绍内置网关的部署和调试。要在手机上直接使用自己的模型，请看[自定义 AI 设置](../../README.md#在手机上直接设置)。启用后手机直连所填接口，网关与调试配对暂时停用。

正式版使用 `POST https://xunxing.space/v1/sky`。Caddy 通过 TCP 443 上的 TLS-ALPN-01 自动签发和续期证书。域名应直连这台主机，不能让其他代理终止证书验证连接。80 保持关闭，8787 只监听回环地址。浏览器直接打开根路径返回 404，没有有效签名或调试令牌的请求返回 401。

## 用 IP 内测

IP 入口的访问范围由服务器配置控制。调试版默认请求 `POST https://121.43.146.151/v1/sky`，沿用设备签名和限额。Caddy 自动续期 Let's Encrypt 短期 IP 证书，客户端正常校验证书。来源限制只作用于 IP 入口，正式版始终使用域名。

新安装的调试版读取 `web/assets/xunxing.config.toml` 中的 `native.debugAiIp`。设为 `false` 可切回域名，省略或设为 `true` 使用 IP。覆盖安装会保留手机配置，可用 `./dev config get > phone.toml` 导出，在 `[native]` 下设置 `debugAiIp = false`，再用 `./dev config put < phone.toml` 导入并重启。若曾启用本地或隧道调试，请先用 `./dev ai remote` 清除覆盖。

在服务器的部署目录运行 `sudo bash public-ai.sh` 可长期允许所有 IPv4 访问 AI 接口。脚本保留设备签名和用量限制，重启后继续生效。运行 `sudo bash public-ai.sh disable` 恢复原白名单。开放期间其他人也能消耗模型额度，请监控用量。下列白名单示例适用于未启用长期开放的服务器。

以下路径用于新部署。现有服务器若仍运行 `fieldsky.service`，应继续使用其原有程序、密钥和数据目录。切勿在同一端口同时启动两份网关。迁移前先备份配置、令牌和 SQLite 数据，停服后再切换目录、服务和 Caddy 环境变量。

切换 Wi-Fi 或移动网络后，如需更换允许访问的公网出口，在服务器运行 `sudoedit /etc/systemd/system/caddy.service.d/xunxing-test.conf`，将示例地址换成测试网络的公网 IPv4。

```ini
[Service]
Environment=XUNXING_TEST_IP=192.0.2.10
```

运行 `sudo systemctl daemon-reload && sudo systemctl reload caddy` 使变更生效。从测试网络运行 `curl -sS -o /dev/null -w '%{http_code}\n' -X POST https://121.43.146.151/v1/sky`，未签名应返回 401，其他公网来源应返回 404。结束内测时移除该环境变量并执行相同的重载命令，IP 接口将只允许本机回环访问。

## 修改模型和密钥

用 `ssh xunxing` 登录。运行 `sudoedit /etc/xunxing/gateway.env`，参考仓库模板 [gateway.env.example](gateway.env.example)。设置供应商、模型和 API 密钥，文件由 root 持有，权限 0600。默认使用 DeepSeek 官方地址，切换供应商时检查 SKY_BASE_URL。变更后执行以下命令，重启会清空进行中的工具调用。

```sh
sudo systemctl restart xunxing
sudo systemctl is-active xunxing caddy
curl -sS -X POST -w ' HTTP %{http_code}\n' https://xunxing.space/v1/sky
```

Android 用户安装后直接使用，模型密钥只在服务端配置。为兼容命令行和调试隧道，另将访问令牌存放在服务器的 `/etc/xunxing/client.token`，仅允许 root 与管理员专用组 lxluuu 读取，权限 0640。替换令牌时在服务器执行以下命令，随后更新使用这个令牌的调试客户端，不影响自动签名的手机。

```sh
sudo sh -ec 'umask 077; cd /etc/xunxing; openssl rand -hex 32 > client.token.new; chgrp lxluuu client.token.new; chmod 0640 client.token.new; mv client.token.new client.token'
sudo systemctl restart xunxing
```

未启用手机自定义 AI 时，调试版可使用寻星云服务、寻星 SSH 隧道和本机服务。已停用的配对会在联网前返回 401。运行 `./dev ai remote` 可清除调试配对，恢复手机自动签名。`./dev ai tunnel` 临时改用 USB 和 SSH，`./dev ai stop` 关闭转发。协议与工具见 [GPT.md](../../web/GPT.md)。

## 免配对和限额

首次提问时，Android 在系统密钥库生成 P-256 密钥。请求携带公钥、时间戳、随机数、应用范围内的设备标识摘要和签名。网关验证请求路径、设备摘要及原始正文，允许 5 分钟时钟误差，拒绝已使用的随机数。后续游标只能由同一公钥和设备使用一次。匿名签名只能证明请求者持有相应私钥，无法认证正版 APK 或真实身份。更换设备身份和来源地址仍可能绕过单项限制。

以下均在服务器的 `gateway.env` 配置，修改后重启 xunxing。每日额度于北京时间零点重置，分钟额度使用连续 60 秒窗口。收到有效新提问时扣一次，即使随后模型超时也计数。一次提问的多轮工具回复不重复扣提问次数。HTTP 429 的 Retry-After 表示建议等待秒数。

| 范围 | 每分钟 | 每天 | 配置前缀 |
| --- | ---: | ---: | --- |
| 设备摘要与安装公钥分别计数 | 8 | 50 | SKY_DEVICE |
| 公网 IPv4 或 IPv6 /64 | 40 | 100 | SKY_IP |
| 全站提问 | 150 | 5000 | SKY_SITE |
| 全站实际模型调用 | 100 | 2000 | SKY_MODEL |

- 各前缀分别加 `_MINUTE` 和 `_DAY`。同一网络每小时最多接入 20 个新安装密钥（SKY_IP_NEW_KEYS_HOUR）。已配对的旧客户端共用一份设备额度，也受网络和全站限制。
- 全站最多同时保留 32 个会话，单设备最多 2 个，同一网络最多 10 个。未认证流量也受入口限制。模型调用前独立记账，单轮请求最多 96 KiB，输出默认上限 2048 tokens（SKY_OUTPUT_TOKENS）。这是调用量保护，实际费用取决于模型和输入输出长度。
- 仅信任由直连 Caddy 覆盖的 X-Sky-IP。若前置 CDN 或其他代理，需先配置可信来源并复核真实 IP，否则不同用户会共享代理的限额。禁止公开 8787。
- systemd 设置 SKY_USAGE_DB 指向 `/var/lib/xunxing/usage.sqlite`。此库只保存加盐后的标识、限额事件和防重放记录。事件保留约 24 小时，随机数约 10 分钟，在后续请求中清理。单进程运行，重启保留计数。未配置该路径的开发服务只接受旧的令牌方式。

## 对话记录

寻星内置网关已启用问答记录。自托管时默认关闭。要开启，在 `/etc/xunxing/gateway.env` 中加入以下两行，执行 `sudo systemctl restart xunxing`。请向使用者说明记录范围和保留时间。

```ini
SKY_CHAT_DB=/var/lib/xunxing/chat.sqlite
SKY_CHAT_RETENTION_DAYS=30
```

网关处理完一轮对话后，向 `chat_turns` 写入一条记录，包含编号、完成时间（Unix 秒）、角色、原始问题和最终非空回答。经过网关的签名请求和令牌请求都适用。工具往返只记一次，鉴权或模型失败、中途放弃的请求不记。不会另存客户端附带的历史、工具参数和结果、推理过程、密钥、IP 或设备标识。问答原文可能含有用户输入或回答中引用的敏感信息。

服务器管理员可用以下命令只读查看最近 20 条，按写入顺序倒排，每行一个 JSON 对象，显示北京时间。末尾条数可选，范围为 1–1000。没有对外查询接口。

```sh
sudo /opt/xunxing/bin/node /opt/xunxing/scripts/sky-chat-log.cjs /var/lib/xunxing/chat.sqlite 20
```

- 使用与配额库分开的 SQLite 文件。问答以明文存储，目录权限 0700，文件权限 0600。已有文件对组或其他用户开放、路径不可写或保留天数无效时，网关启动会报错。运行中单次写入失败会输出不含正文的告警，仍正常返回回答。
- 保留天数为正整数，默认 30 天。启用期间在启动时和每小时清理一次过期记录。移除 `SKY_CHAT_DB` 并重启可停止记录，同时停止自动清理，已有数据库仍保留。客户端的「新对话」和 `historyTurns` 只影响本地上下文。
- 本机配置页、手机自定义 AI 直连、电脑直接请求模型及完全离线的操作不会把问答发到此网关。

## 星语反馈

网关可选记录星语的喜好和不喜欢反馈。客户端只发送句库稳定键、`like`、`dislike` 或 `clear`，以及界面语言，不发送用户输入、位置或设备标识。启用记录时，在 `/etc/xunxing/gateway.env` 中加入以下配置并重启服务。

```ini
SKY_FEEDBACK_DB=/var/lib/xunxing/verse-feedback.sqlite
SKY_FEEDBACK_RETENTION_DAYS=90
```

管理员可用以下命令查看最近记录。句库稳定键可与当前 `verses.json` 对照，按 `reaction` 汇总差评条目。

```sh
sudo /opt/xunxing/bin/node /opt/xunxing/scripts/verse-feedback-log.cjs /var/lib/xunxing/verse-feedback.sqlite 100
```

反馈接口是 `POST /v1/verse-feedback`，服务未配置 `SKY_FEEDBACK_DB` 时仍返回成功但不落库。记录文件与问答库分开保存，权限为 0600，并按保留天数清理。

## 服务文件和验证

- 使用 Node.js 24，程序路径为 `/opt/xunxing/bin/node`。手动安装的运行时需要定期核对安全更新。将仓库的 `scripts/sky-server.cjs`、`scripts/sky-model.cjs`、`scripts/sky-access.cjs`、`scripts/sky-chat-log.cjs` 和 `web/assets/js` 中依赖的模块按原目录结构部署到 `/opt/xunxing`，由 root 持有，服务用户只读。先运行 `./dev test service`。
- 将 [xunxing.service](xunxing.service) 安装为 `/etc/systemd/system/xunxing.service`，配置文件目录权限为 root:lxluuu 0750。systemd 启动时读取环境文件，通过 LoadCredential 交付客户端令牌。修改单元后运行 `sudo systemctl daemon-reload` 和 `sudo systemctl restart xunxing`。
- 使用 Caddy 2，将 [Caddyfile](Caddyfile) 安装到 `/etc/caddy/Caddyfile`。运行 `sudo caddy validate --config /etc/caddy/Caddyfile` 后再 `sudo systemctl reload caddy`。首次部署执行 `sudo systemctl enable --now xunxing caddy`。
- 代理和服务日志中禁止输出原始请求正文和认证头。不要将模型密钥或调试令牌打入 APK。模型调用可能产生费用。
