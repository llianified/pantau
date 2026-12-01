/** `providers` names the provider accounts holding the deposits, e.g. "VAK-SMS + SMSBower". */
export function sharingNotes(providers: string) {
  return [
    `Ini investasi, bukan bagi hasil profit. Teman setor modal sekali ke satu provider (${providers}); modal itu hanya dipakai membayar biaya order provider itu di Ping dan Nokosly sejak deposit dicatat (deposit yang dicatat belakangan: sejak 00:00 WIB tanggal depositnya), termasuk minggu berjalan.`,
    'Modal teman dipakai lebih dulu, berurutan dari deposit paling awal di provider yang sama, order demi order sampai habis. Setelah modal di suatu provider habis, order provider itu memakai modal pengelola sampai ada teman baru yang investasi ke provider itu.',
    'Hak teman = modal yang sudah terpakai + komisi tetap (persen komisi × modal terpakai). Contoh: modal $5 dengan komisi 25% → $5 kembali + komisi $1,25 setelah modalnya habis terpakai.',
    'Endapan (sisa uang teman yang belum masuk provider karena deposit harus bulat) ikut masuk hak teman, dirupiahkan dengan kurs beli USDT-nya, tanpa komisi.',
    'Komisi tetap, tidak ikut untung atau rugi order. Modal terpakai dirupiahkan dengan kurs order yang memakainya, tanpa buffer kurs, sama untuk Ping dan Nokosly.',
    'Order yang di-refund ke pembeli setelah selesai tetap memakai modal teman; untuk pengelola order itu dihitung rugi sebesar biayanya.',
    'Modal yang belum terpakai tetap milik teman. "Kalau modal habis" memperkirakan haknya saat sisa modal terpakai, dengan kurs hari ini.',
    'Acuan transfer adalah angka "Belum ditransfer" di halaman ini (Ping + Nokosly). Modal, komisi, dan setiap transfer (tanggal dan nominal) dicatat di admin Ping; transfernya manual.',
  ]
}
