#!/bin/sh
# 每条 stdio 连接只保留系统自带的 nc。不同版本的应用使用不同的套接字。
set -eu
umask 077
resources=$(cd "$(dirname "$0")" && pwd)
runtime="$resources/../MacOS/Paperdesk"
archive="$resources/app.asar"
export ELECTRON_RUN_AS_NODE=1

# 自定义工作区、只读权限等参数始终使用独立服务。
if [ "$#" -gt 0 ]; then
    exec "$runtime" "$archive/src/mcp/server.cjs" "$@"
fi

directory="$HOME/Library/Caches/local.paperdesk.app/mcp"
mkdir -p "$directory"
chmod 700 "$directory"
socket="$directory/$(stat -f '%i-%m' "$archive").sock"
if [ "${#socket}" -gt 100 ]; then
    exec "$runtime" "$archive/src/mcp/server.cjs"
fi

# 锁只覆盖探测与启动，不能让一个客户端占用其他会话的连接。
/usr/bin/lockf -k -t 15 "$socket.lock" /bin/sh -ec '
    if [ -S "$1" ] && /usr/bin/nc -U "$1" </dev/null >/dev/null 2>&1; then
        exit 0
    fi
    exec "$2" "$3/src/mcp/pool.cjs" "$1"
' sh "$socket" "$runtime" "$archive" </dev/null
exec /usr/bin/nc -U "$socket"
