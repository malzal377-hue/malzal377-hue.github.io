GT.add(4, 'sk', [
['Strategi Penyelesaian Masalah', [
  'Langkah: kumpul & analisis data → tentukan masalah → jana idea → jana penyelesaian → tentukan tindakan → buat keputusan → laksana → nilai.',
  'Pemikiran komputasional: **leraian**, **pengecaman corak**, **peniskalaan**, **algoritma**.',
  'Algoritma diwakili dengan **pseudokod** dan **carta alir**.',
  'Ralat: **sintaks** (melanggar peraturan bahasa — tertinggal ;), **logik** (output salah — guna > bukan ≥), **masa larian** (bahagi sifar, indeks luar julat).',
  'Pengujian: data normal, sempadan, luar julat; jadual surih.',
  '💡 Ralat logik paling sukar dikesan kerana atur cara tetap berjalan.'
], [
  ['Ralat apabila atur cara membahagi dengan sifar semasa dilaksanakan ialah ralat', ['masa larian', 'sintaks', 'logik', 'ejaan'], ''],
  ['Ralat yang melanggar peraturan tatabahasa bahasa pengaturcaraan ialah ralat', ['sintaks', 'logik', 'masa larian', 'perkakasan'], ''],
  ['Atur cara berjalan tetapi output salah. Ini ralat', ['logik', 'sintaks', 'masa larian', 'kompilasi'], ''],
  ['Teknik membuang butiran tidak penting ialah', ['peniskalaan', 'leraian', 'pengecaman corak', 'algoritma'], ''],
  ['Atur cara gred memberi "A" untuk markah 79 walaupun syarat A ialah ≥ 80. Jenis ralat dan puncanya ialah', ['logik — syarat perbandingan salah', 'sintaks — tiada koma', 'masa larian — memori penuh', 'perkakasan'], '', 1],
  ['Data uji terbaik untuk syarat "umur antara 13 hingga 17" ialah', ['12, 13, 17, 18', '15 sahaja', '0 sahaja', '100 sahaja'], 'Nilai sempadan.', 1]
]],
['Pemboleh Ubah, Jenis Data dan Operator', [
  'Pemboleh ubah **setempat** (dalam fungsi) vs **sejagat** (seluruh atur cara). **Pemalar** (final/const).',
  'Jenis data primitif: **int**, **double/float**, **char**, **boolean**; bukan primitif: **String**, tatasusunan.',
  'Operator aritmetik: + − * / % ; increment ++, decrement −−.',
  'Operator hubungan: ==, !=, >, <, >=, <=. Operator logik: && (DAN), || (ATAU), ! (BUKAN).',
  'Tertib keutamaan: ( ) → ! → * / % → + − → hubungan → && → ||.',
  'Penukaran jenis (casting): (int) 7.9 = 7.',
  '💡 Pembahagian integer: 7 / 2 = 3 (bukan 3.5) dalam Java.'
], [
  ['Jenis data untuk menyimpan nilai benar/palsu ialah', ['boolean', 'int', 'char', 'double'], ''],
  ['Operator logik DAN benar apabila', ['kedua-dua syarat benar', 'salah satu benar', 'kedua-dua palsu', 'sentiasa'], ''],
  ['Nilai 7 % 3 ialah', ['1', '2', '3', '0'], ''],
  ['Nilai (int) 9.8 ialah', ['9', '10', '9.8', '0'], ''],
  ['Nilai ungkapan: 5 + 3 * 2 > 10 && !(4 == 4)', ['false', 'true', '11', 'ralat'], '11 > 10 benar, !(true) palsu.', 1],
  ['Atur cara Java mengira purata 7 / 2 dan mendapat 3. Pembetulan ialah', ['gunakan 7.0 / 2 atau jenis double', 'gunakan %', 'tukar kepada char', 'tambah 1'], '', 1]
]],
['Struktur Kawalan', [
  '**Jujukan**: arahan berurutan.',
  '**Pilihan**: if, if-else, if-else-if, if bersarang, **switch-case** (nilai diskret).',
  '**Ulangan**: **for** (bilangan diketahui), **while** (semak syarat dahulu — mungkin 0 kali), **do-while** (laksana sekurang-kurangnya sekali).',
  '**Pembilang** (count++) dan **penimbal** (total += x).',
  '**break** keluar gelung; **continue** langkau ke ulangan seterusnya.',
  'Gelung tak terhingga berlaku jika syarat tidak pernah palsu.',
  '💡 Gunakan do-while untuk menu yang perlu dipaparkan sekurang-kurangnya sekali.'
], [
  ['Gelung yang dilaksanakan sekurang-kurangnya sekali ialah', ['do-while', 'while', 'for', 'if-else'], ''],
  ['Gelung paling sesuai apabila bilangan ulangan diketahui ialah', ['for', 'while', 'do-while', 'switch'], ''],
  ['Pernyataan untuk keluar dari gelung serta-merta ialah', ['break', 'continue', 'return 0', 'else'], ''],
  ['Struktur pilihan yang sesuai untuk menu bernombor 1–5 ialah', ['switch-case', 'for', 'do-while', 'jujukan'], ''],
  ['Kod: int i = 1; while (i <= 5) { total += i; } — masalahnya ialah', ['gelung tak terhingga kerana i tidak dikemas kini', 'ralat sintaks', 'tiada masalah', 'total tidak diisytihar sahaja'], '', 1],
  ['Output: for (int i = 1; i <= 10; i++) { if (i % 3 == 0) count++; } nilai count ialah', ['3', '10', '4', '0'], '3, 6, 9.', 1]
]],
['Struktur Data dan Pengaturcaraan Modular', [
  '**Tatasusunan (array)**: elemen jenis sama, saiz tetap, indeks bermula 0: int[] markah = new int[5];',
  'Panjang tatasusunan: markah.length. Akses: markah[0]; elemen terakhir markah[length − 1].',
  'Lelaran tatasusunan dengan gelung for.',
  '**Fungsi/kaedah**: blok kod dengan nama, parameter (input), nilai pulangan (output) — void jika tiada pulangan.',
  'Kelebihan modular: guna semula, mudah diuji, kerja berpasukan, mudah diselenggara.',
  'Amalan terbaik: nama bermakna, inden, komen, elak nombor ajaib.',
  '💡 Ralat ArrayIndexOutOfBounds berlaku apabila mengakses indeks ≥ length.'
], [
  ['Indeks elemen pertama dalam tatasusunan ialah', ['0', '1', '−1', 'bergantung pada saiz'], ''],
  ['Kelebihan pengaturcaraan modular ialah', ['kod boleh diguna semula dan mudah diuji', 'atur cara lebih panjang', 'sukar dibaca', 'tidak boleh dibahagi'], ''],
  ['Kaedah yang tidak memulangkan nilai diisytiharkan sebagai', ['void', 'int', 'boolean', 'String'], ''],
  ['Bagi int[] a = new int[5], indeks terakhir ialah', ['4', '5', '6', '0'], ''],
  ['Mengakses a[5] bagi tatasusunan bersaiz 5 menyebabkan', ['ralat masa larian (indeks luar julat)', 'output 0', 'ralat logik sahaja', 'tiada kesan'], '', 1],
  ['Atur cara mengira luas bulatan di 6 tempat. Reka bentuk terbaik ialah', ['menulis satu kaedah kiraLuas(jejari) dan memanggilnya', 'menyalin rumus 6 kali', 'menulis rumus dalam komen', 'membuang pengiraan'], '', 1]
]],
['Pangkalan Data Hubungan', [
  'Model hubungan: data dalam **jadual (hubungan)**; baris = **rekod/tupel**; lajur = **atribut/medan**.',
  '**Kunci primer**: unik & tidak null. **Kunci calon**: boleh jadi kunci primer. **Kunci komposit**: gabungan atribut. **Kunci asing**: rujuk kunci primer jadual lain.',
  '**ERD**: entiti (segi empat tepat), atribut (bujur), hubungan (berlian); kardinaliti **1:1, 1:M, M:N**.',
  '**Normalisasi**: mengurangkan **lewahan** dan anomali (sisipan, kemas kini, penghapusan). **1NF** (nilai atomik), **2NF** (tiada kebergantungan separa), **3NF** (tiada kebergantungan transitif).',
  'Hubungan M:N dipecahkan menggunakan jadual penghubung.',
  '💡 Lewahan data menyebabkan maklumat bercanggah apabila dikemas kini di satu tempat sahaja.'
], [
  ['Atribut yang merujuk kunci primer jadual lain dipanggil', ['kunci asing', 'kunci calon', 'kunci komposit', 'indeks'], ''],
  ['Tujuan utama normalisasi ialah', ['mengurangkan lewahan data', 'menambah jadual tanpa sebab', 'memadam semua rekod', 'menyulitkan data'], ''],
  ['Seorang guru mengajar banyak kelas ialah hubungan', ['1:M', '1:1', 'M:N', '0:0'], ''],
  ['Baris dalam jadual hubungan dipanggil', ['tupel/rekod', 'atribut', 'domain', 'skema'], ''],
  ['Pelajar boleh mendaftar banyak kelab dan kelab mempunyai banyak pelajar. Reka bentuk terbaik ialah', ['jadual penghubung PENDAFTARAN dengan kunci asing kedua-dua jadual', 'satu jadual sahaja dengan lajur berulang', 'tiada kunci', 'menyimpan nama kelab dalam satu sel dipisah koma'], '', 1],
  ['Alamat pelanggan disimpan dalam setiap rekod pesanan. Apabila pelanggan berpindah, sebahagian rekod tidak dikemas kini. Ini contoh', ['anomali kemas kini akibat lewahan', 'normalisasi', 'kunci primer', 'ERD'], '', 1]
]],
['Interaksi Manusia dan Komputer', [
  '**HCI**: kajian reka bentuk antara muka yang mudah dan selamat digunakan.',
  'Jenis antara muka: baris arahan (CLI), grafik (GUI), sentuh, suara, gerak isyarat.',
  'Prinsip reka bentuk: **konsisten**, **maklum balas**, **mudah dipelajari**, **pencegahan & pemulihan ralat**, **kebolehcapaian**, **kurangkan beban ingatan**.',
  'Proses reka bentuk interaksi: kenal pasti keperluan → reka bentuk alternatif → prototaip (lakaran low-fidelity → interaktif high-fidelity) → nilai bersama pengguna.',
  'Penilaian kebolehgunaan: keberkesanan, kecekapan, kepuasan.',
  '💡 Butang "Undo" ialah contoh pemulihan ralat.'
], [
  ['Prinsip HCI yang memastikan sistem memberi respons kepada tindakan pengguna ialah', ['maklum balas', 'lewahan', 'normalisasi', 'pengekodan'], ''],
  ['GUI bermaksud', ['antara muka pengguna grafik', 'bahasa pengaturcaraan', 'pangkalan data', 'perkakasan'], ''],
  ['Prototaip kertas dan lakaran ialah prototaip', ['low-fidelity', 'high-fidelity', 'akhir', 'komersial'], ''],
  ['Butang "Undo" menyokong prinsip', ['pemulihan ralat', 'konsistensi warna', 'estetika', 'kelajuan'], ''],
  ['Aplikasi meletakkan butang "Simpan" di lokasi berbeza pada setiap skrin dan pengguna keliru. Prinsip yang dilanggar ialah', ['konsistensi', 'maklum balas', 'kebolehcapaian', 'kecekapan'], '', 1],
  ['Pengguna buta warna tidak dapat membezakan mesej ralat merah dan hijau. Penambahbaikan terbaik ialah', ['tambah ikon dan teks selain warna', 'gunakan warna lebih terang', 'buang mesej', 'tambah bunyi sahaja'], '', 1]
]]
]);
GT.more(4, 'sk', {
0: [{d: 'flow', cap: 'Kitaran hayat pembangunan sistem (SDLC)', items: ['Analisis', 'Reka bentuk', 'Pelaksanaan (kod)', 'Pengujian', 'Penyelenggaraan']}],
1: [{d: 'table', cap: 'Keutamaan operator (tinggi → rendah)', h: ['Tahap', 'Operator'], r: [['1', '( )'], ['2', '**'], ['3', '* / // %'], ['4', '+ −'], ['5', '== != < > <= >='], ['6', 'not'], ['7', 'and'], ['8', 'or']]}],
2: [{d: 'flow', v: 1, cap: 'Struktur kawalan pilihan bersarang (gred)', items: [['markah ≥ 80?', 'A'], ['markah ≥ 60?', 'B'], ['markah ≥ 40?', 'C'], ['lain', 'D']]}],
4: [{d: 'table', cap: 'Jadual MURID (kunci primer: ID)', h: ['ID', 'Nama', 'KodKelas (kunci asing)'], r: [['101', 'Aiman', 'K4A'], ['102', 'Bella', 'K4B']]}, {d: 'table', cap: 'Jadual KELAS', h: ['KodKelas (kunci primer)', 'Guru'], r: [['K4A', 'Pn. Siti'], ['K4B', 'En. Raj']]}],
5: [{d: 'icons', cap: 'Prinsip reka bentuk antara muka', items: [['🔁', 'Konsisten'], ['👁️', 'Kebolehlihatan'], ['💬', 'Maklum balas'], ['↩️', 'Boleh buat asal'], ['♿', 'Kebolehcapaian']]}],
add: [
  ['Algoritma Isihan dan Carian dalam Python', [
    {d: 'box', t: 'Isihan buih (bubble sort)', b: ['for i in range(len(a) - 1):', '    for j in range(len(a) - 1 - i):', '        if a[j] > a[j + 1]:', '            a[j], a[j + 1] = a[j + 1], a[j]']},
    {d: 'table', cap: 'Surih isihan buih [5, 3, 8, 1]', h: ['Laluan', 'Senarai'], r: [['Mula', '5, 3, 8, 1'], ['1', '3, 5, 1, 8'], ['2', '3, 1, 5, 8'], ['3', '1, 3, 5, 8']]},
    {d: 'box', t: 'Carian perduaan', b: ['rendah, tinggi = 0, len(a) - 1', 'while rendah <= tinggi:', '    tengah = (rendah + tinggi) // 2', '    if a[tengah] == x: return tengah', '    elif a[tengah] < x: rendah = tengah + 1', '    else: tinggi = tengah - 1']},
    {d: 'line', cap: 'Pertumbuhan bilangan langkah', xl: 'n (saiz data)', yl: 'Langkah', xr: [0, 64], yr: [0, 70], series: [{n: 'Linear (n)', p: [[0, 0], [16, 16], [32, 32], [64, 64]]}, {n: 'Perduaan (log₂ n)', p: [[1, 0], [16, 4], [32, 5], [64, 6]]}]},
    '💡 Carian perduaan jauh lebih pantas untuk data besar, tetapi data mesti diisih.'
  ], [
    ['Isihan buih membandingkan', ['pasangan unsur bersebelahan', 'unsur pertama dan terakhir sahaja', 'unsur rawak', 'unsur tengah'], ''],
    ['Selepas laluan pertama isihan buih menaik, unsur terbesar berada di', ['hujung senarai', 'awal senarai', 'tengah', 'tidak berubah'], ''],
    ['Carian perduaan memerlukan senarai yang', ['diisih', 'pendek sahaja', 'tidak diisih', 'kosong'], ''],
    ['(0 + 9) // 2 bersamaan', ['4', '4.5', '5', '9'], ''],
    ['Bilangan maksimum langkah carian perduaan untuk 64 data ialah lebih kurang', ['6 hingga 7', '64', '32', '1'], 'log₂ 64 = 6.', 1],
    ['Senarai [2, 4, 6, 8, 10]: carian perduaan untuk 8 akan memeriksa unsur', ['6 kemudian 8', '2, 4, 6, 8', '10 kemudian 8', '8 sahaja'], 'tengah = indeks 2 (6), kemudian indeks 3 (8).', 1]
  ]]
]
});
GT.more(4, 'sk', {add: [
  ['Pengenalan Pengaturcaraan Berorientasikan Objek', [
    '**Kelas** ialah pelan tindakan (blueprint); **objek** ialah contoh (instance) kelas.',
    {d: 'box', t: 'Contoh kelas Python', b: ['class Murid:', '    def __init__(self, nama, markah):', '        self.nama = nama', '        self.markah = markah', '    def lulus(self):', '        return self.markah >= 40', 'm = Murid("Aina", 75); print(m.lulus())  # True']},
    {d: 'table', cap: 'Konsep OOP', h: ['Konsep', 'Maksud'], r: [['Atribut', 'data objek (nama, markah)'], ['Kaedah (method)', 'fungsi dalam kelas'], ['Pengkapsulan', 'menyembunyikan data dalaman'], ['Pewarisan', 'kelas anak mewarisi kelas induk'], ['Polimorfisme', 'kaedah sama, tingkah laku berbeza']]},
    {d: 'flow', v: 1, cap: 'Pewarisan', items: [['Kenderaan', 'roda, bergerak()'], ['Kereta', '4 roda'], ['Motosikal', '2 roda']]},
    '💡 OOP memudahkan program besar diselenggara dan kod diguna semula.'
  ], [
    ['Pelan tindakan untuk mencipta objek ialah', ['kelas', 'gelung', 'senarai', 'operator'], ''],
    ['Fungsi yang ditakrifkan dalam kelas dipanggil', ['kaedah', 'atribut', 'pemboleh ubah global', 'modul'], ''],
    ['Kelas anak mewarisi atribut kelas induk melalui', ['pewarisan', 'pengkapsulan', 'gelung', 'rekursi'], ''],
    ['Kaedah __init__ dalam Python digunakan untuk', ['memulakan atribut objek', 'memadam objek', 'mencetak', 'mengisih'], ''],
    ['Menyembunyikan data dalaman objek ialah', ['pengkapsulan', 'pewarisan', 'polimorfisme', 'penyulitan'], ''],
    ['self.nama ialah contoh', ['atribut', 'kaedah', 'kelas', 'gelung'], ''],
    ['m = Murid("Ben", 35). Nilai m.lulus() ialah', ['False', 'True', '35', 'None'], '', 1],
    ['Kelas Kereta dan Motosikal kedua-duanya mempunyai kaedah bunyi() tetapi bunyi berbeza. Konsep ini ialah', ['polimorfisme', 'pengkapsulan', 'gelung', 'tatasusunan'], '', 1],
    ['Kelebihan utama OOP dalam projek besar ialah', ['kod boleh diguna semula dan mudah diselenggara', 'atur cara lebih panjang', 'tiada ralat langsung', 'tidak perlu ujian'], '', 1],
    ['Atribut baki akaun bank sebaiknya dikapsulkan supaya', ['hanya diubah melalui kaedah seperti deposit() dan keluar()', 'sesiapa boleh mengubahnya terus', 'tidak boleh dibaca langsung', 'boleh dipadam'], '', 1]
  ]]
]});
GT.more(4, 'sk', {
0: [{d: 'icons', cap: 'Teknik pemikiran komputasional', items: [['🧩', 'Leraian'], ['🔍', 'Pengecaman corak'], ['🎯', 'Peniskalaan'], ['📋', 'Algoritma']]}],
1: [{d: 'table', cap: 'Saiz jenis data (Java)', h: ['Jenis', 'Saiz', 'Contoh'], r: [['int', '4 bait', '100'], ['double', '8 bait', '3.14'], ['char', '2 bait', "'A'"], ['boolean', '1 bit (logik)', 'true']]}],
2: [{d: 'flow', v: 1, cap: 'Struktur pilihan bersarang', items: ['MULA', ['markah ≥ 80?', 'Ya → A'], ['markah ≥ 60?', 'Ya → B'], ['Tidak', 'C'], 'TAMAT']}],
3: ['## Rajah & data', {d: 'table', cap: 'Tatasusunan', h: ['Indeks', '0', '1', '2', '3'], r: [['markah[ ]', '75', '82', '64', '90']]}, {d: 'box', t: 'Fungsi modular', b: ['def purata(senarai):', '    return sum(senarai) / len(senarai)', 'print(purata([75, 82, 64, 90]))  # 77.75']}, 'Pengaturcaraan modular memecahkan atur cara besar kepada fungsi kecil yang boleh diguna semula.'],
5: [{d: 'table', cap: 'Peranti input interaksi', h: ['Peranti', 'Interaksi'], r: [['Skrin sentuh', 'sentuhan & gerak isyarat'], ['Mikrofon', 'suara'], ['Kamera', 'pengecaman wajah'], ['Sensor gerakan', 'gerakan badan']]}]
});
// Soalan tambahan SPM
GT.more(4, 'sk', {q: {
0: [['Teknik memecahkan masalah besar kepada bahagian kecil ialah', ['leraian', 'peniskalaan', 'pengecaman corak', 'algoritma'], ''],
  ['Pseudokod ialah', ['penerangan algoritma dalam bahasa mudah seperti kod', 'bahasa mesin', 'carta pai', 'perkakasan'], ''],
  ['Simbol carta alir untuk keputusan ialah', ['berlian', 'segi empat tepat', 'bujur', 'segi empat selari'], ''],
  ['Langkah dalam kitaran pembangunan atur cara selepas pengekodan ialah', ['pengujian', 'analisis masalah', 'reka bentuk', 'dokumentasi awal'], ''],
  ['Peniskalaan dalam pemikiran komputasional bermaksud', ['membuang butiran yang tidak penting', 'menambah butiran', 'mengulang kod', 'mengisih data'], '', 1]],
1: [['Jenis data untuk nilai benar atau palsu ialah', ['Boolean', 'integer', 'float', 'string'], ''],
  ['Hasil 17 % 5 ialah', ['2', '3', '3.4', '12'], 'Operator modulus memberi baki.'],
  ['Hasil 17 // 5 dalam Python ialah', ['3', '2', '3.4', '4'], 'Pembahagian integer.'],
  ['Hasil 2 ** 4 ialah', ['16', '8', '6', '24'], ''],
  ['Ungkapan (5 > 3) and (2 > 4) bernilai', ['False', 'True', '5', 'None'], ''],
  ['Pemalar berbeza daripada pemboleh ubah kerana', ['nilainya tidak berubah semasa atur cara berjalan', 'nilainya sentiasa berubah', 'tiada nama', 'hanya untuk teks'], '', 1]],
2: [['Struktur kawalan yang mengulang arahan ialah', ['ulangan', 'jujukan', 'pilihan', 'input'], ''],
  ['Gelung yang menyemak syarat sebelum melaksana ialah', ['while', 'do-while', 'tiada', 'print'], ''],
  ['Berapa kali "Hai" dicetak oleh: for i in range(2, 8): print("Hai")', ['6', '8', '7', '5'], ''],
  ['Struktur if-elif-else sesuai untuk', ['memilih antara beberapa syarat', 'mengulang tanpa henti', 'menyimpan data', 'mengisih'], ''],
  ['Nilai x selepas: x = 1; while x < 20: x = x * 2', ['32', '16', '20', '64'], '1→2→4→8→16→32.', 1]],
3: [['Indeks pertama tatasusunan dalam Python ialah', ['0', '1', '−1', '10'], ''],
  ['Fungsi yang memulangkan nilai menggunakan kata kunci', ['return', 'print', 'input', 'break'], ''],
  ['Parameter ialah', ['pemboleh ubah yang menerima nilai yang dihantar ke fungsi', 'nama fail', 'jenis gelung', 'komen'], ''],
  ['Bagi senarai a = [4, 7, 1, 9], nilai a[2] ialah', ['1', '7', '9', '4'], ''],
  ['Kelebihan pengaturcaraan modular ialah', ['kod lebih mudah diuji dan diguna semula', 'kod lebih panjang', 'lebih banyak ralat', 'tidak boleh dikongsi'], '', 1]],
4: [['Medan unik yang mengenal pasti setiap rekod ialah', ['kunci primer', 'kunci asing', 'medan teks', 'indeks bebas'], ''],
  ['Kunci asing digunakan untuk', ['menghubungkan dua jadual', 'menyulitkan data', 'mengisih data', 'memadam jadual'], ''],
  ['Baris dalam jadual pangkalan data dipanggil', ['rekod', 'medan', 'atribut', 'skema'], ''],
  ['Lajur dalam jadual dipanggil', ['medan', 'rekod', 'kunci', 'pangkalan'], ''],
  ['Kelebihan pangkalan data hubungan berbanding fail rata ialah', ['mengurangkan pengulangan data dan menjaga integriti', 'menambah pengulangan', 'tidak boleh dicari', 'lebih banyak ralat'], '', 1]],
5: [['Antara muka grafik (GUI) menggunakan', ['ikon, tetingkap dan menu', 'arahan teks sahaja', 'kad tebuk', 'kod mesin'], ''],
  ['Prinsip reka bentuk yang memastikan butang sama di semua skrin ialah', ['konsistensi', 'kontras', 'kebolehcapaian', 'maklum balas'], ''],
  ['Mesej "Fail berjaya disimpan" ialah contoh', ['maklum balas', 'ralat', 'input', 'algoritma'], ''],
  ['Ciri kebolehcapaian untuk pengguna cacat penglihatan ialah', ['pembaca skrin dan teks bersaiz besar', 'animasi laju', 'teks kecil', 'warna pudar'], '', 1]],
6: [['Isihan buih membandingkan', ['unsur bersebelahan', 'unsur pertama dan terakhir', 'unsur rawak', 'unsur tengah sahaja'], ''],
  ['Carian perduaan memerlukan data yang', ['telah diisih', 'tidak diisih', 'rawak', 'kosong'], ''],
  ['Untuk 8 unsur, carian linear memerlukan maksimum', ['8 perbandingan', '3 perbandingan', '1 perbandingan', '64 perbandingan'], ''],
  ['Mengapakah carian perduaan lebih pantas untuk data besar?', ['separuh data diabaikan pada setiap langkah', 'menyemak semua unsur', 'tidak perlu data', 'menggunakan rawak'], '', 1]],
7: [['Objek ialah', ['contoh (instance) sesuatu kelas', 'jenis gelung', 'fail', 'operator'], ''],
  ['Pewarisan membolehkan', ['kelas anak menggunakan atribut dan kaedah kelas induk', 'kelas dipadam', 'data disulitkan', 'kod tidak berjalan'], ''],
  ['Kata kunci untuk mentakrifkan kelas dalam Python ialah', ['class', 'def', 'import', 'object'], ''],
  ['Pengkapsulan melindungi data dengan', ['mengawal akses melalui kaedah', 'membuang data', 'menyalin data', 'mencetak data'], '', 1]]
}});
