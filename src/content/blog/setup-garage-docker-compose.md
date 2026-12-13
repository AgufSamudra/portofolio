---
title: "Setup Garage Object Storage dengan Docker Compose, Nginx, dan Certbot"
date: "2026-12-13"
excerpt: "Panduan deploy Garage v2.6.0 sebagai object storage S3-compatible di Linux dengan Docker Compose, HTTPS Nginx, Certbot, Admin UI resmi, dan penyimpanan persisten."
tags: ["Garage", "Object Storage", "Docker", "Nginx", "DevOps"]
---

# Setup Garage Object Storage dengan Docker Compose, Nginx, dan Certbot

Panduan instalasi Garage v2.6.0 sebagai S3-compatible object storage pada satu server Linux, dengan HTTPS, official Admin UI, bind mount, dan credential terpisah dari konfigurasi.

> Panduan ini untuk instalasi baru (single node). Konfigurasi diperkeras untuk operasional, tetapi single node tidak memiliki redundansi dan bukan deployment high availability. Garage merekomendasikan replikasi untuk production. Jangan gunakan panduan instalasi baru ini sebagai prosedur migrasi data yang sudah ada.

## 1. Prerequisites

- Ubuntu/Debian atau Linux server yang kompatibel.
- Docker Engine dan Docker Compose v2.
- Nginx, Certbot dengan plugin Nginx, OpenSSL.
- Akses root atau sudo.
- Domain dengan DNS A record menuju IP publik server; AAAA record hanya jika IPv6 berfungsi.
- Port TCP 80 dan 443 dapat diakses dari internet untuk HTTPS dan validasi Certbot.

Contoh domain (ganti dengan domain sendiri di seluruh konfigurasi):

| Domain | Fungsi | Upstream |
| --- | --- | --- |
| `s3-rg1.example.com` | S3 API | `127.0.0.1:3900` |
| `garage-admin.example.com` | Official Admin UI dan Admin API | `127.0.0.1:3903` |

Jika menggunakan proxy CDN, mulai dengan DNS-only agar tidak terkena batas upload atau perubahan request S3 dari proxy tambahan.

Jika Nginx dan Certbot belum terpasang:

```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx openssl
sudo systemctl enable --now nginx
```

Cek Docker dan Compose:

```bash
docker --version
docker compose version
nginx -v
certbot --version
```

## 2. Architecture

```text
S3 Client  -- HTTPS:443 --> Nginx --> 127.0.0.1:3900 --> Garage S3 API
Admin UI   -- HTTPS:443 --> Nginx --> 127.0.0.1:3903 --> Garage Admin API/UI
                                                       |
                                                       +-- metadata/
                                                       +-- data/
                                                       +-- snapshots/
```

| Port | Fungsi | Exposure |
| --- | --- | --- |
| 80 | HTTP / ACME challenge | Public |
| 443 | HTTPS | Public (Admin UI sebaiknya dibatasi) |
| 3900 | S3 API | Localhost host |
| 3901 | Internal RPC | Container loopback |
| 3902 | S3 static website | Tidak diaktifkan |
| 3903 | Official Admin UI / API | Localhost host |

TLS diterminasi oleh Nginx. Koneksi lokal Nginx ke Garage memakai HTTP, bukan end-to-end TLS. Garage v2.6.0 sudah menyediakan Admin UI resmi sehingga tidak perlu container UI third-party.

## 3. Directory structure

Format lokasi deployment: `/srv/staging/garage/{nama_service}`. Nama service pada contoh ini adalah `garage`.

```text
/srv/staging/garage/garage/
├── docker-compose.yml
├── garage.toml
├── .env
├── .gitignore
├── metadata/
├── data/
└── snapshots/

/etc/nginx/
├── sites-available/
│   ├── s3-rg1.example.com
│   └── garage-admin.example.com
└── sites-enabled/
    ├── s3-rg1.example.com -> ../sites-available/s3-rg1.example.com
    └── garage-admin.example.com -> ../sites-available/garage-admin.example.com
```

Jalankan langkah selanjutnya sebagai root:

```bash
sudo -i
mkdir -p /srv/staging/garage/garage/{metadata,data,snapshots}
cd /srv/staging/garage/garage
chown 10001:10001 metadata data snapshots
chmod 750 metadata data snapshots
```

