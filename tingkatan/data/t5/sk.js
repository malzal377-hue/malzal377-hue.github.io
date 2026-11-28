GT.add(5, 'sk', [
['Seni Bina Komputer', [
  '**CPU**: **Unit Kawalan (CU)** — mengawal aliran arahan; **ALU** — operasi aritmetik & logik; **daftar** — storan sementara pantas (PC, MAR, MDR, IR, akumulator).',
  '**Kitar capai–nyahkod–laksana**: capai arahan dari memori → nyahkod → laksana → simpan hasil.',
  'Bas sistem: **bas alamat** (sehala), **bas data** (dua hala), **bas kawalan**.',
  'Memori: cache (paling pantas) > RAM > storan sekunder.',
  'Penterjemah: **penghimpun** (bahasa himpunan → mesin), **pengkompil** (seluruh atur cara sekali gus → fail boleh laksana), **pentafsir** (baris demi baris).',
  'Bahasa aras rendah (mesin, himpunan) vs aras tinggi (Java, Python).',
  '💡 Kelajuan CPU diukur dalam GHz (bilion kitar sesaat).'
], [
  ['Unit dalam CPU yang melaksanakan operasi aritmetik dan logik ialah', ['ALU', 'CU', 'RAM', 'ROM'], ''],
  ['Kitar pemprosesan arahan oleh CPU ialah', ['capai–nyahkod–laksana', 'input–proses–output', 'simpan–padam–ulang', 'kod–uji–lancar'], ''],
  ['Penterjemah yang menterjemah keseluruhan atur cara sekali gus ialah', ['pengkompil', 'pentafsir', 'penghimpun', 'penyunting'], ''],
  ['Bas yang membawa data dua hala ialah', ['bas data', 'bas alamat', 'bas kawalan', 'bas kuasa'], ''],
  ['Pembangun perisian ingin mengesan ralat baris demi baris semasa menguji. Penterjemah paling sesuai ialah', ['pentafsir', 'pengkompil', 'penghimpun', 'pemampat'], '', 1],
  ['Memori cache meningkatkan prestasi CPU kerana', ['menyimpan data kerap digunakan dengan akses lebih pantas daripada RAM', 'lebih besar daripada cakera keras', 'tidak meruap', 'lebih murah'], '', 1]
]],
['Get Logik dan Litar', [
  '**AND**: output 1 jika semua input 1. **OR**: 1 jika sekurang-kurangnya satu input 1. **NOT**: menyongsangkan.',
  '**NAND** = NOT(AND); **NOR** = NOT(OR); **XOR**: 1 jika input berbeza.',
  'Jadual kebenaran: 2ⁿ baris bagi n input.',
  'Ungkapan Boolean: Q = A · B (AND), A + B (OR), Ā (NOT).',
  'Litar gabungan: contoh penggera pintu (pintu terbuka AND sistem aktif).',
  'Get NAND & NOR dikenali sebagai **get universal** — boleh membina get lain.',
  '💡 Penambah separuh (half adder): Hasil tambah = A XOR B; Bawa = A AND B.'
], [
  ['Get AND menghasilkan output 1 apabila', ['semua input 1', 'salah satu input 1', 'semua input 0', 'input berbeza'], ''],
  ['Get yang output 1 hanya apabila input berbeza ialah', ['XOR', 'AND', 'NOR', 'NAND'], ''],
  ['Jika A = 1 dan B = 1, output NAND ialah', ['0', '1', '2', 'tidak tertakrif'], ''],
  ['Bilangan baris jadual kebenaran bagi 3 input ialah', ['8', '6', '3', '9'], ''],
  ['Penggera berbunyi jika (pintu terbuka) DAN (penggera diaktifkan). Get yang sesuai ialah', ['AND', 'OR', 'NOT', 'XOR'], '', 1],
  ['Dalam penambah separuh, jika A = 1 dan B = 1, output Hasil tambah dan Bawa ialah', ['0 dan 1', '1 dan 0', '1 dan 1', '0 dan 0'], '', 1]
]],
['Etika dan Undang-undang Pengkomputeran', [
  'Isu etika: privasi data, harta intelek, plagiarisme, berita palsu, buli siber, AI & bias.',
  'Jenayah siber: penggodaman, penipuan dalam talian, pancingan data, kecurian identiti, penyebaran malware.',
  'Undang-undang: **Akta Jenayah Komputer 1997**, **Akta Perlindungan Data Peribadi 2010**, **Akta Komunikasi dan Multimedia 1998**, **Akta Hak Cipta 1987**, Akta Tandatangan Digital 1997.',
  '**Kriptografi**: penyulitan simetri (kunci sama) & asimetri (kunci awam & persendirian); contoh sifir Caesar.',
  'Kesan teknologi: automasi pekerjaan, jurang digital, kesihatan (postur, ketagihan).',
  '💡 HTTPS menyulitkan data antara pelayar dan pelayan.'
], [
  ['Akta yang melindungi data peribadi ialah', ['Akta Perlindungan Data Peribadi 2010', 'Akta Pendidikan 1996', 'Akta Kerja 1955', 'Akta Hasutan 1948'], ''],
  ['Proses menukar data kepada bentuk tidak boleh dibaca tanpa kunci ialah', ['penyulitan', 'pemampatan', 'pengindeksan', 'penyahpepijatan'], ''],
  ['Penyulitan menggunakan kunci awam dan persendirian ialah', ['asimetri', 'simetri', 'Caesar', 'binari'], ''],
  ['Sifir Caesar dengan anjakan 3 menukar "A" kepada', ['D', 'C', 'B', 'Z'], ''],
  ['Syarikat menjual data pelanggan kepada pihak ketiga tanpa izin. Ini melanggar', ['Akta Perlindungan Data Peribadi 2010', 'Akta Hak Cipta', 'Akta Kerja', 'Akta Jalan'], '', 1],
  ['Jurang digital antara bandar dan luar bandar boleh dikurangkan dengan', ['memperluas capaian Internet berkelajuan tinggi ke luar bandar', 'menghadkan Internet di bandar', 'mengharamkan gajet', 'menutup sekolah'], '', 1]
]],
['Pangkalan Data Lanjutan (SQL)', [
  '**SQL**: bahasa untuk mencipta dan memanipulasi pangkalan data.',
  'DDL: **CREATE TABLE**, ALTER, DROP. DML: **SELECT**, **INSERT INTO**, **UPDATE … SET**, **DELETE FROM**.',
  'SELECT nama, markah FROM murid **WHERE** markah >= 80 **ORDER BY** markah **DESC**;',
  'Fungsi agregat: **COUNT**, **SUM**, **AVG**, **MAX**, **MIN**; **GROUP BY** untuk kumpulan.',
  'Operator: AND, OR, NOT, LIKE (\'A%\'), BETWEEN, IN.',
  '**JOIN**: gabung jadual menggunakan kunci asing.',
  '💡 DELETE tanpa WHERE akan memadam SEMUA rekod — berhati-hati!'
], [
  ['Perintah SQL untuk memaparkan data ialah', ['SELECT', 'INSERT', 'DELETE', 'UPDATE'], ''],
  ['Perintah SQL untuk menambah rekod baharu ialah', ['INSERT', 'SELECT', 'ALTER', 'DROP'], ''],
  ['Klausa SQL untuk menapis rekod ialah', ['WHERE', 'ORDER BY', 'FROM', 'COUNT'], ''],
  ['Fungsi SQL untuk mengira purata ialah', ['AVG', 'SUM', 'MAX', 'COUNT'], ''],
  ['Pertanyaan untuk memaparkan nama murid yang bermula dengan huruf "A" ialah', ["SELECT nama FROM murid WHERE nama LIKE 'A%'", "SELECT nama FROM murid WHERE nama = 'A'", "SELECT A FROM murid", "DELETE nama FROM murid WHERE 'A'"], '', 1],
  ['Pentadbir menjalankan "DELETE FROM murid;" tanpa WHERE. Akibatnya ialah', ['semua rekod dalam jadual murid dipadam', 'tiada rekod dipadam', 'jadual dicipta', 'satu rekod dipadam'], '', 1]
]],
['Pengaturcaraan Berasaskan Web', [
  '**HTML**: struktur (tag, atribut, borang <form>, <input>). **CSS**: gaya (pemilih, sifat, model kotak). **JavaScript**: interaktiviti sisi klien (DOM, peristiwa, pengesahan borang).',
  '**Skrip sisi klien** (JavaScript — dalam pelayar) vs **sisi pelayan** (PHP, Node.js — di pelayan, akses pangkalan data).',
  'Borang: method **GET** (data dalam URL — carian) dan **POST** (data dalam badan permintaan — log masuk).',
  'Laman web dinamik: PHP + MySQL — sambung, pertanyaan, papar hasil.',
  'Reka bentuk responsif (media query), kebolehcapaian, keselamatan (pengesahan input, elak SQL injection).',
  '💡 Jangan gunakan GET untuk kata laluan kerana kelihatan dalam URL.'
], [
  ['Bahasa yang menambah interaktiviti di sisi klien ialah', ['JavaScript', 'SQL', 'PHP', 'HTML'], ''],
  ['PHP ialah contoh skrip', ['sisi pelayan', 'sisi klien', 'bahasa mesin', 'bahasa himpunan'], ''],
  ['Kaedah borang yang menghantar data dalam badan permintaan ialah', ['POST', 'GET', 'PUT', 'LINK'], ''],
  ['CSS media query digunakan untuk', ['reka bentuk responsif', 'menyambung pangkalan data', 'menyulitkan kata laluan', 'mengira purata'], ''],
  ['Borang log masuk menggunakan GET menyebabkan kata laluan kelihatan dalam URL. Pembetulan ialah', ['tukar kepada POST dan gunakan HTTPS', 'tukar warna butang', 'buang borang', 'guna GET dua kali'], '', 1],
  ['Penggodam memasukkan kod SQL dalam medan input untuk mencuri data. Langkah pencegahan terbaik ialah', ['mengesahkan input dan menggunakan pertanyaan berparameter', 'membesarkan medan input', 'menggunakan CSS', 'membuang pangkalan data'], '', 1]
]]
]);
