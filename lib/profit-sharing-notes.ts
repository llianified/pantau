/** `providers` names the provider accounts holding the deposits, e.g. "VAK-SMS + SMSBower". */
export function sharingNotes(providers: string) {
  return [
    `Ini investasi sekali setor (one-time deposit), bukan bagi hasil seluruh usaha. Tiap deposit partner masuk ke satu provider (${providers}) dan hanya dipakai membayar biaya order provider itu di Ping dan Nokosly sejak deposit dicatat (deposit yang dicatat belakangan: sejak 00.00 WIB tanggal depositnya), termasuk minggu berjalan.`,
    'Modal partner dipakai lebih dulu, berurutan dari deposit paling awal di provider yang sama, order demi order sampai habis. Setelah modal di suatu provider habis, order provider itu memakai modal pengelola sampai ada partner baru yang investasi ke provider itu.',
    'Untung partner = komisi atau bagi margin dari tiap deposit; modal adalah uang partner sendiri yang kembali. Hak tiap deposit = modal terpakai + untungnya. Ada dua model, tertulis di tiap deposit:',
    '"Uang partner di pengelola" = modal yang masih diputar atau belum terpakai (perkiraan kurs hari ini) + yang belum ditransfer. "Diputar ke deposit baru" berarti hak itu tidak dikirim tapi jadi modal deposit berikutnya.',
    'Komisi tetap (deposit lama): persen komisi × modal terpakai. Saat deposit habis, komisinya tepat persen komisi × nominal deposit, sekali saja. Contoh: deposit $5 dengan komisi 35% → $5 kembali + komisi $1,75 setelah modalnya habis terpakai.',
    'Bagi margin (deposit baru): persen bagi hasil × margin order yang dibayar deposit itu (harga jual − biaya provider). Rugi order mengurangi untung order lain di deposit yang sama, tapi bagian partner tidak pernah di bawah Rp0, jadi modalnya selalu kembali utuh. Margin deposit ini terlihat di rinciannya.',
    'Deposit gabungan (semua provider): uangnya tetap disetor ke satu saldo, tapi semua order Ping dan Nokosly dari provider mana pun ikut memakainya, berurutan dengan deposit lain dari yang paling awal, jadi habis lebih cepat.',
    'Putar harian: setelah modal habis, modal yang sama dipakai lagi mulai 00.00 WIB besoknya (maksimal sekali sehari) sampai tanggal berhenti putar di admin Ping. Hasil tiap putaran masuk hak partner dan ditransfer tiap Senin; modalnya tetap diputar dan baru kembali sekali, dari putaran terakhir.',
    'Kalau hak partner tidak ditarik tapi diputar lagi, catat di admin Ping sebagai transfer (deposit lama lunas) lalu deposit baru. Deposit baru itu investasi sekali yang baru dengan komisinya sendiri; deposit lama yang sudah habis tidak menambah apa-apa lagi.',
    'Endapan khusus VAK-SMS, yang hanya menerima deposit nominal bulat: sisa USDT partner yang tidak bisa masuk VAK (mis. 5,6 USDT → $5 ke VAK, sisanya endapan). Endapan bukan modal: dikembalikan apa adanya dengan kurs beli USDT-nya, tanpa komisi.',
    'Komisi tetap tidak ikut untung atau rugi order. Modal terpakai dirupiahkan dengan kurs order yang memakainya, tanpa buffer kurs, sama untuk Ping dan Nokosly.',
    'Order yang di-refund ke pembeli setelah selesai tetap memakai modal partner dan dihitung rugi sebesar biayanya: di deposit komisi tetap ditanggung pengelola, di deposit bagi margin ikut mengurangi margin deposit itu.',
    'Modal yang belum terpakai tetap milik partner. "Perlu ditransfer nanti" = yang belum ditransfer sekarang + sisa modal deposit aktif dengan kurs hari ini, plus komisinya untuk deposit komisi tetap. Bagian margin belum dihitung karena tergantung order berikutnya.',
    'Acuan transfer adalah angka "Belum ditransfer" di halaman ini (Ping + Nokosly). Modal, komisi, dan setiap transfer (tanggal dan nominal) dicatat di admin Ping; transfernya manual.',
  ]
}
