---
title: "Panduan Deployment PostgreSQL 18 dengan Docker Compose"
date: "2026-12-12"
excerpt: "Panduan PostgreSQL 18 single-node di VPS Linux dengan Docker Compose, role terpisah, TLS otomatis, backup terjadwal, firewall, dan prosedur recovery."
tags: ["Database", "PostgreSQL", "Docker", "DevOps", "Security"]
---

# Panduan Deployment PostgreSQL 18 dengan Docker Compose

Panduan setup PostgreSQL single-node untuk staging atau production skala kecil–menengah di VPS Linux. Seluruh konfigurasi deployment dikelola melalui `.env`, menggunakan host networking, bind mount, TLS, pemisahan database role, serta maintenance worker untuk backup dan renewal certificate otomatis.

> **Scope:** fresh deployment PostgreSQL 18 dengan schema `public`. Tidak mencakup replication, high availability, PITR, atau backup off-site. Untuk database existing, jangan menjalankan initialization ulang atau menghapus data directory.

## 1. Architecture

```text
VPS Linux
└── Docker Compose (host networking untuk postgres dan maintenance)
    ├── bootstrap     : one-shot, generate TLS dan atur permission
    ├── postgres      : database server
    └── maintenance   : background worker
        ├── Backup setiap 48 jam
        ├── Retention maksimal 5 file backup
        ├── TLS check setiap 24 jam
        └── TLS renewal + reload PostgreSQL
```

| Konfigurasi | Default |
| --- | --- |
| PostgreSQL image | `postgres:18-bookworm` |
| Network | Host, listen seluruh IPv4 (`0.0.0.0`) |
| TCP access semua role | Seluruh IPv4 pada HBA; batasi source IP melalui firewall |
| Storage | Bind mount |
| Authentication | SCRAM-SHA-256 |
| TCP encryption | TLS 1.2+, `sslmode=require` |
| Certificate | Self-signed RSA 3072-bit, 365 hari |
| Renewal | 30 hari sebelum expired |
| Backup | `pg_dump`, custom archive |
| Backup interval | 48 jam sejak backup sukses terakhir |
| Backup retention | 5 file |
| Worker polling | 300 detik |

### Database roles

Contoh nama database dan role di bawah dapat diubah melalui `.env`. Gunakan nama lowercase dengan huruf, angka, dan underscore agar mudah dipakai di SQL, URL, dan `pg_hba.conf`.

| Role | Contoh username | Privilege |
| --- | --- | --- |
| Root | `postgres` | Superuser, administrasi cluster |
| Read/write | `app_admin` | SELECT, INSERT, UPDATE, DELETE; akses sequence |
| Read-only | `app_readonly` | SELECT; akses baca sequence |
| Migration | `app_migrate` | Owner schema `public` dan object yang dibuatnya |
| Backup | `app_backup` | SELECT, BYPASSRLS, dan `pg_reload_conf()` untuk maintenance |

Kelima role dapat login dari localhost maupun IPv4 eksternal menggunakan TLS dan password. Root dapat mengakses seluruh database; empat role lainnya hanya diizinkan oleh HBA untuk database aplikasi. Worker tetap menggunakan koneksi localhost walaupun backup role juga dapat diakses dari luar. Firewall wajib membatasi source IP tepercaya sebelum database dijalankan. Migration harus dijalankan dengan migration role supaya default privileges berlaku pada object baru.

| Role | Localhost (TCP) | Remote IPv4 (default HBA) | TLS wajib (TCP) |
| --- | --- | --- | --- |
| Root | Ya | Ya | Ya |
| Read/write | Ya | Ya | Ya |
| Read-only | Ya | Ya | Ya |
| Migration | Ya | Ya | Ya |
| Backup | Ya | Ya | Ya |

Akses remote tetap bergantung pada firewall, routing, password dan privilege database. IPv6 tidak diizinkan pada konfigurasi default.

## 2. Prerequisites dan directory

- VPS Linux dengan Docker Engine dan Docker Compose v2.
- Akses root/sudo, disk yang cukup untuk data dan backup, firewall aktif.
- Port database tidak digunakan service lain.

Jalankan sebagai root (`sudo -i` jika diperlukan). Ganti `nama_service_postgresql` dengan nama deployment yang diinginkan. Gunakan huruf kecil, angka, underscore atau hyphen untuk nama project.

```bash
SERVICE_NAME=nama_service_postgresql
mkdir -p "/srv/staging/postgresql/$SERVICE_NAME"
cd "/srv/staging/postgresql/$SERVICE_NAME"
mkdir -p data tls backups state scripts init
chmod 700 data tls backups state
chmod 755 scripts init
touch .env
chmod 600 .env
```

Untuk production, path staging dapat diganti dengan `/srv/production/postgresql/`. Semua mount di Compose menggunakan relative path sehingga tinggal dijalankan dari direktori deployment tersebut.

Struktur akhir:

```text
nama_service_postgresql/
├── .env
├── .dockerignore
├── Dockerfile
├── docker-compose.yml
├── data/
├── tls/
├── backups/
├── state/
├── init/
│   └── 01-roles.sql
└── scripts/
    ├── start-db.sh
    ├── tls.sh
    ├── backup.sh
    └── worker.sh
```

## 3. Environment configuration

Buat `nano .env` dan isi:

```dotenv
# Deployment
COMPOSE_PROJECT_NAME=nama_service_postgresql
POSTGRES_VERSION=18-bookworm

# PostgreSQL
POSTGRES_DB=app_db
POSTGRES_USER=postgres
POSTGRES_PASSWORD='CHANGE_ME_ROOT'
DB_PORT=5432
DB_LISTEN_ADDRESSES=0.0.0.0
# Source CIDR for read/write, read-only, migration and backup roles.
DB_ALLOWED_CIDR=0.0.0.0/0
# Source CIDR for root; restrict both CIDRs via firewall.
DB_ROOT_ALLOWED_CIDR=0.0.0.0/0
DB_CONNECT_TIMEOUT=10
DB_SSL_MODE=require

# Roles
ADMIN_USER=app_admin
ADMIN_PASSWORD='CHANGE_ME_ADMIN'
READONLY_USER=app_readonly
READONLY_PASSWORD='CHANGE_ME_READONLY'
MIGRATION_USER=app_migrate
MIGRATION_PASSWORD='CHANGE_ME_MIGRATION'
BACKUP_USER=app_backup
BACKUP_PASSWORD='CHANGE_ME_BACKUP'

# TLS
TLS_CN=postgres-db
TLS_VALID_DAYS=365
TLS_RENEW_BEFORE_DAYS=30
TLS_CHECK_INTERVAL=86400
TLS_MIN_PROTOCOL=TLSv1.2

# Backup (seconds)
BACKUP_INTERVAL=172800
BACKUP_KEEP=5

# Worker (seconds)
WORKER_POLL_INTERVAL=300

# Docker logging
LOG_MAX_SIZE=10m
LOG_MAX_FILE=3
```

Ganti semua password sebelum deployment. Gunakan password unik untuk setiap role; contoh generator: `openssl rand -hex 32`. Single quotes pada `.env` membantu menjaga karakter literal seperti `$`; password yang mengandung karakter khusus dalam connection URI harus di-percent-encode.

