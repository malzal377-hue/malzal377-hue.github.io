# Genius Tingkatan

Nota dan ujian KSSM Tingkatan 1–5 (aplikasi web/PWA statik).

## Struktur
- `index.html`, `app.css`, `app.js` — aplikasi.
- `data/t{tingkatan}/{subjek}.js` — kandungan satu subjek:
  ```js
  GT.add(4, 'fz', [
    ['Tajuk bab', ['nota 1', '## Subtajuk', '💡 Tip'], [
      ['Soalan?', ['jawapan betul', 'salah', 'salah', 'salah'], 'penerangan'],
      ['Soalan KBAT?', ['betul', 'salah', 'salah', 'salah'], 'penerangan', 1]
    ]]
  ]);
  ```
  Jawapan betul sentiasa di tempat pertama (pilihan dikocok semasa ujian). Nilai `1` di hujung menandakan soalan KBAT.
- `data/index.js`, `data/files.js` — dijana; jangan sunting.

## Selepas mengubah kandungan
```
node tools/build-index.js
```
Skrip ini menyemak format data (4 pilihan berbeza, sekurang-kurangnya 6 ujian setiap subjek) dan menjana indeks serta senarai fail luar talian.

## Peperiksaan

- **Peperiksaan Pertengahan Tahun** (`#/t/{f}/{sid}/mula/pt`) — 30 soalan rawak daripada separuh pertama bab.
- **Peperiksaan Akhir Tahun** (`#/t/{f}/{sid}/mula/at`) — 30 soalan rawak daripada semua bab.
- **Kertas Percubaan SPM 1–5** (`#/spm/{sid}/k{n}`) — bagi subjek yang ada di Tingkatan 4 dan 5. Setiap kertas 40 soalan daripada bank soalan T4 + T5; susunan ditetapkan dengan *seed* supaya kertas yang sama sentiasa sama, dan setiap kertas mempunyai blok soalan unik (`paperFrom` dalam `app.js`).
- Mod peperiksaan: bermasa (1.5 minit/soalan), tiada maklum balas sehingga kertas dihantar, navigasi nombor soalan, gred skala SPM.
- Rekod disimpan dengan kunci `spm/{sid}/k{n}` dan `{f}/{sid}/pt|at`.

## Menambah soalan pada bab sedia ada

```js
GT.more(4, 'sj', {q: {
  0: [['Soalan?', ['betul', 'salah', 'salah', 'salah'], 'penerangan', 1]]
}});
```

- Kunci `q` menambah soalan pada bab mengikut indeks (bab baharu ditambah dengan `add`, nota dengan indeks bab).
- `tools/build-index.js` menolak soalan berulang (soalan + jawapan sama) dalam subjek yang sama.
- Soalan pengiraan (Matematik, Matematik Tambahan, Fizik, Kimia, Prinsip Perakaunan, Ekonomi) dijana dengan jawapan yang dikira, bukan ditulis tangan.
