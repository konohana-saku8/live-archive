# 手机连接与排错

编辑器的「拉取手机库」、动态导出、统计导出共用 `tools/phone.py`。编辑器每次点击都重新发现地址。换 Wi-Fi 或 DHCP 重新分配 IP 后，无需编辑 SSH 别名。

## 首次配置

本机用户目录的 `~/.ssh/` 下保存两个文件，多个工作树可以共用。两者都不入库。

1. `live-archive-phone.conf` 是独立的 OpenSSH 客户端配置。将下方用户名替换为手机 Termux 中 `whoami` 的结果，按实际情况填写端口和已授权的本机私钥路径。无需填写 HostName。

   ```sshconfig
   User <Termux 用户名>
   Port 8022
   IdentityFile ~/.ssh/id_rsa
   IdentitiesOnly yes
   ServerAliveInterval 30
   ServerAliveCountMax 3
   ```

2. `live-archive-phone.known_hosts` 保存手机 **sshd 主机公钥**。在手机 Termux 上运行 `cat "$PREFIX/etc/ssh/ssh_host_ed25519_key.pub"`，通过可信渠道核对并复制公钥，前面加固定名称和一个空格。文件内容示例为 `live-archive-phone ssh-ed25519 <公钥的 Base64 字段>`。不要复制私钥，也不要使用客户端登录公钥替代主机公钥。

电脑运行 `python tools/phone.py`。成功时显示实际 IP，验证命令只在手机执行 `true`。如要在手机执行已审阅的只读 Python 查询，使用 `python tools/phone.py --python` 并从标准输入传入脚本。

## 日常使用

- 编辑器 Pull 使用自动发现，成功提示显示此次连接的 IP。手机 SQLite 以只读模式打开，本机增量写入。
- 在 `config.toml` 的 `[capture]` 中设置 `ssh = "auto"`。旧配置中的默认手机别名也会自动转为发现模式。显式传 `--ssh auto` 可直接启用，`--db PATH` 优先使用本地库。导出顺序见[采集说明第 3 步](../../.skills/live-archive-daily/references/collection.md)。
- 连接验证和 Pull 成功后，在本机 `~/.live-archive/phone.json` 缓存地址及 Windows 可取得的网卡 MAC。下次先请求该地址的 `/api/health`（HTTP 8765）。若不可用，再按 MAC 查 Windows 已有的 ARP 记录并验证候选地址。手机换网后接口里的 `lan_ip` 可能过期，始终使用实际应答地址。
- 上述方式未命中时发送 live-capture 的 UDP 8766 发现请求，并向 PC 工具缓存的地址补发同一请求。只接受带正确应用标识的私网应答，使用应答源 IP。返回的 HTTP 端口与 SSH 端口用途不同。
- SSH 使用独立配置和固定公钥校验，发现请求不发送口令。手机重装或主机密钥变化时，需要在手机上重新核实公钥。

## 连接失败

- 未发现设备时，确认手机和电脑在同一局域网、live-capture 正在运行、路由器未开启客户端隔离。UDP 最多两轮，每轮约 1.2 秒。若手机启用了随机 MAC 或电脑尚无对应记录，且 UDP 无应答，运行 `python tools/phone.py --ip 手机当前IP`。健康检查和 SSH 校验都通过后才更新缓存。随后可用不带参数的命令复测。
- 多台服务同时应答时停止，避免选错采集库。
- 已发现但 SSH 失败时，检查 Termux 的 sshd 是否运行、端口、用户名和客户端密钥授权。遇到主机密钥错误时先核实设备，保持严格校验。