UID/GID 10001 digunakan untuk menjalankan Garage tanpa root. Pastikan UID tersebut dapat menulis ke ketiga direktori. Untuk data lama, jangan mengganti ownership tanpa memastikan kebutuhan deployment sebelumnya.

## 4. Generate environment variables

```bash
cd /srv/staging/garage/garage
umask 077
if [ ! -e .env ]; then
  cat > .env <<ENV
GARAGE_VERSION=v2.6.0
GARAGE_RPC_SECRET=$(openssl rand -hex 32)
GARAGE_ADMIN_TOKEN=$(openssl rand -hex 32)
GARAGE_METRICS_TOKEN=$(openssl rand -hex 32)
ENV
fi
chmod 600 .env
```

| Variable | Fungsi |
| --- | --- |
| `GARAGE_VERSION` | Pin versi image Docker |
| `GARAGE_RPC_SECRET` | Secret komunikasi RPC |
| `GARAGE_ADMIN_TOKEN` | Autentikasi admin |
| `GARAGE_METRICS_TOKEN` | Autentikasi metrics |

Jangan generate ulang `.env` setiap restart. Backup secara aman; jangan commit ke repository. Environment variable tetap dapat dibaca oleh root atau pihak yang memiliki akses Docker daemon.

Buat `.gitignore`:

```bash
cat > .gitignore <<'GITIGNORE'
.env
.env.*
!.env.example
metadata/
data/
snapshots/
*.log
GITIGNORE
```

## 5. Configure Garage

```bash
nano garage.toml
```

Isi `garage.toml`:

```toml
# Persistent storage
metadata_dir = "/var/lib/garage/metadata"
data_dir = "/var/lib/garage/data"
metadata_snapshots_dir = "/var/lib/garage/snapshots"

# Database and single-node layout
db_engine = "sqlite"
replication_factor = 1
consistency_mode = "consistent"

# Durability
metadata_fsync = true
data_fsync = true
metadata_auto_snapshot_interval = "6h"
disable_scrub = false
compression_level = 1

# Internal RPC
rpc_bind_addr = "127.0.0.1:3901"
rpc_public_addr = "127.0.0.1:3901"

[s3_api]
api_bind_addr = "0.0.0.0:3900"
s3_region = "garage"
public_endpoint = "https://s3-rg1.example.com"
public_endpoint_path_style = true

[admin]
api_bind_addr = "0.0.0.0:3903"
metrics_require_token = true
```

```bash
chmod 644 garage.toml
```

SQLite dan fsync dipilih untuk durability pada single node, dengan trade-off performa write. Snapshot metadata setiap enam jam bukan backup object data. Section `[s3_web]` tidak ditambahkan karena static website hosting tidak dibutuhkan. Secret dibaca dari environment variables oleh Garage. Gunakan endpoint path-style agar tidak perlu wildcard DNS dan SSL.

## 6. Create Docker Compose

```bash
nano docker-compose.yml
```

Isi `docker-compose.yml`:

```yaml
name: garage-staging

services:
  garage:
    image: dxflrs/garage:${GARAGE_VERSION:?Required}
    container_name: garage-staging
    hostname: garage-staging
    restart: unless-stopped
    stop_grace_period: 60s

    command: ["/garage", "server", "--single-node"]
    user: "10001:10001"

    environment:
      GARAGE_RPC_SECRET: ${GARAGE_RPC_SECRET:?Required}
      GARAGE_ADMIN_TOKEN: ${GARAGE_ADMIN_TOKEN:?Required}
      GARAGE_METRICS_TOKEN: ${GARAGE_METRICS_TOKEN:?Required}
      RUST_LOG: garage=info
      GARAGE_LOG_FORMAT: json

    ports:
      - "127.0.0.1:3900:3900"
      - "127.0.0.1:3903:3903"

    volumes:
      - type: bind
        source: /srv/staging/garage/garage/garage.toml
        target: /etc/garage.toml
        read_only: true
        bind:
          create_host_path: false
      - type: bind
        source: /srv/staging/garage/garage/metadata
        target: /var/lib/garage/metadata
        bind:
          create_host_path: false
      - type: bind
        source: /srv/staging/garage/garage/data
        target: /var/lib/garage/data
        bind:
          create_host_path: false
      - type: bind
        source: /srv/staging/garage/garage/snapshots
        target: /var/lib/garage/snapshots
        bind:
          create_host_path: false

    read_only: true
    tmpfs:
      - /tmp:rw,noexec,nosuid,size=64m
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL

    healthcheck:
      test: ["CMD", "/garage", "status"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s

    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "5"

    networks:
      - garage-network

networks:
  garage-network:
    driver: bridge
```