`POSTGRES_USER` harus tetap `postgres` karena peer authentication dan ownership OS menggunakan user tersebut. `POSTGRES_DB` dan keempat username lainnya harus unik sesuai fungsinya; jangan gunakan nama database sistem (`postgres`, `template0`, `template1`) atau nama role reserved. Gunakan nama maksimal 63 karakter. `DB_ALLOWED_CIDR` dan `DB_ROOT_ALLOWED_CIDR` masing-masing menerima satu CIDR valid. `BACKUP_KEEP` minimal 1; interval harus positif; validity TLS harus lebih panjang daripada renewal threshold.

Default server listen pada semua interface IPv4, termasuk loopback. Semua role menerima koneksi TLS dari seluruh IPv4 pada lapisan HBA. **Sebelum deploy, batasi port database di firewall host/provider ke IP tepercaya (lihat bagian 11–12).** Untuk whitelist HBA tambahan, set `DB_ROOT_ALLOWED_CIDR` ke IP administrator dan `DB_ALLOWED_CIDR` ke IP/subnet client aplikasi, migration dan backup. Rule localhost tetap aktif untuk semua role agar worker dapat berjalan. Cara akses remote dan custom port dijelaskan di bagian 12. Jangan commit `.env` ke Git atau menampilkan output `docker compose config` ke publik (dapat berisi credential).

## 4. Dockerfile

Buat `nano Dockerfile`:

```dockerfile
ARG POSTGRES_VERSION=18-bookworm
FROM postgres:${POSTGRES_VERSION}

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl util-linux \
    && rm -rf /var/lib/apt/lists/*
```

Image yang sama dipakai oleh seluruh service. `openssl` digunakan untuk TLS, `flock` (util-linux) untuk locking.

Buat `nano .dockerignore` agar data, backup dan credential tidak ikut dikirim ke Docker build context:

```dockerignore
**
!Dockerfile
```

## 5. Docker Compose

Buat `nano docker-compose.yml`:

```yaml
x-common: &common
  image: ${COMPOSE_PROJECT_NAME}-postgresql:local
  build:
    context: .
    args:
      POSTGRES_VERSION: ${POSTGRES_VERSION}
  logging:
    driver: json-file
    options:
      max-size: "${LOG_MAX_SIZE}"
      max-file: "${LOG_MAX_FILE}"

x-tls-env: &tls-env
  TLS_CN: ${TLS_CN}
  TLS_VALID_DAYS: ${TLS_VALID_DAYS}
  TLS_RENEW_BEFORE_DAYS: ${TLS_RENEW_BEFORE_DAYS}

services:
  bootstrap:
    <<: *common
    restart: "no"
    network_mode: none
    entrypoint: ["/bin/bash", "/scripts/tls.sh", "bootstrap"]
    environment:
      <<: *tls-env
    volumes:
      - ./tls:/tls
      - ./backups:/backups
      - ./state:/state
      - ./scripts:/scripts:ro

  postgres:
    <<: *common
    restart: unless-stopped
    network_mode: host
    stop_grace_period: 60s
    depends_on:
      bootstrap:
        condition: service_completed_successfully
    entrypoint: ["/bin/bash", "/scripts/start-db.sh"]
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set root password}
      ADMIN_USER: ${ADMIN_USER}
      ADMIN_PASSWORD: ${ADMIN_PASSWORD:?Set admin password}
      READONLY_USER: ${READONLY_USER}
      READONLY_PASSWORD: ${READONLY_PASSWORD:?Set readonly password}
      MIGRATION_USER: ${MIGRATION_USER}
      MIGRATION_PASSWORD: ${MIGRATION_PASSWORD:?Set migration password}
      BACKUP_USER: ${BACKUP_USER}
      BACKUP_PASSWORD: ${BACKUP_PASSWORD:?Set backup password}
      DB_ALLOWED_CIDR: ${DB_ALLOWED_CIDR}
      DB_ROOT_ALLOWED_CIDR: ${DB_ROOT_ALLOWED_CIDR}
      PGPORT: ${DB_PORT}
      POSTGRES_INITDB_ARGS: "--auth-local=peer --auth-host=scram-sha-256"
    command:
      - postgres
      - -c
      - "port=${DB_PORT}"
      - -c
      - "listen_addresses=${DB_LISTEN_ADDRESSES}"
      - -c
      - "password_encryption=scram-sha-256"
      - -c
      - "ssl=on"
      - -c
      - "ssl_cert_file=/tls/current/server.crt"
      - -c
      - "ssl_key_file=/tls/current/server.key"
      - -c
      - "ssl_min_protocol_version=${TLS_MIN_PROTOCOL}"
      - -c
      - "hba_file=/tmp/postgresql-pg_hba.conf"
    volumes:
      - ./data:/var/lib/postgresql
      - ./tls:/tls:ro
      - ./init:/docker-entrypoint-initdb.d:ro
      - ./scripts:/scripts:ro
    healthcheck:
      test:
        - CMD-SHELL
        - 'PGPASSWORD="$$BACKUP_PASSWORD" PGSSLMODE=require PGCONNECT_TIMEOUT=3 psql -X -w -h 127.0.0.1 -p "$$PGPORT" -U "$$BACKUP_USER" -d "$$POSTGRES_DB" -Atqc "SELECT 1" | grep -qx 1'
      interval: 10s
      timeout: 5s
      retries: 10
      start_period: 30s

  maintenance:
    <<: *common
    restart: unless-stopped
    network_mode: host
    user: postgres
    init: true
    depends_on:
      postgres:
        condition: service_healthy
    entrypoint: ["/bin/bash", "/scripts/worker.sh"]
    environment:
      <<: *tls-env
      PGHOST: 127.0.0.1
      PGPORT: ${DB_PORT}
      PGDATABASE: ${POSTGRES_DB}
      PGUSER: ${BACKUP_USER}
      PGPASSWORD: ${BACKUP_PASSWORD:?Set backup password}
      PGSSLMODE: ${DB_SSL_MODE}
      PGCONNECT_TIMEOUT: ${DB_CONNECT_TIMEOUT}
      TLS_CHECK_INTERVAL: ${TLS_CHECK_INTERVAL}
      BACKUP_INTERVAL: ${BACKUP_INTERVAL}
      BACKUP_KEEP: ${BACKUP_KEEP}
      WORKER_POLL_INTERVAL: ${WORKER_POLL_INTERVAL}
    volumes:
      - ./tls:/tls
      - ./backups:/backups
      - ./state:/state
      - ./scripts:/scripts:ro
```

**Catatan:** PostgreSQL 18+ official image menggunakan mount `/var/lib/postgresql` dengan `PGDATA` default `/var/lib/postgresql/18/docker`. PostgreSQL 17 dan sebelumnya memiliki layout default berbeda. Jangan mengganti major version tanpa prosedur upgrade. Host network tidak memerlukan `ports:`; port database langsung digunakan pada host. Pastikan listen addresses mencakup loopback `127.0.0.1` agar worker dan healthcheck berfungsi; `0.0.0.0` sudah mencakup loopback IPv4.

Healthcheck melakukan query dengan backup credential melalui TLS, bukan hanya mengecek apakah port terbuka. Bootstrap harus selesai sebelum PostgreSQL dimulai; worker menunggu PostgreSQL healthy. `restart: unless-stopped` membantu recovery setelah process crash atau reboot, tetapi bukan mekanisme HA.

## 6. Startup script dan authentication (versi diperbaiki)

