# Rencana: kerjaan lanjutan sosmed (jap) di ping! dan pantau

Status: **rencana, belum dikerjakan**. Centang setiap langkah saat selesai, dan cantumkan nomor PR di sampingnya. Urutan di bawah adalah urutan prioritas.

Sudah selesai: id layanan jap diatur dari `/atur` (llianified/ping#91, llianified/ping#92, #83).

## Kondisi sekarang (hasil baca kode ping, 4 Des 2026)

- `lib/providers/jap/client.ts` hanya memakai aksi `services`, `balance`, `add`, `status`. Saldo jap dibaca hanya saat sinkron katalog, untuk memastikan mata uangnya USD.
- Setiap respons `{ error }` dari jap jadi `JapError("REJECTED")`. Di `lib/sosmed/reconcile.ts`, `REJECTED` saat `add` → `refundUndeliveredOrder`: pesanan yang **sudah dibayar** dibatalkan dan dikembalikan ke dompet. Jadi kalau saldo jap habis ("Not enough funds"), semua pesanan yang masuk otomatis di-refund.
- ping sudah punya pemantau saldo provider (`lib/providers/balance-monitor/*`, cron `app/api/cron/providers/balance`) dengan auto-pause/resume, tapi jap belum ikut di sana.
- Status pesanan dicek satu per satu setiap 60 detik (`JAP_POLL_MS`).
- Antrean review sudah ada di ping (`listSosmedReview()`, `GET /api/admin/sosmed/review`) untuk `JAP_SUBMISSION_UNCONFIRMED`, `JAP_PARTIAL_UNVERIFIED` dan `WALLET_REFUND_PENDING`. pantau belum menampilkannya.

## Checklist

### 1. Pemantau saldo jap dan cegah refund massal (ping, lalu pantau)

- [ ] ping: bedakan error saldo kurang dari penolakan biasa di `client.ts` (kode baru, misalnya `INSUFFICIENT_FUNDS`). Pesanan seperti itu **tidak** di-refund: tetap `PENDING` dengan `reviewReason` baru, lalu dicoba ulang setelah saldo cukup.
- [ ] ping: ikutkan jap di pemantau saldo provider yang sudah ada (ambang minimum, riwayat, auto-pause), bukan membuat pemantau kedua.
- [ ] ping: saat saldo jap di bawah ambang, form sosmed menolak pesanan baru **sebelum** QRIS dibuat, dengan pesan yang jelas ke pembeli.
- [ ] ping: peringatan Telegram saat saldo melewati ambang (pakai jalur Telegram yang sudah ada).
- [ ] pantau: tampilkan saldo jap bersama saldo provider lain (read-only, dari DB ping). Saldo provider tidak di-mask untuk partner.
- [ ] Test ping: saldo kurang → pesanan ditahan, tidak ada refund; ambang tercapai → pesanan baru ditolak sebelum bayar; saldo pulih → pesanan tertahan dikirim ulang sekali saja.

### 2. Antrean review sosmed di pantau

- [ ] Putuskan dulu: aksi review (tandai terkirim, refund, coba lagi) tetap di admin ping, atau lewat endpoint layanan seperti `/atur`. pantau tetap read-only ke DB ping.
- [ ] pantau: jumlah pesanan yang perlu review per alasan di hub, dengan tautan ke admin ping. Tanpa data pembeli (lihat aturan anonim di `AGENTS.md`).

### 3. Refill untuk layanan bergaransi (ping)

- [ ] `client.ts`: aksi `refill` dan `refill_status`. Data layanan sudah punya kolom `refill`.
- [ ] Pembeli bisa minta refill dari riwayat pesanan untuk layanan dengan `refill: true`, dengan batas waktu dan rate limit, plus status refill-nya.
- [ ] Test: layanan tanpa refill → ditolak; refill ganda → satu request ke jap.

### 4. Pantau margin sosmed

- [ ] Harga jap (USD) × kurs dibandingkan dengan harga jual. Peringatan kalau margin di bawah `min_profit_idr` atau negatif.
- [ ] ping: layanan dengan margin negatif disembunyikan otomatis sampai harga disesuaikan.
- [ ] pantau: margin sosmed ikut dihitung di hub dan posisi seperti order lain (`margin` = harga jual − biaya provider).

### 5. Efisiensi cron status (ping)

- [ ] Cek status jap untuk banyak pesanan sekaligus (`orders=1,2,3`, maks. 100 per request) dan proses hasilnya per pesanan dengan lease yang sama.
- [ ] Test: satu id error di batch tidak menggagalkan pesanan lain.

## Belum diputuskan

- [ ] Ambang saldo jap: angka tetap (USD) atau dihitung dari rata-rata belanja harian?
- [ ] Pesanan yang tertahan karena saldo kurang: berapa lama ditunggu sebelum akhirnya di-refund?
- [ ] Aksi review sosmed: di admin ping atau di pantau (langkah 2)?

Hapus file ini setelah semua langkah tercentang.