`create_host_path: false` mencegah Compose membuat bind mount kosong secara otomatis ketika path sumber hilang. Non-root user, capability drop, read-only root filesystem, dan log rotation digunakan sebagai hardening container. Docker Engine yang mutakhir disarankan; versi lama sebelum 28.0.0 memiliki keterbatasan isolasi port yang dipublish ke localhost pada jaringan L2 tertentu.

## 7. Start Garage

```bash
cd /srv/staging/garage/garage
docker compose config --quiet
docker compose pull
docker compose up -d
docker compose ps
docker compose logs --tail=100 garage
```

Periksa node dan cluster layout:

```bash
docker compose exec garage /garage status
docker compose exec garage /garage layout show
```

Flag `--single-node` menginisialisasi layout untuk instalasi baru sehingga tidak perlu assign/apply manual. Pastikan node sehat dan memiliki role sebelum membuat bucket.

Periksa respons upstream lokal:

```bash
curl -i http://127.0.0.1:3900/
curl -I http://127.0.0.1:3903/
```

S3 tanpa signature dapat mengembalikan respons XML error seperti 403; ini tidak otomatis berarti service gagal. Pastikan bukan `Connection refused`. Status container saja belum membuktikan upload/download berhasil.

## 8. Configure Nginx — separate virtual hosts

Gunakan satu file konfigurasi untuk S3 API dan satu file untuk Admin UI, dengan nama file yang sama dengan masing-masing domain. Contoh berikut mengikuti workflow `sites-available` → symlink `sites-enabled` → `nginx -t` → reload → Certbot.

Untuk mengurangi kebocoran presigned URL di access log, buat format log bersama tanpa query string (di luar `server` block, pada HTTP context). Ini tambahan hardening opsional tetapi digunakan oleh contoh vhost di bawah.

```bash
nano /etc/nginx/conf.d/garage-log.conf
```

```nginx
log_format garage_safe '$remote_addr [$time_local] '
                       '"$request_method $uri $server_protocol" '
                       '$status $body_bytes_sent $request_time';
```

Pastikan `conf.d/*.conf` di-include pada HTTP context. Error log atau layer lain masih bisa memuat data sensitif, jadi tetap batasi akses log.

### 8.1. S3 API configuration

```bash
cd /etc/nginx/sites-available
nano s3-rg1.example.com
```

```nginx
server {
    listen 80;
    server_name s3-rg1.example.com;

    client_max_body_size 0;
    access_log /var/log/nginx/garage-s3.access.log garage_safe;

    location / {
        proxy_pass http://127.0.0.1:3900;

        proxy_http_version 1.1;
        proxy_set_header Connection "";

        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_request_buffering off;
        proxy_buffering off;
        proxy_max_temp_file_size 0;

        proxy_connect_timeout 10s;
        proxy_send_timeout 600s;
        proxy_read_timeout 600s;
    }
}
```

Konfigurasi ini mengikuti struktur konfigurasi awal pengguna, dengan penyesuaian: `127.0.0.1` menggantikan `localhost` untuk memastikan upstream IPv4; `$http_host` menjaga Host asli untuk S3 Signature V4; header WebSocket `Upgrade` dan `Connection "upgrade"` dihapus karena tidak diperlukan oleh S3; buffering respons dan timeout ditambahkan untuk transfer object. Jika ingin memakai konfigurasi minimal awal, perubahan ini merupakan rekomendasi, bukan klaim bahwa konfigurasi awal gagal.

`client_max_body_size 0` meniadakan batas ukuran body dari Nginx, bukan dari semua layer atau dari Garage. Batasi penggunaan melalui credential, kuota, monitoring dan kontrol jaringan sesuai kebutuhan.