Buat `nano scripts/start-db.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail

# FIX: parent bind mount dibuat oleh root dengan mode 700.
# Official entrypoint akan mengurus PGDATA, tetapi parent harus bisa diakses.
chown postgres:postgres /var/lib/postgresql
chmod 700 /var/lib/postgresql

# Restrict HBA identifiers to simple PostgreSQL names.
for name in "$POSTGRES_DB" "$ADMIN_USER" "$READONLY_USER" \
    "$MIGRATION_USER" "$BACKUP_USER"; do
    if [[ ! "$name" =~ ^[a-z_][a-z0-9_]{0,62}$ ]]; then
        echo "Invalid database or role identifier: $name" >&2
        exit 1
    fi
done

# Prevent HBA directive injection via CIDR environment variables.
for cidr in "$DB_ALLOWED_CIDR" "$DB_ROOT_ALLOWED_CIDR"; do
    if [[ ! "$cidr" =~ ^[0-9a-fA-F:.]+/[0-9]{1,3}$ ]]; then
        echo "Invalid CIDR: $cidr" >&2
        exit 1
    fi
done

cat > /tmp/postgresql-pg_hba.conf <<HBA
# Internal administrative Unix socket
local   all   postgres   peer
local   all   all        reject

# Root: localhost and configurable IPv4 CIDR (all IPv4 by default)
hostssl all postgres 127.0.0.1/32 scram-sha-256
hostssl all postgres ${DB_ROOT_ALLOWED_CIDR} scram-sha-256

# Application, migration and backup roles: localhost + configurable IPv4
hostssl ${POSTGRES_DB} ${ADMIN_USER},${READONLY_USER},${MIGRATION_USER},${BACKUP_USER} 127.0.0.1/32 scram-sha-256
hostssl ${POSTGRES_DB} ${ADMIN_USER},${READONLY_USER},${MIGRATION_USER},${BACKUP_USER} ${DB_ALLOWED_CIDR} scram-sha-256

# Reject all other TCP connections, including non-TLS
host all all 0.0.0.0/0 reject
host all all ::/0 reject
HBA

chmod 644 /tmp/postgresql-pg_hba.conf
exec docker-entrypoint.sh "$@"
```

**Perbaikan utama dari implementasi awal:** `chown` dan `chmod` pada parent mount `/var/lib/postgresql` sebelum official entrypoint dijalankan. Ini mengatasi `mkdir: cannot create directory '/var/lib/postgresql': Permission denied`. Tidak perlu hardcode UID/GID atau menggunakan `chmod 777`. Service postgres harus tetap memulai script sebagai OS root; official entrypoint yang menurunkan privilege menjadi OS user `postgres`.

`hostssl` mewajibkan TLS pada koneksi TCP. `ssl=on` saja tidak cukup. Unix socket internal memakai peer authentication khusus OS user `postgres`, bukan password. PostgreSQL mengevaluasi HBA dari atas ke bawah; rule pertama yang cocok menentukan hasil. Dengan `DB_ROOT_ALLOWED_CIDR=0.0.0.0/0` dan `DB_ALLOWED_CIDR=0.0.0.0/0`, kelima role dapat melakukan autentikasi dari semua IPv4 yang dapat menjangkau port database. Rule ini bukan `trust`: TLS dan password SCRAM tetap wajib. IPv6 serta koneksi TCP tanpa TLS tetap ditolak pada konfigurasi default. Firewall harus membatasi siapa yang dapat menjangkau port.

### Penyelarasan dengan konfigurasi final

Konfigurasi final deployment mengizinkan semua role melalui IPv4 karena VPN belum tersedia. Panduan general ini mempertahankan access policy tersebut, tetapi memindahkan CIDR ke `.env` supaya tidak perlu mengedit script ketika whitelist berubah. Dengan default `.env`, rule TCP efektifnya adalah:

```conf
hostssl all postgres 127.0.0.1/32 scram-sha-256
hostssl all postgres 0.0.0.0/0 scram-sha-256
hostssl app_db app_admin,app_readonly,app_migrate,app_backup 127.0.0.1/32 scram-sha-256
hostssl app_db app_admin,app_readonly,app_migrate,app_backup 0.0.0.0/0 scram-sha-256
host all all 0.0.0.0/0 reject
host all all ::/0 reject
```

Jangan menambahkan rule `0.0.0.0/0` hardcoded sebelum rule `${DB_ALLOWED_CIDR}` atau `${DB_ROOT_ALLOWED_CIDR}`. Rule yang lebih luas akan cocok terlebih dahulu sehingga whitelist dari `.env` tidak dapat membatasi koneksi. Rule loopback sengaja dipertahankan agar maintenance lokal tetap bisa berjalan ketika CIDR remote dipersempit.

## 7. Initialization SQL dan database roles

Buat `nano init/01-roles.sql`:

```sql
\set ON_ERROR_STOP on
\getenv db_name POSTGRES_DB
\getenv admin_user ADMIN_USER
\getenv admin_password ADMIN_PASSWORD
\getenv readonly_user READONLY_USER
\getenv readonly_password READONLY_PASSWORD
\getenv migration_user MIGRATION_USER
\getenv migration_password MIGRATION_PASSWORD
\getenv backup_user BACKUP_USER
\getenv backup_password BACKUP_PASSWORD

BEGIN;

CREATE ROLE :"admin_user" LOGIN PASSWORD :'admin_password';
CREATE ROLE :"readonly_user" LOGIN PASSWORD :'readonly_password';
CREATE ROLE :"migration_user" LOGIN PASSWORD :'migration_password';
CREATE ROLE :"backup_user" LOGIN BYPASSRLS PASSWORD :'backup_password';

REVOKE ALL ON DATABASE :"db_name" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"db_name" TO
    :"admin_user", :"readonly_user", :"migration_user", :"backup_user";

REVOKE ALL ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO :"migration_user";
GRANT USAGE ON SCHEMA public TO
    :"admin_user", :"readonly_user", :"backup_user";

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public
    TO :"admin_user";
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public
    TO :"admin_user";
GRANT SELECT ON ALL TABLES IN SCHEMA public
    TO :"readonly_user", :"backup_user";
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public
    TO :"readonly_user", :"backup_user";

ALTER DEFAULT PRIVILEGES FOR ROLE :"migration_user" IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"admin_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"migration_user" IN SCHEMA public
    GRANT SELECT ON TABLES TO :"readonly_user", :"backup_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"migration_user" IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO :"admin_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"migration_user" IN SCHEMA public
    GRANT SELECT ON SEQUENCES TO :"readonly_user", :"backup_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"migration_user"
    REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Allows maintenance to request TLS configuration reload, not superuser.
GRANT EXECUTE ON FUNCTION pg_catalog.pg_reload_conf() TO :"backup_user";

COMMIT;
```

`psql` interpolation dengan `:"variable"` untuk identifier dan `:'variable'` untuk literal menghindari manual string concatenation pada SQL. Role backup diberi BYPASSRLS agar backup tidak kehilangan row karena RLS; credential ini tetap sensitif. Ia juga bisa meminta reload seluruh konfigurasi, bukan hanya TLS. Privilege baca/backup di sini ditujukan untuk object di schema `public` yang dibuat oleh migration role; custom schema, extension, large objects, atau object yang dibuat oleh role lain membutuhkan grant tambahan.

**Penting:** initialization SQL hanya dijalankan pada data directory kosong. Mengubah username/password di `.env` sesudah initialization tidak otomatis mengubah role database.

## 8. TLS certificate automation

