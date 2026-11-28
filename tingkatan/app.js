/* Genius Tingkatan — nota & ujian KSSM Tingkatan 1–5 */
(function () {
  'use strict';

  // ---------- Metadata ----------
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
    fz:  { name: 'Fizik', icon: '⚛️', color: '#e0ecff' },
    km:  { name: 'Kimia', icon: '⚗️', color: '#f3e3ff' },
    bio: { name: 'Biologi', icon: '🧬', color: '#dcf7e9' },
    mtt: { name: 'Matematik Tambahan', icon: '📐', color: '#fff1cc' },
    pp:  { name: 'Prinsip Perakaunan', icon: '📒', color: '#e6f0dd' },
    ek:  { name: 'Ekonomi', icon: '📈', color: '#dff3ec' },
    pn:  { name: 'Perniagaan', icon: '💼', color: '#f3eadf' },
    sk:  { name: 'Sains Komputer', icon: '🖥️', color: '#e3e9f7' }
  };
  var FORMS = {
    1: { art: '📚', tint: '#e8ecff', border: '#aab8ff', theme: 'Asas yang kukuh' },
    2: { art: '🌏', tint: '#fff2cf', border: '#ffd77a', theme: 'Teroka & kembangkan' },
    3: { art: '🧑‍🏫', tint: '#efe6ff', border: '#c3a9ff', theme: 'Bersedia untuk PT3/PBS' },
    4: { art: '🧪', tint: '#dcf7ec', border: '#8fdcbc', theme: 'Menuju SPM' },
    5: { art: '🎓', tint: '#ffe6e0', border: '#f4a99a', theme: 'Tahun SPM' }
  };
  var QUIZ_LEN = 15, MIX_LEN = 20;

  // ---------- Data registry (data/t1.js ... t5.js call GT.register) ----------
  var DATA = {};
  window.GT = { register: function (form, subjects) { DATA[form] = subjects; } };
  var loading = {};
  function loadForm(f) {
    if (DATA[f]) return Promise.resolve(DATA[f]);
    if (!loading[f]) {
      loading[f] = new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = 'data/t' + f + '.js?v=1';
        s.onload = function () { DATA[f] ? res(DATA[f]) : rej(new Error('data')); };
        s.onerror = function () { delete loading[f]; rej(new Error('Gagal memuatkan data Tingkatan ' + f)); };
        document.head.appendChild(s);
      });
    }
    return loading[f];
  }
  function loadAll() { return Promise.all([1, 2, 3, 4, 5].map(loadForm)); }

  // ---------- Storage (per-device progress) ----------
  var KEY = 'genius-tingkatan:v1';
  var store = { read: {}, best: {}, hist: [] };
  try { var raw = localStorage.getItem(KEY); if (raw) { var p = JSON.parse(raw); store.read = p.read || {}; store.best = p.best || {}; store.hist = p.hist || []; } } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

  // ---------- Helpers ----------
  var app = document.getElementById('app');
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function grade(p) {
    return p >= 90 ? 'A+' : p >= 80 ? 'A' : p >= 70 ? 'A-' : p >= 65 ? 'B+' : p >= 60 ? 'B' : p >= 55 ? 'C+' : p >= 50 ? 'C' : p >= 45 ? 'D' : p >= 40 ? 'E' : 'G';
  }
  function praise(p) {
    return p >= 90 ? 'Cemerlang! Teruskan usaha 🌟' : p >= 70 ? 'Bagus! Sedikit lagi ke puncak 💪' : p >= 50 ? 'Lulus. Ulang kaji nota dan cuba lagi 📖' : 'Jangan putus asa — baca nota dan cuba sekali lagi 🔁';
  }
  function chapterCount(f) { var n = 0, d = DATA[f]; for (var k in d) n += d[k].chapters.length; return n; }
  function questionCount(f) { var n = 0, d = DATA[f]; for (var k in d) n += d[k].quiz.length; return n; }
  function readPct(f, sid) {
    var ch = DATA[f][sid].chapters, r = 0;
    for (var i = 0; i < ch.length; i++) if (store.read[f + '/' + sid + '/' + i]) r++;
    return ch.length ? Math.round(r * 100 / ch.length) : 0;
  }
  function formPct(f) {
    var tot = 0, r = 0, d = DATA[f];
    for (var sid in d) for (var i = 0; i < d[sid].chapters.length; i++) { tot++; if (store.read[f + '/' + sid + '/' + i]) r++; }
    return tot ? Math.round(r * 100 / tot) : 0;
  }
  function render(html) { app.innerHTML = html; window.scrollTo(0, 0); }
  function crumb(href, label) { return '<a class="crumb" href="' + href + '">‹ ' + esc(label) + '</a>'; }
  function fail(err) { render('<div class="panel empty">⚠️ ' + esc(err.message || err) + '<br><br><a class="btn ghost" href="#/">Kembali</a></div>'); }

  // ---------- Views ----------
  function viewHome() {
    loadAll().then(function () {
      var subj = 0, ch = 0, q = 0;
      [1, 2, 3, 4, 5].forEach(function (f) { subj += Object.keys(DATA[f]).length; ch += chapterCount(f); q += questionCount(f); });
      var h = '<section class="hero"><div class="kicker">BELAJAR • FAHAM • UJI MINDA</div>' +
        '<h1>Jom Cemerlang,<br>Tingkatan 1–5!</h1>' +
        '<p>Nota ringkas setiap bab untuk semua subjek KSSM, dan ujian bagi setiap subjek. Pilih tingkatan anda dan mula belajar!</p>' +
        '<div class="deco" aria-hidden="true">🎓</div>' +
        '<div class="pills"><span class="pill"><b>5</b>Tingkatan</span><span class="pill"><b>' + subj + '</b>Subjek</span><span class="pill"><b>' + ch + '</b>Bab</span><span class="pill"><b>' + q + '</b>Soalan</span></div></section>';
      h += '<div class="stats"><div class="stat"><b>' + Object.keys(store.read).length + '</b><span>Bab dibaca</span></div>' +
        '<div class="stat"><b>' + store.hist.length + '</b><span>Ujian diambil</span></div>' +
        '<div class="stat"><b>' + Object.keys(store.best).length + '</b><span>Subjek diuji</span></div></div>';
      h += '<div class="sec-title"><h2>Tingkatan</h2><span class="badge">KSSM</span></div><div class="grid">';
      [1, 2, 3, 4, 5].forEach(function (f) {
        var F = FORMS[f], pct = formPct(f);
        h += '<a class="card" href="#/t/' + f + '"><div class="form-art" style="background:' + F.tint + ';border-color:' + F.border + '" aria-hidden="true">' + F.art + '</div>' +
          '<h3>Tingkatan ' + f + '</h3><span class="dash">' + Object.keys(DATA[f]).length + ' subjek</span>' +
          '<div class="bar" title="' + pct + '% nota dibaca"><i style="width:' + pct + '%"></i></div><span class="tiny">' + pct + '% nota dibaca</span></a>';
      });
      h += '</div>';
      h += '<p class="foot">Nota disusun mengikut topik utama KSSM sebagai ulang kaji ringkas. Sentiasa rujuk buku teks dan guru anda.<br>' +
        'Kemajuan disimpan dalam peranti ini sahaja. <button class="theme-btn" id="themeBtn">Tukar tema</button></p>';
      render(h);
      bindTheme();
    }, fail);
  }

  function viewForm(f) {
    loadForm(f).then(function (d) {
      var ids = Object.keys(d);
      var h = crumb('#/', 'Utama') +
        '<div class="page-head"><div class="ico" style="background:' + FORMS[f].tint + '">' + FORMS[f].art + '</div><div><h1>Tingkatan ' + f + '</h1><p>' + esc(FORMS[f].theme) + ' · ' + ids.length + ' subjek · ' + chapterCount(f) + ' bab</p></div></div>';
      h += '<div class="panel mix"><h3>📝 Ujian Campuran Tingkatan ' + f + '</h3><p class="tiny" style="margin:4px 0 12px">' + MIX_LEN + ' soalan rawak daripada semua subjek Tingkatan ' + f + '.</p>' +
        '<a class="btn" href="#/t/' + f + '/campuran">Mula ujian campuran</a></div>';
      h += '<input class="search" id="q" type="search" placeholder="🔎 Cari subjek atau bab…" aria-label="Cari subjek atau bab">';
      h += '<div class="grid g3" id="subjGrid">';
      ids.forEach(function (sid) {
        var S = SUBJECTS[sid], s = d[sid], pct = readPct(f, sid), best = store.best[f + '/' + sid];
        var hay = (S.name + ' ' + s.chapters.map(function (c) { return c[0]; }).join(' ')).toLowerCase();
        h += '<a class="card subj" data-hay="' + esc(hay) + '" href="#/t/' + f + '/' + sid + '"><div class="ico" style="background:' + S.color + '">' + S.icon + '</div>' +
          '<h3>' + esc(S.name) + '</h3><span class="meta">' + s.chapters.length + ' bab · ' + s.quiz.length + ' soalan</span>' +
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

  function viewSubject(f, sid, tab) {
    loadForm(f).then(function (d) {
      var s = d[sid], S = SUBJECTS[sid];
      if (!s) return fail(new Error('Subjek tidak dijumpai'));
      var best = store.best[f + '/' + sid];
      var h = crumb('#/t/' + f, 'Tingkatan ' + f) +
        '<div class="page-head"><div class="ico" style="background:' + S.color + '">' + S.icon + '</div><div><h1>' + esc(S.name) + '</h1><p>Tingkatan ' + f + ' · ' + s.chapters.length + ' bab · ' + s.quiz.length + ' soalan</p></div></div>' +
        '<div class="tabs" role="tablist"><button role="tab" data-tab="nota" aria-selected="' + (tab !== 'ujian') + '">📘 Nota</button><button role="tab" data-tab="ujian" aria-selected="' + (tab === 'ujian') + '">✏️ Ujian</button></div>';
      if (tab !== 'ujian') {
        h += '<p class="sec-sub">Ketik bab untuk membaca nota. Tandakan apabila selesai.</p>';
        s.chapters.forEach(function (c, i) {
          var key = f + '/' + sid + '/' + i, done = !!store.read[key];
          h += '<details class="chapter' + (done ? ' done' : '') + '"><summary><span class="chap-no">' + (done ? '✓' : i + 1) + '</span><span class="chap-title">' + fmt(c[0]) + '</span><span class="chev">›</span></summary>' +
            '<ul class="notes">' + c[1].map(function (n) { return '<li>' + fmt(n) + '</li>'; }).join('') + '</ul>' +
            '<label class="mark"><input type="checkbox" data-key="' + key + '"' + (done ? ' checked' : '') + '> Saya sudah faham bab ini</label></details>';
        });
        h += '<a class="btn" style="margin-top:10px" href="#/t/' + f + '/' + sid + '/ujian">✏️ Ambil ujian ' + esc(S.name) + '</a>';
      } else {
        var hist = store.hist.filter(function (r) { return r.k === f + '/' + sid; }).slice(0, 5);
        h += '<div class="panel"><h3>Ujian ' + esc(S.name) + ' T' + f + '</h3><p class="tiny" style="margin:6px 0 14px">' + Math.min(QUIZ_LEN, s.quiz.length) + ' soalan aneka pilihan dipilih secara rawak daripada ' + s.quiz.length + ' soalan. Jawapan dan penerangan ditunjukkan selepas setiap soalan.</p>' +
          (best != null ? '<p><span class="score-tag">Skor terbaik: ' + best + '% · Gred ' + grade(best) + '</span></p>' : '') +
          '<a class="btn" href="#/t/' + f + '/' + sid + '/mula">Mula ujian</a></div>';
        if (hist.length) {
          h += '<div class="panel"><h3>Percubaan terkini</h3><table class="rec">' + hist.map(function (r) { return '<tr><td>' + new Date(r.t).toLocaleString('ms-MY') + '</td><td>' + r.s + '/' + r.n + ' · ' + r.p + '%</td></tr>'; }).join('') + '</table></div>';
        }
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

  // ---------- Quiz ----------
  function startQuiz(f, sid) {
    var mixed = sid === 'campuran';
    loadForm(f).then(function (d) {
      var pool = [];
      if (mixed) {
        Object.keys(d).forEach(function (k) { d[k].quiz.forEach(function (q) { pool.push({ q: q, sid: k }); }); });
      } else {
        if (!d[sid]) return fail(new Error('Subjek tidak dijumpai'));
        d[sid].quiz.forEach(function (q) { pool.push({ q: q, sid: sid }); });
      }
      var picked = shuffle(pool).slice(0, mixed ? MIX_LEN : QUIZ_LEN).map(function (it) {
        // data format: [soalan, [jawapan betul, salah, salah, salah], penerangan]
        var opts = it.q[1].map(function (t, i) { return { t: t, ok: i === 0 }; });
        return { text: it.q[0], opts: shuffle(opts), why: it.q[2] || '', sid: it.sid };
      });
      runQuiz({ f: f, sid: sid, mixed: mixed, qs: picked, i: 0, score: 0, answers: [], t0: Date.now() });
    }, fail);
  }

  function runQuiz(st) {
    var q = st.qs[st.i], n = st.qs.length, pct = Math.round(st.i * 100 / n);
    var back = st.mixed ? '#/t/' + st.f : '#/t/' + st.f + '/' + st.sid + '/ujian';
    var title = st.mixed ? 'Campuran T' + st.f : SUBJECTS[st.sid].name + ' T' + st.f;
    var h = '<div class="q-top"><a class="crumb" style="margin:0" href="' + back + '">‹ Keluar</a><span>' + esc(title) + '</span><span>⭐ ' + st.score + '</span></div>' +
      '<div class="q-top"><span>Soalan ' + (st.i + 1) + ' / ' + n + '</span><span>' + pct + '%</span></div>' +
      '<div class="bar" style="margin-bottom:14px"><i style="width:' + pct + '%"></i></div>' +
      '<div class="q-card">' + (st.mixed ? '<div class="q-subj">' + SUBJECTS[q.sid].icon + ' ' + esc(SUBJECTS[q.sid].name) + '</div>' : '') +
      '<div class="q-label">PILIH SATU JAWAPAN</div><h2 class="q-text">' + fmt(q.text) + '</h2>' +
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
        var right = q.opts.filter(function (o) { return o.ok; })[0].t;
        var last = st.i === n - 1;
        document.getElementById('fb').innerHTML = '<div class="explain ' + (ok ? 'ok' : 'no') + '">' + (ok ? '✅ <b>Betul!</b> ' : '❌ <b>Kurang tepat.</b> Jawapan: <b>' + fmt(right) + '</b>. ') + fmt(q.why) + '</div>' +
          '<button class="btn" id="next">' + (last ? 'Lihat keputusan' : 'Seterusnya →') + '</button>';
        var nx = document.getElementById('next');
        nx.focus();
        nx.addEventListener('click', function () { if (last) finishQuiz(st); else { st.i++; runQuiz(st); } });
      });
    });
  }

  function finishQuiz(st) {
    var n = st.qs.length, p = Math.round(st.score * 100 / n), k = st.f + '/' + st.sid;
    var secs = Math.round((Date.now() - st.t0) / 1000);
    store.hist.unshift({ k: k, s: st.score, n: n, p: p, t: Date.now() });
    store.hist = store.hist.slice(0, 200);
    if (store.best[k] == null || p > store.best[k]) store.best[k] = p;
    save();
    var title = st.mixed ? 'Ujian Campuran Tingkatan ' + st.f : SUBJECTS[st.sid].name + ' · Tingkatan ' + st.f;
    var wrong = st.answers.filter(function (a) { return !a.ok; });
    var h = '<div class="panel result"><div class="q-label">KEPUTUSAN</div><h2>' + esc(title) + '</h2>' +
      '<div class="ring" style="--p:' + p + '"><div>' + p + '%</div></div>' +
      '<div class="grade">Gred ' + grade(p) + '</div><p><b>' + st.score + ' / ' + n + '</b> betul · ' + Math.floor(secs / 60) + ' min ' + (secs % 60) + ' saat</p><p>' + praise(p) + '</p>' +
      '<div class="btn-row"><a class="btn ghost" href="' + (st.mixed ? '#/t/' + st.f : '#/t/' + st.f + '/' + st.sid) + '">' + (st.mixed ? 'Tingkatan ' + st.f : '📘 Baca nota') + '</a><button class="btn" id="again">🔁 Cuba lagi</button></div>';
    if (wrong.length) {
      h += '<div class="review"><h3>Semak jawapan salah (' + wrong.length + ')</h3>' + wrong.map(function (a) {
        var right = a.q.opts.filter(function (o) { return o.ok; })[0].t;
        return '<div class="item"><b>' + fmt(a.q.text) + '</b><br><span class="a-no">' + fmt(a.q.opts[a.pick].t) + '</span> → <span class="a-ok">' + fmt(right) + '</span>' + (a.q.why ? '<br><span class="tiny">' + fmt(a.q.why) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    } else {
      h += '<p>🎉 Semua jawapan betul!</p>';
    }
    h += '</div>';
    render(h);
    document.getElementById('again').addEventListener('click', function () { startQuiz(st.f, st.sid); });
  }

  // ---------- Records ----------
  function viewRecords() {
    loadAll().then(function () {
      var h = crumb('#/', 'Utama') + '<div class="page-head"><div class="ico" style="background:#fff1cc">🏆</div><div><h1>Rekod Pencapaian</h1><p>Disimpan dalam peranti ini</p></div></div>';
      [1, 2, 3, 4, 5].forEach(function (f) {
        var rows = Object.keys(DATA[f]).concat(['campuran']).filter(function (sid) { return store.best[f + '/' + sid] != null; });
        if (!rows.length) return;
        h += '<div class="panel"><h3>Tingkatan ' + f + '</h3><table class="rec">' + rows.map(function (sid) {
          var b = store.best[f + '/' + sid], nm = sid === 'campuran' ? '📝 Ujian Campuran' : SUBJECTS[sid].icon + ' ' + SUBJECTS[sid].name;
          return '<tr><td><a href="#/t/' + f + (sid === 'campuran' ? '' : '/' + sid + '/ujian') + '">' + esc(nm) + '</a></td><td>' + b + '% · ' + grade(b) + '</td></tr>';
        }).join('') + '</table></div>';
      });
      if (!store.hist.length) h += '<div class="panel empty">Belum ada ujian diambil. Pilih tingkatan dan subjek untuk bermula! 🚀</div>';
      else {
        h += '<div class="panel"><h3>Sejarah ujian</h3><table class="rec">' + store.hist.slice(0, 30).map(function (r) {
          var parts = r.k.split('/'), nm = parts[1] === 'campuran' ? 'Campuran' : (SUBJECTS[parts[1]] || {}).name;
          return '<tr><td>T' + parts[0] + ' · ' + esc(nm) + '<br><span class="tiny">' + new Date(r.t).toLocaleString('ms-MY') + '</span></td><td>' + r.s + '/' + r.n + ' (' + r.p + '%)</td></tr>';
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
      var dark = document.documentElement.getAttribute('data-theme') === 'dark' ||
        (!document.documentElement.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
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
      if (parts[3] === 'mula') return startQuiz(f, parts[2]);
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
