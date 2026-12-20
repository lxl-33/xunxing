# 寻星 AI 服务

公网只接受 `POST https://xunxing.space/v1/sky`。Caddy 通过 TCP 443 上的 TLS-ALPN-01 自动签发和续期证书。域名应直连这台主机，不能让其他代理终止证书验证连接。80 保持关闭，8787 只监听回环地址。浏览器直接打开根路径返回 404，未带令牌的 POST 返回 401。

## 修改模型和密钥

用 `ssh xunxing` 登录。运行 `sudoedit /etc/fieldsky/gateway.env`，参考仓库模板 [gateway.env.example](gateway.env.example)。设置供应商、模型和 API 密钥，文件由 root 持有，权限 0600。默认使用 DeepSeek 官方地址，切换供应商时检查 SKY_BASE_URL。变更后执行以下命令，重启会清空进行中的工具调用。

```sh
sudo systemctl restart fieldsky
sudo systemctl is-active fieldsky caddy
curl -sS -X POST -w ' HTTP %{http_code}\n' https://xunxing.space/v1/sky
```

只更换模型密钥无需重新配对。配对令牌独立存放在服务器的 `/etc/fieldsky/client.token`，仅允许 root 与管理员专用组 lxluuu 读取，权限 0640。替换令牌时在服务器执行以下命令，随后给所有受信任的手机重新配对。

```sh
sudo sh -ec 'umask 077; cd /etc/fieldsky; openssl rand -hex 32 > client.token.new; chgrp lxluuu client.token.new; chmod 0640 client.token.new; mv client.token.new client.token'
sudo systemctl restart fieldsky
```

新调试包安装后，在电脑仓库根目录执行 `./dev ai remote`。脚本通过本机 SSH 别名 xunxing 读取配对令牌，再以 HTTPS 验证。成功后可拔掉 USB。手机只保存客户端令牌。通过 `./dev ai tunnel` 可临时改用 USB 和 SSH，`./dev ai stop` 关闭转发。协议与工具见 [GPT.md](../../web/GPT.md)。

## 服务文件和验证

- 使用 Node.js 24，程序路径为 `/opt/fieldsky/bin/node`。手动安装的运行时需要定期核对安全更新。将仓库的 `scripts/sky-server.cjs`、`scripts/sky-model.cjs` 和 `web/assets/js` 中依赖的模块按原目录结构部署到 `/opt/fieldsky`，由 root 持有，服务用户只读。先运行 `node scripts/test-sky-server.cjs`。
- 将 [fieldsky.service](fieldsky.service) 安装为 `/etc/systemd/system/fieldsky.service`，配置文件目录权限为 root:lxluuu 0750。systemd 启动时读取环境文件，通过 LoadCredential 交付客户端令牌。修改单元后运行 `sudo systemctl daemon-reload` 和 `sudo systemctl restart fieldsky`。
- 使用 Caddy 2，将 [Caddyfile](Caddyfile) 安装到 `/etc/caddy/Caddyfile`。运行 `sudo caddy validate --config /etc/caddy/Caddyfile` 后再 `sudo systemctl reload caddy`。首次部署执行 `sudo systemctl enable --now fieldsky caddy`。
- 不记录请求正文或认证头。个人服务使用共享令牌，公开分发前还需用户鉴权及用量配额。模型调用可能产生费用。
