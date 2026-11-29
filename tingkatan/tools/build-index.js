#!/usr/bin/env node
/* Jana data/index.js dan data/files.js daripada data/t{1..5}/*.js, serta semak format data.
 * Jalankan: node tools/build-index.js */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), dataDir = path.join(root, 'data');
const ORDER = ['bm','bi','mt','sn','sj','gg','pi','pm','fz','km','bio','mtt','pp','ek','pn','sk','rbt','ask','psv','pjk','mz','ba','ti','pqs','psi','kmk','ss','gkt','rc','pt','srt'];
const index = {}, files = [];
let nviz = 0;
const W = {}; new Function('window', fs.readFileSync(path.join(root, 'viz.js'), 'utf8'))(W);
const FIGS = W.GTViz.figs;
let problems = 0, tot = { s: 0, c: 0, q: 0, k: 0 };
function bad(msg) { problems++; console.error('MASALAH:', msg); }
for (let f = 1; f <= 5; f++) {
  const dir = path.join(dataDir, 't' + f);
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => n.endsWith('.js')) : [];
  const list = [];
  for (const n of names) {
    const src = fs.readFileSync(path.join(dir, n), 'utf8');
    let got = null;
    const VIZ = ['table','bar','pie','line','plot','flow','cycle','timeline','venn','atom','tri','icons','box','numline','boxplot','fig'];
    try { new Function('GT', src)({
      add: (ff, sid, chs) => { got = { ff, sid, chs }; },
      more: (ff, sid, x) => {
        if (!got) return bad(`t${f}/${n}: GT.more sebelum GT.add`);
        for (const k of Object.keys(x)) {
          if (k === 'add') x.add.forEach(c => got.chs.push(c));
          else if (k === 'q') Object.keys(x.q).forEach(i => { if (!got.chs[+i]) bad(`t${f}/${n}: GT.more q bab ${i} tiada`); else got.chs[+i][2] = (got.chs[+i][2] || []).concat(x.q[i]); });
          else if (!got.chs[+k]) bad(`t${f}/${n}: GT.more bab ${k} tiada`);
          else got.chs[+k][1] = got.chs[+k][1].concat(x[k]);
        }
      } }); } catch (e) { bad(`t${f}/${n}: ${e.message}`); continue; }
    const sid = n.replace(/\.js$/, '');
    if (!got || got.ff !== f || got.sid !== sid) { bad(`t${f}/${n}: GT.add mesti (${f}, '${sid}', ...)`); continue; }
    let q = 0, k = 0; const seenQ = new Set();
    got.chs.forEach(c => (c[2] || []).forEach(x => { const key = x[0] + '|' + x[1][0]; if (seenQ.has(key)) bad(`t${f}/${sid}: soalan berulang: ${x[0]}`); seenQ.add(key); }));
    got.chs.forEach(c => c[1].forEach(nt => { if (typeof nt === 'object') nviz++; }));
    got.chs.forEach((c, i) => {
      if (typeof c[0] !== 'string' || !Array.isArray(c[1]) || c[1].length < 4) bad(`t${f}/${sid} bab ${i + 1}: nota kurang`);
      c[1].forEach(nt => { if (typeof nt === 'object' && !VIZ.includes(nt.d)) bad(`t${f}/${sid} bab ${i + 1}: rajah tidak dikenali ${nt.d}`); else if (typeof nt === 'object' && nt.d === 'fig' && !FIGS.includes(nt.n)) bad(`t${f}/${sid} bab ${i + 1}: gambar tidak dikenali ${nt.n}`); else if (typeof nt !== 'string' && typeof nt !== 'object') bad(`t${f}/${sid}: nota rosak`); });
      if ((c[2] || []).length < 4) bad(`t${f}/${sid} bab ${i + 1}: soalan kurang daripada 4`);
      (c[2] || []).forEach(x => {
        q++; if (x[3]) k++;
        if (typeof x[0] !== 'string' || !Array.isArray(x[1]) || x[1].length !== 4 || new Set(x[1]).size !== 4) bad(`t${f}/${sid} bab ${i + 1}: soalan rosak: ${x[0]}`);
      });
    });
    if (got.chs.length + 2 < 6) bad(`t${f}/${sid}: kurang daripada 6 ujian`);
    const v = crypto.createHash('sha1').update(src).digest('hex').slice(0, 8);
    list.push({ id: sid, ch: got.chs.map(c => c[0].replace(/\*\*/g, '')), q, k, v });
    files.push(`data/t${f}/${sid}.js?v=${v}`);
    tot.s++; tot.c += got.chs.length; tot.q += q; tot.k += k;
  }
  list.sort((a, b) => (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99));
  index[f] = list;
  console.log(`T${f}: ${list.length} subjek, ${list.reduce((a, s) => a + s.ch.length, 0)} bab, ${list.reduce((a, s) => a + s.q, 0)} soalan, ${list.reduce((a, s) => a + s.k, 0)} KBAT`);
}
fs.writeFileSync(path.join(dataDir, 'index.js'), '/* Dijana oleh tools/build-index.js — jangan sunting */\nGT.setIndex(' + JSON.stringify(index) + ');\n');
const ver = crypto.createHash('sha1').update(files.join('|') + fs.readFileSync(path.join(root, 'app.js')) + fs.readFileSync(path.join(root, 'viz.js')) + fs.readFileSync(path.join(root, 'app.css'))).digest('hex').slice(0, 8);
fs.writeFileSync(path.join(dataDir, 'files.js'), '/* Dijana oleh tools/build-index.js — jangan sunting */\nself.GT_VERSION = ' + JSON.stringify(ver) + ';\nself.GT_FILES = ' + JSON.stringify(files) + ';\n');
console.log('RAJAH/JADUAL/CARTA:', nviz);
console.log('JUMLAH', tot, problems ? `— ${problems} masalah` : '— OK');
process.exit(problems ? 1 : 0);
