/* Controleert Wend: node scripts/test_wend.js [aantal]
   1. De echte LinkedIn-puzzels: de gepubliceerde woordpaden zijn geldig (buren, elke letter precies één keer),
      en steeds de hint volgen (het algoritme van LinkedIn) lost de puzzel op, ook vanaf een fout woord.
   2. Gegenereerde puzzels: bordgrootte, gaten, aantal woorden en lengtes zoals de echte van die weekdag,
      verschillende lengtes, bestaande woorden, symmetrische gaten, en met hints op te lossen. */
const W = require("../site/wend-logica.js");
let fout = 0;
const meld = t => { console.log(t); fout++; };
function volgHints(p, naam, begin){
  let g = begin || [], n = 0;
  while(!W.opgelost(p, g) && n++ < 400){ const h = W.hint(p, g); if(!h){ meld(`${naam}: geen hint terwijl het niet af is`); return; } g = h.pogingen; }
  if(!W.opgelost(p, g)) meld(`${naam}: hints lossen de puzzel niet op`);
}
let t0 = Date.now();
for(const e of W.ECHT){
  const naam = `Echt #${e.nr}`, p = W.echtePuzzel(e.nr);
  const alle = p.woorden.flatMap(w => w.pad), vrij = [...p.letters].filter(c => c !== ".").length;
  if(!p.woorden.every(w => w.pad.every((c, k) => !k || W.isBuur(p, w.pad[k - 1], c)))) meld(`${naam}: pad niet langs buren`);
  if(new Set(alle).size !== alle.length || alle.length !== vrij) meld(`${naam}: niet elke letter precies één keer`);
  if(!W.opgelost(p, p.woorden.map(w => w.pad))) meld(`${naam}: oplossing telt niet als opgelost`);
  volgHints(p, naam);
  /* vanaf een fout woord: het eerste woord achterstevoren */
  const fouteStart = [p.woorden[0].pad.slice().reverse()];
  if(!W.isGoed(p, fouteStart[0])) volgHints(p, naam + " (met fout woord)", fouteStart);
}
console.log(`Echte puzzels: ${W.ECHT.length} nagelopen in ${Date.now() - t0} ms`);
const AANTAL = +process.argv[2] || 10;
for(let d = 0; d < 7; d++){
  const D = W.DAGEN[d]; t0 = Date.now(); let max = 0; const maat = {}, gaten = [], aantal = [], sym = [];
  for(let s = 1; s <= AANTAL; s++){
    const naam = `${D.naam} seed ${s}`, a = Date.now(), p = W.genereerDag(d, W.hash(`test-${d}-${s}`));
    max = Math.max(max, Date.now() - a);
    if(!p){ meld(`${naam}: geen puzzel`); continue; }
    const N = p.R, NN = N * N, gat = [...p.letters].map((c, i) => c === "." ? i : -1).filter(i => i >= 0);
    if(!D.N.includes(N)) meld(`${naam}: bord ${N}×${N}`);
    if(gat.length < D.gaten[0] || gat.length > D.gaten[1]) meld(`${naam}: ${gat.length} gaten`);
    if(p.woorden.length < D.woorden[0] || p.woorden.length > D.woorden[1]) meld(`${naam}: ${p.woorden.length} woorden`);
    const lengtes = p.woorden.map(w => w.woord.length);
    if(new Set(lengtes).size !== lengtes.length) meld(`${naam}: dubbele lengtes`);
    if(lengtes.some(n => n < D.lengte[0] || n > D.lengte[1])) meld(`${naam}: lengtes ${lengtes}`);
    if(!p.woorden.every(w => W.woordenVan(w.woord.length).includes(w.woord) && W.woordVan(p, w.pad) === w.woord)) meld(`${naam}: woord klopt niet met het bord`);
    const gs = new Set(gat), rot = gat.every(i => gs.has(NN - 1 - i)), spiegel = gat.every(i => gs.has((i / N | 0) * N + (N - 1 - i % N)));
    if(!rot && !spiegel) meld(`${naam}: gaten niet symmetrisch`);
    volgHints(p, naam);
    maat[N] = (maat[N] || 0) + 1; gaten.push(gat.length); aantal.push(p.woorden.length);
  }
  const bereik = a => `${Math.min(...a)}-${Math.max(...a)}`;
  console.log(`${D.naam.padEnd(9)} ${JSON.stringify(maat)}  gaten ${bereik(gaten)}  woorden ${bereik(aantal)}  ${Date.now() - t0} ms, traagste ${max} ms`);
}
process.exit(fout ? 1 : 0);
