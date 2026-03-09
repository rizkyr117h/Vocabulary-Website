#!/bin/bash
# ============================================================
# Setup Script: vocab.rizkytech.cloud
# Nginx + SSL (Let's Encrypt) + Docker App
# ============================================================

set -e  # Exit on any error

DOMAIN="vocab.rizkytech.cloud"
EMAIL="rizkyr117h@gmail.com"   # ← Ganti dengan email kamu
APP_PORT=4501

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  🚀 Setup $DOMAIN"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ── 1. Update & Install ──────────────────────────────────
echo ""
echo "📦 [1/6] Installing Nginx & Certbot..."
sudo apt update -q
sudo apt install -y nginx certbot python3-certbot-nginx

# ── 2. Copy Nginx config ─────────────────────────────────
echo ""
echo "⚙️  [2/6] Configuring Nginx..."
sudo cp nginx/vocab.rizkytech.cloud.conf /etc/nginx/sites-available/$DOMAIN
sudo ln -sf /etc/nginx/sites-available/$DOMAIN /etc/nginx/sites-enabled/$DOMAIN

# Remove default nginx site if exists
sudo rm -f /etc/nginx/sites-enabled/default

# Test nginx config
sudo nginx -t

# ── 3. Temporarily serve HTTP for Certbot ────────────────
echo ""
echo "🔓 [3/6] Setting up temporary HTTP for SSL verification..."
sudo tee /etc/nginx/sites-available/$DOMAIN > /dev/null <<'NGINX_HTTP'
server {
    listen 80;
    listen [::]:80;
    server_name vocab.rizkytech.cloud;

    location / {
        proxy_pass http://127.0.0.1:4501;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
NGINX_HTTP

sudo systemctl reload nginx

# ── 4. Get SSL Certificate ───────────────────────────────
echo ""
echo "🔐 [4/6] Obtaining SSL certificate from Let's Encrypt..."
sudo certbot --nginx \
    -d $DOMAIN \
    --non-interactive \
    --agree-tos \
    --email $EMAIL \
    --redirect

# ── 5. Copy full Nginx config (with SSL) ─────────────────
echo ""
echo "🔒 [5/6] Applying full Nginx config with SSL..."
sudo cp nginx/vocab.rizkytech.cloud.conf /etc/nginx/sites-available/$DOMAIN
sudo nginx -t && sudo systemctl reload nginx

# ── 6. Auto-renew SSL ────────────────────────────────────
echo ""
echo "🔄 [6/6] Setting up SSL auto-renewal..."
# Certbot auto-installs a cron/systemd timer, just verify:
sudo systemctl enable certbot.timer 2>/dev/null || true
sudo systemctl start certbot.timer 2>/dev/null || true

# Add cron as fallback
(sudo crontab -l 2>/dev/null; echo "0 3 * * * certbot renew --quiet && systemctl reload nginx") | sudo crontab -

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅ Setup selesai!"
echo ""
echo "  🌐 https://$DOMAIN"
echo "  🔒 SSL aktif & auto-renew setiap 90 hari"
echo "  🚀 App berjalan di port $APP_PORT"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
