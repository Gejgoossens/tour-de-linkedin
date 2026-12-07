/* Wend: regels, hint, generator en de echte LinkedIn-puzzels.
   Regels zoals LinkedIn ze geeft: "Find the hidden words" en "Use every letter tile exactly once". Elk verborgen
   woord is een pad door letters die naast of boven elkaar liggen (nooit schuin) en mag overal een bocht maken.
   Je krijgt alleen de lengtes. Een woord telt als goed als je precies het pad van de oplossing trekt.
   Een puzzel: { R, C, letters:"…" ("." = gat), woorden:[{ woord, pad:[vakjes] }] }.
   Een poging (guess) is een pad: [vakjes]. Geen DOM: draait ook in Node (zie scripts/test_wend.js). */
(function(root){
"use strict";
const WOORDEN = typeof module !== "undefined" && module.exports ? require("./wend-woorden.js") : root.WendWoorden;

/* De echte puzzels, uit het archief van awa.games (nagekeken: #181 stond zo op linkedin.com/games/wend). */
const ECHT = [
  { nr:43, datum:"2026-07-21", N:5, letters:"MARSEE.F.ETUHSWT.W.IERODN", paden:[[3,4,9],[7,2,1,0,5],[13,12,11,10,15,20,21],[14,19,24,23,22,17]] },
  { nr:44, datum:"2026-07-22", N:5, letters:"AOOOMTTTTTHHGIA.LIL.DE.OR", paden:[[1,0,5,10],[4,3,8,7,2],[9,14,13,18,23,24],[20,21,16,17,12,11,6]] },
  { nr:45, datum:"2026-07-23", N:6, letters:"..RDVK.AA.ARTA.APPHTE.ELLE.EE.DECR..", paden:[[7,8,2,3,4,10,11,5],[13,12,18,24,25,19,20],[15,16,17,23,22],[30,31,32,33,27,28]] },
  { nr:46, datum:"2026-07-24", N:7, letters:"ICMAXECGAL...AO.ORI.RL.ITN.TB.REJ.RO...UDIXELGGGE", paden:[[5,4,3,2],[6,13,20,27,34,41,40,47,48],[18,25,24,31,30,23,16,17],[21,14,7,0,1,8,9],[28,35,42],[32,39,46,45,44,43]] },
  { nr:47, datum:"2026-07-25", N:6, letters:"ON.OFFINIPEA.ESAC..HTRT.RCTERGOUT.IN", paden:[[3,9,8,7,6,0,1],[11,5,4,10,16,22],[30,24,25,19,13,14,20,21,15],[31,32,26,27,28,34,35,29]] },
  { nr:48, datum:"2026-07-26", N:7, letters:"OKH.KSTDUOACORUSOBCKEO.K.O.KUOOKOKOTLICHBOART.OKE", paden:[[2,9,16,23],[15,14,7,0,1,8],[17,10,11,4,5,6,13,12,19,20],[18,25,32,33,40,41,34,27],[21,28,35,36,29,30,31],[42,43,44,37,38,39,46,47,48]] },
  { nr:49, datum:"2026-07-27", N:5, letters:"HTMRAOOMCIM.M.ME.A.IM.M.M", paden:[[4,3,2],[20,15,10,5],[22,17,12,7,6,1,0],[24,19,14,9,8]] },
  { nr:50, datum:"2026-07-28", N:5, letters:"HDDXOCEO.DPE.RAS.PAS.ATLA", paden:[[7,2,1],[15,10,11,6,5,0],[17,18,13,14,9,4,3],[21,22,23,24,19]] },
  { nr:51, datum:"2026-07-29", N:5, letters:"HILMNGF..OUOD.PABCOUHITAT", paden:[[6,1,2,3],[12,11,10,5,0],[17,18,19,14,9,4],[20,15,16,21,22,23,24]] },
  { nr:52, datum:"2026-07-30", N:6, letters:"..NLL.REOOABEO..OKTO..OBSTOOTE.PHN..", paden:[[11,10,4,3,9,8,2],[24,18,12,6,7,13],[31,32,26,25,19],[33,27,28,29,23,22,16,17]] },
  { nr:53, datum:"2026-07-31", N:7, letters:"H.I.G.HORCINIS.I.I.N.OZOMAIFN.W.G.ATANRIOV.L.O.W.", paden:[[0,7,8,15,22,21,28,35,36,43],[2,9,10,11,4],[23,30,37],[27,26,19,12,13,6],[34,41,40,47],[45,38,39,32,25,24,17]] },
  { nr:54, datum:"2026-08-01", N:6, letters:"ABCD..NNEOTEKAULAMRETOTAUPTSIR..ABCD", paden:[[1,0,6,12,18,24,25,26],[13,7,8,2,3,9,10,11],[32,33,27,21,15,14,20,19],[35,29,23,17,16,22,28,34]] },
  { nr:55, datum:"2026-08-02", N:7, letters:"AGRINLAH.PPA.UCNIEHHGSESLETBS.MIR.AEA...TSBMYOJEK", paden:[[5,6,13,20,19,26,25,32],[14,7,0,1,2,3,4],[18,11,10,9,16,15,22,21,28],[23,30,31,24,17],[27,34,41,48,47,40],[42,35,36,43],[46,45,44]] },
  { nr:56, datum:"2026-08-03", N:5, letters:"IMILHT...CNI.ITS...BISTTI", paden:[[3,2,1,0,5],[11,10,15,20,21,22],[13,14,9,4],[19,24,23]] },
  { nr:57, datum:"2026-08-04", N:5, letters:"A.A.ALGRCC.EBE.GESSLAUGNA", paden:[[0,5,6,11,12,7,2],[4,9,8,13,18,17],[19,24,23,22,21,20,15,16]] },
  { nr:58, datum:"2026-08-05", N:6, letters:".EE...ATXA..UQKME..ENPLA..IFRE...EA.", paden:[[2,8,9,15,21,22,16],[14,20,26,27,33],[19,13,12,6,7,1],[34,28,29,23]] },
  { nr:59, datum:"2026-08-06", N:6, letters:"TCAJOBEK..CWUXARDEL.ZI.BF.QL.MNIUORU", paden:[[3,2,1,7,6,0],[10,4,5,11,17,23],[26,32,33,34,35,29],[27,21,20,14,15,16],[31,30,24,18,12,13]] },
  { nr:60, datum:"2026-08-07", N:6, letters:"RO..UXCSDELE.SRNW..TOSO.ECADNUXA..KN", paden:[[6,0,1,7,13,14,20,26,27,21],[8,9,10,4,5,11],[24,30,31,25,19],[29,35,34,28,22,16,15]] },
  { nr:61, datum:"2026-08-08", N:7, letters:"AB..CD.FAQTIE.FLUAIL..EF.GH..NUSTTF.GOYICU.IJ..KL", paden:[[1,0,7,14,15,22],[5,12,19,18,25,26,33,34,41,48],[8,9,16,17,10,11,4],[23,30,29,36,43],[44,37,38,31,32,39,40,47]] },
  { nr:62, datum:"2026-08-09", N:7, letters:"CAT.CATOGELOOIRIESENCE.CAT.EDGIFITRUNIEDOHCAT.CAT", paden:[[0,1,2,9,8,7,14,15,16,17],[10,11,4,5,6,13,12,19],[20,27,34,33,32,31,30,23,24,25,18],[21,28,35,42,43,44,37,36,29],[46,47,48,41,40,39,38]] },
  { nr:63, datum:"2026-08-10", N:5, letters:".L.R..L.R.YA.UWEUPPOLLARR", paden:[[11,6,1],[17,16,21,20,15,10],[18,13,8,3],[22,23,24,19,14]] },
  { nr:161, datum:"2026-11-16", N:5, letters:"I...IRASDNAF.EXNKKIWI...I", paden:[[4,9,8,13,14],[7,6,11,10,5,0],[17,18,19,24],[20,15,16]] },
  { nr:162, datum:"2026-11-17", N:5, letters:"..T..GETIMASTUNTC.ETTO.OT", paden:[[9,8,7,2],[11,12,13,14,19],[16,21,20,15,10,5,6],[24,23,18]] },
  { nr:163, datum:"2026-11-18", N:5, letters:"NE.UNEWLACMA.TH.G.O..YAD.", paden:[[0,1,6],[7,8,3,4,9,14],[13,18,23,22,21],[16,11,10,5]] },
  { nr:164, datum:"2026-11-19", N:6, letters:"MBITERO.N.N.CYADOG.E.E.AONSNEXH.E.H.", paden:[[5,4,3,2,8,14],[15,21,27,26,32],[30,24,25,19,13,12,6,0,1],[34,28,29,23,17,16,10]] },
  { nr:165, datum:"2026-11-20", N:7, letters:"...GLIC.ACARLE.LIE.BI.G.R.NG...D.EITANE.GLNEGL...", paden:[[3,10,11,4,5,6],[22,15,8,9,16,17,24],[26,33,40,41,34,27,20,19,12,13],[43,42,35,36,37,44,45,38,31]] },
  { nr:166, datum:"2026-11-21", N:6, letters:".ZINGRTEE..ENERFIDDIBRVIE..IEDRGNIF.", paden:[[15,14,8,7,1,2,3,4],[20,21,27,28,34],[29,23,22,16,17,11,5],[33,32,31,30,24,18,19,13,12,6]] },
  { nr:167, datum:"2026-11-22", N:7, letters:"TO.D.EH.PWOTA.LPNANVDEEHDNYENCILECSALALNDIIMBLAGN", paden:[[0,1,8,15,14,21],[3,10,9,16,23,30,31,38],[6,5,12,19,26],[20,27,34,33,32,25,24,17,18,11],[42,43,44,37,36,35,28,29,22],[45,46,39,40,41,48,47]] },
  { nr:168, datum:"2026-11-23", N:5, letters:"UOADEBD.DRL...OEM.EM.ERG.", paden:[[2,3,8],[6,1,0,5,10,15],[16,21,22,23,18],[19,14,9,4]] },
  { nr:169, datum:"2026-11-24", N:5, letters:"DD..DIUPTUNG.YBITREUF..FF", paden:[[4,9,8,13],[7,6,1,0,5,10,11],[14,19,24,23,18,17],[20,15,16]] },
  { nr:170, datum:"2026-11-25", N:5, letters:"NOBPIB.RAHLU.CSPRA.ROLKWO", paden:[[5,10,11,16],[13,8,7,2,1,0],[15,20,21,22,17],[23,24,19,14,9,4,3]] },
  { nr:171, datum:"2026-11-26", N:7, letters:"ETAICER...RGPPS.TA.A.K.EL...N.FUT.EAHTSR.TBLESIBU", paden:[[11,10,17,16,23,30,31,24],[19,12,13,6,5,4,3,2,1,0],[32,39,46,47,48,41,34],[37,36,35,28,21,14],[42,43,44,45,38]] },
  { nr:172, datum:"2026-11-27", N:6, letters:".UNTA.MOECIN.MOIN.MERYON.CHTR.MSAUEN", paden:[[6,7,1,2,3,4,10,11],[16,15,9,8],[18,19,13,14,20,21],[25,26,32,31,30],[35,34,33,27,28,22,23]] },
  { nr:173, datum:"2026-11-28", N:7, letters:"..SAT...AFNFI.TN.D.WSAHSIETASY.L.CT.ESBPE...TAS..", paden:[[2,3,10,17],[9,8,15,14,21,28,29],[20,19,12,11,4],[36,37,44,45,38,31,24,23,22],[46,39,40,33,34,27,26,25]] },
  { nr:174, datum:"2026-11-29", N:7, letters:"XATINETI.NOD.NF.NAM.IOUR.EEUT.NSN.QC.EUT.IONSSANT", paden:[[14,7,0,1,2,3,10,9],[20,13,6,5,4,11],[28,21,22,23,16,17,18,25,32,39],[35,42,43,44,37,30,31,38,45],[46,47,48,41,34,27,26]] },
  { nr:175, datum:"2026-11-30", N:5, letters:"LAWEL.OEZT.NLAT.LYHI....L", paden:[[0,1,2],[6,11,16,17],[18,13,8,7,12],[24,19,14,9,4,3]] },
  { nr:176, datum:"2026-12-01", N:5, letters:"LYMOYEN.NEPO.HOIL.RNONEEE", paden:[[2,3,8,9,4],[10,15,20,21,22,23,18],[13,14,19,24],[16,11,6,5,0,1]] },
  { nr:177, datum:"2026-12-02", N:5, letters:".ILI.UTYTWLOWOHLOTOJ.FNI.", paden:[[5,6,1,2,3,8,7],[9,14,13],[19,18,23,22,17],[21,16,15,10,11,12]] },
  { nr:178, datum:"2026-12-03", N:7, letters:"IMEELGNDSN...AOIIRT.INTA...RAHLON.TLSK...SMUETEER", paden:[[7,0,1,2,9,8,15,14,21,28,35],[18,17,16,23,22,29,30,31,32],[34,27,20,13,6,5,4,3],[42,43,36,37,44,45,46,47,48,41]] },
  { nr:179, datum:"2026-12-04", N:6, letters:"AE..IORRUTSMEM..TETACERMNLISGREI..OU", paden:[[11,5,4,10,9,8,7,1],[20,19,13,12,6,0],[22,21,27,26,25,31,30,24,18],[28,34,35,29,23,17,16]] },
  { nr:180, datum:"2026-12-05", N:7, letters:"MALEERBA.CXP.OT.EHY.LI.URE.EONSUKAWE.PRA.ESIREMOS", paden:[[3,10,9,2,1,0,7,14,21,28,29],[16,23,24,25,32,39],[17,18,11,4,5,6,13,20,27],[30,31,38,37,44,43,42,35],[33,34,41,48,47,46,45]] },
  { nr:181, datum:"2026-12-06", N:7, letters:".WE.ND.PORIESHLLFREPI.IW.VG.ADYREENYESSELT.GA.ME.", paden:[[16,17,10,11,4,5,12,13,20,19],[18,25,32,31,30,29,28,35],[23,22,15,14,7,8,1,2,9],[26,33,34,41,40,47],[46,39,38,37,44,43,36]] }
];

/* Soorten volgende stap (voor de analyse): gelijk aan de vier hint-soorten van LinkedIn. */
const TECHNIEKEN = {
  nieuw:  { naam:"Nieuw woord beginnen", tip:"Begin bij letters met weinig buren: een letter in een hoek of naast gaten kan maar op een paar manieren verder. Zeldzame letters (J, Q, X, Z, K, V) zijn ook een goed begin." },
  verder: { naam:"Woord afmaken",        tip:"Heb je een begin, kijk dan welke lengtes nog over zijn en welke buren een woord van die lengte kunnen afmaken." },
  fout:   { naam:"Fout woord herstellen", tip:"Een woord dat letters wegneemt van een ander woord, sluit vaak een hoekje af. Controleer of de letters eromheen nog een woord kunnen vormen." }
};

function rng(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hash(s){ let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const kies = (a, rnd) => a[Math.floor(rnd() * a.length)];
function schud(a, rnd){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function buren(p, i){
  const { R, C } = p, r = (i / C) | 0, c = i % C, u = [];
  if(r > 0) u.push(i - C); if(c > 0) u.push(i - 1); if(c < C - 1) u.push(i + 1); if(r < R - 1) u.push(i + C);
  return u.filter(j => p.letters[j] !== ".");
}
const isBuur = (p, a, b) => buren(p, a).includes(b);
const woordVan = (p, pad) => pad.map(i => p.letters[i]).join("");
const zelfde = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
function isGoed(p, pad){ return p.woorden.some(w => zelfde(w.pad, pad)); }
function opgelost(p, pogingen){ return pogingen.length === p.woorden.length && pogingen.every(g => isGoed(p, g)); }
function vol(p, pogingen){ const n = pogingen.reduce((s, g) => s + g.length, 0); return n === [...p.letters].filter(c => c !== ".").length; }

/* Een nieuw pad op het bord zetten zoals LinkedIn: het vervangt het woord dat op hetzelfde vakje begint,
   en woorden die vakjes delen met het nieuwe pad verdwijnen. */
function plaats(pogingen, pad){
  const set = new Set(pad), uit = [];
  let vervangen = false;
  for(const g of pogingen){
    if(g[0] === pad[0]){ uit.push(pad.slice()); vervangen = true; }
    else if(!g.some(x => set.has(x))) uit.push(g);
  }
  if(!vervangen) uit.push(pad.slice());
  return uit;
}

/* ---- de hint van LinkedIn, stap voor stap nagebouwd ----
   1. Een fout woord (niet het begin van een woord uit de oplossing): het langste eerst. Begint het goed, dan
      wordt het ingekort tot het goede stuk (TRIM); anders verdwijnt het (REMOVE).
   2. Anders het kortste goed begonnen woord: één letter erbij (EXTEND).
   3. Anders van het kortste nog niet begonnen woord de eerste letter (REVEAL).
   Geeft { type, licht:[vakjes], pogingen } of null. */
function hint(p, pogingen){
  const begin = g => p.woorden.find(w => w.pad[0] === g[0]) || null;
  const gemeen = (g, w) => { let n = 0; while(n < g.length && g[n] === w.pad[n]) n++; return n; };
  const fout = [];
  pogingen.forEach((g, i) => {
    if(isGoed(p, g)) return;
    const w = begin(g);
    if(w && g.length < w.pad.length && gemeen(g, w) === g.length) return;   // goed begonnen
    fout.push({ i, w });
  });
  if(fout.length){
    let f = fout[0];
    for(const x of fout.slice(1)){ const a = pogingen[x.i], b = pogingen[f.i]; if(a.length > b.length || (a.length === b.length && a[0] < b[0])) f = x; }
    const g = pogingen[f.i];
    if(f.w){
      const n = gemeen(g, f.w);
      if(n > 0){ const nieuw = pogingen.slice(); nieuw[f.i] = g.slice(0, n); return { type:"trim", licht:g.slice(), pogingen:nieuw }; }
    }
    const nieuw = pogingen.slice(); nieuw.splice(f.i, 1);
    return { type:"remove", licht:g.slice(), pogingen:nieuw };
  }
  const half = [];
  pogingen.forEach((g, i) => { if(isGoed(p, g)) return; const w = begin(g); if(w && g.length < w.pad.length) half.push({ i, w }); });
  if(half.length){
    let h = half[0];
    for(const x of half.slice(1)){ const a = pogingen[x.i], b = pogingen[h.i]; if(a.length < b.length || (a.length === b.length && a[0] < b[0])) h = x; }
    const g = pogingen[h.i], verder = g.concat(h.w.pad[g.length]), nieuw = pogingen.slice();
    nieuw[h.i] = verder;
    return { type:"extend", licht:verder.slice(), pogingen:nieuw };
  }
  const open = p.woorden.filter(w => !pogingen.some(g => g[0] === w.pad[0]));
  if(!open.length) return null;
  let w = open[0];
  for(const x of open.slice(1)) if(x.pad.length < w.pad.length || (x.pad.length === w.pad.length && x.pad[0] < w.pad[0])) w = x;
  return { type:"reveal", licht:[w.pad[0]], pogingen:pogingen.concat([[w.pad[0]]]) };
}
const HINTTEKST = { trim:"Fouten uit dit woord gehaald!", remove:"Fout woord weggehaald!", extend:"Volgende letter onthuld!", reveal:"Eerste letter van een woord onthuld!" };
function techniek(p, pogingen){
  const h = hint(p, pogingen);
  if(!h) return "verder";
  return h.type === "trim" || h.type === "remove" ? "fout" : h.type === "extend" ? "verder" : "nieuw";
}

/* ---- generator in de stijl van de echte puzzels ----
   De laatste drie weken (#161–#181) per weekdag:
     ma 5×5, 7 gaten, woorden van 3, 4, 5 en 6 (#161, #168, #175)
     di 5×5, 3–6 gaten, 4 woorden (#162, #169, #176)       wo 5×5, 3–7 gaten, 4 woorden (#163, #170, #177)
     do 6×6 of 7×7, 9–13 gaten, 4–5 lange woorden (#164, #171, #178)
     vr 6×6 of 7×7, 6–17 gaten, 4–5 woorden (#165, #172, #179)   za 6×6 of 7×7, 6–16 gaten (#166, #173, #180)
     zo 7×7, 4–9 gaten, 5–6 woorden van 5 tot 10 letters (#167, #174, #181)
   De woordlengtes zijn altijd verschillend, en 16 van de 21 gatenpatronen zijn symmetrisch. LinkedIn kiest vaak
   een thema; deze generator kiest gangbare Engelse woorden zonder thema. */
const DAGEN = [
  { naam:"Maandag",   kort:"Ma", N:[5],       gaten:[7, 7],   woorden:[4, 4], lengte:[3, 6],  label:"makkelijk", klein:"licht",  zoals:"#161, #168 en #175" },
  { naam:"Dinsdag",   kort:"Di", N:[5],       gaten:[3, 6],   woorden:[4, 4], lengte:[3, 7],  label:"makkelijk", klein:"licht",  zoals:"#162, #169 en #176" },
  { naam:"Woensdag",  kort:"Wo", N:[5],       gaten:[3, 7],   woorden:[4, 4], lengte:[3, 7],  label:"gemiddeld", klein:"middel", zoals:"#163, #170 en #177" },
  { naam:"Donderdag", kort:"Do", N:[7, 6, 7], gaten:[9, 13],  woorden:[4, 5], lengte:[5, 11], label:"gemiddeld", klein:"middel", zoals:"#164, #171 en #178" },
  { naam:"Vrijdag",   kort:"Vr", N:[6, 6, 7], gaten:[6, 17],  woorden:[4, 5], lengte:[4, 10], label:"pittig",    klein:"pittig", zoals:"#165, #172 en #179" },
  { naam:"Zaterdag",  kort:"Za", N:[7, 6, 7], gaten:[6, 16],  woorden:[4, 5], lengte:[4, 11], label:"pittig",    klein:"pittig", zoals:"#166, #173 en #180" },
  { naam:"Zondag",    kort:"Zo", N:[7],       gaten:[4, 9],   woorden:[5, 6], lengte:[5, 10], label:"moeilijk",  klein:"zwaar",  zoals:"#167, #174 en #181" }
];
let lijsten = null;
function woordenVan(n){
  if(!lijsten){ lijsten = {}; for(const k in WOORDEN) lijsten[k] = WOORDEN[k].split("|"); }
  return lijsten[n] || [];
}
/* verschillende lengtes binnen het bereik die samen precies het aantal vakjes geven */
function kiesLengtes(som, K, [lo, hi], rnd){
  for(let p = 0; p < 200; p++){
    const opties = schud([...Array(hi - lo + 1).keys()].map(x => x + lo), rnd).slice(0, K);
    if(opties.length < K) return null;
    const s = opties.reduce((a, b) => a + b, 0);
    if(s === som) return opties.sort((a, b) => a - b);
  }
  return null;
}
/* gaten in een symmetrisch patroon (draai, spiegel links-rechts of beide), met samenhangende vakjes */
function kiesGaten(N, H, rnd){
  const NN = N * N, soort = kies(["draai", "spiegel", "beide", "draai"], rnd);
  const groep = i => {
    const r = (i / N) | 0, c = i % N, s = new Set([i]);
    if(soort !== "spiegel") s.add(NN - 1 - i);
    if(soort !== "draai"){ s.add(r * N + (N - 1 - c)); if(soort === "beide") s.add((N - 1 - r) * N + c); }
    if(soort === "beide") s.add((N - 1 - r) * N + (N - 1 - c));
    return [...s];
  };
  for(let poging = 0; poging < 200; poging++){
    const gat = new Set();
    for(const i of schud([...Array(NN).keys()], rnd)){
      if(gat.size >= H) break;
      const g = groep(i);
      if(g.some(x => gat.has(x)) || gat.size + g.length > H) continue;
      g.forEach(x => gat.add(x));
    }
    if(gat.size !== H) continue;
    const vrij = [...Array(NN).keys()].filter(i => !gat.has(i));
    const gezien = new Set([vrij[0]]), rij = [vrij[0]];
    const p = { R:N, C:N, letters:[...Array(NN)].map((_, i) => gat.has(i) ? "." : "A").join("") };
    while(rij.length){ const i = rij.pop(); for(const j of buren(p, i)) if(!gezien.has(j)){ gezien.add(j); rij.push(j); } }
    if(gezien.size === vrij.length) return gat;
  }
  return null;
}
/* de vrije vakjes verdelen in paden met de gegeven lengtes */
function verdeel(p, lengtes, rnd){
  const NN = p.R * p.C, bezet = new Uint8Array(NN);
  for(let i = 0; i < NN; i++) if(p.letters[i] === ".") bezet[i] = 1;
  const paden = [];
  let stappen = 0;
  const vrijeBuren = i => buren(p, i).filter(j => !bezet[j]);
  /* alle lege stukken moeten nog met de overgebleven lengtes te vullen zijn */
  function haalbaar(rest){
    const gezien = new Uint8Array(NN), stukken = [];
    for(let i = 0; i < NN; i++){
      if(bezet[i] || gezien[i]) continue;
      let n = 0; const rij = [i]; gezien[i] = 1;
      while(rij.length){ const x = rij.pop(); n++; for(const j of vrijeBuren(x)) if(!gezien[j]){ gezien[j] = 1; rij.push(j); } }
      stukken.push(n);
    }
    const min = Math.min(...rest, Infinity);
    return stukken.every(n => n >= min) && stukken.reduce((a, b) => a + b, 0) === rest.reduce((a, b) => a + b, 0);
  }
  return (function zoek(rest){
    if(++stappen > 40000) return false;
    if(!rest.length) return true;
    /* begin in het vakje met de minste vrije buren (hoeken eerst), zo blijven er geen losse vakjes over */
    let start = -1, best = 9;
    for(let i = 0; i < NN; i++) if(!bezet[i]){ const g = vrijeBuren(i).length; if(g < best || (g === best && rnd() < .3)){ best = g; start = i; } }
    for(const L of schud(rest.slice(), rnd)){
      const pad = [start]; bezet[start] = 1;
      const ok = (function loop(){
        if(pad.length === L){
          const over = rest.slice(); over.splice(over.indexOf(L), 1);
          if(!haalbaar(over)) return false;
          paden.push(pad.slice());
          if(zoek(over)) return true;
          paden.pop();
          return false;
        }
        for(const j of schud(vrijeBuren(pad[pad.length - 1]), rnd)){
          bezet[j] = 1; pad.push(j);
          if(loop()) return true;
          bezet[j] = 0; pad.pop();
          if(stappen > 40000) return false;
        }
        return false;
      })();
      if(ok) return true;
      for(const x of pad) bezet[x] = 0;
    }
    return false;
  })(lengtes) ? paden : null;
}
function genereer(N, D, rnd){
  for(let poging = 0; poging < 60; poging++){
    const H = D.gaten[0] + Math.floor(rnd() * (D.gaten[1] - D.gaten[0] + 1));
    const K = D.woorden[0] + Math.floor(rnd() * (D.woorden[1] - D.woorden[0] + 1));
    const lengtes = kiesLengtes(N * N - H, K, D.lengte, rnd);
    if(!lengtes) continue;
    const gat = kiesGaten(N, H, rnd);
    if(!gat) continue;
    const p = { R:N, C:N, letters:[...Array(N * N)].map((_, i) => gat.has(i) ? "." : "?").join("") };
    const paden = verdeel(p, lengtes, rnd);
    if(!paden) continue;
    const gekozen = new Set(), letters = [...p.letters];
    /* het woord kan ook achterstevoren in het pad: beide richtingen zijn even goed */
    const woorden = paden.map(pad => {
      let w; do{ w = kies(woordenVan(pad.length), rnd); } while(gekozen.has(w));
      gekozen.add(w);
      const pd = rnd() < .5 ? pad : pad.slice().reverse();
      pd.forEach((c, k) => letters[c] = w[k]);
      return { woord:w, pad:pd };
    });
    return { R:N, C:N, letters:letters.join(""), woorden };
  }
  return null;
}
function genereerDag(dag, seed){
  const rnd = rng(seed), D = DAGEN[dag];
  for(let k = 0; k < 10; k++){ const p = genereer(kies(D.N, rnd), D, rnd); if(p){ p.dag = dag; return p; } }
  return null;
}
function echtePuzzel(nr){
  const e = ECHT.find(x => x.nr === nr);
  if(!e) return null;
  const p = { R:e.N, C:e.N, letters:e.letters, echt:e };
  p.woorden = e.paden.map(pad => ({ pad, woord:woordVan(p, pad) }));
  return p;
}
function naamCel(p, i){ return `rij ${((i / p.C) | 0) + 1}, kolom ${i % p.C + 1}`; }

const api = { ECHT, DAGEN, TECHNIEKEN, HINTTEKST, rng, hash, buren, isBuur, woordVan, isGoed, opgelost, vol, plaats, hint, techniek, genereerDag, echtePuzzel, naamCel, woordenVan };
if(typeof module !== "undefined" && module.exports) module.exports = api;
else root.WendLogica = api;
})(typeof self !== "undefined" ? self : this);
