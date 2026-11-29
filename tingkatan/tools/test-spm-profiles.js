#!/usr/bin/env node
// Synthetic regression for the SPM lists. Does not connect to the network or touch real storage.
const fs = require('node:fs'), path = require('node:path');
const run = async (source)=>{
 const key='spm/sj/k1', other='spm/sj/k2';
 const row=(k,u,p,s)=>({k,u,p,s,n:40,t:1});
 const seed={read:{},cur:'Learner B',best:{[key]:90,[other]:95},bestU:{"Learner A":{[key]:90,[other]:95},"Learner B":{[key]:60}},hist:[row(key,'Learner A',90,36),row(key,'Learner B',60,24),row(other,null,95,38)]};
 source=source.replace(/var PROFILES = \[[\s\S]*?\];/, 'var PROFILES = ' + JSON.stringify([ {id:"learner-a",name:"Learner A"}, {id:"learner-b",name:"Learner B"}, {id:"learner-c",name:"Learner C"} ]) + ';');
 let fail=0;
 const asserts=[];
 const check=(name,yes)=>{asserts.push({name,pass:!!yes});if(!yes)fail++};
 async function launch(hash,cur=seed.cur,overrides={}){
   let saved=JSON.stringify({...seed,cur,...overrides});
   let count=0;
   const root={innerHTML:'',querySelectorAll(){return []}};
   const handlers={};
   const windows={scrollTo(){},addEventListener(){}};
   const loc={hash};
   const document={getElementById(id){if(id==='app')return root; if(id==='installBtn'||root.innerHTML.includes('id="'+id+'"'))return {addEventListener(t,f){handlers[id+':'+t]=f;}};return null;}, createElement(){return {}},head:{appendChild(s){
     if(s.src==='data/index.js') windows.GT.setIndex({4:[{id:'sj',v:'1'}],5:[{id:'sj',v:'1'}]});
     else windows.GT.add(Number(s.src.match(/\/t(\d)\//)[1]),'sj',[['Bab',[],Array(40).fill(null)]]);
     s.onload();
   }}};
   new Function('window','document','localStorage','location','navigator',source)(windows,document,{getItem(k){return k==='genius-tingkatan:v1'?saved:null;},setItem(k,v){saved=v;count++;}},loc,{});
   const fl=()=>new Promise(r=>setTimeout(r,0)); await fl();
   return {get html(){return root.innerHTML;},get writes(){return count;},get saved(){return JSON.parse(saved);},async select(value){const fn=handlers['spmProfile:change'];if(!fn)return;fn({target:{value}});await fl();}};
 }
 const b=await launch('#/spm/sj');
 check('selected mark only, never shared best',/score-tag">60%/.test(b.html)&&!/[89][05]%/.test(b.html));
 check('recent attempts show selected profile only',/24\/40/.test(b.html)&&!/36\/40|38\/40/.test(b.html));
 check('page shows selected profile',/<option value="learner-b" selected>/.test(b.html));
 check('page load does not write saved data',b.writes===0);
 await b.select('learner-a');
 check('switch shows first profile scores and only its attempts',/score-tag">90%/.test(b.html)&&/36\/40/.test(b.html)&&!/24\/40|38\/40/.test(b.html));
 check('switch only updates selected profile',b.saved.cur==='Learner A'&&JSON.stringify(b.saved.hist)===JSON.stringify(seed.hist)&&JSON.stringify(b.saved.bestU)===JSON.stringify(seed.bestU)&&JSON.stringify(b.saved.best)===JSON.stringify(seed.best));
 const overview=await launch('#/spm');
 check('overview shows selected completion and best',/1\/5 kertas dijawab · terbaik 60%/.test(overview.html)&&!/terbaik 95%/.test(overview.html));
 const empty=await launch('#/spm/sj','Learner C');
 check('new learner sees no scores',!/score-tag|Percubaan terkini/.test(empty.html)&&/Belum/.test(empty.html));
 const none=await launch('#/spm/sj',null);
 check('no learner selected does not show shared or legacy marks',!/score-tag|Percubaan terkini/.test(none.html));
 const reset=await launch('#/spm/sj','Learner A',{bestU:{"Learner B":seed.bestU["Learner B"]},hist:seed.hist.slice(1)});
 check('removed learner results do not reappear from shared cache',!/score-tag|Percubaan terkini/.test(reset.html));
 check('paper routes remain available',/#\/spm\/sj\/k5/.test(b.html));
 return {fail,asserts};
};
run(fs.readFileSync(process.argv[2] || path.join(__dirname, '../app.js'), 'utf8')).then(({fail,asserts}) => {
  for (const {name,pass} of asserts) console.log((pass ? 'PASS ' : 'FAIL ') + name);
  if (fail) process.exitCode = 1;
}).catch(err => { console.error(err); process.exitCode = 1; });
