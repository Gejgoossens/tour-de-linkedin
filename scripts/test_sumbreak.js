/* Controleert de Sumbreak-regels, de oplosser en de generator: node scripts/test_sumbreak.js [aantal]
   1. De echte LinkedIn-puzzels: de gepubliceerde oplossing moet met onze regels op één getal eindigen,
      en onze oplosser en hints moeten ze ook oplossen.
   2. De snelle oplosser (die alleen het kleinste getal laat samengaan) tegen een oplosser die elke zet
      probeert, op elke stand langs willekeurige partijen.
   3. Elke gegenereerde puzzel: oplosbaar, in LinkedIn-stijl (jokers niet naast elkaar, enen, machten
      van 2) en passend bij zijn weekdag. */
const S = require("../site/sumbreak-logica.js");

/* oplossingen zoals awa.games ze publiceerde, als [van, naar] per zet */
const ANTWOORD = {1:[[0,1],[1,4],[3,6],[4,7],[6,7],[7,8],[8,5],[2,5]], 2:[[0,1],[3,6],[1,2],[6,7],[2,5],[7,8],[8,5],[4,5]], 3:[[0,1],[5,2],[2,1],[1,4],[8,7],[4,7],[6,7]], 4:[[0,1],[1,2],[2,5],[5,4],[6,3],[3,4],[4,7],[7,8]], 5:[[0,4],[1,2],[10,6],[2,6],[4,8],[6,5],[8,12],[5,9],[12,13],[9,13],[13,14],[14,15],[15,11],[11,7],[3,7]], 6:[[2,1],[6,7],[0,1],[3,7],[8,12],[1,5],[7,11],[12,13],[14,15],[4,5],[13,9],[15,11],[5,9],[11,10],[9,10]], 7:[[4,1],[1,0],[2,5],[0,3],[5,8],[3,6],[8,7],[6,7]], 8:[[0,4],[3,2],[5,6],[4,8],[2,6],[8,9],[12,13],[6,10],[13,9],[7,11],[9,10],[10,11],[11,15]], 9:[[0,1],[2,5],[1,4],[5,8],[3,4],[8,7],[4,7],[6,7]], 10:[[0,3],[6,7],[3,4],[7,8],[4,5],[8,5],[5,2],[1,2]], 11:[[4,0],[2,1],[6,7],[0,1],[3,7],[1,5],[7,11],[5,9],[11,10],[9,10],[15,14],[10,14],[14,13],[13,12],[8,12]], 12:[[0,1],[2,6],[11,10],[7,6],[1,5],[6,10],[5,4],[10,14],[4,8],[15,14],[8,9],[14,13],[9,13]], 13:[[8,4],[12,13],[0,1],[4,5],[13,14],[1,2],[9,5],[3,2],[5,6],[15,14],[2,6],[14,10],[6,10],[10,11],[7,11]], 14:[[2,1],[0,3],[7,4],[1,4],[6,3],[3,4],[8,5],[4,5]], 15:[[8,4],[7,11],[9,10],[4,5],[11,10],[13,14],[5,1],[14,10],[1,2],[10,6],[2,6]], 16:[[2,1],[0,3],[1,4],[3,6],[4,5],[5,8],[6,7],[7,8]], 17:[[3,0],[0,1],[2,5],[1,4],[5,8],[4,7],[7,8]], 18:[[0,1],[3,2],[11,7],[2,1],[7,6],[12,13],[15,14],[1,5],[6,10],[13,14],[5,4],[14,10],[4,8],[10,9],[8,9]], 19:[[1,5],[8,4],[4,5],[2,6],[5,9],[6,7],[9,10],[7,11],[10,11],[11,15],[15,14],[13,14]]};

function volledig(p, st, memo){
  const k = st.join(",");
  if(memo.has(k)) return memo.get(k);
  const uit = S.cellen(st).length <= 1 ? S.gewonnen(st) : S.zetten(p, st).some(m => volledig(p, S.doe(st, m), memo));
  memo.set(k, uit);
  return uit;
}
let fout = 0, vergeleken = 0;
const meld = t => { console.log(t); fout++; };
function volgHints(p, naam){
  let st = p.start, stappen = 0;
  for(;;){
    const h = S.stap(p, st);
    if(!h) break;
    if(h.type === "vast"){ meld(`${naam}: hint loopt vast na ${stappen} zetten`); return; }
    if(!S.kanZet(st, h.zet[0], h.zet[1], p) || !S.beschrijf(p, st, h)){ meld(`${naam}: ongeldige hint`); return; }
    st = S.doe(st, h.zet); stappen++;
  }
  if(!S.gewonnen(st)) meld(`${naam}: hints eindigen niet op één getal`);
}
function vergelijk(p, naam, rnd, keer){
  const memo = new Map();
  for(let k = 0; k < keer; k++){
    let x = p.start;
    while(S.zetten(p, x).length){
      if(S.oplosbaar(p, x) !== volledig(p, x, memo)){ meld(`${naam}: oplossers verschillen op ${x.join(",")}`); return; }
      vergeleken++;
      const z = S.zetten(p, x); x = S.doe(x, z[Math.floor(rnd() * z.length)]);
    }
  }
}

