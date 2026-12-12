---
title: "Setup PostgreSQL 18 dengan Docker Compose, TLS, dan Backup Otomatis"
date: "2026-12-12"
excerpt: "Deploy template PostgreSQL 18 di Linux VPS dengan Docker Compose, koneksi TLS, role terpisah, backup otomatis, dan rotasi sertifikat."
tags: ["Database", "PostgreSQL", "Docker", "DevOps", "Security"]
---

## Setup PostgreSQL 18 dengan Docker Compose, TLS, dan Backup Otomatis

Menjalankan database di Docker perlu lebih dari sekadar menyalakan container. Kita juga perlu menjaga data tetap tersimpan, membatasi hak akses, mengenkripsi koneksi, dan menyiapkan backup yang bisa dipulihkan.

Di panduan ini kita akan memakai template PostgreSQL 18 bernama `avelenne-postgresql`. Stack ini berisi PostgreSQL, worker backup, dan worker TLS. Contohnya ditujukan untuk **instalasi baru pada Linux VPS**, bukan untuk mengganti atau menimpa database yang sudah ada.

Template memakai Docker Compose v2 dan host networking Linux. Default-nya PostgreSQL hanya menerima koneksi dari `127.0.0.1`. Backup pertama berjalan setelah database sehat, lalu dijadwalkan setiap 48 jam dengan retensi lima file. Sertifikat self-signed diperbarui otomatis ketika masa berlakunya tersisa 30 hari.

Konfigurasi ini adalah baseline single-instance, bukan high availability. Belum termasuk replikasi, point-in-time recovery (PITR), backup off-site otomatis, atau monitoring eksternal. Uji restore dan integrasi di staging sebelum menggunakan data production.

## 1. Komponen dan pengaturan utama

Satu Docker Compose stack menjalankan empat service:

| Service | Tugas |
| --- | --- |
| `tls-init` | Menyiapkan permission directory dan sertifikat awal, lalu berhenti. |
| `postgresql` | Menjalankan database `avelenne` dan healthcheck koneksi TLS. |
| `backup-worker` | Membuat, memvalidasi, dan merotasi logical backup. |
| `tls-worker` | Mengecek sertifikat, melakukan rotasi, lalu meminta PostgreSQL reload konfigurasi. |

Urutan startup-nya: `tls-init` selesai → PostgreSQL bootstrap role dan database → healthcheck SQL melalui TLS berhasil → kedua worker mulai berjalan. Worker tidak memerlukan host cron, Docker socket, atau SQLite.

| Pengaturan | Nilai template |
| --- | --- |
| PostgreSQL | 18.7, minor version dipin pada image |
| Database | `avelenne` |
| Network | Host networking (Linux) |
| Autentikasi TCP | SCRAM-SHA-256 dan TLS |
| Sertifikat | Self-signed RSA 3072, berlaku 90 hari |
| Backup | Format custom `pg_dump`, interval 48 jam |
| Retensi | Lima archive lokal terbaru |
| Restart | `unless-stopped` untuk service jangka panjang |

## 2. Prasyarat

Siapkan Linux VPS dengan Docker Engine dan Docker Compose v2. Host perlu memiliki `unzip`, Bash, OpenSSL, serta hak untuk menjalankan Docker dengan `sudo`. Contoh ini mengasumsikan Docker rootful standar; rootless Docker, SELinux, dan user namespace remapping mungkin memerlukan penyesuaian permission.

Periksa versi dan pastikan port yang akan dipakai belum digunakan:

```bash
docker --version
docker compose version
openssl version
sudo ss -ltnp | grep ':5432' || true
```

Jika port `5432` sudah digunakan, pilih port lain melalui `.env` sebelum menjalankan stack. Template menggunakan host network sehingga port tidak dipetakan memakai `ports:`.

## 3. Salin dan siapkan template

Unduh [template PostgreSQL (`avelenne-postgresql.zip`)](/downloads/avelenne-postgresql.zip), lalu pindahkan file ZIP tersebut ke VPS. Buat directory khusus untuk deployment baru dan ekstrak template ke sana:

```bash
sudo install -d -m 755 /srv/staging/postgresql/avelenne
sudo unzip avelenne-postgresql.zip -d /srv/staging/postgresql/avelenne
cd /srv/staging/postgresql/avelenne
```