Aktifkan file:

```bash
sudo ln -s /etc/nginx/sites-available/s3-rg1.example.com /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 8.2. Official Admin UI configuration

```bash
cd /etc/nginx/sites-available
nano garage-admin.example.com
```

```nginx
server {
    listen 80;
    server_name garage-admin.example.com;

    client_max_body_size 10m;
    access_log /var/log/nginx/garage-admin.access.log garage_safe;

    location / {
        proxy_pass http://127.0.0.1:3903;

        proxy_http_version 1.1;
        proxy_set_header Connection "";

        proxy_set_header Host $http_host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Authorization $http_authorization;

        proxy_connect_timeout 10s;
        proxy_read_timeout 120s;

        add_header X-Content-Type-Options nosniff always;
        add_header X-Frame-Options DENY always;
        add_header Referrer-Policy no-referrer always;
    }
}
```

Aktifkan file:

```bash
sudo ln -s /etc/nginx/sites-available/garage-admin.example.com /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

Jangan membuat symlink ulang jika sudah ada. Output `syntax is ok` dan `test is successful` adalah pesan Nginx, bukan command yang harus dijalankan. Reload hanya setelah `nginx -t` berhasil.

## 9. Enable HTTPS with Certbot

Pastikan kedua domain sudah resolve ke server dan port 80 dapat dijangkau. Jangan login Admin UI dengan token melalui HTTP sebelum TLS aktif.

Jalankan sesuai workflow interaktif:

```bash
sudo certbot --nginx
```

- Masukkan email yang valid untuk notifikasi jika diminta.
- Setujui Terms of Service setelah membacanya.
- Pilih nomor kedua domain atau tekan Enter jika semua domain yang ditampilkan memang ingin diaktifkan.
- Aktifkan HTTP-to-HTTPS redirect jika diminta.

Alternatif eksplisit per virtual host (memudahkan pengelolaan certificate terpisah):

```bash
sudo certbot --nginx -d s3-rg1.example.com --redirect
sudo certbot --nginx -d garage-admin.example.com --redirect
```

Pilih salah satu metode, tidak perlu menjalankan keduanya. Certbot akan mengubah file virtual host yang aktif dan memasang certificate. Jangan menimpa konfigurasi hasil Certbot dengan template HTTP awal tanpa mengembalikan bagian TLS.

Periksa certificate dan jadwal renewal:

```bash
sudo certbot certificates
sudo certbot renew --dry-run
sudo nginx -t
```

Expected output: certificate berhasil diterbitkan dan di-deploy, serta simulated renewals berhasil. `--dry-run` menguji proses renewal, bukan memperbarui certificate production saat itu juga.

```bash
curl -I http://s3-rg1.example.com/
curl -i https://s3-rg1.example.com/
curl -I https://garage-admin.example.com/
```

Pastikan HTTP redirect menuju HTTPS dan tidak ada certificate verification error atau 502 Bad Gateway. S3 unsigned dapat merespons error autentikasi.

## 10. Restrict network access

Jangan membuka port 3900–3903 ke internet. Jika memakai UFW, pastikan SSH aktual diizinkan sebelum mengaktifkan firewall, khususnya pada remote server.

```bash
sudo ufw status verbose
# Contoh jika SSH menggunakan port default 22:
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
# Aktifkan hanya jika firewall memang akan digunakan dan akses SSH sudah benar:
# sudo ufw enable
```

Docker dapat mem-bypass sebagian aturan UFW untuk port yang dipublish. Karena itu binding eksplisit ke `127.0.0.1` pada Compose tetap penting.

Batasi Admin UI melalui VPN atau IP allowlist. Contoh, setelah HTTPS aktif, tambahkan pada `location /` di virtual host HTTPS admin (ganti IP contoh dengan IP administrator yang sebenarnya):

```nginx
allow 203.0.113.10;
deny all;
```

Jangan menghalangi ACME challenge atau menutup akses administrator sendiri. Jika berada di belakang proxy/CDN, konfigurasi trusted real IP dahulu sebelum mengandalkan IP allowlist. Jangan terapkan allowlist admin pada S3 API jika presigned URL perlu diakses secara publik.

