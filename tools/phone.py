"""Discover the live-capture service and connect to its pinned Termux SSH host."""
import argparse
import http.client
import ipaddress
import json
from pathlib import Path
import re
import socket
import subprocess
import sys
import time

MAGIC = b'LIVE-CAPTURE-DISCOVER-v1'
PORT = 8766
PROFILE = Path.home() / '.ssh' / 'live-archive-phone.conf'
KNOWN = PROFILE.with_suffix('.known_hosts')
PC_CACHE = Path.home() / '.live-capture-pc' / 'discovered.json'
CACHE = Path.home() / '.live-archive' / 'phone.json'


def lan_ip(value):
    try:
        ip = ipaddress.IPv4Address(value)
    except ValueError:
        return None
    if any(ip in net for net in PRIVATE):
        return str(ip)
    return None


PRIVATE = tuple(map(ipaddress.ip_network, ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16')))


def targets():
    # 与 live-capture PC 工具共享最近一次发现的地址，只作询问目标，不直接信任。
    yield '255.255.255.255'
    try:
        cached = json.loads(PC_CACHE.read_text(encoding='utf-8'))
        hint = lan_ip(str(cached['host']).split(':')[0])
        if hint:
            yield hint
    except (OSError, ValueError, TypeError, KeyError):
        pass
    try:
        ips = socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        return
    for ip in ips:
        if lan_ip(ip):
            yield ip.rsplit('.', 1)[0] + '.255'


def neighbors():
    """只读 Windows 已有的 ARP 缓存，无需向其他设备发请求。"""
    if sys.platform != 'win32':
        return {}
    try:
        output = subprocess.check_output(['arp.exe', '-a'], timeout=3,
                                         stderr=subprocess.DEVNULL).decode('ascii', 'ignore')
    except (OSError, subprocess.SubprocessError):
        return {}
    return {ip: mac.lower() for ip, mac in re.findall(
        r'^\s*([\d.]+)\s+([\da-fA-F]{2}(?:-[\da-fA-F]{2}){5})\s+', output, re.M)
        if lan_ip(ip) and mac.lower() not in ('ff-ff-ff-ff-ff-ff', '00-00-00-00-00-00')}


def healthy(ip):
    # lan_ip 是手机进程启动时的旧值，只看实际响应地址和应用标识。
    conn = http.client.HTTPConnection(ip, 8765, timeout=1)
    try:
        conn.request('GET', '/api/health')
        response = conn.getresponse()
        data = json.loads(response.read(4096))
        return (response.status == 200 and isinstance(data, dict)
                and data.get('ok') is True and data.get('app') == 'live-capture')
    except (OSError, ValueError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def cached_phone():
    try:
        info = json.loads(CACHE.read_text(encoding='utf-8'))
        ip = lan_ip(info['ip'])
    except (OSError, ValueError, KeyError, TypeError):
        return None
    if ip and healthy(ip):
        return ip
    if info.get('mac'):
        for candidate, mac in neighbors().items():
            if mac == info['mac'] and candidate != ip and healthy(candidate):
                return candidate
    return None


def remember(ip):
    """只在固定主机公钥验证成功后调用。缓存写入失败不影响拉取。"""
    try:
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        CACHE.write_text(json.dumps({'ip': ip, 'mac': neighbors().get(ip)}), encoding='utf-8')
    except OSError:
        pass


def discover():
    previous = cached_phone()
    if previous:
        return previous
    # 手机换网后服务启动时记录的 lan_ip 可能过期，连接实际应答的源地址。
    found = set()
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        destinations = set(targets())
        for _ in range(2):
            for target in destinations:
                try:
                    sock.sendto(MAGIC, (target, PORT))
                except OSError:
                    continue
            deadline = time.monotonic() + 1.2
            while (remaining := deadline - time.monotonic()) > 0:
                sock.settimeout(remaining)
                try:
                    payload, (src, port) = sock.recvfrom(2048)
                except (TimeoutError, ConnectionResetError):
                    break
                if port != PORT or not lan_ip(src):
                    continue
                try:
                    data = json.loads(payload)
                except ValueError:
                    continue
                if isinstance(data, dict) and data.get('app') == 'live-capture':
                    found.add(src)
            if found:
                break
    if not found:
        raise RuntimeError('未发现 live-capture。请检查同一局域网和采集服务，或运行 python tools/phone.py --ip 手机当前IP 重新验证。')
    if len(found) > 1:
        raise RuntimeError('发现多个 live-capture 服务，请只保留目标手机在线后重试。')
    return found.pop()


def ssh_command(ip=None):
    if not PROFILE.is_file() or not KNOWN.is_file():
        raise RuntimeError('缺少手机 SSH 配置或受信主机公钥，见 docs/pipeline/PHONE.md。')
    if ip is None:
        ip = discover()
    elif not lan_ip(ip) or not healthy(ip):
        raise RuntimeError('指定地址不是可用的局域网 live-capture 服务。')
    return ['ssh', '-F', str(PROFILE), '-T', '-o', 'BatchMode=yes',
            '-o', 'ConnectTimeout=8', '-o', 'StrictHostKeyChecking=yes',
            '-o', 'HostKeyAlias=live-archive-phone', '-o', 'CheckHostIP=no',
            '-o', 'GlobalKnownHostsFile=none', '-o', 'UpdateHostKeys=no',
            '-o', 'UserKnownHostsFile=~/.ssh/live-archive-phone.known_hosts', ip]


def export_command(target):
    # 旧版 config.toml 的默认别名平滑迁移；保留其他显式指定的 SSH 目标。
    if target not in ('auto', 'v20'):
        return ['ssh', '-o', 'ConnectTimeout=15', target]
    try:
        return ssh_command()
    except (OSError, RuntimeError) as exc:
        raise SystemExit(str(exc)) from exc


def main():
    parser = argparse.ArgumentParser(description='自动发现采集手机并核验 SSH 主机密钥')
    parser.add_argument('--python', action='store_true', help='从标准输入读取手机端 Python 查询')
    parser.add_argument('--ip', help='用当前手机 IP 验证并更新本机地址缓存')
    args = parser.parse_args()
    try:
        cmd = ssh_command(args.ip)
        if args.python:
            return subprocess.call([*cmd, 'python3 -'])
        result = subprocess.run([*cmd, 'true'], timeout=15)
    except (OSError, RuntimeError, subprocess.TimeoutExpired) as exc:
        raise SystemExit(str(exc)) from exc
    if not result.returncode:
        remember(cmd[-1])
        print('手机 SSH 验证通过：' + cmd[-1])
    return result.returncode


if __name__ == '__main__':
    sys.exit(main())
