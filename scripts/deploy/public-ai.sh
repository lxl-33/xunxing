#!/usr/bin/env bash
# Run on the gateway host. Keep the original allowlist for rollback.
set -Eeuo pipefail
case ${1:-enable} in
    enable|disable) action=${1:-enable} ;;
    *) echo "用法：sudo bash $0 [enable|disable]" >&2; exit 2 ;;
esac
[[ $EUID == 0 ]] || { echo "请在服务器运行 sudo bash $0 $action" >&2; exit 1; }
file=/etc/systemd/system/caddy.service.d/zz-xunxing-public.conf
config=/etc/caddy/Caddyfile
reload() {
    systemctl daemon-reload && systemctl reload caddy
}
if [[ $action == disable ]]; then
    rm -f "$file"
    reload
    echo '已移除长期开放配置。'
    exit 0
fi
systemctl is-active --quiet caddy
service=xunxing
if ! systemctl is-active --quiet "$service"; then
    service=fieldsky
    systemctl is-active --quiet "$service"
fi
variable=$(sed -nE 's/^[[:space:]]*remote_ip 127\.0\.0\.1 \{\$((XUNXING|FIELDSKY)_TEST_IP):127\.0\.0\.1\}[[:space:]]*$/\1/p' "$config")
[[ $variable == XUNXING_TEST_IP || $variable == FIELDSKY_TEST_IP ]] || { echo '未找到唯一的 AI 白名单配置'; exit 1; }
[[ ! -e $file ]] || { echo '长期开放配置已存在，请先检查当前状态。'; exit 1; }
pid=$(systemctl show "$service" -p MainPID --value)
grep -zq '^SKY_USAGE_DB=.' "/proc/$pid/environ" || { echo '未启用设备签名配额'; exit 1; }
check_auth() {
    [[ $(curl --connect-to 121.43.146.151:443:127.0.0.1:443 --max-time 10 -sS -o /dev/null -w '%{http_code}' -X POST https://121.43.146.151/v1/sky) == 401 ]]
}
check_auth || { echo '签名检查未通过，未改动配置。'; exit 1; }
mkdir -p "$(dirname "$file")"
trap 'rm -f "$file"; reload' ERR
printf '[Service]\nEnvironment=%s=0.0.0.0/0\n' "$variable" > "$file"
reload
systemctl show caddy -p Environment --value | tr ' ' '\n' | grep -Fx "$variable=0.0.0.0/0"
check_auth
trap - ERR
echo 'AI 接口已长期开放所有 IPv4，未签名请求仍返回 401。'
