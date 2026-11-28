/* Tingkatan 3 — nota & soalan. Format soalan: [soalan, [betul, salah, salah, salah], penerangan] */
GT.register(3, {
bm: {
  chapters: [
    ['Penanda Wacana dan Kohesi', [
      'Penanda wacana menghubungkan ayat dan perenggan supaya karangan lancar.',
      'Penambahan: selain itu, di samping itu, tambahan pula. Pertentangan: walau bagaimanapun, sebaliknya, namun.',
      'Sebab-akibat: oleh itu, justeru, akibatnya. Kesimpulan: kesimpulannya, secara keseluruhannya.',
      'Elakkan penggunaan "dan" berulang-ulang di awal ayat.'
    ]],
    ['Gaya Bahasa', [
      '**Simile**: perbandingan dengan "seperti/bagai/umpama" — Wajahnya bagai bulan purnama.',
      '**Metafora**: perbandingan terus tanpa kata perbandingan — lautan ilmu, api kemarahan.',
      '**Personifikasi**: sifat manusia pada benda — Angin berbisik.',
      '**Hiperbola** (berlebih-lebihan), **anafora** (pengulangan kata di awal baris), **epifora** (di akhir baris), **asonansi** (pengulangan vokal), **aliterasi** (pengulangan konsonan).'
    ]],
    ['Karangan Berformat', [
      '**Laporan**: tajuk, pendahuluan, isi (aktiviti/dapatan), penutup, disediakan oleh, nama, jawatan, tarikh.',
      '**Ucapan**: sapaan hormat mengikut hierarki, salam, isi, penutup dengan ucapan terima kasih.',
      '**Syarahan/Pidato**: sapaan, tajuk, hujah bernas dan penutup yang mempengaruhi.',
      '**Surat kiriman tidak rasmi**: untuk sahabat/keluarga, bahasa mesra, tiada alamat penerima.'
    ]],
    ['Kesalahan Bahasa', [
      'Kesalahan ejaan: "sila" bukan "silakan" di awal ayat silaan; "nasihat" bukan "nasehat".',
      'Kesalahan imbuhan: "mempelajari" bukan "mempelajarkan"; "dibawa" bukan "di bawa".',
      'Kesalahan kata sendi: "di" dan "ke" dieja terpisah di hadapan tempat; "di" bercantum sebagai awalan kata kerja (dimakan).',
      'Kesalahan struktur: elakkan "di mana" sebagai kata hubung — guna "tempat" atau "yang".'
    ]],
    ['Prosa Tradisional', [
      'Jenis: **hikayat**, **cerita jenaka**, **cerita binatang**, **cerita lipur lara**, **cerita teladan**.',
      'Ciri: bahasa klasik, banyak kata pangkal ayat (Sebermula, Hatta, Syahadan, Arakian).',
      'Unsur: tema, persoalan, watak, latar, nilai dan pengajaran.',
      'Contoh: Hikayat Hang Tuah, Pak Pandir, Sang Kancil.'
    ]],
    ['Teknik Menjawab Pemahaman', [
      'Baca soalan dahulu, kemudian petikan.',
      'Kenal pasti kata kunci soalan: mengapa (sebab), bagaimana (cara), apakah (fakta).',
      'Jawab dengan ayat lengkap dan gunakan perkataan sendiri bila diminta.',
      'Soalan KBAT memerlukan pendapat yang disokong alasan.'
    ]]
  ],
  quiz: [
    ['"Hatinya keras seperti batu" ialah contoh', ['simile', 'metafora', 'personifikasi', 'anafora'], 'Menggunakan kata "seperti".'],
    ['"Lautan ilmu" ialah contoh gaya bahasa', ['metafora', 'simile', 'hiperbola', 'epifora'], ''],
    ['"Ombak memukul pantai dengan marah" ialah contoh', ['personifikasi', 'simile', 'aliterasi', 'asonansi'], ''],
    ['Pengulangan kata di awal baris puisi dipanggil', ['anafora', 'epifora', 'asonansi', 'repetisi akhir'], ''],
    ['Pengulangan bunyi vokal dalam baris puisi dipanggil', ['asonansi', 'aliterasi', 'anafora', 'simile'], ''],
    ['Penanda wacana yang menunjukkan pertentangan ialah', ['walau bagaimanapun', 'selain itu', 'oleh itu', 'tambahan pula'], ''],
    ['Penanda wacana yang sesuai untuk penutup karangan ialah', ['kesimpulannya', 'pertama', 'di samping itu', 'contohnya'], ''],
    ['Ejaan yang betul ialah', ['nasihat', 'nasehat', 'nasihad', 'nashihat'], ''],
    ['Pilih ayat yang betul.', ['Kuih itu dimakan oleh adik.', 'Kuih itu di makan oleh adik.', 'Kuih itu dimakan oleh adik-adik semua.', 'Kuih itu dimakankan oleh adik.'], 'Awalan di- bercantum dengan kata kerja.'],
    ['Kata pangkal ayat dalam prosa tradisional ialah', ['Hatta', 'Kesimpulannya', 'Tambahan pula', 'Selanjutnya'], ''],
    ['Cerita Pak Pandir tergolong dalam', ['cerita jenaka', 'cerita binatang', 'hikayat epik', 'cerita teladan'], ''],
    ['Bahagian laporan yang menyatakan nama penyedia terletak di', ['akhir laporan', 'awal tajuk', 'tengah isi', 'pendahuluan'], ''],
    ['Surat kiriman tidak rasmi ditulis kepada', ['sahabat atau keluarga', 'pengetua', 'pegawai kerajaan', 'syarikat'], ''],
    ['Soalan bermula dengan "mengapa" memerlukan jawapan berbentuk', ['sebab', 'cara', 'tempat', 'masa'], ''],
    ['"Bagai bulan dipagar bintang" menggunakan gaya bahasa', ['simile', 'metafora', 'hiperbola', 'personifikasi'], '']
  ]
},
bi: {
  chapters: [
    ['Passive Voice', [
      'Active: The chef *cooks* the meal. Passive: The meal *is cooked* by the chef.',
      'Form: be + past participle (is made, was built, has been sold, will be sent).',
      'Use the passive when the doer is unknown or less important: My bike was stolen.',
      'Only transitive verbs (with objects) can be made passive.'
    ]],
    ['Reported Speech', [
      'Direct: She said, "I am tired." → Reported: She said (that) she **was** tired.',
      'Tenses move back: present → past, past → past perfect, will → would, can → could.',
      'Pronouns and time words change: today → that day, tomorrow → the next day, here → there.',
      'Questions: He asked, "Where do you live?" → He asked where I lived.'
    ]],
    ['Conditionals', [
      '**Zero**: If you heat ice, it melts. (facts)',
      '**First**: If it rains, I will stay home. (real future)',
      '**Second**: If I had wings, I would fly. (unreal present)',
      'Use a comma when the if-clause comes first.'
    ]],
    ['Relative Clauses', [
      '**who** for people, **which** for things, **that** for people or things.',
      '**whose** for possession: The boy whose bag was lost…',
      '**where** for places, **when** for time.',
      'Non-defining clauses use commas: My father, who is a doctor, works in Ipoh.'
    ]],
    ['Writing: Articles and Reviews', [
      'Articles need a catchy title, an engaging introduction and paragraphs with topic sentences.',
      'Reviews describe and evaluate a book, film or place, then give a recommendation.',
      'Use a range of vocabulary and sentence structures.',
      'Address the reader directly in articles: "Have you ever wondered…?"'
    ]],
    ['Literature: Poems and Short Stories', [
      'Identify theme, moral values, characters and setting.',
      'Poetic devices: rhyme, repetition, imagery, metaphor, simile.',
      'Point of view: first person (I) or third person (he/she).',
      'Support your answers with evidence from the text.'
    ]]
  ],
  quiz: [
    ['Change to passive: "They built this bridge in 1990."', ['This bridge was built in 1990.', 'This bridge is built in 1990.', 'This bridge was build in 1990.', 'This bridge has built in 1990.'], ''],
    ['The letters ___ every morning.', ['are delivered', 'delivers', 'are deliver', 'is delivered'], ''],
    ['She said, "I am happy." → She said that she ___ happy.', ['was', 'is', 'were', 'has been'], 'Tense moves back.'],
    ['He said, "I will call you." → He said that he ___ call me.', ['would', 'will', 'shall', 'could have'], ''],
    ['"Tomorrow" in reported speech often becomes', ['the next day', 'yesterday', 'today', 'the day before'], ''],
    ['If it rains, we ___ indoors.', ['will play', 'would play', 'played', 'playing'], 'First conditional.'],
    ['If I ___ rich, I would travel the world.', ['were', 'am', 'will be', 'be'], 'Second conditional.'],
    ['If you heat water to 100 °C, it ___.', ['boils', 'will boiled', 'boiled', 'would boil'], 'Zero conditional (fact).'],
    ['The girl ___ won the race is my cousin.', ['who', 'which', 'whose', 'where'], ''],
    ['This is the house ___ I was born.', ['where', 'which', 'who', 'whose'], ''],
    ['The man ___ car was stolen called the police.', ['whose', 'who', 'which', 'that'], ''],
    ['A review usually ends with', ['a recommendation', 'a greeting', 'a list of ingredients', 'an address'], ''],
    ['"The stars danced in the sky" is an example of', ['personification', 'simile', 'rhyme', 'alliteration'], ''],
    ['A story told using "I" is written in the', ['first person', 'second person', 'third person', 'passive voice'], ''],
    ['He asked, "Where do you live?" → He asked where I ___.', ['lived', 'live', 'do live', 'living'], '']
  ]
},
mt: {
  chapters: [
    ['Indeks', [
      'aᵐ × aⁿ = aᵐ⁺ⁿ; aᵐ ÷ aⁿ = aᵐ⁻ⁿ; (aᵐ)ⁿ = aᵐⁿ.',
      'a⁰ = 1; a⁻ⁿ = 1/aⁿ.',
      'a^(1/n) = ⁿ√a; a^(m/n) = (ⁿ√a)ᵐ.',
      '(ab)ⁿ = aⁿbⁿ. Contoh: 8^(2/3) = (∛8)² = 4.'
    ]],
    ['Bentuk Piawai', [
      '**Angka bererti** ialah digit yang memberi makna kepada kejituan nombor. Sifar di antara digit bukan sifar adalah bererti (2.05 → 3 a.b.).',
      'Sifar di hadapan nombor perpuluhan tidak bererti: 0.0048 → 2 a.b.',
      '**Bentuk piawai**: A × 10ⁿ, 1 ≤ A < 10, n integer.',
      'Contoh: 45 000 = 4.5 × 10⁴; 0.00032 = 3.2 × 10⁻⁴.'
    ]],
    ['Matematik Pengguna: Simpanan dan Pelaburan, Kredit dan Hutang', [
      '**Faedah mudah**: I = Prt (P prinsipal, r kadar, t masa dalam tahun).',
      '**Faedah kompaun**: MV = P(1 + r/n)ⁿᵗ, n bilangan kali dikompaunkan setahun.',
      'Pelaburan: saham, amanah saham, hartanah — pulangan berbeza mengikut risiko.',
      'Kad kredit: bayar penuh sebelum tarikh akhir untuk elak caj kewangan; pinjaman = prinsipal + faedah.'
    ]],
    ['Lukisan Berskala', [
      'Skala = ukuran lukisan : ukuran sebenar, contohnya 1 : 100.',
      'Skala 1 : n dengan n > 1 menghasilkan lukisan lebih kecil daripada objek sebenar.',
      'Lukisan berskala mengekalkan bentuk dan sudut objek.',
      'Kegunaan: pelan rumah, peta, model.'
    ]],
    ['Nisbah Trigonometri', [
      'Bagi segi tiga bersudut tegak: **sin θ = sisi bertentangan / hipotenus**.',
      '**kos θ = sisi bersebelahan / hipotenus**; **tan θ = sisi bertentangan / sisi bersebelahan**.',
      'Sudut khas: sin 30° = ½, kos 60° = ½, tan 45° = 1.',
      'Gunakan kalkulator (mod darjah) untuk nilai sudut lain.'
    ]],
    ['Sudut dan Tangen bagi Bulatan', [
      'Sudut di pusat = 2 × sudut di lilitan yang dicangkum lengkok sama.',
      'Sudut dalam semibulatan = 90°.',
      'Sisi empat kitaran: sudut bertentangan berjumlah 180°.',
      'Tangen berserenjang dengan jejari di titik sentuhan; dua tangen dari satu titik luar sama panjang.'
    ]],
    ['Pelan dan Dongakan', [
      '**Pelan** ialah pandangan dari atas; **dongakan** ialah pandangan dari hadapan atau sisi.',
      'Unjuran ortogon: garis unjuran berserenjang dengan satah.',
      'Garisan tersembunyi dilukis putus-putus.',
      'Dimensi pelan dan dongakan mestilah konsisten.'
    ]],
    ['Lokus dalam Dua Dimensi', [
      '**Lokus** ialah surihan titik yang bergerak mengikut syarat tertentu.',
      'Lokus titik yang sama jarak dari satu titik tetap ialah **bulatan**.',
      'Lokus titik yang sama jarak dari dua titik ialah **pembahagi dua sama serenjang**.',
      'Lokus titik yang sama jarak dari dua garis bersilang ialah **pembahagi dua sama sudut**.'
    ]],
    ['Garis Lurus', [
      'Persamaan garis lurus: **y = mx + c**, m kecerunan, c pintasan-y.',
      'Pintasan-x: titik garis memotong paksi-x (y = 0).',
      'Kecerunan = −(pintasan-y / pintasan-x).',
      'Titik persilangan dua garis diperoleh dengan menyelesaikan persamaan serentak.'
    ]]
  ],
  quiz: [
    ['Ringkaskan a³ × a⁵.', ['a⁸', 'a¹⁵', 'a²', '2a⁸'], ''],
    ['Nilai 5⁰ ialah', ['1', '0', '5', 'tidak tertakrif'], ''],
    ['Nilai 2⁻³ ialah', ['⅛', '−8', '−6', '8'], ''],
    ['Nilai 27^(1/3) ialah', ['3', '9', '81', '⅓'], ''],
    ['Tulis 45 000 dalam bentuk piawai.', ['4.5 × 10⁴', '45 × 10³', '4.5 × 10³', '0.45 × 10⁵'], ''],
    ['Bilangan angka bererti dalam 0.00560 ialah', ['3', '2', '5', '6'], 'Sifar di belakang selepas digit bukan sifar dalam perpuluhan adalah bererti.'],
    ['Faedah mudah bagi RM2000 pada kadar 5% setahun selama 3 tahun ialah', ['RM300', 'RM100', 'RM3000', 'RM600'], '2000 × 0.05 × 3.'],
    ['Dalam segi tiga bersudut tegak, sin θ =', ['bertentangan / hipotenus', 'bersebelahan / hipotenus', 'bertentangan / bersebelahan', 'hipotenus / bertentangan'], ''],
    ['Nilai tan 45° ialah', ['1', '0', '½', '√3'], ''],
    ['Sudut dalam semibulatan ialah', ['90°', '180°', '45°', '60°'], ''],
    ['Jika sudut di lilitan ialah 35°, sudut di pusat yang dicangkum lengkok sama ialah', ['70°', '35°', '17.5°', '145°'], ''],
    ['Pandangan objek dari atas dipanggil', ['pelan', 'dongakan depan', 'dongakan sisi', 'keratan rentas'], ''],
    ['Lokus titik yang sentiasa 3 cm dari titik P ialah', ['bulatan berjejari 3 cm', 'garis lurus', 'pembahagi dua sama sudut', 'segi empat sama'], ''],
    ['Kecerunan garis y = 3x − 5 ialah', ['3', '−5', '5', '−3'], ''],
    ['Pintasan-y bagi garis y = 2x + 7 ialah', ['7', '2', '−7', '−3.5'], '']
  ]
},
sn: {
  chapters: [
    ['Rangsangan dan Gerak Balas', [
      'Sistem saraf manusia: **sistem saraf pusat** (otak, saraf tunjang) dan **sistem saraf periferi**.',
      '**Tindakan refleks** ialah gerak balas pantas tanpa kawalan otak — contoh menarik tangan daripada objek panas. Arka refleks: reseptor → neuron deria → neuron perantaraan → neuron motor → efektor.',
      'Organ deria: mata (cahaya), telinga (bunyi), hidung (bau), lidah (rasa), kulit (sentuhan, suhu, sakit).',
      'Gerak balas tumbuhan: **fototropisme** (cahaya), **geotropisme** (graviti), **hidrotropisme** (air), **tigmotropisme** (sentuhan).'
    ]],
    ['Respirasi', [
      'Sistem respirasi: hidung → trakea → bronkus → bronkiol → **alveolus**.',
      'Pertukaran gas berlaku di alveolus melalui **resapan**: O₂ masuk ke darah, CO₂ keluar.',
      'Menarik nafas: diafragma mengecut dan mendatar, isi padu toraks bertambah, tekanan berkurang.',
      'Merokok menyebabkan bronkitis, emfisema dan kanser paru-paru.'
    ]],
    ['Pengangkutan', [
      'Sistem peredaran darah: jantung, salur darah (arteri, vena, kapilari) dan darah.',
      '**Arteri** membawa darah beroksigen dari jantung (kecuali arteri pulmonari); **vena** membawa darah ke jantung.',
      'Komponen darah: sel darah merah (hemoglobin), sel darah putih (pertahanan), platlet (pembekuan), plasma.',
      'Tumbuhan: **xilem** mengangkut air dan garam mineral; **floem** mengangkut makanan. **Transpirasi** ialah kehilangan air melalui stoma.'
    ]],
    ['Kereaktifan Logam', [
      'Siri kereaktifan: K > Na > Ca > Mg > Al > C > Zn > Fe > Sn > Pb > H > Cu > Hg > Ag > Au.',
      'Logam + oksigen → oksida logam. Logam lebih reaktif terbakar lebih terang.',
      '**Pengekstrakan besi** dalam relau bagas menggunakan karbon (kok) untuk menurunkan bijih besi (hematit).',
      'Logam kurang reaktif daripada karbon boleh diekstrak dengan pemanasan bersama karbon.'
    ]],
    ['Termokimia', [
      '**Tindak balas eksotermik** membebaskan haba — suhu persekitaran meningkat (contoh pembakaran, respirasi).',
      '**Tindak balas endotermik** menyerap haba — suhu persekitaran menurun (contoh fotosintesis, melarutkan ammonium nitrat).',
      'Aplikasi: pek panas (eksotermik) dan pek sejuk (endotermik).',
      'Pemecahan ikatan menyerap tenaga; pembentukan ikatan membebaskan tenaga.'
    ]],
    ['Elektrik dan Kemagnetan', [
      '**Aruhan elektromagnet**: arus teraruh apabila magnet digerakkan dalam gegelung.',
      '**Transformer** mengubah voltan arus ulang-alik: Vs/Vp = Ns/Np. Injak naik: Ns > Np.',
      'Sistem penghantaran tenaga elektrik: stesen jana kuasa → transformer injak naik → grid nasional → transformer injak turun → pengguna.',
      'Kos elektrik = kuasa (kW) × masa (j) × kadar per kWj.'
    ]],
    ['Tenaga dan Kuasa', [
      '**Kerja** = daya × sesaran (joule, J).',
      '**Kuasa** = kerja ÷ masa (watt, W).',
      'Tenaga keupayaan graviti = mgh; tenaga kinetik = ½mv².',
      '**Prinsip keabadian tenaga**: tenaga tidak boleh dicipta atau dimusnahkan, hanya berubah bentuk.'
    ]],
    ['Keradioaktifan', [
      'Keradioaktifan ialah pereputan nukleus tidak stabil secara rawak sambil memancarkan sinaran.',
      'Sinaran: **alfa** (α, kuasa mengion paling tinggi, penembusan paling rendah — dihalang kertas), **beta** (β, dihalang aluminium), **gama** (γ, paling menembus — dihalang plumbum tebal).',
      '**Separuh hayat** ialah masa untuk separuh nukleus radioaktif mereput.',
      'Kegunaan: perubatan (radioterapi), pertanian, pengawetan makanan, pentarikhan karbon-14.'
    ]],
    ['Cuaca Angkasa Lepas dan Penerokaan Angkasa', [
      'Aktiviti Matahari: **tompok matahari**, **nyalaan suria**, **lentingan jisim korona** dan angin suria.',
      'Kesan: aurora, gangguan komunikasi satelit dan sistem GPS.',
      'Penerokaan angkasa: teleskop, satelit, kapal angkasa, stesen angkasa antarabangsa (ISS).',
      'Angkasawan pertama Malaysia: **Datuk Dr. Sheikh Muszaphar Shukor** (2007).'
    ]]
  ],
  quiz: [
    ['Menarik tangan dengan pantas apabila tersentuh periuk panas ialah', ['tindakan refleks', 'tindakan terkawal', 'fototropisme', 'homeostasis'], ''],
    ['Gerak balas tumbuhan terhadap cahaya dipanggil', ['fototropisme', 'geotropisme', 'hidrotropisme', 'tigmotropisme'], ''],
    ['Pertukaran gas dalam peparu berlaku di', ['alveolus', 'trakea', 'bronkus', 'diafragma'], ''],
    ['Semasa menarik nafas, diafragma', ['mengecut dan mendatar', 'mengendur dan melengkung ke atas', 'tidak bergerak', 'mengembang ke atas'], ''],
    ['Komponen darah yang mengangkut oksigen ialah', ['sel darah merah', 'sel darah putih', 'platlet', 'plasma'], ''],
    ['Tisu yang mengangkut air dalam tumbuhan ialah', ['xilem', 'floem', 'stoma', 'epidermis'], ''],
    ['Logam yang paling reaktif antara berikut ialah', ['kalium', 'zink', 'kuprum', 'besi'], ''],
    ['Bahan yang digunakan untuk menurunkan bijih besi dalam relau bagas ialah', ['karbon (kok)', 'aluminium', 'oksigen', 'air'], ''],
    ['Tindak balas yang menyerap haba dari persekitaran ialah tindak balas', ['endotermik', 'eksotermik', 'pembakaran', 'peneutralan'], ''],
    ['Transformer injak naik mempunyai', ['lilitan sekunder lebih banyak daripada primer', 'lilitan primer lebih banyak', 'lilitan sama banyak', 'tiada lilitan'], ''],
    ['Kos tenaga bagi pemanas 2 kW digunakan selama 3 jam pada kadar 50 sen/kWj ialah', ['RM3.00', 'RM6.00', 'RM1.50', 'RM0.30'], '2 × 3 × 0.50.'],
    ['Unit SI bagi kuasa ialah', ['watt', 'joule', 'newton', 'pascal'], ''],
    ['Sinaran radioaktif yang paling menembusi ialah', ['gama', 'alfa', 'beta', 'neutron'], ''],
    ['Jika separuh hayat suatu bahan ialah 5 hari, jisim 80 g akan menjadi ___ selepas 10 hari.', ['20 g', '40 g', '10 g', '0 g'], '80 → 40 → 20.'],
    ['Fenomena cahaya berwarna di langit kutub akibat angin suria ialah', ['aurora', 'pelangi', 'gerhana', 'meteor'], '']
  ]
},
sj: {
  chapters: [
    ['Kedatangan Kuasa Barat', [
      'Faktor kedatangan kuasa Barat ke Asia Tenggara: ekonomi (rempah), agama, kemajuan teknologi pelayaran ("Gold, Gospel, Glory").',
      '**Portugis** menawan Melaka (1511); **Belanda** menawan Melaka daripada Portugis pada **1641** dengan bantuan Johor.',
      'Belanda mengamalkan monopoli perdagangan.',
      '**Perjanjian Inggeris-Belanda 1824** membahagikan Alam Melayu: British di utara Selat Melaka, Belanda di selatan.'
    ]],
    ['Penguasaan British di Negeri-negeri Selat', [
      '**Francis Light** membuka Pulau Pinang pada **1786**.',
      '**Stamford Raffles** membuka Singapura pada **1819**.',
      'British memperoleh Melaka melalui Perjanjian Inggeris-Belanda 1824.',
      'Pulau Pinang, Melaka dan Singapura disatukan sebagai **Negeri-negeri Selat (1826)**.'
    ]],
    ['Campur Tangan British di Negeri-negeri Melayu', [
      '**Perjanjian Pangkor 1874** memperkenalkan **Sistem Residen** di Perak — J.W.W. Birch residen pertama.',
      'Residen menasihati Sultan dalam semua hal kecuali agama Islam dan adat istiadat Melayu.',
      '**Negeri-negeri Melayu Bersekutu (NNMB) 1896**: Perak, Selangor, Negeri Sembilan, Pahang.',
      '**Negeri-negeri Melayu Tidak Bersekutu (NNMTB)**: Kedah, Perlis, Kelantan, Terengganu (Perjanjian Bangkok 1909) dan Johor (1914) — diletakkan Penasihat British.'
    ]],
    ['Sarawak dan Sabah', [
      '**James Brooke** menjadi Raja Sarawak pada **1841** — pemerintahan keluarga Brooke.',
      '**Syarikat Borneo Utara British (SBUB)** mentadbir Sabah mulai **1881**.',
      'Pentadbiran Barat mementingkan keuntungan ekonomi.',
      'Kedua-dua wilayah menjadi tanah jajahan British selepas Perang Dunia Kedua (1946).'
    ]],
    ['Penentangan Masyarakat Tempatan', [
      'Perak: **Dato\' Maharaja Lela** membunuh J.W.W. Birch (1875) di Pasir Salak.',
      'Pahang: **Dato\' Bahaman** dan **Mat Kilau**. Kelantan: **Tok Janggut** (1915). Terengganu: **Haji Abdul Rahman Limbong** (1928).',
      'Sarawak: **Rentap**, **Syarif Masahor**. Sabah: **Mat Salleh**, **Antanom**.',
      'Punca: campur tangan dalam adat, kehilangan kuasa pembesar, cukai yang membebankan.'
    ]],
    ['Kesan Pentadbiran Barat', [
      'Ekonomi: perladangan getah, perlombongan bijih timah, ekonomi dualisme.',
      'Kemasukan buruh dari China dan India — membentuk masyarakat majmuk.',
      'Pembinaan jalan kereta api dan jalan raya untuk mengangkut hasil.',
      'Sistem pendidikan vernakular berasingan mengikut kaum.'
    ]]
  ],
  quiz: [
    ['Belanda menawan Melaka daripada Portugis pada tahun', ['1641', '1511', '1786', '1824'], ''],
    ['Pulau Pinang dibuka oleh Francis Light pada tahun', ['1786', '1819', '1824', '1874'], ''],
    ['Singapura dibuka oleh', ['Stamford Raffles', 'Francis Light', 'James Brooke', 'J.W.W. Birch'], ''],
    ['Perjanjian yang membahagikan Alam Melayu antara British dan Belanda ialah', ['Perjanjian Inggeris-Belanda 1824', 'Perjanjian Pangkor 1874', 'Perjanjian Bangkok 1909', 'Perjanjian Persekutuan 1895'], ''],
    ['Negeri-negeri Selat dibentuk pada tahun', ['1826', '1786', '1896', '1909'], ''],
    ['Perjanjian Pangkor 1874 memperkenalkan', ['Sistem Residen di Perak', 'Sistem Penasihat di Johor', 'NNMB', 'Malayan Union'], ''],
    ['Residen British pertama di Perak ialah', ['J.W.W. Birch', 'Frank Swettenham', 'Hugh Low', 'Andrew Clarke'], ''],
    ['Negeri berikut ialah ahli NNMB kecuali', ['Kedah', 'Perak', 'Selangor', 'Pahang'], ''],
    ['Tokoh yang terlibat dalam pembunuhan Birch ialah', ['Dato\' Maharaja Lela', 'Tok Janggut', 'Mat Kilau', 'Rentap'], ''],
    ['Tok Janggut memimpin penentangan di', ['Kelantan', 'Terengganu', 'Pahang', 'Perak'], ''],
    ['Mat Salleh menentang SBUB di', ['Sabah', 'Sarawak', 'Pahang', 'Kedah'], ''],
    ['James Brooke menjadi Raja Sarawak pada tahun', ['1841', '1881', '1888', '1946'], ''],
    ['Sabah ditadbir oleh SBUB mulai tahun', ['1881', '1841', '1909', '1946'], ''],
    ['Kemasukan buruh dari China dan India menyebabkan terbentuknya', ['masyarakat majmuk', 'sistem feudal', 'kerajaan maritim', 'Adat Perpatih'], ''],
    ['Negeri-negeri Melayu Tidak Bersekutu diletakkan di bawah', ['Penasihat British', 'Residen British', 'Gabenor Belanda', 'Raja Siam'], '']
  ]
},
gg: {
  chapters: [
    ['Peta Topografi dan Graf', [
      'Mentafsir peta topografi: bentuk muka bumi, saliran, petempatan, kegiatan ekonomi.',
      'Jenis petempatan: **berselerak**, **berjajar** (sepanjang jalan/sungai), **berpusat/berkelompok**.',
      'Graf **iklim** menggabungkan graf garis (suhu) dan graf bar (hujan).',
      'Julat suhu = suhu maksimum − suhu minimum.'
    ]],
    ['Sumber Air dan Tenaga', [
      'Sumber air: sungai, tasik, empangan, air bawah tanah, air hujan.',
      'Sumber tenaga **boleh baharu** (suria, angin, hidro, biojisim) dan **tidak boleh baharu** (petroleum, gas asli, arang batu).',
      'Empangan hidroelektrik di Malaysia: **Empangan Bakun** (Sarawak), Empangan Kenyir (Terengganu).',
      'Pengurusan lestari: kitar semula air, tenaga cekap, penuaian air hujan.'
    ]],
    ['Pertanian dan Perlombongan', [
      'Tanaman utama Malaysia: kelapa sawit, getah, padi, koko, lada hitam.',
      'Kawasan jelapang padi: **MADA** (Kedah & Perlis), Kemubu (Kelantan), Sekinchan (Selangor).',
      'Petroleum dan gas asli dilombong di luar pantai Terengganu, Sabah dan Sarawak.',
      'Kesan perlombongan: pencemaran air, hakisan, tasik lombong.'
    ]],
    ['Isu Alam Sekitar', [
      '**Pemanasan global** akibat peningkatan gas rumah hijau (CO₂, metana).',
      '**Jerebu** akibat pembakaran terbuka dan kebakaran hutan.',
      '**Banjir kilat** akibat sistem saliran tidak sempurna dan pembandaran.',
      'Langkah: penguatkuasaan undang-undang, pendidikan alam sekitar, penanaman semula.'
    ]],
    ['Pelancongan dan Pembandaran', [
      'Jenis pelancongan: eko-pelancongan, warisan, membeli-belah, perubatan.',
      'Tapak Warisan Dunia UNESCO di Malaysia: Taman Kinabalu, Taman Negara Gunung Mulu, Melaka & George Town, Lembah Lenggong.',
      'Pembandaran ialah pertambahan penduduk di kawasan bandar.',
      'Masalah bandar: kesesakan lalu lintas, setinggan, pencemaran.'
    ]]
  ],
  quiz: [
    ['Petempatan yang terbentuk di sepanjang jalan raya dipanggil petempatan', ['berjajar', 'berselerak', 'berpusat', 'terancang'], ''],
    ['Julat suhu bagi suhu maksimum 32 °C dan minimum 24 °C ialah', ['8 °C', '28 °C', '56 °C', '4 °C'], ''],
    ['Antara berikut, yang manakah sumber tenaga boleh baharu?', ['suria', 'petroleum', 'arang batu', 'gas asli'], ''],
    ['Empangan Bakun terletak di', ['Sarawak', 'Sabah', 'Terengganu', 'Pahang'], ''],
    ['Kawasan jelapang padi MADA terletak di', ['Kedah dan Perlis', 'Kelantan', 'Selangor', 'Johor'], ''],
    ['Petroleum di Semenanjung Malaysia dilombong di luar pantai', ['Terengganu', 'Selangor', 'Pulau Pinang', 'Melaka'], ''],
    ['Gas rumah hijau yang utama ialah', ['karbon dioksida', 'nitrogen', 'oksigen', 'argon'], ''],
    ['Jerebu kebanyakannya berpunca daripada', ['pembakaran terbuka dan kebakaran hutan', 'hujan lebat', 'gempa bumi', 'angin kencang'], ''],
    ['Banjir kilat di bandar berpunca daripada', ['sistem saliran tidak sempurna', 'kemarau panjang', 'penanaman semula hutan', 'tanah tinggi'], ''],
    ['Tapak Warisan Dunia UNESCO di Sabah ialah', ['Taman Kinabalu', 'Taman Negara Gunung Mulu', 'Lembah Lenggong', 'Bandar Hilir'], ''],
    ['Eko-pelancongan menumpukan kepada', ['alam semula jadi', 'pusat membeli-belah', 'kilang', 'stadium'], ''],
    ['Masalah sosial di bandar yang berkaitan dengan petempatan haram ialah', ['setinggan', 'agroforestri', 'jelapang', 'hutan simpan'], ''],
    ['Graf iklim menunjukkan hujan menggunakan', ['graf bar', 'graf garis', 'carta pai', 'peta kontur'], ''],
    ['Penuaian air hujan bertujuan untuk', ['menjimatkan sumber air', 'menyebabkan banjir', 'mencemarkan sungai', 'menambah hakisan'], ''],
    ['Pembandaran ialah', ['pertambahan penduduk di kawasan bandar', 'pembukaan hutan simpan', 'penghijrahan ke luar bandar', 'pertanian tradisional'], '']
  ]
},
pi: {
  chapters: [
    ['Tilawah: Hukum Lam dan Ra', [
      'Lam ta\'rif (ال) bertemu **huruf qamariah** — dibaca jelas (izhar qamari), contoh الْقَمَر.',
      'Lam ta\'rif bertemu **huruf syamsiah** — dimasukkan (idgham syamsi), contoh الشَّمْس.',
      'Huruf ra dibaca **tebal (tafkhim)** jika berbaris atas/hadapan, dan **nipis (tarqiq)** jika berbaris bawah.',
      '**Qalqalah**: huruf ق ط ب ج د yang mati dibaca melantun.'
    ]],
    ['Akidah: Hari Akhirat dan Qada\' Qadar', [
      'Peristiwa hari akhirat: alam barzakh, kiamat, kebangkitan (ba\'th), mahsyar, hisab, mizan, sirat, syurga dan neraka.',
      '**Qada\'** ialah ketetapan Allah sejak azali; **qadar** ialah pelaksanaan ketetapan itu.',
      'Beriman kepada qada\' dan qadar menjadikan seseorang redha dan bersabar.',
      'Manusia tetap wajib berusaha (ikhtiar) dan bertawakal.'
    ]],
    ['Ibadah: Puasa dan Zakat', [
      'Rukun puasa: **niat** dan **menahan diri** daripada perkara yang membatalkan dari terbit fajar hingga terbenam matahari.',
      'Perkara membatalkan puasa: makan/minum dengan sengaja, muntah dengan sengaja, haid/nifas.',
      '**Zakat fitrah** wajib bagi setiap Muslim; **zakat harta** apabila cukup **nisab** dan **haul**.',
      '**Asnaf zakat** ada lapan: fakir, miskin, amil, muallaf, riqab, gharimin, fisabilillah, ibnu sabil.'
    ]],
    ['Sirah: Pembinaan Negara Madinah', [
      'Langkah awal Rasulullah di Madinah: membina **Masjid Nabawi**, mempersaudarakan **Muhajirin dan Ansar**, menggubal **Piagam Madinah**.',
      'Perang **Badar** (2H) — kemenangan pertama umat Islam.',
      'Perang **Uhud** (3H) — pengajaran tentang ketaatan kepada pemimpin.',
      '**Perjanjian Hudaibiyah** (6H) dan **Fathu Makkah** (8H).'
    ]],
    ['Akhlak: Remaja Muslim', [
      'Remaja perlu menjaga pergaulan mengikut batas syarak.',
      'Menjauhi gejala sosial: dadah, vape, lumba haram, buli.',
      'Menggunakan masa dengan berfaedah.',
      'Menjaga maruah diri dan keluarga.'
    ]]
  ],
  quiz: [
    ['Lam ta\'rif bertemu huruf syamsiah dibaca dengan hukum', ['idgham syamsi', 'izhar qamari', 'ikhfa\'', 'iqlab'], ''],
    ['Huruf qalqalah ialah', ['ق ط ب ج د', 'ي ر م ل و ن', 'ء ه ع ح غ خ', 'ص ض ط ظ'], ''],
    ['Ketetapan Allah sejak azali dinamakan', ['qada\'', 'qadar', 'ikhtiar', 'tawakal'], ''],
    ['Titian yang merentangi neraka dinamakan', ['sirat', 'mizan', 'mahsyar', 'barzakh'], ''],
    ['Alam selepas mati sebelum kiamat dinamakan', ['alam barzakh', 'alam rahim', 'alam mahsyar', 'alam dunia'], ''],
    ['Bilangan asnaf zakat ialah', ['8', '5', '6', '10'], ''],
    ['Syarat zakat harta ialah cukup nisab dan', ['haul', 'baligh sahaja', 'berkahwin', 'bermusafir'], ''],
    ['Perkara yang membatalkan puasa ialah', ['makan dengan sengaja', 'makan kerana terlupa', 'mandi', 'bersugi'], ''],
    ['Rukun puasa ialah niat dan', ['menahan diri daripada perkara yang membatalkan', 'bersahur', 'berbuka', 'solat tarawih'], ''],
    ['Bangunan pertama yang dibina oleh Rasulullah di Madinah ialah', ['Masjid Nabawi', 'Kaabah', 'Masjid al-Aqsa', 'Pasar Madinah'], 'Masjid Quba\' dibina dalam perjalanan; Masjid Nabawi dibina di Madinah.'],
    ['Golongan penduduk Madinah yang membantu Muhajirin dikenali sebagai', ['Ansar', 'Quraisy', 'Badwi', 'Yahudi'], ''],
    ['Perang pertama antara umat Islam dan musyrikin Mekah ialah', ['Perang Badar', 'Perang Uhud', 'Perang Khandak', 'Perang Tabuk'], ''],
    ['Pengajaran utama Perang Uhud ialah', ['mentaati arahan pemimpin', 'membanyakkan harta', 'mengelakkan peperangan', 'menyerang dahulu'], ''],
    ['Pembukaan kota Mekah (Fathu Makkah) berlaku pada tahun', ['8 Hijrah', '2 Hijrah', '6 Hijrah', '10 Hijrah'], ''],
    ['Huruf ra yang berbaris bawah dibaca', ['nipis (tarqiq)', 'tebal (tafkhim)', 'berdengung', 'melantun'], '']
  ]
},
pm: {
  chapters: [
    ['Kepimpinan dan Tanggungjawab', [
      'Ciri pemimpin baik: jujur, adil, berani membuat keputusan, mendengar pendapat.',
      'Pemimpin menjadi contoh (role model) kepada orang lain.',
      'Tanggungjawab terhadap tugasan yang diamanahkan.',
      'Nilai: amanah, keadilan, keberanian.'
    ]],
    ['Integriti dan Antirasuah', [
      '**Integriti** bermaksud melakukan perkara yang betul walaupun tiada siapa yang melihat.',
      '**Rasuah** ialah memberi atau menerima suapan untuk kepentingan diri; menyalahi undang-undang.',
      'Laporkan rasuah kepada **Suruhanjaya Pencegahan Rasuah Malaysia (SPRM)**.',
      'Nilai: jujur, amanah, berprinsip.'
    ]],
    ['Hidup Bermasyarakat', [
      'Menghormati jiran dan menjaga keharmonian kejiranan.',
      'Menyertai program Rukun Tetangga dan gotong-royong.',
      'Membantu golongan kurang upaya dan warga emas.',
      'Nilai: prihatin, kasih sayang, kerjasama.'
    ]],
    ['Kesejahteraan Negara', [
      'Mematuhi undang-undang dan peraturan negara.',
      'Menjaga keamanan dan menolak keganasan.',
      'Menyumbang kepada pembangunan negara melalui pendidikan dan kerjaya.',
      'Nilai: patriotisme, kesyukuran, tanggungjawab.'
    ]]
  ],
  quiz: [
    ['Badan yang bertanggungjawab membanteras rasuah di Malaysia ialah', ['SPRM', 'JPJ', 'KKM', 'JKR'], ''],
    ['Melakukan perkara betul walaupun tidak diperhatikan menunjukkan', ['integriti', 'keegoan', 'kemalasan', 'kebebasan'], ''],
    ['Ciri pemimpin yang baik ialah', ['adil dan mendengar pendapat', 'pentingkan diri', 'suka memerintah tanpa alasan', 'pilih kasih'], ''],
    ['Menerima wang supaya meluluskan permohonan yang tidak layak ialah', ['rasuah', 'derma', 'hadiah biasa', 'zakat'], ''],
    ['Program yang memupuk semangat kejiranan ialah', ['Rukun Tetangga', 'Rukun Islam', 'Rukun Iman', 'Rukun Solat'], ''],
    ['Membantu warga emas melintas jalan menunjukkan nilai', ['prihatin', 'tamak', 'angkuh', 'malas'], ''],
    ['Contoh sikap patriotik ialah', ['menghormati lagu Negaraku', 'membakar bendera', 'merosakkan harta awam', 'mengkritik tanpa asas'], ''],
    ['Mematuhi undang-undang jalan raya menunjukkan nilai', ['tanggungjawab', 'keberanian melulu', 'kebebasan mutlak', 'kemewahan'], ''],
    ['Pemimpin yang melaksanakan tugas dengan jujur bersifat', ['amanah', 'boros', 'cuai', 'sombong'], ''],
    ['Tindakan yang wajar jika ditawarkan rasuah ialah', ['menolak dan melaporkan', 'menerima secara senyap', 'berkongsi dengan rakan', 'meminta jumlah lebih'], ''],
    ['Kesyukuran terhadap keamanan negara boleh ditunjukkan dengan', ['menjaga perpaduan', 'menimbulkan isu perkauman', 'menyertai rusuhan', 'menyebarkan fitnah'], ''],
    ['Gotong-royong memupuk nilai', ['kerjasama', 'persaingan', 'individualisme', 'pengasingan'], '']
  ]
},
rbt: {
  chapters: [
    ['Reka Bentuk Produk dan Komersialan', [
      'Produk direka berdasarkan keperluan pengguna dan kajian pasaran.',
      'Ciri produk berkualiti: berfungsi, ergonomik, estetik, selamat, kos efektif.',
      '**Hak harta intelek**: paten, cap dagangan, hak cipta, reka bentuk perindustrian.',
      'Pengkomersialan: penetapan harga, promosi, pembungkusan dan pemasaran.'
    ]],
    ['Ergonomik dan Antropometri', [
      '**Ergonomik** ialah reka bentuk yang selesa dan selamat untuk pengguna.',
      '**Antropometri** ialah ukuran badan manusia yang digunakan dalam reka bentuk.',
      'Contoh: ketinggian meja dan kerusi sesuai dengan saiz pelajar.',
      'Reka bentuk yang tidak ergonomik boleh menyebabkan sakit belakang dan keletihan.'
    ]],
    ['Reka Bentuk Aplikasi', [
      'Aplikasi mudah alih direka untuk menyelesaikan masalah harian.',
      'Proses: kenal pasti masalah, lakar papan cerita (storyboard), bina antara muka, uji.',
      'Antara muka pengguna (UI) mesti mudah difahami dan menarik.',
      'Pengalaman pengguna (UX) menekankan kemudahan penggunaan.'
    ]],
    ['Sistem Kawalan dan Pemasangan', [
      'Sistem kawalan: **input → proses → output**.',
      'Sistem kawalan **gelung terbuka** (tiada maklum balas) dan **gelung tertutup** (ada maklum balas — contoh peti sejuk dengan termostat).',
      'Penderia: penderia cahaya (LDR), penderia suhu (termistor), penderia bunyi.',
      'Mikropengawal boleh diprogram untuk mengawal output.'
    ]]
  ],
  quiz: [
    ['Ukuran badan manusia yang digunakan dalam reka bentuk dipanggil', ['antropometri', 'ergonomik', 'estetik', 'tipografi'], ''],
    ['Reka bentuk yang selesa dan selamat digunakan dipanggil', ['ergonomik', 'estetik', 'komersial', 'tradisional'], ''],
    ['Hak eksklusif ke atas ciptaan baharu dilindungi melalui', ['paten', 'cap dagangan', 'lesen memandu', 'sijil kelahiran'], ''],
    ['Simbol atau logo jenama dilindungi melalui', ['cap dagangan', 'paten', 'hak cipta lagu', 'insurans'], ''],
    ['Peti sejuk dengan termostat ialah contoh sistem kawalan', ['gelung tertutup', 'gelung terbuka', 'manual', 'mekanikal sahaja'], ''],
    ['Penderia yang mengesan keamatan cahaya ialah', ['LDR', 'termistor', 'mikrofon', 'suis'], ''],
    ['Penderia suhu ialah', ['termistor', 'LDR', 'LED', 'diod'], ''],
    ['Susunan sistem kawalan yang betul ialah', ['input → proses → output', 'output → proses → input', 'proses → input → output', 'input → output → proses'], ''],
    ['Lakaran urutan skrin aplikasi dipanggil', ['papan cerita (storyboard)', 'carta Gantt', 'pelan lantai', 'bentangan'], ''],
    ['UX dalam reka bentuk aplikasi merujuk kepada', ['pengalaman pengguna', 'kelajuan internet', 'bilangan warna', 'saiz fail'], ''],
    ['Ciri produk berkualiti ialah', ['berfungsi dan selamat', 'mahal tanpa sebab', 'sukar digunakan', 'cepat rosak'], ''],
    ['Kajian pasaran dijalankan untuk', ['mengetahui keperluan pengguna', 'menaikkan harga', 'menyembunyikan produk', 'mengurangkan kualiti'], '']
  ]
},
ask: {
  chapters: [
    ['Struktur Data dan Fungsi', [
      '**Senarai (list)/tatasusunan** menyimpan banyak nilai dalam satu pemboleh ubah: markah = [70, 85, 90].',
      'Indeks bermula dari **0**: markah[0] = 70.',
      '**Fungsi** ialah blok kod yang boleh digunakan semula; dalam Python ditakrif dengan `def`.',
      'Parameter menerima nilai input; `return` memulangkan output.'
    ]],
    ['Algoritma Carian dan Isihan', [
      '**Carian linear**: menyemak setiap item satu persatu.',
      '**Carian binari**: hanya untuk senarai yang telah diisih; membahagi dua senarai setiap langkah.',
      '**Isihan buih (bubble sort)**: membandingkan dua item bersebelahan dan menukar jika tidak tertib.',
      'Isihan memudahkan carian dan paparan data.'
    ]],
    ['Pangkalan Data Asas', [
      'Pangkalan data menyimpan data secara tersusun dalam **jadual**.',
      '**Rekod** ialah satu baris; **medan** ialah satu lajur.',
      '**Kunci primer** mengenal pasti setiap rekod secara unik (contoh: nombor kad pengenalan).',
      'Pertanyaan (query) digunakan untuk mencari data tertentu.'
    ]],
    ['Etika dan Keselamatan Pengkomputeran', [
      'Ancaman: virus, perisian hasad (malware), pancingan data (phishing), penggodaman.',
      'Langkah keselamatan: perisian antivirus, tembok api (firewall), sandaran data (backup).',
      'Hak cipta perisian: jangan menggunakan perisian cetak rompak.',
      'Akta Jenayah Komputer 1997 melindungi daripada capaian tanpa kebenaran.'
    ]]
  ],
  quiz: [
    ['Dalam senarai [10, 20, 30], nilai pada indeks 1 ialah', ['20', '10', '30', '1'], 'Indeks bermula dari 0.'],
    ['Kata kunci untuk mentakrif fungsi dalam Python ialah', ['def', 'func', 'function', 'define'], ''],
    ['Carian binari hanya boleh dilakukan pada senarai yang', ['telah diisih', 'tidak tersusun', 'kosong', 'mempunyai nombor negatif'], ''],
    ['Carian yang menyemak setiap item satu persatu ialah', ['carian linear', 'carian binari', 'isihan buih', 'isihan pilihan'], ''],
    ['Isihan buih membandingkan', ['dua item bersebelahan', 'item pertama dan terakhir sahaja', 'item secara rawak', 'semua item serentak'], ''],
    ['Dalam pangkalan data, satu baris dipanggil', ['rekod', 'medan', 'jadual', 'kunci'], ''],
    ['Medan yang mengenal pasti setiap rekod secara unik ialah', ['kunci primer', 'kunci asing', 'medan nama', 'pertanyaan'], ''],
    ['E-mel palsu yang memperdaya pengguna memberi kata laluan ialah', ['phishing', 'firewall', 'backup', 'antivirus'], ''],
    ['Perisian atau perkakasan yang menyekat capaian tanpa kebenaran ke rangkaian ialah', ['tembok api', 'pelayar web', 'pemacu', 'enjin carian'], ''],
    ['Akta yang berkaitan dengan jenayah komputer di Malaysia ialah', ['Akta Jenayah Komputer 1997', 'Akta Pendidikan 1996', 'Akta Pengangkutan Jalan', 'Akta Kerja 1955'], ''],
    ['Menyalin data penting ke storan lain sebagai langkah keselamatan dipanggil', ['sandaran (backup)', 'format', 'penggodaman', 'pemampatan'], ''],
    ['Kata kunci untuk memulangkan nilai daripada fungsi ialah', ['return', 'print', 'input', 'break'], '']
  ]
},
psv: {
  chapters: [
    ['Komunikasi Visual', [
      'Komunikasi visual menyampaikan mesej melalui imej, simbol dan warna.',
      'Contoh: papan tanda, infografik, ikon, ilustrasi buku.',
      'Infografik menggabungkan data dan grafik supaya mudah difahami.',
      'Prinsip penegasan dan kontra menarik perhatian penonton.'
    ]],
    ['Seni Digital dan Multimedia', [
      'Seni digital dihasilkan menggunakan perisian komputer atau tablet.',
      'Imej **bitmap/raster** terdiri daripada piksel; imej **vektor** berasaskan garisan matematik dan boleh dibesarkan tanpa pecah.',
      'Animasi ringkas: urutan imej yang dipaparkan dengan pantas.',
      'Fotografi: komposisi seperti **petua satu pertiga (rule of thirds)**.'
    ]],
    ['Senibina dan Persekitaran', [
      'Seni bina tradisional Melayu: rumah panggung, tiang tinggi, bumbung panjang, ukiran kayu.',
      'Rumah Minangkabau di Negeri Sembilan dengan bumbung melengkung seperti tanduk kerbau.',
      'Rumah panjang di Sarawak didiami masyarakat Iban.',
      'Seni bina moden menekankan fungsi, bahan baharu dan kelestarian.'
    ]],
    ['Apresiasi dan Kritikan Seni', [
      'Model kritikan **Feldman**: **huraian** → **analisis** → **interpretasi** → **penilaian**.',
      'Tokoh seni Malaysia: Syed Ahmad Jamal, Abdullah Ariff, Ibrahim Hussein, Latiff Mohidin.',
      'Menghargai karya seni memupuk nilai estetika dan budaya.',
      'Kritikan perlu disokong dengan bukti visual.'
    ]]
  ],
  quiz: [
    ['Imej yang boleh dibesarkan tanpa menjadi kabur ialah imej', ['vektor', 'bitmap', 'raster', 'JPEG'], ''],
    ['Imej bitmap terdiri daripada', ['piksel', 'garisan vektor', 'lapisan 3D', 'poligon'], ''],
    ['Langkah pertama dalam model kritikan Feldman ialah', ['huraian', 'penilaian', 'interpretasi', 'analisis'], ''],
    ['Langkah terakhir dalam model kritikan Feldman ialah', ['penilaian', 'huraian', 'analisis', 'interpretasi'], ''],
    ['Rumah dengan bumbung melengkung seperti tanduk kerbau ialah rumah', ['Minangkabau', 'panjang', 'Melaka', 'Kutai'], ''],
    ['Rumah panjang di Sarawak didiami oleh masyarakat', ['Iban', 'Kadazandusun', 'Minangkabau', 'Bajau'], ''],
    ['Grafik yang menggabungkan data dan ilustrasi dipanggil', ['infografik', 'potret', 'catan', 'arca'], ''],
    ['Teknik komposisi fotografi yang membahagikan bingkai kepada sembilan petak ialah', ['rule of thirds', 'simetri sempurna', 'pointilisme', 'perspektif satu titik'], ''],
    ['Animasi terhasil daripada', ['urutan imej yang dipaparkan dengan pantas', 'satu imej statik', 'teks sahaja', 'bunyi latar'], ''],
    ['Seni bina tradisional Melayu dibina bertiang tinggi untuk', ['mengelak banjir dan binatang buas', 'menambah kos', 'menjadikan rumah gelap', 'menyukarkan pengudaraan'], ''],
    ['Papan tanda jalan ialah contoh', ['komunikasi visual', 'arca bebas', 'kraf tenunan', 'catan abstrak'], ''],
    ['Ibrahim Hussein terkenal sebagai', ['pelukis Malaysia', 'arkitek Jepun', 'ahli muzik', 'jurugambar Eropah'], '']
  ]
}
});
