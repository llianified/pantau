/** `providers` names the provider accounts holding the deposits, e.g. "VAK-SMS". */
export function sharingNotes(providers: string) {
  return [
    `Yang dibagi hanya profit bersih dari order yang memakai ${providers} (akun provider tempat deposit), di Ping dan Nokosly, sejak minggu yang memuat tanggal mulai, termasuk minggu berjalan.`,
    `Order lewat provider lain memakai saldo pengelola sendiri, jadi profitnya tidak dibagi.`,
    'Biaya provider dihitung per order di masing-masing app, bukan dari saldo provider bersama, jadi tidak ada yang terhitung dua kali.',
    `Profit = margin order ${providers} saja (harga jual − biaya provider). Order ${providers} yang direfund manual dihitung −biaya. Promo dan refund lain di seluruh app tidak dipotong ke ${providers}. Rugi tidak dibagi, dan angka minggu berjalan masih bisa naik/turun.`,
    `Porsi teman = deposit teman ÷ (saldo awal pengelola di ${providers} + semua deposit teman). Persennya tetap, tidak ikut saldo provider yang berubah tiap order.`,
    'Modal teman tercatat tetap sebesar depositnya. Saldo kerja = saldo akun provider tempat deposit dibanding modal awal gabungan (pengelola + teman). Saldonya tercampur: turun saat order memakai saldo, lalu naik lagi saat provider di-top up dari uang pembeli. Naik-turun saldo kerja tidak mengubah modal maupun porsi teman; yang berubah hanya apakah order masih bisa jalan.',
    `Teman dapat profit dari modalnya sendiri, sekali pakai: biaya order ${providers} sejak tanggal mulai mengurangi modal gabungan (pengelola + teman). Hanya profit order yang dibayar dari modal itu yang dibagi. Setelah modal habis terpakai, saldo yang di-top up ulang dari hasil penjualan milik pengelola, jadi profit setelahnya tidak dibagi sampai ada deposit baru.`,
    'Profit di luar porsi teman tetap di kas usaha milik pengelola, jadi tidak ditampilkan di halaman ini.',
    'Acuan transfer adalah angka "Belum ditransfer" di halaman ini (Ping + Nokosly). Angka di admin Ping hanya menghitung Ping dan masih ikut semua provider. Deposit dan Sudah dibayar tetap diisi di admin Ping; transfernya manual.',
  ]
}
