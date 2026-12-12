#!/bin/sh
# 每条 stdio 连接只保留系统自带的 nc。不同版本的应用使用不同的套接字。
set -eu
umask 077
case "$0" in
    /*) resources=${0%/*} ;;
    *) resources=$(cd "$(dirname "$0")" && pwd) ;;
esac
runtime="$resources/../MacOS/Paperdesk"
archive="$resources/app.asar"
export ELECTRON_RUN_AS_NODE=1

# 自定义工作区、只读权限等参数始终使用独立服务。
if [ "$#" -gt 0 ]; then
    exec "$runtime" "$archive/src/mcp/server.cjs" "$@"
fi

directory="$HOME/Library/Caches/local.paperdesk.app/mcp"
socket="$directory/$(/usr/bin/stat -f '%i-%m' "$archive").sock"
if [ "${#socket}" -gt 100 ]; then
    exec "$runtime" "$archive/src/mcp/server.cjs"
fi

# 热连接并行探测，只有服务尚未就绪时才串行启动。探测不能消费客户端输入。
if [ -S "$socket" ] && /usr/bin/nc -U "$socket" </dev/null >/dev/null 2>&1; then
    exec /usr/bin/nc -U "$socket"
fi

mkdir -p "$directory"
chmod 700 "$directory"
# 等锁期间其他客户端可能已启动服务，因此持锁后再次探测。
/usr/bin/lockf -k -t 15 "$socket.lock" /bin/sh -ec '
    if [ -S "$1" ] && /usr/bin/nc -U "$1" </dev/null >/dev/null 2>&1; then
        exit 0
    fi
    exec "$2" "$3/src/mcp/pool.cjs" "$1"
' sh "$socket" "$runtime" "$archive" </dev/null
exec /usr/bin/nc -U "$socket"