Buat `nano scripts/tls.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail
umask 077

CERT=/tls/current/server.crt
KEY=/tls/current/server.key
STAMP=/state/tls-last-check

log() { echo "[TLS] $(date -Iseconds) $*"; }

ensure_certificate() {
    local renew_seconds=$((TLS_RENEW_BEFORE_DAYS * 86400))

    if [[ -s "$CERT" && -s "$KEY" ]] &&
        openssl x509 -in "$CERT" -checkend "$renew_seconds" -noout >/dev/null 2>&1; then
        log "Certificate is still valid."
        return 0
    fi

    log "Generating new TLS certificate..."
    local cert_dir
    cert_dir=$(mktemp -d /tls/cert.XXXXXXXX)

    openssl req -x509 -newkey rsa:3072 -sha256 -nodes \
        -days "$TLS_VALID_DAYS" \
        -keyout "$cert_dir/server.key" \
        -out "$cert_dir/server.crt" \
        -subj "/CN=${TLS_CN}" \
        -addext "subjectAltName=DNS:${TLS_CN}" \
        -addext "extendedKeyUsage=serverAuth" \
        -addext "basicConstraints=critical,CA:FALSE"

    chmod 600 "$cert_dir/server.key"
    chmod 644 "$cert_dir/server.crt"

    # Publish certificate and private key as a pair.
    ln -s "${cert_dir##*/}" "/tls/.next.$$"
    mv -Tf "/tls/.next.$$" /tls/current
    log "New certificate generated."
    openssl x509 -in "$CERT" -noout -enddate
}

live_fingerprint() {
    timeout 10 openssl s_client -starttls postgres \
        -connect "${PGHOST}:${PGPORT}" </dev/null 2>/dev/null |
        openssl x509 -noout -fingerprint -sha256
}

check_certificate() {
    local now last expected active result current dir i
    now=$(date +%s)

    if [[ "${1:-}" != --force && -f "$STAMP" ]]; then
        last=$(stat -c %Y "$STAMP")
        if (( now - last < TLS_CHECK_INTERVAL )); then
            return 0
        fi
    fi

    log "Checking TLS certificate..."
    ensure_certificate
    expected=$(openssl x509 -in "$CERT" -noout -fingerprint -sha256)
    active=$(live_fingerprint || true)

    if [[ "$active" != "$expected" ]]; then
        log "Reloading PostgreSQL configuration..."
        result=$(psql -XAt --no-password -v ON_ERROR_STOP=1 \
            -c 'SELECT pg_catalog.pg_reload_conf();')
        [[ "$result" == t ]] || return 1
    fi

    # Reload request success does not itself prove that TLS was reloaded.
    for ((i = 0; i < 10; i++)); do
        active=$(live_fingerprint || true)
        if [[ "$active" == "$expected" ]]; then
            current=$(readlink /tls/current)
            for dir in /tls/cert.*; do
                if [[ -d "$dir" && "$dir" != "/tls/$current" ]]; then
                    rm -rf -- "$dir"
                fi
            done
            touch "$STAMP"
            log "Active certificate verified."
            openssl x509 -in "$CERT" -noout -enddate
            return 0
        fi
        sleep 2
    done

    log "ERROR: Active certificate verification failed."
    return 1
}

case "${1:-}" in
    bootstrap)
        chown postgres:postgres /tls /backups /state
        chmod 700 /tls /backups /state
        exec gosu postgres bash "$0" ensure
        ;;
    ensure)
        exec 9>/tls/.lock
        flock 9
        ensure_certificate
        ;;
    check)
        exec 9>/tls/.lock
        flock 9
        check_certificate "${2:-}"
        ;;
    *)
        echo "Usage: $0 {bootstrap|ensure|check [--force]}" >&2
        exit 1
        ;;
esac
```

Cara kerja:

1. Bootstrap membuat certificate jika belum tersedia atau hampir expired.
2. Worker memeriksa certificate setiap 24 jam, menggunakan `openssl x509 -checkend` untuk mendeteksi masa berlaku kurang dari threshold.
3. Saat renewal, certificate dan key baru dibuat dalam direktori terpisah. Symlink `current` diganti secara atomik.
4. Worker meminta reload melalui `pg_reload_conf()`, kemudian memeriksa fingerprint certificate yang disajikan server.
5. Certificate lama dihapus dan timestamp sukses diperbarui hanya setelah fingerprint cocok. Jika gagal, worker mencoba lagi pada polling berikutnya.

Tidak perlu SQLite: tanggal expiry sudah ada dalam certificate, dan file `/state/tls-last-check` menyimpan timestamp pengecekan sukses terakhir. Tidak perlu Docker socket atau restart PostgreSQL untuk renewal rutin. Existing TLS sessions tidak diputus oleh reload; koneksi baru menggunakan certificate baru.

## 9. Automated backup dan retention

Buat `nano scripts/backup.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail
umask 077
export LC_ALL=C
shopt -s nullglob

BACKUP_DIR=/backups
log() { echo "[BACKUP] $(date -Iseconds) $*"; }

[[ "$BACKUP_KEEP" =~ ^[1-9][0-9]*$ ]] || {
    echo "BACKUP_KEEP must be a positive integer" >&2
    exit 1
}

rotate_backups() {
    local files=("$BACKUP_DIR"/"$PGDATABASE"-*.dump)
    while (( ${#files[@]} > BACKUP_KEEP )); do
        log "Removing old backup: ${files[0]}"
        rm -- "${files[0]}"
        files=("${files[@]:1}")
    done
}

exec 9>"$BACKUP_DIR/.backup.lock"
if ! flock -n 9; then
    log "Another backup is running."
    exit 0
fi

# Clean incomplete archives left by interrupted runs.
rm -f -- "$BACKUP_DIR"/.pending.*
rotate_backups
files=("$BACKUP_DIR"/"$PGDATABASE"-*.dump)

if [[ "${1:-}" != --force ]] && (( ${#files[@]} > 0 )); then
    latest="${files[${#files[@]}-1]}"
    last=$(stat -c %Y "$latest")
    now=$(date +%s)
    if (( now - last < BACKUP_INTERVAL )); then
        exit 0
    fi
fi

# UTC timestamp with nanoseconds to avoid same-second name collisions.
timestamp=$(date -u +%Y%m%dT%H%M%S%NZ)
filename="$BACKUP_DIR/${PGDATABASE}-${timestamp}.dump"
tmp=$(mktemp "$BACKUP_DIR/.pending.XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT

log "Starting database backup..."
pg_dump --no-password --format=custom \
    --lock-wait-timeout=30s --file="$tmp"

# Basic archive metadata check (not a full restore test).
pg_restore --list "$tmp" >/dev/null

# Record completion time for the next scheduled backup.
touch "$tmp"
mv -- "$tmp" "$filename"
log "Backup completed: $filename"

rotate_backups
log "Backup rotation completed."
```

Backup pertama langsung dibuat ketika worker mulai dan belum ada archive. Backup selanjutnya dilakukan 48 jam setelah backup terakhir sukses, dengan toleransi polling. Jika VPS mati melewati jadwal, worker akan melakukan backup ketika kembali aktif dan database siap. Jika `pg_dump` gagal, temporary file dibersihkan dan backup sebelumnya dipertahankan. Saat ada 5 archive, archive baru dipublikasikan sebelum yang tertua dihapus. Dengan demikian disk perlu cukup untuk sementara menyimpan 6 archive, selain database dan WAL.

Contoh rotasi (satu backup tiap 2 hari):

| Hari | Backup tersimpan |
| --- | --- |
| 0 | 0 |
| 4 | 0, 2, 4 |
| 8 | 0, 2, 4, 6, 8 |
| 10 | 2, 4, 6, 8, 10 |
| 12 | 4, 6, 8, 10, 12 |

