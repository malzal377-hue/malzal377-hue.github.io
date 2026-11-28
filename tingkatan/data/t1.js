/* Tingkatan 1 — nota & soalan. Format soalan: [soalan, [betul, salah, salah, salah], penerangan] */
GT.register(1, {
bm: {
  chapters: [
    ['Golongan Kata', [
      '**Kata nama**: menamakan orang, benda, tempat atau konsep. Jenis: kata nama am (buku), kata nama khas (Kuala Lumpur) dan kata ganti nama (saya, mereka).',
      '**Kata kerja**: menunjukkan perbuatan. Kata kerja **transitif** perlu objek (Ali *membaca* buku); kata kerja **tak transitif** tidak perlu objek (Adik *tidur*).',
      '**Kata adjektif**: menerangkan sifat atau keadaan — warna, ukuran, bentuk, waktu, jarak, cara, perasaan dan pancaindera.',
      '**Kata tugas**: kata hubung (dan, tetapi, kerana), kata sendi nama (di, ke, dari, pada, kepada, daripada), kata seru (wah, aduh), kata tanya (apa, siapa, bila) dan lain-lain.'
    ]],
    ['Kata Sendi Nama', [
      '**di** dan **ke** digunakan di hadapan kata nama tempat dan dieja terpisah: di sekolah, ke pasar.',
      '**pada** digunakan untuk waktu dan manusia: pada hari Isnin, ada pada saya.',
      '**kepada** digunakan untuk manusia/haiwan atau sesuatu yang abstrak: memberi hadiah kepada guru.',
      '**daripada** untuk asal kejadian/bandingan/sumber manusia; **dari** untuk arah, tempat dan waktu: dari Johor, dari pagi.'
    ]],
    ['Imbuhan', [
      'Imbuhan terdiri daripada **awalan** (ber-, me-, di-, ter-), **akhiran** (-an, -kan, -i), **apitan** (ke-...-an, pe-...-an) dan **sisipan** (-el-, -em-, -er-).',
      'Awalan **meN-** berubah mengikut huruf awal kata dasar: mem- (membaca), men- (menulis), meng- (mengambil), meny- (menyapu), menge- (mengecat).',
      'Huruf **k, p, t, s** pada kata dasar akan luluh apabila menerima awalan meN-/peN-: tulis → menulis, sapu → menyapu.',
      'Sisipan contohnya: gertak → **gemertak**, gilang → **gemilang**, tunjuk → **telunjuk**.'
    ]],
    ['Kata Ganda', [
      '**Penggandaan penuh**: seluruh kata diulang — buku-buku, rumah-rumah.',
      '**Penggandaan separa**: sebahagian kata diulang — lelaki, jejari, tetamu.',
      '**Penggandaan berentak**: bunyi diubah — sayur-mayur, gunung-ganang, lauk-pauk.',
      'Elakkan penggandaan berlebihan: "banyak buku-buku" ❌ → "banyak buku" ✅.'
    ]],
    ['Ayat', [
      'Ayat terdiri daripada **subjek** (yang diceritakan) dan **predikat** (cerita tentang subjek).',
      '**Ayat tunggal** mempunyai satu subjek dan satu predikat; **ayat majmuk** terbina daripada dua atau lebih ayat tunggal.',
      'Jenis ayat: **penyata**, **tanya**, **perintah** (suruhan, larangan, silaan, permintaan) dan **seruan**.',
      'Susunan ayat: **biasa** (subjek + predikat) dan **songsang** (predikat + subjek).'
    ]],
    ['Penulisan Karangan', [
      'Jenis karangan: **fakta** (pendapat, kebaikan, cara), **naratif/cerita**, **perbincangan**, dan **berformat** (surat, ucapan, laporan).',
      'Struktur karangan: **pendahuluan**, **isi** (setiap perenggan satu isi + huraian + contoh) dan **penutup**.',
      'Gunakan **penanda wacana** seperti selain itu, di samping itu, oleh itu, kesimpulannya.',
      'Rancang isi dahulu dalam bentuk peta minda sebelum menulis.'
    ]],
    ['Peribahasa', [
      '**Simpulan bahasa**: dua perkataan dengan maksud tersirat — *ringan tulang* (rajin), *buah hati* (kekasih/anak).',
      '**Perumpamaan**: bermula dengan seperti/bagai/bak — *bagai aur dengan tebing* (saling membantu).',
      '**Pepatah**: ungkapan ringkas berirama — *alah bisa tegal biasa*.',
      '**Bidalan**: mengandungi nasihat — *malu bertanya sesat jalan*.'
    ]],
    ['KOMSAS: Puisi Tradisional', [
      '**Pantun** empat kerat: baris 1–2 pembayang, baris 3–4 maksud; rima akhir a-b-a-b.',
      '**Syair**: empat baris serangkap, rima a-a-a-a, semua baris membawa maksud (bercerita/nasihat).',
      '**Gurindam**: dua baris serangkap, rima a-a; baris pertama syarat, baris kedua jawapan/akibat.',
      'Analisis puisi: tema, persoalan, bentuk, gaya bahasa, nilai dan pengajaran.'
    ]],
    ['KOMSAS: Prosa (Cerpen)', [
      '**Tema**: persoalan utama cerita; **persoalan**: isu-isu sampingan.',
      '**Watak**: watak utama dan watak sampingan; **perwatakan**: sifat watak.',
      '**Plot**: permulaan, perkembangan, klimaks, peleraian.',
      '**Latar**: tempat, masa dan masyarakat.'
    ]]
  ],
  quiz: [
    ['Perkataan manakah ialah kata kerja transitif?', ['menendang', 'tidur', 'menangis', 'berlari'], 'Kata kerja transitif memerlukan objek, contohnya menendang bola.'],
    ['Pilih kata sendi nama yang betul: "Hadiah itu diberikan ___ ibu."', ['kepada', 'ke', 'di', 'dari'], '"kepada" digunakan di hadapan manusia.'],
    ['"Dia datang ___ Sabah semalam." Kata sendi nama yang sesuai ialah', ['dari', 'daripada', 'kepada', 'pada'], '"dari" digunakan untuk arah dan tempat.'],
    ['Apakah bentuk kata terbitan bagi "meN- + sapu"?', ['menyapu', 'mensapu', 'mesapu', 'mengsapu'], 'Huruf s luluh dan menjadi meny-.'],
    ['"Gunung-ganang" ialah contoh penggandaan', ['berentak', 'penuh', 'separa', 'majmuk'], 'Bunyi kata diulang dengan perubahan — penggandaan berentak.'],
    ['Simpulan bahasa "ringan tulang" bermaksud', ['rajin bekerja', 'malas', 'kurus', 'mudah marah'], 'Ringan tulang = rajin.'],
    ['Peribahasa "bagai aur dengan tebing" bermaksud', ['saling tolong-menolong', 'sentiasa bergaduh', 'hidup bersendirian', 'tidak sedar diri'], 'Aur dan tebing saling menyokong.'],
    ['Pantun empat kerat mempunyai skema rima akhir', ['a-b-a-b', 'a-a-a-a', 'a-a-b-b', 'a-b-b-a'], 'Rima akhir pantun ialah a-b-a-b.'],
    ['Puisi yang setiap rangkapnya terdiri daripada dua baris ialah', ['gurindam', 'syair', 'pantun', 'seloka'], 'Gurindam: dua baris serangkap, rima a-a.'],
    ['"Jangan buang sampah di sini!" ialah ayat', ['perintah (larangan)', 'tanya', 'penyata', 'seruan'], 'Jangan menunjukkan larangan.'],
    ['Dalam ayat "Adik sedang membaca buku", subjeknya ialah', ['Adik', 'sedang', 'membaca buku', 'buku'], 'Subjek ialah yang diceritakan.'],
    ['Ayat yang mempunyai satu subjek dan satu predikat dipanggil', ['ayat tunggal', 'ayat majmuk', 'ayat songsang', 'ayat pasif'], ''],
    ['Bahagian cerita apabila konflik memuncak dipanggil', ['klimaks', 'peleraian', 'permulaan', 'latar'], 'Klimaks ialah kemuncak konflik.'],
    ['Antara berikut, yang manakah penggunaan kata ganda yang betul?', ['banyak buku', 'banyak buku-buku', 'para guru-guru', 'semua murid-murid'], 'Kata bilangan banyak/para/semua sudah menunjukkan jamak.'],
    ['"Selain itu" dan "oleh itu" dikenali sebagai', ['penanda wacana', 'kata seru', 'kata adjektif', 'simpulan bahasa'], 'Penanda wacana menghubungkan idea dalam karangan.']
  ]
},
bi: {
  chapters: [
    ['Nouns and Pronouns', [
      '**Common nouns** name general things (school, cat); **proper nouns** name specific ones and start with a capital letter (Malaysia, Ali).',
      '**Countable nouns** have plural forms (book → books); **uncountable nouns** do not (water, rice, information).',
      'Irregular plurals: child → children, mouse → mice, tooth → teeth, person → people.',
      '**Pronouns** replace nouns: subject (I, he, they), object (me, him, them), possessive (mine, his, theirs).'
    ]],
    ['Simple Present and Present Continuous', [
      '**Simple present** for habits and facts: She *walks* to school every day. Add -s/-es for he/she/it.',
      '**Present continuous** for actions happening now: They *are playing* football now. (am/is/are + verb-ing)',
      'Signal words: always, usually, every day (simple present); now, at the moment, look! (continuous).',
      'Stative verbs (like, know, believe, want) are rarely used in the continuous form.'
    ]],
    ['Simple Past', [
      'Used for completed actions in the past: I *visited* my grandmother yesterday.',
      'Regular verbs add **-ed** (play → played); irregular verbs change form (go → went, eat → ate, see → saw).',
      'Negative and questions use **did** + base verb: She *did not go*. *Did* you *finish*?',
      'Time markers: yesterday, last week, ago, in 2020.'
    ]],
    ['Adjectives and Adverbs', [
      '**Adjectives** describe nouns: a *tall* tree. Comparative (taller) and superlative (tallest).',
      'Long adjectives use more/most: more beautiful, most beautiful. Irregular: good → better → best; bad → worse → worst.',
      '**Adverbs** describe verbs, often ending in -ly: She sings *beautifully*.',
      'Adverbs of frequency: always, usually, often, sometimes, rarely, never.'
    ]],
    ['Prepositions', [
      'Time: **at** (at 7 o\'clock), **on** (on Monday), **in** (in July, in 2025).',
      'Place: in (inside), on (surface), under, between, beside, opposite.',
      'Movement: into, out of, across, through, towards.',
      'Common phrases: good **at**, interested **in**, afraid **of**, listen **to**.'
    ]],
    ['Reading Skills', [
      '**Skimming**: reading quickly to get the main idea.',
      '**Scanning**: looking quickly for specific information such as names, dates or numbers.',
      'Use context clues to guess the meaning of new words.',
      'Identify the main idea (often in the first sentence) and supporting details.'
    ]],
    ['Writing: Emails and Short Texts', [
      'Informal email: greeting (Hi/Dear + name), opening, body, closing (Best wishes/Love), your name.',
      'Answer every point in the task; use paragraphs.',
      'Use linking words: and, but, because, so, then, finally.',
      'Check spelling, capital letters and punctuation before you finish.'
    ]],
    ['Speaking and Listening', [
      'Introduce yourself: name, age, school, hobbies.',
      'Ask for clarification: "Could you repeat that, please?"',
      'Give opinions: I think…, In my opinion…, I agree/disagree because…',
      'Listen for key words, numbers and names in instructions.'
    ]]
  ],
  quiz: [
    ['Choose the correct sentence.', ['She walks to school every day.', 'She walk to school every day.', 'She walking to school every day.', 'She are walk to school every day.'], 'Third person singular adds -s in the simple present.'],
    ['Look! The children ___ in the rain.', ['are playing', 'play', 'plays', 'played'], '"Look!" signals the present continuous.'],
    ['The plural of "child" is', ['children', 'childs', 'childes', 'childrens'], 'Irregular plural.'],
    ['Which word is an uncountable noun?', ['water', 'apple', 'chair', 'pencil'], 'We cannot count water as one, two, three.'],
    ['Yesterday, we ___ to the museum.', ['went', 'go', 'goes', 'going'], 'Past tense of go is went.'],
    ['Did you ___ your homework?', ['finish', 'finished', 'finishes', 'finishing'], 'Did + base verb.'],
    ['This is the ___ day of my life!', ['best', 'good', 'better', 'goodest'], 'Superlative of good is best.'],
    ['An elephant is ___ than a dog.', ['bigger', 'big', 'biggest', 'more big'], 'Comparative form.'],
    ['The meeting starts ___ 8 o\'clock.', ['at', 'on', 'in', 'by'], 'Use "at" for clock times.'],
    ['My birthday is ___ May.', ['in', 'on', 'at', 'to'], 'Use "in" for months.'],
    ['She speaks English very ___.', ['well', 'good', 'goodly', 'best'], '"Well" is the adverb of good.'],
    ['Reading quickly to find a specific date is called', ['scanning', 'skimming', 'summarising', 'predicting'], 'Scanning = looking for specific information.'],
    ['Which is a possessive pronoun?', ['mine', 'me', 'I', 'myself'], ''],
    ['Choose the correct sentence.', ['He is interested in science.', 'He is interested on science.', 'He is interested at science.', 'He is interested of science.'], 'Interested in.'],
    ['Which is the best closing for an informal email to a friend?', ['Best wishes,', 'Yours faithfully,', 'To whom it may concern,', 'Dear Sir,'], 'Yours faithfully is for formal letters.']
  ]
},
mt: {
  chapters: [
    ['Nombor Nisbah', [
      '**Integer** ialah nombor bulat positif, negatif dan sifar: …, −2, −1, 0, 1, 2, …',
      'Hukum tanda: (+)×(+)=+, (−)×(−)=+, (+)×(−)=−. Sama untuk bahagi.',
      '**Nombor nisbah** boleh ditulis dalam bentuk p/q, dengan p dan q integer dan q ≠ 0.',
      'Tertib operasi: kurungan → darab/bahagi (kiri ke kanan) → tambah/tolak.'
    ]],
    ['Faktor dan Gandaan', [
      '**Faktor** ialah nombor yang membahagi tepat sesuatu nombor. Faktor 12: 1, 2, 3, 4, 6, 12.',
      '**Nombor perdana** hanya ada dua faktor, 1 dan dirinya sendiri: 2, 3, 5, 7, 11, 13… (1 bukan nombor perdana).',
      '**FSTB** (faktor sepunya terbesar) dan **GSTK** (gandaan sepunya terkecil). Contoh: FSTB 12 dan 18 = 6; GSTK 4 dan 6 = 12.',
      'Gunakan pemfaktoran perdana atau kaedah pembahagian berulang untuk mencari FSTB dan GSTK.'
    ]],
    ['Kuasa Dua, Punca Kuasa Dua, Kuasa Tiga dan Punca Kuasa Tiga', [
      '**Kuasa dua**: n² = n × n. Contoh: 7² = 49.',
      '**Punca kuasa dua**: √49 = 7. Kuasa dua sempurna: 1, 4, 9, 16, 25, 36, 49, 64, 81, 100…',
      '**Kuasa tiga**: n³ = n × n × n. Contoh: 4³ = 64; (−3)³ = −27.',
      '**Punca kuasa tiga**: ∛64 = 4; ∛(−8) = −2 (punca kuasa tiga nombor negatif adalah negatif).'
    ]],
    ['Nisbah, Kadar dan Kadaran', [
      '**Nisbah** membandingkan dua kuantiti dalam unit yang sama, contohnya 2 : 3.',
      'Nisbah setara diperoleh dengan mendarab/membahagi kedua-dua sebutan dengan nombor yang sama: 4 : 6 = 2 : 3.',
      '**Kadar** membandingkan dua kuantiti dengan unit berbeza, contohnya 60 km/j.',
      '**Kadaran**: dua nisbah yang sama. Jika a : b = c : d, maka ad = bc.'
    ]],
    ['Ungkapan Algebra', [
      '**Pemboleh ubah** diwakili huruf (x, y) dan nilainya boleh berubah.',
      '**Sebutan serupa** mempunyai pemboleh ubah dan kuasa yang sama: 3x dan 5x.',
      'Hanya sebutan serupa boleh ditambah/ditolak: 3x + 5x − 2y = 8x − 2y.',
      'Darab: 3x × 4y = 12xy; Bahagi: 12xy ÷ 3x = 4y.'
    ]],
    ['Persamaan Linear', [
      'Persamaan linear dalam satu pemboleh ubah: kuasa tertinggi pemboleh ubah ialah 1, contohnya 2x + 3 = 11.',
      'Selesaikan dengan operasi songsang pada kedua-dua belah: 2x = 8 → x = 4.',
      'Persamaan linear dua pemboleh ubah, contohnya x + y = 10, mempunyai banyak penyelesaian.',
      'Persamaan linear serentak boleh diselesaikan dengan kaedah **penggantian** atau **penghapusan**.'
    ]],
    ['Ketaksamaan Linear', [
      'Simbol: > (lebih besar), < (lebih kecil), ≥, ≤.',
      'Jika kedua-dua belah didarab/dibahagi dengan nombor **negatif**, simbol ketaksamaan **berubah arah**.',
      'Contoh: −2x > 6 → x < −3.',
      'Pada garis nombor: bulatan kosong (○) untuk > atau <, bulatan penuh (●) untuk ≥ atau ≤.'
    ]],
    ['Garis dan Sudut', [
      'Sudut tirus < 90°, sudut tegak = 90°, sudut cakah antara 90° dan 180°, sudut refleks antara 180° dan 360°.',
      'Sudut **pelengkap** berjumlah 90°; sudut **penggenap** berjumlah 180°.',
      'Sudut bertentang bucu adalah sama.',
      'Bagi garis selari dengan garis rentas lintang: sudut **sepadan** sama, sudut **selang-seli** sama, sudut **pedalaman** berjumlah 180°.'
    ]],
    ['Poligon Asas', [
      'Poligon ialah bentuk tertutup bersisi lurus: segi tiga (3), sisi empat (4), pentagon (5), heksagon (6).',
      'Hasil tambah sudut pedalaman segi tiga = **180°**; sisi empat = **360°**.',
      'Segi tiga sama sisi: semua sudut 60°; segi tiga sama kaki: dua sudut tapak sama.',
      'Sisi empat khas: segi empat sama, segi empat tepat, rombus, segi empat selari, trapezium, lelayang.'
    ]],
    ['Perimeter dan Luas', [
      '**Perimeter** ialah jumlah panjang sisi sempadan.',
      'Luas segi empat tepat = panjang × lebar; segi tiga = ½ × tapak × tinggi.',
      'Luas segi empat selari = tapak × tinggi; trapezium = ½ × (hasil tambah sisi selari) × tinggi.',
      'Unit luas ialah unit persegi: cm², m².'
    ]],
    ['Pengenalan Set', [
      '**Set** ialah kumpulan objek yang mempunyai ciri sepunya; ahli ditulis dalam kurungan { }.',
      'Simbol ∈ bermaksud "ahli bagi"; n(A) ialah bilangan unsur dalam set A.',
      '**Set kosong** ditulis { } atau ∅. **Set semesta** ξ mengandungi semua unsur yang dibincangkan.',
      '**Subset**: A ⊂ B jika setiap unsur A ialah unsur B. Pelengkap A ditulis A\'.'
    ]],
    ['Pengendalian Data dan Teorem Pythagoras', [
      'Data boleh diwakili dengan carta palang, carta pai, graf garis, plot batang-dan-daun dan histogram.',
      'Dalam carta pai, sudut sektor = (kekerapan ÷ jumlah) × 360°.',
      '**Teorem Pythagoras**: dalam segi tiga bersudut tegak, c² = a² + b², c ialah **hipotenus** (sisi terpanjang, bertentangan sudut tegak).',
      'Contoh tigaan Pythagoras: (3, 4, 5), (5, 12, 13), (6, 8, 10).'
    ]]
  ],
  quiz: [
    ['Hitung (−4) × (−6).', ['24', '−24', '−10', '10'], 'Negatif × negatif = positif.'],
    ['Antara berikut, yang manakah nombor perdana?', ['13', '15', '21', '1'], '13 hanya boleh dibahagi dengan 1 dan 13.'],
    ['FSTB bagi 12 dan 18 ialah', ['6', '3', '36', '12'], 'Faktor sepunya: 1, 2, 3, 6.'],
    ['GSTK bagi 4 dan 6 ialah', ['12', '24', '2', '10'], 'Gandaan 4: 4, 8, 12; gandaan 6: 6, 12.'],
    ['Nilai ∛(−27) ialah', ['−3', '3', '−9', '9'], '(−3)³ = −27.'],
    ['√144 =', ['12', '14', '72', '24'], '12 × 12 = 144.'],
    ['Ringkaskan nisbah 18 : 24.', ['3 : 4', '9 : 12', '2 : 3', '6 : 9'], 'Bahagi dengan 6.'],
    ['Ringkaskan 3x + 5y − x + 2y.', ['2x + 7y', '4x + 7y', '2x + 3y', '9xy'], 'Gabungkan sebutan serupa.'],
    ['Selesaikan 3x − 5 = 16.', ['x = 7', 'x = 3', 'x = 11', 'x = 21'], '3x = 21, x = 7.'],
    ['Selesaikan −2x > 8.', ['x < −4', 'x > −4', 'x > 4', 'x < 4'], 'Bahagi dengan nombor negatif menukar arah simbol.'],
    ['Sudut penggenap bagi 65° ialah', ['115°', '25°', '295°', '35°'], '180° − 65° = 115°.'],
    ['Dua sudut dalam sebuah segi tiga ialah 50° dan 60°. Sudut ketiga ialah', ['70°', '80°', '90°', '60°'], '180° − 110° = 70°.'],
    ['Luas segi tiga dengan tapak 10 cm dan tinggi 6 cm ialah', ['30 cm²', '60 cm²', '16 cm²', '32 cm²'], '½ × 10 × 6.'],
    ['Dalam segi tiga bersudut tegak, dua sisi pendek ialah 6 cm dan 8 cm. Panjang hipotenus ialah', ['10 cm', '14 cm', '12 cm', '9 cm'], '√(36 + 64) = √100.'],
    ['Jika A = {2, 4, 6, 8}, maka n(A) =', ['4', '8', '20', '2'], 'Bilangan unsur dalam set A.']
  ]
},
sn: {
  chapters: [
    ['Pengenalan kepada Penyiasatan Saintifik', [
      'Langkah kaedah saintifik: mengenal pasti masalah → membuat hipotesis → merancang eksperimen → mengawal pemboleh ubah → mengumpul data → mentafsir data → membuat kesimpulan.',
      '**Pemboleh ubah dimanipulasikan** diubah oleh penyiasat; **pemboleh ubah bergerak balas** berubah akibatnya; **pemboleh ubah dimalarkan** dikekalkan sama.',
      'Kuantiti asas & unit S.I.: panjang (meter, m), jisim (kilogram, kg), masa (saat, s), suhu (kelvin, K), arus elektrik (ampere, A).',
      'Simbol bahaya di makmal: mudah terbakar, toksik, mengakis, merengsa, letupan. Patuhi peraturan makmal.'
    ]],
    ['Sel sebagai Unit Asas Hidupan', [
      'Sel ialah unit asas hidupan. Bahagian sel: **membran sel**, **sitoplasma**, **nukleus**, **mitokondria**.',
      'Sel tumbuhan ada **dinding sel**, **kloroplas** dan **vakuol besar** — sel haiwan tiada.',
      'Organisasi: sel → tisu → organ → sistem → organisma.',
      '**Respirasi sel**: glukosa + oksigen → karbon dioksida + air + tenaga. **Fotosintesis**: karbon dioksida + air → glukosa + oksigen (dengan cahaya & klorofil).'
    ]],
    ['Koordinasi dan Gerak Balas', [
      '**Homeostasis** ialah pengekalan persekitaran dalam badan yang stabil, contohnya suhu badan ~37 °C.',
      'Sistem yang terlibat: sistem saraf, sistem endokrin (hormon), sistem perkumuhan (ginjal, kulit, paru-paru).',
      'Apabila panas: berpeluh dan salur darah di kulit mengembang. Apabila sejuk: menggigil dan salur darah mengecut.',
      'Tumbuhan juga mengawal kehilangan air melalui pembukaan dan penutupan stoma.'
    ]],
    ['Pembiakan', [
      '**Pembiakan aseks** melibatkan satu induk (belahan dedua, pertunasan, spora, pembiakan vegetatif); **pembiakan seks** melibatkan gamet jantan dan betina.',
      'Sistem pembiakan lelaki: testis menghasilkan **sperma**. Perempuan: ovari menghasilkan **ovum**.',
      '**Kitar haid** ~28 hari; ovulasi biasanya berlaku sekitar hari ke-14.',
      'Persenyawaan berlaku di **tiub falopio**; zigot menempel pada dinding uterus (penempelan). Pada tumbuhan, debunga dipindahkan ke stigma (pendebungaan).'
    ]],
    ['Jirim', [
      'Jirim ialah sesuatu yang mempunyai **jisim** dan **memenuhi ruang**.',
      'Tiga keadaan jirim: pepejal (zarah rapat, bergetar), cecair (zarah longgar, bergerak bebas), gas (zarah sangat jauh, bergerak rawak dengan laju).',
      'Perubahan keadaan: lebur, didih/sejat, kondensasi, beku, pemejalwapan.',
      '**Ketumpatan** = jisim ÷ isi padu. Objek kurang tumpat daripada air akan terapung.'
    ]],
    ['Jadual Berkala', [
      '**Unsur** ialah bahan yang terdiri daripada satu jenis atom sahaja; **sebatian** terdiri daripada dua atau lebih unsur yang bergabung secara kimia.',
      'Jadual Berkala menyusun unsur mengikut pertambahan nombor proton: logam (kiri), separuh logam, bukan logam (kanan).',
      '**Campuran** boleh dipisahkan secara fizikal: penapisan, penyulingan, kromatografi, penggunaan magnet, penyejatan.',
      'Logam: berkilat, mulur, boleh ditempa, konduktor haba dan elektrik yang baik.'
    ]],
    ['Udara', [
      'Komposisi udara: nitrogen ~78%, oksigen ~21%, gas nadir ~0.97%, karbon dioksida ~0.03%, serta wap air dan habuk.',
      'Pembakaran memerlukan bahan api, oksigen dan haba (segi tiga api).',
      '**Kitar oksigen dan karbon dioksida** dikekalkan oleh respirasi, pembakaran dan fotosintesis.',
      'Pencemaran udara berpunca daripada asap kenderaan, kilang dan pembakaran terbuka; kesannya termasuk jerebu, hujan asid dan kesan rumah hijau.'
    ]],
    ['Cahaya dan Optik', [
      'Cahaya bergerak dalam **garis lurus**; kelajuan cahaya ~3 × 10⁸ m/s.',
      '**Pantulan**: sudut tuju = sudut pantulan. Imej cermin satah adalah tegak, sama saiz, maya dan songsang sisi.',
      '**Pembiasan**: cahaya membengkok apabila melalui medium berbeza ketumpatan, contohnya pensel kelihatan bengkok dalam air.',
      '**Penyebaran** cahaya putih oleh prisma menghasilkan spektrum: merah, jingga, kuning, hijau, biru, indigo, ungu.'
    ]],
    ['Bumi', [
      'Struktur Bumi: **kerak**, **mantel**, **teras luar** (cecair) dan **teras dalam** (pepejal).',
      'Jenis batuan: **igneus** (granit), **enapan** (batu kapur), **metamorfik** (marmar).',
      'Kitar air: sejatan → kondensasi → kerpasan → air larian/resapan.',
      'Bencana geologi: gempa bumi, tsunami, letusan gunung berapi, tanah runtuh.'
    ]]
  ],
  quiz: [
    ['Unit S.I. bagi jisim ialah', ['kilogram', 'gram', 'newton', 'meter'], ''],
    ['Organel yang hanya terdapat dalam sel tumbuhan ialah', ['kloroplas', 'nukleus', 'mitokondria', 'membran sel'], 'Sel haiwan tiada kloroplas.'],
    ['Tertib organisasi sel yang betul ialah', ['sel → tisu → organ → sistem', 'tisu → sel → organ → sistem', 'organ → tisu → sel → sistem', 'sel → organ → tisu → sistem'], ''],
    ['Apakah hasil fotosintesis?', ['glukosa dan oksigen', 'karbon dioksida dan air', 'glukosa dan karbon dioksida', 'oksigen dan air'], ''],
    ['Bahagian manakah tempat persenyawaan berlaku pada manusia?', ['tiub falopio', 'ovari', 'uterus', 'faraj'], ''],
    ['Pertunasan pada yis ialah contoh', ['pembiakan aseks', 'pembiakan seks', 'persenyawaan', 'pendebungaan'], ''],
    ['Zarah dalam keadaan pepejal', ['tersusun rapat dan bergetar di kedudukan tetap', 'bergerak bebas secara rawak', 'sangat berjauhan', 'tidak mempunyai tenaga'], ''],
    ['Proses perubahan gas kepada cecair dipanggil', ['kondensasi', 'penyejatan', 'peleburan', 'pemejalwapan'], ''],
    ['Gas yang paling banyak dalam udara ialah', ['nitrogen', 'oksigen', 'karbon dioksida', 'argon'], 'Nitrogen ~78%.'],
    ['Kaedah terbaik untuk memisahkan pewarna dalam dakwat ialah', ['kromatografi', 'penapisan', 'penggunaan magnet', 'pengayakan'], ''],
    ['Objek dengan jisim 40 g dan isi padu 20 cm³ mempunyai ketumpatan', ['2 g/cm³', '20 g/cm³', '0.5 g/cm³', '60 g/cm³'], '40 ÷ 20 = 2.'],
    ['Imej dalam cermin satah adalah', ['maya, tegak dan sama saiz', 'nyata dan songsang', 'diperbesar', 'diperkecil dan nyata'], ''],
    ['Pensel kelihatan bengkok di dalam segelas air disebabkan oleh', ['pembiasan cahaya', 'pantulan cahaya', 'penyebaran cahaya', 'penyerapan cahaya'], ''],
    ['Lapisan Bumi yang berada dalam keadaan cecair ialah', ['teras luar', 'teras dalam', 'kerak', 'litosfera'], ''],
    ['Marmar ialah contoh batuan', ['metamorfik', 'igneus', 'enapan', 'gunung berapi'], 'Marmar terbentuk daripada batu kapur di bawah haba dan tekanan.']
  ]
},
sj: {
  chapters: [
    ['Mengenali Sejarah', [
      'Sejarah bermaksud peristiwa yang telah berlaku pada masa lalu. Perkataan Arab **"syajaratun"** bermaksud pohon; perkataan Greek **"historia"** bermaksud penyelidikan.',
      'Sumber sejarah: **sumber pertama/primer** (dokumen asal, artifak, catatan saksi) dan **sumber kedua/sekunder** (buku, jurnal).',
      'Kaedah mengkaji sejarah: kaedah lisan, bertulis, arkeologi.',
      'Kepentingan sejarah: memupuk semangat patriotik, menghargai warisan dan mengambil iktibar.'
    ]],
    ['Zaman Air Batu', [
      'Zaman Air Batu ialah zaman apabila sebahagian besar permukaan Bumi dilitupi ais.',
      'Paras laut menurun dan terbentuk **Pentas Sunda** yang menghubungkan Semenanjung, Sumatera, Jawa dan Borneo.',
      'Manusia dan haiwan berhijrah melalui pentas benua tersebut.',
      'Selepas ais mencair, paras laut meningkat dan membentuk Laut China Selatan dan Selat Melaka.'
    ]],
    ['Zaman Prasejarah', [
      'Zaman Prasejarah ialah zaman sebelum manusia mengenal tulisan: **Paleolitik**, **Mesolitik**, **Neolitik** dan **Logam**.',
      'Paleolitik: alat batu kasar, hidup berpindah-randah, memburu dan memungut hasil hutan.',
      'Neolitik: alat batu digilap, mula bercucuk tanam, menternak dan hidup menetap.',
      'Tapak prasejarah di Malaysia: **Kota Tampan** (Perak), **Gua Niah** (Sarawak), **Bukit Tengkorak** (Sabah), **Gua Cha** (Kelantan). **Perak Man** ditemui di Gua Gunung Runtuh, Lenggong.'
    ]],
    ['Tamadun Awal Dunia', [
      'Tamadun ialah pencapaian manusia dalam aspek kebendaan dan kerohanian; ciri-ciri: petempatan kekal, organisasi sosial, sistem tulisan, kepercayaan, pengkhususan pekerjaan.',
      '**Mesopotamia** (Sungai Tigris & Euphrates): tulisan **cuneiform**, Kod Undang-undang Hammurabi, ziggurat.',
      '**Mesir Purba** (Sungai Nil): tulisan **hieroglif**, piramid, kalendar suria.',
      '**Indus** (Mohenjo-Daro & Harappa) dengan perancangan bandar sistematik; **Hwang Ho** (China) dengan tulisan pada tulang ramalan.'
    ]],
    ['Tamadun Yunani dan Rom', [
      '**Yunani**: negara kota (polis) seperti Athens dan Sparta; Athens mengamalkan **demokrasi**.',
      'Tokoh pemikir Yunani: Socrates, Plato, Aristotle; sukan **Olimpik** bermula di Yunani.',
      '**Rom**: sistem republik kemudian empayar; undang-undang **Dua Belas Jadual**.',
      'Seni bina Rom: jalan raya, akuaduk dan Colosseum.'
    ]],
    ['Tamadun India dan China', [
      '**India**: sistem kasta, agama Hindu dan Buddha, karya Ramayana dan Mahabharata.',
      'Dinasti Maurya — Maharaja **Asoka** menyebarkan agama Buddha.',
      '**China**: ajaran **Konfusianisme**, Tembok Besar China, penciptaan kertas, kompas dan serbuk letupan.',
      'Dinasti Qin menyatukan China; Dinasti Han memajukan Jalan Sutera.'
    ]],
    ['Tamadun Islam dan Sumbangannya', [
      'Tamadun Islam bermula di **Mekah dan Madinah** dengan kerasulan Nabi Muhammad SAW.',
      '**Piagam Madinah** ialah perlembagaan bertulis pertama yang menyatukan masyarakat Madinah.',
      'Kerajaan Bani Umaiyah dan Abbasiyah — **Baitul Hikmah** di Baghdad sebagai pusat ilmu.',
      'Tokoh: Ibnu Sina (perubatan), al-Khawarizmi (algebra), Ibnu Khaldun (sejarah dan sosiologi).'
    ]]
  ],
  quiz: [
    ['Perkataan "historia" berasal daripada bahasa', ['Greek', 'Arab', 'Latin', 'Sanskrit'], 'Historia bermaksud penyelidikan.'],
    ['Antara berikut, yang manakah sumber pertama?', ['Dokumen asal', 'Buku teks', 'Jurnal', 'Ensiklopedia'], ''],
    ['Pentas Sunda terbentuk ketika', ['Zaman Air Batu', 'Zaman Logam', 'Zaman Neolitik', 'Zaman Kesultanan Melaka'], 'Paras laut turun ketika Zaman Air Batu.'],
    ['Perak Man ditemui di', ['Gua Gunung Runtuh, Lenggong', 'Gua Niah', 'Gua Cha', 'Bukit Tengkorak'], ''],
    ['Ciri utama Zaman Neolitik ialah', ['bercucuk tanam dan hidup menetap', 'hidup berpindah-randah', 'menggunakan besi', 'menggunakan tulisan'], ''],
    ['Tulisan cuneiform dicipta oleh tamadun', ['Mesopotamia', 'Mesir Purba', 'Indus', 'Hwang Ho'], ''],
    ['Tamadun Mesir Purba berkembang di lembah Sungai', ['Nil', 'Tigris', 'Indus', 'Hwang Ho'], ''],
    ['Mohenjo-Daro dan Harappa ialah bandar dalam tamadun', ['Indus', 'Mesopotamia', 'Yunani', 'Rom'], ''],
    ['Sistem demokrasi bermula di negara kota', ['Athens', 'Sparta', 'Rom', 'Babylon'], ''],
    ['Maharaja Asoka terkenal kerana menyebarkan agama', ['Buddha', 'Hindu', 'Islam', 'Kristian'], ''],
    ['Ajaran yang menekankan hubungan dan tanggungjawab dalam masyarakat China ialah', ['Konfusianisme', 'Hinduisme', 'Zoroaster', 'Animisme'], ''],
    ['Piagam Madinah dianggap sebagai', ['perlembagaan bertulis pertama', 'kitab sejarah', 'perjanjian perdagangan', 'peta dunia'], ''],
    ['Baitul Hikmah terletak di', ['Baghdad', 'Mekah', 'Kaherah', 'Damsyik'], ''],
    ['Tokoh yang terkenal dalam bidang perubatan Islam ialah', ['Ibnu Sina', 'al-Khawarizmi', 'Ibnu Battutah', 'al-Idrisi'], ''],
    ['Kod Undang-undang Hammurabi berasal daripada tamadun', ['Mesopotamia', 'Mesir', 'China', 'Rom'], '']
  ]
},
gg: {
  chapters: [
    ['Arah dan Kedudukan', [
      '**Arah mata angin**: 4 arah utama (U, T, S, B) dan 8/16 arah pertengahan seperti Timur Laut, Barat Daya.',
      '**Bearing** diukur dari arah utara mengikut arah jam, ditulis dalam tiga digit: 045°, 270°.',
      'Kedudukan boleh dinyatakan menggunakan **rujukan grid** empat atau enam angka (timuran dahulu, kemudian utaraan).',
      '**Latitud** ialah garisan khayalan selari dengan Khatulistiwa (0°); **longitud** melalui kutub, bermula di Garisan Meridian Pangkal (Greenwich).'
    ]],
    ['Skala dan Jarak', [
      'Skala menunjukkan nisbah jarak pada peta dengan jarak sebenar.',
      'Jenis skala: **skala lurus/garisan**, **skala pecahan wakilan** (1 : 50 000) dan **skala penyataan** (1 cm mewakili 0.5 km).',
      '1 : 50 000 bermaksud 1 cm di peta = 50 000 cm = 0.5 km sebenar.',
      'Jarak bengkang-bengkok diukur dengan benang atau tepi kertas.'
    ]],
    ['Peta Lakar dan Simbol', [
      'Peta lakar ialah peta ringkas yang dilukis tanpa skala tepat.',
      'Elemen peta: tajuk, petunjuk, arah utara, skala, bingkai.',
      'Simbol peta mewakili ciri budaya (jalan raya, sekolah) dan fizikal (sungai, bukit).',
      'Warna: biru untuk air, hijau untuk tumbuhan, coklat untuk kontur/tanah tinggi.'
    ]],
    ['Bentuk Muka Bumi Malaysia', [
      'Bentuk muka bumi utama: **tanah tinggi**, **tanah pamah**, **pinggir laut**.',
      '**Banjaran Titiwangsa** ialah banjaran utama di Semenanjung; **Gunung Kinabalu** (Sabah) ialah gunung tertinggi di Malaysia.',
      'Tanah pamah sesuai untuk pertanian dan petempatan; pinggir laut mempunyai pantai, tanjung dan teluk.',
      'Sungai terpanjang di Malaysia ialah **Sungai Rajang** (Sarawak); di Semenanjung ialah **Sungai Pahang**.'
    ]],
    ['Saliran dan Cuaca', [
      'Sistem saliran terdiri daripada sungai utama, anak sungai, kuala, hulu dan lembangan saliran.',
      'Unsur cuaca: suhu, hujan, kelembapan, angin, tekanan udara dan cahaya matahari.',
      'Alat cuaca: termometer (suhu), tolok hujan (hujan), barometer (tekanan), anemometer (kelajuan angin), ram angin (arah angin).',
      'Malaysia mengalami iklim **khatulistiwa**: panas dan lembap sepanjang tahun, dipengaruhi **Monsun Timur Laut** dan **Monsun Barat Daya**.'
    ]],
    ['Penduduk dan Sumber', [
      'Taburan penduduk dipengaruhi faktor fizikal (bentuk muka bumi, iklim) dan manusia (ekonomi, infrastruktur).',
      'Kawasan padat: pantai barat Semenanjung; kawasan jarang: kawasan pedalaman dan tanah tinggi.',
      'Sumber hutan, air dan mineral perlu diurus secara **lestari**.',
      'Pemuliharaan: penanaman semula, hutan simpan, kitar semula.'
    ]]
  ],
  quiz: [
    ['Bearing bagi arah timur ialah', ['090°', '180°', '270°', '000°'], 'Bearing diukur dari utara ikut arah jam.'],
    ['Bearing bagi arah barat daya ialah', ['225°', '135°', '315°', '045°'], ''],
    ['Skala 1 : 50 000 bermaksud 1 cm di peta mewakili', ['0.5 km', '5 km', '50 km', '50 m'], '50 000 cm = 0.5 km.'],
    ['Garisan latitud 0° dikenali sebagai', ['Khatulistiwa', 'Garisan Meridian Pangkal', 'Garisan Tarikh Antarabangsa', 'Garisan Sartan'], ''],
    ['Dalam rujukan grid, nombor yang dibaca dahulu ialah', ['timuran', 'utaraan', 'latitud', 'ketinggian'], ''],
    ['Warna biru pada peta biasanya mewakili', ['air', 'hutan', 'tanah tinggi', 'jalan raya'], ''],
    ['Gunung tertinggi di Malaysia ialah', ['Gunung Kinabalu', 'Gunung Tahan', 'Gunung Ledang', 'Gunung Jerai'], ''],
    ['Banjaran utama di Semenanjung Malaysia ialah', ['Banjaran Titiwangsa', 'Banjaran Crocker', 'Banjaran Iran', 'Banjaran Bintang'], ''],
    ['Sungai terpanjang di Malaysia ialah', ['Sungai Rajang', 'Sungai Pahang', 'Sungai Perak', 'Sungai Kinabatangan'], ''],
    ['Alat untuk mengukur kelajuan angin ialah', ['anemometer', 'barometer', 'termometer', 'tolok hujan'], ''],
    ['Alat untuk mengukur tekanan udara ialah', ['barometer', 'anemometer', 'higrometer', 'ram angin'], ''],
    ['Iklim Malaysia ialah iklim', ['khatulistiwa', 'gurun', 'Mediterranean', 'kutub'], ''],
    ['Kawasan yang paling padat penduduk di Semenanjung ialah', ['pantai barat', 'pedalaman Pahang', 'Banjaran Titiwangsa', 'Tanah Tinggi Cameron'], ''],
    ['Tempat sungai bermula dipanggil', ['hulu', 'kuala', 'muara', 'delta'], ''],
    ['Langkah memulihara hutan ialah', ['penanaman semula', 'pembalakan haram', 'pembakaran terbuka', 'penerokaan tanah tanpa kawalan'], '']
  ]
},
pi: {
  chapters: [
    ['Al-Quran: Tilawah dan Hafazan', [
      'Al-Quran ialah kalam Allah yang diturunkan kepada Nabi Muhammad SAW melalui malaikat **Jibril**.',
      'Tilawah perlu mengikut hukum **tajwid**: izhar, idgham, iqlab dan ikhfa\' bagi nun sakinah dan tanwin.',
      '**Iqlab**: nun sakinah/tanwin bertemu huruf **ba (ب)** — bunyi ditukar kepada mim.',
      'Surah hafazan Tingkatan 1 termasuk surah-surah lazim; baca dengan tartil dan fahami maksudnya.'
    ]],
    ['Akidah', [
      '**Rukun Iman** ada enam: beriman kepada Allah, malaikat, kitab, rasul, hari akhirat, qada\' dan qadar.',
      'Sifat wajib bagi Allah ada **20**, antaranya wujud, qidam, baqa\'.',
      'Kitab-kitab Allah: Taurat (Nabi Musa), Zabur (Nabi Daud), Injil (Nabi Isa), al-Quran (Nabi Muhammad).',
      'Perkara yang membatalkan iman: syirik dan mempersendakan agama.'
    ]],
    ['Ibadah', [
      '**Rukun Islam** ada lima: syahadah, solat, puasa, zakat dan haji.',
      '**Taharah** (bersuci): wuduk, mandi wajib dan tayamum.',
      'Najis terbahagi kepada **mukhaffafah** (ringan), **mutawassitah** (sederhana) dan **mughallazah** (berat).',
      'Najis mughallazah (anjing/babi) disucikan dengan basuhan tujuh kali, salah satunya dengan air bercampur tanah.'
    ]],
    ['Sirah Nabawiyah', [
      'Nabi Muhammad SAW lahir di Mekah pada **Tahun Gajah** (12 Rabiulawal).',
      'Baginda menerima wahyu pertama (Surah al-\'Alaq ayat 1–5) di **Gua Hira\'**.',
      'Dakwah awal dilakukan secara **sembunyi-sembunyi** selama tiga tahun, kemudian secara terang-terangan.',
      'Sifat Rasulullah: siddiq (benar), amanah, tabligh (menyampaikan), fatanah (bijaksana).'
    ]],
    ['Adab dan Akhlak', [
      'Adab terhadap ibu bapa: menghormati, mendoakan dan mentaati dalam perkara kebaikan.',
      'Adab menuntut ilmu: ikhlas, menghormati guru, bersungguh-sungguh.',
      'Adab berpakaian: menutup aurat, bersih dan sopan.',
      'Akhlak terpuji: jujur, amanah, sabar; akhlak tercela: dengki, sombong, mengumpat.'
    ]]
  ],
  quiz: [
    ['Malaikat yang menyampaikan wahyu ialah', ['Jibril', 'Mikail', 'Israfil', 'Izrail'], ''],
    ['Bilangan Rukun Iman ialah', ['6', '5', '4', '7'], ''],
    ['Bilangan Rukun Islam ialah', ['5', '6', '4', '7'], ''],
    ['Kitab Zabur diturunkan kepada Nabi', ['Daud', 'Musa', 'Isa', 'Ibrahim'], ''],
    ['Nun sakinah bertemu huruf ba (ب) dibaca dengan hukum', ['iqlab', 'izhar', 'idgham', 'ikhfa\''], ''],
    ['Wahyu pertama diterima oleh Nabi Muhammad SAW di', ['Gua Hira\'', 'Gua Thur', 'Masjid Nabawi', 'Bukit Safa'], ''],
    ['Surah yang mengandungi wahyu pertama ialah', ['al-\'Alaq', 'al-Fatihah', 'al-Baqarah', 'al-Ikhlas'], ''],
    ['Najis anjing dan babi tergolong dalam najis', ['mughallazah', 'mukhaffafah', 'mutawassitah', 'ma\'fu'], ''],
    ['Tayamum dilakukan menggunakan', ['debu tanah yang suci', 'air mutlak', 'pasir basah', 'air musta\'mal'], ''],
    ['Sifat Rasulullah "tabligh" bermaksud', ['menyampaikan', 'benar', 'bijaksana', 'amanah'], ''],
    ['Nabi Muhammad SAW dilahirkan pada tahun', ['Tahun Gajah', 'Tahun Dukacita', 'Tahun Hijrah', 'Tahun Fath'], ''],
    ['Dakwah secara sembunyi-sembunyi berlangsung selama', ['3 tahun', '10 tahun', '1 tahun', '13 tahun'], ''],
    ['Antara berikut, yang manakah akhlak terpuji?', ['amanah', 'dengki', 'mengumpat', 'sombong'], ''],
    ['Najis kencing bayi lelaki yang hanya menyusu ialah najis', ['mukhaffafah', 'mughallazah', 'mutawassitah', 'hukmiah'], ''],
    ['Kitab Injil diturunkan kepada Nabi', ['Isa', 'Musa', 'Daud', 'Muhammad'], '']
  ]
},
pm: {
  chapters: [
    ['Nilai Diri dan Kendiri', [
      'Mengenali diri: kekuatan, kelemahan, minat dan bakat.',
      '**Harga diri** dibina melalui keyakinan, disiplin dan usaha.',
      'Nilai: kepercayaan kepada Tuhan, baik hati, bertanggungjawab, berterima kasih, hemah tinggi.',
      'Menetapkan matlamat hidup yang realistik dan berusaha mencapainya.'
    ]],
    ['Keluarga', [
      'Keluarga ialah institusi asas dalam masyarakat.',
      'Tanggungjawab anak: menghormati, menyayangi dan membantu ibu bapa.',
      'Komunikasi berkesan mengeratkan hubungan kekeluargaan.',
      'Nilai: kasih sayang, hormat-menghormati, kesyukuran.'
    ]],
    ['Masyarakat dan Sekolah', [
      'Mematuhi peraturan sekolah membentuk disiplin.',
      'Menghormati guru dan rakan tanpa mengira kaum dan agama.',
      'Bergotong-royong dan bekerjasama dalam aktiviti masyarakat.',
      'Nilai: keadilan, kerjasama, toleransi, rasional.'
    ]],
    ['Alam Sekitar', [
      'Menjaga kebersihan dan keindahan alam sekitar.',
      'Amalan 3R: **Reduce** (kurangkan), **Reuse** (guna semula), **Recycle** (kitar semula).',
      'Menyayangi haiwan dan tumbuhan.',
      'Nilai: kasih sayang terhadap alam, bertanggungjawab.'
    ]],
    ['Negara', [
      'Menghormati simbol negara: Jalur Gemilang, lagu Negaraku dan Jata Negara.',
      'Mengamalkan **Rukun Negara**: Kepercayaan kepada Tuhan, Kesetiaan kepada Raja dan Negara, Keluhuran Perlembagaan, Kedaulatan Undang-undang, Kesopanan dan Kesusilaan.',
      'Patriotisme: mencintai dan mempertahankan negara.',
      'Perpaduan antara kaum sebagai asas keamanan.'
    ]]
  ],
  quiz: [
    ['Prinsip pertama Rukun Negara ialah', ['Kepercayaan kepada Tuhan', 'Kesetiaan kepada Raja dan Negara', 'Keluhuran Perlembagaan', 'Kesopanan dan Kesusilaan'], ''],
    ['Prinsip kelima Rukun Negara ialah', ['Kesopanan dan Kesusilaan', 'Kedaulatan Undang-undang', 'Keluhuran Perlembagaan', 'Kepercayaan kepada Tuhan'], ''],
    ['"Reuse" dalam amalan 3R bermaksud', ['guna semula', 'kurangkan', 'kitar semula', 'buang'], ''],
    ['Institusi asas dalam masyarakat ialah', ['keluarga', 'sekolah', 'kerajaan', 'syarikat'], ''],
    ['Sikap yang menunjukkan nilai toleransi ialah', ['menghormati perayaan kaum lain', 'mengejek rakan', 'memilih kawan berdasarkan kaum', 'tidak mahu bekerjasama'], ''],
    ['Menyerahkan dompet yang dijumpai kepada guru menunjukkan nilai', ['amanah dan jujur', 'keberanian', 'kerajinan', 'kesederhanaan'], ''],
    ['Bendera Malaysia dikenali sebagai', ['Jalur Gemilang', 'Sang Saka Merah Putih', 'Union Jack', 'Bendera Kemerdekaan'], ''],
    ['Contoh amalan bertanggungjawab terhadap alam sekitar ialah', ['tidak membuang sampah merata-rata', 'membakar sampah secara terbuka', 'menebang pokok sesuka hati', 'membazir air'], ''],
    ['Apakah cara terbaik menyelesaikan salah faham dengan rakan?', ['berbincang dengan tenang', 'bergaduh', 'mendiamkan diri selamanya', 'menyebarkan cerita'], ''],
    ['Mengucapkan terima kasih apabila dibantu menunjukkan nilai', ['berterima kasih', 'keadilan', 'rasional', 'keberanian'], ''],
    ['Bergotong-royong membersihkan kawasan kampung menunjukkan nilai', ['kerjasama', 'kebebasan', 'kesederhanaan', 'keberanian'], ''],
    ['Lagu kebangsaan Malaysia ialah', ['Negaraku', 'Jalur Gemilang', 'Tanggal 31', 'Keranamu Malaysia'], '']
  ]
},
rbt: {
  chapters: [
    ['Proses Reka Bentuk', [
      'Reka bentuk ialah proses merancang untuk menyelesaikan masalah atau memenuhi keperluan.',
      'Langkah: mengenal pasti masalah → mengumpul maklumat → menjana idea → memilih idea terbaik → membina prototaip → menguji → menambah baik.',
      '**Pemikiran reka bentuk** berpusatkan pengguna: empati, takrif, idea, prototaip, uji.',
      'Idea dilakar menggunakan **lakaran** dan **lukisan** sebelum dibina.'
    ]],
    ['Lakaran dan Lukisan Teknikal', [
      '**Lakaran** dilukis bebas tangan untuk meluahkan idea dengan cepat.',
      'Jenis lukisan: **isometrik** (sudut 30°), **oblik** (sudut 45°) dan **ortografik** (pandangan hadapan, sisi, pelan).',
      'Garisan: garisan objek (tebal), garisan tersembunyi (putus-putus), garisan tengah (rantai).',
      'Dimensi menunjukkan saiz sebenar dalam mm.'
    ]],
    ['Teknologi Pertanian', [
      'Pertanian moden: **hidroponik** (tanpa tanah, guna larutan nutrien), **fertigasi**, **akuaponik**.',
      'Alatan berkebun: cangkul, penyodok, gunting dahan, penyiram.',
      'Keperluan tumbuhan: cahaya, air, udara, nutrien.',
      'Baja organik (kompos, tahi haiwan) dan bukan organik (NPK).'
    ]],
    ['Teknologi Elektrik dan Elektronik', [
      'Komponen asas: bateri (sumber), suis (kawalan), mentol/LED (beban), wayar (konduktor).',
      'Litar **sesiri**: satu laluan arus; litar **selari**: lebih daripada satu laluan.',
      '**Perintang** menghadkan arus; LED perlu disambung mengikut kekutuban yang betul.',
      'Keselamatan elektrik: jangan sentuh suis dengan tangan basah, gunakan fius yang sesuai.'
    ]],
    ['Bahan dan Keselamatan Bengkel', [
      'Bahan: kayu, logam, plastik, fabrik — pilih mengikut fungsi dan sifat.',
      'Alatan tangan: gergaji, tukul, kikir, gerudi, pembaris keluli.',
      'Patuhi peraturan bengkel: pakai apron dan cermin mata keselamatan.',
      'Simpan alatan di tempat asal selepas digunakan.'
    ]]
  ],
  quiz: [
    ['Langkah pertama dalam proses reka bentuk ialah', ['mengenal pasti masalah', 'membina prototaip', 'menguji produk', 'memasarkan produk'], ''],
    ['Lukisan isometrik dilukis pada sudut', ['30°', '45°', '60°', '90°'], ''],
    ['Lukisan oblik biasanya menggunakan sudut', ['45°', '30°', '60°', '15°'], ''],
    ['Garisan putus-putus dalam lukisan teknikal mewakili', ['garisan tersembunyi', 'garisan objek', 'garisan tengah', 'garisan dimensi'], ''],
    ['Hidroponik ialah kaedah menanam', ['tanpa tanah menggunakan larutan nutrien', 'di dalam tanah liat', 'di dalam pasir sahaja', 'menggunakan baja kompos sahaja'], ''],
    ['Akuaponik menggabungkan', ['ternakan ikan dan tanaman', 'ternakan ayam dan tanaman', 'tanaman padi dan sayur', 'ikan dan lembu'], ''],
    ['Komponen yang mengawal aliran arus dalam litar ialah', ['suis', 'mentol', 'bateri', 'wayar'], ''],
    ['Dalam litar selari, jika satu mentol terbakar', ['mentol lain masih menyala', 'semua mentol padam', 'bateri meletup', 'arus menjadi sifar'], ''],
    ['Fungsi perintang ialah', ['menghadkan arus', 'menyimpan cas', 'menghasilkan cahaya', 'membekalkan tenaga'], ''],
    ['Model awal produk untuk diuji dipanggil', ['prototaip', 'lakaran', 'katalog', 'pelan'], ''],
    ['Alat yang digunakan untuk membuat lubang ialah', ['gerudi', 'tukul', 'kikir', 'gergaji'], ''],
    ['Baja NPK mengandungi', ['nitrogen, fosforus dan kalium', 'natrium, fosforus dan kalsium', 'nitrogen, plumbum dan karbon', 'neon, fosforus dan kalium'], '']
  ]
},
ask: {
  chapters: [
    ['Pemikiran Komputasional', [
      'Empat teknik: **leraian** (pecahkan masalah), **pengecaman corak**, **peniskalaan** (buang butiran tidak penting) dan **algoritma** (langkah penyelesaian).',
      'Algoritma boleh diwakili dengan **pseudokod** atau **carta alir**.',
      'Simbol carta alir: oval (mula/tamat), segi empat tepat (proses), segi empat selari (input/output), berlian (keputusan).',
      'Struktur kawalan: **jujukan**, **pilihan** (if-else) dan **ulangan** (loop).'
    ]],
    ['Perwakilan Data', [
      'Komputer menyimpan data dalam bentuk **binari** (0 dan 1).',
      '1 bit = satu digit binari; **8 bit = 1 bait**; 1 KB ≈ 1024 bait.',
      'Penukaran binari ke perpuluhan: 1011₂ = 8 + 0 + 2 + 1 = 11₁₀.',
      'Kod **ASCII** mewakili aksara dengan nombor; contohnya "A" = 65.'
    ]],
    ['Pengaturcaraan Asas (Scratch)', [
      '**Scratch** ialah bahasa pengaturcaraan visual berasaskan blok.',
      'Sprite ialah watak yang diprogram; skrip disusun menggunakan blok.',
      '**Pemboleh ubah** menyimpan nilai yang boleh berubah, contohnya markah.',
      'Gunakan blok "if…then", "repeat" dan "forever" untuk pilihan dan ulangan.'
    ]],
    ['Perkakasan dan Rangkaian', [
      'Perkakasan input (papan kekunci, tetikus), output (monitor, pencetak), pemprosesan (CPU) dan storan (cakera keras, SSD).',
      '**RAM** bersifat meruap (data hilang apabila kuasa dimatikan); **ROM** tidak meruap.',
      'Rangkaian: **LAN** (kawasan kecil), **MAN** (bandar), **WAN** (luas, contohnya Internet).',
      'Keselamatan siber: gunakan kata laluan kukuh dan elakkan berkongsi maklumat peribadi.'
    ]]
  ],
  quiz: [
    ['Memecahkan masalah besar kepada bahagian kecil dikenali sebagai', ['leraian', 'peniskalaan', 'pengecaman corak', 'penyahpepijatan'], ''],
    ['Simbol berlian dalam carta alir mewakili', ['keputusan', 'proses', 'input/output', 'mula/tamat'], ''],
    ['Simbol oval dalam carta alir mewakili', ['mula/tamat', 'keputusan', 'proses', 'penyambung'], ''],
    ['8 bit bersamaan dengan', ['1 bait', '1 kilobait', '1 megabait', '2 bait'], ''],
    ['Nilai perpuluhan bagi 1011₂ ialah', ['11', '13', '9', '1011'], '8 + 2 + 1 = 11.'],
    ['Nilai binari bagi 5 ialah', ['101', '110', '111', '100'], '4 + 1 = 5.'],
    ['Struktur kawalan yang mengulang arahan dipanggil', ['ulangan', 'jujukan', 'pilihan', 'leraian'], ''],
    ['Memori yang kehilangan data apabila kuasa dimatikan ialah', ['RAM', 'ROM', 'cakera keras', 'SSD'], ''],
    ['Rangkaian yang meliputi satu makmal komputer ialah', ['LAN', 'WAN', 'MAN', 'Internet'], ''],
    ['Contoh peranti output ialah', ['pencetak', 'tetikus', 'pengimbas', 'mikrofon'], ''],
    ['Dalam Scratch, watak yang diprogram dipanggil', ['sprite', 'stage', 'block', 'script'], ''],
    ['Kata laluan yang paling kukuh ialah', ['T!ng@1_Pintar9', '123456', 'password', 'nama saya'], 'Gabungan huruf besar/kecil, nombor dan simbol.']
  ]
},
psv: {
  chapters: [
    ['Unsur Seni', [
      'Tujuh unsur seni: **garisan**, **rupa**, **bentuk**, **jalinan**, **warna**, **ruang** dan **nilai**.',
      '**Rupa** ialah dua dimensi (leper); **bentuk** ialah tiga dimensi (mempunyai isi padu).',
      '**Jalinan** ialah kesan permukaan — jalinan tampak (dilihat) dan jalinan sentuh (dirasa).',
      '**Nilai** ialah darjah kecerahan dan kegelapan sesuatu warna.'
    ]],
    ['Prinsip Rekaan', [
      'Prinsip: **harmoni**, **kontra**, **penegasan**, **imbangan**, **ritma & pergerakan**, **kepelbagaian** dan **kesatuan**.',
      'Imbangan: **simetri** (sama pada kedua-dua belah) dan **asimetri** (tidak sama tetapi seimbang).',
      'Penegasan menjadikan satu bahagian sebagai **fokus**.',
      'Kontra wujud melalui perbezaan ketara seperti gelap–cerah, besar–kecil.'
    ]],
    ['Warna', [
      'Warna **primer**: merah, kuning, biru.',
      'Warna **sekunder**: hijau (kuning + biru), jingga (merah + kuning), ungu (merah + biru).',
      'Warna **pelengkap** berada bertentangan dalam roda warna: merah–hijau, biru–jingga, kuning–ungu.',
      'Warna panas (merah, jingga, kuning) dan warna sejuk (biru, hijau, ungu).'
    ]],
    ['Bidang Seni Visual', [
      'Bidang **menggambar**: lukisan, catan, kolaj, montaj, cetakan.',
      'Bidang **reka bentuk**: grafik, logo, poster, tipografi.',
      'Bidang **kraf tradisional**: batik, tenunan, anyaman, ukiran, tembikar, wau.',
      'Bidang **binaan**: arca, model, origami.'
    ]]
  ],
  quiz: [
    ['Yang manakah warna primer?', ['biru', 'hijau', 'jingga', 'ungu'], ''],
    ['Campuran kuning dan biru menghasilkan', ['hijau', 'jingga', 'ungu', 'coklat'], ''],
    ['Warna pelengkap bagi merah ialah', ['hijau', 'biru', 'kuning', 'ungu'], ''],
    ['Unsur seni yang mempunyai tiga dimensi ialah', ['bentuk', 'rupa', 'garisan', 'warna'], ''],
    ['Kesan permukaan yang boleh dirasa dipanggil', ['jalinan sentuh', 'jalinan tampak', 'nilai', 'ruang'], ''],
    ['Imbangan yang sama pada kedua-dua belah dipanggil', ['simetri', 'asimetri', 'kontra', 'ritma'], ''],
    ['Prinsip yang menjadikan satu bahagian sebagai fokus ialah', ['penegasan', 'harmoni', 'kepelbagaian', 'kesatuan'], ''],
    ['Batik dan tenunan tergolong dalam bidang', ['kraf tradisional', 'reka bentuk grafik', 'binaan', 'menggambar'], ''],
    ['Logo dan poster tergolong dalam bidang', ['reka bentuk', 'kraf tradisional', 'binaan', 'arca'], ''],
    ['Warna sejuk ialah', ['biru', 'merah', 'jingga', 'kuning'], ''],
    ['Darjah gelap dan cerah sesuatu warna dikenali sebagai', ['nilai', 'jalinan', 'ruang', 'rupa'], ''],
    ['Kolaj dihasilkan dengan cara', ['menampal pelbagai bahan', 'mengukir kayu', 'menenun benang', 'membentuk tanah liat'], '']
  ]
}
});
