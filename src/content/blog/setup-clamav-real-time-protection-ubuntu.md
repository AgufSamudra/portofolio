---
title: "Cara Install ClamAV Antivirus di Ubuntu dengan Real-Time Protection"
date: "2026-12-14"
excerpt: "Panduan memasang ClamAV di Ubuntu, mengaktifkan pembaruan signature otomatis, dan menguji pemblokiran akses file secara real-time dengan EICAR."
tags: ["ClamAV", "Ubuntu", "Linux", "Security"]
---

# Cara Install ClamAV Antivirus di Ubuntu dengan Real-Time Protection

Linux memiliki berbagai mekanisme keamanan bawaan, tetapi bukan berarti Linux sepenuhnya kebal terhadap malware. File yang diunduh dari internet, lampiran email, dokumen dari perangkat lain, maupun aplikasi dari sumber yang tidak terpercaya tetap dapat membawa ancaman keamanan.

Salah satu antivirus open-source yang dapat digunakan di Linux adalah **ClamAV**. Pada artikel ini, kita akan mempelajari cara menginstal ClamAV di Ubuntu, mengaktifkan pembaruan database virus secara otomatis, serta mengonfigurasi real-time protection agar file berbahaya dapat dideteksi dan aksesnya diblokir tanpa harus melakukan scanning secara manual setiap saat.

Panduan ini menggunakan Ubuntu 26.04 LTS sebagai acuan. Ubuntu 24.04 LTS juga menyediakan service `clamav-clamonacc` melalui paket `clamav-daemon`, tetapi konfigurasi bawaan dapat berbeda antarversi.

## 1. Mengenal ClamAV