/* 1. echte puzzels */
for(const e of S.ECHT){
  const p = S.echtePuzzel(e.nr), naam = `Echt #${e.nr}`;
  let st = p.start;
  for(const m of ANTWOORD[e.nr] || []){
    if(!S.kanZet(st, m[0], m[1], p)){ meld(`${naam}: gepubliceerde zet ${m} kan niet volgens onze regels`); break; }
    st = S.doe(st, m);
  }
  if(!S.gewonnen(st)) meld(`${naam}: gepubliceerde oplossing eindigt niet op één getal`);
  if(!S.oplosbaar(p, p.start)) meld(`${naam}: onze oplosser vindt geen oplossing`);
  volgHints(p, naam);
  vergelijk(p, naam, S.rng(e.nr), 30);
}
console.log(`Echte puzzels: ${S.ECHT.length} nagelopen, ${vergeleken} standen vergeleken`);

/* 2 en 3. gegenereerde puzzels */
const AANTAL = +process.argv[2] || 25;
for(let d = 0; d < 7; d++){
  const D = S.DAGEN[d], t0 = Date.now(); let raak = 0, max = 0; const kans = [], jok = [], enen = [], gat = [], eind = [], soort = { geen:0, keer:0, plus:0 };
  vergeleken = 0;
  for(let s = 1; s <= AANTAL; s++){
    const naam = `${D.naam} seed ${s}`, a = Date.now(), p = S.genereerDag(d, S.hash(`test-${d}-${s}`));
    max = Math.max(max, Date.now() - a);
    if(!p){ meld(`${naam}: geen puzzel`); continue; }
    if(p.raak) raak++; else meld(`${naam}: past niet bij de dag (kans ${p.kans})`);
    if(!S.oplosbaar(p, p.start)) meld(`${naam}: niet oplosbaar`);
    if(S.blokkade(p, p.start)) meld(`${naam}: begint al vast`);
    const jk = p.start.filter(S.isJoker), leeg = p.start.filter(v => !v).length, een = p.start.filter(v => v === 1).length;
    if(jk.length < D.jokers[0] || jk.length > D.jokers[1]) meld(`${naam}: ${jk.length} jokers`);
    if(leeg < D.gaten[0] || leeg > D.gaten[1]) meld(`${naam}: ${leeg} lege vakjes`);
    if(een < 2 || een > 6) meld(`${naam}: ${een} enen (LinkedIn: 2 tot 6)`);
    if(jk.some(v => v < -1000) && jk.some(v => v > -1000)) meld(`${naam}: twee soorten jokers door elkaar`);
    for(let i = 0; i < p.start.length; i++){
      const v = p.start[i];
      if(S.isJoker(v) && S.buren(p, i).some(j => S.isJoker(p.start[j]))) meld(`${naam}: jokers naast elkaar`);
      if(S.isGetal(v) && (v & (v - 1)) && !p.start.some(w => w < -1000)) meld(`${naam}: ${v} is geen macht van 2, en er is geen +-joker`);
      if(S.isGetal(v) && v % 2 && v > 7) meld(`${naam}: oneven getal ${v} (LinkedIn heeft alleen kleine: 3, 5)`);
    }
    volgHints(p, naam);
    if(s <= 6) vergelijk(p, naam, S.rng(s), 8);
    kans.push(+p.kans.toFixed(3)); jok.push(p.start.filter(S.isJoker).length); soort[p.start.some(v => v < -1000) ? 'plus' : p.start.some(S.isJoker) ? 'keer' : 'geen']++; { let x = p.start; for(;;){ const h = S.stap(p, x); if(!h || h.type === 'vast') break; x = S.doe(x, h.zet); } eind.push(x.find(v => v)); } enen.push(p.start.filter(v => v === 1).length); gat.push(p.start.filter(v => !v).length);
  }
  const bereik = a => { a.sort((x, y) => x - y); return `${a[0]}-${a[a.length - 1]}`; };
  console.log(`${D.naam.padEnd(9)} raak ${raak}/${AANTAL}  jokers ${bereik(jok)}  enen ${bereik(enen)}  leeg ${bereik(gat)}  eind ${bereik(eind)}  soort ×${soort.keer}/+${soort.plus}  kans ${bereik(kans)}  ${vergeleken} standen vergeleken  ${Date.now() - t0} ms, traagste ${max} ms`);
}
process.exit(fout ? 1 : 0);
