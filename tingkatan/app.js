/* Genius Tingkatan — nota & ujian KSSM Tingkatan 1–5
 * Data: data/index.js (dijana oleh tools/build-index.js) + data/t{tingkatan}/{subjek}.js
 * Format bab: [tajuk, [nota...], [[soalan, [betul, salah, salah, salah], penerangan, kbat?], ...]]
 */
(function () {
  'use strict';

  var SUBJECTS = {
    bm:  { name: 'Bahasa Melayu', icon: '📖', color: '#ffe3e3' },
    bi:  { name: 'Bahasa Inggeris', icon: '🔤', color: '#e0ecff' },
    mt:  { name: 'Matematik', icon: '➗', color: '#fff1cc' },
    sn:  { name: 'Sains', icon: '🔬', color: '#dcf7e9' },
    sj:  { name: 'Sejarah', icon: '🏛️', color: '#f6e6d6' },
    gg:  { name: 'Geografi', icon: '🌏', color: '#d9f3f7' },
    pi:  { name: 'Pendidikan Islam', icon: '🕌', color: '#e2f5df' },
    pm:  { name: 'Pendidikan Moral', icon: '🤝', color: '#fde6f3' },
    rbt: { name: 'Reka Bentuk dan Teknologi', icon: '🛠️', color: '#ece6ff' },
    ask: { name: 'Asas Sains Komputer', icon: '💻', color: '#e3e9f7' },
    psv: { name: 'Pendidikan Seni Visual', icon: '🎨', color: '#ffe9dc' },
    pjk: { name: 'Pendidikan Jasmani dan Kesihatan', icon: '⚽', color: '#dff5e6' },
    mz:  { name: 'Pendidikan Muzik', icon: '🎵', color: '#f0e4ff' },
    ba:  { name: 'Bahasa Arab', icon: '🔠', color: '#e6f2e0' },
    fz:  { name: 'Fizik', icon: '⚛️', color: '#e0ecff' },
    km:  { name: 'Kimia', icon: '⚗️', color: '#f3e3ff' },
    bio: { name: 'Biologi', icon: '🧬', color: '#dcf7e9' },
    mtt: { name: 'Matematik Tambahan', icon: '📐', color: '#fff1cc' },
    pp:  { name: 'Prinsip Perakaunan', icon: '📒', color: '#e6f0dd' },
    ek:  { name: 'Ekonomi', icon: '📈', color: '#dff3ec' },
    pn:  { name: 'Perniagaan', icon: '💼', color: '#f3eadf' },
    sk:  { name: 'Sains Komputer', icon: '🖥️', color: '#e3e9f7' },
    ti:  { name: 'Tasawwur Islam', icon: '☪️', color: '#e2f5df' },
    pqs: { name: 'Pendidikan Al-Quran dan As-Sunnah', icon: '📗', color: '#e2f5df' },
    psi: { name: 'Pendidikan Syariah Islam', icon: '⚖️', color: '#e2f5df' },
    kmk: { name: 'Kesusasteraan Melayu Komunikatif', icon: '✒️', color: '#ffe3e3' },
    ss:  { name: 'Sains Sukan', icon: '🏃', color: '#dff5e6' },
    gkt: { name: 'Grafik Komunikasi Teknikal', icon: '📏', color: '#ece6ff' },
    rc:  { name: 'Reka Cipta', icon: '💡', color: '#fff4d6' },
    pt:  { name: 'Pertanian', icon: '🌱', color: '#e3f5d8' },
    srt: { name: 'Sains Rumah Tangga', icon: '🏠', color: '#fde9dc' }
  };
  var FORMS = {
    1: { art: '📚', tint: '#e8ecff', border: '#aab8ff', theme: 'Asas yang kukuh' },
    2: { art: '🌏', tint: '#fff2cf', border: '#ffd77a', theme: 'Teroka & kembangkan' },
    3: { art: '🧑‍🏫', tint: '#efe6ff', border: '#c3a9ff', theme: 'Bersedia untuk PT3/PBS' },
    4: { art: '🧪', tint: '#dcf7ec', border: '#8fdcbc', theme: 'Menuju SPM' },
    5: { art: '🎓', tint: '#ffe6e0', border: '#f4a99a', theme: 'Tahun SPM' }
  };
  var FULL_LEN = 20, MIX_LEN = 20, KBAT_LEN = 15;
  var SPM_PAPERS = 5, SPM_LEN = 40, EXAM_LEN = 30, MIN_PER_Q = 1.5;
  var EXAMS = { pt: { name: 'Peperiksaan Pertengahan Tahun', icon: '📝', desc: 'bab separuh pertama' }, at: { name: 'Peperiksaan Akhir Tahun', icon: '🎓', desc: 'semua bab' } };

  // ---------- Data ----------
  var DATA = {};          // DATA[f][sid] = chapters
  var INDEX = null;       // INDEX[f] = [{id, ch:[titles], q, k, v}]
  window.GT = {
    add: function (f, sid, chapters) { (DATA[f] = DATA[f] || {})[sid] = chapters; },
    // Tambahan: {indeksBab: [nota tambahan...], add: [bab baharu...]}
    more: function (f, sid, x) {
      var chs = DATA[f] && DATA[f][sid]; if (!chs) return;
      Object.keys(x).forEach(function (k) {
        if (k === 'add') x.add.forEach(function (c) { chs.push(c); });
        else if (k === 'q') Object.keys(x.q).forEach(function (i) { if (chs[+i]) chs[+i][2] = (chs[+i][2] || []).concat(x.q[i]); });
        else if (chs[+k]) chs[+k][1] = chs[+k][1].concat(x[k]);
      });
    },
    setIndex: function (ix) { INDEX = ix; }
  };
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src;
      s.onload = res; s.onerror = function () { rej(new Error('Gagal memuatkan data. Semak sambungan internet.')); };
      document.head.appendChild(s);
    });
  }
  var idxP = null;
  function loadIndex() { if (!idxP) idxP = loadScript('data/index.js').then(function () { if (!INDEX) throw new Error('Indeks tiada'); return INDEX; }); return idxP; }
  function meta(f, sid) { return (INDEX[f] || []).filter(function (s) { return s.id === sid; })[0]; }
  var subjP = {};
  function loadSubject(f, sid) {
    var k = f + '/' + sid;
    if (DATA[f] && DATA[f][sid]) return Promise.resolve(DATA[f][sid]);
    if (!subjP[k]) subjP[k] = loadIndex().then(function () {
      var m = meta(f, sid); if (!m) throw new Error('Subjek tidak dijumpai');
      return loadScript('data/t' + f + '/' + sid + '.js?v=' + m.v);
    }).then(function () { return DATA[f][sid]; }, function (e) { delete subjP[k]; throw e; });
    return subjP[k];
  }
  function loadFormAll(f) { return loadIndex().then(function () { return Promise.all(INDEX[f].map(function (s) { return loadSubject(f, s.id); })); }); }

  // ---------- Storage ----------
  var PROFILES = [
    { id: 'anya', name: 'Anya', icon: '🌸', color: '#f8a5c2' },
    { id: 'damia', name: 'Damia', icon: '🦋', color: '#b6a1ff' },
    { id: 'dania', name: 'Dania', icon: '🌟', color: '#ffd77a' }
  ];
  function prof(name) { return PROFILES.filter(function (x) { return x.name === name || x.id === name; })[0]; }
  var KEY = 'genius-tingkatan:v1';
  var store = { read: {}, best: {}, hist: [], bestU: {}, cur: null };
  try { var raw = localStorage.getItem(KEY); if (raw) { var p = JSON.parse(raw); store.read = p.read || {}; store.best = p.best || {}; store.hist = p.hist || []; store.bestU = p.bestU || {}; store.cur = p.cur || null; } } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

  // ---------- Helpers ----------
  var app = document.getElementById('app');
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>'); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function grade(p) { return p >= 90 ? 'A+' : p >= 80 ? 'A' : p >= 70 ? 'A-' : p >= 65 ? 'B+' : p >= 60 ? 'B' : p >= 55 ? 'C+' : p >= 50 ? 'C' : p >= 45 ? 'D' : p >= 40 ? 'E' : 'G'; }
  function praise(p) { return p >= 90 ? 'Cemerlang! Teruskan usaha 🌟' : p >= 70 ? 'Bagus! Sedikit lagi ke puncak 💪' : p >= 50 ? 'Lulus. Ulang kaji nota dan cuba lagi 📖' : 'Jangan putus asa — baca nota dan cuba sekali lagi 🔁'; }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seeded(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function seededShuffle(a, seed) { var r = seeded(seed); a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // Kertas n: susunan tetap (seed) bagi setiap subjek; setiap kertas bermula pada tetingkap berbeza.
  function paperFrom(pool, key, n, len) {
    var sh = seededShuffle(pool, hashStr(key)), L = Math.min(len, sh.length), P = SPM_PAPERS;
    var core = sh.filter(function (x, i) { return i % P === n - 1; });          // soalan unik kertas ini
    var rest = sh.filter(function (x, i) { return i % P !== n - 1; });
    var off = Math.floor(rest.length * (n - 1) / P), extra = rest.slice(off).concat(rest.slice(0, off));
    return seededShuffle(core.concat(extra).slice(0, L), hashStr(key + '#' + n));
  }
  function spmSubjects() { var t5 = {}; (INDEX[5] || []).forEach(function (m) { t5[m.id] = m; }); return (INDEX[4] || []).filter(function (m) { return t5[m.id]; }).map(function (m) { return m.id; }); }
  function sum(arr, fn) { var n = 0; arr.forEach(function (x) { n += fn(x); }); return n; }
  function readCount(f, m) { var r = 0; for (var i = 0; i < m.ch.length; i++) if (store.read[f + '/' + m.id + '/' + i]) r++; return r; }
  function formPct(f) { var tot = sum(INDEX[f], function (m) { return m.ch.length; }), r = sum(INDEX[f], function (m) { return readCount(f, m); }); return tot ? Math.round(r * 100 / tot) : 0; }
  function bestOf(f, sid) { var b = null, pre = f + '/' + sid + '/'; for (var k in store.best) if (k.indexOf(pre) === 0 && (b === null || store.best[k] > b)) b = store.best[k]; return b; }
  function render(html) { app.innerHTML = html; window.scrollTo(0, 0); }
  function crumb(href, label) { return '<a class="crumb" href="' + href + '">‹ ' + esc(label) + '</a>'; }
  function fail(err) { render('<div class="panel empty">⚠️ ' + esc(err.message || err) + '<br><br><a class="btn ghost" href="#/">Kembali</a></div>'); }
  function noteHtml(n) {
    if (typeof n === 'object') return '<li class="vz">' + (window.GTViz ? GTViz.render(n) : '') + '</li>';
    if (n.indexOf('## ') === 0) return '<li class="nh">' + fmt(n.slice(3)) + '</li>';
    if (n.indexOf('💡') === 0) return '<li class="tip">' + fmt(n) + '</li>';
    return '<li>' + fmt(n) + '</li>';
  }

  // ---------- Views ----------
  function viewHome() {
    loadIndex().then(function () {
      var subj = 0, ch = 0, q = 0, k = 0;
      [1, 2, 3, 4, 5].forEach(function (f) { INDEX[f].forEach(function (m) { subj++; ch += m.ch.length; q += m.q; k += m.k; }); });
      var h = '<section class="hero"><div class="kicker">BELAJAR • FAHAM • UJI MINDA</div>' +
        '<h1>Jom Cemerlang,<br>Tingkatan 1–5!</h1>' +
        '<p>Nota terperinci setiap bab mengikut silibus KSSM, ujian setiap bab, peperiksaan pertengahan & akhir tahun, soalan KBAT dan 5 kertas percubaan SPM bagi setiap subjek SPM.</p>' +
        '<div class="deco" aria-hidden="true">🎓</div>' +
        '<div class="pills"><span class="pill"><b>' + subj + '</b>Subjek</span><span class="pill"><b>' + ch + '</b>Bab</span><span class="pill"><b>' + q + '</b>Soalan</span><span class="pill"><b>' + k + '</b>KBAT</span></div></section>';
      h += '<div class="stats"><div class="stat"><b>' + Object.keys(store.read).length + '</b><span>Bab dibaca</span></div>' +
        '<div class="stat"><b>' + store.hist.length + '</b><span>Ujian diambil</span></div>' +
        '<div class="stat"><b>' + Object.keys(store.best).length + '</b><span>Ujian berbeza</span></div></div>';
      h += '<div class="sec-title"><h2>Statistik anak</h2><a class="badge" href="#/statistik">Lihat semua ›</a></div><div class="prof-grid mini">' + PROFILES.map(function (P) { var x = statsOf(P.name); return '<a class="card prof-card" href="#/statistik/' + P.id + '" style="--pc:' + P.color + '"><div class="prof-ava">' + P.icon + '</div><h3>' + esc(P.name) + '</h3><span class="tiny">' + (x.n ? x.n + ' ujian · ' + x.avg + '%' : 'Belum mula') + '</span></a>'; }).join('') + '</div>';
      h += '<div class="sec-title"><h2>Tingkatan</h2><span class="badge">KSSM</span></div><div class="grid">';
      [1, 2, 3, 4, 5].forEach(function (f) {
        var F = FORMS[f], pct = formPct(f);
        h += '<a class="card" href="#/t/' + f + '"><div class="form-art" style="background:' + F.tint + ';border-color:' + F.border + '" aria-hidden="true">' + F.art + '</div>' +
          '<h3>Tingkatan ' + f + '</h3><span class="dash">' + INDEX[f].length + ' subjek</span>' +
          '<div class="bar" title="' + pct + '% nota dibaca"><i style="width:' + pct + '%"></i></div><span class="tiny">' + pct + '% nota dibaca</span></a>';
      });
      h += '</div>';
      h += '<a class="spm-banner" href="#/spm"><span class="sb-ico">🎯</span><span><b>Peperiksaan SPM</b><br><span class="tiny">' + spmSubjects().length * SPM_PAPERS + ' kertas percubaan bermasa · ' + spmSubjects().length + ' subjek · gred SPM</span></span><span class="chev">›</span></a>';
      h += '<p class="foot">Nota disusun mengikut topik utama DSKP KSSM sebagai ulang kaji. Sentiasa rujuk buku teks dan guru anda.<br>' +
        'Kemajuan disimpan dalam peranti ini sahaja. <button class="theme-btn" id="themeBtn">Tukar tema</button></p>';
      render(h); bindTheme();
    }, fail);
  }

  function viewForm(f) {
    loadIndex().then(function () {
      var list = INDEX[f];
      var h = crumb('#/', 'Utama') +
        '<div class="page-head"><div class="ico" style="background:' + FORMS[f].tint + '">' + FORMS[f].art + '</div><div><h1>Tingkatan ' + f + '</h1><p>' + esc(FORMS[f].theme) + ' · ' + list.length + ' subjek · ' + sum(list, function (m) { return m.ch.length; }) + ' bab</p></div></div>';
      h += '<div class="panel mix"><h3>📝 Ujian Campuran Tingkatan ' + f + '</h3><p class="tiny" style="margin:4px 0 12px">' + MIX_LEN + ' soalan rawak daripada semua subjek Tingkatan ' + f + '.</p>' +
        '<a class="btn" href="#/t/' + f + '/campuran">Mula ujian campuran</a></div>';
      if (f >= 4) h += '<a class="spm-banner" href="#/spm"><span class="sb-ico">🎯</span><span><b>Peperiksaan SPM</b><br><span class="tiny">' + SPM_PAPERS + ' kertas percubaan bermasa bagi setiap subjek SPM</span></span><span class="chev">›</span></a>';
      h += '<input class="search" id="q" type="search" placeholder="🔎 Cari subjek atau bab…" aria-label="Cari subjek atau bab">';
      h += '<div class="grid g3" id="subjGrid">';
      list.forEach(function (m) {
        var S = SUBJECTS[m.id] || { name: m.id, icon: '📘', color: '#eee' }, pct = Math.round(readCount(f, m) * 100 / m.ch.length), best = bestOf(f, m.id);
        var hay = (S.name + ' ' + m.ch.join(' ')).toLowerCase();
        h += '<a class="card subj" data-hay="' + esc(hay) + '" href="#/t/' + f + '/' + m.id + '"><div class="ico" style="background:' + S.color + '">' + S.icon + '</div>' +
          '<h3>' + esc(S.name) + '</h3><span class="meta">' + m.ch.length + ' bab · ' + (m.ch.length + 2) + ' ujian · ' + m.q + ' soalan</span>' +
          '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
          (best != null ? '<span class="score-tag">Terbaik: ' + best + '% (' + grade(best) + ')</span>' : '<span class="tiny">Belum diuji</span>') + '</a>';
      });
      h += '</div>';
      render(h);
      var q = document.getElementById('q');
      q.addEventListener('input', function () {
        var v = q.value.trim().toLowerCase();
        Array.prototype.forEach.call(document.querySelectorAll('#subjGrid .card'), function (c) { c.hidden = v && c.getAttribute('data-hay').indexOf(v) < 0; });
      });
    }, fail);
  }

  function bestFor(k) { return store.cur ? (store.bestU[store.cur] || {})[k] : store.best[k]; }
  function testTag(f, sid, t) { var b = bestFor(f + '/' + sid + '/' + t), P = prof(store.cur); return b != null ? '<span class="score-tag">' + (P ? P.icon + ' ' : '') + b + '% · ' + grade(b) + '</span>' : '<span class="tiny">Belum</span>'; }
  function whoChip() { var P = prof(store.cur); return P ? '<span class="who" style="background:' + P.color + '">' + P.icon + ' ' + esc(P.name) + '</span> ' : ''; }
  // ---------- Pilih nama sebelum ujian ----------
  function pickProfile(next, backHash) {
    var h = '<div class="panel picker"><div class="q-label">SEBELUM MULA</div><h2>Siapa yang menjawab?</h2><p class="tiny">Pilih nama — keputusan akan disimpan dalam statistik masing-masing.</p><div class="pick-grid">' +
      PROFILES.map(function (P) { return '<button class="pick' + (store.cur === P.name ? ' last' : '') + '" data-n="' + esc(P.name) + '" style="--pc:' + P.color + '"><span class="pick-ico">' + P.icon + '</span><b>' + esc(P.name) + '</b>' + (store.cur === P.name ? '<span class="tiny">terakhir dipilih</span>' : '') + '</button>'; }).join('') +
      '</div><a class="btn ghost" href="' + (backHash || '#/') + '">‹ Kembali</a></div>';
    render(h);
    Array.prototype.forEach.call(app.querySelectorAll('.pick'), function (b) {
      b.addEventListener('click', function () { store.cur = b.getAttribute('data-n'); save(); next(); });
    });
  }

  // Keep stored chapter IDs stable while displaying Form 5 Sejarah in KSSM order.
  var SEJARAH_T5 = [0, 1, 2, 3, 9, 10, 11, 12, 6, 13];
  function sejarahT5(f, sid) { return +f === 5 && sid === 'sj'; }
  function chapterNumber(f, sid, i) {
    return sejarahT5(f, sid) ? SEJARAH_T5.indexOf(i) + 1 : i + 1;
  }
  function chapterLabel(f, sid, i) {
    var n = chapterNumber(f, sid, i);
    return n ? 'Bab ' + n : 'Topik Tambahan';
  }
  function chapterOrder(f, sid, chs) {
    var ids = chs.map(function (_, i) { return i; });
    return sejarahT5(f, sid) ? SEJARAH_T5.filter(function (i) { return i < chs.length; }).concat(ids.filter(function (i) { return SEJARAH_T5.indexOf(i) < 0; })) : ids;
  }
  function midyearChapters(f, sid, chs) {
    return sejarahT5(f, sid) ? SEJARAH_T5.slice(0, 5).filter(function (i) { return i < chs.length; }).map(function (i) { return chs[i]; }) : chs.slice(0, Math.ceil(chs.length / 2));
  }
  function viewSubject(f, sid, tab) {
    loadSubject(f, sid).then(function (chs) {
      var S = SUBJECTS[sid], nq = sum(chs, function (c) { return (c[2] || []).length; });
      var nk = sum(chs, function (c) { return (c[2] || []).filter(function (q) { return q[3]; }).length; });
      var h = crumb('#/t/' + f, 'Tingkatan ' + f) +
        '<div class="page-head"><div class="ico" style="background:' + S.color + '">' + S.icon + '</div><div><h1>' + esc(S.name) + '</h1><p>Tingkatan ' + f + ' · ' + (sejarahT5(f, sid) ? SEJARAH_T5.length + ' bab KSSM + ' + (chs.length - SEJARAH_T5.length) + ' topik tambahan' : chs.length + ' bab') + ' · ' + nq + ' soalan · ' + nk + ' KBAT</p></div></div>' +
        '<div class="tabs" role="tablist"><button role="tab" data-tab="nota" aria-selected="' + (tab !== 'ujian') + '">📘 Nota</button><button role="tab" data-tab="ujian" aria-selected="' + (tab === 'ujian') + '">✏️ Ujian (' + (chs.length + 4) + ')</button></div>';
      if (tab !== 'ujian') {
        h += '<p class="sec-sub">Ketik bab untuk membaca nota. Tandakan apabila selesai, kemudian uji kefahaman anda.</p>';
        chapterOrder(f, sid, chs).forEach(function (i) {
          var c = chs[i], key = f + '/' + sid + '/' + i, done = !!store.read[key];
          h += '<details class="chapter' + (done ? ' done' : '') + '"><summary><span class="chap-no">' + (done ? '✓' : (chapterNumber(f, sid, i) || '+')) + '</span><span class="chap-title">' + fmt(c[0]) + '</span><span class="chev">›</span></summary>' +
            '<ul class="notes">' + c[1].map(noteHtml).join('') + '</ul>' +
            '<div class="chap-foot"><label class="mark"><input type="checkbox" data-key="' + key + '"' + (done ? ' checked' : '') + '> Saya sudah faham bab ini</label>' +
            ((c[2] || []).length ? '<a class="mini-btn" href="#/t/' + f + '/' + sid + '/mula/b' + i + '">✏️ Ujian ' + chapterLabel(f, sid, i) + '</a>' : '') + '</div></details>';
        });
      } else {
        h += '<div class="test-list">';
        if (f >= 4) h += '<a class="test spm" href="#/spm/' + sid + '"><span class="t-ico">🎯</span><span class="t-body"><b>Kertas Percubaan SPM</b><span class="tiny">' + SPM_PAPERS + ' kertas · ' + SPM_LEN + ' soalan · Tingkatan 4 + 5 · bermasa</span></span><span class="tiny">›</span></a>';
        ['pt', 'at'].forEach(function (x) {
          var E = EXAMS[x], nn = Math.min(EXAM_LEN, x === 'pt' ? sum(midyearChapters(f, sid, chs), function (c) { return (c[2] || []).length; }) : nq);
          h += '<a class="test ex" href="#/t/' + f + '/' + sid + '/mula/' + x + '"><span class="t-ico">' + E.icon + '</span><span class="t-body"><b>' + E.name + '</b><span class="tiny">' + nn + ' soalan · ' + E.desc + ' · ' + Math.round(nn * MIN_PER_Q) + ' minit</span></span>' + testTag(f, sid, x) + '</a>';
        });
        h += '<a class="test hl" href="#/t/' + f + '/' + sid + '/mula/penuh"><span class="t-ico">🏁</span><span class="t-body"><b>Ujian Penuh</b><span class="tiny">' + Math.min(FULL_LEN, nq) + ' soalan rawak dari semua bab</span></span>' + testTag(f, sid, 'penuh') + '</a>';
        if (nk) h += '<a class="test kb" href="#/t/' + f + '/' + sid + '/mula/kbat"><span class="t-ico">🧠</span><span class="t-body"><b>Ujian KBAT</b><span class="tiny">' + Math.min(KBAT_LEN, nk) + ' soalan kemahiran berfikir aras tinggi</span></span>' + testTag(f, sid, 'kbat') + '</a>';
        chapterOrder(f, sid, chs).forEach(function (i) {
          var c = chs[i], n = (c[2] || []).length; if (!n) return;
          h += '<a class="test" href="#/t/' + f + '/' + sid + '/mula/b' + i + '"><span class="t-ico">' + (chapterNumber(f, sid, i) || '+') + '</span><span class="t-body"><b>' + fmt(c[0]) + '</b><span class="tiny">Ujian ' + chapterLabel(f, sid, i) + ' · ' + n + ' soalan</span></span>' + testTag(f, sid, 'b' + i) + '</a>';
        });
        h += '</div>';
        var hist = store.hist.filter(function (r) { return r.k.indexOf(f + '/' + sid + '/') === 0; }).slice(0, 5);
        if (hist.length) h += '<div class="panel"><h3>Percubaan terkini</h3><table class="rec">' + hist.map(function (r) { return '<tr><td>' + esc(testName(r.k, chs)) + '<br><span class="tiny">' + new Date(r.t).toLocaleString('ms-MY') + '</span></td><td>' + r.s + '/' + r.n + ' · ' + r.p + '%</td></tr>'; }).join('') + '</table></div>';
      }
      render(h);
      Array.prototype.forEach.call(app.querySelectorAll('.tabs button'), function (b) {
        b.addEventListener('click', function () { location.replace('#/t/' + f + '/' + sid + (b.getAttribute('data-tab') === 'ujian' ? '/ujian' : '')); });
      });
      Array.prototype.forEach.call(app.querySelectorAll('.mark input'), function (cb) {
        cb.addEventListener('change', function () {
          var k = cb.getAttribute('data-key');
          if (cb.checked) store.read[k] = 1; else delete store.read[k];
          save();
          var det = cb.closest('details');
          det.classList.toggle('done', cb.checked);
          det.querySelector('.chap-no').textContent = cb.checked ? '✓' : (chapterNumber(f, sid, +k.split('/')[2]) || '+');
        });
      });
    }, fail);
  }

  function testName(k, chs) {
    var parts = k.split('/'), t = parts[2];
    if (t === 'penuh') return 'Ujian Penuh';
    if (t === 'kbat') return 'Ujian KBAT';
    if (EXAMS[t]) return EXAMS[t].name;
    if (/^k\d$/.test(t)) return 'Kertas Percubaan SPM ' + t.slice(1);
    if (t && t[0] === 'b') { var i = +t.slice(1); return 'Ujian ' + chapterLabel(parts[0], parts[1], i) + (chs && chs[i] ? ': ' + chs[i][0] : ''); }
    return 'Ujian';
  }

  // ---------- Quiz ----------
  function mkQ(q, sid) {
    var opts = q[1].map(function (t, i) { return { t: t, ok: i === 0 }; });
    return { text: q[0], opts: shuffle(opts), why: q[2] || '', kbat: !!q[3], sid: sid };
  }
  function startQuiz(f, sid, test) {
    if (sid === 'campuran') {
      return loadFormAll(f).then(function () {
        var pool = [];
        INDEX[f].forEach(function (m) { DATA[f][m.id].forEach(function (c) { (c[2] || []).forEach(function (q) { pool.push(mkQ(q, m.id)); }); }); });
        runQuiz({ f: f, sid: 'campuran', test: 'mix', mixed: true, title: 'Campuran T' + f, qs: shuffle(pool).slice(0, MIX_LEN), i: 0, score: 0, answers: [], t0: Date.now() });
      }, fail);
    }
    loadSubject(f, sid).then(function (chs) {
      var pool = [], title = SUBJECTS[sid].name + ' T' + f, n = FULL_LEN;
      if (test === 'kbat') { chs.forEach(function (c) { (c[2] || []).forEach(function (q) { if (q[3]) pool.push(q); }); }); n = KBAT_LEN; title = 'KBAT · ' + title; }
      else if (EXAMS[test]) {
        var part = test === 'pt' ? midyearChapters(f, sid, chs) : chs;
        part.forEach(function (c) { pool = pool.concat(c[2] || []); });
        var qs = shuffle(pool).slice(0, EXAM_LEN).map(function (q) { return mkQ(q, sid); });
        return runQuiz({ f: f, sid: sid, test: test, exam: true, title: EXAMS[test].name + ' · ' + title, qs: qs, picks: [], i: 0, score: 0, answers: [], t0: Date.now(), limit: Math.round(qs.length * MIN_PER_Q * 60), chs: chs });
      }
      else if (/^b\d+$/.test(test) && chs[+test.slice(1)]) { pool = chs[+test.slice(1)][2] || []; n = pool.length; title = chapterLabel(f, sid, +test.slice(1)) + ' · ' + title; }
      else { test = 'penuh'; chs.forEach(function (c) { pool = pool.concat(c[2] || []); }); }
      if (!pool.length) return fail(new Error('Tiada soalan untuk ujian ini.'));
      runQuiz({ f: f, sid: sid, test: test, title: title, qs: shuffle(pool).slice(0, n).map(function (q) { return mkQ(q, sid); }), i: 0, score: 0, answers: [], t0: Date.now(), chs: chs });
    }, fail);
  }

  function startSpm(sid, n) {
    Promise.all([loadSubject(4, sid), loadSubject(5, sid)]).then(function (r) {
      var pool = [];
      [4, 5].forEach(function (f, j) { r[j].forEach(function (c, ci) { (c[2] || []).forEach(function (q) { pool.push({ q: q, tag: 'T' + f + ' · ' + chapterLabel(f, sid, ci) }); }); }); });
      var qs = paperFrom(pool, 'spm/' + sid, n, SPM_LEN).map(function (x) { var m = mkQ(x.q, sid); m.tag = x.tag; return m; });
      runQuiz({ f: 'spm', sid: sid, test: 'k' + n, exam: true, spm: true, title: 'Kertas Percubaan SPM ' + n + ' · ' + SUBJECTS[sid].name, qs: qs, picks: [], i: 0, score: 0, answers: [], t0: Date.now(), limit: Math.round(qs.length * MIN_PER_Q * 60) });
    }, fail);
  }
  var timerId = null;
  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
  function mmss(s) { s = Math.max(0, s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function runExam(st) {
    var q = st.qs[st.i], n = st.qs.length, done = st.picks.filter(function (x) { return x != null; }).length;
    var h = '<div class="q-top"><a class="crumb" style="margin:0" href="' + backHref(st) + '">‹ Keluar</a><span class="q-title">' + whoChip() + esc(st.title) + '</span><span class="timer" id="timer">⏱ ' + mmss(st.limit - Math.round((Date.now() - st.t0) / 1000)) + '</span></div>' +
      '<div class="q-top"><span>Soalan ' + (st.i + 1) + ' / ' + n + '</span><span>Dijawab ' + done + ' / ' + n + '</span></div>' +
      '<div class="bar" style="margin-bottom:14px"><i style="width:' + Math.round(done * 100 / n) + '%"></i></div>' +
      '<div class="q-card"><div class="q-label">' + (q.kbat ? '<span class="kbat-tag">🧠 KBAT</span> ' : '') + (q.tag ? esc(q.tag) + ' · ' : '') + 'MOD PEPERIKSAAN</div><h2 class="q-text">' + fmt(q.text) + '</h2>' +
      q.opts.map(function (o, i) { return '<button class="opt' + (st.picks[st.i] === i ? ' picked' : '') + '" data-i="' + i + '"><span class="k">' + 'ABCD'[i] + '</span><span>' + fmt(o.t) + '</span></button>'; }).join('') +
      '<div class="exam-nav"><button class="btn ghost" id="prev"' + (st.i ? '' : ' disabled') + '>← Sebelum</button>' + (st.i < n - 1 ? '<button class="btn" id="nextq">Seterusnya →</button>' : '<button class="btn" id="submit">Hantar kertas ✓</button>') + '</div>' +
      '<div class="qgrid" aria-label="Navigasi soalan">' + st.qs.map(function (x, i) { return '<button class="' + (st.picks[i] != null ? 'ans' : '') + (i === st.i ? ' cur' : '') + '" data-go="' + i + '">' + (i + 1) + '</button>'; }).join('') + '</div>' +
      '<button class="btn ghost submit-any" id="submit2">Hantar kertas sekarang</button></div>';
    render(h);
    stopTimer();
    timerId = setInterval(function () {
      var left = st.limit - Math.round((Date.now() - st.t0) / 1000), el = document.getElementById('timer');
      if (!el) return stopTimer();
      el.textContent = '⏱ ' + mmss(left); el.classList.toggle('low', left < 300);
      if (left <= 0) { stopTimer(); alert('Masa tamat! Kertas dihantar secara automatik.'); submitExam(st); }
    }, 1000);
    Array.prototype.forEach.call(app.querySelectorAll('.opt'), function (b) {
      b.addEventListener('click', function () { st.picks[st.i] = +b.getAttribute('data-i'); if (st.i < n - 1) st.i++; runExam(st); });
    });
    Array.prototype.forEach.call(app.querySelectorAll('.qgrid button'), function (b) { b.addEventListener('click', function () { st.i = +b.getAttribute('data-go'); runExam(st); }); });
    var pv = document.getElementById('prev'), nx = document.getElementById('nextq');
    if (pv) pv.addEventListener('click', function () { st.i--; runExam(st); });
    if (nx) nx.addEventListener('click', function () { st.i++; runExam(st); });
    ['submit', 'submit2'].forEach(function (id) {
      var sb = document.getElementById(id); if (!sb) return;
      sb.addEventListener('click', function () {
        var left = n - st.picks.filter(function (x) { return x != null; }).length;
        if (!left || confirm(left + ' soalan belum dijawab. Hantar juga?')) submitExam(st);
      });
    });
  }
  function submitExam(st) {
    stopTimer();
    st.score = 0;
    st.answers = st.qs.map(function (q, i) { var p = st.picks[i], ok = p != null && q.opts[p].ok; if (ok) st.score++; return { q: q, pick: p == null ? -1 : p, ok: ok }; });
    finishQuiz(st);
  }
  function backHref(st) { return st.spm ? '#/spm/' + st.sid : st.mixed ? '#/t/' + st.f : '#/t/' + st.f + '/' + st.sid + '/ujian'; }

  function runQuiz(st) {
    if (st.exam) return runExam(st);
    var q = st.qs[st.i], n = st.qs.length, pct = Math.round(st.i * 100 / n);
    var h = '<div class="q-top"><a class="crumb" style="margin:0" href="' + backHref(st) + '">‹ Keluar</a><span class="q-title">' + whoChip() + esc(st.title) + '</span><span>⭐ ' + st.score + '</span></div>' +
      '<div class="q-top"><span>Soalan ' + (st.i + 1) + ' / ' + n + '</span><span>' + pct + '%</span></div>' +
      '<div class="bar" style="margin-bottom:14px"><i style="width:' + pct + '%"></i></div>' +
      '<div class="q-card">' + (st.mixed ? '<div class="q-subj">' + SUBJECTS[q.sid].icon + ' ' + esc(SUBJECTS[q.sid].name) + '</div>' : '') +
      '<div class="q-label">' + (q.kbat ? '<span class="kbat-tag">🧠 KBAT</span> ' : '') + 'PILIH SATU JAWAPAN</div><h2 class="q-text">' + fmt(q.text) + '</h2>' +
      q.opts.map(function (o, i) { return '<button class="opt" data-i="' + i + '"><span class="k">' + 'ABCD'[i] + '</span><span>' + fmt(o.t) + '</span></button>'; }).join('') +
      '<div id="fb"></div></div>';
    render(h);
    var btns = app.querySelectorAll('.opt');
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-i'), ok = q.opts[i].ok;
        Array.prototype.forEach.call(btns, function (x, j) { x.disabled = true; if (q.opts[j].ok) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong'); else st.score++;
        st.answers.push({ q: q, pick: i, ok: ok });
        var right = q.opts.filter(function (o) { return o.ok; })[0].t, last = st.i === n - 1;
        document.getElementById('fb').innerHTML = '<div class="explain ' + (ok ? 'ok' : 'no') + '">' + (ok ? '✅ <b>Betul!</b> ' : '❌ <b>Kurang tepat.</b> Jawapan: <b>' + fmt(right) + '</b>. ') + fmt(q.why) + '</div>' +
          '<button class="btn" id="next">' + (last ? 'Lihat keputusan' : 'Seterusnya →') + '</button>';
        var nx = document.getElementById('next'); nx.focus();
        nx.addEventListener('click', function () { if (last) finishQuiz(st); else { st.i++; runQuiz(st); } });
      });
    });
  }

  function finishQuiz(st) {
    var n = st.qs.length, p = Math.round(st.score * 100 / n), k = st.f + '/' + st.sid + '/' + st.test;
    var secs = Math.round((Date.now() - st.t0) / 1000);
    var u = store.cur || null;
    store.hist.unshift({ k: k, s: st.score, n: n, p: p, t: Date.now(), u: u, d: secs });
    if (u) { var bu = store.bestU[u] = store.bestU[u] || {}; if (bu[k] == null || p > bu[k]) bu[k] = p; }
    store.hist = store.hist.slice(0, 1500);
    if (store.best[k] == null || p > store.best[k]) store.best[k] = p;
    save();
    var wrong = st.answers.filter(function (a) { return !a.ok; });
    var h = '<div class="panel result"><div class="q-label">KEPUTUSAN</div>' + (prof(u) ? '<div class="who big" style="background:' + prof(u).color + '">' + prof(u).icon + ' ' + esc(prof(u).name) + '</div>' : '') + '<h2>' + esc(st.title) + '</h2>' +
      '<div class="ring" style="--p:' + p + '"><div>' + p + '%</div></div>' +
      '<div class="grade">' + (st.spm ? 'Gred SPM ' : 'Gred ') + grade(p) + '</div><p><b>' + st.score + ' / ' + n + '</b> betul · ' + Math.floor(secs / 60) + ' min ' + (secs % 60) + ' saat</p><p>' + praise(p) + '</p>' +
      '<div class="btn-row"><a class="btn ghost" href="' + backHref(st) + '">' + (st.spm ? '🎯 Senarai kertas' : st.mixed ? 'Tingkatan ' + st.f : '📋 Senarai ujian') + '</a><button class="btn" id="again">🔁 Cuba lagi</button></div>';
    if (wrong.length) {
      h += '<div class="review"><h3>Semak jawapan salah (' + wrong.length + ')</h3>' + wrong.map(function (a) {
        var right = a.q.opts.filter(function (o) { return o.ok; })[0].t;
        return '<div class="item"><b>' + fmt(a.q.text) + '</b><br><span class="a-no">' + (a.pick < 0 ? 'Tiada jawapan' : fmt(a.q.opts[a.pick].t)) + '</span> → <span class="a-ok">' + fmt(right) + '</span>' + (a.q.why ? '<br><span class="tiny">' + fmt(a.q.why) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    } else h += '<p>🎉 Semua jawapan betul!</p>';
    h += '</div>';
    render(h);
    document.getElementById('again').addEventListener('click', function () { if (st.spm) startSpm(st.sid, +st.test.slice(1)); else startQuiz(st.f, st.sid, st.test); });
  }

  // ---------- SPM ----------
  function spmBest(sid, scores) { var b = null; for (var i = 1; i <= SPM_PAPERS; i++) { var v = scores['spm/' + sid + '/k' + i]; if (v != null && (b === null || v > b)) b = v; } return b; }
  function spmProfileHtml(P) {
    return '<div class="panel"><label for="spmProfile"><b>Profil pelajar:</b></label> <select id="spmProfile" class="btn ghost"><option value="">Pilih profil</option>' +
      PROFILES.map(function (p) { return '<option value="' + esc(p.id) + '"' + (P === p ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') +
      '</select>' + (P ? '' : '<p class="tiny">Pilih profil untuk melihat markah sendiri.</p>') + '</div>';
  }
  function bindSpmProfile(refresh) {
    document.getElementById('spmProfile').addEventListener('change', function (e) {
      var P = prof(e.target.value);
      store.cur = P ? P.name : null;
      save();
      refresh();
    });
  }
  function viewSpm() {
    loadIndex().then(function () {
      var ids = spmSubjects(), P = prof(store.cur), scores = (P && store.bestU[P.name]) || {};
      var h = crumb('#/', 'Utama') + '<div class="page-head"><div class="ico" style="background:#ffe6e0">🎯</div><div><h1>Peperiksaan SPM</h1><p>' + ids.length + ' subjek · ' + SPM_PAPERS + ' kertas percubaan setiap subjek · ' + ids.length * SPM_PAPERS + ' kertas</p></div></div>' +
        spmProfileHtml(P) + '<div class="panel spm-info"><b>Cara ia berfungsi</b><ul><li>Setiap kertas: ' + SPM_LEN + ' soalan objektif daripada sukatan Tingkatan 4 dan 5.</li><li>Masa: ' + Math.round(SPM_LEN * MIN_PER_Q) + ' minit — kertas dihantar automatik apabila masa tamat.</li><li>Jawapan hanya ditunjukkan selepas kertas dihantar, seperti peperiksaan sebenar.</li><li>Gred skala SPM: A+ (90–100) · A (80–89) · A− (70–79) · B+ (65) · B (60) · C+ (55) · C (50) · D (45) · E (40) · G.</li></ul></div>' +
        '<div class="grid subj-grid">';
      ids.forEach(function (sid) {
        var S = SUBJECTS[sid], b = spmBest(sid, scores), dn = 0;
        for (var i = 1; i <= SPM_PAPERS; i++) if (scores['spm/' + sid + '/k' + i] != null) dn++;
        h += '<a class="card subj" href="#/spm/' + sid + '"><div class="ico" style="background:' + S.color + '">' + S.icon + '</div><div class="meta"><h3>' + esc(S.name) + '</h3><p>' + dn + '/' + SPM_PAPERS + ' kertas dijawab' + (b != null ? ' · terbaik ' + b + '% (' + grade(b) + ')' : '') + '</p><div class="bar"><i style="width:' + dn * 100 / SPM_PAPERS + '%"></i></div></div></a>';
      });
      render(h + '</div>');
      bindSpmProfile(viewSpm);
    }, fail);
  }
  function viewSpmSubject(sid) {
    loadIndex().then(function () { return Promise.all([loadSubject(4, sid), loadSubject(5, sid)]); }).then(function (r) {
      var S = SUBJECTS[sid], P = prof(store.cur), scores = (P && store.bestU[P.name]) || {}, pool = sum(r[0], function (c) { return (c[2] || []).length; }) + sum(r[1], function (c) { return (c[2] || []).length; }), nn = Math.min(SPM_LEN, pool);
      var h = crumb('#/spm', 'Peperiksaan SPM') + '<div class="page-head"><div class="ico" style="background:' + S.color + '">' + S.icon + '</div><div><h1>' + esc(S.name) + '</h1><p>Kertas Percubaan SPM · bank ' + pool + ' soalan (T4 ' + r[0].length + ' bab + T5 ' + r[1].length + ' bab)</p></div></div>' + spmProfileHtml(P) + '<div class="test-list">';
      for (var i = 1; i <= SPM_PAPERS; i++) {
        var b = scores['spm/' + sid + '/k' + i];
        h += '<a class="test spm" href="#/spm/' + sid + '/k' + i + '"><span class="t-ico">' + i + '</span><span class="t-body"><b>Kertas Percubaan SPM ' + i + '</b><span class="tiny">' + nn + ' soalan · ' + Math.round(nn * MIN_PER_Q) + ' minit · mod peperiksaan</span></span>' + (b != null ? '<span class="score-tag">' + b + '% · ' + grade(b) + '</span>' : '<span class="tiny">Belum</span>') + '</a>';
      }
      h += '</div><div class="btn-row"><a class="btn ghost" href="#/t/4/' + sid + '">📘 Nota T4</a><a class="btn ghost" href="#/t/5/' + sid + '">📘 Nota T5</a></div>';
      var hist = store.hist.filter(function (x) { return P && x.u === P.name && x.k.indexOf('spm/' + sid + '/') === 0; }).slice(0, 5);
      if (hist.length) h += '<div class="panel"><h3>Percubaan terkini</h3><table class="rec">' + hist.map(function (x) { return '<tr><td>' + esc(testName(x.k)) + '<br><span class="tiny">' + new Date(x.t).toLocaleString('ms-MY') + '</span></td><td>' + x.s + '/' + x.n + ' · ' + x.p + '% · ' + grade(x.p) + '</td></tr>'; }).join('') + '</table></div>';
      render(h);
      bindSpmProfile(function () { viewSpmSubject(sid); });
    }, fail);
  }

  // ---------- Statistik setiap anak ----------
  function statsOf(name) {
    var H = store.hist.filter(function (r) { return r.u === name; });
    var o = { H: H, n: H.length, avg: 0, best: 0, q: 0, ok: 0, secs: 0, last: H.length ? H[0].t : null };
    H.forEach(function (r) { o.avg += r.p; o.best = Math.max(o.best, r.p); o.q += r.n; o.ok += r.s; o.secs += r.d || 0; });
    o.avg = H.length ? Math.round(o.avg / H.length) : 0;
    return o;
  }
  function subjOf(k) { var p = k.split('/'); return p[1]; }
  function viz(o) { return window.GTViz ? GTViz.render(o) : ''; }
  function fmtDur(s) { var m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' j ' + (m % 60) + ' min'; }
  function viewStats(id) {
    loadIndex().then(function () {
      var P = prof(id);
      var h = crumb(P ? '#/statistik' : '#/', P ? 'Semua' : 'Utama');
      if (!P) {
        h += '<div class="page-head"><div class="ico" style="background:#e8ecff">📊</div><div><h1>Statistik</h1><p>Pencapaian Anya, Damia dan Dania</p></div></div><div class="prof-grid">';
        var all = PROFILES.map(function (Q) { return { P: Q, s: statsOf(Q.name) }; });
        all.forEach(function (x) {
          h += '<a class="card prof-card" href="#/statistik/' + x.P.id + '" style="--pc:' + x.P.color + '"><div class="prof-ava">' + x.P.icon + '</div><h3>' + esc(x.P.name) + '</h3>' +
            '<div class="prof-nums"><span><b>' + x.s.n + '</b>ujian</span><span><b>' + (x.s.n ? x.s.avg + '%' : '–') + '</b>purata</span><span><b>' + (x.s.n ? x.s.best + '%' : '–') + '</b>terbaik</span></div>' +
            '<span class="tiny">' + (x.s.last ? 'Terakhir: ' + new Date(x.s.last).toLocaleDateString('ms-MY') : 'Belum mula') + '</span></a>';
        });
        h += '</div>';
        if (all.some(function (x) { return x.s.n; })) {
          h += viz({ d: 'bar', cap: 'Purata markah (%)', unit: '%', data: all.map(function (x) { return [x.P.icon + ' ' + x.P.name, x.s.avg]; }) });
          h += viz({ d: 'bar', cap: 'Bilangan ujian diambil', unit: 'ujian', data: all.map(function (x) { return [x.P.icon + ' ' + x.P.name, x.s.n]; }) });
          h += viz({ d: 'bar', cap: 'Jumlah soalan dijawab betul', unit: 'soalan', data: all.map(function (x) { return [x.P.icon + ' ' + x.P.name, x.s.ok]; }) });
          h += viz({ d: 'table', cap: 'Perbandingan', h: ['', 'Ujian', 'Purata', 'Terbaik', 'Masa belajar'], r: all.map(function (x) { return [x.P.icon + ' ' + x.P.name, String(x.s.n), x.s.n ? x.s.avg + '%' : '–', x.s.n ? x.s.best + '%' : '–', fmtDur(x.s.secs)]; }) });
        } else h += '<div class="panel empty">Belum ada ujian diambil. Setiap kali mula ujian, pilih nama — statistik akan muncul di sini. 🚀</div>';
        return render(h);
      }
      var S = statsOf(P.name);
      h += '<div class="page-head"><div class="ico" style="background:' + P.color + '">' + P.icon + '</div><div><h1>' + esc(P.name) + '</h1><p>' + S.n + ' ujian · purata ' + S.avg + '% · gred ' + (S.n ? grade(S.avg) : '–') + '</p></div></div>';
      h += '<div class="prof-switch">' + PROFILES.map(function (Q) { return '<a class="chip-btn' + (Q.id === P.id ? ' on' : '') + '" href="#/statistik/' + Q.id + '">' + Q.icon + ' ' + esc(Q.name) + '</a>'; }).join('') + '</div>';
      if (!S.n) { h += '<div class="panel empty">' + esc(P.name) + ' belum mengambil sebarang ujian. Pilih nama ' + esc(P.name) + ' sebelum mula ujian. 🚀</div>'; return render(h); }
      h += '<div class="stats"><div class="stat"><b>' + S.n + '</b><span>Ujian</span></div><div class="stat"><b>' + S.avg + '%</b><span>Purata</span></div><div class="stat"><b>' + S.best + '%</b><span>Terbaik</span></div></div>' +
        '<div class="stats"><div class="stat"><b>' + S.ok + '/' + S.q + '</b><span>Soalan betul</span></div><div class="stat"><b>' + Math.round(S.ok * 100 / Math.max(1, S.q)) + '%</b><span>Ketepatan</span></div><div class="stat"><b>' + fmtDur(S.secs) + '</b><span>Masa menjawab</span></div></div>';
      // trend
      var last = S.H.slice(0, 15).reverse();
      if (last.length > 1) h += viz({ d: 'line', cap: 'Trend markah (' + last.length + ' ujian terkini)', xl: 'Ujian ke-', yl: '%', xr: [1, last.length], yr: [0, 100], yticks: [0, 25, 50, 75, 100], xticks: last.map(function (r, i) { return i + 1; }).filter(function (v, i, arr) { return arr.length <= 8 || i % 2 === 0 || i === arr.length - 1; }), series: [{ n: P.name, p: last.map(function (r, i) { return [i + 1, r.p]; }) }] });
      // per subject
      var by = {}; S.H.forEach(function (r) { var sid = subjOf(r.k); if (!SUBJECTS[sid]) return; (by[sid] = by[sid] || []).push(r.p); });
      var subj = Object.keys(by).map(function (sid) { var a = by[sid]; return { sid: sid, n: a.length, avg: Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length) }; }).sort(function (a, b) { return b.avg - a.avg; });
      if (subj.length) h += viz({ d: 'bar', cap: 'Purata markah mengikut subjek', unit: '%', data: subj.slice(0, 12).map(function (x) { return [SUBJECTS[x.sid].icon + ' ' + SUBJECTS[x.sid].name, x.avg]; }) });
      if (subj.length) {
        var strong = subj.filter(function (x) { return x.avg >= 60; }).slice(0, 3);
        var weak = subj.filter(function (x) { return x.avg < 60 && strong.indexOf(x) < 0; }).sort(function (a, b) { return a.avg - b.avg; }).slice(0, 3);
        var lst = function (L) { return L.map(function (x) { return SUBJECTS[x.sid].icon + ' ' + esc(SUBJECTS[x.sid].name) + ' (' + x.avg + '%)'; }).join(' · '); };
        h += '<div class="panel"><h3>💪 Paling kuat</h3><p>' + (strong.length ? lst(strong) : 'Belum ada subjek dengan purata 60% ke atas — teruskan usaha!') + '</p>' +
          '<h3>📖 Perlu ulang kaji</h3><p>' + (weak.length ? lst(weak) + '<br><span class="tiny">Baca semula nota bab dan cuba ujian bab sekali lagi.</span>' : 'Tiada — semua subjek 60% ke atas. Hebat! 🎉') + '</p></div>';
      }
      // grade spread
      var g = { 'A (80–100)': 0, 'B (60–79)': 0, 'C (50–59)': 0, 'D/E (40–49)': 0, 'G (< 40)': 0 };
      S.H.forEach(function (r) { var p = r.p; g[p >= 80 ? 'A (80–100)' : p >= 60 ? 'B (60–79)' : p >= 50 ? 'C (50–59)' : p >= 40 ? 'D/E (40–49)' : 'G (< 40)']++; });
      h += viz({ d: 'pie', cap: 'Taburan gred semua ujian', data: Object.keys(g).filter(function (k) { return g[k]; }).map(function (k) { return [k, g[k]]; }) });
      // per form
      var fm = {}; S.H.forEach(function (r) { var f = r.k.split('/')[0]; (fm[f] = fm[f] || []).push(r.p); });
      var fr = Object.keys(fm).sort().map(function (f) { var a = fm[f]; return [f === 'spm' ? '🎯 SPM' : 'Tingkatan ' + f, String(a.length), Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length) + '%']; });
      h += viz({ d: 'table', cap: 'Mengikut tingkatan', h: ['', 'Ujian', 'Purata'], r: fr });
      // SPM papers
      var bu = store.bestU[P.name] || {}, spmRows = [];
      Object.keys(bu).filter(function (k) { return k.indexOf('spm/') === 0; }).sort().forEach(function (k) { var sid = k.split('/')[1]; spmRows.push([SUBJECTS[sid].icon + ' ' + SUBJECTS[sid].name, 'Kertas ' + k.split('/')[2].slice(1), bu[k] + '%', grade(bu[k])]); });
      if (spmRows.length) h += viz({ d: 'table', cap: '🎯 Kertas Percubaan SPM (markah terbaik)', h: ['Subjek', 'Kertas', 'Markah', 'Gred'], r: spmRows });
      // recent
      h += '<div class="panel"><h3>Ujian terkini</h3><table class="rec">' + S.H.slice(0, 12).map(function (r) {
        var parts = r.k.split('/'), nm = parts[1] === 'campuran' ? 'Campuran' : (SUBJECTS[parts[1]] || {}).name;
        return '<tr><td>' + (parts[0] === 'spm' ? 'SPM' : 'T' + parts[0]) + ' · ' + esc(nm) + ' · ' + esc(testName(r.k)) + '<br><span class="tiny">' + new Date(r.t).toLocaleString('ms-MY') + (r.d ? ' · ' + fmtDur(r.d) : '') + '</span></td><td>' + r.s + '/' + r.n + ' · ' + r.p + '% · ' + grade(r.p) + '</td></tr>';
      }).join('') + '</table><button class="btn ghost" id="resetU" style="margin-top:12px">Padam rekod ' + esc(P.name) + '</button></div>';
      render(h);
      document.getElementById('resetU').addEventListener('click', function () {
        if (!confirm('Padam semua rekod ujian ' + P.name + '?')) return;
        store.hist = store.hist.filter(function (r) { return r.u !== P.name; }); delete store.bestU[P.name]; save(); viewStats(P.id);
      });
    }, fail);
  }

  // ---------- Records ----------
  function viewRecords() {
    loadIndex().then(function () {
      var h = crumb('#/', 'Utama') + '<div class="page-head"><div class="ico" style="background:#fff1cc">🏆</div><div><h1>Rekod Pencapaian</h1><p>Disimpan dalam peranti ini</p></div></div>';
      [1, 2, 3, 4, 5].forEach(function (f) {
        var rows = INDEX[f].map(function (m) { return m.id; }).concat(['campuran']).filter(function (sid) { return bestOf(f, sid) != null; });
        if (!rows.length) return;
        h += '<div class="panel"><h3>Tingkatan ' + f + '</h3><table class="rec">' + rows.map(function (sid) {
          var b = bestOf(f, sid), nm = sid === 'campuran' ? '📝 Ujian Campuran' : SUBJECTS[sid].icon + ' ' + SUBJECTS[sid].name;
          return '<tr><td><a href="#/t/' + f + (sid === 'campuran' ? '' : '/' + sid + '/ujian') + '">' + esc(nm) + '</a></td><td>' + b + '% · ' + grade(b) + '</td></tr>';
        }).join('') + '</table></div>';
      });
      var sp = spmSubjects().filter(function (sid) { return spmBest(sid, store.best) != null; });
      if (sp.length) h += '<div class="panel"><h3>🎯 Kertas Percubaan SPM</h3><table class="rec">' + sp.map(function (sid) { var b = spmBest(sid, store.best); return '<tr><td><a href="#/spm/' + sid + '">' + SUBJECTS[sid].icon + ' ' + esc(SUBJECTS[sid].name) + '</a></td><td>' + b + '% · ' + grade(b) + '</td></tr>'; }).join('') + '</table></div>';
      if (!store.hist.length) h += '<div class="panel empty">Belum ada ujian diambil. Pilih tingkatan dan subjek untuk bermula! 🚀</div>';
      else {
        h += '<div class="panel"><h3>Sejarah ujian</h3><table class="rec">' + store.hist.slice(0, 30).map(function (r) {
          var parts = r.k.split('/'), nm = parts[1] === 'campuran' ? 'Campuran' : (SUBJECTS[parts[1]] || {}).name;
          return '<tr><td>' + (prof(r.u) ? prof(r.u).icon + ' <b>' + esc(prof(r.u).name) + '</b> · ' : '') + (parts[0] === 'spm' ? 'SPM' : 'T' + parts[0]) + ' · ' + esc(nm) + ' · ' + esc(testName(r.k)) + '<br><span class="tiny">' + new Date(r.t).toLocaleString('ms-MY') + '</span></td><td>' + r.s + '/' + r.n + ' (' + r.p + '%)</td></tr>';
        }).join('') + '</table><button class="btn ghost" id="reset" style="margin-top:12px">Padam semua rekod</button></div>';
      }
      render(h);
      var rs = document.getElementById('reset');
      if (rs) rs.addEventListener('click', function () {
        if (confirm('Padam semua rekod ujian dan tanda bacaan?')) { store = { read: {}, best: {}, hist: [], bestU: {}, cur: store.cur }; save(); viewRecords(); }
      });
    }, fail);
  }

  // ---------- Theme ----------
  function applyTheme() { var t = null; try { t = localStorage.getItem('gt-theme'); } catch (e) {} if (t) document.documentElement.setAttribute('data-theme', t); }
  function bindTheme() {
    var b = document.getElementById('themeBtn'); if (!b) return;
    b.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme');
      var dark = cur === 'dark' || (!cur && matchMedia('(prefers-color-scheme: dark)').matches);
      var t = dark ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', t);
      try { localStorage.setItem('gt-theme', t); } catch (e) {}
    });
  }
  applyTheme();

  // ---------- Router ----------
  function route() {
    var parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    stopTimer();
    if (parts[0] === 'rekod') return viewRecords();
    if (parts[0] === 'statistik') return viewStats(parts[1]);
    if (parts[0] === 'spm') {
      if (!parts[1] || !SUBJECTS[parts[1]]) return viewSpm();
      if (/^k[1-9]$/.test(parts[2] || '') && +parts[2].slice(1) <= SPM_PAPERS) { var sp = parts[1], kn = +parts[2].slice(1); return pickProfile(function () { startSpm(sp, kn); }, '#/spm/' + sp); }
      return viewSpmSubject(parts[1]);
    }
    if (parts[0] === 't' && FORMS[parts[1]]) {
      var f = +parts[1];
      if (!parts[2]) return viewForm(f);
      if (parts[2] === 'campuran') return pickProfile(function () { startQuiz(f, 'campuran'); }, '#/t/' + f);
      if (!SUBJECTS[parts[2]]) return viewForm(f);
      if (parts[3] === 'mula') { var sd = parts[2], ts = parts[4] || 'penuh'; return pickProfile(function () { startQuiz(f, sd, ts); }, '#/t/' + f + '/' + sd + '/ujian'); }
      return viewSubject(f, parts[2], parts[3] === 'ujian' ? 'ujian' : 'nota');
    }
    viewHome();
  }
  window.addEventListener('hashchange', route);
  route();

  // ---------- Install (PWA) ----------
  var deferred = null, ib = document.getElementById('installBtn');
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; ib.hidden = false; });
  ib.addEventListener('click', function () { if (!deferred) return; deferred.prompt(); deferred.userChoice.then(function () { deferred = null; ib.hidden = true; }); });
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
})();
