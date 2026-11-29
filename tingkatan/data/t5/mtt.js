GT.add(5, 'mtt', [
['Sukatan Membulat', [
  '**Radian**: sudut dicangkum lengkok yang sama panjang dengan jejari. **π rad = 180°**; 1 rad ≈ 57.3°.',
  'Tukar: darjah → radian × π/180; radian → darjah × 180/π.',
  'Panjang lengkok **s = jθ** (θ dalam radian).',
  'Luas sektor **A = ½j²θ**.',
  'Luas tembereng = luas sektor − luas segi tiga = ½j²(θ − sin θ).',
  'Perentas: panjang = 2j sin(θ/2).',
  '💡 Pastikan kalkulator dalam mod radian apabila mengira sin θ dengan θ dalam radian.'
], [
  ['Tukarkan 180° kepada radian.', ['π rad', '2π rad', 'π/2 rad', '1 rad'], ''],
  ['Panjang lengkok bulatan berjejari 5 cm yang mencangkum 2 rad ialah', ['10 cm', '25 cm', '2.5 cm', '50 cm'], ''],
  ['Luas sektor berjejari 4 cm dengan sudut 1.5 rad ialah', ['12 cm²', '6 cm²', '24 cm²', '3 cm²'], ''],
  ['60° dalam radian ialah', ['π/3', 'π/6', 'π/2', '2π/3'], ''],
  ['Kipas berjejari 30 cm berputar 2π/3 rad. Jarak dilalui hujung bilah ialah', ['20π cm ≈ 62.8 cm', '10π cm', '60π cm', '30 cm'], '30 × 2π/3.', 1],
  ['Sektor berjejari 6 cm mempunyai luas 27 cm². Sudut sektor dalam radian ialah', ['1.5', '0.75', '4.5', '3'], '27 = ½(36)θ.', 1]
]],
['Pembezaan', [
  'Had: kecerunan tangen = had (δy/δx) apabila δx → 0. **Pembezaan prinsip pertama**.',
  'Petua: d/dx(axⁿ) = naxⁿ⁻¹; d/dx(pemalar) = 0.',
  '**Petua rantai**: dy/dx = dy/du × du/dx — d/dx (2x + 1)³ = 6(2x + 1)².',
  '**Petua hasil darab**: d(uv)/dx = u dv/dx + v du/dx. **Petua hasil bahagi**: d(u/v)/dx = (v du/dx − u dv/dx)/v².',
  'Kecerunan tangen; persamaan tangen y − y₁ = m(x − x₁); normal m₁m₂ = −1.',
  '**Titik pegun** dy/dx = 0: d²y/dx² > 0 minimum; < 0 maksimum.',
  '**Kadar perubahan terhubung**: dy/dt = dy/dx × dx/dt. **Perubahan kecil**: δy ≈ (dy/dx)δx.',
  '💡 Masalah pengoptimuman: ungkapkan dalam satu pemboleh ubah, bezakan, samakan dengan 0.'
], [
  ['Jika y = 3x⁴, maka dy/dx =', ['12x³', '3x³', '12x⁴', '4x³'], ''],
  ['Jika y = (2x + 1)³, maka dy/dx =', ['6(2x + 1)²', '3(2x + 1)²', '2(2x + 1)²', '6(2x + 1)³'], ''],
  ['Titik pegun bagi y = x² − 6x + 2 berlaku pada x =', ['3', '−3', '6', '2'], ''],
  ['Jika d²y/dx² > 0 di titik pegun, titik itu ialah', ['minimum', 'maksimum', 'lengkok balas', 'pintasan'], ''],
  ['Jejari belon bertambah pada kadar 0.5 cm s⁻¹. Kadar perubahan isi padu apabila j = 10 cm ialah (V = ⁴⁄₃πj³)', ['200π cm³ s⁻¹', '400π cm³ s⁻¹', '50π cm³ s⁻¹', '100π cm³ s⁻¹'], '4πj² × 0.5.', 1],
  ['Petani mempunyai 40 m pagar untuk segi empat tepat dengan luas maksimum. Dimensinya ialah', ['10 m × 10 m', '15 m × 5 m', '20 m × 0 m', '12 m × 8 m'], 'A = x(20 − x), maksimum x = 10.', 1]
]],
['Pengamiran', [
  'Pengamiran: proses songsang pembezaan.',
  '∫axⁿ dx = axⁿ⁺¹/(n + 1) + c, n ≠ −1. ∫(ax + b)ⁿ dx = (ax + b)ⁿ⁺¹/[a(n + 1)] + c.',
  'Pemalar c ditentukan menggunakan titik yang diberi.',
  '**Kamiran tentu** ∫ₐᵇ f(x) dx = F(b) − F(a).',
  'Sifat: ∫ₐᵇ f(x) dx = −∫ᵦₐ f(x) dx; ∫ₐᵇ kf(x) dx = k∫ₐᵇ f(x) dx.',
  '**Luas di bawah lengkung** = ∫ₐᵇ y dx (di atas paksi-x positif; di bawah negatif — ambil nilai mutlak). Luas antara paksi-y: ∫ x dy.',
  '**Isi padu kisaran** (paksi-x) = π∫ₐᵇ y² dx; (paksi-y) = π∫ x² dy.',
  '💡 Diberi kecerunan dy/dx, kamirkan untuk mendapat persamaan lengkung.'
], [
  ['∫ 6x² dx =', ['2x³ + c', '12x + c', '6x³ + c', '3x² + c'], ''],
  ['∫₀² 3x² dx =', ['8', '12', '6', '4'], ''],
  ['Isi padu kisaran mengelilingi paksi-x diberi oleh', ['π∫ y² dx', '∫ y dx', 'π∫ x dy', '2π∫ y dx'], ''],
  ['∫ (2x + 1)³ dx =', ['(2x + 1)⁴/8 + c', '(2x + 1)⁴/4 + c', '3(2x + 1)² + c', '(2x + 1)⁴ + c'], ''],
  ['Kecerunan lengkung dy/dx = 4x − 3 dan lengkung melalui (1, 5). Persamaan lengkung ialah', ['y = 2x² − 3x + 6', 'y = 2x² − 3x', 'y = 4x² − 3x + 4', 'y = 2x² + 3x'], '5 = 2 − 3 + c.', 1],
  ['Luas di bawah lengkung y = x² dari x = 0 hingga x = 3 ialah', ['9 unit²', '27 unit²', '3 unit²', '6 unit²'], '[x³/3]₀³.', 1]
]],
['Pilih Atur dan Gabungan', [
  '**Petua pendaraban**: m cara × n cara.',
  '**Faktorial** n! = n × (n − 1) × … × 1; 0! = 1.',
  '**Pilih atur** (susunan penting): ⁿPᵣ = n!/(n − r)!.',
  'Pilih atur dengan objek serupa: n!/(a!b!…) — perkataan "MALAYSIA".',
  'Susunan bulatan: (n − 1)!.',
  '**Gabungan** (susunan tidak penting): ⁿCᵣ = n!/[r!(n − r)!]; ⁿCᵣ = ⁿCₙ₋ᵣ.',
  'Syarat: objek mesti bersebelahan (anggap satu unit), tidak boleh bersebelahan (jumlah − bersebelahan).',
  '💡 "Pilih jawatankuasa" → gabungan; "susun dalam barisan/pengerusi & setiausaha" → pilih atur.'
], [
  ['Bilangan cara menyusun 4 buku berlainan dalam satu baris ialah', ['24', '16', '4', '12'], ''],
  ['Bilangan cara memilih 2 orang daripada 5 ialah', ['10', '20', '25', '5'], ''],
  ['⁶P₂ =', ['30', '15', '36', '12'], ''],
  ['0! =', ['1', '0', 'tidak tertakrif', '∞'], ''],
  ['Bilangan cara menyusun huruf perkataan "KAKAK" ialah', ['10', '120', '20', '60'], '5!/(3!2!).', 1],
  ['Jawatankuasa 3 orang dipilih daripada 5 lelaki dan 4 perempuan dengan sekurang-kurangnya seorang perempuan. Bilangan cara ialah', ['74', '84', '10', '64'], '⁹C₃ − ⁵C₃ = 84 − 10.', 1]
]],
['Taburan Kebarangkalian', [
  'Pemboleh ubah rawak **diskret** (bilangan) dan **selanjar** (ukuran).',
  '**Taburan binomial** X ~ B(n, p): n cubaan tak bersandar, dua kesudahan, p tetap. P(X = r) = ⁿCᵣ pʳ qⁿ⁻ʳ, q = 1 − p.',
  'Min μ = np; varians σ² = npq; sisihan piawai √(npq).',
  '**Taburan normal** X ~ N(μ, σ²): lengkung loceng simetri pada μ; luas di bawah lengkung = 1.',
  '**Skor-z** Z = (X − μ)/σ → taburan normal piawai Z ~ N(0, 1); guna jadual/kalkulator untuk P(Z > z).',
  'P(Z > 0) = 0.5; P(Z < −a) = P(Z > a).',
  '💡 Aplikasi: anggaran bilangan pelajar yang mendapat markah melebihi nilai tertentu.'
], [
  ['Bagi X ~ B(10, 0.3), min X ialah', ['3', '0.3', '7', '2.1'], ''],
  ['Jika X ~ N(50, 4²), skor-z bagi X = 58 ialah', ['2', '8', '0.5', '−2'], ''],
  ['P(Z > 0) bagi taburan normal piawai ialah', ['0.5', '1', '0', '0.25'], ''],
  ['Varians bagi X ~ B(20, 0.5) ialah', ['5', '10', '2.5', '20'], 'npq.'],
  ['Kebarangkalian seorang pelajar lulus ialah 0.8. Daripada 3 pelajar, P(tepat 2 lulus) ialah', ['0.384', '0.64', '0.128', '0.512'], '³C₂(0.8)²(0.2).', 1],
  ['Tinggi pelajar N(160, 5²). Peratus pelajar lebih tinggi daripada 170 cm dengan P(Z > 2) = 0.0228 ialah', ['2.28%', '22.8%', '97.72%', '50%'], '', 1]
]],
['Fungsi Trigonometri', [
  'Sudut positif (lawan jam) & negatif; sudut dalam empat sukuan.',
  '**sek θ = 1/kos θ**, **kosek θ = 1/sin θ**, **kot θ = 1/tan θ**.',
  'Identiti asas: sin²θ + kos²θ = 1; 1 + tan²θ = sek²θ; 1 + kot²θ = kosek²θ.',
  'Rumus sudut majmuk: sin(A ± B) = sin A kos B ± kos A sin B; kos(A ± B) = kos A kos B ∓ sin A sin B.',
  'Sudut berganda: sin 2A = 2 sin A kos A; kos 2A = kos²A − sin²A = 2kos²A − 1 = 1 − 2sin²A; tan 2A = 2tan A/(1 − tan²A).',
  'Graf y = a sin bx + c: amplitud |a|, kala 360°/b, anjakan c; y = |sin x|.',
  '💡 Selesaikan persamaan trigonometri dalam julat diberi dengan sudut rujukan dan sukuan.'
], [
  ['sin²θ + kos²θ =', ['1', '0', 'tan²θ', 'sek²θ'], ''],
  ['Kala graf y = sin 2x ialah', ['180°', '360°', '90°', '720°'], ''],
  ['sek θ =', ['1/kos θ', '1/sin θ', '1/tan θ', 'sin θ/kos θ'], ''],
  ['sin 2A =', ['2 sin A kos A', 'sin²A − kos²A', '2 sin A', 'sin A + kos A'], ''],
  ['Selesaikan 2 sin x = 1 untuk 0° ≤ x ≤ 360°.', ['30° dan 150°', '30° sahaja', '60° dan 120°', '30° dan 330°'], '', 1],
  ['Diberi sin A = 3/5 (A tirus), nilai sin 2A ialah', ['24/25', '6/5', '12/25', '7/25'], '2(3/5)(4/5).', 1]
]],
['Pengaturcaraan Linear dan Kinematik', [
  '## Pengaturcaraan Linear',
  'Bina ketaksamaan daripada kekangan; lorek **rantau tersaur**.',
  '**Fungsi objektif** k = ax + by: cari nilai maksimum/minimum dengan garis k atau menguji bucu rantau.',
  '## Kinematik Gerakan Linear',
  'Sesaran s, halaju v = ds/dt, pecutan a = dv/dt = d²s/dt².',
  'Daripada a → v = ∫a dt; daripada v → s = ∫v dt.',
  'Zarah **berhenti seketika** apabila v = 0; halaju maksimum/minimum apabila a = 0.',
  '**Jumlah jarak** dilalui perlu mengambil kira perubahan arah (pecah selang pada v = 0).',
  '💡 Sesaran negatif bermaksud zarah berada di sebelah kiri titik tetap O.'
], [
  ['Jika s = t³ − 3t, halaju pada t = 2 ialah', ['9', '2', '12', '6'], 'v = 3t² − 3.'],
  ['Zarah berhenti seketika apabila', ['halaju sifar', 'pecutan sifar', 'sesaran sifar', 'masa sifar'], ''],
  ['Kawasan yang memuaskan semua kekangan dipanggil', ['rantau tersaur', 'fungsi objektif', 'garis k', 'paksi'], ''],
  ['Pecutan ialah', ['dv/dt', 'ds/dt', '∫v dt', 's/t'], ''],
  ['Kilang menghasilkan x unit A (untung RM5) dan y unit B (untung RM8). Bucu rantau tersaur: (0, 0), (20, 0), (10, 15), (0, 18). Keuntungan maksimum ialah', ['RM170', 'RM144', 'RM100', 'RM150'], '10(5) + 15(8) = 170.', 1],
  ['Halaju zarah v = 6t − t². Halaju maksimum ialah', ['9 m s⁻¹', '6 m s⁻¹', '3 m s⁻¹', '12 m s⁻¹'], 'a = 0 pada t = 3.', 1]
]]
]);
GT.more(5, 'mtt', {
0: [{d: 'box', t: 'Sukatan membulat', b: ['π rad = 180°', 'Panjang lengkok s = jθ', 'Luas sektor = ½j²θ', 'Luas tembereng = ½j²(θ − sin θ)']}],
1: [{d: 'table', cap: 'Petua pembezaan', h: ['Fungsi', 'Terbitan'], r: [['axⁿ', 'anxⁿ⁻¹'], ['uv', 'u dv/dx + v du/dx'], ['u/v', '(v du/dx − u dv/dx)/v²'], ['(ax + b)ⁿ', 'an(ax + b)ⁿ⁻¹']]}, {d: 'plot', cap: 'y = x³ − 3x: titik pegun di x = ±1', f: ['x*x*x-3*x', '3*x*x-3'], x: [-2.5, 2.5], y: [-4, 6], n: ['y', 'dy/dx'], pts: [[-1, 2, 'maks (−1, 2)'], [1, -2, 'min (1, −2)']]}],
2: [{d: 'plot', cap: 'Luas di bawah y = x² dari 0 hingga 2 = 8/3', f: ['x*x'], x: [0, 3], y: [0, 9], n: ['y = x²'], pts: [[2, 4, '(2, 4)']]}, {d: 'box', t: 'Pengamiran', b: ['∫axⁿ dx = axⁿ⁺¹/(n + 1) + c', '∫ₐᵇ f(x) dx = F(b) − F(a)', 'Isi padu kisaran V = π∫y² dx']}],
4: [{d: 'plot', cap: 'Taburan normal piawai Z', f: ['Math.exp(-x*x/2)/Math.sqrt(2*PI)'], x: [-3.5, 3.5], y: [0, 0.45], n: ['f(z)']}, {d: 'box', t: 'Taburan kebarangkalian', b: ['Binomial: P(X = r) = ⁿCᵣ pʳ qⁿ⁻ʳ', 'Min = np, varians = npq', 'Normal: Z = (X − μ)/σ', '68% dalam ±1σ, 95% dalam ±2σ']}],
5: [{d: 'plot', cap: 'Graf fungsi trigonometri', f: ['sin(x)', 'cos(x)'], x: [0, 6.283], y: [-1.5, 1.5], n: ['y = sin x', 'y = kos x']}, {d: 'box', t: 'Identiti asas', b: ['sin²x + kos²x = 1', '1 + tan²x = sek²x', 'sin 2x = 2 sin x kos x', 'kos 2x = kos²x − sin²x']}],
add: [
  ['Aplikasi Pembezaan: Kadar Perubahan dan Pengoptimuman', [
    {d: 'box', t: 'Kadar perubahan terhubung', b: ['dy/dt = dy/dx × dx/dt', 'Cth: bulatan j bertambah 2 cm/s; L = πj²', 'dL/dt = 2πj × 2; pada j = 5: 20π cm²/s']},
    {d: 'box', t: 'Perubahan kecil', b: ['δy ≈ (dy/dx) δx', 'Cth: y = x², x berubah 3 → 3.01', 'δy ≈ 2(3)(0.01) = 0.06']},
    {d: 'plot', cap: 'Pengoptimuman: luas pagar A = x(20 − x)', f: ['x*(20-x)'], x: [0, 20], y: [0, 110], n: ['A(x)'], pts: [[10, 100, 'maksimum (10, 100)']]},
    'Langkah pengoptimuman: bina fungsi → dA/dx = 0 → uji d²A/dx² (< 0 maksimum, > 0 minimum).',
    '💡 Pagar 40 m membentuk segi empat tepat: luas maksimum apabila ia segi empat sama.'
  ], [
    ['Titik pegun berlaku apabila', ['dy/dx = 0', 'y = 0', 'x = 0', 'd²y/dx² = 1'], ''],
    ['Jika d²y/dx² < 0 di titik pegun, titik itu ialah', ['maksimum', 'minimum', 'lengkok balas', 'asalan'], ''],
    ['Petua rantai bagi kadar terhubung ialah', ['dy/dt = dy/dx × dx/dt', 'dy/dt = dy/dx + dx/dt', 'dy/dt = dx/dy', 'dy/dt = y/t'], ''],
    ['Bagi A = x(20 − x), dA/dx ialah', ['20 − 2x', '20 − x', '2x − 20', 'x²'], ''],
    ['Jejari sfera bertambah 0.1 cm/s. Kadar pertambahan isi padu apabila j = 3 cm ialah', ['3.6π cm³/s', '0.4π cm³/s', '36π cm³/s', '1.2π cm³/s'], 'dV/dt = 4πj² × 0.1.', 1],
    ['Kotak tanpa penutup dibuat daripada kepingan 12 cm × 12 cm dengan memotong segi empat x di setiap sudut. Isi padu V = x(12 − 2x)². Nilai x untuk isi padu maksimum ialah', ['2 cm', '6 cm', '3 cm', '1 cm'], 'dV/dx = (12−2x)(12−6x) = 0.', 1]
  ]]
]
});
GT.more(5, 'mtt', {add: [
  ['Pengamiran: Luas dan Isi Padu Kisaran', [
    {d: 'box', t: 'Luas di bawah lengkung', b: ['Luas = ∫ₐᵇ y dx (paksi-x)', 'Luas = ∫ₐᵇ x dy (paksi-y)', 'Bahagian di bawah paksi-x memberi nilai negatif — ambil nilai mutlak']},
    {d: 'plot', cap: 'Luas antara y = 4 − x² dan paksi-x', f: ['4-x*x'], x: [-2.5, 2.5], y: [-1, 5], n: ['y = 4 − x²'], pts: [[-2, 0, '−2'], [2, 0, '2']]},
    {d: 'box', t: 'Contoh', b: ['∫₋₂² (4 − x²) dx = [4x − x³/3]₋₂²', '= (8 − 8/3) − (−8 + 8/3)', '= 32/3 unit²']},
    {d: 'box', t: 'Isi padu kisaran', b: ['Kisar pada paksi-x: V = π∫ₐᵇ y² dx', 'Kisar pada paksi-y: V = π∫ₐᵇ x² dy', 'Cth: y = x, 0 ≤ x ≤ 3 → V = π[x³/3]₀³ = 9π (kon)']},
    {d: 'table', cap: 'Luas antara dua lengkung', h: ['Langkah', 'Tindakan'], r: [['1', 'cari titik persilangan'], ['2', 'kenal pasti lengkung atas'], ['3', 'Luas = ∫ (atas − bawah) dx']]},
    '💡 Lakar graf dahulu untuk menentukan had dan bahagian mana di atas/bawah.'
  ], [
    ['Luas di bawah lengkung y = f(x) dari a ke b ialah', ['∫ₐᵇ y dx', '∫ₐᵇ x dx', 'dy/dx', 'π∫ y dx'], ''],
    ['Isi padu kisaran pada paksi-x ialah', ['π∫ y² dx', '∫ y dx', 'π∫ x dy', '2π∫ y dx'], ''],
    ['∫₀² 3x² dx bersamaan', ['8', '12', '6', '4'], ''],
    ['∫₋₂² (4 − x²) dx bersamaan', ['32/3', '16/3', '8', '0'], ''],
    ['Luas antara dua lengkung = ∫ (atas − bawah) dx. Langkah pertama ialah', ['cari titik persilangan', 'kisar graf', 'bezakan', 'darab π'], ''],
    ['Bahagian kawasan di bawah paksi-x memberi kamiran', ['negatif', 'positif', 'sifar', 'tak tertakrif'], ''],
    ['Isi padu apabila y = x (0 ≤ x ≤ 3) dikisar 360° pada paksi-x ialah', ['9π', '3π', '27π', '9'], '', 1],
    ['Luas antara y = x² dan y = x (0 ≤ x ≤ 1) ialah', ['1/6', '1/2', '1/3', '1'], '∫(x − x²)dx = 1/2 − 1/3.', 1],
    ['∫₀^π sin x dx bersamaan', ['2', '0', '1', 'π'], '[−kos x]₀^π.', 1],
    ['Luas di bawah y = x² − 1 dari x = 0 hingga x = 1 (sebenar) ialah', ['2/3', '−2/3', '1/3', '0'], 'Kamiran −2/3, ambil mutlak.', 1]
  ]]
]});
GT.more(5, 'mtt', {
0: [{d: 'table', cap: 'Darjah ↔ radian', h: ['Darjah', 'Radian'], r: [['30°', 'π/6'], ['45°', 'π/4'], ['60°', 'π/3'], ['90°', 'π/2'], ['180°', 'π'], ['360°', '2π']]}],
3: ['## Rajah & data',
  {d: 'table', cap: 'Nilai ⁿCᵣ (segi tiga Pascal)', h: ['n', 'r=0', 'r=1', 'r=2', 'r=3', 'r=4'], r: [['1', '1', '1', '', '', ''], ['2', '1', '2', '1', '', ''], ['3', '1', '3', '3', '1', ''], ['4', '1', '4', '6', '4', '1']]},
  {d: 'box', t: 'Kes khas pilihatur', b: ['Susunan bulat: (n − 1)!', 'Objek serupa: n! ÷ (p! q!)', 'Dua objek bersebelahan: anggap satu unit, × 2!']},
  'Gunakan pendekatan pelengkap: "sekurang-kurangnya satu" = jumlah − "tiada".'],
6: ['## Rajah & data',
  {d: 'plot', cap: 'Pengaturcaraan linear: rantau tersaur', f: ['10-x', '(12-x)/3', '0*x+1'], x: [0, 12], y: [0, 10], n: ['x + y = 10', 'x + 3y = 12', 'y = 1'], pts: [[9, 1, '(9, 1)']]},
  {d: 'box', t: 'Kinematik (pembezaan & pengamiran)', b: ['v = ds/dt, a = dv/dt', 's = ∫v dt, v = ∫a dt', 'Zarah berhenti seketika apabila v = 0']},
  'Nilai optimum fungsi objektif berlaku di bucu rantau tersaur.']
});
// Soalan pengiraan SPM (dijana & disemak)
GT.more(5, 'mtt', {q: {"0":[["Panjang lengkok bulatan berjejari 13 cm yang mencangkum sudut 1.5 rad di pusat ialah",["19.5 cm","126.75 cm","8.67 cm","39 cm"],"s = jθ."],
  ["Panjang lengkok bulatan berjejari 9 cm yang mencangkum sudut 0.5 rad di pusat ialah",["4.5 cm","20.25 cm","18 cm","9 cm"],"s = jθ."],
  ["Panjang lengkok bulatan berjejari 15 cm yang mencangkum sudut 2 rad di pusat ialah",["30 cm","225 cm","7.5 cm","60 cm"],"s = jθ."],
  ["Panjang lengkok bulatan berjejari 8 cm yang mencangkum sudut 2.5 rad di pusat ialah",["20 cm","80 cm","3.2 cm","40 cm"],"s = jθ."],
  ["Panjang lengkok bulatan berjejari 5 cm yang mencangkum sudut 0.8 rad di pusat ialah",["4 cm","10 cm","6.25 cm","8 cm"],"s = jθ."],
  ["Panjang lengkok bulatan berjejari 11 cm yang mencangkum sudut 1.5 rad di pusat ialah",["16.5 cm","90.75 cm","7.33 cm","33 cm"],"s = jθ."],
  ["Luas sektor berjejari 7 cm dengan sudut 0.5 rad ialah",["12.25 cm²","24.5 cm²","3.5 cm²","1.75 cm²"],"L = ½j²θ."],
  ["Luas sektor berjejari 7 cm dengan sudut 1.5 rad ialah",["36.75 cm²","73.5 cm²","10.5 cm²","5.25 cm²"],"L = ½j²θ."],
  ["Luas sektor berjejari 10 cm dengan sudut 1.5 rad ialah",["75 cm²","150 cm²","15 cm²","7.5 cm²"],"L = ½j²θ."],
  ["Luas sektor berjejari 2 cm dengan sudut 1.2 rad ialah",["2.4 cm²","4.8 cm²","1.2 cm²","3.4 cm²"],"L = ½j²θ."]],"1":[["Diberi y = 3x⁴. Nilai dy/dx apabila x = 3 ialah",["324","243","972","325"],"dy/dx = 12x³."],
  ["Diberi y = 3x². Nilai dy/dx apabila x = 2 ialah",["12","24","6","13"],"dy/dx = 6x."],
  ["Diberi y = 4x⁴. Nilai dy/dx apabila x = 2 ialah",["128","64","256","96"],"dy/dx = 16x³."],
  ["Diberi y = 6x⁴. Nilai dy/dx apabila x = 3 ialah",["648","486","1 944","649"],"dy/dx = 24x³."],
  ["Diberi y = 4x². Nilai dy/dx apabila x = 2 ialah",["16","32","8","17"],"dy/dx = 8x."],
  ["Diberi y = 5x³. Nilai dy/dx apabila x = 1 ialah",["15","5","10","16"],"dy/dx = 15x²."],
  ["Diberi y = 6x². Nilai dy/dx apabila x = 2 ialah",["24","48","12","25"],"dy/dx = 12x."],
  ["Koordinat-x titik pegun bagi y = 2x² − 4x ialah",["1","2","−1","8"],"dy/dx = 4x − 4 = 0.",1],
  ["Koordinat-x titik pegun bagi y = x² − 8x ialah",["4","8","−4","5"],"dy/dx = 2x − 8 = 0.",1],
  ["Koordinat-x titik pegun bagi y = 3x² − 8x ialah",["1.33","2.67","−1.33","24"],"dy/dx = 6x − 8 = 0.",1],
  ["Koordinat-x titik pegun bagi y = 3x² − 18x ialah",["3","6","−3","54"],"dy/dx = 6x − 18 = 0.",1]],"2":[["Nilai ∫₀^3 12x² dx ialah",["108","72","324","109"],"[12xⁿ⁺¹/(n + 1)] dari 0 ke 3."],
  ["Nilai ∫₀^3 3x² dx ialah",["27","18","81","28"],"[3xⁿ⁺¹/(n + 1)] dari 0 ke 3."],
  ["Nilai ∫₀^1 12x² dx ialah",["4","12","24","5"],"[12xⁿ⁺¹/(n + 1)] dari 0 ke 1."],
  ["Nilai ∫₀^3 12x³ dx ialah",["243","324","972","244"],"[12xⁿ⁺¹/(n + 1)] dari 0 ke 3."],
  ["Nilai ∫₀^1 12x dx ialah",["6","12","7","8"],"[12xⁿ⁺¹/(n + 1)] dari 0 ke 1."],
  ["Nilai ∫₀^1 6x² dx ialah",["2","6","12","3"],"[6xⁿ⁺¹/(n + 1)] dari 0 ke 1."],
  ["Nilai ∫₀^1 9x³ dx ialah",["2.25","9","27","3.25"],"[9xⁿ⁺¹/(n + 1)] dari 0 ke 1."]],"3":[["Bilangan susunan berbeza bagi semua huruf dalam perkataan \"BUKU\" ialah",["12","24","16","6"],"n! dibahagi dengan faktorial huruf berulang."],
  ["Bilangan susunan berbeza bagi semua huruf dalam perkataan \"NEGARA\" ialah",["360","720","36","120"],"n! dibahagi dengan faktorial huruf berulang."],
  ["Bilangan susunan berbeza bagi semua huruf dalam perkataan \"TINGKAP\" ialah",["5 040","49","720","6 040"],"n! dibahagi dengan faktorial huruf berulang."],
  ["Bilangan susunan berbeza bagi semua huruf dalam perkataan \"PADI\" ialah",["24","16","6","25"],"n! dibahagi dengan faktorial huruf berulang."],
  ["Bilangan susunan berbeza bagi semua huruf dalam perkataan \"KAKAK\" ialah",["10","120","25","24"],"n! dibahagi dengan faktorial huruf berulang."],
  ["Bilangan susunan berbeza bagi semua huruf dalam perkataan \"SEKOLAH\" ialah",["5 040","49","720","6 040"],"n! dibahagi dengan faktorial huruf berulang."],
  ["6 orang duduk mengelilingi meja bulat. Bilangan susunan berbeza ialah",["120","720","24","36"],"Susunan bulat: (n − 1)!.",1],
  ["8 orang duduk mengelilingi meja bulat. Bilangan susunan berbeza ialah",["5 040","40 320","720","64"],"Susunan bulat: (n − 1)!.",1],
  ["9 orang duduk mengelilingi meja bulat. Bilangan susunan berbeza ialah",["40 320","362 880","5 040","81"],"Susunan bulat: (n − 1)!.",1],
  ["7 orang duduk mengelilingi meja bulat. Bilangan susunan berbeza ialah",["720","5 040","120","49"],"Susunan bulat: (n − 1)!.",1]],"4":[["X ~ B(10, 0.4). Min bagi X ialah",["4","2.4","6","2"],"Min = np."],
  ["X ~ B(14, 0.2). Min bagi X ialah",["2.8","2.24","11.2","1.67"],"Min = np."],
  ["X ~ B(37, 0.4). Min bagi X ialah",["14.8","8.88","22.2","3.85"],"Min = np."],
  ["X ~ B(46, 0.4). Min bagi X ialah",["18.4","11.04","27.6","4.29"],"Min = np."],
  ["X ~ B(30, 0.4). Min bagi X ialah",["12","7.2","18","3.46"],"Min = np."],
  ["X ~ B(34, 0.25). Min bagi X ialah",["8.5","6.38","25.5","2.92"],"Min = np."],
  ["X ~ B(60, 0.25). Varians bagi X ialah",["11.25","15","3.35","45"],"Varians = npq."],
  ["X ~ B(78, 0.2). Varians bagi X ialah",["12.48","15.6","3.53","62.4"],"Varians = npq."],
  ["X ~ B(22, 0.2). Varians bagi X ialah",["3.52","4.4","1.88","17.6"],"Varians = npq."],
  ["X ~ B(58, 0.2). Varians bagi X ialah",["9.28","11.6","3.05","46.4"],"Varians = npq."],
  ["X ~ B(22, 0.25). Varians bagi X ialah",["4.13","5.5","2.03","16.5"],"Varians = npq."],
  ["X ~ N(57, 16). Skor-z bagi X = 49 ialah",["−2","−8","2","−0.5"],"Z = (X − μ)/σ, σ = 4."],
  ["X ~ N(53, 64). Skor-z bagi X = 57 ialah",["0.5","4","−0.5","0.06"],"Z = (X − μ)/σ, σ = 8."],
  ["X ~ N(55, 64). Skor-z bagi X = 67 ialah",["1.5","12","−1.5","0.19"],"Z = (X − μ)/σ, σ = 8."],
  ["X ~ N(70, 64). Skor-z bagi X = 74 ialah",["0.5","4","−0.5","0.06"],"Z = (X − μ)/σ, σ = 8."],
  ["X ~ N(51, 16). Skor-z bagi X = 57 ialah",["1.5","6","−1.5","0.38"],"Z = (X − μ)/σ, σ = 4."]],"6":[["Sesaran zarah s = t² − 3t (m). Halaju zarah pada t = 2 s ialah",["1 m/s","−2 m/s","4 m/s","7 m/s"],"v = ds/dt = 2t − 3."],
  ["Sesaran zarah s = t² − 3t (m). Halaju zarah pada t = 3 s ialah",["3 m/s","0 m/s","6 m/s","9 m/s"],"v = ds/dt = 2t − 3."],
  ["Sesaran zarah s = t² − 8t (m). Halaju zarah pada t = 5 s ialah",["2 m/s","−15 m/s","10 m/s","18 m/s"],"v = ds/dt = 2t − 8."],
  ["Sesaran zarah s = t² − 4t (m). Halaju zarah pada t = 2 s ialah",["0 m/s","−4 m/s","4 m/s","8 m/s"],"v = ds/dt = 2t − 4."],
  ["Sesaran zarah s = t² − 2t (m). Halaju zarah pada t = 4 s ialah",["6 m/s","8 m/s","10 m/s","7 m/s"],"v = ds/dt = 2t − 2."],
  ["Sesaran zarah s = t² − 6t (m). Halaju zarah pada t = 1 s ialah",["−4 m/s","−5 m/s","2 m/s","8 m/s"],"v = ds/dt = 2t − 6."],
  ["Halaju zarah v = 6 − 2t (m/s). Zarah berhenti seketika pada t =",["3 s","6 s","1.5 s","12 s"],"v = 0.",1],
  ["Halaju zarah v = 20 − 2t (m/s). Zarah berhenti seketika pada t =",["10 s","20 s","5 s","40 s"],"v = 0.",1],
  ["Halaju zarah v = 10 − 2t (m/s). Zarah berhenti seketika pada t =",["5 s","10 s","2.5 s","20 s"],"v = 0.",1]]}});
