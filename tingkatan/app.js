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
  var KEY = 'genius-tingkatan:v1';
  var store = { read: {}, best: {}, hist: [] };
  try { var raw = localStorage.getItem(KEY); if (raw) { var p = JSON.parse(raw); store.read = p.read || {}; store.best = p.best || {}; store.hist = p.hist || []; } } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

  // ---------- Helpers ----------
  var app = document.getElementById('app');
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>'); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function grade(p) { return p >= 90 ? 'A+' : p >= 80 ? 'A' : p >= 70 ? 'A-' : p >= 65 ? 'B+' : p >= 60 ? 'B' : p >= 55 ? 'C+' : p >= 50 ? 'C' : p >= 45 ? 'D' : p >= 40 ? 'E' : 'G'; }
  function praise(p) { return p >= 90 ? 'Cemerlang! Teruskan usaha 🌟' : p >= 70 ? 'Bagus! Sedikit lagi ke puncak 💪' : p >= 50 ? 'Lulus. Ulang kaji nota dan cuba lagi 📖' : 'Jangan putus asa — baca nota dan cuba sekali lagi 🔁'; }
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
        '<p>Nota terperinci setiap bab mengikut silibus KSSM, ujian setiap bab, ujian penuh dan soalan KBAT untuk setiap subjek.</p>' +
        '<div class="deco" aria-hidden="true">🎓</div>' +
        '<div class="pills"><span class="pill"><b>' + subj + '</b>Subjek</span><span class="pill"><b>' + ch + '</b>Bab</span><span class="pill"><b>' + q + '</b>Soalan</span><span class="pill"><b>' + k + '</b>KBAT</span></div></section>';
      h += '<div class="stats"><div class="stat"><b>' + Object.keys(store.read).length + '</b><span>Bab dibaca</span></div>' +
        '<div class="stat"><b>' + store.hist.length + '</b><span>Ujian diambil</span></div>' +
        '<div class="stat"><b>' + Object.keys(store.best).length + '</b><span>Ujian berbeza</span></div></div>';
      h += '<div class="sec-title"><h2>Tingkatan</h2><span class="badge">KSSM</span></div><div class="grid">';
      [1, 2, 3, 4, 5].forEach(function (f) {
        var F = FORMS[f], pct = formPct(f);
        h += '<a class="card" href="#/t/' + f + '"><div class="form-art" style="background:' + F.tint + ';border-color:' + F.border + '" aria-hidden="true">' + F.art + '</div>' +
          '<h3>Tingkatan ' + f + '</h3><span class="dash">' + INDEX[f].length + ' subjek</span>' +
          '<div class="bar" title="' + pct + '% nota dibaca"><i style="width:' + pct + '%"></i></div><span class="tiny">' + pct + '% nota dibaca</span></a>';
      });
      h += '</div>';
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

  function testTag(f, sid, t) { var b = store.best[f + '/' + sid + '/' + t]; return b != null ? '<span class="score-tag">' + b + '% · ' + grade(b) + '</span>' : '<span class="tiny">Belum</span>'; }

  function viewSubject(f, sid, tab) {
    loadSubject(f, sid).then(function (chs) {
      var S = SUBJECTS[sid], nq = sum(chs, function (c) { return (c[2] || []).length; });
      var nk = sum(chs, function (c) { return (c[2] || []).filter(function (q) { return q[3]; }).length; });
      var h = crumb('#/t/' + f, 'Tingkatan ' + f) +
        '<div class="page-head"><div class="ico" style="background:' + S.color + '">' + S.icon + '</div><div><h1>' + esc(S.name) + '</h1><p>Tingkatan ' + f + ' · ' + chs.length + ' bab · ' + nq + ' soalan · ' + nk + ' KBAT</p></div></div>' +
        '<div class="tabs" role="tablist"><button role="tab" data-tab="nota" aria-selected="' + (tab !== 'ujian') + '">📘 Nota</button><button role="tab" data-tab="ujian" aria-selected="' + (tab === 'ujian') + '">✏️ Ujian (' + (chs.length + 2) + ')</button></div>';
      if (tab !== 'ujian') {
        h += '<p class="sec-sub">Ketik bab untuk membaca nota. Tandakan apabila selesai, kemudian uji kefahaman anda.</p>';
        chs.forEach(function (c, i) {
          var key = f + '/' + sid + '/' + i, done = !!store.read[key];
          h += '<details class="chapter' + (done ? ' done' : '') + '"><summary><span class="chap-no">' + (done ? '✓' : i + 1) + '</span><span class="chap-title">' + fmt(c[0]) + '</span><span class="chev">›</span></summary>' +
            '<ul class="notes">' + c[1].map(noteHtml).join('') + '</ul>' +
            '<div class="chap-foot"><label class="mark"><input type="checkbox" data-key="' + key + '"' + (done ? ' checked' : '') + '> Saya sudah faham bab ini</label>' +
            ((c[2] || []).length ? '<a class="mini-btn" href="#/t/' + f + '/' + sid + '/mula/b' + i + '">✏️ Ujian Bab ' + (i + 1) + '</a>' : '') + '</div></details>';
        });
      } else {
        h += '<div class="test-list">';
        h += '<a class="test hl" href="#/t/' + f + '/' + sid + '/mula/penuh"><span class="t-ico">🏁</span><span class="t-body"><b>Ujian Penuh</b><span class="tiny">' + Math.min(FULL_LEN, nq) + ' soalan rawak dari semua bab</span></span>' + testTag(f, sid, 'penuh') + '</a>';
        if (nk) h += '<a class="test kb" href="#/t/' + f + '/' + sid + '/mula/kbat"><span class="t-ico">🧠</span><span class="t-body"><b>Ujian KBAT</b><span class="tiny">' + Math.min(KBAT_LEN, nk) + ' soalan kemahiran berfikir aras tinggi</span></span>' + testTag(f, sid, 'kbat') + '</a>';
        chs.forEach(function (c, i) {
          var n = (c[2] || []).length; if (!n) return;
          h += '<a class="test" href="#/t/' + f + '/' + sid + '/mula/b' + i + '"><span class="t-ico">' + (i + 1) + '</span><span class="t-body"><b>' + fmt(c[0]) + '</b><span class="tiny">Ujian Bab ' + (i + 1) + ' · ' + n + ' soalan</span></span>' + testTag(f, sid, 'b' + i) + '</a>';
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
          det.querySelector('.chap-no').textContent = cb.checked ? '✓' : (+k.split('/')[2] + 1);
        });
      });
    }, fail);
  }

  function testName(k, chs) {
    var t = k.split('/')[2];
    if (t === 'penuh') return 'Ujian Penuh';
    if (t === 'kbat') return 'Ujian KBAT';
    if (t && t[0] === 'b') { var i = +t.slice(1); return 'Ujian Bab ' + (i + 1) + (chs && chs[i] ? ': ' + chs[i][0] : ''); }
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
      else if (/^b\d+$/.test(test) && chs[+test.slice(1)]) { pool = chs[+test.slice(1)][2] || []; n = pool.length; title = 'Bab ' + (+test.slice(1) + 1) + ' · ' + title; }
      else { test = 'penuh'; chs.forEach(function (c) { pool = pool.concat(c[2] || []); }); }
      if (!pool.length) return fail(new Error('Tiada soalan untuk ujian ini.'));
      runQuiz({ f: f, sid: sid, test: test, title: title, qs: shuffle(pool).slice(0, n).map(function (q) { return mkQ(q, sid); }), i: 0, score: 0, answers: [], t0: Date.now(), chs: chs });
    }, fail);
  }

  function backHref(st) { return st.mixed ? '#/t/' + st.f : '#/t/' + st.f + '/' + st.sid + '/ujian'; }

  function runQuiz(st) {
    var q = st.qs[st.i], n = st.qs.length, pct = Math.round(st.i * 100 / n);
    var h = '<div class="q-top"><a class="crumb" style="margin:0" href="' + backHref(st) + '">‹ Keluar</a><span class="q-title">' + esc(st.title) + '</span><span>⭐ ' + st.score + '</span></div>' +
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
    store.hist.unshift({ k: k, s: st.score, n: n, p: p, t: Date.now() });
    store.hist = store.hist.slice(0, 300);
    if (store.best[k] == null || p > store.best[k]) store.best[k] = p;
    save();
    var wrong = st.answers.filter(function (a) { return !a.ok; });
    var h = '<div class="panel result"><div class="q-label">KEPUTUSAN</div><h2>' + esc(st.title) + '</h2>' +
      '<div class="ring" style="--p:' + p + '"><div>' + p + '%</div></div>' +
      '<div class="grade">Gred ' + grade(p) + '</div><p><b>' + st.score + ' / ' + n + '</b> betul · ' + Math.floor(secs / 60) + ' min ' + (secs % 60) + ' saat</p><p>' + praise(p) + '</p>' +
      '<div class="btn-row"><a class="btn ghost" href="' + backHref(st) + '">' + (st.mixed ? 'Tingkatan ' + st.f : '📋 Senarai ujian') + '</a><button class="btn" id="again">🔁 Cuba lagi</button></div>';
    if (wrong.length) {
      h += '<div class="review"><h3>Semak jawapan salah (' + wrong.length + ')</h3>' + wrong.map(function (a) {
        var right = a.q.opts.filter(function (o) { return o.ok; })[0].t;
        return '<div class="item"><b>' + fmt(a.q.text) + '</b><br><span class="a-no">' + fmt(a.q.opts[a.pick].t) + '</span> → <span class="a-ok">' + fmt(right) + '</span>' + (a.q.why ? '<br><span class="tiny">' + fmt(a.q.why) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    } else h += '<p>🎉 Semua jawapan betul!</p>';
    h += '</div>';
    render(h);
    document.getElementById('again').addEventListener('click', function () { startQuiz(st.f, st.sid, st.test); });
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
      if (!store.hist.length) h += '<div class="panel empty">Belum ada ujian diambil. Pilih tingkatan dan subjek untuk bermula! 🚀</div>';
      else {
        h += '<div class="panel"><h3>Sejarah ujian</h3><table class="rec">' + store.hist.slice(0, 30).map(function (r) {
          var parts = r.k.split('/'), nm = parts[1] === 'campuran' ? 'Campuran' : (SUBJECTS[parts[1]] || {}).name;
          return '<tr><td>T' + parts[0] + ' · ' + esc(nm) + ' · ' + esc(testName(r.k)) + '<br><span class="tiny">' + new Date(r.t).toLocaleString('ms-MY') + '</span></td><td>' + r.s + '/' + r.n + ' (' + r.p + '%)</td></tr>';
        }).join('') + '</table><button class="btn ghost" id="reset" style="margin-top:12px">Padam semua rekod</button></div>';
      }
      render(h);
      var rs = document.getElementById('reset');
      if (rs) rs.addEventListener('click', function () {
        if (confirm('Padam semua rekod ujian dan tanda bacaan?')) { store = { read: {}, best: {}, hist: [] }; save(); viewRecords(); }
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
    if (parts[0] === 'rekod') return viewRecords();
    if (parts[0] === 't' && FORMS[parts[1]]) {
      var f = +parts[1];
      if (!parts[2]) return viewForm(f);
      if (parts[2] === 'campuran') return startQuiz(f, 'campuran');
      if (!SUBJECTS[parts[2]]) return viewForm(f);
      if (parts[3] === 'mula') return startQuiz(f, parts[2], parts[4] || 'penuh');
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