`pg_dump` membuat logical snapshot yang konsisten. Backup ini hanya mencakup satu database, bukan seluruh cluster dan global roles. `pg_restore --list` hanya menguji metadata archive; lakukan restore testing secara rutin.

## 10. Maintenance worker

Buat `nano scripts/worker.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail

trap 'exit 0' TERM INT
log() { echo "[WORKER] $(date -Iseconds) $*"; }

for value in "$TLS_VALID_DAYS" "$TLS_RENEW_BEFORE_DAYS" \
    "$TLS_CHECK_INTERVAL" "$BACKUP_INTERVAL" "$BACKUP_KEEP" \
    "$WORKER_POLL_INTERVAL"; do
    [[ "$value" =~ ^[1-9][0-9]*$ ]] || {
        log "Invalid maintenance setting: expected positive integer."
        exit 1
    }
done
(( TLS_VALID_DAYS > TLS_RENEW_BEFORE_DAYS )) || {
    log "TLS validity must exceed renewal threshold."
    exit 1
}

log "Maintenance worker started."
while true; do
    if ! bash /scripts/tls.sh check; then
        log "TLS check failed. Will retry."
    fi
    if ! bash /scripts/backup.sh; then
        log "Backup failed. Will retry."
    fi
    sleep "$WORKER_POLL_INTERVAL" &
    wait $!
done
```

Worker menjalankan pengecekan setiap 5 menit. Interval TLS dan backup ditentukan oleh script masing-masing, bukan berdasarkan jumlah restart worker. Saat idle worker tidur (`sleep`) sehingga CPU usage rendah. Kedua task berjalan serial; backup yang sangat lama dapat menunda TLS check. Tidak ada cron daemon tambahan.

## 11. Deploy dan initial validation

### Firewall sebelum deploy

Karena default database listen pada seluruh IPv4 dan HBA semua role mengizinkan semua IPv4, siapkan firewall host/provider sebelum menjalankan Compose. Contoh UFW dengan IP administrator dokumentasi `203.0.113.10` (ganti dengan IP publik client yang sebenarnya), port default 5432:

```bash
ufw status verbose
ufw allow from 203.0.113.10/32 to any port 5432 proto tcp
ufw status numbered
```

Pastikan firewall aktif, default incoming policy menolak traffic yang tidak diizinkan, dan tidak ada rule lain yang membuka port tersebut untuk semua IP. Hapus rule yang terlalu luas setelah memeriksa nomornya. Jika firewall belum aktif, pastikan akses SSH/management dan service lain yang diperlukan sudah diizinkan sebelum mengaktifkannya agar tidak terkunci dari VPS. Sesuaikan port dengan `DB_PORT`, serta periksa firewall provider/security group. Tidak disarankan membuka port database ke seluruh internet; untuk client dengan IP dinamis, utamakan SSH tunnel/VPN.

### Jalankan deployment

Atur permission:

```bash
chmod 755 scripts/*.sh
chmod 644 init/*.sql Dockerfile docker-compose.yml .dockerignore
chmod 600 .env
```

Validasi dan jalankan:

```bash
bash -n scripts/start-db.sh && bash -n scripts/tls.sh
bash -n scripts/backup.sh && bash -n scripts/worker.sh
docker compose config --quiet
docker compose up -d --build
docker compose ps -a
```

Expected status:

| Service | Status |
| --- | --- |
| bootstrap | Exited (0) — normal |
| postgres | Up (healthy) |
| maintenance | Up |

Lihat log:

```bash
docker compose logs -f postgres maintenance
```

Expected log (ilustrasi, timestamp dan nama archive akan berbeda):

```text
[WORKER] Maintenance worker started.
[TLS] Checking TLS certificate...
[TLS] Certificate is still valid.
[TLS] Active certificate verified.
[BACKUP] Starting database backup...
[BACKUP] Backup completed: /backups/app_db-<timestamp>.dump
[BACKUP] Backup rotation completed.
```

Saat pertama kali initialization, official image akan menjalankan temporary server, membuat database, menjalankan SQL, menghentikan temporary server, kemudian menjalankan PostgreSQL utama. Log `received fast shutdown request` pada tahap ini normal jika diikuti `PostgreSQL init process complete` dan `database system is ready to accept connections`.

## 12. Custom port, remote access dan pgAdmin

### A. Custom port

Edit `.env`:

```dotenv
DB_PORT=5433
```

Apply:

```bash
docker compose up -d
ss -ltnp | grep ':5433'
```

Database, healthcheck, backup dan TLS checker memakai `DB_PORT` yang sama. Tidak perlu `ports:` karena menggunakan host networking. Sesuaikan firewall dan client connection string jika port berubah.

### B. Remote access untuk application, migration dan backup roles

Default `.env` sudah mendukung akses semua role dari IPv4 eksternal, tanpa memerlukan VPN:

```dotenv
DB_LISTEN_ADDRESSES=0.0.0.0
DB_ALLOWED_CIDR=0.0.0.0/0
DB_ROOT_ALLOWED_CIDR=0.0.0.0/0
```

| Environment | Fungsi |
| --- | --- |
| `DB_LISTEN_ADDRESSES` | Interface IP server yang menerima koneksi. |
| `DB_ROOT_ALLOWED_CIDR` | Rentang IP sumber client untuk `postgres`. |
| `DB_ALLOWED_CIDR` | Rentang IP sumber client untuk read/write, read-only, migration dan backup. |

IP sumber client tidak sama dengan IP tujuan VPS. Untuk mengetahui IP publik keluar dari komputer client, jalankan `curl -4 https://api.ipify.org` pada komputer client (bukan VPS). NAT, VPN atau routing dapat membuat IP sumber yang dilihat PostgreSQL berbeda. Gunakan IP pada log PostgreSQL untuk mengonfirmasi.

Jika kelak menggunakan private network/VPN, contoh IP database `10.0.0.10` dan IP backend `10.0.0.20` (ganti sesuai network sebenarnya):

```dotenv
DB_LISTEN_ADDRESSES=127.0.0.1,10.0.0.10
DB_ALLOWED_CIDR=10.0.0.20/32
DB_ROOT_ALLOWED_CIDR=10.0.0.0/24
```

Jika menggunakan UFW dan port default:

```bash
ufw allow from 10.0.0.20 to any port 5432 proto tcp
ufw status verbose
docker compose up -d
```

Pertahankan firewall yang mengizinkan hanya IP backend dan administrator tepercaya (termasuk firewall provider). Host networking menggunakan network stack VPS sehingga firewall host relevan. Sesuaikan firewall dan CIDR administrator untuk jaringan tersebut. CIDR `/32` berarti satu IP, `/24` berarti satu subnet IPv4 berisi 256 alamat, dan `0.0.0.0/0` berarti seluruh IPv4. Backup worker tetap menggunakan localhost.

### C. Remote access untuk root / pgAdmin

Konfigurasi default `.env` sudah mendukung koneksi root dan semua role dari IPv4 eksternal:

```dotenv
DB_LISTEN_ADDRESSES=0.0.0.0
DB_ROOT_ALLOWED_CIDR=0.0.0.0/0
DB_ALLOWED_CIDR=0.0.0.0/0
```

`DB_LISTEN_ADDRESSES` adalah alamat interface server yang menerima koneksi, sedangkan `DB_ROOT_ALLOWED_CIDR` adalah rentang IP sumber client yang diperbolehkan oleh HBA. Jangan menggunakan IP client sebagai listen address server. Startup script sudah menghasilkan rule berikut dari environment variable:

