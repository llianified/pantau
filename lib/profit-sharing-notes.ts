/** `providers` names the provider accounts holding the deposits, e.g. "VAK-SMS". */
export function sharingNotes(providers: string) {
  return [
    `Ini investasi, bukan bagi hasil profit. Teman setor modal sekali ke ${providers}; modal itu dipakai membayar biaya provider order ${providers} di Ping dan Nokosly sejak tanggal deposit 00:00 WIB, termasuk minggu berjalan.`,
    'Modal teman dipakai lebih dulu, berurutan dari deposit paling awal, order demi order sampai habis. Setelah habis, order berikutnya memakai modal pengelola.',
    'Hak teman = modal yang sudah terpakai + komisi tetap (persen komisi × modal terpakai). Contoh: modal $5 dengan komisi 25% → $5 kembali + komisi $1,25 setelah modalnya habis terpakai.',
    `Endapan (sisa uang teman yang belum masuk ${providers} karena deposit harus bulat) ikut masuk hak teman, dirupiahkan dengan kurs beli USDT-nya, tanpa komisi.`,
    'Komisi tetap, tidak ikut untung atau rugi order. Modal terpakai dirupiahkan dengan kurs order yang memakainya, tanpa buffer kurs, sama untuk Ping dan Nokosly.',
    'Order yang di-refund ke pembeli setelah selesai tetap memakai modal teman; untuk pengelola order itu dihitung rugi sebesar biayanya.',
    'Modal yang belum terpakai tetap milik teman. "Kalau modal habis" memperkirakan haknya saat sisa modal terpakai, dengan kurs hari ini.',
    'Acuan transfer adalah angka "Belum ditransfer" di halaman ini (Ping + Nokosly). Modal, komisi, dan setiap transfer (tanggal dan nominal) dicatat di admin Ping; transfernya manual.',
  ]
}
