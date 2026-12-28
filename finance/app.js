/* Aurum — personal finance PWA. All data lives in this device's localStorage. */
(function () {
  'use strict';
  var KEY = 'aurum.v1';
  var esc = Charts.esc;

  /* ---------- categories ----------
     Expense categories 1-8 own a fixed chart colour slot (colour follows the
     category, never its rank). The rest share the grey "Other" in charts. */
  var CATS = {
    housing:   { n: 'Housing',       e: '🏠', k: 'expense', s: 1 },
    food:      { n: 'Food & Dining', e: '🍜', k: 'expense', s: 2 },
    transport: { n: 'Transport',     e: '🚗', k: 'expense', s: 3 },
    bills:     { n: 'Bills',         e: '💡', k: 'expense', s: 4 },
    shopping:  { n: 'Shopping',      e: '🛍️', k: 'expense', s: 5 },
    health:    { n: 'Health',        e: '💊', k: 'expense', s: 6 },
    fun:       { n: 'Entertainment', e: '🎬', k: 'expense', s: 7 },
    education: { n: 'Education',     e: '📚', k: 'expense', s: 8 },
    travel:    { n: 'Travel',        e: '✈️', k: 'expense', s: 0 },
    gifts:     { n: 'Gifts & Charity', e: '🎁', k: 'expense', s: 0 },
    personal:  { n: 'Personal care', e: '💇', k: 'expense', s: 0 },
    cash:      { n: 'Cash withdrawal', e: '🏧', k: 'expense', s: 0 },
    fees:      { n: 'Bank fees',     e: '🏦', k: 'expense', s: 0 },
    loans:     { n: 'Loans & cards', e: '💳', k: 'expense', s: 0 },
    other:     { n: 'Other',         e: '📦', k: 'expense', s: 0 },
    salary:    { n: 'Salary',        e: '💼', k: 'income', s: 1 },
    business:  { n: 'Business',      e: '🏪', k: 'income', s: 3 },
    invest:    { n: 'Investments',   e: '📈', k: 'income', s: 6 },
    gift_in:   { n: 'Gifts',         e: '🎉', k: 'income', s: 7 },
    other_in:  { n: 'Other income',  e: '💰', k: 'income', s: 0 },
    transfer:  { n: 'Transfer',      e: '🔁', k: 'transfer', s: 0 }
  };
  var BUILTIN = Object.keys(CATS), EXP, INC;
  /* Your own categories (S.cats) join the built-in ones. In charts they share the
     grey "Other" slot (no extra hues), and are listed by name in the category table. */
  /* match words for your own categories: a category called Jenny matches notes such as "Transfer to JENNY" */
  function catWords(c) { return (c.w && c.w.length ? c.w : [c.n]).map(function (w) { return String(w).trim().toLowerCase(); }).filter(Boolean); }
  function wordsRe(words) { return new RegExp('(^|[^a-z0-9])(' + words.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'); }).join('|') + ')(?![a-z0-9])', 'i'); }
  function wordRe(w) { return new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z0-9])', 'i'); }
  function hitWords(words, note) {
    return !!note && words.some(function (ph) { var toks = ph.split(/\s+/).filter(Boolean); return toks.length && toks.every(function (w) { return wordRe(w).test(note); }); });
  }
  function matchCustom(note, kind) {
    if (!note) return null;
    var cs = (S.cats || []).filter(function (c) { return c.k === kind; });
    for (var i = 0; i < cs.length; i++) { var w = catWords(cs[i]); if (w.length && hitWords(w, note)) return cs[i].id; }
    return null;
  }
  function catMatches(c) {
    var w = catWords(c);
    return S.tx.filter(function (t) { return t.type === c.k && t.cat !== c.id && hitWords(w, t.note); });
  }
  /* move earlier transactions that mention the category's words into it, with undo */
  function moveMatches(c, list, after) {
    var before = list.map(function (t) { return [t, t.cat]; });
    list.forEach(function (t) { t.cat = c.id; });
    save(); draw();
    toast('Moved ' + list.length + ' to ' + c.e + ' ' + c.n, 'Undo', function () { before.forEach(function (x) { x[0].cat = x[1]; }); save(); draw(); if (after) after(); });
    if (after) after();
  }
  /* one or several categories: each transaction goes to the first category that matches it */
  function moveSheet(cs, after) {
    cs = [].concat(cs).filter(Boolean);
    var claimed = {}, groups = [], all = [];
    cs.forEach(function (c) {
      var list = catMatches(c).filter(function (t) { return !claimed[t.id]; });
      list.forEach(function (t) { claimed[t.id] = c; all.push(t); });
      if (list.length) groups.push({ c: c, list: list, tot: list.reduce(function (a, t) { return a + t.amount; }, 0) });
    });
    if (!all.length) { if (after) after(); return; }
    all.sort(byDate).reverse();
    var one = groups.length === 1 ? groups[0] : null, from = {};
    all.forEach(function (t) { var n = catOf(t.cat).n; from[n] = (from[n] || 0) + 1; });
    openSheet((one ? '<p class="sub" style="margin-top:-6px"><b>' + all.length + '</b> earlier transaction' + (all.length > 1 ? 's mention' : ' mentions') + ' “' + esc(catWords(one.c).join('”, “')) + '” (' + esc(money(one.tot)) + '). Move ' + (all.length > 1 ? 'them' : 'it') + ' to ' + esc(one.c.e + ' ' + one.c.n) + '?</p>'
        : '<p class="sub" style="margin-top:-6px"><b>' + all.length + '</b> earlier transactions mention these names. Move them?</p><ul class="mv-groups">' + groups.map(function (g) { return '<li><span>' + esc(g.c.e + ' ' + g.c.n) + '</span><span class="num">' + g.list.length + '× · ' + esc(money(g.tot)) + '</span></li>'; }).join('') + '</ul>') +
      '<p class="note" style="margin-top:0">Now in: ' + Object.keys(from).map(function (k) { return esc(k) + ' (' + from[k] + ')'; }).join(', ') + '</p>' +
      txListHTML(all.slice(0, 6), false) + (all.length > 6 ? '<p class="note">…and ' + (all.length - 6) + ' more</p>' : '') +
      '<div class="btn-row"><button type="button" class="btn ghost" id="mvNo">Not now</button><button type="button" class="btn" id="mvYes">Move ' + all.length + '</button></div>', one ? 'Move to ' + one.c.n : 'Move to people');
    $('#mvNo').onclick = function () { if (after) after(); else closeSheet(); };
    $('#mvYes').onclick = function () {
      var before = all.map(function (t) { return [t, t.cat]; });
      all.forEach(function (t) { t.cat = claimed[t.id].id; });
      save(); draw();
      toast('Moved ' + all.length + (one ? ' to ' + one.c.e + ' ' + one.c.n : ' transactions'), 'Undo', function () { before.forEach(function (x) { x[0].cat = x[1]; }); save(); draw(); if (after) after(); });
      if (after) after(); else closeSheet();
    };
  }

  /* search all transactions by any text, tick the ones that belong to a category, and move them (with undo) */
  function assignSheet(c, after) {
    var isP = c.p, first = c.n.split(' ')[0].toLowerCase();
    var q0 = isP ? first : catWords(c)[0] || c.n.toLowerCase();
    var acctIds = {}; S.accounts.forEach(function (a) { acctIds[a.id] = a; });
    var picked = {};
    openSheet('<p class="sub" style="margin-top:-6px">Search every month for transactions that belong to ' + esc(c.e + ' ' + c.n) + ', for example part of a name. Tick them and move them here.</p>' +
      '<label class="field"><span>Search notes</span><input id="aQ" value="' + esc(q0) + '" autocomplete="off" placeholder="e.g. ratna, malik, jen"></label>' +
      '<div class="imp-bar"><span id="aSum" class="sub" style="margin:0"></span><span><button type="button" class="link" id="aAll">Select all</button> <button type="button" class="link" id="aNone">None</button></span></div>' +
      '<div id="aList" class="as-list"></div>' +
      '<label class="imp-bal" id="aWordW"><input type="checkbox" id="aWord" checked><span id="aWordT"></span></label>' +
      '<div class="btn-row"><button type="button" class="btn ghost" id="aBack">Back</button><button type="button" class="btn" id="aGo"></button></div>', 'Find transactions');
    var found = [];
    function hit(t, q) { var n = (t.note || '').toLowerCase(); return q.split(/\s+/).filter(Boolean).every(function (w) { return n.indexOf(w) >= 0; }); }
    function run() {
      var q = $('#aQ').value.trim().toLowerCase();
      found = q.length < 2 ? [] : S.tx.filter(function (t) {
        if (!hit(t, q)) return false;
        if (t.type === c.k) return true;
        return c.k === 'expense' && t.type === 'transfer'; /* money that left one of your accounts */
      }).sort(byDate).reverse();
      found.forEach(function (t) { if (picked[t.id] == null) picked[t.id] = t.cat !== c.id; });
      var shown = found.slice(0, 300);
      $('#aList').innerHTML = !q || q.length < 2 ? '<p class="note">Type at least 2 letters.</p>' : !found.length ? '<p class="note">No transactions mention “' + esc(q) + '”. Try another part of the name, or the account number your bank shows.</p>' :
        shown.map(function (t) {
          var here = t.cat === c.id && t.type === c.k, tr = t.type === 'transfer';
          return '<label class="as-row' + (here ? ' here' : '') + '"><input type="checkbox" data-aid="' + t.id + '"' + (here ? ' checked disabled' : picked[t.id] ? ' checked' : '') + '>' +
            '<span class="m"><b>' + esc(t.note) + '</b><small>' + esc(dayLabel(t.date)) + ' · ' + (here ? 'already here' : tr ? 'transfer to ' + esc(acctIds[t.to] ? acctIds[t.to].name : 'account') + ' → becomes spending' : esc(catOf(t.cat).e + ' ' + catOf(t.cat).n)) + '</small></span>' +
            '<span class="a num' + (t.type === 'income' ? ' in' : '') + '">' + esc(money(t.amount)) + '</span></label>';
        }).join('') + (found.length > 300 ? '<p class="note">Showing the latest 300 of ' + found.length + '. Type more to narrow it down.</p>' : '');
      var w = catWords(c);
      $('#aWordW').hidden = !q || q.length < 2 || !found.length || w.indexOf(q) >= 0 || hitWords(w, q);
      $('#aWordT').innerHTML = 'Also send future notes with “' + esc(q) + '” to ' + esc(c.n) + ' (adds a match word)';
      sum();
    }
    function sel() { return found.filter(function (t) { return picked[t.id] && !(t.cat === c.id && t.type === c.k); }); }
    function sum() {
      var l = sel(), tot = l.reduce(function (a, t) { return a + t.amount; }, 0);
      var months = {}; found.forEach(function (t) { months[ym(t.date)] = 1; }); var mk = Object.keys(months).sort();
      $('#aSum').textContent = found.length ? found.length + ' found' + (mk.length ? ' · ' + monthName(mk[0]) + (mk.length > 1 ? '–' + monthName(mk[mk.length - 1]) : '') : '') : '';
      var b = $('#aGo'); b.disabled = !l.length; b.textContent = l.length ? 'Move ' + l.length + ' (' + money(tot) + ')' : 'Nothing selected';
    }
    var tmr;
    $('#aQ').oninput = function () { clearTimeout(tmr); tmr = setTimeout(run, 150); };
    $('#aList').addEventListener('change', function (e) { var id = e.target.dataset.aid; if (id) { picked[id] = e.target.checked; sum(); } });
    $('#aAll').onclick = function () { found.forEach(function (t) { picked[t.id] = true; }); run(); };
    $('#aNone').onclick = function () { found.forEach(function (t) { picked[t.id] = false; }); run(); };
    $('#aBack').onclick = function () { (after || manageCatsSheet)(); };
    $('#aGo').onclick = function () {
      var l = sel(); if (!l.length) return;
      var before = l.map(function (t) { return JSON.stringify(t); });
      var q = $('#aQ').value.trim().toLowerCase(), addWord = !$('#aWordW').hidden && $('#aWord').checked, rec = (S.cats || []).find(function (x) { return x.id === c.id; }), oldW = rec && rec.w ? rec.w.slice() : null;
      l.forEach(function (t) {
        if (t.type === 'transfer') { t.type = 'expense'; t.to = undefined; }
        t.cat = c.id;
      });
      if (addWord && rec) { rec.w = catWords(rec).concat([q]).slice(0, 8); }
      S.tx = JSON.parse(JSON.stringify(S.tx));
      save(); refreshCats(); draw();
      toast('Moved ' + l.length + ' to ' + c.e + ' ' + c.n, 'Undo', function () {
        var back = {}; before.forEach(function (j) { var o = JSON.parse(j); back[o.id] = o; });
        S.tx = S.tx.map(function (t) { return back[t.id] || t; });
        if (rec) rec.w = oldW || undefined;
        save(); refreshCats(); draw();
      });
      (after || manageCatsSheet)();
    };
    run();
  }

  /* ---------- people you send money to ---------- */
  var TRF_RE = /\b(duit\s*now|transfer|trf|tfr|trsf|ibg|ibft|giro|interbank|instant|fund|p2p|send\s*money|pay\s*to)\b/i;
  var TRF_STOP = ('duitnow duit now transfer transfers trf tfr trsf tr ibg ibft giro interbank instant fund funds to from fr pay payment pymt pmt send money ' +
    'online mobile mb m2u maybank2u maybank clicks cimb rhb public pbe hlb hong leong ambank bsn bank islam muamalat affin alliance uob ocbc hsbc ' +
    'dr cr inst qr p2p ref reference acc account acct party third own other others a c the via by for of and inter fav favourite favorite outward inward ' +
    'debit credit trx txn transaction sa ca savings current wallet tng touch n go ewallet boost grabpay shopeepay jompay fpx').split(' ');
  var TRF_STOPSET = {}; TRF_STOP.forEach(function (w) { TRF_STOPSET[w] = 1; });
  var NOT_PERSON = /\b(sdn|bhd|berhad|enterprise|trading|plt|services|resources|holdings|ventures|solutions|store|shop|restoran|restaurant|cafe|mart|bhd\.?|co|company|ltd|corp|gmbh|inc|llc|tnb|unifi|astro|insurance|takaful|loan|card)\b/i;
  function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }
  /* "DuitNow Transfer JENNY RATNA", "IBG to Malik Faizal Bin Ahmad" -> "Jenny Ratna", "Malik Faizal" */
  function personFrom(note) {
    if (!note || !TRF_RE.test(note) || NOT_PERSON.test(note)) return null;
    var words = note.replace(/[^A-Za-z@'\s]/g, ' ').split(/\s+/).filter(Boolean), out = [];
    for (var i = 0; i < words.length; i++) {
      var lw = words[i].toLowerCase().replace(/^'+|'+$/g, '');
      if (out.length && /^(bin|binti|bt|bte|b|a\/l|a\/p|al|ap|s\/o|d\/o)$/.test(lw)) break;
      if (TRF_STOPSET[lw] || lw.length < 2 || /@/.test(lw)) { if (out.length) break; continue; }
      out.push(cap(lw)); if (out.length === 3) break;
    }
    var name = out.join(' ');
    return name.length >= 3 ? name : null;
  }
  function personCats() { return (S.cats || []).filter(function (c) { return c.p && c.k === 'expense'; }); }
  /* names found in transfer notes that are not someone's category yet */
  function suggestPeople() {
    var g = {};
    S.tx.forEach(function (t) {
      if (t.type !== 'expense' || catOf(t.cat).p) return;
      var n = personFrom(t.note); if (!n) return;
      var k = n.toLowerCase(); g[k] = g[k] || { n: n, c: 0, tot: 0 }; g[k].c++; g[k].tot += t.amount;
    });
    var have = {}; (S.cats || []).forEach(function (c) { have[c.n.toLowerCase()] = 1; });
    return Object.keys(g).filter(function (k) { return !have[k]; }).map(function (k) { return g[k]; })
      .sort(function (a, b) { return b.c - a.c || b.tot - a.tot; }).slice(0, 12);
  }
  /* add several people at once; a category named after the first name (e.g. Jenny) becomes Jenny Ratna */
  function addPeople(names) {
    S.cats = S.cats || [];
    var touched = [], seen = {};
    names.forEach(function (raw) {
      var full = raw.trim().replace(/\s+/g, ' ').replace(/[.,;]+$/, '');
      if (!full || full.length > 24 || seen[full.toLowerCase()]) return;
      seen[full.toLowerCase()] = 1;
      full = full.split(' ').map(function (w) { return /^[a-z]/.test(w) || w === w.toUpperCase() ? cap(w) : w; }).join(' ');
      var first = full.split(' ')[0], lf = full.toLowerCase(), l1 = first.toLowerCase();
      var c = S.cats.find(function (x) { return x.k === 'expense' && x.n.toLowerCase() === lf; }) ||
              S.cats.find(function (x) { return x.k === 'expense' && x.n.toLowerCase() === l1 && full !== first; });
      var words = [lf];
      if (c) { catWords(c).forEach(function (w) { if (words.indexOf(w) < 0) words.push(w); }); c.n = full; c.p = 1; if (c.e === '👩' || !c.e) c.e = '👤'; }
      else { c = { id: 'u_' + uid(), n: full, e: '👤', k: 'expense', p: 1 }; S.cats.push(c); }
      c.w = words.slice(0, 8);
      touched.push(c);
    });
    save(); refreshCats(); draw();
    return touched;
  }
  /* everything in Other (and Other income), grouped by note with numbers removed */
  function otherKey(note) { return (note || '').toLowerCase().replace(/\d+/g, ' ').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim() || '(no note)'; }
  function otherGroups() {
    var g = {};
    S.tx.forEach(function (t) {
      if (!((t.type === 'expense' && t.cat === 'other') || (t.type === 'income' && t.cat === 'other_in'))) return;
      var k = t.type + ':' + otherKey(t.note);
      if (!g[k]) g[k] = { k: k, type: t.type, list: [], tot: 0, note: t.note || '(no note)' };
      g[k].list.push(t); g[k].tot += t.amount;
    });
    return Object.keys(g).map(function (k) { var x = g[k]; x.list.sort(byDate); x.from = x.list[x.list.length - 1].date; x.to = x.list[0].date; x.note = x.list[0].note || '(no note)'; return x; })
      .sort(function (a, b) { return b.list.length - a.list.length || b.tot - a.tot; });
  }
  function otherSheet(after) {
    var gs = otherGroups().slice(0, 60);
    if (!gs.length) { toast('Nothing is in Other'); if (after) after(); return; }
    var people = personCats();
    function opts(g) {
      var o = '<option value="">Leave in Other</option>';
      if (people.length) o += '<optgroup label="' + (g.type === 'income' ? 'Money I sent to (becomes spending)' : 'People') + '">' + people.map(function (c) { return '<option value="' + c.id + '">' + esc(c.e + ' ' + c.n) + '</option>'; }).join('') + '</optgroup>';
      o += '<option value="__new">＋ New person…</option>';
      var list = (g.type === 'income' ? INC : EXP).filter(function (k) { return k !== 'other' && k !== 'other_in' && !CATS[k].p; });
      o += '<optgroup label="' + (g.type === 'income' ? 'Income' : 'Spending') + '">' + list.map(function (k) { return '<option value="' + k + '">' + esc(CATS[k].e + ' ' + CATS[k].n) + '</option>'; }).join('') + '</optgroup>';
      if (g.type === 'income') o += '<optgroup label="Spending (it was money going out)">' + EXP.filter(function (k) { return k !== 'other' && !CATS[k].p; }).map(function (k) { return '<option value="x:' + k + '">' + esc(CATS[k].e + ' ' + CATS[k].n) + '</option>'; }).join('') + '</optgroup>';
      return o;
    }
    var total = gs.reduce(function (a, g) { return a + g.list.length; }, 0);
    openSheet('<p class="sub" style="margin-top:-6px"><b>' + total + '</b> transactions are in Other, grouped by their note. Choose where each group belongs — for transfers, pick the person or add a new one.</p>' +
      '<div class="og-list">' + gs.map(function (g, i) {
        var guess = personFrom(g.note) || '';
        return '<div class="og" data-g="' + i + '"><div class="og-m"><b>' + esc(g.note) + '</b><small>' + g.list.length + '× · ' + esc(monthName(ym(g.from)) + (ym(g.from) !== ym(g.to) ? '–' + monthName(ym(g.to)) : '')) + ' · <span class="num' + (g.type === 'income' ? ' in' : '') + '">' + (g.type === 'income' ? '+' : '') + esc(money(g.tot)) + '</span>' + (g.type === 'income' ? ' · marked as income' : '') + '</small></div>' +
          '<select data-og="' + i + '" aria-label="Category for ' + esc(g.note) + '">' + opts(g) + '</select>' +
          '<input data-ogn="' + i + '" hidden maxlength="24" placeholder="Person\'s name, e.g. Jenny Ratna" value="' + esc(guess) + '"></div>';
      }).join('') + '</div>' +
      '<div class="btn-row"><button type="button" class="btn ghost" id="ogBack">Close</button><button type="button" class="btn" id="ogGo" disabled>Nothing chosen</button></div>', 'Sort Other');
    function chosen() { return gs.map(function (g, i) { var v = $('[data-og="' + i + '"]').value; return v ? { g: g, v: v, name: ($('[data-ogn="' + i + '"]').value || '').trim() } : null; }).filter(Boolean); }
    function upd() {
      var c = chosen(), n = c.reduce(function (a, x) { return a + x.g.list.length; }, 0), b = $('#ogGo');
      b.disabled = !n; b.textContent = n ? 'Move ' + n + ' transaction' + (n > 1 ? 's' : '') : 'Nothing chosen';
    }
    $$('[data-og]').forEach(function (sel) { sel.onchange = function () { var inp = $('[data-ogn="' + sel.dataset.og + '"]'); inp.hidden = sel.value !== '__new'; if (!inp.hidden) inp.focus(); sel.closest('.og').classList.toggle('set', !!sel.value); upd(); }; });
    $('#ogBack').onclick = function () { if (after) after(); else closeSheet(); };
    $('#ogGo').onclick = function () {
      var c = chosen();
      var missing = c.filter(function (x) { return x.v === '__new' && !x.name; });
      if (missing.length) return toast('Type a name for the new person');
      var before = [], newNames = [];
      c.forEach(function (x) { if (x.v === '__new') newNames.push(x.name); });
      var made = newNames.length ? addPeople(newNames) : [];
      var byName = {}; made.forEach(function (m) { byName[m.n.toLowerCase()] = m.id; });
      var moved = 0;
      c.forEach(function (x) {
        var id = x.v, toExp = false;
        if (id === '__new') { var nm = x.name.trim().replace(/\s+/g, ' ').toLowerCase(); id = byName[nm] || (made.find(function (m) { return m.n.toLowerCase() === nm; }) || made.find(function (m) { return m.n.toLowerCase().indexOf(nm) === 0 || nm.indexOf(m.n.toLowerCase()) === 0; }) || {}).id; }
        if (id && id.indexOf('x:') === 0) { id = id.slice(2); toExp = true; }
        if (!id || !CATS[id]) return;
        if (CATS[id].k === 'expense' && x.g.type === 'income') toExp = true;
        x.g.list.forEach(function (t) {
          before.push(JSON.stringify(t));
          if (toExp) t.type = 'expense';
          t.cat = id; moved++;
        });
      });
      save(); refreshCats(); draw();
      toast('Moved ' + moved + ' transaction' + (moved === 1 ? '' : 's') + ' out of Other', 'Undo', function () {
        var back = {}; before.forEach(function (j) { var o = JSON.parse(j); back[o.id] = o; });
        S.tx = S.tx.map(function (t) { return back[t.id] || t; }); save(); draw();
      });
      var left = otherGroups().length;
      if (left) otherSheet(after); else if (after) after(); else closeSheet();
    };
  }

  /* ---------- re-organise everything imported from bank statements ---------- */
  /* a note's category when you have always put that note in the same category */
  function learnedMap() {
    var m = {}, out = {};
    S.tx.forEach(function (t) {
      if ((t.type !== 'expense' && t.type !== 'income') || !t.note || t.cat === 'other' || t.cat === 'other_in') return;
      var k = t.type + ':' + otherKey(t.note); m[k] = m[k] || {}; m[k][t.cat] = (m[k][t.cat] || 0) + 1;
    });
    Object.keys(m).forEach(function (k) { var cs = Object.keys(m[k]); if (cs.length === 1) out[k] = cs[0]; });
    return out;
  }
  function recatPlan(all) {
    var learned = learnedMap(), out = [];
    S.tx.forEach(function (t) {
      if ((t.type !== 'expense' && t.type !== 'income') || !t.note) return;
      var inOther = t.cat === 'other' || t.cat === 'other_in';
      if (!inOther && !(all && t.src === 'statement')) return;
      if (!inOther && CATS[t.cat] && CATS[t.cat].custom) return; /* never undo your own categories and people */
      var to = matchCustom(t.note, t.type), why = 'your match words', np = null;
      if (!to && inOther) { to = learned[t.type + ':' + otherKey(t.note)]; why = 'same as your other “' + t.note + '”'; }
      if (!to) { var g = Statement.guessCategory(t.note, t.type === 'income' ? 'in' : 'out'); if (g !== 'other' && g !== 'other_in' && CATS[g] && CATS[g].k === t.type) { to = g; why = 'bank statement words'; } }
      if (!to && t.type === 'expense') { var pn = personFrom(t.note); if (pn) { np = pn; why = 'transfer to a person'; } }
      if (!to && !np) return;
      if (to && to === t.cat) return;
      out.push({ t: t, to: to, np: np, why: why });
    });
    return out;
  }
  function recatSheet(after, all) {
    var plan = recatPlan(!!all), groups = {}, order = [];
    plan.forEach(function (c) {
      var key = c.np ? 'np:' + c.np.toLowerCase() : 'c:' + c.to;
      if (!groups[key]) { groups[key] = { key: key, np: c.np, to: c.to, list: [], tot: 0, on: true }; order.push(key); }
      groups[key].list.push(c); groups[key].tot += c.t.amount;
    });
    var gs = order.map(function (k) { return groups[k]; }).sort(function (a, b) { return b.list.length - a.list.length; });
    var imported = S.tx.filter(function (t) { return t.src === 'statement'; }).length;
    function label(g) { return g.np ? '👤 ' + esc(g.np) + ' <span class="tag">new person</span>' : esc(CATS[g.to].e + ' ' + CATS[g.to].n); }
    openSheet('<p class="sub" style="margin-top:-6px">Checks ' + (imported ? imported + ' transactions from your bank statements' : 'your transactions') + ' against bank and shop names, the people you send money to, and the choices you already made. Untick anything that looks wrong.</p>' +
      '<label class="imp-bal" style="margin-top:0"><input type="checkbox" id="rcAll"' + (all ? ' checked' : '') + '><span>Also re-check imported transactions that already have a category (keeps your own categories and people)</span></label>' +
      (gs.length ? '<div class="rc-list">' + gs.map(function (g, i) {
        var from = {}; g.list.forEach(function (c) { var n = catOf(c.t.cat).n; from[n] = (from[n] || 0) + 1; });
        var samples = []; g.list.forEach(function (c) { if (samples.indexOf(c.t.note) < 0 && samples.length < 3) samples.push(c.t.note); });
        return '<label class="rc"><input type="checkbox" data-rc="' + i + '" checked><span class="m"><b>' + label(g) + '</b><small>' + g.list.length + ' · ' + esc(money(g.tot)) + ' · from ' + Object.keys(from).map(function (k) { return esc(k) + (from[k] > 1 ? ' ' + from[k] : ''); }).join(', ') + '</small><small class="ex">' + samples.map(esc).join(' · ') + '</small></span></label>';
      }).join('') + '</div>' : '<div class="empty" style="padding:22px 6px"><div class="e">✅</div>Nothing more can be sorted automatically.' + (S.tx.some(function (t) { return t.cat === 'other' || t.cat === 'other_in'; }) ? ' Use <b>Sort Other</b> for what is left — it lets you choose for each group.' : '') + '</div>') +
      '<div class="btn-row"><button type="button" class="btn ghost" id="rcBack">' + (gs.length ? 'Cancel' : 'Close') + '</button>' + (gs.length ? '<button type="button" class="btn" id="rcGo"></button>' : (S.tx.some(function (t) { return t.cat === 'other' || t.cat === 'other_in'; }) ? '<button type="button" class="btn" id="rcOther">Sort Other</button>' : '')) + '</div>', 'Re-organise categories');
    function sum() { var n = 0; gs.forEach(function (g) { if (g.on) n += g.list.length; }); var b = $('#rcGo'); if (b) { b.disabled = !n; b.textContent = n ? 'Apply to ' + n : 'Nothing selected'; } }
    $$('[data-rc]').forEach(function (cb) { cb.onchange = function () { gs[+cb.dataset.rc].on = cb.checked; sum(); }; });
    $('#rcAll').onchange = function () { recatSheet(after, this.checked); };
    $('#rcBack').onclick = function () { if (after) after(); else closeSheet(); };
    var ro = $('#rcOther'); if (ro) ro.onclick = function () { otherSheet(after); };
    var go = $('#rcGo');
    if (go) go.onclick = function () {
      var sel = gs.filter(function (g) { return g.on; });
      var names = sel.filter(function (g) { return g.np; }).map(function (g) { return g.np; });
      var made = names.length ? addPeople(names) : [], idOf = {};
      made.forEach(function (c) { idOf[c.n.toLowerCase()] = c.id; });
      var before = [], n = 0;
      sel.forEach(function (g) {
        var id = g.np ? (idOf[g.np.toLowerCase()] || (made.find(function (c) { return c.n.toLowerCase() === g.np.toLowerCase(); }) || {}).id) : g.to;
        if (!id) return;
        g.list.forEach(function (c) { before.push(JSON.stringify(c.t)); c.t.cat = id; n++; });
      });
      save(); refreshCats(); draw();
      toast('Re-organised ' + n + ' transaction' + (n === 1 ? '' : 's'), 'Undo', function () {
        var back = {}; before.forEach(function (j) { var o = JSON.parse(j); back[o.id] = o; });
        S.tx = S.tx.map(function (t) { return back[t.id] || t; }); save(); draw();
      });
      var left = S.tx.filter(function (t) { return t.cat === 'other' || t.cat === 'other_in'; }).length;
      if (left) otherSheet(after); else if (after) after(); else closeSheet();
    };
    sum();
  }

  /* transfers sitting in Other etc. that belong to people: one tap to sort them */
  function sortState() {
    var pc = personCats(), seen = {}, n = 0;
    pc.forEach(function (c) { catMatches(c).forEach(function (t) { if (!seen[t.id]) { seen[t.id] = 1; n++; } }); });
    var sug = suggestPeople(), sn = sug.reduce(function (a, x) { return a + x.c; }, 0);
    var on = S.tx.filter(function (t) { return (t.type === 'expense' && t.cat === 'other') || (t.type === 'income' && t.cat === 'other_in'); }).length;
    var auto = recatPlan(false).length;
    return { pc: pc, n: n, sug: sug, sn: sn, on: on, auto: auto, key: n + '/' + sn + '/' + on + '/' + auto };
  }
  function sortBannerHTML() {
    if (!S.tx.length) return '';
    var st = sortState();
    if (!st.n && !st.sug.length && st.on < 3 && !st.auto) return '';
    if (S.settings.sortHide === st.key) return '';
    if (st.auto) return '<section class="card glass sort-banner"><div class="sb-i" aria-hidden="true">🪄</div><div class="sb-m"><b>' + st.auto + ' transaction' + (st.auto > 1 ? 's' : '') + ' can be sorted automatically</b><small>' + (st.on ? st.on + ' in Other · ' : '') + 'from your bank statements and people</small></div><button class="btn" id="sortGo">Review</button><button class="icon-btn" id="sortX" aria-label="Hide">✕</button></section>';
    if (!st.n && !st.sug.length) return '<section class="card glass sort-banner"><div class="sb-i" aria-hidden="true">🗂️</div><div class="sb-m"><b>' + st.on + ' transactions are in Other</b><small>Sort them into people and categories</small></div><button class="btn" id="sortGo">Sort</button><button class="icon-btn" id="sortX" aria-label="Hide">✕</button></section>';
    var names = function (l) { return l.slice(0, 3).map(function (x) { return esc(x.n); }).join(', ') + (l.length > 3 ? ' and ' + (l.length - 3) + ' more' : ''); };
    return '<section class="card glass sort-banner"><div class="sb-i" aria-hidden="true">👥</div><div class="sb-m">' +
      (st.n ? '<b>' + st.n + ' transfer' + (st.n > 1 ? 's belong' : ' belongs') + ' to your people</b><small>' + names(st.pc) + ' · still in other categories</small>'
            : '<b>Found ' + st.sn + ' transfer' + (st.sn > 1 ? 's' : '') + ' to ' + st.sug.length + ' ' + (st.sug.length > 1 ? 'people' : 'person') + '</b><small>' + names(st.sug) + ' · now in Other</small>') +
      '</div><button class="btn" id="sortGo">' + (st.n ? 'Sort now' : 'Set up') + '</button><button class="icon-btn" id="sortX" aria-label="Hide">✕</button></section>';
  }
  function bindSortBanner() {
    var go = $('#sortGo'); if (!go) return;
    go.onclick = function () { var st = sortState(); if (st.auto) recatSheet(); else if (st.n) moveSheet(st.pc, closeSheet); else if (st.sug.length) peopleSheet(closeSheet, true); else otherSheet(); };
    $('#sortX').onclick = function () { S.settings.sortHide = sortState().key; save(); draw(); };
  }

  function peopleSheet(after, prefill) {
    var sug = suggestPeople();
    openSheet('<p class="sub" style="margin-top:-6px">Each person becomes a spending category, so transfers to them show up in Stats and budgets. Transactions whose note contains the full name go to that person.</p>' +
      '<label class="field"><span>Names</span><textarea id="pNames" rows="4" placeholder="Jenny Ratna, Malik Faizal, Baharudin" autocomplete="off"></textarea><small class="hint">Separate names with commas or new lines. Write them the way your bank shows them.</small></label>' +
      (sug.length ? '<div class="field"><span>Found in your transfers</span><div class="chips" id="pSug">' + sug.map(function (x, i) { return '<button type="button" class="chip" data-ps="' + i + '" aria-pressed="false">' + esc(x.n) + ' <small>' + x.c + '× · ' + esc(short(x.tot)) + '</small></button>'; }).join('') + '</div></div>' : '') +
      '<div class="btn-row"><button type="button" class="btn ghost" id="pBack">Cancel</button><button type="button" class="btn" id="pAdd">Add people</button></div>', 'People you send money to');
    var ta = $('#pNames');
    if (prefill) ta.value = sug.map(function (x) { return x.n; }).join(', ');
    function names() { return ta.value.split(/[,\n;]+/).map(function (x) { return x.trim(); }).filter(Boolean); }
    function syncChips() { var l = names().map(function (x) { return x.toLowerCase(); }); $$('[data-ps]').forEach(function (b) { var on = l.indexOf(sug[+b.dataset.ps].n.toLowerCase()) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
    ta.addEventListener('input', syncChips);
    if (prefill) setTimeout(syncChips);
    $$('[data-ps]').forEach(function (b) { b.onclick = function () {
      var n = sug[+b.dataset.ps].n, list = names(), i = list.map(function (x) { return x.toLowerCase(); }).indexOf(n.toLowerCase());
      if (i >= 0) list.splice(i, 1); else list.push(n);
      ta.value = list.join(', '); syncChips();
    }; });
    $('#pBack').onclick = function () { (after || manageCatsSheet)(); };
    $('#pAdd').onclick = function () {
      var list = names(); if (!list.length) { ta.focus(); return toast('Type at least one name'); }
      var cs = addPeople(list);
      toast('Added ' + cs.map(function (c) { return c.n; }).join(', '));
      moveSheet(cs, after || manageCatsSheet);
    };
  }

  function refreshCats() {
    var fresh = {};
    BUILTIN.forEach(function (k) { fresh[k] = CATS[k]; });
    (S.cats || []).forEach(function (c) { fresh[c.id] = { n: c.n, e: c.e, k: c.k, s: 0, custom: true, p: c.p ? 1 : 0 }; });
    Object.keys(CATS).forEach(function (k) { if (!fresh[k]) CATS[k] = undefined; });
    Object.keys(fresh).forEach(function (k) { CATS[k] = fresh[k]; });
    function list(kind, last) {
      var b = BUILTIN.filter(function (k) { return CATS[k].k === kind && k !== last; });
      var u = (S.cats || []).filter(function (c) { return c.k === kind; }).map(function (c) { return c.id; });
      return b.concat(u, [last]);
    }
    EXP = list('expense', 'other'); INC = list('income', 'other_in');
  }
  function catOf(k) { return CATS[k] || CATS.other; }
  var CAT_EMO = ['👩', '👨', '👧', '👦', '👶', '👵', '❤️', '🐱', '🐶', '🎮', '☕', '🍼', '🎓', '🏋️', '💄', '🧾', '🎵', '🛠️', '🌿', '⭐', '🕌', '🚲', '📦', '💼'];
  var ACCT_TYPES = { cash: ['Cash', '💵'], bank: ['Bank', '🏦'], card: ['Credit card', '💳'], savings: ['Savings', '🐷'], ewallet: ['E-wallet', '📱'], invest: ['Investment', '📈'] };
  var CURRENCIES = ['MYR', 'USD', 'EUR', 'GBP', 'SGD', 'IDR', 'AUD', 'JPY', 'INR', 'AED', 'SAR', 'CNY', 'THB', 'PHP', 'CAD'];
  var GOAL_EMO = ['🛡️', '🏖️', '🚗', '🏠', '🎓', '💍', '💻', '🎯'];

  /* ---------- state ---------- */
  var S = load();
  if (!S.settings.warmed) { S.settings.warmed = 1; S.settings.theme = 'warm'; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  refreshCats();
  function blank() {
    return { v: 1, settings: { currency: 'MYR', theme: 'warm', name: '', warmed: 1 }, accounts: [], tx: [], budgets: {}, goals: [], cats: [], recurring: [], started: false };
  }
  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) return d; } catch (e) {}
    return blank();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save — storage is full'); } }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- dates (local, as YYYY-MM-DD strings) ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ds(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function pd(s) { var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function today() { return ds(new Date()); }
  function ym(s) { return s.slice(0, 7); }
  function addMonths(ymStr, n) { var p = ymStr.split('-'), d = new Date(+p[0], +p[1] - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function monthName(ymStr, style) { var p = ymStr.split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString(undefined, { month: style || 'short', year: style === 'long' ? 'numeric' : undefined }); }
  function monthShort(ymStr) { var p = ymStr.split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString(undefined, { month: 'short' }); }
  function daysIn(ymStr) { var p = ymStr.split('-'); return new Date(+p[0], +p[1], 0).getDate(); }
  function dayLabel(s) {
    var t = today(), y = ds(new Date(Date.now() - 864e5));
    if (s === t) return 'Today';
    if (s === y) return 'Yesterday';
    return pd(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: s.slice(0, 4) === t.slice(0, 4) ? undefined : 'numeric' });
  }

  /* ---------- money ---------- */
  var nf, nfc, sym;
  function setupFormat() {
    var c = S.settings.currency;
    try {
      nf = new Intl.NumberFormat(undefined, { style: 'currency', currency: c, maximumFractionDigits: c === 'JPY' || c === 'IDR' ? 0 : 2, minimumFractionDigits: c === 'JPY' || c === 'IDR' ? 0 : 2 });
      nfc = new Intl.NumberFormat(undefined, { style: 'currency', currency: c, notation: 'compact', maximumFractionDigits: 1 });
      sym = (nf.formatToParts(0).find(function (p) { return p.type === 'currency'; }) || {}).value || c;
    } catch (e) { nf = nfc = new Intl.NumberFormat(); sym = c; }
    Charts.setFormat(function (v) { return nf.format(v); }, function (v) { return Math.abs(v) < 1000 ? nf.format(v).replace(/[.,]00$/, '') : nfc.format(v); });
  }
  function money(v) { return nf.format(v); }
  function short(v) { return Math.abs(v) < 10000 ? money(v) : nfc.format(v); }
  function signedShort(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + short(Math.abs(v)); }
  function amountDelta(now, before, goodWhenUp, suffix) {
    var d = now - before, good = goodWhenUp ? d >= 0 : d <= 0;
    return '<span class="delta ' + (good ? 'up' : 'down') + '">' + (d >= 0 ? '▲' : '▼') + ' ' + esc(short(Math.abs(d))) + (suffix ? ' <span style="color:var(--ink-3);font-weight:500">' + suffix + '</span>' : '') + '</span>';
  }
  function signed(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + money(Math.abs(v)); }

  /* ---------- derived numbers ---------- */
  function sumBy(list, type) { return list.reduce(function (a, t) { return t.type === type ? a + t.amount : a; }, 0); }
  function txIn(from, to) { return S.tx.filter(function (t) { return t.date >= from && t.date <= to; }); }
  function txMonth(m) { return S.tx.filter(function (t) { return ym(t.date) === m; }); }
  function acctBalance(a, upto) {
    return S.tx.reduce(function (b, t) {
      if (upto && t.date > upto) return b;
      if (t.type === 'transfer') return b + (t.to === a.id ? t.amount : 0) - (t.acct === a.id ? t.amount : 0);
      if (t.acct !== a.id) return b;
      return b + (t.type === 'income' ? t.amount : -t.amount);
    }, a.opening || 0);
  }
  function netWorth(upto) { return S.accounts.reduce(function (s, a) { return s + (!upto && a.type === 'invest' ? invValue(a) : acctBalance(a, upto)); }, 0); }
  function catSlot(k) { var c = CATS[k]; return c && c.k === 'expense' ? c.s : (c ? c.s : 0); }
  function catColorVar(k) { var s = catSlot(k); return s ? 'var(--s' + s + ')' : 'var(--other)'; }
  function acctName(id) { var a = S.accounts.find(function (x) { return x.id === id; }); return a ? a.name : '—'; }
  function pctChange(now, before) { if (!before) return null; return (now - before) / Math.abs(before) * 100; }
  function deltaHTML(p, goodWhenUp, suffix) {
    if (p == null || !isFinite(p)) return '<span class="delta" style="color:var(--ink-3)">No earlier data</span>';
    var up = p >= 0, good = goodWhenUp ? up : !up;
    return '<span class="delta ' + (good ? 'up' : 'down') + '">' + (up ? '▲' : '▼') + ' ' + Math.abs(p).toFixed(1) + '%' + (suffix ? ' <span style="color:var(--ink-3);font-weight:500">' + suffix + '</span>' : '') + '</span>';
  }

  /* ---------- recurring transactions ----------
     A rule repeats a transaction weekly, monthly or yearly. "auto" rules add the
     transaction by themselves on the date (bills on auto-debit, salary); the
     others wait on Home for you to tap Paid or Skip. r.next is the next date due. */
  var FREQ = { weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' };
  function nextDate(r, from) {
    var d = pd(from);
    if (r.freq === 'weekly') return ds(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7));
    var t = new Date(d.getFullYear(), d.getMonth() + (r.freq === 'yearly' ? 12 : 1), 1);
    var last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    return ds(new Date(t.getFullYear(), t.getMonth(), Math.min(r.day || d.getDate(), last)));
  }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function freqText(r) {
    if (r.freq === 'weekly') return 'Every ' + pd(r.next).toLocaleDateString(undefined, { weekday: 'long' });
    if (r.freq === 'yearly') return 'Every year on ' + pd(r.next).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
    return 'Monthly on the ' + ordinal(r.day || pd(r.next).getDate());
  }
  function recTx(r, date) {
    var t = { id: uid(), type: r.type, amount: r.amount, cat: r.cat, acct: r.acct, date: date, note: r.note, ts: Date.now(), rec: r.id };
    if (r.to) t.to = r.to;
    return t;
  }
  function recLive(r, d) { return !r.paused && (!r.end || d <= r.end); }
  function processRecurring() {
    var n = 0, t = today();
    (S.recurring || []).forEach(function (r) {
      if (!r.auto) return;
      var guard = 0;
      while (recLive(r, r.next) && r.next <= t && guard++ < 500) { S.tx.push(recTx(r, r.next)); r.next = nextDate(r, r.next); n++; }
    });
    if (n) save();
    return n;
  }
  /* occurrences in the next `days` days, plus anything overdue that waits for you */
  function upcoming(days) {
    var out = [], lim = ds(new Date(Date.now() + days * 864e5));
    (S.recurring || []).forEach(function (r) {
      var d = r.next, g = 0;
      while (recLive(r, d) && d <= lim && g++ < 60) { out.push({ r: r, date: d, first: d === r.next }); d = nextDate(r, d); }
    });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function whenLabel(d) {
    var n = Math.round((pd(d) - pd(today())) / 864e5);
    if (n < 0) return 'Overdue · ' + pd(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    if (n === 0) return 'Due today';
    if (n === 1) return 'Tomorrow';
    return (n < 7 ? 'In ' + n + ' days · ' : '') + pd(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function payRec(r) { S.tx.push(recTx(r, r.next)); r.next = nextDate(r, r.next); save(); }
  function skipRec(r) { r.next = nextDate(r, r.next); save(); }
  function ruleFor(t) { return t.rec ? (S.recurring || []).find(function (r) { return r.id === t.rec; }) : null; }
  /* repeating notes in your history (e.g. after a statement import) that are not rules yet */
  function suggestRecurring() {
    var cur = ym(today()), months = [1, 2, 3, 4].map(function (i) { return addMonths(cur, -i); }), g = {};
    S.tx.forEach(function (t) {
      if (t.type === 'transfer' || !t.note || t.rec || months.indexOf(ym(t.date)) < 0) return;
      var k = t.type + '|' + t.note.toLowerCase();
      (g[k] = g[k] || []).push(t);
    });
    var have = {};
    (S.recurring || []).forEach(function (r) { have[r.type + '|' + (r.note || '').toLowerCase()] = 1; });
    return Object.keys(g).filter(function (k) {
      if (have[k]) return false;
      var per = {};
      g[k].forEach(function (t) { per[ym(t.date)] = (per[ym(t.date)] || 0) + 1; });
      var ms = Object.keys(per);
      if (ms.length < 3 || !ms.every(function (m) { return per[m] <= 2; })) return false;
      /* same time of month (within 4 days, allowing for month ends) and a similar amount (at most 2x apart) */
      var days = g[k].map(function (t) { return pd(t.date).getDate(); }), amts = g[k].map(function (t) { return t.amount; });
      var spread = Math.min.apply(null, days.map(function (d0) { return Math.max.apply(null, days.map(function (d) { var x = Math.abs(d - d0); return Math.min(x, 31 - x); })); }));
      return spread <= 4 && Math.max.apply(null, amts) <= 2 * Math.min.apply(null, amts);
    }).map(function (k) {
      var list = g[k].sort(byDate), last = list[0], amts = list.map(function (t) { return t.amount; }).sort(function (a, b) { return a - b; });
      return { type: last.type, note: last.note, cat: last.cat, acct: last.acct, amount: amts[Math.floor(amts.length / 2)], varies: amts[amts.length - 1] > amts[0] * 1.05, day: pd(last.date).getDate(), n: list.length };
    }).sort(function (a, b) { return b.amount - a.amount; }).slice(0, 6);
  }
  function firstAfterToday(day) {
    var t = today(), m = ym(t), d = m + '-' + pad(Math.min(day, daysIn(m)));
    return d > t ? d : addMonths(m, 1) + '-' + pad(Math.min(day, daysIn(addMonths(m, 1))));
  }

  /* ---------- DOM helpers ---------- */
  var app = document.getElementById('app');
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  var toastT;
  function toast(msg, action, fn) {
    var t = document.getElementById('toast');
    t.innerHTML = esc(msg) + (action ? ' <button>' + esc(action) + '</button>' : '');
    t.hidden = false;
    if (action) t.querySelector('button').onclick = function () { t.hidden = true; fn(); };
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, action ? 5000 : 2400);
  }

  /* ---------- router ---------- */
  var route = 'home', ui = { month: ym(today()), type: 'all', cat: '', q: '', period: 'month' };
  function go() {
    var h = (location.hash || '#/home').slice(2).split('/');
    route = ['home', 'wallet', 'activity', 'stats', 'plan'].indexOf(h[0]) >= 0 ? h[0] : 'home';
    if (h[1] === 'invest' || h[1] === 'accounts') ui.wtab = h[1];
    var tabOn = route === 'plan' ? 'wallet' : route;
    $$('.tabbar a').forEach(function (a) { a.classList.toggle('on', a.dataset.tab === tabOn); if (a.dataset.tab === tabOn) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    draw();
  }
  function draw() {
    refreshCats();
    setupFormat();
    if (S.started) { var added = processRecurring(); if (added) setTimeout(function () { toast('Added ' + added + ' recurring transaction' + (added > 1 ? 's' : '')); }, 300); }
    document.documentElement.setAttribute('data-theme', S.settings.theme);
    $('meta[name="theme-color"]').setAttribute('content', { light: '#eef1fa', warm: '#f7f3ee' }[S.settings.theme] || '#0b1020');
    var hr = new Date().getHours();
    $('#greeting').textContent = (hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening') + (S.settings.name ? ', ' + S.settings.name : '');
    $('#subtitle').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    $('.tabbar').style.display = S.started ? '' : 'none';
    if (!S.started) return renderWelcome();
    ({ home: renderHome, wallet: renderWallet, activity: renderActivity, stats: renderStats, plan: renderPlan })[route]();
  }

  /* ---------- welcome ---------- */
  function renderWelcome() {
    app.innerHTML = '<section class="view card glass welcome">' +
      '<div class="logo-big" aria-hidden="true"></div><h1>Welcome to Aurum</h1>' +
      '<p>A calm, private place to see where your money goes. Everything stays on this device — no account, no sign-up.</p>' +
      '<div class="features"><div><span>📊</span>Statistics: cash flow, net worth, category trends</div><div><span>🎯</span>Monthly budgets and savings goals</div><div><span>📄</span>Import past months from bank statement PDFs</div><div><span>📴</span>Works offline, installs like an app on Android and iPhone</div></div>' +
      '<div class="field" style="max-width:340px;margin:0 auto 4px;text-align:left"><span>Currency</span><select id="wCur">' + CURRENCIES.map(function (c) { return '<option' + (c === S.settings.currency ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
      '<button class="btn" id="wStart">Start fresh</button><button class="btn ghost" id="wImport">📄 Start from a bank statement</button><button class="btn ghost" id="wDemo">Explore with sample data</button></section>';
    $('#wStart').onclick = function () {
      S.settings.currency = $('#wCur').value;
      S.accounts = [{ id: uid(), name: 'Cash', type: 'cash', opening: 0 }, { id: uid(), name: 'Main bank', type: 'bank', opening: 0 }];
      S.started = true; save(); location.hash = '#/home'; go();
      setTimeout(function () { toast('Tip: tap a card to set its opening balance'); }, 400);
    };
    $('#wImport').onclick = function () {
      S.settings.currency = $('#wCur').value;
      S.accounts = [{ id: uid(), name: 'Main bank', type: 'bank', opening: 0 }, { id: uid(), name: 'Cash', type: 'cash', opening: 0 }];
      S.started = true; save(); location.hash = '#/activity'; go(); importSheet(S.accounts[0].id);
    };
    $('#wDemo').onclick = function () { S.settings.currency = $('#wCur').value; seedDemo(); S.started = true; save(); location.hash = '#/home'; go(); };
  }

  /* ---------- home ---------- */
  function renderHome() {
    var m = ym(today()), pm = addMonths(m, -1), mt = txMonth(m);
    /* compare month-to-date with the same days of last month */
    var pt = txIn(pm + '-01', pm + '-' + pad(Math.min(daysIn(pm), new Date().getDate())));
    var inc = sumBy(mt, 'income'), exp = sumBy(mt, 'expense'), pinc = sumBy(pt, 'income'), pexp = sumBy(pt, 'expense');
    var nw = netWorth(), nwPrev = netWorth(ds(new Date(new Date().getFullYear(), new Date().getMonth(), 0)));
    var rate = inc ? (inc - exp) / inc * 100 : 0;
    var h = '<div class="view">' + sortBannerHTML();
    h += '<section class="card glass hero"><div class="label">Net worth</div>' +
      '<div class="big num">' + esc(money(nw)) + '</div>' +
      deltaHTML(pctChange(nw, nwPrev), true, 'since ' + monthShort(pm) + ' end') +
      '<div class="chart spark" id="hSpark"></div></section>';
    h += '<div class="grid g3" style="margin-top:14px">' +
      tile('Income', inc, 'var(--s1)', deltaHTML(pctChange(inc, pinc), true, 'vs ' + monthShort(pm) + ' 1–' + new Date().getDate())) +
      tile('Spent', exp, 'var(--s2)', deltaHTML(pctChange(exp, pexp), false, 'vs ' + monthShort(pm) + ' 1–' + new Date().getDate())) +
      '<div class="tile glass"><div class="k">Saved this month</div><div class="v num" style="color:' + (inc - exp >= 0 ? 'var(--pos)' : 'var(--neg)') + '">' + esc(signedShort(inc - exp)) + '</div><div class="d">' + (inc ? rate.toFixed(0) + '% of income' : 'No income yet this month') + '</div></div>' +
      '</div>';
    h += upcomingHTML();
    h += '<section class="card glass"><div class="card-head"><h2>Accounts</h2><a href="#/wallet">Open wallet</a></div><p class="sub">Tap an account to edit it</p><div class="hscroll">' +
      S.accounts.map(function (a) { var t = ACCT_TYPES[a.type] || ACCT_TYPES.bank; return '<button class="acct glass" data-acct="' + a.id + '"><div class="t">' + t[1] + ' ' + esc(t[0]) + '</div><div class="n">' + esc(a.name) + '</div><div class="b num">' + esc(money(acctValue(a))) + '</div></button>'; }).join('') +
      '<button class="acct glass add" id="addAcct2">+ New account</button></div></section>';
    h += '<div class="wide-2">';
    h += '<section class="card glass"><div class="card-head"><h2>Recent activity</h2><a href="#/activity">See all</a></div>' + txListHTML(S.tx.slice().sort(byDate).slice(0, 6), false) + '</section>';
    h += '<section class="card glass"><div class="card-head"><h2>Budgets · ' + esc(monthName(m, 'long')) + '</h2><a href="#/plan">Manage</a></div>' + budgetsHTML(m, 4) + '</section>';
    h += '</div></div>';
    app.innerHTML = h;
    /* 30-day net worth sparkline */
    var pts = [];
    for (var i = 29; i >= 0; i--) { var d = ds(new Date(Date.now() - i * 864e5)); pts.push({ label: d, v: netWorth(d), tip: '<b>' + esc(dayLabel(d)) + '</b><div class="r"><span>Net worth</span>' + esc(money(netWorth(d))) + '</div>' }); }
    Charts.mount($('#hSpark'), Charts.line(pts, { axis: false, height: 64, label: 'Net worth, last 30 days' }));
    bindCommon();
  }

  function upcomingHTML() {
    if (!(S.recurring || []).length) return '';
    var list = upcoming(30), out = 0, inn = 0;
    list.forEach(function (o) { if (o.r.type === 'expense') out += o.r.amount; else if (o.r.type === 'income') inn += o.r.amount; });
    var h = '<section class="card glass"><div class="card-head"><h2>Upcoming bills</h2><a href="#/plan">Manage</a></div>' +
      '<p class="sub">' + (out ? esc(money(out)) + ' to pay' : 'Nothing to pay') + ' in the next 30 days' + (inn ? ' · ' + esc(money(inn)) + ' coming in' : '') + '</p>';
    if (!list.length) return h + '<div class="empty" style="padding:14px">Nothing due in the next 30 days.</div></section>';
    h += '<ul class="tx-list">' + list.slice(0, 6).map(function (o) { return billRow(o); }).join('') + '</ul>';
    if (list.length > 6) h += '<p class="note" style="text-align:center">+ ' + (list.length - 6) + ' more in the next 30 days</p>';
    return h + '</section>';
  }
  function billRow(o) {
    var r = o.r, c = catOf(r.cat), late = o.date < today(), wait = !r.auto && o.first && o.date <= today();
    var badge = r.auto ? '<span class="pill">Auto</span>' : wait ? '' : '<span class="pill ask">Ask me</span>';
    return '<li class="tx bill' + (late ? ' late' : '') + '" data-rule="' + r.id + '">' +
      '<div class="ic" style="--c:' + catColorVar(r.cat) + '">' + (r.type === 'transfer' ? '🔁' : c.e) + '</div>' +
      '<div class="m"><b>' + esc(r.note || c.n) + '</b><small>' + esc(whenLabel(o.date)) + ' ' + badge + '</small></div>' +
      '<div class="a num' + (r.type === 'income' ? ' in' : '') + '">' + (r.type === 'income' ? '+' : r.type === 'expense' ? '−' : '') + esc(money(r.amount)) + '</div>' +
      (wait ? '<div class="bill-act"><button class="btn" data-pay="' + r.id + '">' + (r.type === 'income' ? 'Received' : 'Paid') + '</button><button class="btn ghost" data-skip="' + r.id + '">Skip</button></div>' : '') +
      '</li>';
  }
  function tile(k, v, color, d) {
    return '<div class="tile glass"><div class="k"><i class="dot" style="background:' + color + '"></i>' + esc(k) + '</div><div class="v num">' + esc(short(v)) + '</div><div class="d">' + d + '</div></div>';
  }
  function byDate(a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0); }

  function txListHTML(list, grouped) {
    if (!list.length) return '<div class="empty"><div class="e">🧾</div>No transactions yet.<br>Tap <b>+</b> to add one, or <button class="link" data-import>import a bank statement</button>.</div>';
    var h = '', day = '';
    list.forEach(function (t, i) {
      if (grouped && t.date !== day) {
        if (day) h += '</ul>';
        day = t.date;
        var dayNet = list.filter(function (x) { return x.date === day; }).reduce(function (a, x) { return a + (x.type === 'income' ? x.amount : x.type === 'expense' ? -x.amount : 0); }, 0);
        h += '<div class="tx-day"><span>' + esc(dayLabel(day)) + '</span><span class="num">' + esc(signed(dayNet)) + '</span></div><ul class="tx-list">';
      } else if (!grouped && i === 0) h += '<ul class="tx-list">';
      var c = catOf(t.cat);
      h += '<li class="tx" data-tx="' + t.id + '" tabindex="0" role="button" aria-label="Edit ' + esc((t.note || c.n) + ' ' + money(t.amount)) + '">' +
        '<div class="ic" style="--c:' + catColorVar(t.cat) + '">' + c.e + '</div>' +
        '<div class="m"><b>' + esc(t.note || c.n) + '</b><small>' + (t.type === 'transfer' ? esc(acctName(t.acct)) + ' → ' + esc(acctName(t.to)) : esc(c.n) + ' · ' + esc(acctName(t.acct))) + (grouped ? '' : ' · ' + esc(dayLabel(t.date))) + (t.rec ? ' · ↻' : '') + '</small></div>' +
        '<div class="a num' + (t.type === 'income' ? ' in' : '') + '"' + (t.type === 'transfer' ? ' style="color:var(--ink-2)"' : '') + '>' + (t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '') + esc(money(t.amount)) + '</div></li>';
    });
    return h + '</ul>';
  }

  function budgetsHTML(m, limit) {
    var keys = Object.keys(S.budgets).filter(function (k) { return S.budgets[k] > 0; });
    if (!keys.length) return '<div class="empty"><div class="e">🎯</div>No budgets yet.<br><button class="link" data-newbudget>Set a monthly budget</button></div>';
    var spent = {};
    txMonth(m).forEach(function (t) { if (t.type === 'expense') spent[t.cat] = (spent[t.cat] || 0) + t.amount; });
    var dayFrac = m === ym(today()) ? new Date().getDate() / daysIn(m) : 1;
    keys.sort(function (a, b) { return (spent[b] || 0) / S.budgets[b] - (spent[a] || 0) / S.budgets[a]; });
    if (limit) keys = keys.slice(0, limit);
    return keys.map(function (k) {
      var b = S.budgets[k], s = spent[k] || 0, p = s / b, c = CATS[k];
      var st = p > 1 ? ['over', '⛔ Over by ' + money(s - b)] : p > dayFrac + 0.1 ? ['warn', '⚠️ Ahead of pace — ' + money(b - s) + ' left'] : ['ok', '✓ On track — ' + money(b - s) + ' left'];
      return '<div class="budget" data-budget="' + k + '" role="button" tabindex="0"><div class="row"><b>' + c.e + ' ' + esc(c.n) + '</b><span class="num">' + esc(money(s)) + ' / ' + esc(money(b)) + '</span></div>' +
        '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(p * 100) + '"><i style="width:' + Math.min(100, p * 100) + '%;--c:' + (p > 1 ? 'var(--crit)' : catColorVar(k)) + '"></i></div>' +
        '<div class="status ' + st[0] + '">' + esc(st[1]) + '</div></div>';
    }).join('');
  }

  /* ---------- activity ---------- */
  function renderActivity() {
    var m = ui.month, list = txMonth(m);
    var inc = sumBy(list, 'income'), exp = sumBy(list, 'expense');
    if (ui.type !== 'all') list = list.filter(function (t) { return t.type === ui.type; });
    if (ui.cat) list = list.filter(function (t) { return t.cat === ui.cat; });
    if (ui.q) { var q = ui.q.toLowerCase(); list = list.filter(function (t) { return (t.note || '').toLowerCase().indexOf(q) >= 0 || catOf(t.cat).n.toLowerCase().indexOf(q) >= 0 || String(t.amount).indexOf(q) >= 0; }); }
    list.sort(byDate);
    var cats = ui.type === 'income' ? INC : ui.type === 'expense' ? EXP : ui.type === 'transfer' ? [] : EXP.concat(INC);
    var h = '<div class="view">' + sortBannerHTML();
    h += '<section class="card glass"><div class="card-head"><button class="icon-btn" id="mPrev" aria-label="Previous month">‹</button><div style="text-align:center"><h2 style="margin:0">' + esc(monthName(m, 'long')) + '</h2><div class="sub" style="margin:2px 0 0">In <b class="num" style="color:var(--pos)">' + esc(money(inc)) + '</b> · Out <b class="num">' + esc(money(exp)) + '</b></div></div><button class="icon-btn" id="mNext" aria-label="Next month"' + (m >= ym(today()) ? ' disabled style="opacity:.35"' : '') + '>›</button></div></section>';
    h += '<div class="toolbar" style="margin-top:14px"><button class="btn ghost imp-btn" id="impBtn">📄 Import bank statement (PDF)</button><label class="search glass"><span aria-hidden="true">🔍</span><input id="q" type="search" placeholder="Search notes, categories, amounts" value="' + esc(ui.q) + '" aria-label="Search transactions"></label>' +
      '<div class="seg glass" role="tablist">' + [['all', 'All'], ['expense', 'Expenses'], ['income', 'Income'], ['transfer', 'Transfers']].map(function (x) { return '<button role="tab" data-type="' + x[0] + '" class="' + (ui.type === x[0] ? 'on' : '') + '" aria-selected="' + (ui.type === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div>';
    if (cats.length) h += '<div class="chips">' + '<button class="chip' + (!ui.cat ? ' on' : '') + '" data-cat="">All categories</button>' + cats.map(function (k) { return '<button class="chip' + (ui.cat === k ? ' on' : '') + '" data-cat="' + k + '">' + CATS[k].e + ' ' + esc(CATS[k].n) + '</button>'; }).join('') + '</div>';
    h += '<section class="card glass" style="margin-top:8px">' + (list.length ? txListHTML(list, true) : '<div class="empty"><div class="e">🔎</div>Nothing here for this month and filter.</div>') + '</section>';
    h += '</div>';
    app.innerHTML = h;
    $('#impBtn').onclick = function () { importSheet(); };
    $('#mPrev').onclick = function () { ui.month = addMonths(ui.month, -1); draw(); };
    $('#mNext').onclick = function () { if (ui.month < ym(today())) { ui.month = addMonths(ui.month, 1); draw(); } };
    $$('[data-type]').forEach(function (b) { b.onclick = function () { ui.type = b.dataset.type; ui.cat = ''; draw(); }; });
    $$('[data-cat]').forEach(function (b) { b.onclick = function () { ui.cat = b.dataset.cat; draw(); }; });
    var qi = $('#q');
    qi.oninput = function () { ui.q = qi.value; var pos = qi.selectionStart; draw(); var n = $('#q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} };
    bindCommon();
  }

  /* ---------- stats ---------- */
  var PERIODS = { month: ['Month', 1], q: ['3 mo', 3], h: ['6 mo', 6], y: ['1 year', 12] };
  function renderStats() {
    var nM = PERIODS[ui.period][1], now = ym(today());
    if (!ui.smonth || ui.smonth > now) ui.smonth = now;
    var cur = nM === 1 ? ui.smonth : now, isNow = cur === now;
    var from = addMonths(cur, -(nM - 1)) + '-01', to = isNow ? today() : cur + '-' + pad(daysIn(cur));
    var pFrom = addMonths(cur, -(2 * nM - 1)) + '-01', pTo = addMonths(cur, -nM) + '-' + pad(Math.min(daysIn(addMonths(cur, -nM)), isNow ? new Date().getDate() : 31));
    if (nM > 1) pTo = addMonths(cur, -nM) + '-' + pad(daysIn(addMonths(cur, -nM)));
    var L = txIn(from, to), P = txIn(pFrom, pTo);
    var inc = sumBy(L, 'income'), exp = sumBy(L, 'expense'), pinc = sumBy(P, 'income'), pexp = sumBy(P, 'expense');
    var net = inc - exp, rate = inc ? net / inc * 100 : 0, prate = pinc ? (pinc - pexp) / pinc * 100 : null;
    var cmp = nM === 1 ? 'vs ' + monthName(addMonths(cur, -1)) + (isNow ? ' (same days)' : '') : 'vs prior ' + nM + ' mo';
    var h = '<div class="view">';
    h += '<div class="seg glass" role="tablist" aria-label="Period">' + Object.keys(PERIODS).map(function (k) { return '<button role="tab" data-period="' + k + '" class="' + (ui.period === k ? 'on' : '') + '" aria-selected="' + (ui.period === k) + '">' + PERIODS[k][0] + '</button>'; }).join('') + '</div>';
    if (nM === 1) h += '<section class="card glass month-pick" style="margin-top:14px"><div class="card-head"><button class="icon-btn" id="sPrev" aria-label="Previous month">‹</button><div style="text-align:center"><h2 style="margin:0">' + esc(monthName(cur, 'long')) + '</h2><div class="sub" style="margin:2px 0 0">' + (isNow ? 'This month so far' : 'Full month') + '</div></div><button class="icon-btn" id="sNext" aria-label="Next month"' + (isNow ? ' disabled style="opacity:.35"' : '') + '>›</button></div></section>';
    h += '<div class="grid g4" style="margin-top:14px">' +
      tile('Income', inc, 'var(--s1)', deltaHTML(pctChange(inc, pinc), true, cmp)) +
      tile('Expenses', exp, 'var(--s2)', deltaHTML(pctChange(exp, pexp), false, cmp)) +
      '<div class="tile glass"><div class="k">Net saved</div><div class="v num" style="color:' + (net >= 0 ? 'var(--pos)' : 'var(--neg)') + '">' + esc(signedShort(net)) + '</div><div class="d">' + (P.length ? amountDelta(net, pinc - pexp, true, cmp) : 'No earlier data') + '</div></div>' +
      '<div class="tile glass"><div class="k">Savings rate</div><div class="v num">' + (inc ? rate.toFixed(1) + '%' : '—') + '</div><div class="d">' + (prate == null ? 'No earlier data' : '<span class="delta ' + (rate >= prate ? 'up' : 'down') + '">' + (rate >= prate ? '▲' : '▼') + ' ' + Math.abs(rate - prate).toFixed(1) + ' pts</span>') + '</div></div>' +
      '</div>';

    /* cash flow bars: at least 6 months for context */
    var bm = Math.max(6, nM), months = [];
    for (var i = bm - 1; i >= 0; i--) months.push(addMonths(cur, -i));
    var flow = months.map(function (mm) { var t = txMonth(mm); return { m: mm, i: sumBy(t, 'income'), e: sumBy(t, 'expense') }; });
    h += '<div class="wide-2">';
    h += '<section class="card glass"><h2>Cash flow</h2><p class="sub">Income and expenses per month</p>' +
      '<div class="legend"><span><i class="dot" style="background:var(--s1)"></i>Income</span><span><i class="dot" style="background:var(--s2)"></i>Expenses</span></div>' +
      '<div class="chart" id="cFlow"></div>' + tableView(['Month', 'Income', 'Expenses', 'Net'], flow.map(function (f) { return [monthName(f.m), money(f.i), money(f.e), signed(f.i - f.e)]; })) + '</section>';

    /* category donut for the period */
    var byCat = {}, otherTot = 0;
    L.forEach(function (t) { if (t.type === 'expense') byCat[t.cat] = (byCat[t.cat] || 0) + t.amount; });
    var items = [], prevCat = {};
    P.forEach(function (t) { if (t.type === 'expense') prevCat[t.cat] = (prevCat[t.cat] || 0) + t.amount; });
    /* every category, your own and people included, gets its own slice; colours go by size.
       Only real "Other" spending and the smallest categories beyond eight share the grey slice. */
    var ranked = [], rest = [];
    EXP.forEach(function (k) { var v = byCat[k] || 0; if (!v) return; (k === 'other' ? rest : ranked).push({ k: k, name: CATS[k].n, e: CATS[k].e, value: v }); });
    ranked.sort(function (a, b) { return b.value - a.value; });
    var room = rest.length || ranked.length > 8 ? 7 : 8;
    /* people always keep their own slice; the smallest built-in categories make way first */
    var keep = ranked.slice().sort(function (a, b) { return (CATS[b.k].p ? 1 : 0) - (CATS[a.k].p ? 1 : 0) || b.value - a.value; }).slice(0, room);
    rest = rest.concat(ranked.filter(function (x) { return keep.indexOf(x) < 0; })); ranked = ranked.filter(function (x) { return keep.indexOf(x) >= 0; });
    ranked.forEach(function (it, i) { it.cls = 'c' + (i + 1); it.color = 'var(--s' + (i + 1) + ')'; });
    items = ranked;
    if (rest.length) {
      rest.sort(function (a, b) { return b.value - a.value; });
      otherTot = rest.reduce(function (a, x) { return a + x.value; }, 0);
      var solo = rest.length === 1 ? rest[0] : null;
      items.push({ k: solo ? solo.k : '', name: solo ? solo.name : rest.some(function (x) { return x.k === 'other'; }) ? 'Other & smaller' : 'Smaller categories', e: solo ? solo.e : '📦', value: otherTot, cls: 'c0', color: 'var(--other)',
        parts: solo ? null : rest.map(function (x) { return { k: x.k, name: x.e + ' ' + x.name, value: x.value }; }) });
    }
    items.forEach(function (it) { it.tip = '<b>' + esc(it.e + ' ' + it.name) + '</b><div class="r"><span>Spent</span>' + esc(money(it.value)) + '</div><div class="r"><span>Share</span>' + (exp ? (it.value / exp * 100).toFixed(1) : 0) + '%</div>'; });
    h += '<section class="card glass"><h2>Spending by category</h2><p class="sub">' + esc(periodText()) + ' · change vs previous period</p>' +
      (items.length ? '<div class="donut-wrap"><div class="chart" id="cDonut" style="width:170px"></div><table class="cat-table"><tbody>' + items.map(function (it) {
        var pv = it.k ? prevCat[it.k] : null, ch = pv ? pctChange(it.value, pv) : null;
        return '<tr><td><span class="nm"><i class="dot" style="background:' + it.color + '"></i>' + esc(it.name) + '</span></td><td>' + esc(short(it.value)) + '</td><td>' + (it.value / exp * 100).toFixed(0) + '%</td><td>' + (ch != null ? '<span style="color:' + (ch > 0 ? 'var(--neg)' : 'var(--pos)') + '">' + (ch > 0 ? '▲' : '▼') + Math.abs(ch).toFixed(0) + '%</span>' : '<span style="color:var(--ink-3)">—</span>') + '</td></tr>' +
          (it.parts ? it.parts.map(function (q) { var qp = prevCat[q.k], qc = qp ? pctChange(q.value, qp) : null; return '<tr class="sub"><td><span class="nm">' + esc(q.name) + '</span></td><td>' + esc(short(q.value)) + '</td><td>' + (q.value / exp * 100).toFixed(0) + '%</td><td>' + (qc != null ? '<span style="color:' + (qc > 0 ? 'var(--neg)' : 'var(--pos)') + '">' + (qc > 0 ? '▲' : '▼') + Math.abs(qc).toFixed(0) + '%</span>' : '') + '</td></tr>'; }).join('') : '');
      }).join('') + '</tbody></table></div>' : '<div class="empty"><div class="e">🍩</div>No spending in this period.</div>') + '</section>';
    h += '</div>';

    /* net worth trend */
    h += '<div class="wide-2"><section class="card glass"><h2>Net worth trend</h2><p class="sub">' + (nM === 1 ? 'Daily balance · ' + esc(monthName(cur, 'long')) : 'Balance at each month end') + '</p><div class="chart" id="cNW"></div></section>';

    /* insights */
    h += '<section class="card glass"><h2>Insights</h2><p class="sub">What stands out</p><ul class="insights">' + insights(L, P, inc, exp, pexp, items, byCat, prevCat, nM) + '</ul></section></div>';

    /* heatmap + weekday */
    h += '<div class="wide-2"><section class="card glass"><h2>Daily spending · ' + esc(monthName(cur, 'long')) + '</h2><p class="sub">Darker is more. Tap a day for its total.</p>' + heatmap(cur) + '</section>';
    h += '<section class="card glass"><h2>Average spend by weekday</h2><p class="sub">' + esc(periodText()) + '</p><div class="chart" id="cWd"></div></section></div>';

    h += peopleCardHTML(L, P, cmp);
    h += monthByMonthHTML(now);

    /* biggest expenses */
    var top = L.filter(function (t) { return t.type === 'expense'; }).sort(function (a, b) { return b.amount - a.amount; }).slice(0, 5);
    h += '<section class="card glass"><h2>Largest expenses</h2><p class="sub">' + esc(periodText()) + '</p>' + txListHTML(top, false) + '</section>';
    h += '</div>';
    app.innerHTML = h;

    Charts.mount($('#cFlow'), Charts.bars(flow.map(function (f) {
      return { label: monthShort(f.m), values: [f.i, f.e], tip: '<b>' + esc(monthName(f.m, 'long')) + '</b><div class="r"><span><i class="dot" style="background:var(--s1)"></i>Income</span>' + esc(money(f.i)) + '</div><div class="r"><span><i class="dot" style="background:var(--s2)"></i>Expenses</span>' + esc(money(f.e)) + '</div><div class="r"><span>Net</span>' + esc(signed(f.i - f.e)) + '</div>' };
    }), [{ name: 'Income', cls: 'c1' }, { name: 'Expenses', cls: 'c2' }], { label: 'Monthly income and expenses', height: 210 }));
    if (items.length) Charts.mount($('#cDonut'), Charts.donut(items, { caption: 'Spent', label: 'Spending by category' }));

    var nwPts = [];
    if (nM === 1) {
      var nd = isNow ? new Date().getDate() : daysIn(cur);
      var startBal = netWorth(addMonths(cur, -1) + '-' + pad(daysIn(addMonths(cur, -1))));
      nwPts.push({ label: monthShort(addMonths(cur, -1)) + ' end', v: startBal, tip: '<b>' + esc(monthName(addMonths(cur, -1), 'long')) + ' end</b><div class="r"><span>Net worth</span>' + esc(money(startBal)) + '</div>' });
      for (var d = 1; d <= nd; d++) { var dd = cur + '-' + pad(d), v = netWorth(dd); nwPts.push({ label: String(d), v: v, tip: '<b>' + esc(dayLabel(dd)) + '</b><div class="r"><span>Net worth</span>' + esc(money(v)) + '</div>' }); }
    } else {
      for (var j = nM; j >= 0; j--) {
        var mm = addMonths(cur, -j), end = j === 0 && isNow ? today() : mm + '-' + pad(daysIn(mm)), vv = netWorth(end);
        nwPts.push({ label: monthShort(mm), v: vv, tip: '<b>' + esc(j === 0 ? 'Today' : monthName(mm, 'long') + ' end') + '</b><div class="r"><span>Net worth</span>' + esc(money(vv)) + '</div>' });
      }
    }
    Charts.mount($('#cNW'), Charts.line(nwPts, { label: 'Net worth over time', height: 200 }));

    var wd = [0, 0, 0, 0, 0, 0, 0], wc = [0, 0, 0, 0, 0, 0, 0];
    var days = Math.round((pd(to) - pd(from)) / 864e5) + 1;
    for (var k = 0; k < days; k++) wc[new Date(pd(from).getTime() + k * 864e5 + 3600e3).getDay()]++;
    L.forEach(function (t) { if (t.type === 'expense') wd[pd(t.date).getDay()] += t.amount; });
    var order = [1, 2, 3, 4, 5, 6, 0], names = order.map(function (i) { return new Date(2024, 0, 7 + i).toLocaleDateString(undefined, { weekday: 'short' }); });
    Charts.mount($('#cWd'), Charts.bars(order.map(function (i, n) {
      var avg = wc[i] ? wd[i] / wc[i] : 0;
      return { label: names[n], values: [avg], tip: '<b>' + esc(names[n]) + '</b><div class="r"><span>Average spend</span>' + esc(money(avg)) + '</div><div class="r"><span>Days counted</span>' + wc[i] + '</div>' };
    }), [{ name: 'Average', cls: 'c1' }], { label: 'Average spend by weekday', height: 180 }));

    $$('[data-period]').forEach(function (b) { b.onclick = function () { ui.period = b.dataset.period; if (b.dataset.period === 'month') ui.smonth = now; draw(); }; });
    if ($('#sPrev')) {
      $('#sPrev').onclick = function () { ui.smonth = addMonths(ui.smonth, -1); draw(); };
      $('#sNext').onclick = function () { if (ui.smonth < now) { ui.smonth = addMonths(ui.smonth, 1); draw(); } };
    }
    $$('[data-pcat]').forEach(function (r) {
      r.onclick = function () { ui.type = 'expense'; ui.cat = r.dataset.pcat; ui.q = ''; ui.month = ym(to); location.hash = '#/activity'; };
    });
    var ap = $('#statsPeople'); if (ap) ap.onclick = function () { peopleSheet(closeSheet); };
    $$('[data-smonth]').forEach(function (r) {
      var open = function () { ui.period = 'month'; ui.smonth = r.dataset.smonth; draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
      r.onclick = open; r.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
    });
    bindCommon();
  }

  function periodText() { return { month: ui.smonth && ui.smonth !== ym(today()) ? monthName(ui.smonth, 'long') : 'This month', q: 'Last 3 months', h: 'Last 6 months', y: 'Last 12 months' }[ui.period]; }

  function peopleCardHTML(L, P, cmp) {
    var ps = personCats();
    if (!ps.length) {
      var sg = suggestPeople();
      return sg.length ? '<section class="card glass"><div class="card-head"><h2>Transfers to people</h2><button class="link" id="statsPeople">＋ Add people</button></div><p class="sub" style="margin:0">Found transfers to ' + sg.slice(0, 3).map(function (x) { return esc(x.n); }).join(', ') + (sg.length > 3 ? ' and others' : '') + '. Add them to see how much goes to each person.</p></section>' : '';
    }
    var cur = {}, prev = {}, cnt = {};
    L.forEach(function (t) { if (t.type === 'expense' && catOf(t.cat).p) { cur[t.cat] = (cur[t.cat] || 0) + t.amount; cnt[t.cat] = (cnt[t.cat] || 0) + 1; } });
    P.forEach(function (t) { if (t.type === 'expense' && catOf(t.cat).p) prev[t.cat] = (prev[t.cat] || 0) + t.amount; });
    var rows = ps.map(function (c) { return { c: c, v: cur[c.id] || 0, pv: prev[c.id] || 0, n: cnt[c.id] || 0 }; }).sort(function (a, b) { return b.v - a.v || b.pv - a.pv; });
    var tot = rows.reduce(function (a, r) { return a + r.v; }, 0), ptot = rows.reduce(function (a, r) { return a + r.pv; }, 0), max = Math.max.apply(null, rows.map(function (r) { return r.v; })) || 1;
    return '<section class="card glass"><div class="card-head"><h2>Transfers to people</h2><button class="link" id="statsPeople">＋ Add people</button></div>' +
      '<p class="sub">' + esc(periodText()) + ' · <b class="num">' + esc(money(tot)) + '</b>' + (ptot ? ' · ' + deltaHTML(pctChange(tot, ptot), false, cmp) : '') + '</p>' +
      '<ul class="people">' + rows.map(function (r) {
        var ch = r.pv ? pctChange(r.v, r.pv) : null;
        return '<li data-pcat="' + r.c.id + '" role="button" tabindex="0" aria-label="Show transfers to ' + esc(r.c.n) + '"><span class="e">' + r.c.e + '</span><span class="m"><b>' + esc(r.c.n) + '</b><small>' + (r.n ? r.n + ' transfer' + (r.n > 1 ? 's' : '') : 'None in this period') + (ch != null ? ' · <span style="color:' + (ch > 0 ? 'var(--neg)' : 'var(--pos)') + '">' + (ch > 0 ? '▲' : '▼') + Math.abs(ch).toFixed(0) + '%</span>' : '') + '</small><i class="pbar"><i style="width:' + (r.v / max * 100).toFixed(1) + '%"></i></i></span><span class="a num">' + esc(money(r.v)) + '</span></li>';
      }).join('') + '</ul></section>';
  }

  /* last 12 months (only months with data), newest first, with averages */
  function monthByMonthHTML(now) {
    var rows = [];
    for (var i = 0; i < 12; i++) {
      var m = addMonths(now, -i), t = txMonth(m);
      if (!t.length) continue;
      var inc = sumBy(t, 'income'), exp = sumBy(t, 'expense');
      rows.push({ m: m, inc: inc, exp: exp, net: inc - exp, rate: inc ? (inc - exp) / inc * 100 : null, n: t.length });
    }
    if (!rows.length) return '';
    var full = rows.filter(function (r) { return r.m !== now; }), avg = function (k) { return full.length ? full.reduce(function (a, r) { return a + r[k]; }, 0) / full.length : null; };
    var maxE = Math.max.apply(null, rows.map(function (r) { return Math.max(r.exp, r.inc); })) || 1;
    var sel = ui.period === 'month' ? ui.smonth : '';
    var nf = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }), N = function (v) { return nf.format(Math.round(v)); }, SN = function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + N(Math.abs(v)); };
    var h = '<section class="card glass"><div class="card-head"><h2>Month by month</h2><span class="sub" style="margin:0">' + esc(S.settings.currency) + ' · tap a month</span></div>' +
      '<table class="mtable"><thead><tr><th>Month</th><th>Income</th><th>Expenses</th><th>Net</th><th>Saved</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr data-smonth="' + r.m + '" tabindex="0" role="button" aria-label="Open statistics for ' + esc(monthName(r.m, 'long')) + '"' + (r.m === sel ? ' class="on"' : '') + '>' +
          '<td><b>' + esc(monthName(r.m)) + '</b>' + (r.m === now ? '<small>so far</small>' : '') + '<span class="mbar"><i style="width:' + (r.inc / maxE * 100).toFixed(1) + '%;background:var(--s1)"></i><i style="width:' + (r.exp / maxE * 100).toFixed(1) + '%;background:var(--s2)"></i></span></td>' +
          '<td class="num">' + N(r.inc) + '</td><td class="num">' + N(r.exp) + '</td>' +
          '<td class="num" style="color:' + (r.net >= 0 ? 'var(--pos)' : 'var(--neg)') + '">' + SN(r.net) + '</td>' +
          '<td class="num">' + (r.rate == null ? '—' : r.rate.toFixed(0) + '%') + '</td></tr>';
      }).join('') + '</tbody>' +
      (full.length > 1 ? '<tfoot><tr><td>Average<small>' + full.length + ' full months</small></td><td class="num">' + N(avg('inc')) + '</td><td class="num">' + N(avg('exp')) + '</td><td class="num" style="color:' + (avg('net') >= 0 ? 'var(--pos)' : 'var(--neg)') + '">' + SN(avg('net')) + '</td><td class="num">' + (avg('inc') ? ((avg('inc') - avg('exp')) / avg('inc') * 100).toFixed(0) + '%' : '—') + '</td></tr></tfoot>' : '') +
      '</table></section>';
    return h;
  }
  function tableView(head, rows) {
    return '<details class="table-view"><summary>Show as table</summary><table><thead><tr>' + head.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></details>';
  }

  function heatmap(m) {
    var spend = {}, n = daysIn(m), max = 0;
    txMonth(m).forEach(function (t) { if (t.type === 'expense') spend[t.date] = (spend[t.date] || 0) + t.amount; });
    for (var k in spend) if (spend[k] > max) max = spend[k];
    var first = (pd(m + '-01').getDay() + 6) % 7, h = '<div class="chart"><div class="heat">';
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach(function (d) { h += '<div class="wd">' + d + '</div>'; });
    for (var i = 0; i < first; i++) h += '<div class="h out"></div>';
    var t = today();
    for (var d = 1; d <= n; d++) {
      var key = m + '-' + pad(d), v = spend[key] || 0, lvl = v ? Math.min(5, 1 + Math.floor(v / max * 4.999)) : 0, fut = key > t;
      h += '<div class="h mk' + (lvl ? ' l' + lvl : '') + '" style="' + (fut ? 'opacity:.35' : '') + '" data-tip="' + esc('<b>' + esc(dayLabel(key)) + '</b><div class="r"><span>Spent</span>' + esc(money(v)) + '</div>') + '">' + d + '</div>';
    }
    h += '</div></div><div class="heat-scale">Less <i style="background:var(--seq0)"></i><i style="background:var(--seq1)"></i><i style="background:var(--seq2)"></i><i style="background:var(--seq3)"></i><i style="background:var(--seq4)"></i><i style="background:var(--seq5)"></i> More</div>';
    return h;
  }

  function insights(L, P, inc, exp, pexp, items, byCat, prevCat, nM) {
    var out = [];
    if (!L.length) return '<li><span class="e">🌱</span><span>Add a few transactions and insights will appear here.</span></li>';
    if (items.length) { var t0 = items[0]; out.push(['🥇', '<b>' + esc(t0.name) + '</b> is your biggest spend at ' + esc(money(t0.value)) + ' (' + (t0.value / exp * 100).toFixed(0) + '% of expenses).']); }
    var biggestRise = null;
    EXP.forEach(function (k) { var a = byCat[k] || 0, b = prevCat[k] || 0; if (b > 0 && a - b > 0 && (!biggestRise || a - b > biggestRise[1])) biggestRise = [k, a - b, (a - b) / b * 100]; });
    if (biggestRise) out.push(['📈', '<b>' + esc(CATS[biggestRise[0]].n) + '</b> rose by ' + esc(money(biggestRise[1])) + ' (' + biggestRise[2].toFixed(0) + '%) compared with the previous period.']);
    var biggestDrop = null;
    EXP.forEach(function (k) { var a = byCat[k] || 0, b = prevCat[k] || 0; if (b > 0 && b - a > 0 && (!biggestDrop || b - a > biggestDrop[1])) biggestDrop = [k, b - a]; });
    if (biggestDrop) out.push(['👏', 'You spent ' + esc(money(biggestDrop[1])) + ' less on <b>' + esc(CATS[biggestDrop[0]].n) + '</b>.']);
    var cur = ym(today());
    var dayN = new Date().getDate(), mExp = sumBy(txMonth(cur), 'expense');
    if (dayN > 2 && mExp) out.push(['🔮', 'At this pace you will spend about <b>' + esc(money(mExp / dayN * daysIn(cur))) + '</b> this month (' + esc(money(mExp / dayN)) + ' a day).']);
    if (inc) {
      var rate = (inc - exp) / inc * 100;
      out.push([rate >= 20 ? '🏆' : rate >= 0 ? '💡' : '⚠️', rate >= 20 ? 'Great work: you kept <b>' + rate.toFixed(0) + '%</b> of your income. The common target is 20%.' : rate >= 0 ? 'You saved <b>' + rate.toFixed(0) + '%</b> of income. Reaching 20% would mean ' + esc(money(inc * 0.2 - (inc - exp))) + ' more.' : 'You spent <b>' + esc(money(exp - inc)) + '</b> more than you earned in this period.']);
    }
    var notes = {};
    L.forEach(function (t) { if (t.type === 'expense' && t.note) { notes[t.note] = notes[t.note] || [0, 0]; notes[t.note][0]++; notes[t.note][1] += t.amount; } });
    var freq = Object.keys(notes).sort(function (a, b) { return notes[b][0] - notes[a][0]; })[0];
    if (freq && notes[freq][0] > 2) out.push(['🔁', 'Most frequent: <b>' + esc(freq) + '</b> — ' + notes[freq][0] + ' times, ' + esc(money(notes[freq][1])) + ' in total.']);
    return out.slice(0, 5).map(function (x) { return '<li><span class="e" aria-hidden="true">' + x[0] + '</span><span>' + x[1] + '</span></li>'; }).join('');
  }

  /* ---------- plan: budgets & goals ---------- */
  function renderPlan() {
    var m = ym(today()), totB = 0, totS = 0;
    Object.keys(S.budgets).forEach(function (k) { if (S.budgets[k] > 0) totB += S.budgets[k]; });
    txMonth(m).forEach(function (t) { if (t.type === 'expense' && S.budgets[t.cat] > 0) totS += t.amount; });
    var h = '<div class="view">';
    h += '<div class="wide-2"><section class="card glass" id="pl-recurring"><div class="card-head"><h2>Recurring</h2><button class="link" id="newRule">+ Add recurring</button></div>';
    var rules = (S.recurring || []).slice().sort(function (a, b) { return (a.paused ? 1 : 0) - (b.paused ? 1 : 0) || (a.next < b.next ? -1 : 1); });
    var monthly = rules.filter(function (r) { return !r.paused && r.type === 'expense'; }).reduce(function (a, r) { return a + r.amount * (r.freq === 'weekly' ? 52 / 12 : r.freq === 'yearly' ? 1 / 12 : 1); }, 0);
    h += '<p class="sub">' + (rules.length ? 'Fixed costs about <b class="num">' + esc(money(monthly)) + '</b> a month · tap one to change it' : 'Bills, subscriptions and salary that repeat. Add one here, or choose Repeat when adding a transaction.') + '</p>';
    if (rules.length) h += '<ul class="tx-list">' + rules.map(function (r) {
      var c = catOf(r.cat);
      return '<li class="tx" data-editrule="' + r.id + '" role="button" tabindex="0"><div class="ic" style="--c:' + catColorVar(r.cat) + '">' + (r.type === 'transfer' ? '🔁' : c.e) + '</div>' +
        '<div class="m"><b>' + esc(r.note || c.n) + '</b><small>' + esc(freqText(r)) + ' · ' + (r.paused ? 'Paused' : 'next ' + esc(pd(r.next).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))) + ' · ' + (r.auto ? 'Auto' : 'Ask me') + '</small></div>' +
        '<div class="a num' + (r.type === 'income' ? ' in' : '') + '"' + (r.paused ? ' style="opacity:.5"' : '') + '>' + (r.type === 'income' ? '+' : r.type === 'expense' ? '−' : '') + esc(money(r.amount)) + '</div></li>';
    }).join('') + '</ul>';
    h += '</section>';
    var sug = suggestRecurring();
    h += '<section class="card glass"><h2>Looks recurring</h2><p class="sub">' + (sug.length ? 'These appeared in most of the last 4 months. Add them so they are tracked ahead of time.' : 'Nothing repeating found in the last 4 months that is not set up already.') + '</p>' +
      (sug.length ? '<ul class="tx-list">' + sug.map(function (g, i) {
        var c = catOf(g.cat);
        return '<li class="tx"><div class="ic" style="--c:' + catColorVar(g.cat) + '">' + c.e + '</div><div class="m"><b>' + esc(g.note) + '</b><small><span class="num" style="color:' + (g.type === 'income' ? 'var(--pos)' : 'var(--ink)') + ';font-weight:650">' + (g.varies ? 'about ' : '') + esc(money(g.amount)) + '</span> · ' + g.n + '× · around the ' + ordinal(g.day) + '</small></div>' +
          '<button class="btn ghost sug-add" data-sug="' + i + '" aria-label="Add ' + esc(g.note) + ' as recurring">＋</button></li>';
      }).join('') + '</ul>' : '') + '</section></div>';
    h += '<div class="wide-2" style="margin-top:14px">';
    h += '<section class="card glass" id="pl-budgets"><div class="card-head"><h2>Monthly budgets</h2><span><button class="link" id="planCats" style="margin-right:14px">Categories</button><button class="link" data-newbudget>+ Add budget</button></span></div>';
    if (totB) {
      var p = totS / totB, left = daysIn(m) - new Date().getDate() + 1;
      h += '<p class="sub">' + esc(money(totS)) + ' of ' + esc(money(totB)) + ' used · ' + (totB - totS >= 0 ? esc(money((totB - totS) / left)) + ' a day left for ' + left + ' days' : 'over budget') + '</p>' +
        '<div class="bar" style="height:14px;margin-bottom:6px"><i style="width:' + Math.min(100, p * 100) + '%;--c:' + (p > 1 ? 'var(--crit)' : 'linear-gradient(90deg,var(--s1),var(--s7))') + ';background:' + (p > 1 ? 'var(--crit)' : 'linear-gradient(90deg,var(--s1),var(--s7))') + '"></i></div>';
    } else h += '<p class="sub">Set a limit per category; Aurum tracks your pace through the month.</p>';
    h += budgetsHTML(m) + '</section>';
    h += '<section class="card glass" id="pl-goals"><div class="card-head"><h2>Savings goals</h2><button class="link" id="newGoal">+ New goal</button></div><p class="sub">Tap a goal to add money or edit it</p>';
    if (!S.goals.length) h += '<div class="empty"><div class="e">🏁</div>No goals yet. Emergency fund? Holiday? Start one.</div>';
    else h += '<div class="grid">' + S.goals.map(function (g) {
      var p = g.target ? g.saved / g.target : 0, rem = Math.max(0, g.target - g.saved), meta = '';
      if (g.deadline && rem > 0) {
        var mLeft = Math.max(1, (pd(g.deadline).getFullYear() - new Date().getFullYear()) * 12 + pd(g.deadline).getMonth() - new Date().getMonth());
        meta = esc(money(rem / mLeft)) + ' a month to reach it by ' + esc(pd(g.deadline).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }));
      } else meta = rem > 0 ? esc(money(rem)) + ' to go' : '🎉 Goal reached!';
      return '<div class="goal glass" data-goal="' + g.id + '" role="button" tabindex="0"><div class="top"><div><div class="emo">' + (g.e || '🎯') + '</div><b>' + esc(g.name) + '</b></div><div class="pct num">' + Math.min(100, p * 100).toFixed(0) + '%</div></div>' +
        '<div class="bar"><i style="width:' + Math.min(100, p * 100) + '%;--c:var(--s3)"></i></div><div class="meta num">' + esc(money(g.saved)) + ' of ' + esc(money(g.target)) + ' · ' + meta + '</div></div>';
    }).join('') + '</div>';
    h += '</section></div></div>';
    app.innerHTML = h;
    $('#newRule').onclick = function () { recSheet(); };
    $$('[data-editrule]').forEach(function (el) { el.onclick = function () { recSheet((S.recurring || []).find(function (r) { return r.id === el.dataset.editrule; })); }; });
    $$('[data-sug]').forEach(function (b) { b.onclick = function () { var g = sug[+b.dataset.sug]; recSheet(null, { type: g.type, note: g.note, cat: g.cat, acct: g.acct, amount: g.amount, freq: 'monthly', next: firstAfterToday(g.day), auto: !g.varies }); }; });
    $('#newGoal').onclick = function () { goalSheet(); };
    if (ui.planFocus) { var pf = $('#pl-' + ui.planFocus); ui.planFocus = ''; if (pf) setTimeout(function () { pf.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60); }
    $('#planCats').onclick = manageCatsSheet;
    $$('[data-goal]').forEach(function (el) { el.onclick = function () { goalSheet(S.goals.find(function (g) { return g.id === el.dataset.goal; })); }; });
    bindCommon();
  }

  function bindCommon() {
    bindSortBanner();
    $$('[data-pay]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var r = S.recurring.find(function (x) { return x.id === b.dataset.pay; }); var amt = r.amount; payRec(r); draw(); toast('Recorded ' + (r.note || catOf(r.cat).n) + ' · ' + money(amt)); }; });
    $$('[data-skip]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var r = S.recurring.find(function (x) { return x.id === b.dataset.skip; }); skipRec(r); draw(); toast('Skipped — next on ' + pd(r.next).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })); }; });
    $$('[data-rule]').forEach(function (el) { el.onclick = function () { recSheet(S.recurring.find(function (x) { return x.id === el.dataset.rule; })); }; });
    $$('[data-tx]').forEach(function (el) {
      var open = function () { txSheet(S.tx.find(function (t) { return t.id === el.dataset.tx; })); };
      el.onclick = open; el.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
    });
    $$('[data-budget]').forEach(function (el) { el.onclick = function () { budgetSheet(el.dataset.budget); }; });
    $$('[data-newbudget]').forEach(function (el) { el.onclick = function () { budgetSheet(); }; });
    $$('[data-import]').forEach(function (el) { el.onclick = function () { importSheet(); }; });
    $$('[data-acct]').forEach(function (el) { el.onclick = function () { acctSheet(S.accounts.find(function (a) { return a.id === el.dataset.acct; })); }; });
    ['#addAcct', '#addAcct2'].forEach(function (s) { var b = $(s); if (b) b.onclick = function () { acctSheet(); }; });
  }

  /* ---------- wallet: stacked account cards and investments ----------
     Accounts: spending accounts and credit cards as a stack of cards.
     Investments: what you put in (the account balance) against what it is worth
     now (a.value, entered with Update prices on a.priceAt; money added or taken
     out after that date is carried on top). */
  var INV_KINDS = { retire: ['Retirement', '#7cc4c4'], funds: ['Funds', '#e9967a'], stocks: ['Stocks', '#7dbf9b'], etf: ['ETFs', '#8aaee0'], cash: ['Cash', '#c9c6bf'] };
  var SKINS = {
    gold: 'linear-gradient(120deg,#fbe9a8,#f4d272 50%,#dcae45)',
    rose: 'linear-gradient(120deg,#f4a3ab,#e77885 55%,#f6c0c6)',
    ocean: 'linear-gradient(120deg,#0f3576,#1d5ea8 55%,#1891ad)',
    grape: 'linear-gradient(135deg,#25104d,#45208f 55%,#7b3ff0)',
    night: 'linear-gradient(135deg,#0c0c10,#24242c 60%,#3d3322)',
    sky: 'linear-gradient(120deg,#6b9ad8,#a3c6ea 55%,#dbe9f6)',
    peach: 'linear-gradient(120deg,#f6e0c5,#eecfae 55%,#faeede)',
    ruby: 'linear-gradient(130deg,#8c1119,#c4232d 55%,#e35d63)',
    ember: 'linear-gradient(130deg,#1a130f,#47291a 55%,#8a4a22)',
    slate: 'linear-gradient(135deg,#0c1626,#1c2b43 55%,#56677f)',
    pearl: 'linear-gradient(120deg,#efe9df,#ddd4c5 55%,#f7f3ec)',
    mint: 'linear-gradient(120deg,#0e5a49,#14866a 55%,#46c59f)',
    navy: 'linear-gradient(130deg,#0a1d58,#13399b 55%,#3e70e0)'
  };
  var LIGHT_SKINS = { gold: 1, rose: 1, sky: 1, peach: 1, pearl: 1 };
  var SKIN_ORDER = ['gold', 'rose', 'ocean', 'grape', 'night', 'sky', 'peach', 'ruby', 'ember', 'slate', 'pearl', 'mint', 'navy'];
  /* [name pattern, card colour, logo background, logo text] */
  var BRANDS = [
    [/maybank|\bmae\b/i, 'gold', '#ffc800', '#1a1a1a'], [/cimb/i, 'rose', '#d71920', '#fff'], [/touch ?.?n ?.?go|\btng\b/i, 'ocean', '#1f4fd8', '#ffd400'],
    [/gx ?bank|\bgx\b/i, 'grape', '#140a26', '#b56cff'], [/\buob\b/i, 'sky', '#1747a6', '#fff'], [/public ?bank|\bpbb?\b/i, 'peach', '#ffffff', '#d8232a'],
    [/\brhb\b/i, 'navy', '#0b3b8c', '#fff'], [/hong ?leong|\bhlb\b/i, 'navy', '#00205b', '#fff'], [/ambank/i, 'ruby', '#ed1c24', '#fff'],
    [/bank islam|\bbimb\b/i, 'ruby', '#a0004b', '#fff'], [/\bbsn\b/i, 'navy', '#0057b8', '#fff'], [/\bboost\b/i, 'ruby', '#ee2e24', '#fff'],
    [/\bgrab/i, 'mint', '#00b14f', '#fff'], [/shopee/i, 'ember', '#ee4d2d', '#fff'], [/kwsp|\bepf\b/i, 'pearl', '#ffffff', '#1d3f8f'],
    [/\basb\b|asnb|\bpnb\b/i, 'night', '#2135d6', '#fff'], [/rakuten/i, 'ruby', '#ffffff', '#bf0000'], [/moomoo|futu/i, 'ember', '#ff6a13', '#fff'],
    [/stash ?away/i, 'slate', '#0f1f3d', '#fff'], [/tabung haji|lembaga tabung/i, 'mint', '#006b3f', '#fff'], [/\bwise\b/i, 'mint', '#9fe870', '#163300'],
    [/bank rakyat/i, 'navy', '#003d7c', '#fff'], [/affin/i, 'navy', '#0d2f6e', '#fff'], [/alliance/i, 'ruby', '#7a0a2a', '#fff'],
    [/ocbc/i, 'ruby', '#e2231a', '#fff'], [/hsbc/i, 'ruby', '#db0011', '#fff'], [/standard chartered|\bscb\b/i, 'mint', '#0473ea', '#fff'],
    [/aeon/i, 'grape', '#b6007a', '#fff'], [/versa/i, 'grape', '#5b2be0', '#fff'], [/kdi|kenanga/i, 'slate', '#1a4a8a', '#fff']
  ];
  var TYPE_SKIN = { cash: 'mint', bank: 'navy', savings: 'peach', ewallet: 'ocean', card: 'night', invest: 'slate' };
  function brandOf(a) {
    for (var i = 0; i < BRANDS.length; i++) if (BRANDS[i][0].test(a.name)) return BRANDS[i];
    return null;
  }
  function skinOf(a) { var b = brandOf(a); return a.skin && SKINS[a.skin] ? a.skin : b ? b[1] : TYPE_SKIN[a.type] || 'slate'; }
  function logoHTML(a) {
    var b = brandOf(a), t = ACCT_TYPES[a.type] || ACCT_TYPES.bank;
    var words = a.name.replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean);
    var ini = words.length > 1 ? (words[0][0] + words[1][0]) : (words[0] || '?').slice(0, 2);
    if (!b) return '<span class="wlogo emo" aria-hidden="true">' + t[1] + '</span>';
    return '<span class="wlogo" aria-hidden="true" style="background:' + b[2] + ';color:' + b[3] + '">' + esc(ini.toUpperCase()) + '</span>';
  }
  function hidden() { return !!S.settings.hide; }
  function mny(v) { return hidden() ? sym + ' ••••' : money(v); }
  function nextDayOf(day, from) {
    var f = pd(from), y = f.getFullYear(), m = f.getMonth();
    for (var i = 0; i < 3; i++) {
      var last = new Date(y, m + i + 1, 0).getDate(), d = new Date(y, m + i, Math.min(day, last));
      if (ds(d) >= from) return ds(d);
    }
    return from;
  }
  function shortDate(s) { return pd(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
  function cardChips(a) {
    var out = '';
    if (a.stmt) { var st = nextDayOf(a.stmt, today()); out += '<i>Statement ' + esc(shortDate(st)) + '</i>'; }
    if (a.due) { var du = nextDayOf(a.due, a.stmt ? ds(new Date(pd(nextDayOf(a.stmt, today())).getTime() + 864e5)) : today()); out += '<i>Due ' + esc(shortDate(du)) + '</i>'; }
    return out ? '<span class="wchips">' + out + '</span>' : '';
  }
  function invValue(a) {
    var bal = acctBalance(a);
    if (a.value == null || !a.priceAt) return bal;
    return Math.round((a.value + bal - acctBalance(a, a.priceAt)) * 100) / 100;
  }
  function acctValue(a) { return a.type === 'invest' ? invValue(a) : acctBalance(a); }
  function walletCard(a, amt, sub, extra) {
    var sk = skinOf(a);
    return '<button class="wcard sk-' + sk + (LIGHT_SKINS[sk] ? ' lt' : '') + '" data-acct="' + a.id + '" style="--skin:' + SKINS[sk] + '">' +
      logoHTML(a) + '<span class="wname">' + esc(a.name) + '</span>' +
      '<span class="wamt num">' + esc(amt) + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (extra || '') + '</button>';
  }
  var WPILLS = [['accounts', '🏦', 'Accounts'], ['invest', '📈', 'Investments'], ['recurring', '🔄', 'Recurring'], ['goals', '🎯', 'Goals'], ['budgets', '🐷', 'Budgets']];
  function renderWallet() {
    var tab = ui.wtab === 'invest' ? 'invest' : 'accounts';
    var h = '<div class="view wallet"><nav class="wpills" aria-label="Wallet sections">' + WPILLS.map(function (p) {
      var on = p[0] === tab;
      return '<button class="wpill' + (on ? ' on' : '') + '" data-wtab="' + p[0] + '"' + (on ? ' aria-current="page"' : '') + ' aria-label="' + p[2] + '"><span class="e" aria-hidden="true">' + p[1] + '</span>' + (on ? '<span class="l">' + p[2] + '</span>' : '') + '</button>';
    }).join('') + '</nav>';
    h += tab === 'invest' ? investHTML() : accountsHTML();
    app.innerHTML = h + '</div>';
    $$('[data-wtab]').forEach(function (b) {
      b.onclick = function () {
        var t = b.dataset.wtab;
        if (t === 'accounts' || t === 'invest') { ui.wtab = t; renderWallet(); return; }
        ui.planFocus = t; location.hash = '#/plan';
      };
    });
    $('#wEye').onclick = function () { S.settings.hide = !S.settings.hide; save(); renderWallet(); };
    $('#wSet').onclick = settingsSheet;
    $('#wAdd').onclick = function () { acctSheet(null, tab === 'invest' ? 'invest' : 'bank'); };
    $$('[data-addtype]').forEach(function (b) { b.onclick = function () { acctSheet(null, b.dataset.addtype); }; });
    var nl = $('#wNet'); if (nl) nl.onclick = function () { location.hash = '#/stats'; };
    var up = $('#invUpd'); if (up) up.onclick = pricesSheet;
    bindCommon();
  }
  function headHTML(label, big, sub) {
    return '<div class="w-head"><div class="w-main"><div class="w-lblrow"><button class="w-lbl" id="wNet">' + label + ' <span aria-hidden="true">›</span></button>' +
      '<button class="eye" id="wEye" aria-label="' + (hidden() ? 'Show amounts' : 'Hide amounts') + '" aria-pressed="' + hidden() + '">' +
      (hidden() ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.1A9.9 9.9 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3 3.4M6.6 6.6C4.3 8.2 3 12 3 12s4 6 9 6a8.6 8.6 0 0 0 4.4-1.2"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6.5 5.5 12 5.5 21.5 12 21.5 12 17.5 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>') +
      '</button></div><div class="w-big num">' + esc(big) + '</div><div class="w-sub">' + sub + '</div></div>' +
      '<div class="w-acts"><button class="w-gear" id="wSet" aria-label="Settings">⚙️</button><button class="w-plus" id="wAdd" aria-label="Add account">＋</button></div></div>';
  }
  function accountsHTML() {
    var spend = S.accounts.filter(function (a) { return a.type !== 'card' && a.type !== 'invest'; });
    var cards = S.accounts.filter(function (a) { return a.type === 'card'; });
    var assets = spend.reduce(function (s, a) { return s + acctBalance(a); }, 0);
    var debt = cards.reduce(function (s, a) { return s - acctBalance(a); }, 0);
    var h = headHTML('Net Assets', mny(assets - debt), '<span>Assets <b class="pos num">' + esc(mny(assets)) + '</b></span><span>Debt <b class="neg num">' + esc(mny(debt)) + '</b></span>');
    h += '<div class="w-sec"><span>Spending</span><b class="pos num">' + esc(mny(assets)) + '</b></div>';
    h += spend.length ? '<div class="wstack">' + spend.map(function (a) { return walletCard(a, mny(acctBalance(a))); }).join('') + '</div>' : '';
    h += '<button class="wadd" data-addtype="bank">＋ Add bank, e-wallet or cash</button>';
    h += '<div class="w-sec"><span>Credit cards</span><b class="neg num">' + (debt > 0 ? '−' : '') + esc(mny(Math.abs(debt))) + '</b></div>';
    h += cards.length ? '<div class="wstack tall">' + cards.map(function (a) { return walletCard(a, mny(Math.abs(acctBalance(a))), '', cardChips(a)); }).join('') + '</div>' : '';
    h += '<button class="wadd" data-addtype="card">＋ Add credit card</button>';
    return h;
  }
  function agoLabel(s) {
    var d = Math.round((pd(today()) - pd(s)) / 864e5);
    return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 31 ? d + ' days ago' : shortDate(s);
  }
  function investHTML() {
    var inv = S.accounts.filter(function (a) { return a.type === 'invest'; });
    var cost = 0, val = 0, by = {};
    inv.forEach(function (a) { var c = acctBalance(a), v = invValue(a); cost += c; val += v; var k = INV_KINDS[a.ik] ? a.ik : 'funds'; by[k] = (by[k] || 0) + v; });
    var gain = val - cost, gp = cost ? gain / Math.abs(cost) * 100 : 0;
    var h = headHTML('Total value', mny(val), inv.length ? 'Gain <b class="' + (gain >= 0 ? 'pos' : 'neg') + ' num">' + (gain >= 0 ? '↗ +' : '↘ −') + Math.abs(gp).toFixed(1) + '%</b>' : 'Add EPF, ASB, unit trusts or a trading account');
    if (!inv.length) return h + '<div class="card glass empty-inv"><div class="e">📈</div><p>Track what you put in and what it is worth now, with gain or loss for each investment.</p><button class="btn" data-addtype="invest">＋ Add investment</button></div>';
    var keys = Object.keys(INV_KINDS).filter(function (k) { return by[k] > 0; }), tot = keys.reduce(function (s, k) { return s + by[k]; }, 0) || 1;
    var priced = inv.filter(function (a) { return a.priceAt; }).map(function (a) { return a.priceAt; }).sort();
    h += '<section class="card glass inv-sum"><div class="inv-two"><div><small>Invested</small><b class="num">' + esc(mny(cost)) + '</b></div><div><small>Gain</small><b class="num ' + (gain >= 0 ? 'pos' : 'neg') + '">' + (hidden() ? esc(mny(gain)) : (gain >= 0 ? '+' : '−') + esc(money(Math.abs(gain)))) + '</b></div></div>' +
      '<div class="alloc" role="img" aria-label="Allocation: ' + keys.map(function (k) { return INV_KINDS[k][0] + ' ' + Math.round(by[k] / tot * 100) + '%'; }).join(', ') + '">' + keys.map(function (k) { return '<i style="flex:' + by[k] + ';background:' + INV_KINDS[k][1] + '"></i>'; }).join('') + '</div>' +
      '<div class="alloc-lg">' + keys.map(function (k) { var p = by[k] / tot * 100; return '<span><i style="background:' + INV_KINDS[k][1] + '"></i>' + INV_KINDS[k][0] + ' ' + (p < 1 ? '&lt;1' : Math.round(p)) + '%</span>'; }).join('') + '</div>' +
      '<button class="inv-upd" id="invUpd"><span>✏️ Update prices</span><small>' + (priced.length ? 'Oldest price: ' + esc(agoLabel(priced[0])) : 'Not set yet') + ' ›</small></button></section>';
    h += '<div class="w-sec"><span>Investments</span><b class="pos num">' + esc(mny(val)) + '</b></div><div class="wstack tall">' + inv.map(function (a) {
      var c = acctBalance(a), v = invValue(a), p = c ? (v - c) / Math.abs(c) * 100 : 0;
      return walletCard(a, mny(v), a.priceAt && !hidden() ? (p >= 0 ? '+' : '−') + Math.abs(p).toFixed(1) + '%' : '');
    }).join('') + '</div>';
    return h + '<button class="wadd" data-addtype="invest">＋ Add investment</button>';
  }
  function pricesSheet() {
    var inv = S.accounts.filter(function (a) { return a.type === 'invest'; });
    openSheet('<form id="pf"><p class="note">Enter what each investment is worth today, from its app or statement. Leave a box empty to keep it as it is.</p>' +
      inv.map(function (a) { return '<label class="field"><span>' + esc(a.name) + ' · put in ' + esc(money(acctBalance(a))) + (a.priceAt ? ' · last ' + esc(agoLabel(a.priceAt)) : '') + '</span><input inputmode="decimal" data-price="' + a.id + '" placeholder="' + invValue(a) + '"></label>'; }).join('') +
      '<div class="btn-row"><button class="btn" type="submit">Save prices</button></div></form>', 'Update prices');
    $('#pf').onsubmit = function (e) {
      e.preventDefault(); var n = 0;
      $$('[data-price]').forEach(function (el) {
        if (!el.value.trim()) return;
        var a = S.accounts.find(function (x) { return x.id === el.dataset.price; }); a.value = num(el.value); a.priceAt = today(); n++;
      });
      save(); closeSheet(); draw(); toast(n ? 'Updated ' + n + ' price' + (n > 1 ? 's' : '') : 'Nothing changed');
    };
  }

  /* ---------- sheets ---------- */
  var layer = document.getElementById('sheetLayer'), sheet = document.getElementById('sheet'), lastFocus;
  function openSheet(html, title) {
    lastFocus = document.activeElement;
    sheet.innerHTML = '<div class="grab" aria-hidden="true"></div><h3><span id="sheetTitle">' + esc(title) + '</span><button class="icon-btn" data-close aria-label="Close">✕</button></h3>' + html;
    sheet.setAttribute('aria-labelledby', 'sheetTitle');
    layer.hidden = false;
    var f = sheet.querySelector('[autofocus]') || sheet.querySelector('input,select,button');
    setTimeout(function () { if (f) f.focus(); }, 60);
  }
  function closeSheet() { layer.hidden = true; sheet.innerHTML = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  layer.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !layer.hidden) closeSheet(); });
  function num(v) { var n = parseFloat(String(v).replace(/,/g, '.').replace(/[^0-9.]/g, '')); return isFinite(n) ? Math.round(n * 100) / 100 : 0; }

  function txSheet(t, draft) {
    if (!S.accounts.length) { toast('Add an account first'); return acctSheet(); }
    var edit = !!t, orig = t;
    t = Object.assign({}, t || { type: 'expense', amount: '', cat: 'food', acct: S.accounts[0].id, date: today(), note: '' }, draft || {});
    var type = t.type, cat = t.cat, otherAcct = (S.accounts[1] || S.accounts[0]).id;
    function catGrid() {
      if (type === 'transfer') return '';
      return (type === 'income' ? INC : EXP).map(function (k) { return '<button type="button" data-c="' + k + '" class="' + (k === cat ? 'on' : '') + '" aria-pressed="' + (k === cat) + '"><span class="e">' + CATS[k].e + '</span><span class="cn">' + esc(CATS[k].custom ? CATS[k].n : CATS[k].n.split(' ')[0]) + '</span></button>'; }).join('') +
        '<button type="button" data-newcat class="newcat" aria-label="New category"><span class="e">＋</span><span class="cn">New</span></button>';
    }
    openSheet('<form id="txf">' +
      '<div class="seg glass" style="margin-bottom:6px"><button type="button" data-t="expense" class="' + (type === 'expense' ? 'on' : '') + '">Expense</button><button type="button" data-t="income" class="' + (type === 'income' ? 'on' : '') + '">Income</button>' + (S.accounts.length > 1 ? '<button type="button" data-t="transfer" class="' + (type === 'transfer' ? 'on' : '') + '">Transfer</button>' : '') + '</div>' +
      '<label class="amount-in"><small>' + esc(sym) + '</small><input id="fAmt" inputmode="decimal" autocomplete="off" placeholder="0.00" value="' + (t.amount === '' ? '' : t.amount) + '" aria-label="Amount" autofocus></label>' +
      '<div class="cat-grid" id="catGrid">' + catGrid() + '</div>' +
      '<label class="field"><span>Note</span><input id="fNote" maxlength="60" placeholder="e.g. Groceries at Tesco" value="' + esc(t.note || '') + '" list="noteList"></label>' +
      '<datalist id="noteList">' + uniqueNotes().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
      '<div class="two"><label class="field"><span id="fAcctL">' + (type === 'transfer' ? 'From' : 'Account') + '</span><select id="fAcct">' + S.accounts.map(function (a) { return '<option value="' + a.id + '"' + (a.id === t.acct ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field" id="fToW"' + (type === 'transfer' ? '' : ' hidden') + '><span>To</span><select id="fTo">' + S.accounts.map(function (a) { return '<option value="' + a.id + '"' + (a.id === (t.to || otherAcct) ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Date</span><input id="fDate" type="date" value="' + t.date + '" max="' + addMonths(ym(today()), 12) + '-01"></label></div>' +
      (edit ? (ruleFor(t) ? '<p class="note" style="margin-top:-4px">↻ Repeats: ' + esc(freqText(ruleFor(t))) + ' · <button type="button" class="link" id="fRule">Change or stop repeating</button></p>' : '') :
      '<div class="two"><label class="field"><span>Repeat</span><select id="fRep"><option value="">Never</option><option value="monthly">Every month</option><option value="weekly">Every week</option><option value="yearly">Every year</option></select></label>' +
      '<label class="field" id="fModeW" hidden><span>Next time</span><select id="fMode"><option value="1">Add automatically</option><option value="0">Ask me first</option></select></label></div>') +
      '<div class="btn-row">' + (edit ? '<button type="button" class="btn danger" id="fDel">Delete</button>' : '') + '<button class="btn" type="submit">' + (edit ? 'Save changes' : 'Add transaction') + '</button></div></form>', edit ? 'Edit transaction' : 'New transaction');
    var f = $('#txf');
    var rep = $('#fRep'); if (rep) rep.onchange = function () { $('#fModeW').hidden = !rep.value; };
    var fr = $('#fRule'); if (fr) fr.onclick = function () { recSheet(ruleFor(t)); };
    function bindCats() {
      $$('#catGrid [data-c]').forEach(function (b) { b.onclick = function () { cat = b.dataset.c; $('#catGrid').innerHTML = catGrid(); bindCats(); }; });
      var nb = $('#catGrid [data-newcat]');
      if (nb) nb.onclick = function () {
        var d = { type: type, cat: cat, amount: $('#fAmt').value, note: $('#fNote').value, acct: $('#fAcct').value, to: $('#fTo').value, date: $('#fDate').value };
        catSheet(null, type, function (id) { if (id) d.cat = id; txSheet(orig, d); });
      };
    }
    bindCats();
    $$('[data-t]', f).forEach(function (b) { b.onclick = function () {
      type = b.dataset.t; $$('[data-t]', f).forEach(function (x) { x.classList.toggle('on', x === b); });
      if (catOf(cat).k !== type) cat = type === 'income' ? 'salary' : type === 'transfer' ? 'transfer' : 'food';
      $('#catGrid').innerHTML = catGrid(); bindCats();
      $('#fToW').hidden = type !== 'transfer'; $('#fAcctL').textContent = type === 'transfer' ? 'From' : 'Account';
    }; });
    $('#fNote').addEventListener('change', function () {
      /* remember the category last used with this note */
      var v = this.value.trim().toLowerCase(), prev = S.tx.slice().sort(byDate).find(function (x) { return (x.note || '').toLowerCase() === v; });
      var mc = type !== 'transfer' && matchCustom(this.value, type);
      if (mc) { cat = mc; $('#catGrid').innerHTML = catGrid(); bindCats(); }
      else if (prev && prev.type === type) { cat = prev.cat; $('#catGrid').innerHTML = catGrid(); bindCats(); }
    });
    f.onsubmit = function (e) {
      e.preventDefault();
      var amt = num($('#fAmt').value);
      if (!(amt > 0)) { $('#fAmt').focus(); return toast('Enter an amount above zero'); }
      var rec = { id: edit ? t.id : uid(), type: type, amount: amt, cat: cat, acct: $('#fAcct').value, date: $('#fDate').value || today(), note: $('#fNote').value.trim(), ts: edit ? t.ts : Date.now() };
      if (type === 'transfer') { rec.to = $('#fTo').value; if (rec.to === rec.acct) return toast('Pick two different accounts'); }
      if (edit && t.rec) rec.rec = t.rec;
      var repV = !edit && $('#fRep') ? $('#fRep').value : '';
      if (repV) {
        var rule = { id: uid(), type: type, amount: amt, cat: cat, acct: rec.acct, note: rec.note, freq: repV, day: pd(rec.date).getDate(), auto: $('#fMode').value === '1' };
        if (rec.to) rule.to = rec.to;
        rule.next = nextDate(rule, rec.date);
        S.recurring = S.recurring || []; S.recurring.push(rule); rec.rec = rule.id;
      }
      if (edit) S.tx[S.tx.findIndex(function (x) { return x.id === t.id; })] = rec; else S.tx.push(rec);
      save(); closeSheet(); draw(); toast(repV ? 'Added · repeats ' + FREQ[repV].toLowerCase() : edit ? 'Saved' : type === 'transfer' ? 'Moved ' + money(amt) : 'Added ' + (type === 'income' ? '+' : '−') + money(amt));
    };
    if (edit) $('#fDel').onclick = function () {
      var idx = S.tx.findIndex(function (x) { return x.id === t.id; }), old = S.tx[idx];
      S.tx.splice(idx, 1); save(); closeSheet(); draw();
      toast('Transaction deleted', 'Undo', function () { S.tx.push(old); save(); draw(); });
    };
  }

  function recSheet(r, preset) {
    var edit = !!r;
    if (!S.accounts.length) { toast('Add an account first'); return acctSheet(); }
    r = r || Object.assign({ type: 'expense', amount: '', cat: 'bills', acct: (S.accounts.find(function (a) { return a.type === 'bank'; }) || S.accounts[0]).id, note: '', freq: 'monthly', next: firstAfterToday(new Date().getDate() + 1 > 28 ? 1 : new Date().getDate() + 1), auto: true }, preset || {});
    var type = r.type;
    function catOpts() { return (type === 'income' ? INC : EXP).map(function (k) { return '<option value="' + k + '"' + (k === r.cat ? ' selected' : '') + '>' + CATS[k].e + ' ' + esc(CATS[k].n) + '</option>'; }).join(''); }
    function acctOpts(sel) { return S.accounts.map(function (a) { return '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join(''); }
    var made = edit ? S.tx.filter(function (t) { return t.rec === r.id; }).length : 0;
    openSheet('<form id="rf">' +
      (type === 'transfer' ? '' : '<div class="seg glass" style="margin-bottom:6px"><button type="button" data-rt="expense" class="' + (type === 'expense' ? 'on' : '') + '">Bill / expense</button><button type="button" data-rt="income" class="' + (type === 'income' ? 'on' : '') + '">Income</button></div>') +
      '<label class="amount-in"><small>' + esc(sym) + '</small><input id="rAmt" inputmode="decimal" autocomplete="off" placeholder="0.00" value="' + (r.amount === '' ? '' : r.amount) + '" aria-label="Amount"' + (edit ? '' : ' autofocus') + '></label>' +
      '<label class="field"><span>Name</span><input id="rNote" maxlength="60" required value="' + esc(r.note || '') + '" placeholder="e.g. Rent, Unifi, Netflix, Salary"></label>' +
      (type === 'transfer' ? '<div class="two"><label class="field"><span>From</span><select id="rAcct">' + acctOpts(r.acct) + '</select></label><label class="field"><span>To</span><select id="rTo">' + acctOpts(r.to) + '</select></label></div>' :
        '<div class="two"><label class="field"><span>Category</span><select id="rCat">' + catOpts() + '</select></label><label class="field"><span>Account</span><select id="rAcct">' + acctOpts(r.acct) + '</select></label></div>') +
      '<div class="two"><label class="field"><span>Repeats</span><select id="rFreq">' + Object.keys(FREQ).map(function (k) { return '<option value="' + k + '"' + (k === r.freq ? ' selected' : '') + '>' + FREQ[k] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Next date</span><input id="rNext" type="date" required value="' + r.next + '"></label></div>' +
      '<div class="two"><label class="field"><span>When it is due</span><select id="rAuto"><option value="1"' + (r.auto ? ' selected' : '') + '>Add automatically</option><option value="0"' + (r.auto ? '' : ' selected') + '>Ask me first</option></select></label>' +
      '<label class="field"><span>Ends (optional)</span><input id="rEnd" type="date" value="' + (r.end || '') + '"></label></div>' +
      '<p class="note" id="rHint"></p>' +
      '<div class="btn-row">' + (edit ? '<button type="button" class="btn danger" id="rDel">Delete</button><button type="button" class="btn ghost" id="rPause">' + (r.paused ? 'Resume' : 'Pause') + '</button>' : '') + '<button class="btn" type="submit">' + (edit ? 'Save' : 'Add recurring') + '</button></div></form>', edit ? 'Recurring · ' + (r.note || catOf(r.cat).n) : 'New recurring');
    function hint() {
      var auto = $('#rAuto').value === '1', nx = $('#rNext').value, past = nx && nx <= today();
      $('#rHint').textContent = (auto ? 'Added on its date without asking — good for auto-debit bills and salary.' : 'Shown on Home when due; tap Paid or Skip — good for bills whose amount changes.') +
        (auto && past ? ' Dates up to today are filled in when you save.' : '') + (made ? ' ' + made + ' transaction' + (made > 1 ? 's' : '') + ' already made by this stay as they are.' : '');
    }
    hint(); $('#rAuto').onchange = hint; $('#rNext').onchange = hint;
    $$('[data-rt]').forEach(function (b) { b.onclick = function () {
      type = b.dataset.rt; $$('[data-rt]').forEach(function (x) { x.classList.toggle('on', x === b); });
      if (catOf(r.cat).k !== type) r.cat = type === 'income' ? 'salary' : 'bills';
      $('#rCat').innerHTML = catOpts();
    }; });
    $('#rf').onsubmit = function (e) {
      e.preventDefault();
      var amt = num($('#rAmt').value), next = $('#rNext').value;
      if (!(amt > 0)) { $('#rAmt').focus(); return toast('Enter an amount above zero'); }
      if (!next) return toast('Pick the next date');
      var rec = edit ? r : { id: uid() };
      rec.type = type; rec.amount = amt; rec.note = $('#rNote').value.trim(); rec.acct = $('#rAcct').value;
      if (type === 'transfer') { rec.to = $('#rTo').value; rec.cat = 'transfer'; if (rec.to === rec.acct) return toast('Pick two different accounts'); } else rec.cat = $('#rCat').value;
      rec.freq = $('#rFreq').value; rec.next = next; rec.day = pd(next).getDate(); rec.auto = $('#rAuto').value === '1';
      rec.end = $('#rEnd').value || undefined;
      if (!edit) { S.recurring = S.recurring || []; S.recurring.push(rec); }
      save(); closeSheet(); draw(); toast(edit ? 'Recurring saved' : 'Added ' + (rec.note || 'recurring') + ' · ' + freqText(rec).toLowerCase());
    };
    if (edit) {
      $('#rPause').onclick = function () { r.paused = !r.paused; if (!r.paused) { var g = 0; while (r.next < today() && g++ < 500) r.next = nextDate(r, r.next); } /* resuming does not back-fill the paused weeks */ save(); closeSheet(); draw(); toast(r.paused ? 'Paused — nothing will be added' : 'Resumed'); };
      $('#rDel').onclick = function () {
        var old = r;
        S.recurring = S.recurring.filter(function (x) { return x.id !== r.id; });
        save(); closeSheet(); draw();
        toast('Stopped repeating', 'Undo', function () { S.recurring.push(old); save(); draw(); });
      };
    }
  }
  function uniqueNotes() {
    var seen = {}, out = [];
    S.tx.slice().sort(byDate).forEach(function (t) { if (t.note && !seen[t.note]) { seen[t.note] = 1; out.push(t.note); } });
    return out.slice(0, 40);
  }

  function acctSheet(a, presetType) {
    var edit = !!a; a = a || { name: '', type: presetType || 'bank', opening: 0 };
    var used = edit && S.tx.some(function (t) { return t.acct === a.id || t.to === a.id; });
    var skin = a.skin || '';
    function days(sel) { var o = '<option value="">—</option>'; for (var i = 1; i <= 31; i++) o += '<option' + (i === sel ? ' selected' : '') + '>' + i + '</option>'; return o; }
    openSheet('<form id="af"><div class="wprev" id="aPrev"></div>' +
      '<label class="field"><span>Name</span><input id="aName" required maxlength="30" value="' + esc(a.name) + '" placeholder="e.g. Maybank, CIMB, Touch \'n Go" autofocus></label>' +
      '<label class="field"><span>Type</span><select id="aType">' + Object.keys(ACCT_TYPES).map(function (k) { return '<option value="' + k + '"' + (k === a.type ? ' selected' : '') + '>' + ACCT_TYPES[k][1] + ' ' + ACCT_TYPES[k][0] + '</option>'; }).join('') + '</select></label>' +
      '<div id="aInv"><label class="field"><span>Kind</span><select id="aKind">' + Object.keys(INV_KINDS).map(function (k) { return '<option value="' + k + '"' + (k === (a.ik || 'funds') ? ' selected' : '') + '>' + INV_KINDS[k][0] + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="field"><span id="aOpenL">Opening balance (' + esc(sym) + ')</span><input id="aOpen" inputmode="decimal" value="' + (a.type === 'card' ? Math.abs(a.opening || 0) : (a.opening || 0)) + '"></label>' +
      '<div id="aInv2"><label class="field"><span>Worth now (' + esc(sym) + ')</span><input id="aVal" inputmode="decimal" value="' + (a.value != null ? invValue(a) : '') + '" placeholder="Same as invested"></label></div>' +
      '<div class="two" id="aCard"><label class="field"><span>Statement day</span><select id="aStmt">' + days(a.stmt) + '</select></label><label class="field"><span>Payment due day</span><select id="aDue">' + days(a.due) + '</select></label></div>' +
      '<div class="field"><span>Card colour</span><div class="skins" role="radiogroup" aria-label="Card colour"><button type="button" class="skin auto' + (!skin ? ' on' : '') + '" data-skin="" aria-label="Automatic">Auto</button>' +
      SKIN_ORDER.map(function (k) { return '<button type="button" class="skin' + (skin === k ? ' on' : '') + '" data-skin="' + k + '" style="background:' + SKINS[k] + '" aria-label="' + k + '"></button>'; }).join('') + '</div></div>' +
      '<p class="note" id="aHint"></p>' +
      (edit ? '<p class="note">Current balance: <b class="num">' + esc(money(acctBalance(a))) + '</b></p>' : '') +
      '<div class="btn-row">' + (edit ? '<button type="button" class="btn danger" id="aDel">Delete</button>' : '') + '<button class="btn" type="submit">' + (edit ? 'Save' : 'Add account') + '</button></div></form>', edit ? 'Edit account' : 'New account');
    function sync() {
      var ty = $('#aType').value;
      $('#aInv').hidden = $('#aInv2').hidden = ty !== 'invest';
      $('#aCard').hidden = ty !== 'card';
      $('#aOpenL').textContent = (ty === 'card' ? 'Amount owed at start' : ty === 'invest' ? 'Amount invested' : 'Opening balance') + ' (' + sym + ')';
      $('#aHint').textContent = ty === 'card' ? 'Enter what you owed when you started tracking. Spending on the card adds to it; payments to the card reduce it.' : ty === 'invest' ? 'Amount invested is what you put in. Worth now is today\'s value from the app or statement; use Update prices later to refresh it.' : '';
      var fake = { id: 'p', name: $('#aName').value.trim() || 'Account name', type: ty, skin: skin };
      var sk = skinOf(fake);
      $('#aPrev').innerHTML = '<div class="wcard sk-' + sk + (LIGHT_SKINS[sk] ? ' lt' : '') + '" style="--skin:' + SKINS[sk] + '">' + logoHTML(fake) + '<span class="wname">' + esc(fake.name) + '</span><span class="wamt num"></span></div>';
    }
    $('#aType').onchange = sync; $('#aName').oninput = sync;
    $$('[data-skin]').forEach(function (b) { b.onclick = function () { skin = b.dataset.skin; $$('[data-skin]').forEach(function (x) { x.classList.toggle('on', x === b); }); sync(); }; });
    sync();
    $('#af').onsubmit = function (e) {
      e.preventDefault();
      var name = $('#aName').value.trim(); if (!name) return;
      var ty = $('#aType').value, open = parseFloat(String($('#aOpen').value).replace(/,/g, '.')) || 0;
      if (ty === 'card') open = -Math.abs(open);
      var rec = edit ? a : { id: uid() };
      rec.name = name; rec.type = ty; rec.opening = Math.round(open * 100) / 100;
      if (skin) rec.skin = skin; else delete rec.skin;
      if (ty === 'card') { rec.stmt = +$('#aStmt').value || 0; rec.due = +$('#aDue').value || 0; } else { delete rec.stmt; delete rec.due; }
      if (ty === 'invest') {
        rec.ik = $('#aKind').value;
        var vs = $('#aVal').value.trim();
        if (vs) { var v = num(vs); if (!edit || a.value == null || Math.abs(v - invValue(a)) > 0.004) { rec.value = v; rec.priceAt = today(); } }
        else { delete rec.value; delete rec.priceAt; }
      } else { delete rec.ik; delete rec.value; delete rec.priceAt; }
      if (!edit) S.accounts.push(rec);
      save(); closeSheet(); draw();
    };
    if (edit) $('#aDel').onclick = function () {
      if (used && !confirm('This account has transactions. Delete the account and all of its transactions?')) return;
      S.tx = S.tx.filter(function (t) { return t.acct !== a.id && t.to !== a.id; });
      S.recurring = (S.recurring || []).filter(function (r) { return r.acct !== a.id && r.to !== a.id; });
      S.accounts = S.accounts.filter(function (x) { return x.id !== a.id; });
      save(); closeSheet(); draw(); toast('Account deleted');
    };
  }

  function budgetSheet(k) {
    var edit = !!k && S.budgets[k] > 0;
    var avail = EXP.filter(function (c) { return !(S.budgets[c] > 0) || c === k; });
    k = k || avail[0];
    if (!k) return toast('Every category already has a budget');
    /* suggestion: average of the last 3 full months */
    var avg = 0; for (var i = 1; i <= 3; i++) avg += txMonth(addMonths(ym(today()), -i)).filter(function (t) { return t.type === 'expense' && t.cat === k; }).reduce(function (a, t) { return a + t.amount; }, 0) / 3;
    openSheet('<form id="bf"><label class="field"><span>Category</span><select id="bCat"' + (edit ? ' disabled' : '') + '>' + avail.map(function (c) { return '<option value="' + c + '"' + (c === k ? ' selected' : '') + '>' + CATS[c].e + ' ' + esc(CATS[c].n) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Monthly limit (' + esc(sym) + ')</span><input id="bAmt" inputmode="decimal" value="' + (S.budgets[k] || '') + '" placeholder="' + (avg ? Math.round(avg) : '500') + '" autofocus></label>' +
      '<p class="note" id="bHint">' + (avg ? 'You spent about ' + esc(money(avg)) + ' a month on this over the last 3 months.' : 'No recent spending in this category.') + '</p>' +
      '<div class="btn-row">' + (edit ? '<button type="button" class="btn danger" id="bDel">Remove</button>' : '') + '<button class="btn" type="submit">Save budget</button></div></form>', edit ? 'Edit budget' : 'New budget');
    var sel = $('#bCat');
    sel.onchange = function () { budgetSheet(sel.value); };
    $('#bf').onsubmit = function (e) { e.preventDefault(); var v = num($('#bAmt').value || $('#bAmt').placeholder); if (!(v > 0)) return toast('Enter a limit above zero'); S.budgets[k] = v; save(); closeSheet(); draw(); toast('Budget saved'); };
    if (edit) $('#bDel').onclick = function () { delete S.budgets[k]; save(); closeSheet(); draw(); };
  }

  function goalSheet(g) {
    var edit = !!g; g = g || { name: '', target: '', saved: 0, deadline: '', e: '🎯' };
    var emo = g.e || '🎯';
    openSheet('<form id="gf">' + (edit ? '<div class="card glass" style="margin-bottom:12px"><b>Add to “' + esc(g.name) + '”</b><div class="two" style="margin-top:10px"><input id="gAdd" class="glass" style="height:46px;border-radius:14px;padding:0 14px;border:1px solid var(--glass-edge)" inputmode="decimal" placeholder="Amount" aria-label="Amount to add"><button type="button" class="btn" id="gAddBtn">Add money</button></div></div>' : '') +
      '<div class="chips" style="margin-bottom:12px">' + GOAL_EMO.map(function (e) { return '<button type="button" class="chip' + (e === emo ? ' on' : '') + '" data-e="' + e + '" aria-label="Icon ' + e + '">' + e + '</button>'; }).join('') + '</div>' +
      '<label class="field"><span>Goal name</span><input id="gName" required maxlength="40" value="' + esc(g.name) + '" placeholder="e.g. Emergency fund"' + (edit ? '' : ' autofocus') + '></label>' +
      '<div class="two"><label class="field"><span>Target (' + esc(sym) + ')</span><input id="gTarget" inputmode="decimal" required value="' + (g.target || '') + '"></label>' +
      '<label class="field"><span>Saved so far</span><input id="gSaved" inputmode="decimal" value="' + (g.saved || 0) + '"></label></div>' +
      '<label class="field"><span>Target date (optional)</span><input id="gDate" type="date" value="' + (g.deadline || '') + '"></label>' +
      '<div class="btn-row">' + (edit ? '<button type="button" class="btn danger" id="gDel">Delete</button>' : '') + '<button class="btn" type="submit">' + (edit ? 'Save' : 'Create goal') + '</button></div></form>', edit ? (g.e || '🎯') + ' ' + g.name : 'New savings goal');
    $$('[data-e]').forEach(function (b) { b.onclick = function () { emo = b.dataset.e; $$('[data-e]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    $('#gf').onsubmit = function (e) {
      e.preventDefault();
      var rec = { id: edit ? g.id : uid(), name: $('#gName').value.trim(), target: num($('#gTarget').value), saved: num($('#gSaved').value), deadline: $('#gDate').value, e: emo };
      if (!rec.name || !(rec.target > 0)) return toast('Give the goal a name and a target');
      if (edit) S.goals[S.goals.findIndex(function (x) { return x.id === g.id; })] = rec; else S.goals.push(rec);
      save(); closeSheet(); draw();
    };
    if (edit) {
      $('#gAddBtn').onclick = function () {
        var v = num($('#gAdd').value); if (!(v > 0)) return;
        g.saved = Math.round((g.saved + v) * 100) / 100; save(); closeSheet(); draw();
        toast(g.saved >= g.target ? '🎉 Goal reached!' : 'Added ' + money(v) + ' to ' + g.name);
      };
      $('#gDel').onclick = function () { var old = g; S.goals = S.goals.filter(function (x) { return x.id !== g.id; }); save(); closeSheet(); draw(); toast('Goal deleted', 'Undo', function () { S.goals.push(old); save(); draw(); }); };
    }
  }

  /* ---------- bank statement import (PDF, read on this device) ---------- */
  function importSheet(acctId, file, pw, msg) {
    if (!S.accounts.length) S.accounts.push({ id: uid(), name: 'Main bank', type: 'bank', opening: 0 });
    acctId = acctId || (S.accounts.find(function (a) { return a.type === 'bank'; }) || S.accounts[0]).id;
    openSheet('<form id="impf">' +
      '<p class="sub" style="margin-top:-6px">Add past months at once from your bank or credit-card e-statement. You review every row before anything is saved.</p>' +
      '<label class="field"><span>Statement is for account</span><select id="iAcct">' + S.accounts.map(function (a) { return '<option value="' + a.id + '"' + (a.id === acctId ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="drop glass" id="iDrop"><input id="iFile" type="file" accept=".pdf,application/pdf"><span class="e" aria-hidden="true">📄</span><b id="iName">' + (file ? esc(file.name) : 'Choose statement PDF') + '</b><small>Tap to pick a file, or drop it here</small></label>' +
      '<label class="field" id="iPwW"' + (msg && /password/i.test(msg) ? '' : ' hidden') + '><span>PDF password</span><input id="iPw" type="password" autocomplete="off" placeholder="Often your IC number or date of birth"></label>' +
      '<div id="iMsg" class="imp-msg" role="status">' + (msg ? esc(msg) : '') + '</div>' +
      '<button class="btn block" type="submit" id="iGo"' + (file ? '' : ' disabled') + '>Read statement</button>' +
      '<p class="note">🔒 The PDF is read inside this app on your device. It is not uploaded or stored; only the transactions you import are saved.<br>Works with digital e-statements downloaded from online banking. Scanned paper statements (photos) cannot be read.</p></form>', 'Import bank statement');
    var picked = file || null;
    function setFile(f) {
      if (!f) return;
      if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') return say('Please choose a PDF file.');
      picked = f; $('#iName').textContent = f.name; $('#iGo').disabled = false; $('#iPwW').hidden = true; say('');
      run();
    }
    function say(t, busy) { var m = $('#iMsg'); if (m) { m.textContent = t; m.classList.toggle('busy', !!busy); } }
    $('#iFile').onchange = function () { setFile(this.files[0]); };
    var drop = $('#iDrop');
    drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = function () { drop.classList.remove('over'); };
    drop.ondrop = function (e) { e.preventDefault(); drop.classList.remove('over'); setFile(e.dataTransfer.files[0]); };
    $('#impf').onsubmit = function (e) { e.preventDefault(); run(); };
    function run() {
      if (!picked) return;
      var acct = $('#iAcct').value, pwd = $('#iPw').value || pw;
      $('#iGo').disabled = true; say('Reading statement…', true);
      Statement.read(picked, pwd).then(function (lines) {
        var res = Statement.parse(lines);
        if (lines.length < 4) throw Object.assign(new Error('scanned'), { code: 'scanned' });
        if (!res.rows.length) throw Object.assign(new Error('none'), { code: 'none' });
        reviewSheet(res, acct, picked.name);
      }).catch(function (err) {
        var c = err && err.code;
        if (!$('#impf')) return;
        $('#iGo').disabled = false;
        if (c === 'needs-password' || c === 'wrong-password') {
          $('#iPwW').hidden = false; $('#iPw').focus();
          say(c === 'wrong-password' ? 'That password did not open the PDF. Try again.' : 'This statement is password-protected. Enter its password (your bank\'s statement email says what it is).');
        } else if (c === 'scanned') say('No text found — this looks like a scanned image. Download the e-statement PDF from online banking instead.');
        else if (c === 'none') say('No transactions were recognised in this PDF. Make sure it is a bank or card statement with a transaction table.');
        else say('Could not read this PDF' + (navigator.onLine ? '.' : ' — the PDF reader needs an internet connection the first time it is used.'));
      });
    }
  }

  function reviewSheet(res, acctId, fileName) {
    var acct = S.accounts.find(function (a) { return a.id === acctId; });
    var others = S.accounts.filter(function (a) { return a.id !== acctId; });
    var hist = {};
    S.tx.slice().sort(byDate).reverse().forEach(function (t) { if (t.note) hist[t.note.toLowerCase()] = t; });
    var rows = res.rows.map(function (r, i) {
      var kind = r.dir === 'in' ? 'income' : 'expense', h = hist[r.desc.toLowerCase()], cat;
      if (h && h.type === 'transfer') kind = (h.acct === acctId ? 'to:' + h.to : h.to === acctId ? 'from:' + h.acct : kind);
      if (h && h.type === kind) cat = h.cat;
      if (kind === 'income' || kind === 'expense') cat = matchCustom(r.desc, kind) || cat;
      cat = cat || Statement.guessCategory(r.desc, r.dir);
      var type = kind.indexOf(':') > 0 ? 'transfer' : kind;
      var dup = S.tx.some(function (t) { return t.date === r.date && Math.abs(t.amount - r.amount) < 0.005 && (t.acct === acctId || t.to === acctId); });
      return { i: i, r: r, kind: kind, cat: cat, dup: dup, sel: !dup, type: type };
    });
    function kindOpts(row) {
      var o = [['expense', 'Expense'], ['income', 'Income']];
      others.forEach(function (a) { o.push(['to:' + a.id, 'Transfer to ' + a.name]); o.push(['from:' + a.id, 'Transfer from ' + a.name]); });
      return o.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === row.kind ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('');
    }
    function catOpts(row) {
      if (row.kind.indexOf(':') > 0) return '';
      return (row.kind === 'income' ? INC : EXP).map(function (k) { return '<option value="' + k + '"' + (k === row.cat ? ' selected' : '') + '>' + CATS[k].e + ' ' + esc(CATS[k].n) + '</option>'; }).join('');
    }
    function rowHTML(row) {
      var r = row.r, isIn = row.kind === 'income' || row.kind.indexOf('from:') === 0;
      return '<div class="imp-row' + (row.sel ? '' : ' off') + '" data-i="' + row.i + '">' +
        '<label class="imp-top"><input type="checkbox" data-sel' + (row.sel ? ' checked' : '') + ' aria-label="Import ' + esc(r.desc) + '">' +
        '<span class="imp-m"><b>' + esc(r.desc) + '</b><small>' + esc(dayLabel(r.date)) + (row.dup ? ' · <span class="tag">Already added</span>' : '') + (r.why === 'guess' ? ' · <span class="tag warn">⚠ check in/out</span>' : '') + '</small></span>' +
        '<span class="imp-a num' + (isIn ? ' in' : '') + '">' + (row.kind.indexOf(':') > 0 ? '' : isIn ? '+' : '−') + esc(money(r.amount)) + '</span></label>' +
        '<div class="imp-sel"><select data-kind aria-label="Type">' + kindOpts(row) + '</select>' + (row.kind.indexOf(':') > 0 ? '' : '<select data-cat aria-label="Category">' + catOpts(row) + '</select>') + '</div></div>';
    }
    var guessed = rows.filter(function (x) { return x.r.why === 'guess'; }).length, dups = rows.filter(function (x) { return x.dup; }).length;
    var closeTarget = res.close != null ? (res.isCard ? -Math.abs(res.close) : res.close) : null;
    openSheet('<div class="imp-sum glass"><div><b>' + esc(fileName) + '</b><small>' + esc(acct.name) + ' · ' + esc(pd(res.from).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })) + ' – ' + esc(pd(res.to).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })) + (res.isCard ? ' · credit card' : '') + '</small></div>' +
      '<div class="imp-tot"><span>In <b class="num" id="rIn"></b></span><span>Out <b class="num" id="rOut"></b></span></div></div>' +
      (guessed ? '<p class="imp-warn">⚠ For ' + guessed + ' row' + (guessed > 1 ? 's' : '') + ' the statement did not say whether money came in or went out. Check those marked below.</p>' : '') +
      (dups ? '<p class="note" style="margin-top:0">' + dups + ' row' + (dups > 1 ? 's look' : ' looks') + ' already added (same date and amount) and ' + (dups > 1 ? 'are' : 'is') + ' unticked.</p>' : '') +
      '<div class="imp-bar"><button type="button" class="link" id="rAll">Select all</button><button type="button" class="link" id="rNone">Select none</button></div>' +
      '<div id="rList">' + rows.map(rowHTML).join('') + '</div>' +
      (closeTarget != null ? '<label class="imp-bal"><input type="checkbox" id="rBal"' + (S.tx.some(function (t) { return t.acct === acctId || t.to === acctId; }) ? '' : ' checked') + '><span>Set <b>' + esc(acct.name) + '</b> balance to match this statement\'s closing balance (' + esc(money(closeTarget)) + ')</span></label>' : '') +
      '<div class="imp-go"><button type="button" class="btn ghost" id="rBack">Back</button><button type="button" class="btn" id="rImport"></button></div>', 'Review ' + rows.length + ' transactions');
    var list = $('#rList');
    function totals() {
      var i = 0, o = 0, n = 0;
      rows.forEach(function (x) { if (!x.sel) return; n++; if (x.kind === 'income') i += x.r.amount; else if (x.kind === 'expense') o += x.r.amount; });
      $('#rIn').textContent = money(i); $('#rOut').textContent = money(o);
      var b = $('#rImport'); b.textContent = n ? 'Import ' + n + ' transaction' + (n > 1 ? 's' : '') : 'Nothing selected'; b.disabled = !n;
    }
    function rowOf(el) { return rows[+el.closest('.imp-row').dataset.i]; }
    list.addEventListener('change', function (e) {
      var t = e.target, row = rowOf(t), el = t.closest('.imp-row');
      if (t.hasAttribute('data-sel')) { row.sel = t.checked; el.classList.toggle('off', !row.sel); }
      if (t.hasAttribute('data-kind')) {
        row.kind = t.value; row.type = row.kind.indexOf(':') > 0 ? 'transfer' : row.kind;
        if (row.type !== 'transfer' && catOf(row.cat).k !== row.type) row.cat = matchCustom(row.r.desc, row.type) || Statement.guessCategory(row.r.desc, row.type === 'income' ? 'in' : 'out');
        if (row.r.why === 'guess') row.r.why = 'user';
        el.outerHTML = rowHTML(row);
      }
      if (t.hasAttribute('data-cat')) row.cat = t.value;
      totals();
    });
    $('#rAll').onclick = function () { rows.forEach(function (x) { x.sel = true; }); list.innerHTML = rows.map(rowHTML).join(''); totals(); };
    $('#rNone').onclick = function () { rows.forEach(function (x) { x.sel = false; }); list.innerHTML = rows.map(rowHTML).join(''); totals(); };
    $('#rBack').onclick = function () { importSheet(acctId); };
    $('#rImport').onclick = function () {
      var now = Date.now(), added = 0;
      rows.forEach(function (x, k) {
        if (!x.sel) return;
        var t = { id: uid(), type: x.type, amount: x.r.amount, cat: x.type === 'transfer' ? 'transfer' : x.cat, acct: acctId, date: x.r.date, note: x.r.desc, ts: now + k, src: 'statement' };
        if (x.kind.indexOf('to:') === 0) t.to = x.kind.slice(3);
        if (x.kind.indexOf('from:') === 0) { t.acct = x.kind.slice(5); t.to = acctId; }
        S.tx.push(t); added++;
      });
      var bal = $('#rBal');
      if (bal && bal.checked) acct.opening = Math.round(((acct.opening || 0) + closeTarget - acctBalance(acct, res.to)) * 100) / 100;
      save(); closeSheet();
      ui.month = ym(res.to); ui.type = 'all'; ui.cat = ''; ui.q = '';
      if (location.hash !== '#/activity') location.hash = '#/activity'; else draw();
      toast('Imported ' + added + ' transaction' + (added > 1 ? 's' : '') + ' from ' + monthName(ym(res.from)) + (ym(res.from) !== ym(res.to) ? '–' + monthName(ym(res.to)) : ''));
    };
    totals();
  }


  /* ---------- your own categories ---------- */
  function catSheet(c, kind, done) {
    var edit = !!c, used = edit ? S.tx.filter(function (t) { return t.cat === c.id; }).length : 0;
    c = c || { n: '', e: kind === 'income' ? '💰' : '👩', k: kind === 'income' ? 'income' : 'expense' };
    var emo = c.e, k = c.k;
    var back = done || manageCatsSheet;
    openSheet('<form id="cf">' +
      (edit ? '' : '<div class="seg glass" style="margin-bottom:12px"><button type="button" data-ck="expense" class="' + (k === 'expense' ? 'on' : '') + '">Spending</button><button type="button" data-ck="income" class="' + (k === 'income' ? 'on' : '') + '">Income</button></div>') +
      '<label class="field"><span>Name</span><input id="cName" required maxlength="24" value="' + esc(c.n) + '" placeholder="e.g. Jenny, Pets, Car loan" autofocus></label>' +
      '<div class="field"><span>Icon</span><div class="emo-grid" role="group" aria-label="Icon">' + CAT_EMO.map(function (e) { return '<button type="button" data-emo="' + e + '" class="' + (e === emo ? 'on' : '') + '" aria-pressed="' + (e === emo) + '">' + e + '</button>'; }).join('') +
      '</div><input id="cEmo" maxlength="4" placeholder="Or type any emoji" aria-label="Custom icon" style="margin-top:8px"></div>' +
      '<label class="field"><span>Match words</span><input id="cWords" maxlength="80" value="' + esc((c.w || []).join(', ')) + '" placeholder="' + esc(c.n ? c.n.toLowerCase() : 'e.g. jenny, jen') + '" autocomplete="off"><small class="hint">Transactions whose note contains one of these words (comma-separated) go here, e.g. “Transfer to JENNY”. Empty = the name.</small></label>' +
      (edit ? '<p class="note">' + (used ? used + ' transaction' + (used > 1 ? 's use' : ' uses') + ' this category.' : 'No transactions use this category yet.') + '</p><button type="button" class="btn ghost block" id="cFind" style="margin-bottom:12px">🔍 Find transactions for ' + esc(c.n) + '</button>' : '') +
      '<div class="btn-row">' + (edit ? '<button type="button" class="btn danger" id="cDel">Delete</button>' : '<button type="button" class="btn ghost" id="cBack">Cancel</button>') + '<button class="btn" type="submit">' + (edit ? 'Save' : 'Add category') + '</button></div></form>', edit ? 'Edit category' : 'New category');
    $$('[data-ck]').forEach(function (b) { b.onclick = function () { k = b.dataset.ck; $$('[data-ck]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    $$('[data-emo]').forEach(function (b) { b.onclick = function () { emo = b.dataset.emo; $('#cEmo').value = ''; $$('[data-emo]').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); }; });
    var cb = $('#cBack'); if (cb) cb.onclick = function () { back(null); };
    var cfd = $('#cFind'); if (cfd) cfd.onclick = function () { assignSheet(c, function () { catSheet((S.cats || []).find(function (x) { return x.id === c.id; }) || c, kind, done); }); };
    $('#cf').onsubmit = function (e) {
      e.preventDefault();
      var name = $('#cName').value.trim().replace(/\s+/g, ' '), typed = $('#cEmo').value.trim();
      if (!name) return;
      var clash = Object.keys(CATS).some(function (id) { var x = CATS[id]; return x && x.k === k && x.n.toLowerCase() === name.toLowerCase() && id !== c.id; });
      if (clash) return toast('There is already a category called ' + name);
      if (typed) emo = Array.from(typed)[0] + (/️/.test(typed) ? '️' : '');
      S.cats = S.cats || [];
      var id = c.id;
      var words = $('#cWords').value.split(',').map(function (w) { return w.trim().replace(/\s+/g, ' '); }).filter(Boolean).slice(0, 8);
      var rec;
      if (edit) { rec = S.cats.find(function (x) { return x.id === c.id; }); rec.n = name; rec.e = emo; }
      else { id = 'u_' + uid(); rec = { id: id, n: name, e: emo, k: k }; S.cats.push(rec); }
      if (words.length) rec.w = words; else rec.w = undefined;
      save(); refreshCats(); draw();
      toast(edit ? 'Category saved' : 'Added category ' + emo + ' ' + name);
      if (!done && catMatches(rec).length) moveSheet(rec, function () { manageCatsSheet(); });
      else back(id);
    };
    var del = $('#cDel');
    if (del) del.onclick = function () {
      var to = c.k === 'income' ? 'other_in' : 'other';
      if (used && !confirm('Delete “' + c.n + '”? Its ' + used + ' transaction' + (used > 1 ? 's' : '') + ' will move to “' + CATS[to].n + '”.')) return;
      S.tx.forEach(function (t) { if (t.cat === c.id) t.cat = to; });
      (S.recurring || []).forEach(function (r) { if (r.cat === c.id) r.cat = to; });
      if (S.budgets[c.id]) { S.budgets[c.id] = undefined; S.budgets = JSON.parse(JSON.stringify(S.budgets)); }
      S.cats = S.cats.filter(function (x) { return x.id !== c.id; });
      save(); refreshCats(); draw(); toast('Category deleted');
      manageCatsSheet();
    };
  }

  function manageCatsSheet() {
    var cats = S.cats || [];
    function block(kind, title) {
      var list = cats.filter(function (c) { return c.k === kind && (kind === 'people' ? false : !c.p); });
      if (kind === 'people') { list = personCats(); }
      return '<div class="section-title" style="margin:6px 2px 4px">' + title + '</div>' +
        (list.length ? list.map(function (c) {
          var n = S.tx.filter(function (t) { return t.cat === c.id; }).length, m = catMatches(c).length;
          return '<button class="cat-item" data-editcat="' + c.id + '"><span class="e">' + c.e + '</span><span class="m"><b>' + esc(c.n) + '</b><small>' + n + ' transaction' + (n === 1 ? '' : 's') + ' · matches “' + esc(catWords(c).join('”, “')) + '”</small></span><span aria-hidden="true">›</span></button>' +
            '<div class="cat-acts">' + (m ? '<button class="btn cat-move" data-movecat="' + c.id + '">Move ' + m + ' that mention' + (m > 1 ? '' : 's') + ' “' + esc(catWords(c)[0]) + '”</button>' : '') +
            '<button class="btn ghost cat-move" data-findcat="' + c.id + '">🔍 Find transactions</button></div>';
        }).join('') : '<p class="note" style="margin:2px 2px 8px">None yet.</p>') +
        (kind === 'people' ? '<button class="btn ghost block" id="addPeople" style="margin:6px 0 14px">＋ Add people</button>' :
        '<button class="btn ghost block" data-addcat="' + kind + '" style="margin:6px 0 14px">＋ Add ' + (kind === 'income' ? 'income' : 'spending') + ' category</button>');
    }
    openSheet('<p class="sub" style="margin-top:-6px">Add categories of your own, for example people you send money to, a pet or a hobby. They appear when adding transactions, in budgets, in Stats and when importing statements.</p>' +
      '<button class="btn block" id="recatAll" style="margin:0 0 8px">🪄 Re-organise from bank statements</button>' +
      '<button class="btn ghost block" id="sortOther" style="margin:0 0 14px">🗂️ Sort transactions in Other</button>' +
      block('people', 'People you send money to') + block('expense', 'Spending') + block('income', 'Income') +
      '<p class="note">Built-in categories stay as they are. In Stats each of your categories and people gets its own slice.</p>', 'Your categories');
    $$('[data-editcat]').forEach(function (b) { b.onclick = function () { catSheet(cats.find(function (c) { return c.id === b.dataset.editcat; })); }; });
    $$('[data-addcat]').forEach(function (b) { b.onclick = function () { catSheet(null, b.dataset.addcat); }; });
    $$('[data-movecat]').forEach(function (b) { b.onclick = function () { moveSheet(cats.find(function (c) { return c.id === b.dataset.movecat; }), manageCatsSheet); }; });
    $('#addPeople').onclick = function () { peopleSheet(); };
    $('#sortOther').onclick = function () { otherSheet(manageCatsSheet); };
    $('#recatAll').onclick = function () { recatSheet(manageCatsSheet); };
    $$('[data-findcat]').forEach(function (b) { b.onclick = function () { assignSheet(cats.find(function (c) { return c.id === b.dataset.findcat; })); }; });
  }

  function settingsSheet() {
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    openSheet(
      '<div class="set-row"><div><b>Your name</b><small>Shown in the greeting</small></div><input id="sName" style="width:150px;height:38px;border-radius:12px;border:1px solid var(--glass-edge);background:var(--glass);padding:0 10px" maxlength="20" value="' + esc(S.settings.name) + '"></div>' +
      '<div class="set-row"><div><b>Currency</b><small>Formatting only; amounts are not converted</small></div><select id="sCur">' + CURRENCIES.map(function (c) { return '<option' + (c === S.settings.currency ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div class="set-row"><div><b>Appearance</b><small>Theme</small></div><div class="seg glass" style="width:210px"><button data-th="warm" class="' + (S.settings.theme === 'warm' ? 'on' : '') + '">Warm</button><button data-th="light" class="' + (S.settings.theme === 'light' ? 'on' : '') + '">Light</button><button data-th="dark" class="' + (S.settings.theme === 'dark' ? 'on' : '') + '">Dark</button></div></div>' +
      '<div class="set-row"><div><b>Categories</b><small>' + ((S.cats || []).length ? (S.cats || []).map(function (c) { return esc(c.e + ' ' + c.n); }).join(', ') : 'Add your own, e.g. a person or a pet') + '</small></div><button class="btn ghost" id="sCats" style="padding:9px 12px">Manage</button></div>' +
      '<div class="set-row"><div><b>Import bank statement</b><small>Add past months from a PDF e-statement</small></div><button class="btn ghost" id="sStmt" style="padding:9px 12px">Import</button></div>' +
      '<div class="set-row"><div><b>Re-organise categories</b><small>Sort imported transactions again, Other first</small></div><button class="btn ghost" id="sRecat" style="padding:9px 12px">Re-organise</button></div>' +
      '<div class="set-row"><div><b>Back up</b><small>' + S.tx.length + ' transactions · ' + S.accounts.length + ' accounts</small></div><div style="display:flex;gap:8px"><button class="btn ghost" id="sJson" style="padding:9px 12px">JSON</button><button class="btn ghost" id="sCsv" style="padding:9px 12px">CSV</button></div></div>' +
      '<div class="set-row"><div><b>Restore</b><small>From a JSON backup</small></div><label class="btn ghost" style="padding:9px 12px">Import<input id="sImp" type="file" accept="application/json,.json" hidden></label></div>' +
      (standalone ? '' : '<div class="set-row"><div><b>Install on your phone</b><small>' + (ios ? 'In Safari tap Share <span aria-hidden="true">⎋</span> then “Add to Home Screen”.' : 'Use Install below, or your browser menu → “Install app” / “Add to Home screen”.') + '</small></div>' + (deferredPrompt ? '<button class="btn" id="sInstall" style="padding:9px 12px">Install</button>' : '') + '</div>') +
      '<div class="set-row"><div><b>Sample data</b><small>Replace everything with a demo year</small></div><button class="btn ghost" id="sDemo" style="padding:9px 12px">Load</button></div>' +
      '<div class="set-row"><div><b>Erase all data</b><small>Cannot be undone — back up first</small></div><button class="btn danger" id="sWipe" style="padding:9px 12px">Erase</button></div>' +
      '<div class="set-row"><div><b>App version</b><small>Aurum ' + APP_VERSION + ' · updates install by themselves when you open the app online</small></div><button class="btn ghost" id="sUpd" style="padding:9px 12px">Check for updates</button></div>' +
      '<p class="note">🔒 Aurum stores everything in this browser on this device. Nothing is uploaded. Clearing site data or uninstalling removes it, so keep a backup.</p>', 'Settings');
    $('#sUpd').onclick = function () { checkUpdate(true, this); };
    $('#sRecat').onclick = function () { recatSheet(settingsSheet); };
    $('#sName').onchange = function () { S.settings.name = this.value.trim(); save(); draw(); };
    $('#sCur').onchange = function () { S.settings.currency = this.value; save(); draw(); };
    $$('[data-th]').forEach(function (b) { b.onclick = function () { S.settings.theme = b.dataset.th; save(); $$('[data-th]').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); }; });
    $('#sJson').onclick = function () { download('aurum-backup-' + today() + '.json', JSON.stringify(S, null, 1), 'application/json'); };
    $('#sCsv').onclick = function () {
      var rows = [['Date', 'Type', 'Category', 'Account', 'Note', 'Amount', 'Currency']].concat(S.tx.slice().sort(byDate).map(function (t) { return [t.date, t.type, catOf(t.cat).n, acctName(t.acct) + (t.to ? ' → ' + acctName(t.to) : ''), t.note || '', (t.type === 'expense' ? '-' : '') + t.amount.toFixed(2), S.settings.currency]; }));
      download('aurum-transactions-' + today() + '.csv', rows.map(function (r) { return r.map(function (c) { c = String(c); if (/^[=+\-@]/.test(c) && isNaN(+c)) c = "'" + c; return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\n'), 'text/csv');
    };
    $('#sImp').onchange = function () {
      var file = this.files[0]; if (!file) return;
      file.text().then(function (txt) {
        var d = JSON.parse(txt);
        if (!d || d.v !== 1 || !Array.isArray(d.tx) || !Array.isArray(d.accounts)) throw new Error('bad');
        var known = {}; BUILTIN.forEach(function (k) { known[k] = 1; });
        d.cats = Array.isArray(d.cats) ? d.cats.filter(function (c) { return c && c.id && c.n && (c.k === 'expense' || c.k === 'income'); }) : [];
        d.cats.forEach(function (c) { c.p = c.p ? 1 : undefined; c.w = Array.isArray(c.w) ? c.w.filter(function (w) { return typeof w === 'string' && w.trim(); }).slice(0, 8) : undefined; });
        d.cats.forEach(function (c) { known[c.id] = 1; });
        d.recurring = Array.isArray(d.recurring) ? d.recurring.filter(function (r) { return r && r.id && known[r.cat] && r.amount > 0 && FREQ[r.freq] && /^\d{4}-\d\d-\d\d$/.test(r.next); }) : [];
        d.tx = d.tx.filter(function (t) { return t && known[t.cat] && (t.type === 'income' || t.type === 'expense' || t.type === 'transfer' && t.to) && t.amount > 0 && /^\d{4}-\d\d-\d\d$/.test(t.date); });
        if (!confirm('Replace your current data with this backup (' + d.tx.length + ' transactions)?')) return;
        S = Object.assign(blank(), d, { started: true }); save(); closeSheet(); draw(); toast('Backup restored');
      }).catch(function () { toast('That file is not an Aurum backup'); });
    };
    var ib = $('#sInstall'); if (ib) ib.onclick = install;
    $('#sStmt').onclick = function () { importSheet(); };
    $('#sCats').onclick = manageCatsSheet;
    $('#sDemo').onclick = function () { if (S.tx.length && !confirm('Replace your data with sample data?')) return; seedDemo(); save(); closeSheet(); draw(); toast('Sample data loaded'); };
    $('#sWipe').onclick = function () { if (!confirm('Erase all accounts, transactions, budgets and goals?')) return; var th = S.settings.theme; S = blank(); S.settings.theme = th; save(); closeSheet(); location.hash = '#/home'; draw(); };
  }
  function download(name, text, type) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- sample data: one realistic year ---------- */
  function seedDemo() {
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function r(a, b) { return Math.round((a + rnd() * (b - a)) * 100) / 100; }
    var cash = { id: uid(), name: 'Wallet', type: 'cash', opening: 300 }, bank = { id: uid(), name: 'Main bank', type: 'bank', opening: 8200 },
      card = { id: uid(), name: 'Credit card', type: 'card', opening: -450, stmt: 20, due: 10 }, ew = { id: uid(), name: 'E-wallet', type: 'ewallet', opening: 120 },
      sav = { id: uid(), name: 'Savings', type: 'savings', opening: 15000 };
    var epf = { id: uid(), name: 'EPF (KWSP)', type: 'invest', ik: 'retire', opening: 72000, value: 82640.35, priceAt: today() },
      asb = { id: uid(), name: 'ASB', type: 'invest', ik: 'funds', opening: 20000, value: 22480, priceAt: today() },
      stk = { id: uid(), name: 'Trading account', type: 'invest', ik: 'stocks', opening: 17600, value: 19620, priceAt: today() };
    S.accounts = [bank, cash, card, ew, sav, epf, asb, stk]; S.tx = [];
    function add(date, type, amount, cat, acct, note) { S.tx.push({ id: uid(), type: type, amount: amount, cat: cat, acct: acct.id, date: date, note: note, ts: 0 }); }
    function move(date, amount, from, to, note) { S.tx.push({ id: uid(), type: 'transfer', amount: amount, cat: 'transfer', acct: from.id, to: to.id, date: date, note: note, ts: 0 }); }
    var end = new Date(), start = new Date(end.getFullYear(), end.getMonth() - 11, 1);
    var food = ['Nasi lemak', 'Groceries', 'Coffee', 'Lunch with team', 'Mamak dinner', 'Food delivery', 'Bakery'];
    var shop = ['Online order', 'Clothes', 'Home goods', 'Electronics', 'Shoes'];
    for (var d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      var s = ds(d), dom = d.getDate(), dow = d.getDay(), mi = d.getMonth();
      if (dom === 25) add(s, 'income', 6800 + (mi === 11 ? 3400 : 0), 'salary', bank, mi === 11 ? 'Salary + bonus' : 'Salary');
      if (dom === 26) move(s, 1000, bank, sav, 'Monthly savings');
      if (dom === 27) move(s, r(150, 300), bank, ew, 'E-wallet top-up');
      if (dom === 12 && rnd() < 0.5) add(s, 'income', r(600, 1900), 'business', bank, 'Freelance project');
      if (dom === 28 && mi % 3 === 0) add(s, 'income', r(120, 380), 'invest', sav, 'Dividends');
      if (dom === 1) add(s, 'expense', 1650, 'housing', bank, 'Rent');
      if (dom === 5) add(s, 'expense', r(140, 260), 'bills', bank, 'Electricity');
      if (dom === 6) add(s, 'expense', 129, 'bills', bank, 'Internet');
      if (dom === 7) add(s, 'expense', 58, 'bills', card, 'Phone plan');
      if (dom === 9) add(s, 'expense', 54.9, 'fun', card, 'Streaming');
      if (dom === 15) add(s, 'expense', 120, 'health', bank, 'Gym membership');
      if (dom === 3 && mi % 2 === 0) add(s, 'expense', r(180, 420), 'education', card, 'Online course');
      var meals = dow === 0 || dow === 6 ? 3 : 2;
      for (var k = 0; k < meals; k++) if (rnd() < 0.8) add(s, 'expense', r(8, 38), 'food', rnd() < 0.5 ? cash : ew, food[Math.floor(rnd() * food.length)]);
      if (dow === 6) add(s, 'expense', r(160, 320), 'food', card, 'Groceries');
      if (dow >= 1 && dow <= 5 && rnd() < 0.7) add(s, 'expense', r(6, 22), 'transport', ew, rnd() < 0.5 ? 'Grab ride' : 'Train');
      if (dom % 9 === 0) add(s, 'expense', r(70, 110), 'transport', card, 'Petrol');
      if (rnd() < 0.09) add(s, 'expense', r(40, 480), 'shopping', card, shop[Math.floor(rnd() * shop.length)]);
      if ((dow === 5 || dow === 6) && rnd() < 0.3) add(s, 'expense', r(25, 140), 'fun', card, rnd() < 0.5 ? 'Cinema' : 'Night out');
      if (rnd() < 0.03) add(s, 'expense', r(30, 220), 'health', bank, 'Pharmacy');
      if (rnd() < 0.025) add(s, 'expense', r(40, 160), 'personal', cash, 'Haircut');
      if (rnd() < 0.02) add(s, 'expense', r(50, 300), 'gifts', bank, 'Gift');
      if (dom === 14 && (mi === 3 || mi === 8)) add(s, 'expense', r(1200, 2600), 'travel', card, 'Holiday trip');
      if (dom === 2) cardPay(s);
    }
    function cardPay(s) { var owed = -S.accounts[2].opening, b = { id: card.id, opening: card.opening }; owed = -acctBalance(b, s); if (owed > 0) move(s, Math.round(owed * 100) / 100, bank, card, 'Card repayment'); }
    S.budgets = { food: 1300, transport: 450, shopping: 500, fun: 300, bills: 450 };
    function rule(note, type, amount, cat, acct, day, auto) { var r = { id: uid(), type: type, amount: amount, cat: cat, acct: acct.id, note: note, freq: 'monthly', day: day, auto: auto }; r.next = firstAfterToday(day); return r; }
    S.recurring = [rule('Rent', 'expense', 1650, 'housing', bank, 1, true), rule('Electricity', 'expense', 200, 'bills', bank, 5, false), rule('Internet', 'expense', 129, 'bills', bank, 6, true),
      rule('Phone plan', 'expense', 58, 'bills', card, 7, true), rule('Salary', 'income', 6800, 'salary', bank, 25, true)];
    S.recurring.forEach(function (r) { S.tx.forEach(function (t) { if (t.note === r.note && t.type === r.type) t.rec = r.id; }); });
    S.goals = [
      { id: uid(), name: 'Emergency fund', target: 30000, saved: 18400, deadline: (end.getFullYear() + 1) + '-06-30', e: '🛡️' },
      { id: uid(), name: 'Japan trip', target: 8000, saved: 3150, deadline: (end.getFullYear() + 1) + '-03-31', e: '🏖️' },
      { id: uid(), name: 'New laptop', target: 5500, saved: 5500, deadline: '', e: '💻' }
    ];
  }

  /* ---------- install & offline ---------- */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; $('#installBtn').hidden = false; });
  window.addEventListener('appinstalled', function () { deferredPrompt = null; $('#installBtn').hidden = true; toast('Aurum installed'); });
  function install() { if (!deferredPrompt) return settingsSheet(); deferredPrompt.prompt(); deferredPrompt.userChoice.finally(function () { deferredPrompt = null; $('#installBtn').hidden = true; }); }
  $('#installBtn').onclick = install;
  $('#settingsBtn').onclick = settingsSheet;
  $('#addBtn').onclick = function () { txSheet(); };
  var APP_VERSION = '1.7.0', swReg = null;
  var WHATS_NEW = 'New Wallet tab: your banks and credit cards as cards, and Investments with value, gain and Update prices. New warm look (change it in Settings).';
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (r) { swReg = r; }).catch(function () {});
  /* Ask the server which version is live; if newer, refresh the cached files and reload. */
  function checkUpdate(manual, btn) {
    if (!navigator.onLine) { if (manual) toast('You are offline. Connect to the internet and try again.'); return; }
    if (btn) { btn.disabled = true; btn.textContent = 'Checking…'; }
    var done = function () { if (btn) { btn.disabled = false; btn.textContent = 'Check for updates'; } };
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      done();
      if (d && d.version && d.version !== APP_VERSION) {
        var apply = function () {
          toast('Updating to ' + d.version + '…');
          Promise.resolve(swReg && swReg.update()).catch(function () {}).then(function () { setTimeout(function () { location.reload(); }, 500); });
        };
        if (manual) apply(); else toast('New version ' + d.version + ' is ready', 'Update', apply);
      } else if (manual) toast('You have the latest version (' + APP_VERSION + ')');
    }).catch(function () { done(); if (manual) toast('Could not check right now. Try again later.'); });
  }
  (function () {
    var seen = localStorage.getItem('aurum.ver');
    if (seen && seen !== APP_VERSION) setTimeout(function () { toast('Updated to ' + APP_VERSION + ': ' + WHATS_NEW); }, 900);
    localStorage.setItem('aurum.ver', APP_VERSION);
    setTimeout(function () { checkUpdate(false); }, 4000);
  })();

  window.addEventListener('hashchange', go);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.started) draw(); });
  window.addEventListener('storage', function (e) { if (e.key === KEY) { S = load(); draw(); } });
  go();
})();
