#!/usr/bin/env bash
# 在阿里云 ECS 上执行：部署 1Nondai 博客静态站到 8080
# 用法：bash deploy-ecs.sh /root/blog-dist.tar.gz
set -euo pipefail

TARBALL="${1:-/root/blog-dist.tar.gz}"
WEBROOT="/var/www/blog"
PORT="8080"

echo "== 1/5 解包到 $WEBROOT"
mkdir -p "$WEBROOT"
rm -rf "${WEBROOT:?}"/*
tar -xzf "$TARBALL" -C "$WEBROOT"
chmod -R a+r "$WEBROOT"
test -f "$WEBROOT/index.html" && echo "   index.html 就位"

echo "== 2/5 停掉旧的 girlspace 服务（如果占用 $PORT）"
systemctl disable --now girlspace 2>/dev/null || true

echo "== 3/5 选一个 HTTP 服务"
if command -v nginx >/dev/null 2>&1; then
  echo "   用 nginx"
  cat > /etc/nginx/conf.d/blog.conf <<EOF
server {
    listen ${PORT} default_server;
    server_name _;
    root ${WEBROOT};
    index index.html;

    # 404 交给 VitePress 自己的 404.html
    error_page 404 /404.html;

    location / {
        try_files \$uri \$uri/ \$uri.html /404.html;
    }

    # 静态资源长缓存
    location ~* \\.(js|css|woff2|png|jpg|jpeg|svg|webp|gif)\$ {
        expires 30d;
        add_header Cache-Control "public";
    }
}
EOF
  nginx -t && systemctl enable --now nginx && systemctl reload nginx
else
  echo "   没有 nginx，用 python http.server（python3.6 也能跑）"
  cat > /etc/systemd/system/blog.service <<EOF
[Unit]
Description=1Nondai blog static site
After=network.target

[Service]
Type=simple
WorkingDirectory=${WEBROOT}
ExecStart=/usr/bin/python3 -m http.server ${PORT} --directory ${WEBROOT}
Restart=always

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable --now blog
fi

echo "== 4/5 放行 $PORT（firewalld 若在跑）"
if systemctl is-active --quiet firewalld; then
  firewall-cmd --permanent --add-port=${PORT}/tcp >/dev/null
  firewall-cmd --reload >/dev/null
  echo "   firewalld 已放行"
else
  echo "   firewalld 未启用，跳过"
fi

echo "== 5/5 自测"
sleep 2
curl -s -o /dev/null -w "   本地 http://127.0.0.1:${PORT}/  -> %{http_code}\n" "http://127.0.0.1:${PORT}/" || true
echo "   页面数：$(find "$WEBROOT" -name '*.html' | wc -l)  图片数：$(find "$WEBROOT" -name '*.jpg' -o -name '*.png' | wc -l)"
echo "完成。用浏览器打开 http://<服务器IP>:${PORT}/"
