/* Controleert Zip: node scripts/test_zip.js [aantal]
   1. De echte LinkedIn-puzzels: precies één oplossing, en dat is de gepubliceerde (awa.games, als hoekpunten).
   2. De hint zoals LinkedIn: vanaf een fout pad wist hij tot vóór de fout en verlengt met één vakje;
      steeds een hint vragen lost de puzzel op.
   3. Gegenereerde puzzels: precies één oplossing, bordgrootte, nummers en muren zoals de echte van die weekdag,
      en 180° draaisymmetrisch zoals de meeste echte. */
const Z = require("../site/zip-logica.js");
const ANTWOORD = {43:[12,40,39,4,6,48,45,3,0,42,44,9,8,36], 44:[0,1,7,8,2,5,11,9,15,17,23,22,28,29,35,32,26,27,21,20,14,13,31,30,6], 45:[35,33,21,22,28,29,5,0,6,10,16,14,26,25,13,12,30,32], 46:[24,22,8,9,16,18,39,40,12,10,3,0,42,44,37,36,29,31,45,48,6,4], 47:[16,14,21,23,30,33,40,36,29,28,42,48,27,25,11,12,19,20,6,0,7,10,24], 48:[1,0,56,57,49,50,58,61,45,44,52,51,35,37,21,22,62,63,7,6,14,13,5,4,28,26,42,41,9,10,2,3,19,18], 49:[2,26,25,1,0,30,33,3,5,35,34,10], 50:[9,3,0,18,20,26,24,30,35,5,4,28,27,15,13,7,8], 51:[15,17,5,4,10,9,3,2,8,7,1,0,12,14,20,18,30,31,25,26,32,33,27,28,34,35,23,21], 52:[5,4,10,9,3,0,30,31,7,8,20,21,15,16,28,26,32,35,11], 53:[16,17,23,21,27,29,35,30,24,26,20,18,12,15,9,6,0,5,11,10], 54:[48,42,0,1,15,16,2,3,17,18,4,6,13,12,19,20,41,40,26,25,39,38,24,23,37,36,22], 55:[22,15,16,30,32,39,40,5,6,48,45,38,37,44,42,35,36,29,28,0,1,8,9,2,4,11,10,17,18,25,24], 56:[6,48,46,39,40,19,15,8,12,5,0,35,37,30,29,22,25,32,31,45,42], 57:[27,9,8,26,25,1,0,30,35,29,28,22,23,17,16,10,11,5,2], 58:[32,4,0,42,43,8,10,38,40,5,6,48,44,16], 59:[42,0,3,17,18,4,6,13,12,19,20,48,43,8,9,37,40,26,24,31,32], 60:[29,35,32,8,7,31,30,0,3,27,28,22,23,17,16,10,11,5,4], 61:[30,16,18,39,41,48,42,0,6,34,33,12,8,36,38,24], 62:[40,39,25,23,9,8,29,31,38,35,42,48,34,33,26,27,20,17,10,13,6,0,28], 63:[21,23,17,15,9,11,5,0,6,8,14,12,18,20,26,24,30,35,29,27], 609:[7,8,20,21,3,0,12,13,19,18,30,31,25,26,32,33,27,28,34,35,23,22,16,17,5,4,10], 610:[7,9,21,23,17,16,10,11,5,0,18,19,25,24,30,35,29,26,14,13], 611:[21,27,28,4,5,35,32,20,19,31,30,12,14,8,6,0,3,15], 612:[10,12,26,27,6,0,14,15,8,9,16,18,39,40,33,34,48,42,21,22,36,38,31,30,23,24], 613:[12,9,16,19,26,22,36,37,30,31,38,39,32,34,6,0,7,8,15,14,42,48,41,40], 614:[36,22,23,37,38,45,42,0,2,9,10,3,6,48,46,39,40,12,11,32,31,17,15,8], 615:[13,14,22,21,29,28,36,37,45,46,54,52,60,63,39,38,30,31,7,4,20,19,3,2,10,9,1,0,24,25,17,18,26,27,35,34,42,41,33,32,56,57,49,50,58,59,43,44], 616:[0,24,25,1,2,14,15,3,5,11,10,16,17,23,22,28,29,35,33,21,20,32,30], 617:[34,35,5,4,16,15,21,22,28,27,33,32,20,19,31,30,0,3,9,8,14,13,7], 618:[34,31,17,16,30,29,36,41,48,42,0,6,13,12,19,20,27,25,11,8,22], 619:[18,0,1,7,8,2,5,29,26,20,22,10,9,15,13,25,24,30,35], 620:[32,18,17,10,12,47,48,6,0,42,43,29,30,44,46,39,38,24,23,9,8,22], 621:[12,40,39,32,31,38,37,44,48,6,0,42,43,8,9,16,17,10,11,25,23,30], 622:[25,17,19,3,2,10,9,1,0,56,59,43,42,50,49,33,34,26,27,35,36,4,7,39,38,14,13,45,44,60,61,53,54,46,47,63,62], 623:[10,7,25,28,34,30,0,5,17,14,20,23,35], 624:[6,0,5,11,10,16,17,35,33,27,28,22,21,9,8,20,19,25,26,32,30,12,13,7], 625:[7,9,21,20,14,13,25,28,22,23,35,30,0,5,17,16,10], 626:[22,21,42,48,34,33,40,39,18,19,12,10,38,36,29,30,9,8,15,14,0,6,27,26], 627:[6,2,37,38,10,13,48,47,19,18,46,43,1,0,42], 628:[20,6,3,10,9,2,0,7,8,15,14,21,23,16,17,31,30,37,36,29,28,42,45,38,39,46,48,41,40,33,34,27,26,12,11,32], 629:[46,54,53,37,36,28,29,21,22,14,12,20,19,27,26,18,17,9,11,3,0,24,25,33,32,56,59,51,49,41,42,34,35,43,44,60,63,39,38,30,31,7,4]};
let fout = 0;
const meld = t => { console.log(t); fout++; };
function uitklappen(N, w){
  const pad = [w[0]];
  for(let k = 1; k < w.length; k++){
    let x = w[k - 1]; const b = w[k];
    const st = (b / N | 0) === (x / N | 0) ? Math.sign(b - x) : Math.sign(b - x) * N;
    while(x !== b){ x += st; pad.push(x); }
  }
  return pad;
}
function volgHints(p, naam, beginPad){
  let pad = beginPad || [p.nummers[0]], n = 0;
  while(!Z.klaar(p, pad) && n++ < p.N * p.N + 5){
    const h = Z.hint(p, pad);
    if(!h){ meld(`${naam}: geen hint terwijl de puzzel niet af is`); return; }
    if(Z.eersteFout(p, h.pad) >= 0){ meld(`${naam}: hint geeft een fout pad`); return; }
    pad = h.pad;
  }
  if(!Z.klaar(p, pad)) meld(`${naam}: hints lossen de puzzel niet op`);
}