Struktur utama template:

```text
avelenne/
├── .env.example
├── .gitignore
├── .dockerignore
├── Dockerfile
├── compose.yaml
├── config/
│   ├── pg_hba.conf
│   ├── pg_ident.conf
│   └── postgresql.conf
├── init/01-roles.sh
└── scripts/
    ├── prepare.sh
    ├── tls-init.sh
    ├── tls.sh
    └── backup.sh
```

Directory runtime `data/`, `backups/`, `tls/`, dan `socket/` dibuat oleh `prepare.sh`. PostgreSQL 18 menyimpan data pada `/var/lib/postgresql/18/docker` di dalam container; karena itu template me-mount `./data` ke `/var/lib/postgresql`.

Siapkan environment dan cek konfigurasi Compose sebelum startup:

```bash
sudo bash scripts/prepare.sh
sudo docker compose config --quiet
sudo docker compose up -d --build
sudo docker compose ps -a
```

`prepare.sh` membuat password acak terpisah untuk root, aplikasi read-write, aplikasi read-only, migration, dan backup. File `.env` diberi permission `0600`; jika file tersebut sudah ada, script mempertahankannya. Jangan commit atau membagikan `.env`, private key TLS, file dump, maupun output penuh `docker compose config` karena dapat memuat secret. Akses Docker setara dengan akses administratif ke container.

Pada boot pertama, `tls-init` membuat sertifikat awal. Service ini memang berstatus `Exited (0)` setelah selesai. Tunggu sampai PostgreSQL berstatus `healthy` dan worker mulai berjalan:

```bash
sudo docker compose ps -a
sudo docker compose logs --tail=100 postgresql backup-worker tls-worker
```

Backup pertama memerlukan waktu untuk selesai, jadi `backup-worker` dapat berstatus `starting` pada awal deployment.

## 4. Role database dan autentikasi

Template membuat role berikut saat database pertama kali diinisialisasi:

| Role | Penggunaan |
| --- | --- |
| `root` | Administrasi dan recovery. Jangan gunakan sebagai user aplikasi. |
| `read_write` | Membaca dan mengubah tabel serta sequence pada schema `public`. |
| `read_only` | Membaca tabel serta sequence pada schema `public`. |
| `migration` | Membuat dan memiliki schema serta objek aplikasi. Gunakan role ini untuk migration. |
| `backup` | Membaca database untuk dump; memiliki `BYPASSRLS` agar dump tidak kehilangan baris karena row-level security. |
| `tls_maintenance` | Role internal tanpa password yang hanya dapat login melalui Unix socket dengan peer authentication. |

Koneksi TCP tanpa TLS ditolak. Root dan backup hanya diizinkan melalui loopback. Untuk objek tambahan seperti schema, extension, function, atau view, periksa dan berikan privilege secara eksplisit. Default privilege berlaku pada role yang membuat objek; karena itu buat objek aplikasi menggunakan `migration`.

Password dan role hanya dibuat pada inisialisasi pertama. Mengubah nilai di `.env` **tidak** mengganti password role yang sudah tersimpan di database. Untuk rotasi password, jalankan perintah `\password nama_role` melalui sesi administrator, lalu perbarui secret aplikasi dan environment yang sesuai.

## 5. Uji koneksi TLS dan role

Masuk ke database sebagai administrator. `psql` akan meminta password `root` dari `.env`:

```bash
sudo docker compose exec postgresql psql \
  'host=127.0.0.1 port=5432 dbname=avelenne user=root sslmode=require gssencmode=disable' -W
```

Di dalam `psql`, periksa sesi TLS dan aturan autentikasi:

```sql
\conninfo
\du
SELECT current_user, ssl, version, cipher
FROM pg_stat_ssl WHERE pid = pg_backend_pid();
SELECT * FROM pg_hba_file_rules WHERE error IS NOT NULL;
```

Koneksi harus menunjukkan `ssl = true`, dan query terakhir tidak seharusnya menampilkan error. Berikutnya, coba koneksi TCP tanpa TLS; koneksi ini harus gagal:

```bash
sudo docker compose exec postgresql psql \
  'host=127.0.0.1 port=5432 dbname=avelenne user=root sslmode=disable gssencmode=disable' -W
```

