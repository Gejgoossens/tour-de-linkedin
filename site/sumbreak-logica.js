/* Sumbreak: regels, oplosser, generator en de echte LinkedIn-puzzels.
   Regels zoals de spelcode van LinkedIn ze toepast ("Drag to combine matching neighbor cells. Repeat
   until one cell remains."):
   - Je sleept een cel op een buur: boven, onder, links of rechts, nooit schuin.
   - Twee getallen kunnen alleen samen als ze gelijk zijn; dan wordt het hun som.
   - Een joker (×2, ×4, of +n) past op elk getal, in beide richtingen: het getal wordt vermenigvuldigd
     of opgehoogd. Twee jokers kunnen niet samen.
   - Het resultaat komt op de cel waar je loslaat; de cel waar je vandaan kwam wordt leeg. Cellen
     schuiven nooit, en sommige puzzels beginnen al met lege vakjes.
   - Je wint als er precies één cel over is en dat een getal is.
   Een stand is een array met per vakje: een getal (> 0), 0 voor leeg, of een joker (< 0):
   ×k is -k, +k is -(1000 + k). Een zet is [van, naar].
   Geen DOM: dit bestand draait ook in Node (zie scripts/test_sumbreak.js). */
(function(root){
"use strict";

/* De echte puzzels van LinkedIn, overgenomen uit het archief van awa.games en voor #13 nagekeken op
   linkedin.com/games/sumbreak. Nieuwe puzzels kun je hier onderaan toevoegen. */
const ECHT = [
  { nr:1,  datum:"2026-11-18", R:3, C:3, cellen:[1,1,64,4,2,32,4,4,16] },
  { nr:2,  datum:"2026-11-19", R:3, C:3, cellen:[1,1,2,1,16,4,1,2,4] },
  { nr:3,  datum:"2026-11-20", R:3, C:3, cellen:[1,-2,1,0,4,1,16,-2,4] },
  { nr:4,  datum:"2026-11-21", R:3, C:3, cellen:[1,1,2,8,-2,4,8,32,64] },
  { nr:5,  datum:"2026-11-22", R:4, C:4, cellen:[1,1,1,512,1,4,1,256,2,8,1,128,4,8,32,64] },
  { nr:6,  datum:"2026-11-23", R:4, C:4, cellen:[2,1,1,2,8,-2,1,1,2,8,-2,4,2,4,4,4] },
  { nr:7,  datum:"2026-11-24", R:3, C:3, cellen:[2,1,2,4,1,2,8,8,4] },
  { nr:8,  datum:"2026-11-25", R:4, C:4, cellen:[1,0,2,2,1,2,2,16,2,4,8,16,4,4,0,64] },
  { nr:9,  datum:"2026-11-26", R:3, C:3, cellen:[1,1,2,8,-4,2,32,8,4] },
  { nr:10, datum:"2026-11-27", R:3, C:3, cellen:[-4,64,32,1,4,8,2,2,-4] },
  { nr:11, datum:"2026-11-28", R:4, C:4, cellen:[1,1,1,2,1,4,1,1,256,8,8,4,128,64,16,16] },
  { nr:12, datum:"2026-11-29", R:4, C:4, cellen:[1,1,1,0,8,-4,1,2,16,32,-4,1,0,32,8,16] },
  { nr:13, datum:"2026-11-30", R:4, C:4, cellen:[2,-2,4,8,-2,2,8,256,1,4,16,-4,1,1,-4,8] }
];

const TECHNIEKEN = {
  kleinste: { naam:"Kleinste getal",       tip:"Begin bij de kleinste getallen. Zo'n getal kan alleen samen met een gelijke buur of een joker, want buren worden nooit kleiner. Heeft het maar één mogelijke partner, dan ligt die zet vast." },
  joker:    { naam:"Joker inzetten",       tip:"Een joker past op elk getal, maar je kunt hem maar één keer gebruiken. Kies het getal waarvan de uitkomst een gelijke buur krijgt, en vergeet niet dat elke joker op moet: anders blijven er twee cellen over." },
  enige:    { naam:"Enige uitweg",         tip:"Soms loopt elke zet op één na vast. Loop dan per cel na wie nog met wie kan, en begin bij cellen met maar één mogelijke partner." },
  richting: { naam:"Goede kant op",        tip:"De uitkomst komt op de cel waar je loslaat en de andere cel wordt leeg. Kies de kant waar de uitkomst later een partner heeft, en laat geen gat vallen dat een cel insluit of het bord in tweeën knipt." },
  vrij:     { naam:"Van klein naar groot", tip:"Er lagen meerdere goede zetten. Werk van klein naar groot en houd alle cellen in één aaneengesloten groep." },
  fout:     { naam:"Fout herstellen",      tip:"De stand liep al vast door een eerdere zet. Maak zetten ongedaan tot het weer kan; hoe eerder je dat ziet, hoe minder tijd het kost." }
};

/* ---- willekeur met een zaadje, zodat de dagpuzzel voor iedereen gelijk is ---- */
function rng(seed){
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hash(s){ let h = 2166136261; for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const kies = (a, rnd) => a[Math.floor(rnd() * a.length)];

/* ---- cellen ---- */
const isGetal = v => v > 0, isJoker = v => v < 0;
const jokerKeer = v => v > -1000;                       // ×k; anders +k
const jokerWaarde = v => jokerKeer(v) ? -v : -v - 1000;
function jokerTekst(v){ return (jokerKeer(v) ? "×" : "+") + jokerWaarde(v); }
function celTekst(v){ return isJoker(v) ? jokerTekst(v) : String(v); }
function pas(getal, joker){ return jokerKeer(joker) ? getal * jokerWaarde(joker) : getal + jokerWaarde(joker); }

/* ---- het bord: een puzzel is { R, C, start } ---- */
function buren(p, i){
  if(!p._buren){
    p._buren = [];
    for(let j = 0; j < p.R * p.C; j++){
      const r = (j / p.C) | 0, c = j % p.C, b = [];
      if(r > 0) b.push(j - p.C);
      if(c > 0) b.push(j - 1);
      if(c < p.C - 1) b.push(j + 1);
      if(r < p.R - 1) b.push(j + p.C);
      p._buren.push(b);
    }
  }
  return p._buren[i];
}
function cellen(st){ const uit = []; for(let i = 0; i < st.length; i++) if(st[i]) uit.push(i); return uit; }
/* uitkomst als a op b gesleept wordt, of 0 als dat niet kan (buurschap niet meegerekend) */
function uitkomst(a, b){
  if(isGetal(a) && isGetal(b)) return a === b ? a + b : 0;
  if(isGetal(a) && isJoker(b)) return Math.max(0, pas(a, b));
  if(isJoker(a) && isGetal(b)) return Math.max(0, pas(b, a));
  return 0;
}
function past(a, b){ return uitkomst(a, b) > 0; }
function zetten(p, st){
  const uit = [];
  for(let i = 0; i < st.length; i++) if(st[i]) for(const j of buren(p, i)) if(st[j] && past(st[i], st[j])) uit.push([i, j]);
  return uit;
}
function doe(st, [van, naar]){ const n = st.slice(); n[naar] = uitkomst(st[van], st[naar]); n[van] = 0; return n; }
function kanZet(st, van, naar, p){ return !!st[van] && !!st[naar] && buren(p, van).includes(naar) && past(st[van], st[naar]); }
function gewonnen(st){ const c = cellen(st); return c.length === 1 && isGetal(st[c[0]]); }

/* Waarom kan deze stand nooit meer op één getal eindigen? Snelle redenen die een mens kan zien.
   null = geen snelle reden (dan kan het nog, of loopt het pas later vast). */
function blokkade(p, st){
  const t = cellen(st);
  if(t.length <= 1) return t.length === 1 && isJoker(st[t[0]]) ? { soort:"alleen", cel:t[0] } : null;
  for(const i of t){
    const bt = buren(p, i).filter(j => st[j]);
    if(!bt.length) return { soort:"alleen", cel:i };
    /* een joker heeft een getal als buur nodig; jokers worden nooit getallen zonder een getal */
    if(isJoker(st[i]) && !bt.some(j => isGetal(st[j]))) return { soort:"joker", cel:i };
    /* een getal kan alleen groeien door een gelijke buur of een joker; buren worden nooit kleiner */
    if(isGetal(st[i]) && bt.every(j => isGetal(st[j]) && st[j] > st[i])) return { soort:"ingesloten", cel:i, buren:bt };
  }
  /* alle cellen moeten één aaneengesloten groep vormen */
  const gezien = new Set([t[0]]), rij = [t[0]];
  while(rij.length){ const i = rij.pop(); for(const j of buren(p, i)) if(st[j] && !gezien.has(j)){ gezien.add(j); rij.push(j); } }
  if(gezien.size < t.length) return { soort:"gesplitst", groep:[...gezien], rest:t.filter(i => !gezien.has(i)) };
  /* zonder jokers kunnen de kleinste getallen alleen met elkaar: daar moeten er een even aantal van zijn */
  if(!t.some(i => isJoker(st[i]))){
    const min = Math.min(...t.map(i => st[i])), klein = t.filter(i => st[i] === min);
    if(klein.length % 2) return { soort:"oneven", waarde:min, cellen:klein };
  }
  return null;
}

/* Kan deze stand nog tot één getal leiden?
   Twee feiten maken dit snel. Zetten op verschillende cellen hangen niet van elkaar af (cellen schuiven
   nooit), dus hun volgorde kun je omwisselen. En het kleinste getal verandert pas als het zelf samengaat,
   met een gelijke buur of een joker die er vanaf het begin al zo lagen. Dus mag je altijd eerst het
   kleinste getal laten samengaan: kies dat met de minste partners en probeer alleen die, in beide richtingen. */
function maakOplosser(p){
  const dood = new Set(), goed = new Set();
  function kan(st){
    const t = cellen(st);
    if(t.length <= 1) return gewonnen(st);
    const k = st.join(",");
    if(dood.has(k)) return false;
    if(goed.has(k)) return true;
    if(blokkade(p, st)){ dood.add(k); return false; }
    let min = Infinity;
    for(const i of t) if(isGetal(st[i]) && st[i] < min) min = st[i];
    let a = -1, partners = null;
    for(const i of t){
      if(st[i] !== min) continue;
      const g = buren(p, i).filter(j => st[j] && past(st[i], st[j]));
      if(!partners || g.length < partners.length){ a = i; partners = g; }
    }
    if(a >= 0) for(const b of partners) if(kan(doe(st, [a, b])) || kan(doe(st, [b, a]))){ goed.add(k); return true; }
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
  const t = cellen(st);
  if(t.length <= 1) return null;
  const alle = zetten(p, st), goed = veilig(p, st);
  if(!goed.length) return { type:"vast", blok:blokkade(p, st), geenZet:!alle.length };
  const isGoed = (a, b) => goed.some(m => m[0] === a && m[1] === b);
  const extra = m => ({ andersom:!isGoed(m[1], m[0]), waarom:!isGoed(m[1], m[0]) ? blokkade(p, doe(st, [m[1], m[0]])) : null });
  const getallen = t.filter(i => isGetal(st[i])), min = Math.min(...getallen.map(i => st[i]));
  const gewicht = ([a, b]) => Math.min(isGetal(st[a]) ? st[a] : Infinity, isGetal(st[b]) ? st[b] : Infinity);
  /* het kleinste getal met precies één mogelijke partner: dat paar moet samen */
  for(const i of getallen){
    if(st[i] !== min) continue;
    const pp = buren(p, i).filter(j => st[j] && past(st[i], st[j]));
    if(pp.length !== 1) continue;
    const j = pp[0], m = isGoed(i, j) ? [i, j] : isGoed(j, i) ? [j, i] : null;
    if(m) return Object.assign({ type:"kleinste", zet:m, cel:i, partner:j }, extra(m));
  }
  const paar = ([a, b]) => a < b ? `${a}-${b}` : `${b}-${a}`;
  const ordening = goed.slice().sort((x, y) => gewicht(x) - gewicht(y));
  if(new Set(goed.map(paar)).size === 1 && new Set(alle.map(paar)).size > 1){
    const m = ordening[0];
    return Object.assign({ type:"enige", zet:m, mogelijk:new Set(alle.map(paar)).size }, extra(m));
  }
  /* een joker die maar op één van zijn getallen goed valt */
  for(const m of ordening){
    const jk = isJoker(st[m[0]]) ? m[0] : isJoker(st[m[1]]) ? m[1] : -1;
    if(jk < 0) continue;
    const opties = buren(p, jk).filter(j => isGetal(st[j]));
    const fout = opties.filter(j => !isGoed(j, jk) && !isGoed(jk, j));
    if(fout.length) return Object.assign({ type:"joker", zet:m, joker:jk, getal:m[0] === jk ? m[1] : m[0], fout:fout.map(j => ({ cel:j, waarom:blokkade(p, doe(st, [j, jk])) })) }, extra(m));
  }
  for(const m of ordening) if(!isGoed(m[1], m[0])) return Object.assign({ type:"richting", zet:m }, extra(m));
  return { type:"vrij", zet:ordening[0], andersom:false, aantal:goed.length };
}
function techniek(h){ return !h || h.type === "vast" ? "fout" : h.type; }

/* ---- beschrijvingen ---- */
function naamCel(p, i){ return `rij ${((i / p.C) | 0) + 1}, kolom ${i % p.C + 1}`; }
function richtingNaam(p, van, naar){
  const d = naar - van;
  return d === 1 ? "naar rechts" : d === -1 ? "naar links" : d === p.C ? "naar beneden" : "naar boven";
}
function lidw(v){ return isJoker(v) ? `de ${jokerTekst(v)}` : `de ${v}`; }
function blokTekst(p, st, b){
  if(!b) return "Dan blijft er geen volgorde over die op één getal eindigt.";
  if(b.soort === "alleen") return `Dan staat ${lidw(st[b.cel])} op ${naamCel(p, b.cel)} los van de rest en kan hij nergens meer heen.`;
  if(b.soort === "joker") return `Dan heeft de ${jokerTekst(st[b.cel])} op ${naamCel(p, b.cel)} geen getal meer naast zich, en een joker die overblijft telt niet als oplossing.`;
  if(b.soort === "ingesloten") return `Dan is de ${st[b.cel]} op ${naamCel(p, b.cel)} ingesloten: al zijn buren zijn grotere getallen, en die worden nooit meer kleiner.`;
  if(b.soort === "gesplitst") return "Dan valt het bord in twee losse groepen uiteen, en over een leeg vakje heen kan niets samen.";
  if(b.soort === "oneven") return `Dan blijven er ${b.cellen.length} keer een ${b.waarde} over. De kleinste getallen kunnen alleen met elkaar, dus er blijft er altijd één over.`;
  return "";
}
function zetZin(p, st, [van, naar]){
  return `Sleep ${lidw(st[van])} op ${naamCel(p, van)} ${richtingNaam(p, van, naar)} op ${lidw(st[naar])}: daar komt ${uitkomst(st[van], st[naar])}.`;
}
/* uitleg bij een hint; st is de stand vóór de zet */
function beschrijf(p, st, h){
  const zet = zetZin(p, st, h.zet);
  const omgekeerd = h.andersom ? ` Andersom slepen kan niet: ${blokTekst(p, doe(st, [h.zet[1], h.zet[0]]), h.waarom).replace(/^Dan /, "dan ")}` : "";
  if(h.type === "kleinste"){
    const partner = isJoker(st[h.partner]) ? `maar één partner: de ${jokerTekst(st[h.partner])} ernaast` : "maar één gelijke buur";
    return `${st[h.cel]} is het kleinste getal op het bord en de ${st[h.cel]} op ${naamCel(p, h.cel)} heeft ${partner}. Die twee moeten dus samen. ${zet}${omgekeerd}`;
  }
  if(h.type === "enige") return `Van de ${h.mogelijk} paren die nu samen kunnen, loopt alleen dit paar niet vast. ${zet}${omgekeerd}`;
  if(h.type === "joker"){
    const f = h.fout[0];
    const ander = `Op de ${st[f.cel]} op ${naamCel(p, f.cel)} past hij ook, maar ${blokTekst(p, doe(st, [f.cel, h.joker]), f.waarom).replace(/^Dan /, "dan ")}`;
    return `De ${jokerTekst(st[h.joker])} op ${naamCel(p, h.joker)} past op elk getal ernaast, maar hij kan maar één keer. ${zet} ${ander}`;
  }
  if(h.type === "richting") return `Deze twee kunnen samen, maar het maakt uit welke kant op. ${zet}${omgekeerd}`;
  if(h.type === "vrij") return `Er zijn ${h.aantal} goede zetten. Begin bij de kleinste getallen. ${zet}`;
  return "";
}

/* ---- generator in de stijl van de echte puzzels ----
   De 13 echte puzzels: 3×3 of 4×4, alle getallen machten van 2 met veel enen, 0 tot 4 jokers (×2 en ×4)
   die nooit naast elkaar liggen, soms een of twee vakjes die al leeg zijn, eindgetal 64 tot 1024.
   LinkedIn heeft geen vaste opbouw over de week (3×3 en 4×4 wisselen elkaar af). Hier lopen de dagen
   op langs de soorten die LinkedIn wel had: ma 3×3 zoals #1, #2, #7; di 3×3 met één joker zoals #4;
   wo 3×3 met jokers zoals #3, #9, #10; do 4×4 zoals #5, #11; vr 4×4 met twee lege vakjes zoals #8;
   za 4×4 met twee jokers zoals #6, #12; zo 4×4 met vier jokers zoals #13.
   kans = hoe vaak een redelijke speler het zonder vooruitdenken haalt, geijkt op die echte puzzels
   (#1 0,69, #4 0,49, #9 0,26, #5 0,38, #8 0,32, #6 0,17, #13 0,02). */
const DAGEN = [
  { naam:"Maandag",   kort:"Ma", R:3, C:3, jokers:[0, 0], gaten:[0, 0], eind:[6, 7],  kans:[.6, 1],    label:"makkelijk",     klein:"licht",  zoals:"#1, #2 en #7" },
  { naam:"Dinsdag",   kort:"Di", R:3, C:3, jokers:[1, 1], gaten:[0, 0], eind:[6, 7],  kans:[.4, .9],  label:"makkelijk",     klein:"licht",  zoals:"#4" },
  { naam:"Woensdag",  kort:"Wo", R:3, C:3, jokers:[1, 2], gaten:[0, 1], eind:[7, 8],  kans:[.2, .5],  label:"gemiddeld",     klein:"middel", zoals:"#3, #9 en #10" },
  { naam:"Donderdag", kort:"Do", R:4, C:4, jokers:[0, 0], gaten:[0, 0], eind:[9, 10], kans:[.22, .6], label:"gemiddeld",     klein:"middel", zoals:"#5 en #11" },
  { naam:"Vrijdag",   kort:"Vr", R:4, C:4, jokers:[0, 0], gaten:[2, 2], eind:[8, 9],  kans:[.2, .45],  label:"pittig",        klein:"pittig", zoals:"#8" },
  { naam:"Zaterdag",  kort:"Za", R:4, C:4, jokers:[2, 2], gaten:[0, 2], eind:[8, 10], kans:[.06, .35], label:"moeilijk",      klein:"zwaar",  zoals:"#6 en #12" },
  { naam:"Zondag",    kort:"Zo", R:4, C:4, jokers:[3, 4], gaten:[0, 1], eind:[9, 10], kans:[0, .1],    label:"heel moeilijk", klein:"zwaar",  zoals:"#13" }
];
const tussen = (x, [a, b]) => x < a ? a - x : x > b ? x - b : 0;
const binnen = ([a, b], rnd) => a + Math.floor(rnd() * (b - a + 1));

/* Achterstevoren bouwen: begin met één getal en splits het steeds op een leeg buurvakje, in twee gelijke
   helften of in een getal en een joker. Zo is elke puzzel oplosbaar. */
function bouw(p, eind, jokers, gaten, rnd){
  const N = p.R * p.C, st = new Array(N).fill(0), gat = new Set();
  /* lege vakjes liever aan de rand, net als bij #3, #8 en #12 */
  while(gat.size < gaten){
    const rand = [];
    for(let i = 0; i < N; i++){ const r = (i / p.C) | 0, c = i % p.C; if(!gat.has(i) && (r === 0 || c === 0 || r === p.R - 1 || c === p.C - 1)) rand.push(i); }
    gat.add(kies(rand, rnd));
  }
  const vrij = [...Array(N).keys()].filter(i => !gat.has(i));
  st[kies(vrij, rnd)] = Math.pow(2, eind);
  let teJoker = jokers;
  const naastJoker = i => buren(p, i).some(j => isJoker(st[j]));
  for(let n = 1; n < vrij.length; n++){
    const opties = [];
    for(const a of cellen(st)){
      if(!isGetal(st[a])) continue;
      for(const b of buren(p, a)){
        if(st[b] || gat.has(b)) continue;
        if(st[a] >= 2) opties.push({ a, b, soort:"half", w:1 });
        /* jokers: nooit naast een andere joker, en het getal ernaast niet kleiner dan 1 */
        if(teJoker) for(const k of [2, 4]) if(st[a] % k === 0){
          const w = 3 * teJoker / (vrij.length - n);
          if(!naastJoker(a)) opties.push({ a, b, soort:"jokerHier", k, w });
          if(!naastJoker(b) && !buren(p, b).some(j => j !== a && isJoker(st[j]))) opties.push({ a, b, soort:"jokerDaar", k, w });
        }
      }
    }
    if(!opties.length) return null;
    let x = rnd() * opties.reduce((s, o) => s + o.w, 0), o = opties[0];
    for(const k of opties){ x -= k.w; if(x <= 0){ o = k; break; } }
    const v = st[o.a];
    if(o.soort === "half"){ st[o.a] = v / 2; st[o.b] = v / 2; }
    else if(o.soort === "jokerHier"){ st[o.a] = -o.k; st[o.b] = v / o.k; teJoker--; }
    else { st[o.a] = v / o.k; st[o.b] = -o.k; teJoker--; }
  }
  if(teJoker) return null;
  /* jokers mogen niet naast elkaar liggen (ook niet door een latere split) */
  for(let i = 0; i < N; i++) if(isJoker(st[i]) && naastJoker(i)) return null;
  return st;
}

/* Hoe vaak lukt het als je steeds een willekeurige zet doet met het kleinste getal, en alleen de zetten
   overslaat die meteen zichtbaar vastlopen? Dat doet een redelijke speler zonder verder vooruit te denken. */
function slagingskans(p, rnd, keer){
  let raak = 0;
  for(let k = 0; k < keer; k++){
    let st = p.start;
    for(;;){
      const z = zetten(p, st);
      if(!z.length) break;
      const w = ([a, b]) => Math.min(isGetal(st[a]) ? st[a] : Infinity, isGetal(st[b]) ? st[b] : Infinity);
      const min = Math.min(...z.map(w)), klein = z.filter(m => w(m) === min);
      const zicht = klein.filter(m => !blokkade(p, doe(st, m))), keus = zicht.length ? zicht : klein;
      st = doe(st, keus[Math.floor(rnd() * keus.length)]);
    }
    if(gewonnen(st)) raak++;
  }
  return raak / keer;
}

function genereerDag(dag, seed){
  const rnd = rng(seed), D = DAGEN[dag];
  let best = null;
  for(let poging = 0; poging < 80; poging++){
    const p = { R:D.R, C:D.C };
    const st = bouw(p, binnen(D.eind, rnd), binnen(D.jokers, rnd), binnen(D.gaten, rnd), rnd);
    if(!st) continue;
    /* zoals bij LinkedIn: een paar enen, maar niet alleen maar kleine getallen */
    const enen = st.filter(v => v === 1).length;
    if(enen < 1 || enen > p.R * p.C / 2) continue;
    p.start = st;
    p.kans = slagingskans(p, rnd, 300);
    const mis = tussen(p.kans, D.kans);
    p.raak = !mis;
    if(!mis) return p;
    if(!best || mis < best.mis){ best = p; best.mis = mis; }
  }
  return best;
}
function echtePuzzel(nr){
  const e = ECHT.find(x => x.nr === nr);
  return e ? { R:e.R, C:e.C, start:e.cellen.slice(), echt:e } : null;
}

const api = { ECHT, DAGEN, TECHNIEKEN, genereerDag, echtePuzzel, rng, hash, buren, cellen, zetten, doe, uitkomst, past, kanZet, gewonnen,
  isGetal, isJoker, jokerTekst, celTekst, blokkade, oplosbaar, veilig, stap, techniek, beschrijf, blokTekst, zetZin, naamCel, richtingNaam, slagingskans };
if(typeof module !== "undefined" && module.exports) module.exports = api;
else root.SumbreakLogica = api;
})(typeof self !== "undefined" ? self : this);