```conf
hostssl all postgres 127.0.0.1/32 scram-sha-256
hostssl all postgres 0.0.0.0/0 scram-sha-256
```

Untuk deployment yang sudah menggunakan Compose dan startup script di panduan ini, cukup edit `.env` lalu recreate container:

```bash
docker compose up -d --force-recreate postgres maintenance
docker compose ps -a
```

Recreate menimbulkan downtime singkat, tetapi tidak menghapus database atau certificate pada bind mount. Tidak perlu rebuild image. Jangan edit HBA sementara langsung karena startup script akan membuat ulang file tersebut.

**Firewall tetap wajib dibatasi** sebelum mengaktifkan remote access. Contoh untuk mengizinkan IP publik administrator (ganti IP contoh dengan IP client aktual, port sesuai `.env`):

```bash
ufw allow from 203.0.113.10/32 to any port 5432 proto tcp
ufw status verbose
```

Pastikan firewall aktif dan tidak memiliki rule yang membolehkan seluruh internet mengakses port database. Jika menginginkan pertahanan tambahan pada lapisan HBA, ubah:

```dotenv
DB_ROOT_ALLOWED_CIDR=203.0.113.10/32
```

Lalu jalankan kembali perintah recreate di atas. Rule localhost tetap aktif. Jika IP client berubah, perbarui firewall dan CIDR HBA jika menggunakan whitelist tersebut. Direct public access dengan `sslmode=require` masih memiliki risiko MITM karena server identity umumnya tidak diverifikasi.

**Alternatif lebih aman:** gunakan SSH tunnel atau VPN. Untuk mode SSH tunnel-only, set `DB_LISTEN_ADDRESSES=127.0.0.1`, `DB_ROOT_ALLOWED_CIDR=127.0.0.1/32` dan `DB_ALLOWED_CIDR=127.0.0.1/32`, tutup akses publik port database, dan pada pgAdmin gunakan `127.0.0.1` sebagai database host serta isi tab SSH Tunnel. Verifikasi host key SSH.

Isi pgAdmin (direct connection):

| Field | Value |
| --- | --- |
| Host name/address | IP atau hostname VPS database |
| Port | `DB_PORT` |
| Maintenance database | `postgres` untuk root, atau `POSTGRES_DB` (contoh `app_db`) untuk role aplikasi |
| Username | `postgres` atau role yang sesuai |
| Password | Password role |
| SSL mode (tab Parameters) | `require` |
| Client certificate / key | Kosong |
| Root certificate | Kosong |

Uji dari komputer client (bukan dari dalam VPS) dengan psql jika tersedia:

```bash
psql "host=IP_PUBLIK_VPS port=5432 dbname=postgres user=postgres sslmode=require" -W
```

Ganti `IP_PUBLIK_VPS` dan port sesuai deployment. Setelah login, jalankan `\conninfo` untuk memastikan TLS aktif. Uji juga migration role (gunakan database aplikasi, bukan `postgres`):

```bash
psql "host=IP_PUBLIK_VPS port=5432 dbname=app_db user=app_migrate sslmode=require" -W
```

Setelah koneksi berhasil, jalankan migration tool aplikasi menggunakan credential migration role.

`pg_hba.conf rejects connection` berarti request sudah sampai ke PostgreSQL tetapi tidak cocok dengan allow rule. Ini bukan bukti password salah. Periksa source IP, role, database, SSL mode, dan urutan HBA. Non-root roles pada konfigurasi ini hanya boleh connect ke database aplikasi, bukan maintenance database `postgres`.

### D. Connection string

```dotenv
DATABASE_URL=postgresql://app_admin:PASSWORD@127.0.0.1:5432/app_db?sslmode=require
MIGRATION_DATABASE_URL=postgresql://app_migrate:PASSWORD@127.0.0.1:5432/app_db?sslmode=require
```

Ganti username, password, host, port dan database sesuai `.env`. Untuk aplikasi gunakan admin, bukan superuser. Jalankan migration dengan migration role.

## 13. Testing

Command berikut mengambil nama database dan role dari environment container agar tetap berlaku jika nama diubah.

### A. Cek roles dan HBA

```bash
docker compose exec -u postgres postgres sh -c \
    'psql -U postgres -d "$POSTGRES_DB" -c "\du"'

docker compose exec -u postgres postgres sh -c \
    'psql -U postgres -d "$POSTGRES_DB" -c "SELECT line_number, type, database, user_name, address, auth_method, error FROM pg_hba_file_rules ORDER BY line_number;"'
```

Pastikan keempat role tersedia dan kolom `error` pada HBA kosong.

### B. TLS wajib aktif

```bash
docker compose exec -e PGSSLMODE=require postgres sh -c \
    'psql -h 127.0.0.1 -p "$PGPORT" -U "$ADMIN_USER" -d "$POSTGRES_DB" -W'
```

Setelah login:

```sql
SELECT ssl, version, cipher, bits
FROM pg_stat_ssl
WHERE pid = pg_backend_pid();
```

Expected: `ssl = true`, TLS 1.2 atau 1.3.

Uji negative case:

```bash
docker compose exec -e PGSSLMODE=disable postgres sh -c \
    'psql -h 127.0.0.1 -p "$PGPORT" -U "$ADMIN_USER" -d "$POSTGRES_DB" -W'
```

Koneksi tanpa TLS harus ditolak.

### C. Cek privilege

Login sebagai migration user:

```bash
docker compose exec -e PGSSLMODE=require postgres sh -c \
    'psql -h 127.0.0.1 -p "$PGPORT" -U "$MIGRATION_USER" -d "$POSTGRES_DB" -W'
```

Buat tabel test (gunakan nama yang belum ada):

```sql
CREATE TABLE public.test_permission (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL
);
INSERT INTO public.test_permission (name) VALUES ('test');
```

Login dengan masing-masing role via pgAdmin/psql, lalu uji satu per satu:

| Operation | Admin | Read-only | Backup | Migration (owner) |
| --- | --- | --- | --- | --- |
| SELECT | OK | OK | OK | OK |
| INSERT / UPDATE / DELETE | OK | Ditolak | Ditolak | OK |
| CREATE TABLE | Ditolak | Ditolak | Ditolak | OK |
| DROP TABLE yang dibuat migration | Ditolak | Ditolak | Ditolak | OK |

Gunakan tabel test saja; jangan uji DROP pada tabel aplikasi. Backup role dapat diuji melalui localhost dengan `docker compose exec maintenance psql -X`, dan dari client eksternal yang diizinkan firewall. Worker tetap menggunakan localhost.

Setelah testing, login sebagai migration user dan hapus tabel test:

```sql
DROP TABLE public.test_permission;
```

### D. Cek automation

```bash
ls -lh backups/
stat state/tls-last-check
docker compose logs --tail=100 maintenance
```

Untuk memverifikasi rotasi, lakukan beberapa manual backup pada instance test dan pastikan jumlah archive tidak melebihi `BACKUP_KEEP` setelah selesai. Untuk renewal, gunakan instance disposable dengan `TLS_VALID_DAYS=2` dan `TLS_RENEW_BEFORE_DAYS=1`; setelah memasuki threshold jalankan forced check, lalu pastikan fingerprint berubah tanpa restart database. Jangan sengaja membuat certificate production expired. `--force` melewati interval check, bukan memaksa penerbitan certificate baru jika certificate masih valid.

## 14. Maintenance commands

Jalankan semua command dari deployment directory.

