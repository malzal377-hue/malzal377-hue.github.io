GT.add(2, 'ask', [
['Algoritma dan Pseudokod', [
  'Ciri algoritma: jelas, tersusun, terhingga, ada input & output, berkesan.',
  'Pseudokod: MULA, INPUT, PROSES, OUTPUT/PAPAR, JIKA…MAKA…JIKA TIDAK, ULANG…HINGGA, TAMAT.',
  'Contoh: MULA → INPUT markah → JIKA markah ≥ 40 MAKA PAPAR "Lulus" JIKA TIDAK PAPAR "Gagal" → TAMAT.',
  '**Surih (trace)** algoritma dengan jadual nilai pemboleh ubah untuk menguji.',
  '**Penyahpepijatan**: kesan & betulkan ralat — sintaks, logik, masa larian.',
  '💡 Uji dengan data normal, sempadan (contoh markah tepat 40) dan luar julat.'
], [
  ['Proses mengesan dan membetulkan ralat atur cara ialah', ['penyahpepijatan', 'leraian', 'pengkodan', 'penyusunan'], ''],
  ['Dalam pseudokod, kata kunci bagi pilihan ialah', ['JIKA…MAKA', 'ULANG', 'MULA', 'PAPAR'], ''],
  ['Ciri algoritma yang baik ialah', ['terhingga', 'tidak berpenghujung', 'kabur', 'tiada output'], ''],
  ['Menyemak nilai pemboleh ubah langkah demi langkah dipanggil', ['surih', 'kompil', 'format', 'muat turun'], ''],
  ['Algoritma: JIKA markah > 40 MAKA "Lulus". Murid dengan markah tepat 40 dipaparkan tiada keputusan. Pembetulan ialah', ['tukar syarat kepada markah ≥ 40', 'tukar kepada markah < 40', 'buang syarat', 'tambah ULANG'], 'Ralat logik pada nilai sempadan.', 1],
  ['Nilai data paling sesuai untuk menguji sempadan lulus 40 ialah', ['39, 40 dan 41', '0 sahaja', '100 sahaja', '−5 sahaja'], '', 1]
]],
['Jenis Data, Pemboleh Ubah dan Operator', [
  'Jenis data: **integer** (nombor bulat), **float/nyata** (perpuluhan), **string** (teks), **Boolean** (Benar/Palsu), **aksara**.',
  '**Pemboleh ubah**: lokasi memori bernama yang nilainya boleh berubah. **Pemalar**: nilai tetap (PI = 3.142).',
  'Operator aritmetik: +, −, *, /, % (modulus/baki), // (bahagi integer), ** (kuasa).',
  'Operator hubungan: ==, !=, >, <, >=, <=. Operator logik: AND, OR, NOT.',
  'Tertib: kurungan → kuasa → * / % → + − → hubungan → logik.',
  '💡 Modulus berguna untuk semak genap/ganjil: n % 2 == 0 → genap.'
], [
  ['Jenis data bagi "Ali" ialah', ['string', 'integer', 'float', 'Boolean'], ''],
  ['Jenis data bagi 3.75 ialah', ['float', 'integer', 'string', 'Boolean'], ''],
  ['Hasil 17 % 5 ialah', ['2', '3', '12', '85'], ''],
  ['Nilai yang tidak berubah sepanjang program dipanggil', ['pemalar', 'pemboleh ubah', 'fungsi', 'gelung'], ''],
  ['Ungkapan untuk menyemak sama ada n ialah nombor genap ialah', ['n % 2 == 0', 'n / 2 == 1', 'n * 2 == 0', 'n + 2 == 0'], '', 1],
  ['Nilai bagi (5 > 3) AND (2 > 4) ialah', ['Palsu', 'Benar', '5', '2'], 'Satu syarat palsu.', 1]
]],
['Pengaturcaraan Python Asas', [
  'Python: bahasa berasaskan teks, mudah dibaca.',
  'Input/output: `nama = input("Nama: ")`, `print("Hai", nama)`. Tukar jenis: `umur = int(input())`.',
  'Pilihan: `if`, `elif`, `else` — diikuti titik bertindih (:).',
  'Ulangan: `for i in range(5):` (0 hingga 4), `while syarat:`.',
  '**Indentasi** menentukan blok kod — ralat jika tidak konsisten.',
  'Komen: `# ini komen`.',
  '💡 input() sentiasa memulangkan string — tukar ke int() untuk operasi matematik.'
], [
  ['Arahan untuk memaparkan output dalam Python ialah', ['print()', 'input()', 'show()', 'display()'], ''],
  ['Kata kunci untuk pilihan dalam Python ialah', ['if', 'for', 'def', 'print'], ''],
  ['Blok kod Python ditentukan oleh', ['indentasi', 'kurungan kerinting', 'koma bertitik', 'tanda petik'], ''],
  ['for i in range(5): menghasilkan i daripada', ['0 hingga 4', '1 hingga 5', '0 hingga 5', '1 hingga 4'], ''],
  ['Kod `umur = input("Umur: ")` lalu `print(umur + 1)` menghasilkan ralat kerana', ['input() memulangkan string, perlu int()', 'print salah eja', 'umur ialah kata kunci', 'Python tidak boleh menambah'], '', 1],
  ['Output bagi kod: x = 0; for i in range(4): x = x + i; print(x)', ['6', '4', '10', '3'], '0+1+2+3.', 1]
]],
['Pembangunan Laman Web', [
  '**HTML**: struktur laman. Tag: <html>, <head>, <title>, <body>, <h1>–<h6>, <p>, <a href="">, <img src="" alt="">, <ul>/<ol>/<li>, <table>.',
  '**CSS**: gaya — warna, fon, saiz, susun atur. Contoh: `h1 { color: blue; }`.',
  'Pautan hiperteks menghubungkan halaman; atribut alt pada imej untuk kebolehcapaian.',
  'Prinsip reka bentuk web: navigasi jelas, konsisten, mudah dibaca, responsif (sesuai di telefon).',
  'Pelayar web (Chrome, Firefox) mentafsir HTML & CSS.',
  '💡 HTML = rangka rumah; CSS = cat dan hiasan.'
], [
  ['Bahasa yang membina struktur laman web ialah', ['HTML', 'CSS', 'Python', 'SQL'], ''],
  ['CSS digunakan untuk', ['menggayakan laman web', 'menyimpan pangkalan data', 'menyusun Python', 'membuat pautan sahaja'], ''],
  ['Tag HTML untuk perenggan ialah', ['<p>', '<h1>', '<img>', '<a>'], ''],
  ['Tag untuk membuat pautan ialah', ['<a>', '<p>', '<li>', '<b>'], ''],
  ['Pengguna cacat penglihatan menggunakan pembaca skrin. Atribut yang paling membantu pada imej ialah', ['alt', 'width', 'border', 'class'], '', 1],
  ['Laman web sekolah sukar dibaca di telefon. Penambahbaikan utama ialah', ['menjadikan reka bentuk responsif', 'menambah lebih banyak imej besar', 'menggunakan fon sangat kecil', 'membuang navigasi'], '', 1]
]]
]);
GT.more(2, 'ask', {
0: [{d: 'flow', v: 1, cap: 'Carta alir: kira purata 3 markah', items: ['MULA', 'Input m1, m2, m3', 'jumlah = m1 + m2 + m3', 'purata = jumlah ÷ 3', 'Papar purata', 'TAMAT']}, {d: 'table', cap: 'Simbol carta alir', h: ['Simbol', 'Maksud'], r: [['Bujur (⬭)', 'mula / tamat'], ['Segi empat selari (▱)', 'input / output'], ['Segi empat (▭)', 'proses'], ['Berlian (◇)', 'keputusan'], ['Anak panah (→)', 'aliran']]}],
1: [{d: 'table', cap: 'Jenis data Python', h: ['Jenis', 'Contoh', 'Keterangan'], r: [['int', '25', 'integer'], ['float', '3.14', 'nombor perpuluhan'], ['str', '"Ali"', 'rentetan'], ['bool', 'True / False', 'Boolean']]}, {d: 'table', cap: 'Operator', h: ['Jenis', 'Operator'], r: [['Aritmetik', '+  −  *  /  //  %  **'], ['Hubungan', '==  !=  >  <  >=  <='], ['Logik', 'and  or  not']]}],
2: [{d: 'box', t: 'Contoh atur cara Python', b: ['markah = int(input("Markah: "))', 'if markah >= 50:', '    print("Lulus")', 'else:', '    print("Gagal")']}],
3: [{d: 'box', t: 'Struktur asas HTML', b: ['<html>', '  <head><title>Tajuk</title></head>', '  <body>', '    <h1>Selamat Datang</h1>', '    <p>Perenggan</p>', '  </body>', '</html>']}],
add: [
  ['Struktur Kawalan Ulangan', [
    'Ulangan (gelung) melaksanakan arahan berulang kali.',
    {d: 'table', cap: 'Jenis gelung Python', h: ['Gelung', 'Bila digunakan', 'Contoh'], r: [['for', 'bilangan ulangan diketahui', 'for i in range(5):'], ['while', 'ulang selagi syarat benar', 'while baki > 0:']]},
    {d: 'box', t: 'Cetak 1 hingga 5', b: ['for i in range(1, 6):', '    print(i)', 'Output: 1 2 3 4 5']},
    {d: 'flow', v: 1, cap: 'Carta alir gelung while', items: ['MULA', 'kiraan = 1', ['kiraan ≤ 5?', 'Ya → papar, kiraan + 1, ulang'], 'Tidak → TAMAT']},
    'range(a, b) menghasilkan a hingga b − 1. range(0, 10, 2) → 0, 2, 4, 6, 8.',
    '💡 Pastikan syarat while akan menjadi palsu — elak gelung tak terhingga.'
  ], [
    ['Gelung yang sesuai apabila bilangan ulangan diketahui ialah', ['for', 'while True tanpa henti', 'if', 'else'], ''],
    ['range(1, 6) menghasilkan', ['1, 2, 3, 4, 5', '1 hingga 6', '0 hingga 5', '6 nombor bermula 0'], ''],
    ['range(0, 10, 2) menghasilkan', ['0, 2, 4, 6, 8', '0, 2, 4, 6, 8, 10', '2, 4, 6, 8, 10', '1, 3, 5, 7, 9'], ''],
    ['Gelung tak terhingga berlaku apabila', ['syarat gelung tidak pernah palsu', 'gelung for digunakan', 'tiada print', 'pemboleh ubah integer'], ''],
    ['Berapakah output atur cara: jumlah = 0; for i in range(1, 5): jumlah += i; print(jumlah)?', ['10', '15', '5', '4'], '1+2+3+4.', 1],
    ['Atur cara meminta kata laluan sehingga betul. Struktur paling sesuai ialah', ['gelung while', 'gelung for dengan range(3)', 'jujukan sahaja', 'tiada gelung'], '', 1]
  ]]
]
});
GT.more(2, 'ask', {add: [
  ['Ralat dan Penyahpepijatan Atur Cara', [
    '**Pepijat (bug)** ialah ralat dalam atur cara. **Penyahpepijatan (debugging)** ialah proses mencari dan membetulkannya.',
    {d: 'table', cap: 'Jenis ralat', h: ['Ralat', 'Maksud', 'Contoh Python'], r: [['Sintaks', 'melanggar peraturan bahasa', 'print("Hai"  ← tiada kurungan tutup'], ['Masa larian', 'berlaku ketika dijalankan', '10 / 0 → ZeroDivisionError'], ['Logik', 'atur cara berjalan tetapi hasil salah', 'purata = a + b / 2']]},
    {d: 'box', t: 'Contoh ralat logik', b: ['purata = a + b / 2   ✗ (b/2 dahulu)', 'purata = (a + b) / 2   ✓', 'a = 4, b = 6 → salah: 7.0, betul: 5.0']},
    {d: 'flow', cap: 'Langkah penyahpepijatan', items: ['Kenal pasti simptom', 'Baca mesej ralat', 'Surih kod (print nilai)', 'Betulkan', 'Uji semula']},
    {d: 'table', cap: 'Jadual surih: for i in range(3): jumlah += i', h: ['i', 'jumlah'], r: [['—', '0'], ['0', '0'], ['1', '1'], ['2', '3']]},
    '💡 Ralat sintaks dikesan sebelum atur cara berjalan; ralat logik paling sukar dikesan.'
  ], [
    ['Ralat yang menyebabkan hasil salah walaupun atur cara berjalan ialah', ['ralat logik', 'ralat sintaks', 'ralat perkakasan', 'tiada ralat'], ''],
    ['print("Hai" tanpa kurungan tutup ialah ralat', ['sintaks', 'logik', 'masa larian', 'input'], ''],
    ['Membahagi dengan sifar menyebabkan ralat', ['masa larian', 'sintaks', 'logik', 'format'], ''],
    ['Proses membetulkan ralat dipanggil', ['penyahpepijatan', 'pengekodan', 'penyulitan', 'pemampatan'], ''],
    ['Ralat yang paling sukar dikesan ialah', ['ralat logik', 'ralat sintaks', 'ralat ejaan', 'ralat warna'], ''],
    ['Jadual surih digunakan untuk', ['menjejak nilai pemboleh ubah langkah demi langkah', 'melukis grafik', 'menyimpan fail', 'memasang perisian'], ''],
    ['Bagi a = 4, b = 6, kod purata = a + b / 2 menghasilkan', ['7.0', '5.0', '10.0', '3.0'], '4 + 3.', 1],
    ['Atur cara: if markah > 50: print("Lulus"). Murid dengan markah 50 tidak lulus walaupun lulus ialah ≥ 50. Pembetulan ialah', ['tukar > kepada >=', 'tukar 50 kepada 60', 'buang if', 'tukar print kepada input'], '', 1],
    ['Nilai jumlah selepas: jumlah = 0; for i in range(1, 4): jumlah += i * 2', ['12', '6', '8', '14'], '2 + 4 + 6.', 1],
    ['Strategi terbaik mencari ralat logik dalam gelung ialah', ['mencetak nilai pemboleh ubah dalam setiap ulangan', 'memadam semua kod', 'menukar komputer', 'menambah warna'], '', 1]
  ]]
]});
GT.more(2, 'ask', {
2: [{d: 'table', cap: 'Fungsi Python asas', h: ['Fungsi', 'Kegunaan', 'Contoh'], r: [['print()', 'papar output', 'print("Hai")'], ['input()', 'terima input (str)', 'nama = input("Nama: ")'], ['int()', 'tukar ke integer', 'umur = int(input())'], ['len()', 'panjang', 'len("Malaysia") → 8'], ['round()', 'bundarkan', 'round(3.567, 2) → 3.57']]}],
3: [{d: 'table', cap: 'Tag HTML asas', h: ['Tag', 'Fungsi'], r: [['<h1>…<h6>', 'tajuk'], ['<p>', 'perenggan'], ['<a href="">', 'pautan'], ['<img src="">', 'gambar'], ['<ul><li>', 'senarai'], ['<table>', 'jadual']]}]
});
