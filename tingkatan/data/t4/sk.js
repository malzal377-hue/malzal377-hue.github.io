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
