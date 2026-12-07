/* Patches: regels, oplosser, hint, generator en de echte LinkedIn-puzzels.
   Regels zoals LinkedIn ze geeft: "Complete each shape to fill the grid". Verdeel het bord in rechthoeken
   (stukken) die niet overlappen en samen elk vakje bedekken. Elk stuk bevat precies één aanwijzing: een vorm
   (vierkant, liggend, staand, of "elke vorm") en soms een getal: dan moet het stuk precies zo groot zijn.
   Een stuk van één vakje bestaat niet.
   Een puzzel: { R, C, aanw:[{ cel, vorm:"any"|"square"|"wide"|"tall", n:getal|null }], opl:[rechthoek per aanwijzing] }
   Een rechthoek: { r, c, h, w }, een stuk op het bord: { cellen:[…] }. Geen DOM: draait ook in Node (scripts/test_patches.js). */
(function(root){
"use strict";

/* De echte puzzels, uit het archief van awa.games. a: [vakje, vorm, getal of null]. */
const ECHT = [
  { nr:43, datum:"2026-04-29", N:6, a:[[4,"any",9],[7,"wide",null],[28,"square",null],[31,"any",12]] },
  { nr:44, datum:"2026-04-30", N:7, a:[[2,"wide",2],[6,"any",2],[8,"any",4],[12,"square",4],[14,"any",3],[18,"tall",6],[22,"wide",2],[26,"wide",2],[30,"square",9],[34,"any",3],[36,"square",4],[40,"any",2],[42,"any",2],[46,"wide",4]] },
  { nr:45, datum:"2026-05-01", N:6, a:[[5,"any",6],[7,"square",4],[14,"tall",4],[21,"wide",6],[28,"any",null],[30,"any",8]] },
  { nr:46, datum:"2026-05-02", N:8, a:[[4,"wide",null],[10,"wide",null],[16,"any",8],[21,"any",10],[33,"any",3],[38,"any",14],[44,"tall",null],[50,"square",null]] },
  { nr:47, datum:"2026-05-03", N:8, a:[[1,"any",2],[7,"any",null],[10,"any",3],[11,"any",4],[20,"any",4],[31,"any",null],[32,"any",null],[43,"any",5],[52,"any",6],[53,"any",7],[56,"any",null],[62,"any",8]] },
  { nr:48, datum:"2026-05-04", N:6, a:[[1,"any",6],[6,"any",2],[8,"any",2],[16,"tall",3],[21,"square",4],[23,"tall",5],[25,"tall",6],[30,"wide",2],[32,"wide",6]] },
  { nr:49, datum:"2026-05-05", N:7, a:[[7,"tall",2],[9,"tall",12],[11,"tall",6],[13,"tall",4],[35,"any",null],[37,"any",null],[39,"any",null],[41,"any",null]] },
  { nr:50, datum:"2026-05-06", N:6, a:[[0,"square",4],[4,"square",null],[8,"any",5],[12,"tall",6],[23,"any",2],[27,"tall",null],[31,"any",4],[35,"any",4]] },
  { nr:51, datum:"2026-05-07", N:7, a:[[8,"square",null],[9,"any",null],[11,"any",4],[12,"square",null],[15,"any",4],[19,"any",4],[29,"any",2],[33,"any",6],[36,"square",null],[37,"any",8],[39,"any",null],[40,"square",null]] },
  { nr:52, datum:"2026-05-08", N:7, a:[[0,"any",4],[5,"any",5],[8,"any",4],[12,"any",2],[16,"tall",6],[19,"square",4],[29,"wide",2],[32,"tall",12],[36,"any",2],[40,"any",3],[43,"any",2],[48,"any",3]] },
  { nr:53, datum:"2026-05-09", N:8, a:[[2,"square",null],[3,"square",null],[20,"wide",null],[24,"wide",3],[28,"wide",2],[31,"tall",null],[32,"square",null],[35,"wide",4],[39,"square",4],[43,"wide",null],[60,"wide",null],[61,"wide",null]] },
  { nr:54, datum:"2026-05-10", N:8, a:[[2,"any",5],[5,"any",3],[8,"any",12],[15,"any",15],[48,"wide",null],[55,"tall",null],[58,"wide",null],[61,"square",null]] },
  { nr:55, datum:"2026-05-11", N:6, a:[[7,"wide",10],[12,"tall",6],[13,"tall",null],[22,"square",null],[23,"tall",4],[28,"square",4]] },
  { nr:56, datum:"2026-05-12", N:6, a:[[1,"any",3],[6,"tall",8],[15,"tall",null],[20,"tall",null],[29,"tall",6],[34,"any",5]] },
  { nr:57, datum:"2026-05-13", N:6, a:[[1,"any",5],[3,"any",3],[11,"any",3],[12,"any",3],[14,"wide",null],[21,"square",null],[23,"any",3],[24,"any",3],[32,"any",3],[34,"any",3]] },
  { nr:58, datum:"2026-05-14", N:6, a:[[0,"wide",2],[2,"any",2],[7,"any",2],[12,"any",4],[14,"tall",6],[21,"tall",4],[23,"any",8],[28,"any",3],[33,"any",3],[35,"wide",2]] },
  { nr:59, datum:"2026-05-15", N:8, a:[[9,"any",4],[10,"any",2],[17,"square",null],[18,"any",2],[27,"any",4],[28,"any",16],[35,"wide",null],[36,"any",4],[45,"any",2],[46,"any",2],[53,"wide",null],[54,"any",4]] },
  { nr:60, datum:"2026-05-16", N:8, a:[[4,"any",5],[6,"any",2],[8,"any",3],[10,"any",6],[20,"any",7],[22,"any",9],[24,"tall",null],[26,"any",5],[37,"any",2],[39,"square",null],[41,"any",3],[43,"any",3],[53,"any",2],[55,"any",4],[57,"any",2],[59,"any",2]] },
  { nr:61, datum:"2026-05-17", N:7, a:[[1,"any",3],[8,"any",2],[11,"any",null],[12,"square",null],[21,"any",null],[22,"square",null],[26,"any",9],[27,"any",3],[36,"tall",3],[37,"tall",2],[40,"any",null],[47,"any",null]] },
  { nr:62, datum:"2026-05-18", N:6, a:[[1,"tall",6],[2,"any",8],[11,"square",4],[17,"any",2],[18,"any",2],[24,"tall",2],[33,"any",6],[34,"tall",6]] },
  { nr:63, datum:"2026-05-19", N:6, a:[[0,"any",6],[1,"wide",null],[10,"any",2],[16,"square",null],[19,"tall",null],[25,"any",6],[34,"tall",null],[35,"any",5]] },
  { nr:244, datum:"2026-11-16", N:6, a:[[0,"any",6],[1,"square",4],[10,"any",9],[14,"wide",2],[21,"wide",3],[25,"any",6],[34,"tall",3],[35,"any",3]] },
  { nr:245, datum:"2026-11-17", N:6, a:[[1,"any",3],[2,"any",6],[6,"any",2],[12,"any",4],[23,"tall",null],[29,"wide",null],[33,"square",null],[34,"wide",null]] },
  { nr:246, datum:"2026-11-18", N:6, a:[[0,"wide",6],[7,"tall",null],[14,"wide",6],[21,"wide",null],[28,"wide",6],[35,"tall",null]] },
  { nr:247, datum:"2026-11-19", N:6, a:[[2,"any",3],[4,"any",3],[7,"square",null],[9,"any",3],[11,"any",3],[24,"any",4],[26,"any",4],[28,"square",null],[31,"any",4],[33,"any",4]] },
  { nr:248, datum:"2026-11-20", N:7, a:[[1,"square",null],[5,"any",3],[11,"wide",null],[13,"tall",null],[15,"any",4],[20,"any",2],[22,"square",4],[24,"square",null],[26,"tall",3],[28,"any",5],[33,"any",2],[35,"wide",null],[37,"wide",null],[43,"any",5],[47,"wide",null]] },
  { nr:249, datum:"2026-11-21", N:8, a:[[0,"wide",3],[7,"any",7],[9,"wide",3],[14,"any",null],[18,"any",3],[21,"square",null],[25,"any",3],[30,"tall",null],[33,"any",3],[38,"tall",null],[42,"any",3],[45,"wide",null],[49,"wide",3],[54,"any",null],[56,"tall",3],[63,"any",7]] },
  { nr:250, datum:"2026-11-22", N:8, a:[[2,"any",4],[5,"any",4],[9,"square",null],[15,"any",5],[16,"any",4],[20,"tall",null],[30,"wide",null],[33,"tall",null],[43,"square",null],[47,"any",4],[48,"any",3],[54,"tall",null],[58,"any",4],[61,"any",2]] },
  { nr:251, datum:"2026-11-23", N:6, a:[[0,"wide",2],[5,"any",null],[7,"tall",2],[10,"square",null],[14,"tall",2],[15,"tall",2],[20,"tall",3],[21,"tall",3],[25,"tall",null],[28,"tall",3],[30,"any",null],[35,"tall",3]] },
  { nr:252, datum:"2026-11-24", N:6, a:[[1,"tall",2],[6,"any",2],[8,"square",4],[10,"any",4],[25,"any",6],[27,"tall",6],[29,"any",6],[34,"wide",6]] },
  { nr:253, datum:"2026-11-25", N:7, a:[[12,"wide",null],[15,"any",4],[16,"square",null],[19,"any",6],[29,"wide",null],[32,"square",null],[33,"any",6],[36,"any",4]] },
  { nr:254, datum:"2026-11-26", N:6, a:[[4,"wide",null],[9,"wide",null],[11,"any",5],[16,"any",5],[19,"any",2],[24,"any",5],[26,"tall",null],[31,"tall",null]] },
  { nr:255, datum:"2026-11-27", N:8, a:[[0,"tall",null],[7,"any",8],[11,"square",null],[12,"any",2],[18,"wide",null],[21,"any",6],[26,"wide",null],[29,"any",2],[35,"wide",null],[36,"any",4],[42,"wide",null],[45,"any",4],[50,"tall",null],[53,"any",4],[59,"tall",null],[60,"any",2]] },
  { nr:256, datum:"2026-11-28", N:7, a:[[4,"wide",6],[9,"wide",6],[15,"tall",6],[20,"any",7],[24,"any",3],[28,"any",3],[33,"tall",6],[39,"tall",6],[44,"wide",6]] },
  { nr:257, datum:"2026-11-29", N:7, a:[[0,"any",4],[4,"any",4],[8,"square",4],[10,"square",4],[16,"any",4],[32,"square",null],[38,"square",null],[40,"tall",null],[44,"square",null],[48,"wide",null]] },
  { nr:258, datum:"2026-11-30", N:6, a:[[0,"any",12],[15,"wide",12],[20,"tall",3],[35,"any",9]] },
  { nr:259, datum:"2026-12-01", N:6, a:[[3,"wide",3],[5,"any",4],[8,"any",6],[12,"any",5],[16,"any",2],[19,"any",2],[23,"any",4],[27,"any",6],[30,"any",2],[32,"tall",2]] },
  { nr:260, datum:"2026-12-02", N:6, a:[[2,"any",null],[8,"wide",5],[12,"any",null],[13,"tall",6],[22,"square",null],[23,"any",5],[27,"wide",null],[33,"any",4]] },
  { nr:261, datum:"2026-12-03", N:6, a:[[2,"any",6],[7,"square",null],[12,"any",4],[15,"any",4],[20,"any",8],[23,"any",4],[28,"square",null],[33,"any",2]] },
  { nr:262, datum:"2026-12-04", N:7, a:[[0,"any",2],[2,"any",3],[4,"any",2],[6,"tall",2],[8,"tall",3],[12,"any",3],[14,"any",2],[16,"any",2],[18,"square",4],[20,"any",2],[28,"any",2],[30,"square",4],[32,"any",2],[34,"any",2],[36,"any",3],[40,"wide",3],[42,"wide",2],[44,"any",2],[46,"any",2],[48,"any",2]] },
  { nr:263, datum:"2026-12-05", N:7, a:[[1,"wide",null],[13,"any",null],[14,"any",5],[18,"any",10],[30,"any",15],[34,"any",5],[35,"any",null],[47,"square",null]] },
  { nr:264, datum:"2026-12-06", N:8, a:[[0,"any",4],[3,"wide",null],[7,"tall",null],[14,"wide",null],[18,"square",9],[21,"wide",3],[24,"tall",null],[39,"wide",null],[42,"tall",2],[45,"tall",3],[49,"square",null],[56,"tall",null],[60,"tall",null],[63,"any",6]] }
];

/* De hint-soorten van LinkedIn, met hun eigen uitleg (vertaald). */
const TECHNIEKEN = {
  c2:   { naam:"Moet een vierkant worden",   uitleg:"Het omlijnde stuk moet een vierkant zijn.",                                                                            tip:"Een vierkant-aanwijzing met een half getekend stuk: maak het meteen vierkant, de kleinste die past." },
  c1:   { naam:"Maar één manier om af te maken", uitleg:"Het omlijnde stuk kan maar op één manier af. Met de vakjes die er al liggen, is dit de enige manier.",          tip:"Kijk bij elk half getekend stuk hoeveel kanten het nog op kan. Kan het maar één kant op, teken het dan meteen af." },
  b1:   { naam:"Maar één plek",              uitleg:"Het omlijnde stuk kan maar op één plek. Elke andere plek botst met een andere aanwijzing.",                     tip:"Begin bij grote getallen en strenge vormen in hoeken en langs randen: die passen vaak maar op één manier." },
  a1:   { naam:"Vakje kan maar bij één stuk", uitleg:"Het omlijnde vakje kan alleen bij dit stuk horen. Bij geen enkele andere aanwijzing past het zonder een regel te breken.", tip:"Zoek lege vakjes waar maar één aanwijzing bij kan, vooral in hoeken en achter andere stukken." },
  b2:   { naam:"Vakjes die altijd meedoen",   uitleg:"Alle mogelijke plekken voor dit stuk zijn omlijnd. De gemarkeerde vakjes zitten in elk daarvan, dus die horen zeker bij dit stuk.", tip:"Leg in gedachten alle plekken van een stuk over elkaar: wat altijd bedekt is, kun je al tekenen." },
  fout: { naam:"Fout herstellen",            uitleg:"Je bord had fouten. Het is teruggezet naar de laatste correcte stand.",                                         tip:"Teken een stuk pas als je zeker weet waar het moet; een fout stuk duwt de stukken eromheen ook de verkeerde kant op." }
};

/* ---- willekeur ---- */
function rng(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hash(s){ let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const kies = (a, rnd) => a[Math.floor(rnd() * a.length)];
function schud(a, rnd){ for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---- kleuren zoals LinkedIn: drie paletten, elk geschud met het puzzelnummer, per aanwijzing op volgorde ---- */
const PAL = [["#00AFFF", "#E40101", "#7C4DFF", "#00A651", "#EF6C00", "#0097A7", "#C49000"],
  ["#546E7A", "#6D4C41", "#E91E63", "#E64A19", "#AA00A2", "#00897B", "#3949AB", "#AD1457", "#B87333", "#2E7D32"],
  ["#1A3C8F", "#880E4F", "#8E24AA", "#4A148C", "#558B2F", "#827717", "#A0522D", "#37474F"]];
const lcg = e => (1664525 * e + 0x3c6ef35f) >>> 0;
function schudLinkedIn(lijst, zaad){ const n = lijst.slice(); let l = zaad >>> 0; for(let e = n.length - 1; e > 0; e--){ l = lcg(l); const t = l % (e + 1); [n[e], n[t]] = [n[t], n[e]]; } return n; }
function kleuren(p){
  const id = p.kleurId >>> 0, alle = [...schudLinkedIn(PAL[0], id), ...schudLinkedIn(PAL[1], id + 1), ...schudLinkedIn(PAL[2], id + 2)];
  return p.aanw.map((a, t) => alle[t % alle.length]);
}

/* ---- rechthoeken ---- */
const vakjes = (R, C, { r, c, h, w }) => { const u = []; for(let i = r; i < r + h; i++) for(let j = c; j < c + w; j++) u.push(i * C + j); return u; };
function rechthoekVan(C, cellen){
  const rs = cellen.map(x => (x / C) | 0), cs = cellen.map(x => x % C);
  const r = Math.min(...rs), c = Math.min(...cs);
  return { r, c, h:Math.max(...rs) - r + 1, w:Math.max(...cs) - c + 1 };
}
function vormVan({ h, w }){ return h === w ? "square" : w > h ? "wide" : "tall"; }
function pastBij(a, { h, w }){
  if(h * w < 2) return false;
  if(a.n && a.n !== h * w) return false;
  if(a.vorm === "square" && h !== w) return false;
  if(a.vorm === "wide" && !(w > h)) return false;
  if(a.vorm === "tall" && !(h > w)) return false;
  return true;
}
/* alle plekken voor aanwijzing a: rechthoeken om het vakje heen, zonder andere aanwijzingen of bezette vakjes */
function plekken(p, k, bezet){
  const { R, C } = p, a = p.aanw[k], ar = (a.cel / C) | 0, ac = a.cel % C, uit = [];
  if(!p._andere) p._andere = new Set(p.aanw.map(x => x.cel));
  for(let r0 = 0; r0 <= ar; r0++) for(let r1 = ar; r1 < R; r1++) for(let c0 = 0; c0 <= ac; c0++) for(let c1 = ac; c1 < C; c1++){
    const rh = { r:r0, c:c0, h:r1 - r0 + 1, w:c1 - c0 + 1 };
    if(!pastBij(a, rh)) continue;
    const cel = vakjes(R, C, rh);
    if(cel.some(x => (x !== a.cel && p._andere.has(x)) || (bezet && bezet.has(x)))) continue;
    uit.push(cel);
  }
  return uit;
}

/* ---- oplosser: exacte bedekking, steeds het vakje met de minste mogelijkheden eerst ---- */
function oplossingen(p, max){
  const NN = p.R * p.C, K = p.aanw.length;
  const kand = p.aanw.map((a, k) => plekken(p, k));
  const dekt = Array.from({ length:NN }, () => []);
  kand.forEach((l, k) => l.forEach((cel, i) => cel.forEach(x => dekt[x].push([k, i]))));
  const bezet = new Uint8Array(NN), gebruikt = new Uint8Array(K), keus = new Array(K), uit = [];
  (function zoek(){
    if(uit.length >= max) return;
    let beste = -1, opties = null;
    for(let x = 0; x < NN; x++){
      if(bezet[x]) continue;
      const o = dekt[x].filter(([k, i]) => !gebruikt[k] && kand[k][i].every(y => !bezet[y]));
      if(!opties || o.length < opties.length){ beste = x; opties = o; if(!o.length) break; }
    }
    if(beste < 0){ uit.push(keus.slice()); return; }
    for(const [k, i] of opties){
      const cel = kand[k][i];
      gebruikt[k] = 1; keus[k] = cel; cel.forEach(y => bezet[y] = 1);
      zoek();
      gebruikt[k] = 0; cel.forEach(y => bezet[y] = 0);
      if(uit.length >= max) return;
    }
  })();
  return uit;
}
const gelijk = (a, b) => a.length === b.length && [...a].sort((x, y) => x - y).join() === [...b].sort((x, y) => x - y).join();

/* ---- bord: getekende stukken { cellen } ---- */
function aanwIn(p, cellen){ return p.aanw.findIndex(a => cellen.includes(a.cel)); }
function aantalAanw(p, cellen){ return p.aanw.filter(a => cellen.includes(a.cel)).length; }
/* fout volgens de oplossing (zo bepaalt LinkedIn of een hint eerst moet terugzetten) */
function botstMetOplossing(p, stukken){
  return stukken.some(s => { const k = aanwIn(p, s.cellen); return k < 0 || s.cellen.some(x => !p.opl[k].includes(x)); });
}
/* fout volgens de regels, voor de meldingen van LinkedIn bij een getekend stuk */
function regelFout(p, cellen){
  const k = aanwIn(p, cellen); if(k < 0) return null;
  const a = p.aanw[k], rh = rechthoekVan(p.C, cellen), n = cellen.length;
  if(a.n && n !== a.n) return n > a.n ? `Oeps! Dit stuk mag maar ${a.n} vakjes hebben.` : `Oeps! Dit stuk moet precies ${a.n} vakjes hebben.`;
  const v = vormVan(rh);
  if(a.vorm === "square" && v !== "square") return "Oeps! Dit stuk moet een vierkant zijn.";
  if(a.vorm === "wide" && v !== "wide") return v === "square" ? "Oeps! Dit stuk moet liggend zijn (▬), geen vierkant." : "Oeps! Dit stuk moet liggend zijn (▬), niet staand (▮).";
  if(a.vorm === "tall" && v !== "tall") return v === "square" ? "Oeps! Dit stuk moet staand zijn (▮), geen vierkant." : "Oeps! Dit stuk moet staand zijn (▮), niet liggend (▬).";
  return null;
}
function opgelost(p, stukken){
  if(stukken.length !== p.aanw.length) return false;
  return p.opl.every(o => stukken.some(s => gelijk(s.cellen, o)));
}

/* ---- de hint van LinkedIn, stap voor stap nagebouwd ----
   Per aanwijzing: de plekken die nog kunnen (niet over andere aanwijzingen of andere stukken heen). Heeft de
   aanwijzing al een stuk dat niet de oplossing is, dan alleen plekken die dat stuk helemaal bevatten.
   Volgorde: c2 (half vierkant), c1 (half stuk, één manier), b1 (één plek), a1 (leeg vakje, één aanwijzing),
   b2 (vakjes in alle plekken). Geeft { type, licht:[vakjes], rand:[[vakjes]…], stukken:nieuwe stukken } of null. */
function zoekHint(p, stukken){
  const { C, R } = p, NN = R * C;
  const info = p.aanw.map((a, k) => {
    const eigen = stukken.find(s => s.cellen.includes(a.cel)) || null;
    const bezet = new Set();
    for(const s of stukken){ const j = aanwIn(p, s.cellen); if(j >= 0 && j !== k) s.cellen.forEach(x => bezet.add(x)); }
    const alle = plekken(p, k, bezet);
    if(!eigen) return { k, a, plaats:alle, eigen:null };
    if(gelijk(eigen.cellen, p.opl[k])) return null;
    return { k, a, plaats:alle.filter(pl => eigen.cellen.every(x => pl.includes(x))), eigen };
  });
  const bedekt = new Set(stukken.flatMap(s => s.cellen));
  const vervang = (cellen, k, eigen) => { const nieuw = { cellen }; return eigen ? stukken.map(s => s === eigen ? nieuw : s) : [...stukken.filter(s => !s.cellen.includes(p.aanw[k].cel)), nieuw]; };
  for(const i of info){
    if(!i || i.a.vorm !== "square" || !i.eigen || !i.plaats.length) continue;
    const rh = rechthoekVan(C, i.eigen.cellen);
    if(rh.h === rh.w) continue;
    /* LinkedIn neemt het eerste kleinste vierkant; dat is niet altijd het goede. Hier: bij gelijke grootte het
       vierkant dat in de oplossing past, en anders het kleinste dat in de oplossing past. */
    const inOpl = i.plaats.filter(pl => pl.every(x => p.opl[i.k].includes(x)));
    const uit = inOpl.length ? inOpl : i.plaats;
    const kl = uit.reduce((x, y) => x.length <= y.length ? x : y);
    return { type:"c2", k:i.k, licht:kl, rand:[[i.a.cel]], stukken:vervang(kl, i.k, i.eigen) };
  }
  for(const i of info){
    if(!i || !i.eigen || i.plaats.length !== 1) continue;
    const pl = i.plaats[0];
    if(!pl.some(x => !i.eigen.cellen.includes(x))) continue;
    return { type:"c1", k:i.k, licht:pl, rand:[[i.a.cel]], stukken:vervang(pl, i.k, i.eigen) };
  }
  for(const i of info){
    if(!i || i.eigen || i.plaats.length !== 1) continue;
    return { type:"b1", k:i.k, licht:i.plaats[0], rand:[[i.a.cel]], stukken:vervang(i.plaats[0], i.k, null) };
  }
  const aanwCel = new Set(p.aanw.map(a => a.cel));
  for(let t = 0; t < NN; t++){
    if(bedekt.has(t) || aanwCel.has(t)) continue;
    const kan = info.filter(i => i && i.plaats.some(pl => pl.includes(t)));
    if(kan.length !== 1) continue;
    const i = kan[0], met = i.plaats.filter(pl => pl.includes(t));
    const zeker = met[0].filter(x => met.every(pl => pl.includes(x)));
    const alleenAanw = zeker.length === 1 && zeker[0] === i.a.cel, nieuw = !i.eigen || zeker.some(x => !i.eigen.cellen.includes(x));
    if(zeker.length && !alleenAanw && nieuw){
      const vak = vakjes(R, C, rechthoekVan(C, [t, ...(i.eigen ? i.eigen.cellen : [i.a.cel])]));
      return { type:"a1", k:i.k, licht:vak, rand:[[t]], stukken:vervang(vak, i.k, i.eigen) };
    }
  }
  for(const i of info){
    if(!i || i.plaats.length < 2) continue;
    const zeker = i.plaats[0].filter(x => i.plaats.every(pl => pl.includes(x)));
    const alleenAanw = zeker.length === 1 && zeker[0] === i.a.cel, nieuw = !i.eigen || zeker.some(x => !i.eigen.cellen.includes(x));
    if(zeker.length && !alleenAanw && nieuw) return { type:"b2", k:i.k, licht:zeker, rand:i.plaats, stukken:vervang(zeker, i.k, i.eigen) };
  }
  return null;
}
/* Lost steeds de hint volgen de puzzel op? Zo ja, dan kan een speler nooit vastlopen zonder hulp. */
function hintOplosbaar(p){
  let st = [];
  for(let n = 0; n < 4 * p.aanw.length + 10 && !opgelost(p, st); n++){
    const h = zoekHint(p, st);
    if(!h) return false;
    st = h.stukken;
    if(botstMetOplossing(p, st)) return false;
  }
  return opgelost(p, st);
}
/* soort stap voor de analyse: welke hint zou LinkedIn hier geven? */
function techniek(p, stukken){
  if(botstMetOplossing(p, stukken)) return "fout";
  const h = zoekHint(p, stukken);
  return h ? h.type : "b2";
}

/* ---- generator in de stijl van de echte puzzels ----
   De laatste drie weken (#244–#264) per weekdag:
     ma 6×6, 4–12 stukken (#244, #251, #258)       di 6×6, 8–10 stukken (#245, #252, #259)
     wo 6×6 of 7×7, 6–8 stukken (#246, #253, #260) do 6×6, 8–10 stukken (#247, #254, #261)
     vr 7×7 of 8×8, 15–20 stukken (#248, #255, #262) za 7×7 of 8×8, 8–16 stukken (#249, #256, #263)
     zo 7×7 of 8×8, 10–14 stukken (#250, #257, #264)
   20 van de 21 hebben de aanwijzingen 180° draaisymmetrisch; driekwart van de aanwijzingen staat in een hoek
   van zijn stuk. Ongeveer de helft van de aanwijzingen is "elke vorm", en zo'n 60 tot 70% heeft een getal. */
const DAGEN = [
  { naam:"Maandag",   kort:"Ma", N:[6],       stukken:[6, 12],  label:"makkelijk", klein:"licht",  zoals:"#244, #251 en #258" },
  { naam:"Dinsdag",   kort:"Di", N:[6],       stukken:[8, 10],  label:"makkelijk", klein:"licht",  zoals:"#245, #252 en #259" },
  { naam:"Woensdag",  kort:"Wo", N:[6, 6, 7], stukken:[6, 8],   label:"gemiddeld", klein:"middel", zoals:"#246, #253 en #260" },
  { naam:"Donderdag", kort:"Do", N:[6],       stukken:[8, 10],  label:"gemiddeld", klein:"middel", zoals:"#247, #254 en #261" },
  { naam:"Vrijdag",   kort:"Vr", N:[7, 8, 7], stukken:[14, 20], label:"pittig",    klein:"pittig", zoals:"#248, #255 en #262" },
  { naam:"Zaterdag",  kort:"Za", N:[8, 7, 7], stukken:[8, 16],  label:"pittig",    klein:"pittig", zoals:"#249, #256 en #263" },
  { naam:"Zondag",    kort:"Zo", N:[8, 7, 8], stukken:[10, 14], label:"moeilijk",  klein:"zwaar",  zoals:"#250, #257 en #264" }
];

/* symmetrische aanwijsplekken kiezen en het bord eromheen in rechthoeken verdelen */
function verdeel(N, K, rnd){
  const NN = N * N, rot = i => NN - 1 - i;
  const plek = new Set();
  const paren = schud([...Array(NN).keys()].filter(i => i < rot(i)), rnd);
  if(K % 2 && N % 2) plek.add((NN - 1) / 2);
  for(const i of paren){ if(plek.size + 2 > K) break; plek.add(i); plek.add(rot(i)); }
  if(plek.size !== K) return null;
  const zaad = new Int16Array(NN).fill(-1);
  [...plek].forEach((c, k) => zaad[c] = k);
  const bezet = new Uint8Array(NN), stuk = [];
  let pogingen = 0;
  const ok = (function vul(){
    if(++pogingen > 20000) return false;
    let x = 0; while(x < NN && bezet[x]) x++;
    if(x === NN) return true;
    const r0 = (x / N) | 0, c0 = x % N, opties = [];
    for(let h = 1; r0 + h <= N; h++) for(let w = 1; c0 + w <= N; w++){
      if(h * w < 2 || h * w > 16) continue;
      const cel = vakjes(N, N, { r:r0, c:c0, h, w });
      if(cel.some(y => bezet[y])) continue;
      const z = cel.filter(y => zaad[y] >= 0);
      if(z.length !== 1) continue;
      opties.push(cel);
    }
    /* kleinere stukken iets vaker, zoals bij LinkedIn (meestal 2 tot 6 vakjes) */
    schud(opties, rnd).sort((a, b) => (a.length + rnd() * 6) - (b.length + rnd() * 6));
    for(const cel of opties){
      cel.forEach(y => bezet[y] = 1); stuk.push(cel);
      if(vul()) return true;
      cel.forEach(y => bezet[y] = 0); stuk.pop();
    }
    return false;
  })();
  if(!ok) return null;
  return stuk.map(cel => ({ cellen:cel, cel:cel.find(y => zaad[y] >= 0) }));
}
function genereer(N, D, rnd, kleurId){
  for(let poging = 0; poging < 60; poging++){
    const K = D.stukken[0] + Math.floor(rnd() * (D.stukken[1] - D.stukken[0] + 1));
    const stukken = verdeel(N, K, rnd);
    if(!stukken) continue;
    /* aanwijzing in een hoek van het stuk, als dat kan (driekwart bij LinkedIn): verdeel() legde hem willekeurig */
    stukken.sort((a, b) => a.cel - b.cel);
    const p = { R:N, C:N, kleurId, aanw:stukken.map(s => ({ cel:s.cel, vorm:vormVan(rechthoekVan(N, s.cellen)), n:s.cellen.length })), opl:stukken.map(s => s.cellen) };
    if(oplossingen(p, 2).length !== 1) continue;
    /* informatie weghalen zolang de oplossing uniek blijft, met de verhoudingen van LinkedIn (#244–#264):
       de helft wordt "elke vorm" (en houdt dan bijna altijd zijn getal); een vorm houdt zijn getal
       bij een vierkant in 29%, liggend 45% en staand 52% van de gevallen. */
    const houdGetal = { square:.29, wide:.45, tall:.52 };
    const uniek = () => { p._andere = null; return oplossingen(p, 2).length === 1; };
    for(const k of schud(p.aanw.map((a, k) => k), rnd)){
      const a = p.aanw[k], v = a.vorm, n = a.n;
      if(rnd() < .5){
        a.vorm = "any";
        if(rnd() < .07) a.n = null;
        if(!uniek()){ a.vorm = v; a.n = n; }
      } else if(rnd() > houdGetal[v]){
        a.n = null;
        if(!uniek()) a.n = n;
      }
    }
    if(!hintOplosbaar(p)) continue;
    return p;
  }
  return null;
}
function genereerDag(dag, seed){
  const rnd = rng(seed), D = DAGEN[dag];
  for(let k = 0; k < 10; k++){
    const p = genereer(kies(D.N, rnd), D, rnd, seed % 100000);
    if(p){ p.dag = dag; return p; }
  }
  return null;
}
function echtePuzzel(nr){
  const e = ECHT.find(x => x.nr === nr);
  if(!e) return null;
  const p = { R:e.N, C:e.N, kleurId:e.nr, aanw:e.a.map(([cel, vorm, n]) => ({ cel, vorm, n })), echt:e };
  p.opl = oplossingen(p, 1)[0];
  return p;
}
function naamCel(p, i){ return `rij ${((i / p.C) | 0) + 1}, kolom ${i % p.C + 1}`; }

const api = { ECHT, DAGEN, TECHNIEKEN, rng, hash, kleuren, vakjes, rechthoekVan, vormVan, pastBij, plekken, oplossingen, gelijk, aanwIn, aantalAanw,
  botstMetOplossing, regelFout, opgelost, zoekHint, hintOplosbaar, techniek, genereerDag, echtePuzzel, naamCel };
if(typeof module !== "undefined" && module.exports) module.exports = api;
else root.PatchesLogica = api;
})(typeof self !== "undefined" ? self : this);
