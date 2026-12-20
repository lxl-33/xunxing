"""Pair a debug build and restore its USB tunnel after brief disconnects."""
import fcntl
import http.client
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from typing import NamedTuple

adb = sys.argv[1]
directory = Path(os.environ.get('XDG_CONFIG_HOME') or Path.home() / '.config') / 'fieldsky'
config = directory / 'local-ai.json'
port = 'tcp:8787'


class Gateway(NamedTuple):
    ssh_host: str
    read_token: str
    remote_prefix: str
    tunnel_prefix: str
    local_port: int


# Each pairing prefix is bound to the same destination in Android LocalChat.kt.
# Separate loopback ports also protect existing pairings when changing sites.
gateways = {
    'xunxing.space': Gateway('xunxing', 'cat /etc/fieldsky/client.token',
                             'xunxing:', 'xunxing-tunnel:', 48788),
    'i-love-ai-api.top': Gateway('i-love-ai-api.top', "sed -n 's/^SKY_TOKEN=//p' fieldsky/gateway.env",
                                 'remote:', 'tunnel:', 48787),
}


def forward(device):
    rules = subprocess.check_output(device + ['reverse', '--list'], text=True, timeout=6)
    existing = [line.split()[-1] for line in rules.splitlines() if line.split()[-2:-1] == [port]]
    if not existing:
        subprocess.run(device + ['reverse', '--no-rebind', port, port], check=True,
                       stdout=subprocess.DEVNULL, timeout=6)
    elif existing != [port]:
        raise SystemExit('手机 8787 端口已有其他转发，未覆盖。')


def watch(device, marker, fd):
    # The parent passes its locked file descriptor. Removing the marker stops us.
    last_seen = time.monotonic()
    while True:
        time.sleep(2)
        if not marker.exists() or not os.path.samestat(marker.stat(), os.fstat(fd)):
            return
        try:
            forward(device)
            last_seen = time.monotonic()
        except (OSError, subprocess.SubprocessError):
            if time.monotonic() - last_seen > 120:
                return


def install_token(device, token):
    subprocess.run(device + ['shell', '-T', "run-as org.xunxing.app sh -c 'umask 077; cat > files/sky-token.tmp && mv files/sky-token.tmp files/sky-token'"],
                   input=token.encode('ascii'), check=True, timeout=8)


def tunnel_args(serial, site):
    # Keep the original socket name only for old, already running tunnels.
    prefix = 'sky-' if site.local_port == 48787 else f'sky-{site.local_port}-'
    socket = directory / (prefix + serial.encode().hex() + '.sock')
    return ['ssh', '-o', 'BatchMode=yes', '-S', str(socket)]


def pair_remote(tunnel):
    import tomllib
    host = tomllib.loads(Path('web/assets/fieldsky.config.toml').read_text())['features']['aiChat'].get('remoteHost')
    if not isinstance(host, str) or host not in gateways:
        sys.exit('请检查 features.aiChat.remoteHost，只支持 ' + '、'.join(gateways) + '。')
    site = gateways[host]
    serial = subprocess.check_output([adb, 'get-serialno'], text=True, timeout=8).strip()
    device = [adb, '-s', serial]
    if host == 'xunxing.space' and not tunnel:
        # Restore the built-in Android signing path after a local debug override.
        install_token(device, '')
        print('已切回寻星 HTTPS 服务。手机会自动签名，无需配对。')
        return
    token = subprocess.check_output(['ssh', '-o', 'BatchMode=yes', site.ssh_host,
                                     site.read_token], text=True, timeout=15).strip()
    if len(token) != 64 or any(c not in '0123456789abcdef' for c in token):
        sys.exit('远程访问令牌格式有误。')
    if tunnel:
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        ssh = tunnel_args(serial, site)
        if subprocess.run(ssh + ['-O', 'check', site.ssh_host], stderr=subprocess.DEVNULL).returncode:
            subprocess.run(ssh + ['-fNM', '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=30',
                                  '-L', f'127.0.0.1:{site.local_port}:127.0.0.1:8787', site.ssh_host],
                           check=True, timeout=20)
        gateway = http.client.HTTPConnection('127.0.0.1', site.local_port, timeout=15)
    else:
        gateway = http.client.HTTPSConnection(host, timeout=15)
    try:
        gateway.request('POST', '/v1/sky', '{}', {'Authorization': 'Bearer ' + token,
                                                 'Content-Type': 'application/json'})
        response = gateway.getresponse()
        if response.status != 400 or json.loads(response.read(512)).get('error') != 'invalid_body':
            sys.exit('远程 AI 鉴权失败，保留原配对。')
    finally:
        gateway.close()
    if tunnel:
        rules = subprocess.check_output(device + ['reverse', '--list'], text=True)
        reverse_port = f'tcp:{site.local_port}'
        if not any(line.split()[-2:] == [reverse_port] * 2 for line in rules.splitlines()):
            subprocess.run(device + ['reverse', '--no-rebind', reverse_port, reverse_port], check=True)
        install_token(device, site.tunnel_prefix + token)
        print('已通过 SSH 配对远程 AI，请保持电脑和 USB 连接。')
        return
    install_token(device, site.remote_prefix + token)
    print('已通过 HTTPS 验证并配对远程 AI，可以断开 USB。')


