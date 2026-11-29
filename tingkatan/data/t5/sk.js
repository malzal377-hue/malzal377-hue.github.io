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
GT.more(5, 'sk', {
0: [{d: 'flow', cap: 'Kitar mesin (fetch–decode–execute)', items: ['Ambil arahan dari ingatan', 'Nyahkod (unit kawalan)', 'Laksana (ALU)', 'Simpan hasil']}, {d: 'table', cap: 'Hierarki ingatan', h: ['Ingatan', 'Kelajuan', 'Kapasiti'], r: [['Daftar', 'paling laju', 'paling kecil'], ['Cache', 'sangat laju', 'MB'], ['RAM', 'laju', 'GB'], ['SSD', 'sederhana', 'ratus GB – TB'], ['HDD', 'perlahan', 'TB']]}],
1: [{d: 'table', cap: 'Jadual kebenaran get', h: ['A', 'B', 'AND', 'OR', 'XOR', 'NAND'], r: [['0', '0', '0', '0', '0', '1'], ['0', '1', '0', '1', '1', '1'], ['1', '0', '0', '1', '1', '1'], ['1', '1', '1', '1', '0', '0']]}, {d: 'box', t: 'Ungkapan Boolean', b: ['Q = A·B + C', 'NOT: Ā', 'De Morgan: (A·B)\' = Ā + B̄']}],
3: [{d: 'box', t: 'SQL lanjutan', b: ['SELECT Kelas, COUNT(*) FROM MURID GROUP BY Kelas;', 'SELECT * FROM MURID ORDER BY Nama ASC;', 'SELECT M.Nama, K.Guru FROM MURID M JOIN KELAS K ON M.KodKelas = K.KodKelas;']}],
4: [{d: 'venn', cap: 'Skrip klien vs pelayan', a: 'Klien', b: 'Pelayan', ao: 'HTML, CSS, JavaScript dalam pelayar', ab: 'Aplikasi web', bo: 'PHP, Python, pangkalan data'}],
add: [
  ['Keselamatan Siber dan Kriptografi', [
    {d: 'table', cap: 'Ancaman siber', h: ['Ancaman', 'Penerangan'], r: [['Perisian hasad (malware)', 'virus, cecacing, kuda Trojan'], ['Ransomware', 'sulitkan fail, minta wang tebusan'], ['Pancingan data', 'e-mel palsu curi maklumat'], ['DDoS', 'banjiri pelayan dengan trafik'], ['Kejuruteraan sosial', 'manipulasi manusia']]},
    {d: 'box', t: 'Sifer Caesar (anjakan 3)', b: ['A → D, B → E, C → F', 'HELLO → KHOOR', 'Nyahsulit: anjak 3 ke belakang']},
    {d: 'venn', cap: 'Kriptografi simetri vs asimetri', a: 'Simetri', b: 'Asimetri', ao: 'Satu kunci, laju (AES)', ab: 'Menyulitkan data', bo: 'Kunci awam + persendirian (RSA)'},
    {d: 'icons', cap: 'Langkah keselamatan', items: [['🔑', 'Pengesahan 2 faktor'], ['🔄', 'Kemas kini perisian'], ['💾', 'Sandaran berkala'], ['🧱', 'Tembok api']]},
    '💡 HTTPS menggunakan gabungan kriptografi asimetri (bertukar kunci) dan simetri (data).'
  ], [
    ['Perisian hasad yang menyulitkan fail dan meminta wang ialah', ['ransomware', 'adware', 'tembok api', 'antivirus'], ''],
    ['Dengan sifer Caesar anjakan 3, "CAT" menjadi', ['FDW', 'DBU', 'ZXQ', 'CAT'], ''],
    ['Kriptografi yang menggunakan kunci awam dan persendirian ialah', ['asimetri', 'simetri', 'Caesar', 'XOR sahaja'], ''],
    ['Pengesahan 2 faktor menambah keselamatan dengan', ['memerlukan bukti kedua selain kata laluan', 'membuang kata laluan', 'mendedahkan kata laluan', 'menukar alamat e-mel'], ''],
    ['Nyahsulit "KHOOR" dengan anjakan 3 menghasilkan', ['HELLO', 'NKRRU', 'HALLO', 'KELLO'], '', 1],
    ['Hospital terkena ransomware tetapi pulih dalam sehari. Langkah yang paling membantu ialah', ['sandaran data berkala di luar talian', 'membayar tebusan', 'menutup komputer selamanya', 'memadam antivirus'], '', 1]
  ]]
]
});
GT.more(5, 'sk', {add: [
  ['Struktur Data: Tindanan dan Baris Gilir', [
    {d: 'venn', cap: 'Tindanan vs baris gilir', a: 'Tindanan (stack)', b: 'Baris gilir (queue)', ao: 'LIFO; push/pop di atas', ab: 'Struktur data linear', bo: 'FIFO; enqueue belakang, dequeue depan'},
    {d: 'table', cap: 'Surih tindanan', h: ['Operasi', 'Kandungan (bawah → atas)'], r: [['push(5)', '5'], ['push(8)', '5, 8'], ['push(2)', '5, 8, 2'], ['pop() → 2', '5, 8'], ['push(7)', '5, 8, 7']]},
    {d: 'box', t: 'Python', b: ['tindanan = []; tindanan.append(5); tindanan.pop()', 'from collections import deque', 'q = deque(); q.append(1); q.popleft()']},
    {d: 'icons', cap: 'Aplikasi', items: [['↩️', 'Butang Undo (tindanan)'], ['🌐', 'Butang Back pelayar (tindanan)'], ['🖨️', 'Baris cetakan (baris gilir)'], ['🎫', 'Sistem nombor giliran (baris gilir)']]},
    '💡 LIFO = Last In First Out; FIFO = First In First Out.'
  ], [
    ['Tindanan beroperasi secara', ['LIFO', 'FIFO', 'rawak', 'isih'], ''],
    ['Baris gilir beroperasi secara', ['FIFO', 'LIFO', 'rawak', 'terbalik'], ''],
    ['Operasi menambah item ke tindanan ialah', ['push', 'pop', 'dequeue', 'sort'], ''],
    ['Butang "Undo" menggunakan konsep', ['tindanan', 'baris gilir', 'graf', 'pokok'], ''],
    ['Baris cetakan pencetak menggunakan konsep', ['baris gilir', 'tindanan', 'rekursi', 'isihan'], ''],
    ['Kaedah Python untuk membuang item depan deque ialah', ['popleft()', 'pop()', 'append()', 'push()'], ''],
    ['Selepas push(1), push(2), push(3), pop(), push(4), item di atas tindanan ialah', ['4', '3', '2', '1'], '', 1],
    ['Baris gilir: enqueue A, B, C; dequeue; enqueue D. Item di hadapan ialah', ['B', 'A', 'C', 'D'], '', 1],
    ['Pelayar web menyimpan halaman dilawati supaya butang Back kembali ke halaman terakhir. Struktur paling sesuai ialah', ['tindanan', 'baris gilir', 'senarai isih', 'jadual cincang'], '', 1],
    ['Sistem nombor giliran di klinik sesuai menggunakan baris gilir kerana', ['pesakit yang datang dahulu dilayan dahulu', 'pesakit terakhir dilayan dahulu', 'rawak', 'mengikut umur sahaja'], '', 1]
  ]]
]});
GT.more(5, 'sk', {
2: ['## Rajah & data', {d: 'table', cap: 'Isu etika', h: ['Isu', 'Contoh'], r: [['Privasi', 'data peribadi dijual'], ['Hak cipta', 'cetak rompak'], ['Plagiarisme', 'menyalin tanpa kredit'], ['Jenayah siber', 'penipuan dalam talian']]}, {d: 'icons', cap: 'Akta berkaitan', items: [['💻', 'Akta Jenayah Komputer 1997'], ['📡', 'Akta Komunikasi & Multimedia 1998'], ['🔐', 'Akta PDP 2010']]}, 'Lesen perisian: proprietari, percuma (freeware), sumber terbuka (open source).'],
3: [{d: 'table', cap: 'Perintah SQL', h: ['Perintah', 'Fungsi'], r: [['SELECT', 'baca data'], ['INSERT', 'tambah rekod'], ['UPDATE', 'kemas kini'], ['DELETE', 'padam'], ['JOIN', 'gabung jadual']]}],
4: [{d: 'flow', cap: 'Permintaan web', items: ['Pelayar hantar HTTP request', 'Pelayan proses (PHP/Python)', 'Pangkalan data', 'HTML dihantar balik', 'Pelayar papar']}]
});
// Soalan tambahan SPM
GT.more(5, 'sk', {q: {
0: [['Unit yang melaksanakan operasi aritmetik dan logik ialah', ['ALU', 'unit kawalan', 'RAM', 'cakera keras'], ''],
  ['Ingatan yang hilang kandungan apabila kuasa dimatikan ialah', ['RAM', 'ROM', 'SSD', 'cakera keras'], ''],
  ['Kitar mesin terdiri daripada', ['ambil, nyahkod, laksana', 'input, output, simpan', 'tambah, tolak, darab', 'buka, tutup, simpan'], ''],
  ['Ingatan cache diletakkan antara CPU dan RAM kerana', ['mempercepat capaian data yang kerap digunakan', 'menyimpan data kekal', 'mengurangkan kelajuan', 'menggantikan cakera keras'], '', 1]],
1: [['Get yang menghasilkan output 1 hanya jika semua input 1 ialah', ['AND', 'OR', 'NOT', 'XOR'], ''],
  ['Get NOT dengan input 1 menghasilkan', ['0', '1', '2', 'tiada'], ''],
  ['Get XOR menghasilkan 1 apabila', ['input berbeza', 'input sama', 'semua input 0', 'semua input 1'], ''],
  ['Get NAND ialah gabungan get', ['AND dan NOT', 'OR dan NOT', 'XOR dan AND', 'OR dan AND'], ''],
  ['Lampu kereta menyala jika pintu dibuka ATAU suis dihidupkan. Get yang sesuai ialah', ['OR', 'AND', 'NOT', 'NAND'], '', 1]],
2: [['Menyalin kerja orang lain tanpa kredit dipanggil', ['plagiarisme', 'parafrasa', 'petikan', 'rujukan'], ''],
  ['Perisian sumber terbuka bermaksud', ['kod sumber boleh dilihat dan diubah suai', 'perisian haram', 'perisian berbayar sahaja', 'perisian tanpa kod'], ''],
  ['Akta yang melindungi data peribadi di Malaysia ialah', ['Akta Perlindungan Data Peribadi 2010', 'Akta Jalan Raya', 'Akta Kanak-kanak', 'Akta Pendidikan'], ''],
  ['Memuat turun filem cetak rompak melanggar', ['Akta Hak Cipta 1987', 'Akta Kastam', 'Akta Imigresen', 'Akta Kerja'], '', 1]],
3: [['Perintah SQL untuk menambah rekod ialah', ['INSERT', 'SELECT', 'DELETE', 'DROP'], ''],
  ['Klausa untuk menapis rekod ialah', ['WHERE', 'FROM', 'ORDER BY', 'GROUP'], ''],
  ['ORDER BY nama DESC mengisih', ['secara menurun', 'secara menaik', 'secara rawak', 'tidak mengisih'], ''],
  ['Fungsi SQL untuk mengira bilangan rekod ialah', ['COUNT()', 'SUM()', 'MAX()', 'LEN()'], ''],
  ['Perintah untuk menggabungkan data dua jadual berdasarkan kunci ialah', ['JOIN', 'UNION ALL sahaja', 'DROP', 'INSERT'], '', 1]],
4: [['Bahasa untuk menggayakan laman web ialah', ['CSS', 'HTML', 'SQL', 'Python'], ''],
  ['Skrip sebelah klien yang dijalankan dalam pelayar ialah', ['JavaScript', 'PHP', 'SQL', 'C'], ''],
  ['Protokol selamat untuk laman web ialah', ['HTTPS', 'HTTP', 'FTP', 'SMTP'], ''],
  ['Kaedah borang HTML yang menghantar data tanpa dipaparkan dalam URL ialah', ['POST', 'GET', 'PUT', 'LINK'], '', 1]],
5: [['Serangan yang menyulitkan fail dan meminta wang tebusan ialah', ['ransomware', 'adware', 'spam', 'cookie'], ''],
  ['Kriptografi asimetri menggunakan', ['kunci awam dan kunci persendirian', 'satu kunci sahaja', 'tiada kunci', 'kata laluan sahaja'], ''],
  ['Pengesahan dua faktor meningkatkan keselamatan kerana', ['memerlukan dua bukti identiti', 'membuang kata laluan', 'mendedahkan data', 'mengurangkan keselamatan'], '', 1]],
6: [['Struktur data LIFO ialah', ['tindanan', 'baris gilir', 'senarai isih', 'graf'], ''],
  ['Operasi membuang item dari tindanan ialah', ['pop', 'push', 'enqueue', 'insert'], ''],
  ['Baris gilir pencetak menggunakan prinsip', ['FIFO', 'LIFO', 'rawak', 'isih'], '', 1]]
}});