```bash
sudo nginx -t && sudo systemctl reload nginx
```

## 11. Access official Admin UI

Buka `https://garage-admin.example.com` dari browser yang diizinkan.

Ambil admin token pada terminal privat:

```bash
cd /srv/staging/garage/garage
grep '^GARAGE_ADMIN_TOKEN=' .env | cut -d= -f2-
```

Jika form meminta API endpoint, isi `https://garage-admin.example.com`. Login dengan admin token. UI ini terintegrasi dalam Garage v2.6.0 pada port 3903, bukan service/container terpisah.

## 12. Create bucket and access key

Bisa melalui Admin UI atau CLI. Contoh CLI:

```bash
cd /srv/staging/garage/garage
docker compose exec garage /garage bucket create staging
docker compose exec garage /garage key create staging-backend
docker compose exec garage /garage bucket allow --read --write --key staging-backend staging
docker compose exec garage /garage key info staging-backend
```

Berikan read/write sesuai kebutuhan; jangan memberikan owner permission apabila tidak diperlukan. Simpan access key dan secret key yang dihasilkan di `.env` aplikasi backend (bukan di frontend atau repository).

```dotenv
S3_ENDPOINT_URL=https://s3-rg1.example.com
S3_REGION=garage
S3_BUCKET=staging
S3_ACCESS_KEY_ID=<access-key-id>
S3_SECRET_ACCESS_KEY=<secret-access-key>
```

## 13. Test S3 upload and download

Gunakan AWS CLI v2 (instal terlebih dahulu jika belum tersedia). Konfigurasi profile khusus secara interaktif supaya secret tidak ditulis pada command history.

```bash
aws configure --profile garage-staging
aws configure set s3.addressing_style path --profile garage-staging
```

Masukkan access key, secret key, region `garage`, dan output `json`. Lindungi file credential AWS CLI.

```bash
printf 'Garage persistence test\n' > /tmp/garage-test.txt

aws --profile garage-staging --endpoint-url https://s3-rg1.example.com \
  s3 cp /tmp/garage-test.txt s3://staging/garage-test.txt

aws --profile garage-staging --endpoint-url https://s3-rg1.example.com \
  s3 cp s3://staging/garage-test.txt /tmp/garage-test-download.txt

cmp /tmp/garage-test.txt /tmp/garage-test-download.txt
```

Uji presigned URL:

```bash
aws --profile garage-staging --endpoint-url https://s3-rg1.example.com \
  s3 presign s3://staging/garage-test.txt --expires-in 300
```

Buka URL yang dihasilkan selama masih berlaku. Jangan bagikan URL tersebut secara publik. Bucket tidak harus dibuka untuk anonymous access.

## 14. Verify persistence

Pada maintenance window, uji recreate container tanpa menghapus direktori data:

```bash
cd /srv/staging/garage/garage
docker compose up -d --force-recreate
docker compose ps
docker compose exec garage /garage status
```

Tunggu hingga service siap, kemudian ulangi download object dari langkah sebelumnya dan bandingkan hasilnya menggunakan `cmp`. Jika object hilang, periksa bind mount, layout, dan log sebelum melakukan inisialisasi ulang. Recreate container tidak semestinya menghapus data bind mount.

## 15. Python integration (optional)

Install Boto3 pada environment backend:

```bash
pip install boto3
```

```python
import os
import boto3
from botocore.config import Config

s3 = boto3.client(
    "s3",
    endpoint_url=os.environ["S3_ENDPOINT_URL"],
    region_name=os.environ["S3_REGION"],
    aws_access_key_id=os.environ["S3_ACCESS_KEY_ID"],
    aws_secret_access_key=os.environ["S3_SECRET_ACCESS_KEY"],
    verify=True,
    config=Config(
        signature_version="s3v4",
        s3={"addressing_style": "path"},
    ),
)

url = s3.generate_presigned_url(
    "get_object",
    Params={"Bucket": os.environ["S3_BUCKET"], "Key": "garage-test.txt"},
    ExpiresIn=300,
)
```

## 16. Backup and recovery

Buat snapshot metadata manual:

