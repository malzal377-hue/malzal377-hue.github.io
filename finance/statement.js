/* Aurum statement reader: turns a bank or card statement PDF into transactions.
   Everything runs on the device; the PDF is never uploaded.
   1. pdf.js extracts positioned text, grouped here into lines and cells.
   2. Rows that start with a date and carry an amount become transactions.
   3. Direction (money in / out) comes from, in order of trust: an explicit
      marker (CR/DR, +/-), the running balance, the Debit/Credit column under
      which the amount sits, then keywords in the description. */
(function () {
  'use strict';
  var pdfjs = null;
  function lib() {
    if (pdfjs) return Promise.resolve(pdfjs);
    var base = new URL('vendor/pdfjs/', document.baseURI).href;
    return import(base + 'pdf.min.mjs').then(function (m) {
      m.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
      pdfjs = m;
      return m;
    });
  }

  /* ---- 1. PDF -> lines of cells ---- */
  function read(file, password) {
    return Promise.all([lib(), file.arrayBuffer()]).then(function (r) {
      var m = r[0];
      var task = m.getDocument({ data: new Uint8Array(r[1]), password: password || undefined, isEvalSupported: false, disableFontFace: true, useSystemFonts: false });
      return task.promise.then(function (doc) {
        var pages = [];
        for (var i = 1; i <= doc.numPages; i++) pages.push(i);
        return pages.reduce(function (p, n) {
          return p.then(function (acc) {
            return doc.getPage(n).then(function (pg) { return pg.getTextContent(); }).then(function (tc) { acc.push(toLines(tc.items, n)); return acc; });
          });
        }, Promise.resolve([])).then(function (perPage) {
          task.destroy();
          return [].concat.apply([], perPage);
        });
      }, function (e) {
        if (e && e.name === 'PasswordException') { var err = new Error(e.code === 2 ? 'wrong-password' : 'needs-password'); err.code = err.message; throw err; }
        throw e;
      });
    });
  }

  function toLines(items, page) {
    var its = items.filter(function (it) { return it.str && it.str.trim(); }).map(function (it) {
      return { x: it.transform[4], y: it.transform[5], w: it.width || it.str.length * 4, s: it.str, h: Math.abs(it.transform[3]) || 8 };
    });
    its.sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    var lines = [];
    its.forEach(function (it) {
      var ln = lines.length && lines[lines.length - 1];
      if (ln && Math.abs(ln.y - it.y) <= Math.max(2, it.h * 0.35)) ln.items.push(it);
      else lines.push({ y: it.y, page: page, items: [it] });
    });
    return lines.map(function (ln) {
      ln.items.sort(function (a, b) { return a.x - b.x; });
      var cells = [];
      ln.items.forEach(function (it) {
        var c = cells[cells.length - 1], gap = c ? it.x - c.x1 : 99;
        if (c && gap < Math.max(3, it.h * 0.6)) { c.t += (gap > it.h * 0.15 && !/\s$/.test(c.t) && !/^\s/.test(it.s) ? ' ' : '') + it.s; c.x1 = it.x + it.w; }
        else cells.push({ t: it.s, x0: it.x, x1: it.x + it.w });
      });
      cells.forEach(function (c) { c.t = c.t.replace(/\s+/g, ' ').trim(); c.xc = (c.x0 + c.x1) / 2; });
      return { y: ln.y, page: page, cells: cells.filter(function (c) { return c.t; }), text: cells.map(function (c) { return c.t; }).join('  ') };
    });
  }

  /* ---- 2. dates & amounts ---- */
  var MON = { jan: 1, feb: 2, mar: 3, mac: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, ogo: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dis: 12 };
  var MONRX = '(jan(?:uary|uari)?|feb(?:ruary|ruari)?|mar(?:ch)?|mac|apr(?:il)?|may|mei|june?|jul(?:y|ai)?|aug(?:ust)?|ogo(?:s)?|sep(?:t(?:ember)?)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|dis(?:ember)?)';
  var RX_NUM = /^(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?\b/;
  var RX_ISO = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/;
  var RX_TXT = new RegExp('^(\\d{1,2})[\\s\\-\\/.]?' + MONRX + '\\.?(?:[\\s\\-\\/.,]+(\\d{2,4}))?\\b', 'i');
  var RX_TXT2 = new RegExp('^' + MONRX + '\\.?\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?\\b', 'i');

  /* Returns {d, m, y|null, raw:[a,b], len} for a date at the start of s. */
  function dateAt(s) {
    var m;
    if ((m = RX_ISO.exec(s))) return { y: +m[1], m: +m[2], d: +m[3], len: m[0].length, iso: true };
    if ((m = RX_TXT.exec(s))) return { d: +m[1], m: MON[m[2].slice(0, 3).toLowerCase()], y: m[3] ? yr(m[3]) : null, len: m[0].length };
    if ((m = RX_TXT2.exec(s))) return { d: +m[2], m: MON[m[1].slice(0, 3).toLowerCase()], y: m[3] ? yr(m[3]) : null, len: m[0].length };
    if ((m = RX_NUM.exec(s))) {
      if (!m[3] && /^\d{1,2}[.]\d{1,2}$/.test(m[0])) return null; /* "12.50" is an amount, not a date */
      return { a: +m[1], b: +m[2], y: m[3] ? yr(m[3]) : null, len: m[0].length, numeric: true };
    }
    return null;
  }
  function yr(s) { var n = +s; return n < 100 ? 2000 + n : n; }

  var RX_AMT = /^(-|\()?\s*(?:RM|MYR|USD|SGD|\$|€|£)?\s*(-)?(\d{1,3}(?:[,\s]\d{3})*|\d+)([.,]\d{2})\s*(\))?\s*(CR|DR|Cr|Dr|cr|dr|\+|-|C|D)?$/;
  function amountOf(t) {
    var m = RX_AMT.exec(t.replace(/−/g, '-'));
    if (!m) return null;
    var v = parseFloat(m[3].replace(/[,\s]/g, '') + '.' + m[4].slice(1));
    var sign = 0, mark = (m[6] || '').toUpperCase();
    if (m[1] || m[2] || m[5] || mark === '-' || mark === 'DR' || mark === 'D') sign = -1;
    if (mark === '+' || mark === 'CR' || mark === 'C') sign = 1;
    return { v: v, sign: sign, mark: mark };
  }

  var RX_OPEN = /(opening|beginning|previous|starting)\s+balance|balance\s+(b\/f|brought\s+forward|from\s+previous)|brought\s+forward|baki\s+(awal|dibawa|permulaan)|previous\s+statement\s+balance/i;
  var RX_CLOSE = /(closing|ending|current|new)\s+balance|balance\s+(c\/f|carried\s+forward)|carried\s+forward|baki\s+(akhir|penutup|dibawa\s+ke\s+hadapan)|statement\s+balance/i;
  var RX_SKIP = /^(total|jumlah|sub\s?total|grand\s+total|baki|balance\b|page\s+\d|ms\s+\d|halaman)|total\s+(debit|credit|withdrawal|deposit)s?/i;
  var RX_HEAD_OUT = /^(debit|debits|withdrawals?|money\s+out|paid\s+out|keluar|pengeluaran|amount\s+dr|dr|charges?)$/i;
  var RX_HEAD_IN = /^(credit|credits|deposits?|money\s+in|paid\s+in|masuk|simpanan|amount\s+cr|cr|payments?\s*(&|and)?\s*credits?)$/i;
  var RX_HEAD_BAL = /^(balance|baki|running\s+balance|statement\s+balance)(\s*\(.*\))?$/i;

  /* ---- 3. lines -> transactions ---- */
  function parse(lines) {
    var all = lines.map(function (l) { return l.text; }).join('\n');
    var isCard = /credit\s+card|kad\s+kredit|minimum\s+payment|bayaran\s+minimum|card\s+number|nombor\s+kad|credit\s+limit/i.test(all);

    /* date order: DMY unless a numeric date proves MDY */
    var dmy = true, sawA = false, sawB = false;
    lines.forEach(function (l) { var d = l.cells[0] && dateAt(l.cells[0].t); if (d && d.numeric) { if (d.a > 12) sawA = true; if (d.b > 12) sawB = true; } });
    if (sawB && !sawA) dmy = false;

    /* the latest full date anywhere anchors dates printed without a year */
    var anchor = null;
    lines.forEach(function (l) {
      var re = /(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2}|\d{1,2}[\s\-]?[A-Za-z]{3,9}\.?[\s\-,]+\d{4})/g, m;
      while ((m = re.exec(l.text))) { var d = toISO(dateAt(m[1]), dmy, null); if (d && (!anchor || d > anchor)) anchor = d; }
    });
    if (!anchor || anchor > ds(new Date(Date.now() + 864e5 * 40))) anchor = ds(new Date());

    var head = null, rows = [], open = null, close = null, last = null, cont = 0, seed = null;
    lines.forEach(function (l) {
      var cells = l.cells;
      if (!cells.length) return;
      /* column headers (may repeat on every page) */
      var hOut = cells.filter(function (c) { return RX_HEAD_OUT.test(c.t); }), hIn = cells.filter(function (c) { return RX_HEAD_IN.test(c.t); }), hBal = cells.filter(function (c) { return RX_HEAD_BAL.test(c.t); });
      if ((hOut.length && hIn.length) || (hBal.length && (hOut.length || hIn.length) && cells.length >= 3)) {
        head = { out: hOut[0] ? hOut[0].xc : null, inn: hIn[0] ? hIn[0].xc : null, bal: hBal.length ? hBal[hBal.length - 1].xc : null, amt: null };
        var hAmt = cells.filter(function (c) { return /^amount(\s*\(.*\))?$/i.test(c.t); }); if (hAmt[0]) head.amt = hAmt[0].xc;
        last = null; return;
      }
      var amts = [];
      cells.forEach(function (c) { var a = amountOf(c.t); if (a) { a.xc = c.xc; a.x1 = c.x1; amts.push(a); } });
      var d0 = dateAt(cells[0].t);
      var isOpen = RX_OPEN.test(l.text), isClose = RX_CLOSE.test(l.text);
      if ((isOpen || isClose) && amts.length) {
        var ba = amts[amts.length - 1], bv = ba.v * (ba.sign < 0 ? -1 : 1);
        if (isOpen && open == null) open = bv;
        if (isClose) close = bv;
        if (isOpen && !rows.length) seed = bv;
        last = null; return;
      }
      if (!d0) {
        /* continuation of the previous description */
        if (last && cont < 3 && !amts.length && !RX_SKIP.test(l.text) && l.page === last.page && last.y - l.y < 40 && cells[0].x0 >= last.descX - 6) {
          last.desc += ' ' + cells.map(function (c) { return c.t; }).join(' ');
          last.y = l.y; cont++;
        } else if (amts.length || cells.length > 2) last = null;
        return;
      }
      if (!amts.length) { last = null; return; }
      /* strip leading dates (transaction + posting date) from the description */
      var descCells = [], amtSet = amts.map(function (a) { return a.xc; });
      var first = cells[0].t.slice(d0.len).trim();
      cells.forEach(function (c, i) {
        if (amtSet.indexOf(c.xc) >= 0) return;
        var t = i === 0 ? first : c.t;
        if (i <= 2) { var dd = dateAt(t); while (dd && dd.len) { t = t.slice(dd.len).trim(); dd = t ? dateAt(t) : null; } }
        if (t) descCells.push({ t: t, x0: c.x0 });
      });
      var desc = descCells.map(function (c) { return c.t; }).join(' ').trim();
      if (RX_SKIP.test(desc) || RX_OPEN.test(desc) || RX_CLOSE.test(desc)) { last = null; return; }
      var date = toISO(d0, dmy, anchor);
      if (!date) { last = null; return; }

      /* which number is the transaction amount, which is the balance */
      var amt = null, bal = null, dir = null, why = '';
      if (head && (head.out != null || head.inn != null || head.bal != null)) {
        amts.forEach(function (a) {
          var opts = [];
          if (head.out != null) opts.push(['out', head.out]);
          if (head.inn != null) opts.push(['in', head.inn]);
          if (head.amt != null) opts.push(['amt', head.amt]);
          if (head.bal != null) opts.push(['bal', head.bal]);
          opts.sort(function (p, q) { return Math.abs(p[1] - a.xc) - Math.abs(q[1] - a.xc); });
          var k = opts[0][0];
          if (k === 'bal') bal = a; else if (!amt) { amt = a; if (k === 'out') { dir = 'out'; why = 'column'; } if (k === 'in') { dir = 'in'; why = 'column'; } }
        });
      }
      if (!amt) { amt = amts[0]; if (amts.length > 1 && !bal) bal = amts[amts.length - 1]; }
      if (amt === bal) bal = null;
      if (amt.sign) {
        /* CR = money in. On a card statement a bare minus or brackets mark a payment/refund (in). */
        dir = amt.sign > 0 ? 'in' : (isCard && amt.mark !== 'DR' && amt.mark !== 'D' ? 'in' : 'out');
        why = 'marker';
      }
      var balV = bal ? bal.v * (bal.sign < 0 ? -1 : 1) : null;
      var row = { date: date, desc: desc, amount: amt.v, dir: dir, why: why, balance: balV, page: l.page, y: l.y, descX: descCells[0] ? descCells[0].x0 : cells[0].x0 };
      rows.push(row); last = row; cont = 0;
    });

    /* running balance: the most reliable signal when the statement prints one */
    var prev = seed;
    rows.forEach(function (r) {
      if (r.balance != null && prev != null && r.why !== 'marker') {
        var up = Math.abs(prev + r.amount - r.balance) < 0.015, dn = Math.abs(prev - r.amount - r.balance) < 0.015;
        if (up !== dn) { r.dir = (up !== isCard) ? 'in' : 'out'; r.why = 'balance'; }
      }
      if (r.balance != null) prev = r.balance;
    });
    rows.forEach(function (r) {
      if (r.dir) return;
      if (isCard) {
        /* on a card statement an unmarked amount is a purchase; payments are normally marked CR */
        var pay = /\b(payment|bayaran|thank\s+you|terima\s+kasih|refund|reversal|cashback)\b/i.test(r.desc);
        r.dir = pay ? 'in' : 'out'; r.why = pay ? 'guess' : 'card';
      } else { r.dir = guessIn(r.desc) ? 'in' : 'out'; r.why = 'guess'; }
    });
    rows.forEach(function (r) { r.desc = clean(r.desc) || 'Bank transaction'; });
    var dates = rows.map(function (r) { return r.date; }).sort();
    return { rows: rows, open: open, close: close, isCard: isCard, from: dates[0], to: dates[dates.length - 1], textLines: lines.length };
  }

  function toISO(d, dmy, anchor) {
    if (!d) return null;
    var day, mon, y = d.y;
    if (d.numeric) { day = dmy ? d.a : d.b; mon = dmy ? d.b : d.a; } else { day = d.d; mon = d.m; }
    if (!(mon >= 1 && mon <= 12 && day >= 1 && day <= 31)) return null;
    if (!y) {
      if (!anchor) return null;
      y = +anchor.slice(0, 4);
      if (pad(mon) + '-' + pad(day) > anchor.slice(5)) y--; /* e.g. a Dec row on a Jan statement */
    }
    var dt = new Date(y, mon - 1, day);
    if (dt.getMonth() !== mon - 1) return null;
    return ds(dt);
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ds(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  function clean(s) {
    s = s.replace(/\s+/g, ' ').replace(/\*+/g, ' ').trim();
    s = s.replace(/\b\d{10,}\b/g, '').replace(/\s{2,}/g, ' ').trim(); /* long reference numbers */
    /* banks print descriptions in capitals; make them readable but keep short codes (TNB, IBG, SDN) */
    var letters = s.replace(/[^A-Za-z]/g, '');
    if (letters.length > 3 && letters === letters.toUpperCase()) {
      var small = { TO: 'to', OF: 'of', AND: 'and', THE: 'the', FOR: 'for', AT: 'at', IN: 'in', ON: 'on', BY: 'by', FR: 'from', FROM: 'from' };
      s = s.split(' ').map(function (w, i) {
        if (i && small[w]) return small[w];
        if (/\d/.test(w) || /^(IBG|ATM|POS|EFT|SST|GST|IBFT|MEPS|CDM|ASB|EPF|AIA|TGV|MBO)$/.test(w) || /^[^a-z]{1,4}$/.test(w) && !/[AEIOUY]/.test(w)) return w; /* codes: TNB, IBG, FPX, P1234 */
        return w.charAt(0) + w.slice(1).toLowerCase();
      }).join(' ');
    }
    return s.length > 60 ? s.slice(0, 59) + '…' : s;
  }

  var IN_WORDS = /\b(salary|gaji|payroll|dividend|dividen|interest|hibah|profit\s+paid|refund|cashback|cash\s+back|rebate|deposit|cash\s+dep|credit\s+transfer|inward|received|terima|reversal|bonus|incentive|claim|tuntutan)\b/i;
  function guessIn(desc) { return IN_WORDS.test(desc); }

  /* category keywords (Malaysian merchants first, then common international ones) */
  var CAT_RULES = [
    ['salary', /\b(salary|gaji|payroll|elaun|allowance|bonus)\b/i, 'in'],
    ['invest', /\b(dividend|dividen|interest|hibah|profit\s+paid|asnb|asb|unit\s+trust|epf|kwsp)\b/i, 'in'],
    ['other_in', /\b(refund|cashback|cash\s+back|rebate|reversal)\b/i, 'in'],
    ['business', /\b(jualan|sales\s+proceeds|customer|client|invoice|inv\s*\d|grab\s+driver|rider\s+payout|seller\s+(payout|wallet)|shopee\s+seller|lazada\s+seller|tiktok\s+shop|commission\s+received)\b/i, 'in'],
    ['gift_in', /\b(duit\s+raya|ang\s*pau|angpau|hadiah|gift)\b/i, 'in'],
    ['cash', /\b(atm|cash\s+(withdrawal|wdl|wd)|pengeluaran\s+tunai|withdrawal\s+atm|mepscash|meps\s+cash|cdm\s+withdrawal)\b/i],
    ['fees', /\b(service\s+charge|svc\s+chg|stamp\s+duty|duti\s+setem|annual\s+fee|late\s+(payment\s+)?(charge|fee)|finance\s+charge|bank\s+charge|caj\s+(perkhidmatan|bank)|ibg\s+(charge|fee)|card\s+fee|commission\s+charge|sms\s+fee|cheque\s+book)\b/i],
    ['housing', /\b(housing\s+loan|home\s+loan|mortgage|pinjaman\s+perumahan)\b/i],
    ['loans', /\b(loan|pinjaman|financing|hire\s+purchase|aeon\s+credit|credit\s+card\s+(payment|bill)|card\s+payment|bayaran\s+kad|car\s+instal+ment|ansuran|instalment|ezypay|easy\s+payment|atome|grab\s*paylater|spaylater|shopee\s+paylater)\b/i],
    ['food', /\b(grab\s*food|foodpanda|shopee\s*food|mcd|mcdonald|kfc|starbucks|tealive|zus|kopi|coffee|cafe|caf[eé]|restoran|restaurant|mamak|nasi|sushi|pizza|domino|burger|bakery|secret\s+recipe|chatime|baskin|subway|texas|marrybrown|oldtown|food|makan|tesco|lotus'?s?|aeon|giant|mydin|jaya\s+grocer|village\s+grocer|99\s*speed\s*mart|speedmart|kk\s*mart|7[\s-]?eleven|family\s*mart|mercato|econsave|nsk|hero\s+market|grocer|supermarket|pasar)\b/i],
    ['transport', /\b(grab(?!\s*(food|mart|pay))|petronas|shell|petron|caltex|bhpetrol|bhp|setel|touch\s*n\s*go|tng|plus\s+malaysia|toll|tol|parking|parkir|rapid|mrt|lrt|ktm|uber|bolt|indriver|smart\s*tag|jpj|puspakom|car\s+wash|tayar|tyre)\b/i],
    ['bills', /\b(tnb|tenaga|syabas|air\s+selangor|indah\s+water|iwk|unifi|telekom|maxis|celcom|digi|u\s*mobile|umobile|yes\s+4g|astro|time\s+dotcom|tm\s+net|insurance|insurans|takaful|prudential|great\s+eastern|aia|allianz|etiqa|cukai|assessment|quit\s+rent|jompay|bill|bil)\b/i],
    ['shopping', /\b(shopee(?!\s*food)|lazada|zalora|uniqlo|h&m|ikea|mr\s*diy|daiso|parkson|aeon\s+mall|padini|amazon|apple\.com|taobao|temu|shein|decathlon|harvey\s+norman|senheng|courts)\b/i],
    ['health', /\b(klinik|clinic|hospital|hosp|pharmacy|farmasi|guardian|caring|alpro|big\s+pharmacy|watsons|dental|pergigian|optical|specsavers|gym|fitness|anytime\s+fitness)\b/i],
    ['fun', /\b(netflix|spotify|disney|youtube|steam|playstation|xbox|nintendo|cinema|gsc|tgv|mbo|dadi|viu|iqiyi|apple\s+music|karaoke|bowling)\b/i],
    ['travel', /\b(airasia|air\s*asia|malaysia\s+airlines|mas\b|firefly|batik|agoda|booking\.com|traveloka|trip\.com|expedia|hotel|resort|airbnb|klook|ets|kliaekspres|klia)\b/i],
    ['education', /\b(school|sekolah|tuition|tuisyen|university|universiti|college|kolej|udemy|coursera|ptptn|yuran|fees|books|mph|popular|kinokuniya)\b/i],
    ['housing', /\b(rent|sewa|rental|mortgage|housing\s+loan|pinjaman\s+perumahan|maintenance\s+fee|management\s+fee|jmb|mc\s+fee|property)\b/i],
    ['personal', /\b(salon|barber|gunting|spa|beauty|sephora|nail)\b/i],
    ['gifts', /\b(zakat|donation|derma|sadaqah|sedekah|masjid|mosque|charity|amal|wakaf|infaq|gift)\b/i],
    /* second pass: wider Malaysian merchant and bill words */
    ['food', /\b(warung|kedai\s+makan|gerai|bakeri|kitchen|grill|steamboat|dim\s*sum|nasi\s+kandar|roti|mee|ayam|kopitiam|gong\s*cha|llaollao|boost\s+juice|sushi\s+king|pizza\s+hut|a&w|ramly|food\s*court|hawker|deliveroo|grab\s*mart|pandamart|mart|grocery|groceries|fruits?|sayur|pasaraya|hypermarket|lulu|cold\s+storage|segi\s+fresh|the\s+store|pacific|billion)\b/i],
    ['transport', /\b(petrol|fuel|minyak|parking|taxi|teksi|rapidkl|myrapid|tngo|car\s+service|workshop|bengkel|service\s+cent(er|re)|road\s+tax|cukai\s+jalan|summon|saman|e-?hailing|airasia\s+ride|maxim)\b/i],
    ['bills', /\b(hotlink|xpax|yoodo|redone|tune\s*talk|streamyx|broadband|internet|postpaid|prepaid|telco|elektrik|electric|water\s+bill|ranhill|air\s+(kelantan|johor|perak|kedah|melaka|pahang|selangor)|saj|cukai\s+pintu|cukai\s+tanah|dbkl|mbpj|mbsa|mpaj|mbjb|majlis\s+bandaraya|majlis\s+perbandaran|takaful|insurance)\b/i],
    ['shopping', /\b(eco\s*shop|ecoshop|kaison|mr\.?\s*diy|uniqlo|padini|brands\s+outlet|sports\s+direct|al-?ikhsan|nike|adidas|zara|cotton\s+on|tiktok\s+shop|shein|temu|lazada|shopee)\b/i],
    ['fun', /\b(google\s*play|play\s*store|app\s*store|apple\.com|itunes|icloud|astro\s+go|unifi\s+tv|games?|gaming|razer|garena|mobile\s+legends|cinema|wayang|concert|tickets?|tiket)\b/i],
    ['personal', /\b(barber|hair|salon|spa|massage|urut|cosmetics?|skincare|perfume)\b/i],
    ['gifts', /\b(tabung|sumbangan|kenduri|duit\s+raya|ang\s*pau|angpau|hadiah)\b/i],
    ['travel', /\b(flights?|airlines?|hotel|homestay|chalet|travel|tours?|ferry|feri|easybook|redbus|busonlineticket|bas\s+ekspres)\b/i],
    ['health', /\b(doktor|doctor|medical|perubatan|ubat|medicine|physio|optometrist|vitamin|aa\s+pharmacy)\b/i],
    ['education', /\b(tadika|taska|nursery|kindergarten|kelas|course|kursus|exam|peperiksaan|uniform|stationery|alat\s+tulis)\b/i]
  ];
  function guessCategory(desc, dir) {
    for (var i = 0; i < CAT_RULES.length; i++) {
      var r = CAT_RULES[i];
      if (r[2] && dir !== 'in') continue;
      if (!r[2] && dir === 'in') continue;
      if (r[1].test(desc)) return r[0];
    }
    return dir === 'in' ? 'other_in' : 'other';
  }

  window.Statement = { read: read, parse: parse, guessCategory: guessCategory, _dateAt: dateAt, _amountOf: amountOf };
})();
