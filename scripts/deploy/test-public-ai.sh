#!/usr/bin/env bash
# Run locally. sudo reads the administrator password on the remote TTY.
set -euo pipefail
cd "$(dirname "$0")"
expected=$(sha256sum Caddyfile | cut -d' ' -f1)
remote=$(cat <<'REMOTE'
set -euo pipefail
service=xunxing
variable=XUNXING_TEST_IP
if ! systemctl is-active --quiet xunxing && systemctl is-active --quiet fieldsky; then
    service=fieldsky
    variable=FIELDSKY_TEST_IP
    set -- "$1" "$3"
fi
file=/run/systemd/system/caddy.service.d/zz-xunxing-public-test.conf
unit=xunxing-public-test-restore
restore() {
    rm -f "$file"
    systemctl daemon-reload
    systemctl reload caddy
}
if [[ $1 == stop ]]; then
    if [[ -e $file ]]; then restore; fi
    systemctl stop "$unit.timer" || true
    exit 0
fi
echo "$2  /etc/caddy/Caddyfile" | sha256sum -c -
systemctl is-active --quiet "$service"
systemctl is-active --quiet caddy
grep -q '^SKY_USAGE_DB=.' "/etc/$service/gateway.env"
[[ ! -e $file ]] || { echo "已有临时配置，请先执行 stop"; exit 1; }
mkdir -p "$(dirname "$file")"
# Arm rollback before opening access. /run is also cleared on reboot.
systemd-run --collect --unit="$unit" --on-active=30min --timer-property=AccuracySec=1s \
    /bin/bash -ec 'rm -f "$1" && systemctl daemon-reload && systemctl reload caddy' _ "$file"
trap restore ERR
printf '%s\n' '[Service]' "Environment=$variable=0.0.0.0/0" > "$file"
systemctl daemon-reload
systemctl reload caddy
[[ $(curl --max-time 10 -sS -o /dev/null -w '%{http_code}' -X POST https://121.43.146.151/v1/sky) == 401 ]]
trap - ERR
echo "AI 内测入口已向所有 IPv4 开放，30 分钟后自动恢复。"
systemctl list-timers "$unit.timer" --no-pager
REMOTE
)
case ${1:-start} in
    start|stop) action=${1:-start} ;;
    *) echo "用法：$0 [start|stop]" >&2; exit 2 ;;
esac
# Quote the whole script as one argument to the remote login shell.
printf -v quoted '%s' "${remote//\'/\'\\\'\'}"
legacy=$(sed 's/XUNXING_TEST_IP/FIELDSKY_TEST_IP/g' Caddyfile | sha256sum | cut -d' ' -f1)
ssh -t xunxing "sudo /bin/bash -c '$quoted' _ $action $expected $legacy"