```bash
cd /srv/staging/garage/garage
docker compose exec garage /garage meta snapshot
```

Snapshot metadata tidak berisi seluruh object. Untuk full backup sederhana, gunakan cold backup dengan downtime dan media backup terpisah yang terenkripsi. Contoh berikut mengasumsikan `/mnt/backup` sudah di-mount ke media backup yang benar dan memiliki ruang cukup.

```bash
cd /srv/staging/garage/garage
mountpoint -q /mnt/backup || { echo 'Backup storage not mounted'; exit 1; }
umask 077
backup_file="/mnt/backup/garage-$(date +%F-%H%M%S).tar.gz"
docker compose stop garage
if tar -czf "$backup_file" -C /srv/staging/garage garage; then
    echo "Backup created: $backup_file"
else
    echo 'Backup failed; archive may be incomplete' >&2
fi
docker compose start garage
```

Simpan salinan offsite, enkripsi backup, dan terapkan retention policy. Archive berisi credential dari `.env`. Uji restore di host terisolasi dengan versi Garage yang sesuai sebelum mengandalkan backup tersebut. Pantau kapasitas disk, kesehatan node, error log, dan expiry certificate. Fsync dan snapshot tidak menggantikan backup, dan HTTPS tidak otomatis menyediakan encryption at rest.

## 17. Troubleshooting

| Masalah | Pemeriksaan |
| --- | --- |
| 502 Bad Gateway | `docker compose ps`, log Garage, port upstream dan `curl` lokal |
| Permission denied | UID/GID dan permission direktori bind mount |
| SignatureDoesNotMatch | Host header `$http_host`, endpoint HTTPS, region, path-style, waktu sistem, credential |
| Certbot gagal | DNS A/AAAA, port 80, firewall, konfigurasi Nginx |
| Admin UI tidak tampil | Versi Garage minimal 2.6.0, port 3903, admin token, allowlist |
| Upload terlalu besar | Batas body proxy/CDN, timeout, kapasitas disk, batas S3 |
| Data hilang setelah recreate | Lokasi bind mount, metadata, data, cluster layout; jangan langsung reset |

## 18. Deployment checklist

- [ ] Docker Compose tervalidasi, node sehat, layout terbentuk.
- [ ] Semua data menggunakan bind mount dan secret tersimpan aman.
- [ ] API dan Admin UI memiliki file Nginx terpisah.
- [ ] Kedua domain menggunakan HTTPS dan HTTP redirect.
- [ ] `certbot renew --dry-run` sukses.
- [ ] Port Garage tidak terekspos langsung ke internet.
- [ ] Admin UI dibatasi melalui IP atau VPN.
- [ ] Upload, download, presigned URL, dan persistence berhasil diuji.
- [ ] Backup offsite serta restore berhasil diuji.
- [ ] Monitoring dan prosedur upgrade disiapkan.

## 19. References

- [Garage Quick Start](https://garagehq.deuxfleurs.fr/documentation/quick-start/)
- [Garage Configuration Reference](https://garagehq.deuxfleurs.fr/documentation/reference-manual/configuration/)
- [Garage Reverse Proxy](https://garagehq.deuxfleurs.fr/documentation/cookbook/reverse-proxy/)
- [Garage Real-world Deployment](https://garagehq.deuxfleurs.fr/documentation/cookbook/real-world/)
- [Official Docker Image](https://hub.docker.com/r/dxflrs/garage)
- [Nginx Reverse Proxy](https://docs.nginx.com/nginx/admin-guide/web-server/reverse-proxy/)
- [Certbot Documentation](https://eff-certbot.readthedocs.io/en/stable/using.html)
- [Docker Port Publishing](https://docs.docker.com/engine/network/port-publishing/)

---

Catatan validasi: panduan mengadaptasi alur Nginx dan Certbot yang berhasil dijalankan pada S3 API dari log instalasi yang diberikan. Domain dan credential digeneralisasi. Admin UI menggunakan konfigurasi terpisah yang mengikuti pola tersebut, tetapi keberhasilan deployment Admin UI, upload/download, persistence dan recovery belum dibuktikan oleh log tersebut. Konfigurasi lengkap ini belum dieksekusi ulang pada server nyata.