/* 1 en 2: echte puzzels */
let t0 = Date.now();
for(const e of Z.ECHT){
  const naam = `Echt #${e.nr}`, p = Z.echtePuzzel(e.nr);
  const alle = Z.oplossingen({ N:e.N, nummers:e.nummers, muren:e.muren }, 3);
  if(alle.length !== 1) meld(`${naam}: ${alle.length} oplossingen`);
  const gepubliceerd = uitklappen(e.N, ANTWOORD[e.nr]);
  if(gepubliceerd.join() !== p.opl.join()) meld(`${naam}: andere oplossing dan gepubliceerd`);
  /* het gepubliceerde pad moet stap voor stap mogen volgens onze regels */
  let pad = [gepubliceerd[0]];
  for(const c of gepubliceerd.slice(1)){ const f = Z.stapFout(p, pad, c); if(f){ meld(`${naam}: stap naar ${c} mag niet (${f})`); break; } pad.push(c); }
  if(!Z.klaar(p, pad)) meld(`${naam}: gepubliceerde oplossing is volgens onze regels niet klaar`);
  volgHints(p, naam);
  /* hint vanaf een fout pad: neem de oplossing tot halverwege en ga dan een verkeerde kant op */
  const half = p.opl.slice(0, Math.floor(p.opl.length / 2));
  const kop = half[half.length - 1], anders = Z.bereid(p)._b[kop].find(c => !half.includes(c) && c !== p.opl[half.length] && !Z.stapFout(p, half, c));
  if(anders !== undefined){
    const h = Z.hint(p, half.concat(anders));
    if(!h.wis || h.pad.length !== half.length + 1 || Z.eersteFout(p, h.pad) >= 0) meld(`${naam}: hint wist niet goed tot de fout`);
  }
}
console.log(`Echte puzzels: ${Z.ECHT.length} nagelopen in ${Date.now() - t0} ms`);

/* 3: gegenereerde puzzels */
const AANTAL = +process.argv[2] || 12;
for(let d = 0; d < 7; d++){
  const D = Z.DAGEN[d]; t0 = Date.now(); let max = 0, sym = 0; const n = [], m = [], maat = {};
  for(let s = 1; s <= AANTAL; s++){
    const naam = `${D.naam} seed ${s}`, a = Date.now(), p = Z.genereerDag(d, Z.hash(`test-${d}-${s}`));
    max = Math.max(max, Date.now() - a);
    if(!p){ meld(`${naam}: geen puzzel`); continue; }
    if(Z.aantalOplossingen(p, 2) !== 1) meld(`${naam}: niet uniek`);
    if(!D.N.includes(p.N)) meld(`${naam}: bord ${p.N}×${p.N}`);
    if(p.nummers.length < D.nummers[0] || p.nummers.length > D.nummers[1]) meld(`${naam}: ${p.nummers.length} nummers`);
    if(p.muren.length < D.muren[0] || p.muren.length > D.muren[1] + 1) meld(`${naam}: ${p.muren.length} muren`);
    const NN = p.N * p.N, rot = i => NN - 1 - i, mk = ([a, b]) => Math.min(a, b) + "-" + Math.max(a, b);
    const ms = new Set(p.muren.map(mk));
    if(new Set(p.nummers.map(rot)).size === p.nummers.length && p.nummers.every(c => p.nummers.includes(rot(c))) && p.muren.every(([a, b]) => ms.has(mk([rot(a), rot(b)])))) sym++;
    else meld(`${naam}: niet draaisymmetrisch`);
    volgHints(p, naam);
    n.push(p.nummers.length); m.push(p.muren.length); maat[p.N] = (maat[p.N] || 0) + 1;
  }
  const bereik = a => `${Math.min(...a)}-${Math.max(...a)}`;
  console.log(`${D.naam.padEnd(9)} ${JSON.stringify(maat)}  nummers ${bereik(n)}  muren ${bereik(m)}  symmetrisch ${sym}/${AANTAL}  ${Date.now() - t0} ms, traagste ${max} ms`);
}
process.exit(fout ? 1 : 0);