```bash
# Status dan logs
docker compose ps -a
docker compose logs -f postgres maintenance

# Manual backup (tetap mengikuti retention)
docker compose exec maintenance bash /scripts/backup.sh --force

# Daftar backup
ls -lh backups/*.dump

# Cek tanggal TLS
docker compose exec maintenance openssl x509 \
    -in /tls/current/server.crt -noout -dates

# Manual TLS check
docker compose exec maintenance bash /scripts/tls.sh check --force

# Cek fingerprint aktif yang disajikan server
docker compose exec maintenance bash -c \
    'openssl s_client -starttls postgres -connect "$PGHOST:$PGPORT" </dev/null 2>/dev/null | openssl x509 -noout -fingerprint -sha256'

# CPU, RAM dan storage
docker stats --no-stream
du -sh data tls backups state
df -h .

# Stop dan start (bind mount tetap tersimpan)
docker compose down
docker compose up -d
```

### Minor update PostgreSQL

```bash
docker compose exec maintenance bash /scripts/backup.sh --force
docker compose build --pull
docker compose up -d
```

Baca release notes, pastikan backup bisa direstore dan jadwalkan maintenance window. Tag `18-bookworm` bergerak mengikuti minor release; untuk reproducibility lebih ketat, pin image tag/digest yang sudah diuji dan gunakan proses update terjadwal. Jangan mengganti major version tanpa `pg_upgrade` atau dump/restore yang direncanakan.

### Password rotation

Mengubah `.env` tidak mengubah password dalam database. Login via local peer:

```bash
docker compose exec -u postgres postgres psql -U postgres -d postgres
```

Jalankan `\password app_admin` (ganti nama role), masukkan password baru, lalu update `.env` dan client terkait. Untuk backup password, update worker dan healthcheck bersamaan. Recreate container untuk menerapkan environment terbaru:

```bash
docker compose up -d --force-recreate postgres maintenance
```

Perubahan ini menyebabkan downtime singkat. Koordinasikan dengan aplikasi. Jangan memasukkan password plaintext ke shell history.

## 15. Backup restore dan disaster recovery

### A. Restore test (rekomendasi, tanpa mengubah database aplikasi)

Pilih backup yang tersedia. Gunakan root dan nama database test yang belum ada. Restore mengasumsikan role dan extension yang dirujuk oleh archive sudah tersedia di cluster.

```bash
ls -lh backups/*.dump
BACKUP_FILE=backups/NAMA_FILE_BACKUP.dump

docker compose exec -u postgres postgres \
    createdb -U postgres -T template0 restore_test

docker compose exec -T -u postgres postgres pg_restore \
    -U postgres -d restore_test --exit-on-error --single-transaction \
    < "$BACKUP_FILE"

docker compose exec -u postgres postgres \
    psql -U postgres -d restore_test -c '\dt'
```

Verifikasi row count, constraint dan data penting. Restore test di cluster yang sama memakai storage/CPU cluster; jika database besar, gunakan instance terpisah. Setelah selesai, hapus hanya database test:

```bash
docker compose exec -u postgres postgres dropdb -U postgres restore_test
```

### B. Restore database aplikasi (destructive operation)

Stop traffic aplikasi. Pilih archive yang sudah diverifikasi dan salin ke lokasi di luar direktori retention sebelum membuat safety backup, supaya archive pilihan tidak ikut terhapus saat rotasi. Hentikan worker sebelum restore.

```bash
docker compose exec maintenance bash /scripts/backup.sh --force
docker compose stop maintenance

BACKUP_FILE=backups/NAMA_FILE_BACKUP.dump

docker compose exec -T -u postgres postgres sh -c \
    'pg_restore -U postgres -d "$POSTGRES_DB" --clean --if-exists --exit-on-error --single-transaction' \
    < "$BACKUP_FILE"
```

`--clean` menghapus object yang tercantum di archive, bukan semua object yang mungkin ada dalam target. Untuk recovery penuh, restore ke database kosong/cluster terpisah dan switch aplikasi setelah validasi. Jangan lanjutkan jika safety backup atau restore gagal; investigasi terlebih dahulu. Setelah validasi berhasil:

```bash
docker compose start maintenance
```

Simpan salinan `.env` (terenkripsi), initialization SQL, Dockerfile, Compose, scripts, dan archive di luar VPS. `pg_dump` tidak menyertakan global roles; konfigurasi role yang sudah berubah sejak initialization perlu dipulihkan secara terpisah, misalnya dengan `pg_dumpall --globals-only` yang disimpan dengan aman (dapat berisi password verifier).

## 16. Troubleshooting

| Error / kondisi | Penyebab / solusi |
| --- | --- |
| `mkdir: cannot create directory '/var/lib/postgresql': Permission denied` | Pastikan `chown postgres:postgres /var/lib/postgresql` dan `chmod 700` ada pada `start-db.sh`. Periksa bind mount writable dan script dijalankan sebagai root. |
| `pg_hba.conf rejects connection` | Source IP, user, database atau SSL tidak cocok. Periksa `DB_ROOT_ALLOWED_CIDR` untuk root, `DB_ALLOWED_CIDR` untuk role aplikasi, migration dan backup, urutan HBA, dan gunakan `sslmode=require`. Recreate setelah mengubah `.env`. |
| `password authentication failed` | Credential tidak cocok. Jika database sudah diinisialisasi, ubah dengan `\password` dan sinkronkan `.env`. |
| `connection refused` | Periksa port, listen address, status container dan firewall. |
| `address already in use` | Port host dipakai service lain. Ubah `DB_PORT`. |
| Bootstrap `Exited (0)` | Normal untuk one-shot service. |
| Worker tidak start | PostgreSQL belum healthy; periksa log postgres dan healthcheck. |
| Backup gagal | Periksa disk, password, grants, RLS, schema tambahan, dan log pg_dump. |
| TLS reload gagal | Periksa log postgres, certificate/key, file permission dan grant `pg_reload_conf()`. Worker akan retry. |

Untuk masalah permission pada deployment existing, jangan hapus data. Jalankan dari direktori deployment:

```bash
docker compose down
docker compose run --rm --no-deps --user root \
    --entrypoint bash postgres \
    -c 'chown postgres:postgres /var/lib/postgresql && chmod 700 /var/lib/postgresql'
docker compose up -d
```

Ini hanya memperbaiki parent mount; jika child directory memiliki ownership salah, investigasi terlebih dahulu. Hindari `chmod 777` dan hindari menghapus `data/` sebagai troubleshooting rutin.

## 17. Production checklist

- [ ] Semua password unik dan bukan placeholder; `.env` mode 600.
- [ ] Port dan bind mount sesuai deployment; disk cukup termasuk ruang backup sementara.
- [ ] Bootstrap sukses, postgres healthy, maintenance running.
- [ ] Firewall aktif dan hanya mengizinkan IP tepercaya ke port database sebelum deploy; kedua CIDR HBA dipersempit bila memungkinkan.
- [ ] Remote login semua role via IPv4 dan TLS diuji dari client yang diizinkan; client dari IP tidak tepercaya diblokir oleh firewall.
- [ ] TLS aktif dan non-TLS connection ditolak.
- [ ] Role privileges diuji, termasuk object baru dari migration.
- [ ] Backup otomatis berhasil dan retention terbukti berjalan.
- [ ] Restore test berhasil dan prosedur disaster recovery terdokumentasi.
- [ ] Renewal certificate dan reload diuji pada instance disposable.
- [ ] Backup off-site dan monitoring/alerting tersedia jika data kritis.