def pair():
    if not config.is_file():
        sys.exit('请先运行 node scripts/sky-local.cjs 并在 http://127.0.0.1:8788/ 保存模型配置。')
    token = json.loads(config.read_text()).get('SKY_TOKEN')
    if not isinstance(token, str) or len(token) < 32 or not token.isascii() or not token.isalnum():
        sys.exit('本机访问令牌格式有误。')
    # An empty request exercises authentication without calling the model.
    gateway = http.client.HTTPConnection('127.0.0.1', 8787, timeout=4)
    try:
        gateway.request('POST', '/v1/sky', '{}', {'Authorization': 'Bearer ' + token,
                                                   'Content-Type': 'application/json'})
        response = gateway.getresponse()
        if response.status == 401:
            sys.exit('本机令牌不匹配，请重启 node scripts/sky-local.cjs。')
        if response.status != 400 or json.loads(response.read(512)).get('error') != 'invalid_body':
            sys.exit('请检查本机 8787 服务和模型配置。')
    except (OSError, http.client.HTTPException, ValueError):
        sys.exit('无法访问本机 AI 服务，请先运行 node scripts/sky-local.cjs。')
    finally:
        gateway.close()
    serial = subprocess.check_output([adb, 'get-serialno'], text=True, timeout=8).strip()
    device = [adb, '-s', serial]
    forward(device)
    install_token(device, token)
    marker = directory / ('usb-' + serial.encode().hex() + '.lock')
    with marker.open('a') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            pass
        else:
            subprocess.Popen([sys.executable, __file__, adb, '--watch', serial, str(lock.fileno())],
                             pass_fds=(lock.fileno(),), start_new_session=True,
                             stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print('本机 AI 鉴权通过，已配对。后台自动恢复 USB 转发，断开超过两分钟后退出。用 ./dev ai stop 停止。')


try:
    if sys.argv[2:3] == ['--watch']:
        serial = sys.argv[3]
        watch([adb, '-s', serial], directory / ('usb-' + serial.encode().hex() + '.lock'), int(sys.argv[4]))
    elif sys.argv[2:3] in (['remote'], ['tunnel']):
        pair_remote(sys.argv[2] == 'tunnel')
    elif sys.argv[2:3] == ['stop']:
        serial = subprocess.check_output([adb, 'get-serialno'], text=True, timeout=8).strip()
        marker = directory / ('usb-' + serial.encode().hex() + '.lock')
        if marker.exists():
            with marker.open() as lock:
                marker.unlink()
                # Wait for any in-flight forward before removing its rule.
                fcntl.flock(lock, fcntl.LOCK_EX)
        device = [adb, '-s', serial]
        rules = subprocess.check_output(device + ['reverse', '--list'], text=True)
        if any(line.split()[-2:] == [port, port] for line in rules.splitlines()):
            subprocess.run(device + ['reverse', '--remove', port], check=True)
        for site in gateways.values():
            ssh = tunnel_args(serial, site)
            if Path(ssh[-1]).exists():
                subprocess.run(ssh + ['-O', 'exit', site.ssh_host], check=True)
                reverse_port = f'tcp:{site.local_port}'
                if any(line.split()[-2:] == [reverse_port] * 2 for line in rules.splitlines()):
                    subprocess.run(device + ['reverse', '--remove', reverse_port], check=True)
        print('已停止当前设备的 AI 转发。')
    else:
        pair()
except (OSError, subprocess.SubprocessError, http.client.HTTPException, ValueError):
    sys.exit('配对失败，请检查设备授权、调试版安装和 ANDROID_SERIAL。远程配对还需 SSH 和 HTTPS 连通。')
