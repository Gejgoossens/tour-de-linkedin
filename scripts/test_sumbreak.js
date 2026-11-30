/* Controleert de Sumbreak-generator en de oplosser: node scripts/test_sumbreak.js [aantal]
   Elke puzzel moet oplosbaar zijn en bij zijn weekdag passen. De snelle oplosser (die alleen de kleinste
   tegels koppelt) wordt op kleine borden vergeleken met een oplosser die elke zet probeert, en door de
   hints te volgen moet je altijd op één tegel uitkomen. */
const S = require("../site/sumbreak-logica.js");

function volledig(p, st, memo = new Map()){
  const k = st.join(",");
  if(memo.has(k)) return memo.get(k);
  const uit = S.tegels(st).length === 1 || S.zetten(p, st).some(m => volledig(p, S.doe(st, m), memo));
  memo.set(k, uit);
  return uit;
}

const AANTAL = +process.argv[2] || 30;
let fout = 0;
const meld = t => { console.log(t); fout++; };
for(let d = 0; d < 7; d++){
  const D = S.DAGEN[d], t0 = Date.now(); let raak = 0, max = 0, vergeleken = 0; const kans = [], tel = [];
  for(let s = 1; s <= AANTAL; s++){
    const a = Date.now(), p = S.genereerDag(d, S.hash(`test-${d}-${s}`));
    max = Math.max(max, Date.now() - a);
    if(!p){ meld(`${D.naam} seed ${s}: geen puzzel`); continue; }
    if(p.raak) raak++; else meld(`${D.naam} seed ${s}: past niet bij de dag (kans ${p.kans})`);
    if(p.start.some(v => v === 1)) meld(`${D.naam} seed ${s}: tegel van 1`);
    if(p.start.some((v, i) => !!v !== !!p.vorm[i])) meld(`${D.naam} seed ${s}: vorm niet vol`);
    if(!S.oplosbaar(p, p.start)) meld(`${D.naam} seed ${s}: niet oplosbaar`);
    if(S.blokkade(p, p.start)) meld(`${D.naam} seed ${s}: begint al vast`);
    /* hints volgen tot het einde */
    let st = p.start, stappen = 0;
    for(;;){
      const h = S.stap(p, st);
      if(!h) break;
      if(h.type === "vast"){ meld(`${D.naam} seed ${s}: hint loopt vast na ${stappen} zetten`); break; }
      if(!S.kanZet(st, h.zet[0], h.zet[1], p) || !S.beschrijf(p, st, h)) { meld(`${D.naam} seed ${s}: ongeldige hint`); break; }
      st = S.doe(st, h.zet); stappen++;
    }
    if(S.tegels(st).length !== 1) meld(`${D.naam} seed ${s}: hints eindigen niet op één tegel`);
    /* de snelle oplosser tegen de volledige, op elke stand langs een paar willekeurige partijen */
    if(p.R * p.C <= 12){
      const rnd = S.rng(s);
      for(let k = 0; k < 5; k++){
        let x = p.start;
        while(S.zetten(p, x).length){
          if(S.oplosbaar(p, x) !== volledig(p, x)){ meld(`${D.naam} seed ${s}: oplossers verschillen op ${x.join(",")}`); break; }
          vergeleken++;
          const z = S.zetten(p, x); x = S.doe(x, z[Math.floor(rnd() * z.length)]);
        }
      }
    }
    kans.push(p.kans); tel.push(S.tegels(p.start).length);
  }
  const bereik = a => { a.sort((x, y) => x - y); return `${a[0]}-${a[a.length - 1]}`; };
  console.log(`${D.naam.padEnd(9)} raak ${raak}/${AANTAL}  tegels ${bereik(tel)}  kans ${bereik(kans.map(x => +x.toFixed(3)))}${vergeleken ? `  ${vergeleken} standen vergeleken` : ""}  ${Date.now() - t0} ms, traagste ${max} ms`);
}
process.exit(fout ? 1 : 0);
