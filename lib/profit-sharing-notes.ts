/** `providers` names the provider accounts holding the deposits, e.g. "VAK-SMS + SMSBower". */
export function sharingNotes(providers: string) {
  return [
    `Ini investasi sekali setor (one-time deposit), bukan bagi hasil profit. Tiap deposit teman masuk ke satu provider (${providers}) dan hanya dipakai membayar biaya order provider itu di Ping dan Nokosly sejak deposit dicatat (deposit yang dicatat belakangan: sejak 00:00 WIB tanggal depositnya), termasuk minggu berjalan.`,
    'Modal teman dipakai lebih dulu, berurutan dari deposit paling awal di provider yang sama, order demi order sampai habis. Setelah modal di suatu provider habis, order provider itu memakai modal pengelola sampai ada teman baru yang investasi ke provider itu.',
    'Hak tiap deposit = modal terpakai + komisi tetap (persen komisi × modal terpakai). Saat deposit habis, komisinya tepat persen komisi × nominal deposit, sekali saja. Contoh: deposit $5 dengan komisi 35% → $5 kembali + komisi $1,75 setelah modalnya habis terpakai.',
    'Kalau hak teman tidak ditarik tapi diputar lagi, catat di admin Ping sebagai transfer (deposit lama lunas) lalu deposit baru. Deposit baru itu investasi sekali yang baru dengan komisinya sendiri; deposit lama yang sudah habis tidak menambah apa-apa lagi.',
    'Endapan khusus VAK-SMS, yang hanya menerima deposit nominal bulat: sisa USDT teman yang tidak bisa masuk VAK (mis. 5,6 USDT → $5 ke VAK, sisanya endapan). Endapan bukan modal: dikembalikan apa adanya dengan kurs beli USDT-nya, tanpa komisi.',
    'Komisi tetap, tidak ikut untung atau rugi order. Modal terpakai dirupiahkan dengan kurs order yang memakainya, tanpa buffer kurs, sama untuk Ping dan Nokosly.',
    'Order yang di-refund ke pembeli setelah selesai tetap memakai modal teman; untuk pengelola order itu dihitung rugi sebesar biayanya.',
    'Modal yang belum terpakai tetap milik teman. "Perlu ditransfer saat modal habis" = yang belum ditransfer sekarang + sisa modal deposit aktif dan komisinya saat habis terpakai, dengan kurs hari ini.',
    'Angka total (modal terpakai, modal kembali, komisi, hak semua deposit) menjumlahkan semua deposit sejak awal. Kalau hasil deposit lama diputar jadi deposit baru, uang yang sama tercatat di keduanya, jadi total itu bukan saldo teman. Saldo teman = belum ditransfer + sisa modal deposit aktif.',
    'Acuan transfer adalah angka "Belum ditransfer" di halaman ini (Ping + Nokosly). Modal, komisi, dan setiap transfer (tanggal dan nominal) dicatat di admin Ping; transfernya manual.',
  ]
}
