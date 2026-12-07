/* Zip: regels, oplosser, generator en de echte LinkedIn-puzzels.
   Regels zoals LinkedIn ze geeft: "Connect the dots in order" en "Fill every cell". Het pad begint op 1,
   gaat langs 2, 3, … in die volgorde naar het laatste nummer, komt in elk vakje precies één keer,
   gaat alleen recht (boven, onder, links, rechts) en nooit door een muur.
   Een puzzel: { N, nummers:[vakje van 1, van 2, …], muren:[[a, b], …] (a < b, buurvakjes), opl:[pad] }.
   Vakjes zijn genummerd r * N + c. Geen DOM: dit bestand draait ook in Node (zie scripts/test_zip.js). */
(function(root){
"use strict";

/* De echte puzzels, uit het archief van awa.games (nagekeken: #629 stond zo op linkedin.com/games/zip).
   muren: wallsX = muur rechts van het vakje, wallsY = muur onder het vakje (zo staan ze in het archief). */
const ECHT = [
  { nr:43, datum:"2025-04-29", N:7, nummers:[12,18,24,30,36], muren:[[7,8],[9,10],[10,11],[12,13],[14,15],[15,16],[16,17],[17,18],[18,19],[19,20],[21,22],[26,27],[28,29],[30,31],[31,32],[33,34],[35,36],[37,38],[38,39],[40,41],[1,8],[2,9],[5,12],[36,43],[39,46],[40,47]] },
  { nr:44, datum:"2025-04-30", N:6, nummers:[0,7,8,2,23,22,28,35,34,33,21,14,12,6], muren:[[24,25],[25,26],[4,10],[10,16]] },
  { nr:45, datum:"2025-05-01", N:6, nummers:[35,22,29,3,0,6,9,16,26,19,13,32], muren:[] },
  { nr:46, datum:"2025-05-02", N:7, nummers:[24,8,40,12,0,44,36,48,4], muren:[] },
  { nr:47, datum:"2025-05-03", N:7, nummers:[16,21,32,40,37,29,45,27,11,19,3,8,24], muren:[] },
  { nr:48, datum:"2025-05-04", N:8, nummers:[1,45,52,21,38,62,42,25,11,18], muren:[[14,15],[20,21],[28,29],[34,35],[42,43],[48,49],[13,21],[14,22],[27,35],[28,36],[41,49],[42,50]] },
  { nr:49, datum:"2025-05-05", N:6, nummers:[2,25,7,12,30,33,5,23,28,10], muren:[] },
  { nr:50, datum:"2025-05-06", N:6, nummers:[9,20,26,25,10,28,27,15,7,8], muren:[] },
  { nr:51, datum:"2025-05-07", N:6, nummers:[15,14,20,21], muren:[[1,2],[3,4],[14,15],[20,21],[31,32],[33,34],[8,14],[12,18],[17,23],[21,27]] },
  { nr:52, datum:"2025-05-08", N:6, nummers:[5,4,9,24,30,31,19,7,20,15,16,28,26,11], muren:[] },
  { nr:53, datum:"2025-05-09", N:6, nummers:[16,28,25,20,19,15,7,10], muren:[[1,7],[2,8],[3,9],[4,10],[7,13],[10,16],[13,19],[14,20],[15,21],[16,22],[19,25],[22,28],[25,31],[26,32],[27,33],[28,34]] },
  { nr:54, datum:"2025-05-10", N:7, nummers:[48,0,8,12,40,26,36,22], muren:[[7,8],[9,10],[11,12],[14,15],[16,17],[18,19],[28,29],[30,31],[32,33],[35,36],[37,38],[39,40],[15,22],[17,24],[19,26],[36,43],[38,45],[40,47]] },
  { nr:55, datum:"2025-05-11", N:7, nummers:[22,15,23,39,40,12,38,37,36,29,8,9,11,10,25,24], muren:[] },
  { nr:56, datum:"2025-05-12", N:7, nummers:[6,33,15,11,37,24,42], muren:[[5,6],[7,8],[12,13],[14,15],[19,20],[30,31],[32,33],[37,38],[38,39],[45,46],[1,8],[2,9],[11,18],[12,19],[15,22],[16,23],[23,30],[32,39],[35,42],[36,43],[37,44]] },
  { nr:57, datum:"2025-05-13", N:6, nummers:[27,9,8,26,25,7,1,31,32,33,34,28,10,4,3,2], muren:[] },
  { nr:58, datum:"2025-05-14", N:7, nummers:[32,18,0,42,36,8,24,40,12,6,48,30,16], muren:[] },
  { nr:59, datum:"2025-05-15", N:7, nummers:[42,18,6,12,36,8,16,30,40,24,32], muren:[] },
  { nr:60, datum:"2025-05-16", N:6, nummers:[29,34,7,25,31,24,6,1,28,10,11,4], muren:[] },
  { nr:61, datum:"2025-05-17", N:7, nummers:[30,18,48,0,33,15,24], muren:[[12,13],[19,20],[21,22],[26,27],[28,29],[35,36],[3,10],[4,11],[5,12],[36,43],[37,44],[38,45]] },
  { nr:62, datum:"2025-05-18", N:7, nummers:[40,8,15,30,37,35,33,20,18,11,13,28], muren:[[9,10],[16,17],[31,32],[38,39]] },
  { nr:63, datum:"2025-05-19", N:6, nummers:[21,8,14,27], muren:[[8,9],[14,15],[20,21],[26,27],[1,7],[2,8],[3,9],[4,10],[7,13],[10,16],[13,19],[16,22],[19,25],[22,28],[25,31],[26,32],[27,33],[28,34]] },
  { nr:609, datum:"2026-11-16", N:6, nummers:[7,20,21,0,30,25,28,35,5,10], muren:[[6,7],[10,11],[13,14],[15,16],[19,20],[21,22],[24,25],[28,29],[7,13],[10,16],[19,25],[22,28]] },
  { nr:610, datum:"2026-11-17", N:6, nummers:[7,8,22,16,19,28,27,13], muren:[[14,15],[15,16],[19,20],[20,21],[13,19],[16,22]] },
  { nr:611, datum:"2026-11-18", N:6, nummers:[21,28,10,20,25,14,7,15], muren:[] },
  { nr:612, datum:"2026-11-19", N:7, nummers:[10,26,3,17,25,45,22,38,31,23,24], muren:[[7,8],[12,13],[35,36],[40,41],[1,8],[5,12],[36,43],[40,47]] },
  { nr:613, datum:"2026-11-20", N:7, nummers:[12,11,9,17,24,36,37,31,39,8,40], muren:[[1,8],[3,10],[5,12],[16,23],[18,25],[23,30],[25,32],[36,43],[38,45],[40,47]] },
  { nr:614, datum:"2026-11-21", N:7, nummers:[36,22,40,26,12,8], muren:[[2,3],[12,13],[14,15],[17,18],[19,20],[21,22],[23,24],[24,25],[26,27],[28,29],[30,31],[33,34],[35,36],[45,46],[4,11],[5,12],[10,17],[31,38],[36,43],[37,44]] },
  { nr:615, datum:"2026-11-22", N:8, nummers:[13,21,45,53,52,12,20,19,11,10,18,42,50,51,43,44], muren:[[8,9],[14,15],[48,49],[54,55],[10,18],[13,21],[24,32],[26,34],[29,37],[31,39],[42,50],[45,53]] },
  { nr:616, datum:"2026-11-23", N:6, nummers:[0,6,24,5,11,29,35,30], muren:[[2,3],[7,8],[8,9],[13,14],[15,16],[19,20],[21,22],[26,27],[27,28],[32,33]] },
  { nr:617, datum:"2026-11-24", N:6, nummers:[34,21,28,1,14,7], muren:[[3,4],[9,10],[12,13],[16,17],[18,19],[22,23],[25,26],[31,32]] },
  { nr:618, datum:"2026-11-25", N:7, nummers:[34,31,24,17,29,39,41,47,14,7,1,19,26,9,22], muren:[] },
  { nr:619, datum:"2026-11-26", N:6, nummers:[18,0,17,26,9,35], muren:[[7,13],[14,20],[15,21],[22,28]] },
  { nr:620, datum:"2026-11-27", N:7, nummers:[32,17,12,19,26,4,3,2,30,31,8,15,22], muren:[[36,37],[39,40],[43,44],[46,47],[38,45]] },
  { nr:621, datum:"2026-11-28", N:7, nummers:[12,32,44,4,36,16,18,30], muren:[[7,8],[9,10],[15,16],[17,18],[21,22],[26,27],[30,31],[32,33],[38,39],[40,41]] },
  { nr:622, datum:"2026-11-29", N:8, nummers:[25,11,1,16,43,34,20,38,29,52,47,62], muren:[[1,2],[3,4],[10,11],[12,13],[19,20],[21,22],[25,26],[28,29],[30,31],[32,33],[34,35],[37,38],[41,42],[43,44],[50,51],[52,53],[59,60],[61,62]] },
  { nr:623, datum:"2026-11-30", N:6, nummers:[10,28,5,14,20,35], muren:[[6,7],[12,13],[13,14],[18,19],[19,20],[24,25],[1,7],[2,8],[3,9],[8,14],[9,15],[20,26],[21,27],[25,31],[26,32],[27,33]] },
  { nr:624, datum:"2026-12-01", N:6, nummers:[6,11,10,29,27,28,9,8,25,26,24,7], muren:[] },
  { nr:625, datum:"2026-12-02", N:6, nummers:[7,21,14,25,28,30,5,10], muren:[[6,7],[10,11],[24,25],[28,29],[1,7],[4,10],[25,31],[28,34]] },
  { nr:626, datum:"2026-12-03", N:7, nummers:[22,42,45,34,39,12,36,9,14,3,6,26], muren:[] },
  { nr:627, datum:"2026-12-04", N:7, nummers:[6,38,10,47,19,29,1,42], muren:[] },
  { nr:628, datum:"2026-12-05", N:7, nummers:[20,8,16,37,36,29,28,40,19,12,11,32], muren:[[8,9],[39,40],[1,8],[9,16],[32,39],[40,47]] },
  { nr:629, datum:"2026-12-06", N:8, nummers:[46,53,22,13,17,10,3,24,32,59,50,41,60,39,31,4], muren:[[11,12],[18,19],[20,21],[42,43],[44,45],[51,52],[24,32],[26,34],[29,37],[31,39]] }
];

const TECHNIEKEN = {
  enige:  { naam:"Enige richting",     tip:"Kijk eerst of het eind van je pad maar één kant op kan: door muren, de rand of vakjes die al vol zijn. Dan hoef je niet te zoeken." },
  hoek:   { naam:"Hoek niet afsluiten", tip:"Een leeg vakje met nog maar één open buur moet nu gevuld worden, anders sluit je het in. Let vooral op hoeken en vakjes achter muren." },
  nummer: { naam:"Naar het nummer",    tip:"Werk naar het volgende nummer toe, maar laat onderweg geen stukken leeg liggen die je later niet meer bereikt." },
  vrij:   { naam:"Ruimte vullen",      tip:"Er waren meerdere richtingen open. Vul gebieden helemaal voordat je weggaat; een half gevuld stuk kom je zelden goed terug." },
  fout:   { naam:"Fout herstellen",    tip:"Je pad week al af van de oplossing. Hoe eerder je terugloopt, hoe minder je opnieuw moet tekenen." }
};

/* ---- willekeur met een zaadje ---- */
function rng(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hash(s){ let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const kies = (a, rnd) => a[Math.floor(rnd() * a.length)];
function schud(a, rnd){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---- het bord ---- */
function rasterBuren(N){
  const b = [];
  for(let i = 0; i < N * N; i++){
    const r = (i / N) | 0, c = i % N, l = [];
    if(r > 0) l.push(i - N);
    if(c > 0) l.push(i - 1);
    if(c < N - 1) l.push(i + 1);
    if(r < N - 1) l.push(i + N);
    b.push(l);
  }
  return b;
}
const muurSleutel = (a, b) => a < b ? a * 4096 + b : b * 4096 + a;
/* buren zonder muur ertussen, en per vakje welk nummer erop staat (0 = geen) */
function bereid(p){
  if(p._b) return p;
  const NN = p.N * p.N, m = new Set(p.muren.map(([a, b]) => muurSleutel(a, b)));
  p._m = m;
  p._b = rasterBuren(p.N).map((l, i) => l.filter(j => !m.has(muurSleutel(i, j))));
  p._nr = new Int16Array(NN);
  p.nummers.forEach((c, k) => p._nr[c] = k + 1);
  return p;
}
function muurTussen(p, a, b){ return bereid(p)._m.has(muurSleutel(a, b)); }
function naamCel(p, i){ return `rij ${((i / p.N) | 0) + 1}, kolom ${i % p.N + 1}`; }

/* Mag het pad (begint op 1) met vakje c verder? Geeft een reden terug als het niet mag. */
function stapFout(p, pad, c){
  bereid(p);
  const kop = pad[pad.length - 1];
  if(!p._b[kop].includes(c)) return (rasterBuren(p.N)[kop].includes(c)) ? "muur" : "niet-naast";
  if(pad.includes(c)) return "bezet";
  const nr = p._nr[c];
  if(nr){
    let volgende = 1;
    for(const x of pad) if(p._nr[x] === volgende) volgende++;
    if(nr !== volgende) return "volgorde";
  }
  return null;
}
function klaar(p, pad){ return pad.length === p.N * p.N && pad[pad.length - 1] === p.nummers[p.nummers.length - 1]; }

/* ---- oplosser: alle paden (tot max) die de regels volgen ----
   Snoeien: elk leeg vakje moet nog twee open kanten hebben (het eindnummer één), en alle lege vakjes
   moeten aan elkaar en aan de kop van het pad vastzitten. */
function oplossingen(p, max, begin){
  bereid(p);
  const N = p.N, NN = N * N, b = p._b, nr = p._nr, K = p.nummers.length, eind = p.nummers[K - 1];
  const bezet = new Uint8Array(NN), pad = (begin || [p.nummers[0]]).slice(), uit = [];
  let volgende = 1;
  for(const x of pad){ bezet[x] = 1; if(nr[x] === volgende) volgende++; }
  const stapel = new Int32Array(NN), gezien = new Uint8Array(NN);
  let knopen = 0;
  function kan(kop){
    /* graad van lege vakjes */
    for(let i = 0; i < NN; i++){
      if(bezet[i]) continue;
      let g = 0;
      for(const j of b[i]) if(!bezet[j] || j === kop) g++;
      if(g === 0) return false;
      if(g === 1 && i !== eind) return false;
    }
    /* samenhang vanaf de kop */
    gezien.fill(0);
    let n = 0, top = 0, vrij = 0;
    for(let i = 0; i < NN; i++) if(!bezet[i]) vrij++;
    stapel[top++] = kop; gezien[kop] = 1;
    while(top){ const i = stapel[--top]; for(const j of b[i]) if(!bezet[j] && !gezien[j]){ gezien[j] = 1; n++; stapel[top++] = j; } }
    return n === vrij;
  }
  (function zoek(){
    if(uit.length >= max) return;
    knopen++;
    const kop = pad[pad.length - 1];
    if(pad.length === NN){ if(kop === eind && volgende === K + 1) uit.push(pad.slice()); return; }
    if(kop === eind) return;
    /* vakjes met de minste uitwegen eerst: zo vind je snel een oplossing of een tegenspraak */
    const opties = [];
    for(const c of b[kop]){
      if(bezet[c]) continue;
      if(nr[c] && nr[c] !== volgende) continue;
      let g = 0; for(const j of b[c]) if(!bezet[j]) g++;
      opties.push([g, c]);
    }
    opties.sort((x, y) => x[0] - y[0]);
    for(const [, c] of opties){
      bezet[c] = 1; pad.push(c); const was = volgende; if(nr[c] === volgende) volgende++;
      if(kan(c)) zoek();
      bezet[c] = 0; pad.pop(); volgende = was;
      if(uit.length >= max) return;
    }
  })();
  uit.knopen = knopen;
  return uit;
}
function aantalOplossingen(p, max){ return oplossingen(p, max || 2).length; }

/* ---- hint zoals LinkedIn: wis het pad tot vóór de eerste fout, en verleng het met één vakje ---- */
function eersteFout(p, pad){
  const opl = p.opl;
  const i = pad.findIndex((c, k) => opl[k] !== c);
  return i;   // -1: geen fout
}
function hint(p, pad){
  const f = eersteFout(p, pad);
  const goed = f >= 0 ? pad.slice(0, f) : pad.slice();
  if(goed.length >= p.opl.length) return null;
  const nieuw = goed.concat(p.opl[goed.length]);
  return { pad:nieuw, wis:f >= 0, richting:p.opl[nieuw.length] };   // richting: het vakje waar het pijltje heen wijst
}

/* ---- welk soort stap was de volgende? (voor de analyse) ---- */
function techniek(p, pad){
  bereid(p);
  if(eersteFout(p, pad) >= 0) return "fout";
  const kop = pad[pad.length - 1], volgende = p.opl[pad.length];
  if(volgende === undefined) return "vrij";
  const bezet = new Set(pad);
  const open = p._b[kop].filter(c => !bezet.has(c) && !stapFout(p, pad, c));
  if(open.length === 1) return "enige";
  /* een leeg buurvakje van de kop dat verder nog maar één uitweg heeft, moet nu */
  for(const c of open){
    const uitweg = p._b[c].filter(j => !bezet.has(j)).length;
    if(uitweg <= 1 && c === volgende) return "hoek";
  }
  if(p._nr[volgende]) return "nummer";
  return "vrij";
}
function beschrijf(p, pad, t){
  const kop = pad[pad.length - 1], v = p.opl[pad.length];
  if(v === undefined) return "";
  const r = (v / p.N | 0) - (kop / p.N | 0), c = v % p.N - kop % p.N;
  const kant = r < 0 ? "omhoog" : r > 0 ? "omlaag" : c < 0 ? "naar links" : "naar rechts";
  if(t === "fout") return "Het pad week al af van de oplossing.";
  if(t === "enige") return `Vanaf ${naamCel(p, kop)} kon het pad alleen ${kant}.`;
  if(t === "hoek") return `${naamCel(p, v)} had nog maar één andere uitweg: als het pad daar niet meteen heen ging, raakte het ingesloten. Dus ${kant}.`;
  if(t === "nummer") return `Het volgende vakje was het nummer ${p._nr[v]}: ${kant}.`;
  return `Er waren meer kanten open; de goede was ${kant}, zodat er geen stuk leeg achterblijft.`;
}

/* ---- generator in de stijl van de echte puzzels ----
   De echte puzzels van de laatste drie weken (#609–#629) volgen een vast schema per weekdag:
     ma 6×6 (#609, #616, #623)   di 6×6 (#610, #617, #624)   wo meestal 6×6 (#611, #625; #618 7×7)
     do meestal 7×7 (#612, #626; #619 6×6)   vr 7×7 (#613, #620, #627)   za 7×7 (#614, #621, #628)
     zo 8×8 (#615, #622, #629)
   18 van de 21 zijn 180° draaisymmetrisch: de nummers en de muren staan in paren tegenover elkaar.
   Het aantal nummers en muren per dag is overgenomen van die drie puzzels; de oplossing is altijd uniek. */
const DAGEN = [
  { naam:"Maandag",   kort:"Ma", N:[6],       nummers:[6, 10],  muren:[10, 16], label:"makkelijk", klein:"licht",  zoals:"#609, #616 en #623" },
  { naam:"Dinsdag",   kort:"Di", N:[6],       nummers:[6, 12],  muren:[0, 8],   label:"makkelijk", klein:"licht",  zoals:"#610, #617 en #624" },
  { naam:"Woensdag",  kort:"Wo", N:[6, 6, 7], nummers:[8, 15],  muren:[0, 8],   label:"gemiddeld", klein:"middel", zoals:"#611, #618 en #625" },
  { naam:"Donderdag", kort:"Do", N:[7, 7, 6], nummers:[6, 12],  muren:[0, 8],   label:"gemiddeld", klein:"middel", zoals:"#612, #619 en #626" },
  { naam:"Vrijdag",   kort:"Vr", N:[7],       nummers:[8, 13],  muren:[0, 10],  label:"gemiddeld", klein:"middel", zoals:"#613, #620 en #627" },
  { naam:"Zaterdag",  kort:"Za", N:[7],       nummers:[6, 12],  muren:[6, 20],  label:"pittig",    klein:"pittig", zoals:"#614, #621 en #628" },
  { naam:"Zondag",    kort:"Zo", N:[8],       nummers:[12, 16], muren:[10, 18], label:"moeilijk",  klein:"zwaar",  zoals:"#615, #622 en #629" }
];

/* een willekeurig pad door alle vakjes ("backbite": steeds een uiteinde omleggen) */
function willekeurigPad(N, rnd){
  const NN = N * N, b = rasterBuren(N);
  let pad = [];
  for(let r = 0; r < N; r++) for(let c = 0; c < N; c++) pad.push(r * N + (r % 2 ? N - 1 - c : c));
  const plek = new Int32Array(NN);
  const herplaats = () => pad.forEach((c, i) => plek[c] = i);
  herplaats();
  for(let k = 0; k < NN * 60; k++){
    if(rnd() < .5){ pad.reverse(); herplaats(); }
    const e = pad[0], x = kies(b[e], rnd), i = plek[x];
    if(i === 1) continue;
    const voor = pad.slice(0, i).reverse();
    pad = voor.concat(pad.slice(i));
    for(let j = 0; j < i; j++) plek[pad[j]] = j;
  }
  return pad;
}

function genereer(N, D, rnd){
  const NN = N * N, rot = i => NN - 1 - i;
  for(let poging = 0; poging < 40; poging++){
    const opl = willekeurigPad(N, rnd);
    const stap = new Set(); for(let k = 1; k < NN; k++) stap.add(muurSleutel(opl[k - 1], opl[k]));
    const op = new Int32Array(NN); opl.forEach((c, k) => op[c] = k);
    /* muren: paren tegenover elkaar, nooit over het pad */
    const kandidaten = [];
    rasterBuren(N).forEach((l, a) => l.forEach(b => { if(a < b){ const ra = rot(a), rb = rot(b); if(!stap.has(muurSleutel(a, b)) && !stap.has(muurSleutel(ra, rb)) && muurSleutel(a, b) <= muurSleutel(ra, rb)) kandidaten.push([a, b]); } }));
    schud(kandidaten, rnd);
    const doelMuren = D.muren[0] + Math.floor(rnd() * (D.muren[1] - D.muren[0] + 1));
    const muren = [];
    for(const [a, b] of kandidaten){
      if(muren.length >= doelMuren) break;
      muren.push([a, b]);
      if(muurSleutel(a, b) !== muurSleutel(rot(a), rot(b))) muren.push([Math.min(rot(a), rot(b)), Math.max(rot(a), rot(b))]);
    }
    if(muren.length < D.muren[0]) continue;
    /* nummers: begin en eind altijd, plus hun tegenhangers; daarna paren erbij tot er maar één oplossing is */
    const gekozen = new Set([opl[0], opl[NN - 1], rot(opl[0]), rot(opl[NN - 1])]);
    const paren = schud([...Array(NN).keys()].filter(i => i <= rot(i) && !gekozen.has(i)), rnd);
    const maak = () => ({ N, nummers:[...gekozen].sort((x, y) => op[x] - op[y]), muren, opl });
    let p = maak();
    while(aantalOplossingen(p) > 1 && paren.length){
      const i = paren.pop(); gekozen.add(i); gekozen.add(rot(i));
      p = maak();
    }
    if(aantalOplossingen(p) !== 1) continue;
    /* overbodige paren weer weghalen, zolang de oplossing uniek blijft (niet onder het minimum van de dag) */
    for(const i of schud([...gekozen].filter(i => i <= rot(i) && i !== opl[0] && i !== opl[NN - 1] && rot(i) !== opl[0] && rot(i) !== opl[NN - 1]), rnd)){
      if(gekozen.size - (i === rot(i) ? 1 : 2) < D.nummers[0]) break;
      gekozen.delete(i); gekozen.delete(rot(i));
      const q = maak();
      if(aantalOplossingen(q) === 1) p = q; else { gekozen.add(i); gekozen.add(rot(i)); }
    }
    p = maak();
    if(p.nummers.length < D.nummers[0] || p.nummers.length > D.nummers[1]) continue;
    return p;
  }
  return null;
}
function genereerDag(dag, seed){
  const rnd = rng(seed), D = DAGEN[dag];
  for(let k = 0; k < 20; k++){
    const p = genereer(kies(D.N, rnd), D, rnd);
    if(p){ p.dag = dag; return bereid(p); }
  }
  return null;
}
function echtePuzzel(nr){
  const e = ECHT.find(x => x.nr === nr);
  if(!e) return null;
  const p = { N:e.N, nummers:e.nummers.slice(), muren:e.muren.map(m => m.slice()), echt:e };
  p.opl = oplossingen(p, 1)[0];
  return bereid(p);
}

const api = { ECHT, DAGEN, TECHNIEKEN, rng, hash, bereid, muurTussen, stapFout, klaar, oplossingen, aantalOplossingen, eersteFout, hint, techniek, beschrijf,
  naamCel, genereerDag, echtePuzzel, willekeurigPad, rasterBuren };
if(typeof module !== "undefined" && module.exports) module.exports = api;
else root.ZipLogica = api;
})(typeof self !== "undefined" ? self : this);
