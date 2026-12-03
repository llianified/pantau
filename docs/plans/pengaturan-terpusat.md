# Rencana: setting bisnis ping! dan nokosly diatur dari pantau

Status: **rencana, belum dikerjakan**. Centang setiap langkah saat selesai, dan cantumkan nomor PR di sampingnya.

## Keputusan owner

- [x] Jalur kontrol: pantau memanggil **API admin masing-masing app** dengan token layanan. Validasi, cache dan audit tetap di app. pantau tidak menulis langsung ke DB ping/nokosly.
- [x] Cakupan tahap pertama: **setting bisnis** saja (harga dan margin, kurs, bonus/referral/misi, batas top-up dan order, provider on/off).
- [x] Panel admin ping/nokosly **tidak boleh** lagi mengubah setting yang dipegang pantau (read-only di sana).

## Gambaran

```
owner ── /atur (pantau, owner-only)
            │  Server Action, cek role owner
            ▼
   lib/app-settings.ts ── HTTPS + Bearer token + HMAC ──► ping   /api/internal/pantau/settings
                                                     └──► nokosly /api/internal/pantau/settings
                                                              │
                                     fungsi update yang sudah ada (validasi, lock, audit, cache)
                                                              ▼
                                                    tabel settings milik app
```

- pantau tetap **read-only ke DB** ping/nokosly. Satu-satunya jalur tulis adalah endpoint layanan di atas.
- Setiap perubahan dari pantau dicatat dua kali: di audit app (pelaku = akun layanan `pantau`) dan di tabel `setting_changes` milik pantau.
- Kalau pantau down, kedua app tetap jalan dengan nilai terakhir. Yang tidak bisa dilakukan hanya mengubah setting.

## Peta setting tahap pertama

### ping! (rute `POST /api/admin/settings/<id>/update` yang sudah ada)

| Grup | Fungsi yang dipakai ulang | Key di tabel `settings` |
|---|---|---|
| Harga dan margin | `updatePricingPolicy`, `updateProviderPricingPolicy`, `updateServicePricingPolicy` | `min_profit_idr` dan key pricing lain |
| Batas harga katalog | `updateCatalogPricePolicy` | `catalog_price_policy` |
| Kurs | `updateFxAutoPolicy`, `refreshAdminFxRate` | `fx_auto_policy`, `fx_buffer`, `fx_rate` |
| Deposit | `updateDepositSettings` | `min_deposit_idr`, `min_crypto_deposit_idr` |
| Batas order | `updateOperationalPolicy` | `max_active_orders_per_user`, `max_orders_per_minute`, `max_order_attempts_per_minute` |
| Bonus | `updateReferralPolicy`, `updateMissionPolicy`, `updateMilestonePolicy`, `updateBingoPolicy`, `updateStreakPolicy`, `updateRankPolicy` | `mission_policy`, `milestone_policy`, `loyalty_rank_policy`, dst. |
| Provider on/off | `setProviderOrdering` | `provider:<id>:ordering_enabled` |

Tetap di admin ping (bukan tahap ini): `nokosly-banner`, `api-limits`, `provider-automation`, emergency override, balance monitor, privacy, chat, `profit-sharing`.

### nokosly (`saveSettings` dan rute `app/api/admin/settings/*`)

| Grup | Rute / fungsi yang dipakai ulang | Key |
|---|---|---|
| Harga dan margin | `settings/markup`, `settings/min-profit`, `settings/max-cost`, `settings/service-margins` | markup, `maxCost`, min profit, margin per layanan |
| Kurs | `settings/fx/refresh` | kurs |
| Order | `settings/stop-orders`, `settings/thresholds`, `saveSettings` | stop order, `cancelAfter`, ambang |
| Bonus | `saveSettings` (kind `money`) | `friendBonus`, `referrerBonus`, `referral*`, `mission*`, `missionsOn`, `referralOn` |
| Top-up | `saveSettings` | `topUpMax` |

> Daftar key final dikunci di langkah 1. Tabel di atas hasil baca kode dan DB pada 3 Des 2026.

## Checklist implementasi

### 1. Persiapan