[ClamAV](https://www.clamav.net/) adalah antivirus open-source yang dikembangkan oleh Cisco Talos. ClamAV dapat mendeteksi berbagai jenis malware, termasuk virus dan Trojan, berdasarkan signature serta metode deteksi lain yang didukung scanning engine-nya.

Source code ClamAV tersedia di [GitHub](https://github.com/Cisco-Talos/clamav).

Secara umum, ClamAV menyediakan dua cara pemindaian:

- **On-demand scanning:** pemindaian dijalankan ketika pengguna memberikan perintah secara manual atau melalui scheduler.
- **On-access scanning:** pemindaian dipicu oleh aktivitas akses file pada direktori yang dipantau. Dengan prevention mode, akses yang terdeteksi berbahaya dapat diblokir.

Untuk menjalankan real-time protection, kita akan menggunakan tiga service berikut:

| Service | Fungsi |
| --- | --- |
| `clamav-freshclam` | Memeriksa dan memperbarui database signature malware secara otomatis. |
| `clamav-daemon` | Menjalankan `clamd`, yaitu scanning engine yang berjalan di background. |
| `clamav-clamonacc` | Menjalankan `clamonacc` untuk memantau akses file dan meminta hasil pemindaian dari `clamd`. |

### Bagaimana real-time protection bekerja?

Linux menyediakan mekanisme bernama `fanotify` yang memungkinkan program menerima notifikasi terkait akses file. ClamAV menggunakan mekanisme tersebut untuk melakukan pemindaian dan, ketika prevention mode aktif, menolak akses terhadap file yang terdeteksi berbahaya.

Gambaran sederhananya:

```text
Aplikasi mencoba membuka file di direktori yang dipantau
                         |
                         v
                Linux Kernel (fanotify)
                         |
                         v
                     clamonacc
                         |
                         v
               clamd (Scanning Engine)
                         |
            +------------+------------+
            |                         |
            v                         v
      Tidak terdeteksi          Malware terdeteksi
            |                         |
            v                         v
      Akses diizinkan           Akses diblokir
```

Alur tersebut berlaku untuk event akses yang ditangani dalam prevention mode. Tidak semua aktivitas filesystem atau semua jenis ancaman dapat dicegah oleh ClamAV.

## 2. Persiapan

Pastikan komputer memiliki koneksi internet, menggunakan Ubuntu dengan systemd, serta memiliki akun dengan akses `sudo`.

Cek versi Ubuntu dan kernel:

```bash
cat /etc/os-release
uname -r
```

Periksa dukungan `fanotify` pada kernel:

```bash
grep FANOTIFY /boot/config-$(uname -r)
```

Output yang diharapkan antara lain:

```text
CONFIG_FANOTIFY=y
CONFIG_FANOTIFY_ACCESS_PERMISSIONS=y
```

Dukungan access permissions diperlukan untuk memblokir akses file. Tanpa fitur tersebut, pemindaian mungkin masih dapat berjalan dalam mode notifikasi, tetapi tidak memberikan pemblokiran yang kita inginkan. Jika file konfigurasi kernel tidak tersedia, perintah di atas tidak cukup untuk menentukan dukungan kernel.

## 3. Install ClamAV

Perbarui daftar paket Ubuntu:

```bash
sudo apt update
```

Install paket yang diperlukan:

```bash
sudo apt install -y clamav clamav-daemon clamav-freshclam clamdscan curl
```

Penjelasan paket:

| Paket | Fungsi |
| --- | --- |
| `clamav` | Menyediakan scanner command-line, termasuk `clamscan`. |
| `clamav-daemon` | Menyediakan scanning daemon dan komponen on-access scanning. |
| `clamav-freshclam` | Menyediakan updater database signature. |
| `clamdscan` | Client untuk melakukan scanning melalui daemon `clamd`. |
| `curl` | Digunakan untuk mengunduh file pengujian. |

Setelah instalasi selesai, cek versi ClamAV:

```bash
clamscan --version
clamonacc --version
```

Periksa juga service yang tersedia:

```bash
systemctl list-unit-files 'clamav*'
```

Pastikan unit `clamav-daemon.service`, `clamav-freshclam.service`, dan `clamav-clamonacc.service` tersedia sebelum melanjutkan. Jika unit terakhir tidak tersedia, cek versi Ubuntu dan paket yang terpasang; panduan ini menggunakan unit bawaan paket, bukan membuat service baru.

> Menginstal ClamAV saja belum menjamin real-time protection aktif. Kita masih perlu menentukan direktori yang akan dipantau dan mengaktifkan prevention mode.

## 4. Update Database Virus

ClamAV memerlukan database signature untuk mengenali malware. Database tersebut perlu diperbarui secara rutin.

Hentikan service updater sementara agar proses update manual tidak berebut akses dengan service yang sedang berjalan:

```bash
sudo systemctl stop clamav-freshclam.service
```

Jalankan update manual:

```bash
sudo freshclam
```

Jika database sudah terbaru, FreshClam dapat melaporkan bahwa tidak ada update yang diperlukan. Jika muncul error jaringan atau rate limit, periksa log dan jangan menjalankan update berulang kali tanpa jeda.

Aktifkan kembali updater sekaligus mengatur agar otomatis berjalan saat boot:

```bash
sudo systemctl enable --now clamav-freshclam.service
```

Cek status:

```bash
systemctl status clamav-freshclam.service --no-pager
```

Pastikan service berstatus `active (running)`. Untuk melihat riwayat pembaruan:

```bash
sudo journalctl -u clamav-freshclam.service -n 30 --no-pager
```

Setelah tahap ini, kita tidak perlu menjalankan `freshclam` secara manual setiap hari selama service updater bekerja dengan baik.

## 5. Konfigurasi Real-Time Protection

Konfigurasi utama scanning daemon berada pada file:

```text
/etc/clamav/clamd.conf
```

### Backup konfigurasi

Sebelum melakukan perubahan, buat salinan konfigurasi asli:

```bash
sudo cp -n /etc/clamav/clamd.conf /etc/clamav/clamd.conf.bak
```

Opsi `-n` mencegah backup yang sudah tersedia ditimpa.

### Tentukan direktori yang ingin dilindungi

Jalankan perintah berikut sebagai pengguna desktop biasa, bukan dari shell root:

```bash
whoami
echo "$HOME"
ls -ld "$HOME/Downloads" "$HOME/Documents" "$HOME/Desktop"
```

Pada contoh ini, kita akan melindungi direktori Downloads, Documents, dan Desktop. Ketiganya sering digunakan untuk menyimpan file yang berasal dari luar komputer.

Jika nama direktori berbeda karena pengaturan bahasa atau tidak tersedia, sesuaikan dengan lokasi sebenarnya. Jangan memasukkan direktori yang tidak ada.

### Edit konfigurasi ClamAV

```bash
sudo nano /etc/clamav/clamd.conf
```

Tambahkan atau sesuaikan konfigurasi berikut. Jangan menggandakan opsi yang hanya membutuhkan satu nilai. Opsi `OnAccessIncludePath` memang dapat digunakan beberapa kali.

```ini
# Real-time protection
OnAccessPrevention yes
OnAccessExtraScanning yes
OnAccessExcludeUname clamav

# Protected directories
OnAccessIncludePath /home/USERNAME/Downloads
OnAccessIncludePath /home/USERNAME/Documents
OnAccessIncludePath /home/USERNAME/Desktop

# Maximum file size for on-access scanning
OnAccessMaxFileSize 100M
```

Ganti `USERNAME` dengan username komputer. Jika home directory bukan `/home/USERNAME`, gunakan absolute path yang sesuai dengan hasil `echo "$HOME"`. Jangan menggunakan `~` atau `$HOME` secara literal di dalam file konfigurasi.

Penjelasan setiap parameter:

| Parameter | Penjelasan |
| --- | --- |
| `OnAccessPrevention yes` | Mengaktifkan pemblokiran akses apabila file terdeteksi berbahaya. Tanpa opsi ini, pemindaian dapat hanya memberikan notifikasi. |
| `OnAccessExtraScanning yes` | Menambahkan pemindaian saat file atau direktori dibuat atau dipindahkan. |
| `OnAccessExcludeUname clamav` | Mengecualikan aktivitas akses oleh akun daemon untuk menghindari siklus pemindaian berulang. |
| `OnAccessIncludePath` | Menentukan direktori yang dipantau secara rekursif. |
| `OnAccessMaxFileSize 100M` | Menetapkan batas ukuran file untuk on-access scanning. Batas scanning lain pada `clamd` tetap berlaku. |

Pastikan konfigurasi bawaan untuk Unix socket dan user daemon juga tersedia:

```ini
LocalSocket /var/run/clamav/clamd.ctl
User clamav
```

Pada Ubuntu, `/var/run` biasanya mengarah ke `/run`. Pertahankan nilai socket bawaan jika sudah menggunakan `/run/clamav/clamd.ctl`. Jika `User` berbeda, sesuaikan `OnAccessExcludeUname` dengan akun yang benar-benar menjalankan `clamd`.

Simpan konfigurasi dengan menekan `Ctrl + O`, kemudian `Enter` dan `Ctrl + X` untuk keluar dari Nano.

> **Catatan performa:** Tidak disarankan memasukkan `/` sebagai `OnAccessIncludePath`. Pemantauan filesystem secara menyeluruh dapat mengganggu proses sistem. Memantau seluruh `/home` juga bisa menambah overhead, terutama pada komputer developer dengan banyak file `node_modules`, virtual environment Python, cache, dan repository Git. Mulailah dari direktori penting, lalu perluas cakupan sesuai kebutuhan.

## 6. Aktifkan Scanning Daemon

Jalankan service `clamav-daemon` agar scanning engine siap menerima permintaan pemindaian:

```bash
sudo systemctl enable clamav-daemon.service
sudo systemctl restart clamav-daemon.service
```

Periksa status service:

```bash
systemctl status clamav-daemon.service --no-pager
```

Pastikan service berstatus `active (running)`. Pada proses startup pertama, daemon mungkin memerlukan waktu untuk memuat database signature.

Periksa Unix socket:

```bash
ls -l /run/clamav/clamd.ctl
```

Untuk memeriksa apakah daemon sudah merespons permintaan:

```bash
sudo clamdscan --ping 10:1
```

Jika daemon tidak berjalan, periksa log sebelum melanjutkan:

```bash
sudo journalctl -u clamav-daemon.service -n 50 --no-pager
```

## 7. Konfigurasi Service Clamonacc

Ubuntu 26.04 LTS menyediakan service `clamav-clamonacc` melalui paket `clamav-daemon`. Kita akan menggunakan systemd override (drop-in) untuk menyesuaikan cara service dijalankan tanpa mengubah file unit bawaan paket.

Periksa konfigurasi service yang sudah ada:

```bash
systemctl cat clamav-clamonacc.service
```

Kemudian buka editor systemd:

```bash
sudo systemctl edit clamav-clamonacc.service
```

Pada editor, terdapat dua area. Area di atas tulisan `Edits below this comment will be discarded` merupakan tempat untuk menambahkan konfigurasi. Bagian di bawahnya adalah referensi unit asli dan tidak akan disimpan sebagai override.

Masukkan konfigurasi berikut **di atas batas tersebut**:

```ini
[Service]
ExecStart=
ExecStart=/usr/sbin/clamonacc -F --fdpass --config-file=/etc/clamav/clamd.conf --log=/var/log/clamav/clamonacc.log
Restart=on-failure
RestartSec=5
```

Contoh posisi konfigurasi yang benar:

```ini
### Editing /etc/systemd/system/clamav-clamonacc.service.d/override.conf
### Anything between here and the comment below will become the contents of the drop-in file

[Service]
ExecStart=
ExecStart=/usr/sbin/clamonacc -F --fdpass --config-file=/etc/clamav/clamd.conf --log=/var/log/clamav/clamonacc.log
Restart=on-failure
RestartSec=5

### Edits below this comment will be discarded

# Referensi konfigurasi service bawaan ada di bawah sini.
```

Cukup salin blok `[Service]`, bukan komentar contoh di sekitarnya.

Penjelasan konfigurasi:

| Parameter | Fungsi |
| --- | --- |
| `ExecStart=` | Mengosongkan perintah startup dari unit bawaan agar dapat diganti. |
| `ExecStart=/usr/sbin/clamonacc ...` | Menentukan perintah startup baru. |
| `-F` | Menjalankan scanner di foreground agar dapat diawasi oleh systemd. |
| `--fdpass` | Meneruskan file descriptor melalui Unix socket, membantu ketika daemon menggunakan user yang berbeda. |
| `--config-file` | Menentukan file konfigurasi yang dibaca. |
| `--log` | Menentukan lokasi penyimpanan log. |
| `Restart=on-failure` | Memulai ulang service apabila proses berhenti karena kegagalan. |
| `RestartSec=5` | Memberikan jeda lima detik sebelum percobaan restart. |

Unit bawaan yang menjadi acuan sudah memiliki dependensi terhadap `clamav-daemon.service` dan menjalankan `clamonacc` sebagai root. Drop-in ini mempertahankan pengaturan tersebut.

Pada konfigurasi ini, kita sengaja tidak menggunakan `--remove` atau `--move` agar file yang terdeteksi tidak otomatis dihapus atau dipindahkan. Prevention mode tetap dapat memblokir akses file berbahaya. Keputusan penanganan file dilakukan secara terpisah untuk menghindari kehilangan data akibat false positive.

Jika menggunakan Nano, simpan dengan `Ctrl + O`, `Enter`, lalu `Ctrl + X`.

Pastikan override berhasil tersimpan:

```bash
sudo cat /etc/systemd/system/clamav-clamonacc.service.d/override.conf
```

Jika konfigurasi muncul, lanjutkan ke tahap berikutnya.

## 8. Aktifkan Real-Time Protection Secara Otomatis

Muat ulang konfigurasi systemd:

```bash
sudo systemctl daemon-reload
```

Aktifkan service agar berjalan otomatis saat komputer dinyalakan:

```bash
sudo systemctl enable --now clamav-clamonacc.service
sudo systemctl restart clamav-clamonacc.service
```

Perintah `enable` mengatur startup saat boot, sedangkan `start` menjalankan service pada saat ini. Perintah `restart` memastikan proses yang sudah berjalan menggunakan konfigurasi terbaru.

Cek status:

```bash
systemctl status clamav-clamonacc.service --no-pager
```

Contoh status yang diharapkan:

```text
Loaded: loaded (...; enabled; ...)
Active: active (running)
```

Lihat log on-access scanner:

```bash
sudo tail -n 50 /var/log/clamav/clamonacc.log
```

Atau gunakan journal systemd:

```bash
sudo journalctl -u clamav-clamonacc.service -n 50 --no-pager
```

Status `active (running)` menunjukkan proses berjalan, tetapi belum membuktikan bahwa file berbahaya benar-benar diblokir. Karena itu, lakukan pengujian berikut.

## 9. Testing Real-Time Protection dengan EICAR

Untuk menguji antivirus, kita tidak perlu mengunduh virus sungguhan. Gunakan **EICAR Anti-Malware Test File**, yaitu file pengujian standar yang dirancang agar dikenali oleh antivirus.

File tersebut bukan malware sungguhan. Informasi selengkapnya tersedia di [website resmi EICAR](https://www.eicar.org/download-anti-malware-testfile/).

### Download file pengujian

Jalankan perintah berikut sebagai pengguna biasa, tanpa `sudo`. Pastikan direktori Downloads sudah dimasukkan ke `OnAccessIncludePath`.

```bash
curl -fL https://secure.eicar.org/eicar.com.txt \
  -o "$HOME/Downloads/eicar.com.txt"
```

Jika unduhan gagal karena masalah jaringan, pastikan file pengujian berhasil diperoleh sebelum menarik kesimpulan mengenai antivirus. Pada beberapa konfigurasi, file dapat terdeteksi saat aktivitas pengunduhan berlangsung.

### Coba akses file

```bash
cat "$HOME/Downloads/eicar.com.txt"
```

Jika file tersedia dan prevention mode bekerja, aksesnya seharusnya ditolak. Contoh output:

```text
cat: /home/USERNAME/Downloads/eicar.com.txt: Operation not permitted
```

Tidak perlu mengeksekusi file EICAR.

### Periksa log deteksi

```bash
sudo tail -n 50 /var/log/clamav/clamonacc.log
```

Cari informasi mengenai file EICAR dan status `FOUND`. Nama signature dapat berbeda tergantung versi database.

Jika file EICAR berhasil dibaca tanpa hambatan, real-time prevention belum terverifikasi, meskipun service berjalan. Periksa kembali konfigurasi, cakupan direktori dan log.

Setelah pengujian selesai, hapus file tes:

```bash
rm -f "$HOME/Downloads/eicar.com.txt"
```

## 10. Verifikasi Automatic Startup

Periksa apakah ketiga service sudah diatur untuk berjalan otomatis:

```bash
systemctl is-enabled \
  clamav-freshclam.service \
  clamav-daemon.service \
  clamav-clamonacc.service
```

Untuk setup ini, hasil yang diharapkan adalah:

```text
enabled
enabled
enabled
```

Kemudian cek apakah semua service sedang berjalan:

```bash
systemctl is-active \
  clamav-freshclam.service \
  clamav-daemon.service \
  clamav-clamonacc.service
```

Output yang diharapkan:

```text
active
active
active
```

Untuk memastikan startup benar-benar bekerja, simpan pekerjaan terlebih dahulu, lalu restart komputer jika memungkinkan:

```bash
sudo reboot
```

Setelah login kembali, ulangi pengecekan status di atas dan, bila diperlukan, lakukan pengujian EICAR lagi.

Jika service aktif dan EICAR terdeteksi serta aksesnya ditolak, konfigurasi real-time protection pada direktori yang dipilih telah berhasil diverifikasi.

## 11. Command ClamAV untuk Penggunaan Sehari-hari

Selain real-time protection, kita juga dapat menjalankan scanning secara manual pada direktori lain.

Scan direktori Downloads menggunakan daemon:

```bash
clamdscan --fdpass --infected "$HOME/Downloads"
```

Scan seluruh home directory pengguna saat ini:

```bash
clamdscan --fdpass --infected "$HOME"
```

Atau jalankan scanner standalone tanpa menggunakan daemon:

```bash
clamscan -r -i "$HOME/Downloads"
```

Opsi `--infected` atau `-i` menampilkan temuan file terinfeksi. Opsi `-r` pada `clamscan` mengaktifkan pemindaian rekursif.

Perintah pengelolaan lain:

| Kebutuhan | Command |
| --- | --- |
| Cek versi | `clamscan --version` |
| Cek status real-time protection | `systemctl status clamav-clamonacc` |
| Pantau log secara langsung | `sudo tail -f /var/log/clamav/clamonacc.log` |
| Cek penggunaan CPU dan RAM | `ps -C clamd,clamonacc -o pid,comm,%cpu,rss` |
| Hentikan real-time protection sementara | `sudo systemctl stop clamav-clamonacc` |
| Aktifkan kembali | `sudo systemctl start clamav-clamonacc` |
| Restart real-time protection | `sudo systemctl restart clamav-clamonacc` |

Kolom `rss` pada output `ps` menunjukkan penggunaan memori resident dalam KiB.

## 12. Troubleshooting

### Override systemd tidak tersimpan

Jika muncul pesan seperti berikut:

```text
Found modifications outside of the staging area, which would be discarded.
```

atau:

```text
after editing, new contents are empty, not writing file.
```

Kemungkinan konfigurasi dimasukkan di bawah batas editing systemd.

Buka kembali `sudo systemctl edit clamav-clamonacc.service`, lalu pindahkan blok konfigurasi ke area sebelum komentar `Edits below this comment will be discarded`. Simpan dan verifikasi file `override.conf` seperti pada langkah 7.

### Clamonacc gagal dijalankan

Periksa log:

```bash
sudo journalctl -u clamav-clamonacc.service -n 100 --no-pager
sudo journalctl -u clamav-daemon.service -n 100 --no-pager
```

Pastikan database signature tersedia, daemon merespons, Unix socket sesuai dengan `clamd.conf`, direktori yang dipantau benar-benar ada, dan tidak ada kesalahan penulisan konfigurasi.

Setelah memperbaiki konfigurasi `clamd.conf`, restart kedua service dalam urutan berikut:

```bash
sudo systemctl restart clamav-daemon.service
sudo systemctl restart clamav-clamonacc.service
```

### EICAR terdeteksi, tetapi akses file tidak diblokir

Periksa opsi yang aktif:

```bash
sudo grep -E '^(OnAccess|LocalSocket|User)' /etc/clamav/clamd.conf
```

Pastikan `OnAccessPrevention yes` aktif, path file termasuk direktori yang dipantau, akses diuji sebagai pengguna biasa yang tidak dikecualikan, dan kernel mendukung fanotify access permissions. Periksa juga log untuk kesalahan scanning.

### AppArmor memblokir akses

Jika terdapat error permission, periksa apakah ada penolakan dari AppArmor:

```bash
sudo journalctl -k -b | grep 'apparmor="DENIED"'
```

Jangan langsung menonaktifkan AppArmor. Identifikasi profil dan resource yang ditolak sebelum melakukan penyesuaian kebijakan keamanan.

### Komputer terasa lambat

ClamAV menggunakan CPU dan RAM untuk memuat database serta melakukan scanning. Kurangi cakupan direktori yang dipantau jika beban pemindaian terlalu tinggi, khususnya direktori build, cache, dan dependency yang menghasilkan banyak file.

Periksa resource yang digunakan:

```bash
ps -C clamd,clamonacc -o pid,comm,%cpu,rss
```

Jika ingin mengembalikan konfigurasi awal yang dibuat pada panduan ini, hentikan on-access scanner terlebih dahulu dan pulihkan backup:

```bash
sudo systemctl disable --now clamav-clamonacc.service
sudo cp /etc/clamav/clamd.conf.bak /etc/clamav/clamd.conf
sudo systemctl restart clamav-daemon.service
```

Jika ingin menghapus override custom juga, hapus hanya file drop-in yang dibuat pada langkah 7 (pastikan tidak berisi konfigurasi lain yang masih dibutuhkan), kemudian jalankan `sudo systemctl daemon-reload`.

## 13. Batasan dan Best Practice

Real-time protection bukan jaminan bahwa seluruh komputer bebas dari malware. Beberapa hal yang perlu diperhatikan:

- Hanya direktori yang ditentukan melalui `OnAccessIncludePath` yang mendapatkan pemantauan dalam konfigurasi ini.
- File yang melampaui batas ukuran atau batas pemindaian internal mungkin tidak diperiksa secara menyeluruh.
- Pemindaian yang mengalami error dapat mengizinkan akses secara default. Opsi `OnAccessDenyOnError` dapat mengubah perilaku tersebut, tetapi berisiko mengganggu aplikasi ketika scanner bermasalah. Panduan ini mempertahankan perilaku default.
- ClamAV tidak otomatis menghapus atau memindahkan file berbahaya pada setup ini. Periksa temuan sebelum memutuskan tindakan.
- Antivirus tidak menggantikan security updates, AppArmor, pembatasan akses, firewall yang sesuai kebutuhan, dan backup rutin.

## Kesimpulan

Dengan menggabungkan `clamav-freshclam`, `clamav-daemon`, dan `clamav-clamonacc`, Ubuntu dapat memiliki antivirus open-source dengan pembaruan signature otomatis serta pemindaian dan pemblokiran akses file secara real-time pada direktori yang dipilih.

Setelah ketiga service diaktifkan melalui systemd, proteksi dapat berjalan kembali secara otomatis setiap kali komputer dinyalakan. Pastikan hasil instalasi diverifikasi melalui status service, log, dan pengujian EICAR, bukan hanya berdasarkan keberhasilan instalasi paket.

## Referensi

- [ClamAV — Official Website](https://www.clamav.net/)
- [ClamAV — GitHub Repository](https://github.com/Cisco-Talos/clamav)
- [ClamAV Documentation — On-Access Scanning](https://docs.clamav.net/manual/OnAccess.html)
- [ClamAV Documentation — Scanning](https://docs.clamav.net/manual/Usage/Scanning.html)
- [Ubuntu 26.04 — clamonacc Manual](https://manpages.ubuntu.com/manpages/resolute/man8/clamonacc.8.html)
- [Ubuntu 26.04 — clamd.conf Manual](https://manpages.ubuntu.com/manpages/resolute/man5/clamd.conf.5.html)
- [Ubuntu 26.04 — clamav-daemon Package Files](https://packages.ubuntu.com/resolute/all/clamav-daemon/filelist)
- [Ubuntu 24.04 — clamav-daemon Package Files](https://packages.ubuntu.com/noble/all/clamav-daemon/filelist)
- [Ubuntu Documentation — Changing Package Files](https://ubuntu.com/server/docs/explanation/software/changing-package-files/)
- [EICAR — Anti-Malware Test File](https://www.eicar.org/download-anti-malware-testfile/)