Untuk aplikasi pada host yang sama, gunakan credential role `read_write` dan DSN seperti berikut. Ganti `<password>` dengan password dari `.env`:

```text
postgresql://read_write:<password>@127.0.0.1:5432/avelenne?sslmode=require
```

Gunakan role `migration` pada connection string terpisah untuk menjalankan migration. Untuk libpq, `gssencmode=disable` dapat ditambahkan agar koneksi menegosiasikan TLS. Jika password mengandung karakter khusus URL, lakukan percent-encoding.

`sslmode=require` mengenkripsi koneksi, tetapi pada umumnya tidak memverifikasi identitas server. Untuk jaringan yang tidak dipercaya, gunakan VPN/SSH tunnel atau CA tepercaya dengan `verify-full`. Template tidak memerlukan client certificate.

## 6. Mengizinkan backend pada jaringan privat

Default PostgreSQL hanya listen di `127.0.0.1`. Jika backend berada di VPS berbeda, gunakan alamat privat atau VPN. Contoh: database memiliki IP WireGuard `10.8.0.2`, sedangkan backend `10.8.0.3`.

Tambahkan alamat server privat sambil mempertahankan loopback pada `.env`:

```dotenv
PG_LISTEN_ADDRESSES=127.0.0.1,10.8.0.2
```

Di `config/pg_hba.conf`, aktifkan dan sesuaikan aturan `hostssl` contoh untuk IP backend:

```conf
hostssl   avelenne   read_write,read_only,migration   10.8.0.3/32   scram-sha-256
```

Batasi port `5432` di firewall VPS dan firewall cloud hanya untuk IP yang dibutuhkan. Jangan membuka database ke internet publik. Root dan backup tetap loopback-only; gunakan SSH tunnel untuk administrasi jarak jauh.

Setelah mengubah listen address atau port, terapkan perubahan dengan Compose. Perubahan ini dapat memerlukan recreation dan menyebabkan downtime singkat:

```bash
sudo docker compose up -d
```

Perubahan `pg_hba.conf` dapat diterapkan dengan reload:

```bash
sudo docker compose kill -s HUP postgresql
sudo docker compose logs --tail=50 postgresql
```

Host networking memakai network stack host, bukan network bridge Compose. Karena itu, `localhost` pada container aplikasi bridge merujuk ke container aplikasi sendiri; gunakan host gateway atau alamat privat yang dapat dirutekan, dan sesuaikan listen address, HBA, serta firewall.

## 7. Backup, retensi, dan restore

Worker membuat backup pertama segera setelah database sehat. Setelah itu backup berikutnya dijalankan 48 jam setelah backup sukses terakhir; jika terjadi kegagalan, worker mencoba lagi setelah lima menit. Archive berformat custom dibaca oleh `pg_restore` untuk validasi, dipublikasikan secara atomik, lalu backup lama dihapus sampai tersisa lima file terbaru.

Backup disimpan lokal dan tidak dienkripsi oleh script. Siapkan kapasitas disk untuk sedikitnya enam archive sekaligus, database, WAL, serta ruang tambahan. Enam file dapat ada sementara ketika backup baru sudah terbit tetapi proses retensi belum selesai. Validasi archive tidak menggantikan restore drill.

Jalankan backup manual jika diperlukan:

```bash
sudo docker compose exec backup-worker bash /scripts/backup.sh force
sudo ls -lh backups/*.dump
sudo docker compose logs --tail=100 backup-worker
```

Untuk menguji recovery, pulihkan ke database baru yang disposable. Jangan restore langsung di atas database aktif. Pilih nama file archive yang tersedia:

```bash
BACKUP=backups/avelenne-REPLACE_WITH_TIMESTAMP.dump

sudo docker compose exec postgresql psql -U root -d postgres -W \
  -v ON_ERROR_STOP=1 \
  -c 'CREATE DATABASE avelenne_restore TEMPLATE template0;'

sudo cat "$BACKUP" | sudo docker compose exec -T postgresql bash -ec '
  export PGPASSWORD="$POSTGRES_PASSWORD"
  pg_restore -U root -d avelenne_restore --exit-on-error --single-transaction
'

sudo docker compose exec postgresql psql -U root -d avelenne_restore -W -c '\dt'
```

