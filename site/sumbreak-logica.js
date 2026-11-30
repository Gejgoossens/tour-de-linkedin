/* Sumbreak: puzzelgenerator en oplosser.
   Regels (zoals LinkedIn ze geeft): "Drag to combine matching neighbor cells. Repeat until one cell remains."
   Sleep een tegel op een buur met hetzelfde getal (boven, onder, links of rechts, niet schuin). De som
   komt op de tegel waar je hem op loslaat; het vakje waar je vandaan kwam blijft leeg. Tegels schuiven
   nooit, en over een leeg vakje heen kan niets samen. Je wint als er één tegel over is.
   Een puzzel wordt achterstevoren gemaakt: begin met één tegel en splits hem steeds in twee gelijke
   helften op een leeg buurvakje. Zo is elke puzzel oplosbaar. De oplosser zoekt per stand welke zetten
   nog tot één tegel kunnen leiden (voor hints, foute zetten en de analyse achteraf).
   Geen DOM: dit bestand draait ook in Node (zie scripts/test_sumbreak.js). */
(function(root){
"use strict";

const TECHNIEKEN = {
  kleinste: { naam:"Kleinste tegel",      tip:"Begin bij de kleinste getallen. Zo'n tegel kan alleen met een gelijke buur samen, want buren worden nooit kleiner. Heeft hij maar één gelijke buur, dan ligt die zet vast." },
  enige:    { naam:"Enige uitweg",        tip:"Soms loopt elke zet op één na vast. Loop dan per tegel na wie nog met wie kan, en begin bij tegels met maar één mogelijke partner." },
  richting: { naam:"Goede kant op",       tip:"De som komt op de tegel waar je naartoe sleept en het andere vakje wordt een gat. Kies de kant waar de som later een gelijke buur heeft, en laat geen gat vallen dat een tegel insluit of het bord in tweeën knipt." },
  vrij:     { naam:"Van klein naar groot", tip:"Er lagen meerdere goede zetten. Werk van klein naar groot en houd alle tegels in één aaneengesloten groep." },
  fout:     { naam:"Fout herstellen",     tip:"De stand liep al vast door een eerdere zet. Maak zetten ongedaan tot het weer kan; hoe eerder je dat ziet, hoe minder tijd het kost." }
};

/* ---- willekeur met een zaadje, zodat de dagpuzzel voor iedereen gelijk is ---- */
function rng(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hash(s){ let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* ---- het bord ----
   Een puzzel: { R, C, vorm, start }. vorm[i] is 1 voor een vakje van het bord en 0 voor een gat in de vorm.
   Een stand is een array met per vakje het getal, 0 voor leeg. Een zet is [van, naar]. */
function buren(p, i){
  if(!p._buren){
    p._buren = [];
    for(let j = 0; j < p.R * p.C; j++){
      const r = (j / p.C) | 0, c = j % p.C, b = [];
      if(r > 0) b.push(j - p.C);
      if(c > 0) b.push(j - 1);
      if(c < p.C - 1) b.push(j + 1);
      if(r < p.R - 1) b.push(j + p.C);
      p._buren.push(b.filter(k => p.vorm[k]));
    }
  }
  return p._buren[i];
}
function tegels(st){ const uit = []; for(let i = 0; i < st.length; i++) if(st[i]) uit.push(i); return uit; }
function zetten(p, st){
  const uit = [];
  for(let i = 0; i < st.length; i++) if(st[i]) for(const j of buren(p, i)) if(st[j] === st[i]) uit.push([i, j]);
  return uit;
}
function doe(st, [van, naar]){ const n = st.slice(); n[naar] = st[naar] * 2; n[van] = 0; return n; }
function kanZet(st, van, naar, p){ return st[van] && st[van] === st[naar] && buren(p, van).includes(naar); }

/* Waarom kan deze stand nooit meer op één tegel eindigen? Snelle redenen die een mens kan zien.
   null = geen snelle reden (dan kan het nog, of loopt het pas later vast). */
function blokkade(p, st){
  const t = tegels(st);
  if(t.length <= 1) return null;
  /* tegels zitten nooit vast aan een buur die groter is: buren worden alleen groter */
  for(const i of t){
    const bt = buren(p, i).filter(j => st[j]);
    if(!bt.length) return { soort:"alleen", cel:i };
    if(bt.every(j => st[j] > st[i])) return { soort:"ingesloten", cel:i, buren:bt };
  }
  /* alle tegels moeten één aaneengesloten groep vormen */
  const gezien = new Set([t[0]]), rij = [t[0]];
  while(rij.length){ const i = rij.pop(); for(const j of buren(p, i)) if(st[j] && !gezien.has(j)){ gezien.add(j); rij.push(j); } }
  if(gezien.size < t.length) return { soort:"gesplitst", groep:[...gezien], rest:t.filter(i => !gezien.has(i)) };
  /* de kleinste tegels kunnen alleen met elkaar: daar moeten er een even aantal van zijn */
  const min = Math.min(...t.map(i => st[i])), klein = t.filter(i => st[i] === min);
  if(klein.length % 2) return { soort:"oneven", waarde:min, cellen:klein };
  return null;
}

/* Kan deze stand nog tot één tegel leiden?
   Twee feiten maken dit snel. Zetten op verschillende tegels hangen niet van elkaar af (tegels schuiven
   nooit), dus hun volgorde kun je omwisselen. En een tegel met het kleinste getal kan alleen met een
   gelijke buur samen. Dus mag je altijd eerst de kleinste tegels koppelen: kies de kleinste tegel met
   de minste gelijke buren en probeer alleen zijn partners, elk in beide richtingen. */
function maakOplosser(p){
  const dood = new Set(), goed = new Set();
  function kan(st){
    const t = tegels(st);
    if(t.length <= 1) return true;
    const k = st.join(",");
    if(dood.has(k)) return false;
    if(goed.has(k)) return true;
    if(blokkade(p, st)){ dood.add(k); return false; }
    const min = Math.min(...t.map(i => st[i]));
    let a = -1, partners = null;
    for(const i of t){
      if(st[i] !== min) continue;
      const g = buren(p, i).filter(j => st[j] === min);
      if(!partners || g.length < partners.length){ a = i; partners = g; }
    }
    for(const b of partners) if(kan(doe(st, [a, b])) || kan(doe(st, [b, a]))){ goed.add(k); return true; }
    dood.add(k);
    return false;
  }
  return kan;
}
function oplosser(p){ return p._kan || (p._kan = maakOplosser(p)); }
function oplosbaar(p, st){ return oplosser(p)(st); }
function veilig(p, st){ const kan = oplosser(p); return zetten(p, st).filter(m => kan(doe(st, m))); }

/* ---- hint: de makkelijkste goede zet en waarom ---- */
function stap(p, st){
  const t = tegels(st);
  if(t.length <= 1) return null;
  const alle = zetten(p, st), goed = veilig(p, st);
  if(!goed.length) return { type:"vast", blok:blokkade(p, st), geenZet:!alle.length };
  const isGoed = (a, b) => goed.some(m => m[0] === a && m[1] === b);
  const min = Math.min(...t.map(i => st[i]));
  /* een kleinste tegel met precies één gelijke buur: dat paar moet samen */
  for(const i of t){
    if(st[i] !== min) continue;
    const gelijk = buren(p, i).filter(j => st[j] === min);
    if(gelijk.length !== 1) continue;
    const j = gelijk[0];
    const m = isGoed(i, j) ? [i, j] : isGoed(j, i) ? [j, i] : null;
    if(!m) continue;
    const andersom = !isGoed(m[1], m[0]);
    return { type:"kleinste", zet:m, cel:i, waarde:min, andersom, waarom:andersom ? blokkade(p, doe(st, [m[1], m[0]])) : null };
  }
  /* liefst een zet waarbij de andere kant op slechter is: dan valt er iets te leren */
  const paren = new Set(alle.map(([a, b]) => a < b ? `${a}-${b}` : `${b}-${a}`)).size;
  const ordening = goed.slice().sort((a, b) => st[a[0]] - st[b[0]]);
  if(goed.length === 1 || new Set(goed.map(([a, b]) => a < b ? `${a}-${b}` : `${b}-${a}`)).size === 1 && paren > 1){
    const m = ordening[0];
    return { type:"enige", zet:m, waarde:st[m[0]], andersom:!isGoed(m[1], m[0]), mogelijk:alle.length, goedAantal:goed.length, waarom:!isGoed(m[1], m[0]) ? blokkade(p, doe(st, [m[1], m[0]])) : null };
  }
  for(const m of ordening) if(!isGoed(m[1], m[0])) return { type:"richting", zet:m, waarde:st[m[0]], andersom:true, waarom:blokkade(p, doe(st, [m[1], m[0]])) };
  const m = ordening[0];
  return { type:"vrij", zet:m, waarde:st[m[0]], andersom:false, aantal:goed.length };
}
function techniek(h){ return !h || h.type === "vast" ? "fout" : h.type; }

/* ---- beschrijvingen ---- */
function naamCel(p, i){ return `rij ${((i / p.C) | 0) + 1}, kolom ${i % p.C + 1}`; }
function richtingNaam(p, van, naar){
  const d = naar - van;
  return d === 1 ? "naar rechts" : d === -1 ? "naar links" : d === p.C ? "naar beneden" : "naar boven";
}
function blokTekst(p, st, b){
  if(!b) return "Dan blijft er geen volgorde over die op één tegel eindigt.";
  if(b.soort === "alleen") return `Dan staat de ${st[b.cel]} op ${naamCel(p, b.cel)} los van de rest en kan hij nergens meer heen.`;
  if(b.soort === "ingesloten") return `Dan is de ${st[b.cel]} op ${naamCel(p, b.cel)} ingesloten: al zijn buren zijn groter, en buren worden nooit meer kleiner.`;
  if(b.soort === "gesplitst") return "Dan valt het bord in twee losse groepen uiteen, en over een gat heen kan niets samen.";
  if(b.soort === "oneven") return `Dan blijven er ${b.cellen.length} tegels van ${b.waarde} over. De kleinste tegels kunnen alleen met elkaar, dus er blijft er altijd één over.`;
  return "";
}
/* uitleg bij een hint; st is de stand vóór de zet */
function beschrijf(p, st, h){
  const [van, naar] = h.zet, v = st[van];
  const zet = `Sleep de ${v} op ${naamCel(p, van)} ${richtingNaam(p, van, naar)} op de ${v} ernaast: daar komt ${v * 2}.`;
  const omgekeerd = h.andersom ? ` Andersom slepen kan niet: ${blokTekst(p, doe(st, [naar, van]), h.waarom).replace(/^Dan /, "dan ")}` : "";
  if(h.type === "kleinste") return `${v} is het kleinste getal op het bord en de ${v} op ${naamCel(p, h.cel)} heeft maar één gelijke buur. Die twee moeten dus samen. ${zet}${omgekeerd}`;
  if(h.type === "enige") return `Van de ${h.mogelijk} mogelijke zetten ${h.goedAantal === 1 ? "loopt alleen deze niet vast" : "lopen alleen deze twee tegels samen niet vast"}. ${zet}${omgekeerd}`;
  if(h.type === "richting") return `Deze twee ${v}'s kunnen samen, maar het maakt uit welke kant op. ${zet}${omgekeerd}`;
  if(h.type === "vrij") return `Er zijn ${h.aantal} goede zetten. Begin bij de kleinste getallen. ${zet}`;
  return "";
}

/* ---- generator ---- */
/* Eigen opbouw over de week, net als bij de andere trainingen: LinkedIn geeft zelf geen schaal.
   R×C bord, gaten in de vorm, startgetal 2^k (keer een oneven grondtal), en een slagingskans:
   hoe vaak lukt de puzzel als je willekeurig goede-of-foute zetten doet? Lager is moeilijker. */
const DAGEN = [
  { naam:"Maandag",   kort:"Ma", R:3, C:3, gaten:[0, 0], k:[6, 7],  grond:[1],    kans:[.25, 1],    label:"makkelijk",     klein:"licht" },
  { naam:"Dinsdag",   kort:"Di", R:3, C:4, gaten:[0, 0], k:[7, 8],  grond:[1],    kans:[.12, .45],  label:"makkelijk",     klein:"licht" },
  { naam:"Woensdag",  kort:"Wo", R:4, C:4, gaten:[0, 2], k:[7, 8],  grond:[1],    kans:[.05, .25],  label:"gemiddeld",     klein:"middel" },
  { naam:"Donderdag", kort:"Do", R:4, C:4, gaten:[0, 0], k:[8, 9],  grond:[1, 3], kans:[.02, .12],  label:"gemiddeld",     klein:"middel" },
  { naam:"Vrijdag",   kort:"Vr", R:4, C:5, gaten:[0, 2], k:[8, 9],  grond:[1, 3], kans:[.008, .06], label:"pittig",        klein:"pittig" },
  { naam:"Zaterdag",  kort:"Za", R:5, C:5, gaten:[1, 3], k:[9, 10], grond:[1, 3], kans:[.002, .03], label:"moeilijk",      klein:"zwaar" },
  { naam:"Zondag",    kort:"Zo", R:5, C:5, gaten:[0, 1], k:[9, 10], grond:[1, 3], kans:[0, .012],   label:"heel moeilijk", klein:"zwaar" }
];
const tussen = (x, [a, b]) => x < a ? a - x : x > b ? x - b : 0;
const kies = (a, rnd) => a[Math.floor(rnd() * a.length)];

function maakVorm(R, C, gaten, rnd){
  for(let poging = 0; poging < 50; poging++){
    const vorm = new Uint8Array(R * C).fill(1);
    /* gaten liever aan de rand, zoals een uitgehapte vorm */
    for(let g = 0; g < gaten; g++){
      const rand = [];
      for(let i = 0; i < R * C; i++){
        const r = (i / C) | 0, c = i % C;
        if(vorm[i] && (r === 0 || c === 0 || r === R - 1 || c === C - 1 || rnd() < .3)) rand.push(i);
      }
      vorm[kies(rand, rnd)] = 0;
    }
    /* de vorm moet aaneengesloten zijn */
    const cellen = tegels(vorm), gezien = new Set([cellen[0]]), rij = [cellen[0]];
    const p = { R, C, vorm };
    while(rij.length){ const i = rij.pop(); for(const j of buren(p, i)) if(!gezien.has(j)){ gezien.add(j); rij.push(j); } }
    if(gezien.size === cellen.length) return vorm;
  }
  return new Uint8Array(R * C).fill(1);
}

/* splits achterstevoren tot de hele vorm vol tegels ligt */
function splits(p, wortel, grond, rnd){
  const cellen = tegels(p.vorm), st = new Array(p.R * p.C).fill(0);
  st[kies(cellen, rnd)] = wortel;
  for(let n = 1; n < cellen.length; n++){
    const opties = [];
    let som = 0;
    for(const i of tegels(st)){
      if(st[i] / grond % 2) continue;   // niet meer deelbaar zonder breuk
      for(const j of buren(p, i)) if(!st[j]){
        /* grote tegels splitsen we liever, maar niet altijd: zo krijg je een mengeling van getallen */
        const w = Math.pow(st[i] / grond, .6);
        opties.push([i, j, w]); som += w;
      }
    }
    if(!opties.length) return null;
    let x = rnd() * som, o = opties[0];
    for(const k of opties){ x -= k[2]; if(x <= 0){ o = k; break; } }
    st[o[0]] /= 2; st[o[1]] = st[o[0]];
  }
  return st;
}

/* Hoe vaak lukt het als je steeds een willekeurige zet doet met de kleinste tegels, en alleen de zetten
   overslaat die meteen zichtbaar vastlopen (een ingesloten tegel, een gesplitst bord)?
   Dat is wat een redelijke speler doet zonder verder vooruit te denken. Lager is moeilijker. */
function slagingskans(p, rnd, keer){
  let raak = 0;
  for(let k = 0; k < keer; k++){
    let st = p.start;
    for(;;){
      const z = zetten(p, st);
      if(!z.length) break;
      const min = Math.min(...z.map(m => st[m[0]])), klein = z.filter(m => st[m[0]] === min);
      const zicht = klein.filter(m => !blokkade(p, doe(st, m))), keus = zicht.length ? zicht : klein;
      st = doe(st, keus[Math.floor(rnd() * keus.length)]);
    }
    if(tegels(st).length === 1) raak++;
  }
  return raak / keer;
}

function genereerDag(dag, seed){
  const rnd = rng(seed), D = DAGEN[dag];
  let best = null;
  for(let poging = 0; poging < 60; poging++){
    const gaten = D.gaten[0] + Math.floor(rnd() * (D.gaten[1] - D.gaten[0] + 1));
    const vorm = maakVorm(D.R, D.C, gaten, rnd);
    const grond = kies(D.grond, rnd), k = D.k[0] + Math.floor(rnd() * (D.k[1] - D.k[0] + 1));
    const p = { R:D.R, C:D.C, vorm, grond };
    const st = splits(p, grond * Math.pow(2, k), grond, rnd);
    if(!st) continue;
    /* geen tegels van 1: die ogen niet als LinkedIn */
    if(st.some(v => v === 1)) continue;
    p.start = st;
    p.kans = slagingskans(p, rnd, 300);
    const mis = tussen(p.kans, D.kans);
    p.raak = !mis;
    if(!mis) return p;
    if(!best || mis < best.mis){ best = p; best.mis = mis; }
  }
  return best;
}

const api = { DAGEN, TECHNIEKEN, genereerDag, rng, hash, buren, tegels, zetten, doe, kanZet, blokkade, oplosbaar, veilig, stap, techniek, beschrijf, blokTekst, naamCel, richtingNaam, slagingskans };
if(typeof module !== "undefined" && module.exports) module.exports = api;
else root.SumbreakLogica = api;
})(typeof self !== "undefined" ? self : this);
