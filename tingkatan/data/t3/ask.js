GT.add(3, 'ask', [
['Struktur Data dan Fungsi', [
  '**Senarai (list)/tatasusunan**: menyimpan banyak nilai dalam satu pemboleh ubah — `markah = [70, 85, 90]`.',
  'Indeks bermula **0**: `markah[0]` = 70; `len(markah)` = 3.',
  'Operasi: tambah (`append`), buang (`remove`), ubah nilai (`markah[1] = 88`), ulang dengan `for m in markah:`.',
  '**Fungsi**: blok kod boleh guna semula; Python: `def kira_purata(senarai):` … `return jumlah / len(senarai)`.',
  '**Parameter** menerima input; **return** memulangkan output.',
  'Kebaikan fungsi: elak pengulangan kod, mudah diuji dan diselenggara.',
  '💡 Fungsi terbina: len(), max(), min(), sum(), sorted().'
], [
  ['Dalam senarai [10, 20, 30], nilai pada indeks 1 ialah', ['20', '10', '30', '1'], ''],
  ['Kata kunci untuk mentakrif fungsi dalam Python ialah', ['def', 'func', 'function', 'define'], ''],
  ['Kata kunci untuk memulangkan nilai daripada fungsi ialah', ['return', 'print', 'input', 'break'], ''],
  ['len([4, 7, 1, 9]) menghasilkan', ['4', '21', '9', '1'], ''],
  ['Output: x = [3, 5, 2]; x.append(8); print(sum(x))', ['18', '10', '8', '4'], '', 1],
  ['Atur cara mengira purata markah diulang dalam 5 tempat. Penambahbaikan terbaik ialah', ['menulis satu fungsi dan memanggilnya', 'menyalin kod lebih banyak', 'membuang semua pengiraan', 'menulis dalam satu baris panjang'], '', 1]
]],
['Algoritma Carian dan Isihan', [
  '**Carian linear**: semak setiap item dari awal hingga jumpa — sesuai untuk senarai tidak tersusun.',
  '**Carian binari**: hanya untuk senarai **diisih**; bandingkan dengan item tengah, buang separuh setiap langkah — lebih pantas untuk senarai besar.',
  '**Isihan buih (bubble sort)**: bandingkan dua item bersebelahan dan tukar jika salah tertib; ulang sehingga tiada pertukaran.',
  '**Isihan pilihan (selection sort)**: cari item terkecil dan letak di hadapan.',
  'Kecekapan: carian binari maksimum ~log₂n langkah (1000 item → ~10 langkah).',
  '💡 Contoh harian carian binari: mencari perkataan dalam kamus.'
], [
  ['Carian binari hanya boleh dilakukan pada senarai yang', ['telah diisih', 'tidak tersusun', 'kosong', 'mengandungi nombor negatif'], ''],
  ['Carian yang menyemak setiap item satu persatu ialah', ['carian linear', 'carian binari', 'isihan buih', 'isihan pilihan'], ''],
  ['Isihan buih membandingkan', ['dua item bersebelahan', 'item pertama dan terakhir sahaja', 'item secara rawak', 'semua item serentak'], ''],
  ['Selepas satu pusingan isihan buih (menaik) bagi [5, 3, 8, 1], senarai menjadi', ['[3, 5, 1, 8]', '[1, 3, 5, 8]', '[5, 3, 1, 8]', '[3, 1, 5, 8]'], ''],
  ['Untuk mencari nama dalam senarai 1 juta nama tersusun, algoritma paling pantas ialah', ['carian binari', 'carian linear', 'isihan buih', 'meneka'], '', 1],
  ['Dalam carian binari bagi [2, 5, 8, 12, 16, 23, 38] untuk nilai 23, item pertama yang dibandingkan ialah', ['12', '2', '23', '38'], 'Item tengah.', 1]
]],
['Pangkalan Data Asas', [
  'Pangkalan data: koleksi data tersusun — mudah dicari, dikemas kini, dikongsi.',
  '**Jadual**: data disusun dalam baris dan lajur. **Rekod**: satu baris. **Medan**: satu lajur.',
  '**Kunci primer**: medan unik bagi setiap rekod (nombor murid, No. KP).',
  '**Kunci asing**: medan yang merujuk kunci primer jadual lain — menghubungkan jadual.',
  'Jenis data medan: teks, nombor, tarikh, Boolean.',
  '**Pertanyaan (query)**: mencari data mengikut kriteria (contoh murid kelas 3A dengan markah > 80).',
  'Perisian: Microsoft Access, LibreOffice Base, MySQL.',
  '💡 Nama bukan kunci primer yang baik kerana boleh berulang.'
], [
  ['Dalam pangkalan data, satu baris dipanggil', ['rekod', 'medan', 'jadual', 'kunci'], ''],
  ['Medan yang mengenal pasti setiap rekod secara unik ialah', ['kunci primer', 'kunci asing', 'medan nama', 'pertanyaan'], ''],
  ['Satu lajur dalam jadual dipanggil', ['medan', 'rekod', 'fail', 'pertanyaan'], ''],
  ['Arahan untuk mencari data mengikut syarat dipanggil', ['pertanyaan (query)', 'kunci', 'jadual', 'borang kosong'], ''],
  ['Medan paling sesuai sebagai kunci primer bagi jadual MURID ialah', ['Nombor Daftar Murid', 'Nama Murid', 'Kelas', 'Jantina'], '', 1],
  ['Jadual PINJAMAN mempunyai medan No_Murid yang merujuk jadual MURID. No_Murid dalam PINJAMAN ialah', ['kunci asing', 'kunci primer', 'medan kosong', 'rekod'], '', 1]
]],
['Etika dan Keselamatan Pengkomputeran', [
  'Ancaman: **virus**, **worm**, **trojan**, **ransomware**, **spyware**, **pancingan data (phishing)**, **penggodaman**.',
  'Langkah: antivirus dikemas kini, **tembok api (firewall)**, kata laluan kukuh, pengesahan dua faktor (2FA), **sandaran data**.',
  '**Penyulitan (enkripsi)**: menukar data kepada bentuk tidak boleh dibaca tanpa kunci.',
  'Hak cipta perisian: elak perisian cetak rompak; gunakan perisian sumber terbuka yang sah.',
  'Undang-undang: **Akta Jenayah Komputer 1997**, Akta Hak Cipta 1987, Akta Perlindungan Data Peribadi 2010.',
  '💡 Ransomware mengunci fail dan menuntut wang tebusan — sandaran data ialah pertahanan terbaik.'
], [
  ['E-mel palsu yang memperdaya pengguna memberi kata laluan ialah', ['phishing', 'firewall', 'backup', 'antivirus'], ''],
  ['Penghalang capaian tanpa kebenaran ke rangkaian ialah', ['tembok api', 'pelayar web', 'pemacu', 'enjin carian'], ''],
  ['Akta berkaitan jenayah komputer di Malaysia ialah', ['Akta Jenayah Komputer 1997', 'Akta Pendidikan 1996', 'Akta Pengangkutan Jalan', 'Akta Kerja 1955'], ''],
  ['Menyalin data penting ke storan lain dipanggil', ['sandaran (backup)', 'format', 'penggodaman', 'pemampatan'], ''],
  ['Fail komputer sekolah dikunci dan penggodam meminta bayaran. Ini serangan', ['ransomware', 'phishing', 'spam', 'cookies'], '', 1],
  ['Langkah paling berkesan mencegah akaun digodam walaupun kata laluan bocor ialah', ['mengaktifkan pengesahan dua faktor (2FA)', 'menggunakan kata laluan pendek', 'berkongsi kata laluan', 'mematikan antivirus'], '', 1]
]]
]);
GT.more(3, 'ask', {
0: [{d: 'box', t: 'Senarai (list) Python', b: ['markah = [70, 85, 60]', 'markah[0] → 70', 'markah.append(90)', 'len(markah) → 4']}, {d: 'box', t: 'Fungsi', b: ['def luas(p, l):', '    return p * l', 'print(luas(4, 5))  # 20']}],
1: [{d: 'table', cap: 'Perbandingan algoritma', h: ['Algoritma', 'Cara', 'Syarat'], r: [['Carian linear', 'semak satu demi satu', 'tiada'], ['Carian perduaan', 'bahagi dua berulang', 'data mesti diisih'], ['Isihan buih', 'tukar pasangan bersebelahan', '—'], ['Isihan pilihan', 'pilih terkecil, letak di depan', '—']]}, {d: 'bar', cap: 'Bilangan perbandingan maksimum untuk 1000 data', unit: 'perbandingan', data: [['Carian linear', 1000], ['Carian perduaan', 10]]}],
2: [{d: 'table', cap: 'Contoh jadual pangkalan data MURID', h: ['ID (kunci primer)', 'Nama', 'Kelas', 'Umur'], r: [['M001', 'Aina', '3A', '15'], ['M002', 'Ben', '3B', '15'], ['M003', 'Chandra', '3A', '15']]}, {d: 'box', t: 'SQL asas', b: ['SELECT Nama FROM MURID WHERE Kelas = \'3A\';', '→ Aina, Chandra']}],
add: [
  ['Pengkomputeran Awan dan Data Raya', [
    '**Pengkomputeran awan**: menggunakan sumber pengkomputeran (storan, perisian) melalui Internet.',
    {d: 'table', cap: 'Model perkhidmatan awan', h: ['Model', 'Maksud', 'Contoh'], r: [['SaaS', 'perisian melalui Internet', 'Google Docs, Gmail'], ['PaaS', 'platform pembangunan', 'Google App Engine'], ['IaaS', 'infrastruktur (pelayan, storan)', 'AWS EC2']]},
    {d: 'icons', cap: '3V Data raya', items: [['📦', 'Volume', 'jumlah sangat besar'], ['⚡', 'Velocity', 'dijana pantas'], ['🧩', 'Variety', 'pelbagai jenis']]},
    {d: 'bar', cap: 'Anggaran data dunia dijana (zetabait)', unit: 'ZB', data: [['2015', 15], ['2018', 33], ['2020', 64], ['2025', 180]]},
    'Kelebihan awan: capai di mana-mana, kongsi mudah, sandaran automatik. Kelemahan: perlu Internet, isu privasi.',
    '💡 1 zetabait = 1 bilion terabait.'
  ], [
    ['Google Docs ialah contoh', ['SaaS', 'IaaS', 'PaaS', 'perkakasan'], ''],
    ['Antara 3V data raya ialah', ['Volume', 'Virus', 'Visual', 'Voltan'], ''],
    ['Kelemahan pengkomputeran awan ialah', ['memerlukan sambungan Internet', 'tidak boleh dikongsi', 'tiada storan', 'hanya untuk satu komputer'], ''],
    ['Carian perduaan memerlukan data', ['diisih', 'rawak', 'berulang', 'kosong'], ''],
    ['Sekolah mahu murid menyiapkan tugasan bersama dari rumah. Penyelesaian terbaik ialah', ['dokumen awan yang dikongsi', 'pemacu pena', 'cetakan kertas', 'CD-ROM'], '', 1],
    ['Berapakah perbandingan maksimum carian perduaan untuk 1024 data?', ['10', '1024', '512', '100'], '2¹⁰ = 1024.', 1]
  ]]
]
});
GT.more(3, 'ask', {add: [
  ['Pembangunan Aplikasi Mudah Alih', [
    'Aplikasi mudah alih boleh dibina menggunakan platform blok seperti **MIT App Inventor** atau **Thunkable**.',
    {d: 'venn', cap: 'Bahagian App Inventor', a: 'Designer', b: 'Blocks', ao: 'butang, label, imej, susun atur', ab: 'Aplikasi lengkap', bo: 'logik, acara, pemboleh ubah'},
    {d: 'table', cap: 'Komponen biasa', h: ['Komponen', 'Fungsi'], r: [['Button', 'pengguna menekan'], ['Label', 'paparkan teks'], ['TextBox', 'input teks'], ['Image', 'paparkan gambar'], ['TinyDB', 'simpan data dalam peranti']]},
    {d: 'box', t: 'Pengaturcaraan berasaskan acara', b: ['when Button1.Click', '  set Label1.Text to (TextBox1.Text × 2)', 'Acara (event) mencetuskan tindakan']},
    {d: 'flow', cap: 'Kitaran pembangunan aplikasi', items: ['Kenal pasti masalah', 'Reka antara muka', 'Kod blok', 'Uji pada telefon', 'Maklum balas pengguna', 'Tambah baik']},
    '💡 Reka antara muka yang mudah: butang besar, teks jelas, warna kontras.'
  ], [
    ['Bahagian App Inventor untuk menyusun butang dan label ialah', ['Designer', 'Blocks', 'Emulator', 'Database'], ''],
    ['Komponen untuk pengguna menaip teks ialah', ['TextBox', 'Label', 'Image', 'Button'], ''],
    ['Pengaturcaraan berasaskan acara bermaksud', ['kod dijalankan apabila sesuatu acara berlaku', 'kod tidak pernah berjalan', 'kod berjalan sekali sahaja', 'kod berjalan rawak'], ''],
    ['Komponen untuk menyimpan data dalam peranti ialah', ['TinyDB', 'Label', 'Button', 'Canvas'], ''],
    ['Label digunakan untuk', ['memaparkan teks', 'menerima input', 'menyimpan data', 'mengambil gambar'], ''],
    ['Langkah selepas mengekod blok ialah', ['menguji pada telefon', 'menjual aplikasi', 'memadam projek', 'menukar komputer'], ''],
    ['Pengguna input 7 dan kod "set Label1.Text to TextBox1.Text × 2". Paparan ialah', ['14', '7', '72', '9'], '', 1],
    ['Aplikasi kuiz kehilangan markah apabila ditutup. Penyelesaian terbaik ialah', ['simpan markah menggunakan TinyDB', 'tambah butang', 'tukar warna', 'kurangkan soalan'], '', 1],
    ['Warga emas sukar menggunakan aplikasi. Penambahbaikan terbaik ialah', ['membesarkan butang dan teks', 'menambah animasi laju', 'menggunakan fon kecil', 'menyembunyikan menu'], '', 1],
    ['Maklum balas pengguna penting kerana', ['membantu mengenal pasti masalah dan menambah baik aplikasi', 'tidak berguna', 'melambatkan projek', 'menambah kos sahaja'], '', 1]
  ]]
]});
GT.more(3, 'ask', {
3: ['## Rajah & data',
  {d: 'table', cap: 'Undang-undang siber Malaysia', h: ['Akta', 'Kesalahan'], r: [['Akta Jenayah Komputer 1997', 'capaian tanpa izin, menggodam'], ['Akta Komunikasi & Multimedia 1998', 'kandungan jelik, ancaman dalam talian'], ['Akta Perlindungan Data Peribadi 2010', 'salah guna data peribadi'], ['Akta Hak Cipta 1987', 'cetak rompak perisian']]},
  {d: 'icons', cap: 'Ancaman keselamatan', items: [['🦠', 'Virus'], ['🎣', 'Pancingan data'], ['🔒', 'Ransomware'], ['🕵️', 'Perisian intip']]},
  {d: 'flow', cap: 'Langkah keselamatan', items: ['Kata laluan kuat', 'Pengesahan 2 faktor', 'Kemas kini perisian', 'Antivirus', 'Sandaran data']},
  'Etika: hormati privasi, jangan muat turun bahan cetak rompak, beri kredit kepada pencipta.']
});