Setelah restore, periksa jumlah baris, query penting, ownership, dan privilege. Dump ini tidak menyimpan global cluster objects seperti role dan tablespace. Untuk pindah ke server lain, siapkan kembali role dan konfigurasi dari sumber yang disimpan aman. Simpan salinan dump di object storage off-site terenkripsi dan uji restore secara berkala. Untuk PITR, tambahkan physical backup dan WAL archiving, misalnya dengan pgBackRest.

## 8. Rotasi TLS otomatis

Worker TLS memeriksa sertifikat saat startup dan setiap 24 jam. Ketika masa berlaku tersisa 30 hari atau kurang, worker membuat pasangan key dan certificate baru, mengganti symlink `current` secara atomik, lalu meminta PostgreSQL reload melalui Unix socket dan peer authentication.

Worker membandingkan fingerprint sertifikat di disk dengan sertifikat dari TLS handshake server. Sertifikat lama baru dihapus setelah fingerprint cocok. Rotasi tidak memutus koneksi yang sudah berjalan; sertifikat baru dipakai pada koneksi berikutnya. Jika reload gagal, worker akan mencoba lagi setelah lima menit.

Periksa sertifikat dan log worker:

```bash
sudo docker compose exec tls-worker openssl x509 \
  -in /tls/current/server.crt -noout -dates -fingerprint -sha256
sudo docker compose exec tls-worker bash /scripts/tls.sh check
sudo docker compose logs --tail=100 tls-worker
```

Perintah `once` menjalankan pengecekan dan rekonsiliasi, tetapi tidak memaksa rotasi jika sertifikat masih di luar masa renewal.

## 9. Operasional dan batasan

Pantau status service, umur backup terakhir, ruang disk, masa berlaku sertifikat, resource VPS, jumlah koneksi, pertumbuhan WAL, serta error pada log. Docker restart policy akan menjalankan ulang container yang berhenti, tetapi status `unhealthy` saja tidak memicu restart otomatis.

Backup 48 jam dapat menyebabkan kehilangan perubahan mendekati dua hari atau lebih jika backup gagal. Sesuaikan jadwal dengan kebutuhan Recovery Point Objective (RPO), lalu ukur waktu pemulihan aktual untuk menetapkan Recovery Time Objective (RTO). Simpan backup di failure domain berbeda; satu VPS tetap merupakan single point of failure.

Konfigurasi ini belum mencakup HA, PITR, backup off-site otomatis, atau alerting eksternal. Versi PostgreSQL dipin pada `18.7-trixie`; tinjau update keamanan dan lakukan upgrade terencana. Jangan mengganti major version image pada data yang sudah berjalan tanpa prosedur upgrade PostgreSQL.

Template telah diperiksa untuk sintaks shell dan YAML serta simulasi backup dan OpenSSL. Docker Engine dan PostgreSQL tidak tersedia pada lingkungan penyusun template, sehingga integrasi Compose, bootstrap role SQL, `pg_dump`/restore aktual, dan reload server TLS harus diuji pada staging sebelum production.

## Referensi

- [PostgreSQL 18 — Secure TCP/IP Connections with SSL](https://www.postgresql.org/docs/18/ssl-tcp.html)
- [PostgreSQL 18 — libpq SSL Support](https://www.postgresql.org/docs/18/libpq-ssl.html)
- [PostgreSQL 18 — pg_hba.conf](https://www.postgresql.org/docs/18/auth-pg-hba-conf.html)
- [PostgreSQL 18 — ALTER DEFAULT PRIVILEGES](https://www.postgresql.org/docs/18/sql-alterdefaultprivileges.html)
- [PostgreSQL 18 — Predefined Roles](https://www.postgresql.org/docs/18/predefined-roles.html)
- [PostgreSQL 18 — pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html)
- [PostgreSQL 18 — pg_restore](https://www.postgresql.org/docs/18/app-pgrestore.html)
- [PostgreSQL 18 — Continuous Archiving and PITR](https://www.postgresql.org/docs/18/continuous-archiving.html)
- [Docker — PostgreSQL Official Image](https://hub.docker.com/_/postgres)
- [Docker — Control Startup and Shutdown Order](https://docs.docker.com/compose/how-tos/startup-order/)
- [Docker — Host Network Driver](https://docs.docker.com/engine/network/drivers/host/)
- [Docker — Bind Mounts](https://docs.docker.com/engine/storage/bind-mounts/)