- [ ] Kunci daftar key per app sebagai konstanta `PANTAU_MANAGED` (satu sumber di masing-masing repo), dengan test yang gagal kalau ada key baru tanpa keputusan "dipegang pantau atau tidak".
- [ ] Buat akun layanan `pantau` di ping: user dengan role `admin` tanpa login password (`lockAdmin` dan FK `admin_audit.admin_id` butuh user admin yang nyata). Lewat skrip/migrasi di repo ping, bukan tulis manual ke DB produksi.
- [ ] Tentukan pelaku layanan di nokosly: objek `Admin` tetap `{ id: "pantau", email: "pantau" }` untuk `setting_changes` dan `once()`. Cek dulu apakah `admin_id` punya FK; kalau ada, buat akun seperti di ping.
- [ ] Owner membuat dua secret acak (32 byte): `PANTAU_SETTINGS_TOKEN` untuk ping dan untuk nokosly. Disimpan di VPS (`nk set` untuk nokosly, env produksi ping) dan di Vercel pantau. **Tidak** ditulis di kode, PR atau chat.

### 2. ping!: endpoint layanan (PR di `llianified/ping`)

> Draft: llianified/ping#82, belum di-merge dan belum di-deploy.

- [ ] `app/api/internal/pantau/settings/route.ts`:
  - `GET`: baca nilai sekarang untuk key `PANTAU_MANAGED` saja, plus `updated_at` dan pelaku terakhir (dari `readAdminSettings`, `readSettingsHistory`).
  - `POST { group, input, requestId }`: arahkan `group` ke fungsi update yang ada (tabel di atas) dengan `adminId` akun layanan. Tolak grup di luar allowlist.
- [ ] Auth: `Authorization: Bearer <token>` dibandingkan dengan `timingSafeEqual` (pola yang sama dengan `lib/admin/profit-sharing-admin.ts`), plus header `x-pantau-signature` HMAC-SHA256 dari `timestamp.body` dan `x-pantau-timestamp` maksimal ±5 menit, supaya request yang tertangkap tidak bisa diputar ulang.
- [ ] Batas ukuran body (`REQUEST_BODY_LIMITS.admin`), rate limit, `visibility: "internal"`, dan tidak ada nama provider/secret di respons error.
- [ ] Idempotensi: `requestId` dari pantau diteruskan ke fungsi update (sudah memakai `auditReplay`).
- [ ] Test: token salah atau tidak ada → 401; signature kedaluwarsa → 401; grup di luar allowlist → 404; update valid → nilai berubah dan audit tercatat atas nama `pantau`; `requestId` yang sama dua kali → satu perubahan.
- [ ] Deploy: owner menjalankan `sudo ping-deploy` (push/merge ke `main` tidak men-deploy ping).

### 3. nokosly: endpoint layanan (PR di `llianified/nokosly`)

- [ ] `app/api/internal/pantau/settings/route.ts` dengan `GET`/`POST` yang sama bentuknya; `POST` memanggil `saveSettings` dan fungsi di rute `settings/*` dengan pelaku layanan.
- [ ] Auth, HMAC, batas body dan idempotensi (`once()` + `requestId`) sama seperti ping.
- [ ] Test terfokus (`npx vitest run tests/<file>.test.ts`), `npx tsc --noEmit`, ESLint pada file yang berubah.
- [ ] Deploy lewat alur VPS nokosly.

### 4. pantau: halaman `/atur` (PR di repo ini)

- [ ] Env baru (Vercel pantau): `PING_SETTINGS_URL`, `PING_SETTINGS_TOKEN`, `NOKOSLY_SETTINGS_URL`, `NOKOSLY_SETTINGS_TOKEN`. Tambahkan ke tabel env di `AGENTS.md`.
- [ ] `lib/app-settings.ts`: klien server-only untuk kedua endpoint (tanda tangan HMAC, timeout 10 detik, pesan error `Gagal ubah setting Ping: …`).
- [ ] Tabel baru di `scripts/kas-schema.sql` (idempoten): `setting_changes (id, changed_at, app, grp, before jsonb, after jsonb, request_id unique, result, error)`. Baris ditulis sebelum memanggil app (`pending`), lalu diperbarui ke `ok`/`gagal`.
- [ ] `app/atur/page.tsx` + `components/atur/*`: satu kartu per grup per app, nilai sekarang, kapan terakhir diubah dan oleh siapa, form ubah dengan pratinjau `lama → baru` sebelum simpan.
- [ ] `app/atur/actions.ts`: Server Action yang mengecek role owner di setiap aksi, memvalidasi input dengan zod (batas yang sama dengan app), membuat `requestId`, lalu memanggil app. Nilai dari browser tidak pernah langsung diteruskan tanpa validasi.
- [ ] Akses: `/atur` owner-only. **Jangan** tambahkan ke `lib/partner-access.ts`. Halaman, action dan API masing-masing mengecek role sendiri (sama seperti `/kas`).
- [ ] `/dev/atur` dengan `lib/mock-atur.ts`; simpan di memori saja, tidak memanggil app.
- [ ] Menu hub: tambah tautan `atur` khusus owner.
- [ ] `pnpm typecheck`, `pnpm test` (test untuk validasi input dan penulisan `setting_changes`), cek tampilan di `/dev/atur`.