## 18. Kelebihan dan kekurangan

### Kelebihan

- **Simple deployment:** seluruh service dan automation dimulai dengan `docker compose up -d --build`.
- **Centralized configuration:** port, database, role, credential, interval dan retention dikontrol melalui `.env`.
- **Least privilege:** aplikasi, read-only, migration dan backup memiliki role terpisah; root tidak digunakan oleh aplikasi.
- **Remote access:** seluruh role dapat diakses dari IPv4 eksternal melalui pgAdmin/psql atau aplikasi tanpa client certificate, dengan TLS dan password.
- **TLS enforcement:** koneksi TCP wajib terenkripsi dan memakai SCRAM password authentication.
- **Automated maintenance:** backup dan certificate renewal tidak membutuhkan cron, SQLite atau Docker socket.
- **Minim downtime:** reload certificate tanpa restart PostgreSQL; worker memverifikasi fingerprint aktif.
- **Persistent storage:** data, backup, certificate dan timestamp tetap ada setelah container direcreate.
- **Backup safety:** locking, temporary archive, basic validation, dan retention setelah backup sukses.

### Kekurangan dan trade-off

| Area | Batasan | Mitigasi / peningkatan |
| --- | --- | --- |
| Single node | VPS atau disk gagal, database tidak tersedia. Tidak ada failover. | Restore plan, off-site backup; replication jika diperlukan. |
| RPO | Backup 48 jam berarti potensi kehilangan data sekitar 48 jam atau lebih jika backup gagal/terlambat. | Backup lebih sering atau WAL archiving/PITR sesuai kebutuhan bisnis. |
| Local backup | Data dan backup dapat hilang bersamaan jika disk VPS rusak. | Salin archive terenkripsi ke object storage/VPS lain. |
| Remote access semua role | Default kedua CIDR HBA `0.0.0.0/0` memperluas attack surface jika firewall salah konfigurasi; superuser memiliki kontrol penuh atas cluster. | Firewall allowlist wajib; persempit kedua CIDR, gunakan SSH/VPN dan `verify-full` untuk verifikasi identitas server. |
| TLS identity | Self-signed + `require` umumnya tidak memverifikasi identitas server. | Private network/SSH/VPN; idealnya `verify-full` dengan CA tepercaya. Tidak perlu client certificate untuk password auth. |
| Credential management | Env dapat dibaca oleh pihak dengan akses Docker daemon/host yang berprivilege. | Permission ketat, Docker Secrets atau secret manager. |
| Backup privilege | BYPASSRLS memberi akses baca sensitif; role juga dapat meminta reload konfigurasi. Akses IPv4 eksternal menambah risiko penyalahgunaan credential. | Lindungi credential dan batasi firewall; idealnya batasi backup ke localhost dengan rule HBA tersendiri (keluarkan backup dari rule remote gabungan), pisahkan role maintenance bila perlu. |
| Role coverage | Default grants hanya untuk object yang dibuat migration role di schema `public`. | Tambahkan explicit/default grants untuk schema/owner/extension lain. |
| Backup format | `pg_restore --list` bukan full integrity verification; logical backup tidak memuat global roles. | Restore test rutin dan simpan globals/config dengan aman. |
| Resource usage | `pg_dump` dan restore memakai CPU, I/O, disk; worker menjalankan task serial. | Jadwalkan saat low traffic, monitor disk, optimasi bila ukuran database tumbuh. |
| Worker health | Worker retry saat gagal, tetapi tidak memiliki alerting/healthcheck khusus; backup panjang dapat menunda TLS check. | Monitor umur backup terakhir, expiry TLS, error logs dan resource; kirim alert. |
| Host network | Tidak ada network namespace isolation antara service host-network dan host. Potensi port conflict. | Restrict listen addresses, HBA dan firewall. Gunakan bridge jika tidak membutuhkan host mode. |
| Update | Minor update/recreate PostgreSQL menyebabkan downtime singkat. | Maintenance window dan image pinning yang terkelola. |
| Performance tuning | Default PostgreSQL belum tentu optimal untuk semua VPS. | Sesuaikan `shared_buffers`, `max_connections`, workload dan connection pooling berdasarkan pengukuran. |

**Rekomendasi:** baseline ini cocok untuk single-node yang membutuhkan setup sederhana. Untuk production dengan data penting, prioritaskan off-site backup, restore testing, monitoring/alerting dan network security sebelum menambah replication. High availability bukan pengganti backup.

## 19. Catatan validasi dan perubahan dari deployment awal

- Fix ownership parent bind mount, initialization SQL, bootstrap TLS, koneksi TLS worker dan backup pertama telah berhasil pada deployment awal yang menjadi dasar panduan ini.
- Versi general ini mengganti nama deployment/database/role hardcoded dengan variabel, menjadikan kedua CIDR dapat dikonfigurasi dengan default seluruh IPv4 untuk kelima role dan pembatasan firewall, memperkuat healthcheck dengan query terautentikasi, serta menghindari nama backup bentrok dalam satu detik. Struktur tiga service dan mekanisme maintenance tetap sama.
- Revisi access policy mengikuti script final yang diberikan pengguna; nama role tetap generik melalui `.env`. Rule IPv4 hardcoded yang redundan dihapus agar whitelist tidak terabaikan. Akses remote semua role belum diverifikasi secara langsung.
- Versi general belum diuji end-to-end menggunakan Docker/PostgreSQL di runtime penyusunan dokumentasi. Renewal aktual, restore dan retention penuh juga belum terbukti dari log deployment awal; lakukan checklist di atas sebelum penggunaan production.
- Panduan mengasumsikan Bash, GNU coreutils, official Debian PostgreSQL image, Compose v2 dan Linux host. Tidak dimaksudkan untuk migrasi in-place dari deployment existing dengan nama role berbeda.

## 20. Official references

- [PostgreSQL official Docker image](https://hub.docker.com/_/postgres)
- [Official Docker entrypoint source](https://github.com/docker-library/postgres/blob/master/docker-entrypoint.sh)
- [PostgreSQL 18 — TLS connections](https://www.postgresql.org/docs/18/ssl-tcp.html)
- [PostgreSQL 18 — SSL modes and server verification](https://www.postgresql.org/docs/18/libpq-ssl.html)
- [PostgreSQL 18 — connection settings](https://www.postgresql.org/docs/18/runtime-config-connection.html)
- [PostgreSQL 18 — pg_hba.conf](https://www.postgresql.org/docs/18/auth-pg-hba-conf.html)
- [PostgreSQL 18 — default privileges](https://www.postgresql.org/docs/18/sql-alterdefaultprivileges.html)
- [PostgreSQL 18 — privileges](https://www.postgresql.org/docs/18/ddl-priv.html)
- [PostgreSQL 18 — administration functions](https://www.postgresql.org/docs/18/functions-admin.html)
- [PostgreSQL 18 — pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html)
- [PostgreSQL 18 — pg_restore](https://www.postgresql.org/docs/18/app-pgrestore.html)
- [PostgreSQL 18 — pg_dumpall](https://www.postgresql.org/docs/18/app-pg-dumpall.html)
- [Docker host networking](https://docs.docker.com/engine/network/drivers/host/)
- [Docker Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/)
- [Docker Compose variable interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)
- [pgAdmin server dialog](https://www.pgadmin.org/docs/pgadmin4/latest/server_dialog.html)
- [OpenSSL x509](https://docs.openssl.org/3.0/man1/openssl-x509/)
