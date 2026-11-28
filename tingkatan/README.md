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