### 5. Kunci panel admin lama

Dikerjakan **setelah** langkah 2–4 terbukti jalan di produksi.

- [ ] ping: di `POST /api/admin/[...path]`, aksi untuk grup `PANTAU_MANAGED` ditolak (`FORBIDDEN`, "Diatur dari pantau") kalau pelakunya bukan akun layanan. Form di `components/ping/admin/*-settings.tsx` jadi read-only dengan label "diatur dari pantau".
- [ ] nokosly: `saveSettings` dan rute `settings/*` menolak key `PANTAU_MANAGED` dari admin biasa; form di admin jadi read-only. Restore dari history (`settings/history/[id]/restore`) untuk key tersebut juga ditolak.
- [ ] Break-glass: env `PANTAU_SETTINGS_LOCK=off` di masing-masing app membuka kunci sementara kalau pantau tidak bisa diakses. Setiap perubahan saat kunci terbuka tetap tercatat di audit app, dan `/atur` menandainya sebagai "diubah di luar pantau".
- [ ] Test: admin biasa → ditolak, akun layanan → lolos, lock `off` → admin biasa lolos.

### 6. Dokumentasi aturan

- [ ] pantau `AGENTS.md`: ubah aturan "pantau only reads ping and nokosly" jadi: DB tetap read-only, satu-satunya jalur tulis adalah endpoint setting layanan lewat `lib/app-settings.ts`, khusus owner. Tambahkan bagian `/atur` dan tabel `setting_changes`.
- [ ] ping `AGENTS.md` dan nokosly `AGENTS.md`: catat bahwa key `PANTAU_MANAGED` diatur dari pantau, serta lokasi endpoint dan break-glass-nya.
- [ ] Hapus file rencana ini setelah semua langkah tercentang (aturan permanennya sudah pindah ke `AGENTS.md`).

## Urutan rilis

1. [ ] Endpoint ping dan nokosly di-merge dan di-deploy (panel admin lama belum dikunci).
2. [ ] Secret dipasang di ketiga tempat.
3. [ ] `/atur` di-merge. Owner mencoba mengubah satu nilai kecil per app, lalu memastikan nilainya berubah di admin app dan tercatat di kedua audit.
4. [ ] Kunci panel admin lama di-merge dan di-deploy.
5. [ ] `AGENTS.md` ketiga repo diperbarui.

## Risiko dan penanganan

| Risiko | Penanganan |
|---|---|
| Token bocor | HMAC + timestamp, allowlist grup, validasi tetap di app, rotasi token tanpa ubah kode |
| pantau down | App tetap jalan dengan nilai terakhir; break-glass `PANTAU_SETTINGS_LOCK=off` |
| Nilai pantau dan app berbeda (diubah lewat break-glass atau DB) | `/atur` selalu membaca nilai langsung dari app dan menandai perubahan yang bukan dari pantau |
| Cache setting di app | Fungsi update yang dipakai ulang sudah menangani invalidasi; tidak ada jalur tulis baru ke tabel |
| Klik ganda atau retry | `requestId` unik per simpan, diteruskan ke idempotensi app (`auditReplay` / `once()`) |

## Belum diputuskan

- [ ] Grup `profit-sharing` ping (deposit partner): ikut dipindah ke pantau di tahap berikutnya atau tetap di ping?
- [ ] Perlu notifikasi (Telegram) setiap kali setting diubah dari pantau?
