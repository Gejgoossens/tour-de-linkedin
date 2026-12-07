/* Wend: trainingsversie van het woordpadspel. Bord, bediening, hint en de analyse achteraf.
   Bediening, uiterlijk en hint volgen LinkedIn (linkedin.com/games/wend): sleep door letters (boven, onder, links,
   rechts) om een woord te trekken; een nieuw woord dat begint waar een ander begint vervangt dat, en woorden die
   letters delen verdwijnen. Tik op een woord om het te wissen. Elk woord krijgt een kleur uit LinkedIns lijst, een
   goed woord krijgt een vinkje. De hint haalt eerst fouten weg, maakt anders een begonnen woord een letter langer,
   en onthult anders de eerste letter van een woord. Daarna 10 seconden wachten.
   De logica (hint, generator, echte puzzels) staat in wend-logica.js. */
(function(){
"use strict";
const L = window.WendLogica;
const doel = document.getElementById("speelWend");
if(!L || !doel) return;

const SPEL = "Wend", OPSLAG = "tdl-wend";
function lees(){ try{ return JSON.parse(localStorage.getItem(OPSLAG)) || {}; }catch(err){ return {}; } }
function bewaar(o){ try{ localStorage.setItem(OPSLAG, JSON.stringify(o)); }catch(err){} }
const opslag = Object.assign({ partijen:[] }, lees());
opslag.partijen = opslag.partijen.filter(x => x.dag >= 0 && x.dag < 7);
const VAST_VANAF = [5, 5, 5, 7, 7, 7, 8];
const vastVanaf = () => VAST_VANAF[dag];
const pauzeVanaf = () => Math.max(1, Math.round(VAST_VANAF[dag] * 4) / 10);
const secTekst = x => `${String(x).replace(".", ",")} ${x === 1 ? "seconde" : "seconden"}`;
const weekdag = () => (new Date().getDay() + 6) % 7;
let dag = weekdag();
/* de woordkleuren van LinkedIn, in de volgorde waarin je woorden begint */
const KLEUREN = ["#FB5239", "#00B382", "#DA3E9D", "#A4BA00", "#6F70F1", "#F68E00", "#00B4D0", "#F43F72", "#4EBA0E", "#A75AE6", "#EEB500", "#0090E7"];
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${a})`;

const API = (window.TOUR_CONFIG || {}).APPS_SCRIPT_URL || "";
const CODE_SLEUTEL = "tdl-groepscode", SPELER_SLEUTEL = "tdl-stat-speler";
const veilig = t => String(t).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const leesKort = k => { try{ return localStorage.getItem(k) || ""; }catch(err){ return ""; } };
const zetKort = (k, v) => { try{ v ? localStorage.setItem(k, v) : localStorage.removeItem(k); }catch(err){} };
function namenLijst(){ try{ return spelerLijst.length ? spelerLijst.filter(x => x.Actief).map(x => x.Naam) : spelers.slice(); }catch(err){ return []; } }
let ik = "", uitslag = { datum:"", status:"laden", rijen:[] }, deelMelding = "";
function datumKort(d){ const [j, m, dd] = d.split("-").map(Number); return `${dd} ${["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"][m - 1]} ${j}`; }
function klok(s){ s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
function vandaag(){ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

/* ---- stand ---- */
let p = null, echtNr = 0;
let pogingen = [], volgorde = [], terug = [], log = [];   // volgorde: beginvakjes in de volgorde waarin woorden begonnen (voor de kleur)
let hints = 0, fouten = 0, klaar = false, dagpuzzel = true;
let verstreken = 0, sinds = null, zichtbaar = false, gestart = false;
let sleep = null, licht = null, melding = "", meldInfo = false, meldTimer = null;
const KOEL_MS = 10000;
let koelTot = 0, koelTimer = null;

function vasteStand(){ if(!opslag.vast || opslag.vast.datum !== vandaag()) opslag.vast = { datum:vandaag(), dagen:{} }; return opslag.vast.dagen; }
const standSleutel = () => `${ik}|${dag}`;
const vanMij = x => x.wie === undefined || x.wie === ik;
function bewaarStand(extra){
  if(!dagpuzzel || !gestart || !p) return;
  const dagen = vasteStand();
  dagen[standSleutel()] = Object.assign(dagen[standSleutel()] || {}, { pogingen, volgorde, log, terug, verstreken:tijd(), hints, klaar }, extra || {});
  bewaar(opslag);
}
function tijd(){ return verstreken + (sinds === null ? 0 : (performance.now() - sinds) / 1000); }
function loop(aan){
  if(aan && sinds === null && !klaar && p && gestart) sinds = performance.now();
  if(!aan && sinds !== null){ verstreken = tijd(); sinds = null; bewaarStand(); }
}
function kleurVan(start){
  let i = volgorde.indexOf(start);
  if(i < 0) i = volgorde.length;
  return KLEUREN[i % KLEUREN.length];
}

/* ---- opbouw ---- */
doel.innerHTML = `
<section class="kr">
  <h2>Wend-training</h2>
  <p class="toel">Vind de verborgen woorden. Elk woord is een pad door letters die naast of onder elkaar liggen, nooit schuin, en mag overal een bocht maken. Elke letter hoort bij precies één woord. Je krijgt alleen de lengtes.</p>
  <div class="kr-balk">
    <div class="tabs kr-dagen" id="wdDag" role="group" aria-label="Kies een dag">${L.DAGEN.map((d, i) => `<button data-dag="${i}" title="${d.naam}: ${d.label}, zoals LinkedIn ${d.zoals}">${d.kort}<small>${d.klein}</small></button>`).join("")}</div>
    <div class="kr-klok" id="wdKlok" aria-label="Tijd">0:00</div>
  </div>
  <label class="kr-wie">Je speelt als <select id="wdWie" aria-label="Wie speelt er"></select></label>
  <label class="kr-wie sb-echt">Of speel een echte LinkedIn-puzzel <select id="wdEcht" aria-label="Echte LinkedIn-puzzel"><option value="0">kies…</option>${L.ECHT.slice().reverse().map(e => `<option value="${e.nr}">#${e.nr} · ${datumKort(e.datum)} · ${e.N}×${e.N}</option>`).join("")}</select></label>
  <p class="kr-soort" id="wdSoort"></p>
  <div class="kr-veld wd-veld">
    <div class="wd-bord" id="wdBord"></div>
    <div class="kr-start" id="wdStart"><button type="button" id="wdStartKnop">Start</button><span id="wdStartInfo"></span></div>
  </div>
  <div class="wd-nu" id="wdNu" aria-live="polite"></div>
  <p class="tg-melding" id="wdMelding" role="status" aria-live="polite"></p>
  <div class="wd-lijst" id="wdLijst"></div>
  <div class="kr-knoppen tg-knoppen">
    <button id="wdTerug">Ongedaan maken</button>
    <button id="wdHint" class="sb-hintknop"><span>Hint</span></button>
  </div>
  <div class="kr-knoppen tg-knoppen sb-extra"><button id="wdWis">Wissen</button><button id="wdNieuw">Nieuwe puzzel</button></div>
  <details class="kr-uitleg">
    <summary>Zo speel je</summary>
    <ul>
      <li>Sleep door de letters om een woord te trekken. Terugslepen haalt de laatste letter weg. Sleep verder vanaf de laatste letter van een woord om het langer te maken.</li>
      <li>Een woord dat begint op dezelfde letter als een ander woord, vervangt dat woord. Woorden die letters delen met je nieuwe woord verdwijnen.</li>
      <li>Tik op een woord om het te wissen.</li>
      <li>Een woord is goed als je precies het verborgen woord trekt: dan krijgt het een vinkje.</li>
      <li>De hint werkt als op LinkedIn: eerst haalt hij fouten weg, anders maakt hij een begonnen woord een letter langer, en anders onthult hij de eerste letter van het kortste woord dat nog ontbreekt. Na een hint moet je 10 seconden wachten.</li>
      <li>De echte puzzels hebben vaak een thema. Nieuwe puzzels hier gebruiken gangbare Engelse woorden zonder thema.</li>
    </ul>
  </details>
</section>
<section class="kr-na" id="wdUitslag" hidden></section>
<div id="wdAnalyse"></div>`;
const bord = doel.querySelector("#wdBord"), klokEl = doel.querySelector("#wdKlok"), meldingEl = doel.querySelector("#wdMelding");
const analyseEl = doel.querySelector("#wdAnalyse"), lijstEl = doel.querySelector("#wdLijst"), nuEl = doel.querySelector("#wdNu");
const terugKnop = doel.querySelector("#wdTerug"), hintKnop = doel.querySelector("#wdHint");

/* ---- tekenen ---- */
/* mark: { licht:[vakjes], fout:[paden], goed:[paden] } */
function bordHtml(st, mark, mini, bezig){
  const { R, C } = p;
  const vanCel = new Map();
  st.forEach(g => g.forEach(c => vanCel.set(c, g)));
  if(bezig) bezig.forEach(c => vanCel.set(c, bezig));
  let cellen = "";
  for(let i = 0; i < R * C; i++){
    const r = (i / C) | 0, c = i % C, l = p.letters[i];
    if(l === "."){ cellen += `<div class="wd-gat"></div>`; continue; }
    const g = vanCel.get(i);
    let kl = "wd-cel";
    if(mark && mark.licht) kl += mark.licht.includes(i) ? " licht" : " dof";
    const stijl = g ? ` style="--k:${kleurVan(g[0])};--kz:${rgba(kleurVan(g[0]), .3)}"` : "";
    if(g) kl += " vol";
    cellen += mini ? `<div class="${kl}"${stijl}><b>${l}</b></div>`
      : `<button type="button" class="${kl}" data-cel="${i}" tabindex="-1"${stijl} aria-label="${L.naamCel(p, i)}, ${l}${g ? ", in een woord" : ""}"><b>${l}</b></button>`;
  }
  /* de woorden: dikke lijn met pijltjes tussen de letters, een rondje op de eerste letter, een vinkje als het goed is */
  const xy = c => [(c % C) + .5, ((c / C) | 0) + .5];
  const lijnen = [...st, ...(bezig ? [bezig] : [])].map(g => {
    const k = kleurVan(g[0]), goed = L.isGoed(p, g), [x0, y0] = xy(g[0]);
    const fout = mark && mark.fout && mark.fout.some(f => f.join() === g.join());
    let s = `<g class="wd-woord${fout ? " fout" : ""}" style="--k:${k}">`;
    if(g.length > 1) s += `<polyline points="${g.map(c => xy(c).join(",")).join(" ")}" fill="none" stroke="${k}" stroke-width=".62" stroke-linecap="round" stroke-linejoin="round"/>`;
    s += `<circle cx="${x0}" cy="${y0}" r=".31" fill="${k}"/>`;
    for(let n = 1; n < g.length; n++){
      const [a, b] = xy(g[n - 1]), [c2, d] = xy(g[n]), hoek = Math.atan2(d - b, c2 - a) * 180 / Math.PI;
      s += `<path d="M-.05 -.07 L.03 0 L-.05 .07" transform="translate(${(a + c2) / 2} ${(b + d) / 2}) rotate(${hoek})" class="wd-pijl"/>`;
    }
    if(goed) s += `<g transform="translate(${x0 - .32} ${y0 - .32})"><circle r=".14" fill="#fff" stroke="${k}" stroke-width=".03"/><path d="M-.06 0 L-.015 .045 L.065 -.045" fill="none" stroke="#0A7B45" stroke-width=".035" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    return s + "</g>";
  }).join("");
  const goedRand = mark && mark.goed ? mark.goed.map(g => `<polyline points="${g.map(c => xy(c).join(",")).join(" ")}" class="wd-goedlijn"/>`).join("") : "";
  return `<div class="wd-raster" style="--r:${R};--c:${C}">${cellen}</div>
    <svg class="wd-paden" viewBox="0 0 ${C} ${R}" aria-hidden="true">${lijnen}${goedRand}</svg>
    <svg class="wd-letters" viewBox="0 0 ${C} ${R}" aria-hidden="true">${[...p.letters].map((l, i) => {
      if(l === ".") return "";
      const op = vanCel.has(i), [x, y] = xy(i);
      return op ? `<text x="${x}" y="${y}" class="wd-l">${l}</text>` : "";
    }).join("")}</svg>`;
}
function miniBord(st, mark){ return `<div class="wd-bord wd-mini" style="--c:${p.C}" aria-hidden="true">${bordHtml(st, mark, true)}</div>`; }
/* de woordenlijst onder het bord: een rij per lengte; goede woorden in hun eigen rij, de rest in de kleinste rij waar ze in passen */
function lijstHtml(){
  const rijen = p.woorden.map(w => w.pad.length).sort((a, b) => a - b).map(n => ({ n, g:null }));
  const goede = pogingen.filter(g => L.isGoed(p, g)), rest = pogingen.filter(g => !L.isGoed(p, g));
  for(const g of goede){ const r = rijen.find(x => !x.g && x.n === g.length); if(r) r.g = g; }
  const over = [];
  for(const g of rest){ const r = rijen.find(x => !x.g && x.n >= g.length); if(r) r.g = g; else over.push(g); }
  const rij = (n, g) => {
    const k = g ? kleurVan(g[0]) : null, letters = g ? g.map(c => p.letters[c]) : [];
    return `<div class="wd-rij">${Array.from({ length:n }, (_, i) => `<span class="wd-vak${letters[i] ? " vol" : ""}"${letters[i] ? ` style="--k:${k}"` : ""}>${letters[i] || ""}</span>`).join("")}${g && L.isGoed(p, g) ? `<i class="wd-vink" aria-label="goed">✓</i>` : ""}</div>`;
  };
  return rijen.map(r => rij(r.n, r.g)).join("") + over.map(g => rij(g.length, g)).join("");
}
function teken(){
  bord.style.setProperty("--c", p.C);
  const focus = document.activeElement && bord.contains(document.activeElement) ? +document.activeElement.dataset.cel : -1;
  bord.innerHTML = bordHtml(pogingen, licht ? { licht } : null, false, sleep && sleep.pad);
  bord.classList.toggle("hint", !!licht);
  const eerste = [...p.letters].findIndex(c => c !== ".");
  bord.querySelectorAll("[data-cel]").forEach(b => b.tabIndex = +b.dataset.cel === (focus >= 0 ? focus : eerste) ? 0 : -1);
  if(focus >= 0){ const el = bord.querySelector(`[data-cel="${focus}"]`); if(el) el.focus({ preventScroll:true }); }
  const bezig = sleep && sleep.pad ? sleep.pad : null;
  nuEl.innerHTML = bezig ? bezig.map(c => `<span style="--k:${kleurVan(bezig[0])}">${p.letters[c]}</span>`).join("") : "";
  lijstEl.innerHTML = lijstHtml();
  meldingEl.textContent = melding;
  meldingEl.classList.toggle("info", meldInfo);
  bord.classList.toggle("klaar", klaar);
  bord.classList.toggle("wacht", !gestart);
  lijstEl.hidden = !gestart;
  doel.querySelector("#wdStart").hidden = gestart;
  terugKnop.disabled = klaar || !gestart || !terug.length;
  doel.querySelector("#wdWis").disabled = klaar || !gestart || !pogingen.length;
  hintKnop.disabled = klaar || !gestart;
  hintKnop.classList.toggle("koelt", performance.now() < koelTot);
  klokEl.textContent = klok(tijd());
}
function zegKort(t, info, ms){
  melding = t; meldInfo = !!info;
  clearTimeout(meldTimer);
  meldTimer = setTimeout(() => { if(melding === t){ melding = vasteMelding(); meldInfo = false; teken(); } }, ms || 3000);
}
function vasteMelding(){
  if(klaar || !gestart) return "";
  return L.vol(p, pogingen) && !L.opgelost(p, pogingen) ? "Bijna! Je hebt nog niet alle verborgen woorden gevonden." : "";
}

/* ---- woorden veranderen ---- */
function zetPogingen(nieuw, extra){
  if(klaar || !gestart) return;
  terug.push({ pogingen, volgorde });
  for(const g of nieuw) if(!volgorde.includes(g[0])) volgorde = volgorde.concat(g[0]);
  log.push(Object.assign({ t:tijd(), voor:pogingen, na:nieuw }, extra || {}));
  pogingen = nieuw;
  if(!extra || !extra.hint) licht = null;
  naZet();
}
function naZet(){
  if(L.opgelost(p, pogingen)){ melding = "Wend opgelost!"; meldInfo = true; klaarMaken(); }
  else if(!meldInfo){ melding = vasteMelding(); }
  bewaarStand();
  teken();
}

/* slepen door letters */
function celOp(x, y){
  const r = bord.getBoundingClientRect();
  const c = Math.floor((x - r.left) / r.width * p.C), rij = Math.floor((y - r.top) / r.height * p.R);
  if(c < 0 || rij < 0 || c >= p.C || rij >= p.R) return -1;
  const i = rij * p.C + c;
  /* alleen raak als je echt in het vakje zit, niet op de rand: zo kun je schuine stukken makkelijker omzeilen */
  const fx = (x - r.left) / r.width * p.C - c, fy = (y - r.top) / r.height * p.R - rij;
  return fx < .12 || fx > .88 || fy < .12 || fy > .88 ? -2 : i;
}
bord.addEventListener("pointerdown", e => {
  if(klaar || !gestart || !p || e.button > 0) return;
  const c = celOp(e.clientX, e.clientY);
  if(c < 0 || p.letters[c] === ".") return;
  /* verder vanaf de laatste letter van een woord, anders een nieuw woord */
  const bestaand = pogingen.find(g => g[g.length - 1] === c);
  sleep = { pad:bestaand ? bestaand.slice() : [c], begin:c, bewogen:false, id:e.pointerId };
  licht = null;
  try{ bord.setPointerCapture(e.pointerId); }catch(err){}
  e.preventDefault();
  teken();
});
bord.addEventListener("pointermove", e => {
  if(!sleep || e.pointerId !== sleep.id) return;
  const c = celOp(e.clientX, e.clientY);
  if(c < 0) return;
  const pd = sleep.pad, kop = pd[pd.length - 1];
  if(c === kop) return;
  if(pd.length > 1 && pd[pd.length - 2] === c){ pd.pop(); sleep.bewogen = true; teken(); return; }
  if(!pd.includes(c) && L.isBuur(p, kop, c)){ pd.push(c); sleep.bewogen = true; teken(); }
});
function stopSlepen(e){
  if(!sleep || (e && e.pointerId !== sleep.id)) return;
  const s = sleep; sleep = null;
  if(!s.bewogen){
    const g = pogingen.find(x => x.includes(s.begin));
    if(g) zetPogingen(pogingen.filter(x => x !== g)); else teken();
    return;
  }
  zetPogingen(L.plaats(pogingen, s.pad));
}
bord.addEventListener("pointerup", stopSlepen);
bord.addEventListener("pointercancel", () => { sleep = null; teken(); });
bord.addEventListener("keydown", e => {
  const el = e.target.closest("[data-cel]");
  if(!el || klaar || !gestart) return;
  const c = +el.dataset.cel, st = { ArrowUp:-p.C, ArrowDown:p.C, ArrowLeft:-1, ArrowRight:1 }[e.key];
  if(st){
    e.preventDefault();
    let d = c + st;
    if(d < 0 || d >= p.R * p.C || (Math.abs(st) === 1 && ((d / p.C) | 0) !== ((c / p.C) | 0)) || p.letters[d] === ".") return;
    if(sleep){ const pd = sleep.pad; if(pd.length > 1 && pd[pd.length - 2] === d) pd.pop(); else if(!pd.includes(d)) pd.push(d); else return; sleep.bewogen = true; }
    el.tabIndex = -1; teken();
    const nu = bord.querySelector(`[data-cel="${d}"]`); nu.tabIndex = 0; nu.focus();
  } else if(e.key === " " || e.key === "Enter"){
    e.preventDefault();
    if(!sleep){ const bestaand = pogingen.find(g => g[g.length - 1] === c); sleep = { pad:bestaand ? bestaand.slice() : [c], begin:c, bewogen:false, id:"toets" }; teken(); }
    else { const s = sleep; sleep = null; if(s.bewogen) zetPogingen(L.plaats(pogingen, s.pad)); else teken(); }
  } else if(e.key === "Backspace" || e.key === "Delete"){
    e.preventDefault();
    const g = pogingen.find(x => x.includes(c)); if(g) zetPogingen(pogingen.filter(x => x !== g));
  } else if(e.key === "Escape" && sleep){ sleep = null; teken(); }
});

/* ---- hint zoals LinkedIn ---- */
function geefHint(){
  if(klaar || !gestart) return;
  if(performance.now() < koelTot){ zegKort("Je moet even wachten voordat je weer een hint kunt gebruiken.", true, 3000); teken(); return; }
  const h = L.hint(p, pogingen);
  if(!h) return;
  hints++;
  const tech = h.type === "trim" || h.type === "remove" ? "fout" : h.type === "extend" ? "verder" : "nieuw";
  licht = h.licht;
  zetPogingen(h.pogingen, { hint:true, tech, soort:h.type, licht:h.licht });
  zegKort(L.HINTTEKST[h.type], true, 4000);
  koelTot = performance.now() + KOEL_MS;
  clearTimeout(koelTimer);
  koelTimer = setTimeout(teken, KOEL_MS);
  teken();
}

/* ---- analyse achteraf ---- */
function klaarMaken(terugkijken){
  klaar = true; licht = null;
  loop(false);
  const totaal = tijd();
  /* foute woorden: een getekend woord dat geen (begin van een) verborgen woord is */
  const fout = [];
  const goedBegin = g => p.woorden.some(w => w.pad.length >= g.length && g.every((c, k) => w.pad[k] === c));
  log.forEach((z, i) => {
    if(z.hint || z.terug) return;
    const oud = new Set(z.voor.map(g => g.join()));
    for(const g of z.na){
      if(oud.has(g.join()) || goedBegin(g)) continue;
      let hersteld = null;
      for(let j = i + 1; j < log.length; j++) if(!log[j].na.some(x => x.join() === g.join())){ hersteld = log[j].t; break; }
      fout.push({ z, g, hersteld });
    }
  });
  fouten = fout.length;
  const momenten = [], perTech = {}, hintMomenten = [];
  let vorige = 0, vorigeHint = false;
  for(const z of log){
    const duur = z.t - vorige; vorige = z.t;
    if(z.hint){
      const s = perTech[z.tech] || (perTech[z.tech] = { tijd:0, aantal:0 });
      s.tijd += duur; s.aantal++;
      hintMomenten.push({ duur, t:z.t, z, naHint:vorigeHint });
      vorigeHint = true; continue;
    }
    vorigeHint = false;
    const t = L.techniek(p, z.voor);
    const s = perTech[t] || (perTech[t] = { tijd:0, aantal:0 });
    s.tijd += duur;
    if(duur >= pauzeVanaf()){ s.aantal++; momenten.push({ duur, t:z.t, z, tech:t }); }
  }
  const vast = [...momenten].sort((a, b) => b.duur - a.duur).filter(m => m.duur >= vastVanaf()).slice(0, 3).sort((a, b) => a.t - b.t);
  let eerder = opslag.partijen.filter(x => (echtNr ? x.echt === echtNr : x.dag === dag && !x.echt) && vanMij(x)), partij;
  if(terugkijken){ partij = terugkijken.partij; eerder = eerder.slice(0, terugkijken.eerder); }
  else {
    partij = { d:vandaag(), dag, wie:ik, t:Math.round(totaal), h:hints, f:fouten, vast:dagpuzzel, tech:{} };
    if(echtNr) partij.echt = echtNr;
    for(const k in perTech) partij.tech[k] = [Math.round(perTech[k].tijd * 10) / 10, perTech[k].aantal];
    opslag.partijen.push(partij);
    opslag.partijen = opslag.partijen.slice(-300);
    bewaar(opslag);
    bewaarStand({ partij, eerder:eerder.length });
    if(dagpuzzel && ik){
      opslag.wachtrij = (opslag.wachtrij || []).concat({ datum:partij.d, speler:ik, dag, tijd:Math.max(1, partij.t), hints:partij.h, fouten:partij.f });
      bewaar(opslag);
      verstuur();
    }
  }
  const record = eerder.length ? Math.min(...eerder.map(x => x.t)) : null;
  tekenAnalyse({ totaal, vast, perTech, record, eerder, partij, hintMomenten, fout, terugkijken:!!terugkijken });
  toonSoort();
}
function tekenAnalyse({ totaal, vast, perTech, record, eerder, partij, hintMomenten, fout, terugkijken }){
  const T = L.TECHNIEKEN;
  const langst = vast.length ? Math.max(...vast.map(m => m.duur)) : 0;
  const dn = echtNr ? `LinkedIn #${echtNr}` : L.DAGEN[dag].naam.toLowerCase();
  const recordTekst = record === null ? `Je eerste tijd op ${echtNr ? dn : `een ${dn}puzzel`}.`
    : partij.t < record ? `Nieuw record op ${dn}. Het oude stond op ${klok(record)}.` : `Je record op ${dn} is ${klok(record)}.`;
  const blokken = vast.map((m, i) => `<i class="vast" style="left:${(m.t - m.duur) / totaal * 100}%;width:${m.duur / totaal * 100}%"><b>${i + 1}</b></i>`).join("");
  const tikken = log.filter(z => !z.hint && z.na.some(g => L.isGoed(p, g) && !z.voor.some(x => x.join() === g.join()))).map(z => `<u style="left:${z.t / totaal * 100}%"></u>`).join("");
  const foutTikken = fout.map(f => `<s class="sb-fout" style="left:${f.z.t / totaal * 100}%"></s>`).join("");
  const hintTikken = hintMomenten.map(m => `<s style="left:${m.t / totaal * 100}%"></s>`).join("");
  const woordVan = g => g.map(c => p.letters[c]).join("");
  const kaarten = vast.map((m, i) => {
    const h = L.hint(p, m.z.voor);
    const uitleg = m.tech === "fout" ? `<b>Er stond een fout woord.</b> ${h && h.type === "trim" ? `Het begin van ${woordVan(h.licht)} klopte, de rest niet.` : `${h ? woordVan(h.licht) : "Een woord"} hoort niet bij de verborgen woorden.`}`
      : m.tech === "verder" ? `<b>${T.verder.naam}.</b> ${h ? `Je had ${woordVan(h.licht.slice(0, -1))} al; de volgende letter was ${p.letters[h.licht[h.licht.length - 1]]}.` : ""}`
      : `<b>${T.nieuw.naam}.</b> ${h ? `Het kortste woord dat nog ontbrak begint op ${L.naamCel(p, h.licht[0])}: ${p.woorden.find(w => w.pad[0] === h.licht[0]).woord}.` : ""}`;
    return `<div class="kr-kaart">${miniBord(m.z.voor, h ? { licht:h.type === "reveal" ? p.woorden.find(w => w.pad[0] === h.licht[0]).pad : h.licht } : null)}<div><h3><span class="kr-nr">${i + 1}</span>${Math.round(m.duur)} s stil na ${klok(m.t - m.duur)}</h3><p>${uitleg}</p></div></div>`;
  }).join("");
  const foutKaarten = fout.slice(0, 6).map((f, i) => {
    const w = woordVan(f.g), echtW = p.woorden.find(x => x.pad[0] === f.g[0]);
    const uitleg = echtW ? `Op deze letter begint wel een woord, maar dat is ${echtW.woord} (wit omlijnd).` : `Op deze letter begint geen enkel verborgen woord.`;
    const duurde = f.hersteld === null ? "" : ` Je had het na ${Math.max(1, Math.round(f.hersteld - f.z.t))} s weer weg.`;
    return `<div class="kr-kaart">${miniBord(f.z.na, { fout:[f.g], goed:echtW ? [echtW.pad] : [] })}<div><h3><span class="kr-nr">${i + 1}</span>${veilig(w)} na ${klok(f.z.t)}</h3><p>${veilig(w)} is geen verborgen woord. ${uitleg}${duurde}</p></div></div>`;
  }).join("");
  const hintKaarten = hintMomenten.slice(0, 8).map((m, i) => {
    const sec = Math.round(m.duur), tech = m.z.tech;
    const start = tech === "fout" ? "Er stond een fout woord; de hint haalde het (deels) weg." : m.naHint ? "Je vroeg deze hint direct na de vorige." : sec < 3 ? "Je vroeg deze hint vrijwel meteen." : `Je zocht ${sec} s voordat je deze hint vroeg.`;
    return `<div class="kr-kaart">${miniBord(m.z.na, { licht:m.z.licht })}<div><h3><span class="kr-nr hint">${i + 1}</span>Hint na ${klok(m.t)}: ${L.HINTTEKST[m.z.soort].toLowerCase().replace("!", "")}</h3><p class="kr-deed"><b>Waarom je hem nodig had.</b> ${start} ${T[tech].tip}</p></div></div>`;
  }).join("");
  const gem = {};
  for(const x of opslag.partijen.filter(vanMij)) for(const k in x.tech || {}){ const g = gem[k] || (gem[k] = [0, 0]); g[0] += x.tech[k][0]; g[1] += x.tech[k][1]; }
  const rijen = Object.keys(perTech).filter(k => perTech[k].aantal && T[k]).sort((a, b) => perTech[b].tijd - perTech[a].tijd);
  const maxT = Math.max(1, ...rijen.map(k => perTech[k].tijd));
  const techTabel = rijen.map(k => { const s = perTech[k], nu = s.tijd / s.aantal, g = gem[k] && gem[k][1] ? gem[k][0] / gem[k][1] : nu;
    return `<tr><td>${T[k].naam}<span class="kr-staaf"><i style="width:${s.tijd / maxT * 100}%"></i></span></td><td>${Math.round(s.tijd)} s</td><td>${s.aantal}×</td><td>${nu.toFixed(1)} s</td><td>${g.toFixed(1)} s</td></tr>`; }).join("");
  const zwak = fout.length > 1 ? "fout" : rijen[0];
  const tip = zwak ? `<p class="kr-tip"><b>Hier win je de meeste tijd: ${T[zwak].naam.toLowerCase()}.</b> ${T[zwak].tip}</p>` : "";
  const reeks = [...eerder, partij].slice(-12), top = Math.max(...reeks.map(x => x.t));
  const vorm = reeks.length > 1 ? `<div class="kr-vorm" role="img" aria-label="Je laatste ${reeks.length} tijden op ${dn}">${reeks.map((x, i) => `<i class="${i === reeks.length - 1 ? "nu" : ""}" style="height:${Math.max(8, x.t / top * 100)}%" title="${x.d}: ${klok(x.t)}"></i>`).join("")}</div><p class="toel">Je laatste ${reeks.length} tijden op ${dn}; de gele is deze puzzel.</p>` : "";
  analyseEl.innerHTML = `
  <section class="kr-na">
    <h2>${ik ? veilig(ik) + ": opgelost" : "Opgelost"} in ${klok(totaal)}</h2>
    <p class="toel">${recordTekst} De woorden waren: ${p.woorden.map(w => `<b>${w.woord}</b>`).join(", ")}.</p>
    <div class="kr-tegels">
      <div><b>${klok(totaal)}</b><span>tijd</span></div>
      <div><b>${partij.h}</b><span>${partij.h === 1 ? "hint" : "hints"}</span></div>
      <div><b>${partij.f}</b><span>${partij.f === 1 ? "fout woord" : "foute woorden"}</span></div>
      <div><b>${langst ? Math.round(langst) + " s" : "geen"}</b><span>langste stilstand</span></div>
    </div>
    ${vorm}
    <div class="kr-knoppen"><button id="wdVolgende" class="hoofd">Oefenpuzzel spelen</button></div>
  </section>
  <section class="kr-na"><h2>Foute woorden</h2>
    ${fout.length ? `<p class="toel">Een fout woord is een pad dat geen (begin van een) verborgen woord is. Rood gestreept is wat je trok.</p>${foutKaarten}` : `<p class="conclusie">Geen. Elk woord dat je trok, was goed.</p>`}
  </section>
  <section class="kr-na"><h2>Waar liep je vast</h2>
    ${vast.length ? `<p class="toel">De rode blokken zijn je langste denkpauzes (vanaf ${secTekst(vastVanaf())}). Per pauze zie je het bord van dat moment en wat de hint daar had laten zien.</p>
    <div class="kr-lijn" aria-hidden="true">${blokken}${tikken}${foutTikken}${hintTikken}</div>
    <div class="kr-lijn-as" aria-hidden="true"><span>0:00</span><span>${klok(totaal)}</span></div>${kaarten}` : `<p class="conclusie">Nergens. Je stond nooit langer dan ${secTekst(vastVanaf())} stil.</p>`}
  </section>
  <section class="kr-na"><h2>Je hints</h2>${hintMomenten.length ? hintKaarten : `<p class="conclusie">Geen. Je hebt deze puzzel helemaal zelf opgelost.</p>`}</section>
  ${rijen.length ? `<section class="kr-na"><h2>Denktijd per soort stap</h2>
    <p class="toel">Bij elke denkpauze van ${secTekst(pauzeVanaf())} of meer is gekeken wat de hint op dat moment had gedaan: een nieuw woord beginnen, een woord afmaken of een fout herstellen.</p>
    <div class="scroll"><table class="tbl vrij kr-tech"><thead><tr><th>Soort stap</th><th>Totaal</th><th>Pauzes</th><th>Per keer</th><th>Jouw gem.</th></tr></thead><tbody>${techTabel}</tbody></table></div>${tip}</section>` : tip ? `<section class="kr-na">${tip}</section>` : ""}`;
  analyseEl.querySelector("#wdVolgende").onclick = () => { start(false); doel.scrollIntoView({ behavior:"smooth", block:"start" }); };
  if(!terugkijken) analyseEl.querySelector(".kr-na").scrollIntoView({ behavior:"smooth", block:"start" });
}

/* ---- gedeelde uitslag ---- */
async function haalUitslag(){
  if(!API){ uitslag = { datum:vandaag(), status:"fout", rijen:[] }; return werkBij(); }
  const datum = vandaag();
  if(uitslag.datum !== datum) uitslag = { datum, status:"laden", rijen:[] };
  try{
    const r = await fetch(`${API}${API.includes("?") ? "&" : "?"}action=training&spel=${SPEL}&datum=${datum}`, { cache:"no-store" });
    const j = await r.json();
    uitslag = j.ok && Array.isArray(j.training) && j.versie >= 4 ? { datum, status:"ok", rijen:j.training } : { datum, status:"oud", rijen:[] };
  }catch(err){ uitslag = { datum, status:"fout", rijen:[] }; }
  werkBij();
  if(uitslag.status === "ok" && (opslag.wachtrij || []).length && leesKort(CODE_SLEUTEL)) verstuur();
}
let bezigMetSturen = false;
async function verstuur(){
  const code = leesKort(CODE_SLEUTEL);
  if(bezigMetSturen || !API || !code || uitslag.status !== "ok"){ tekenUitslag(); return; }
  bezigMetSturen = true; deelMelding = "";
  let gelukt = false;
  for(const item of (opslag.wachtrij || []).slice()){
    let j;
    try{ const r = await fetch(API, { method:"POST", headers:{ "Content-Type":"text/plain;charset=utf-8" }, body:JSON.stringify(Object.assign({ code, soort:"training", spel:SPEL }, item)) }); j = await r.json(); }
    catch(err){ deelMelding = "Geen verbinding met de Google Sheet. Je tijd wordt later opnieuw verstuurd."; break; }
    if(j.ok || j.code === "datum"){
      opslag.wachtrij = opslag.wachtrij.filter(x => x !== item); bewaar(opslag); gelukt = gelukt || j.ok;
      if(j.bestond && j.resultaat && j.resultaat.Tijd !== item.tijd) deelMelding = `Er stond al een tijd voor ${item.speler} (${klok(j.resultaat.Tijd)}). Die eerste blijft staan.`;
    } else if(j.code === "groepscode"){ zetKort(CODE_SLEUTEL, ""); deelMelding = "De groepscode klopt niet."; break; }
    else { deelMelding = j.fout || "Delen is mislukt."; break; }
  }
  bezigMetSturen = false;
  if(gelukt) haalUitslag(); else tekenUitslag();
}
function serverResultaat(){ return uitslag.status === "ok" ? uitslag.rijen.find(r => r.Speler === ik && r.Dag === dag) : null; }
function geblokkeerd(){ return dagpuzzel && !gestart && !!serverResultaat(); }
function tekenUitslag(){
  const el = doel.querySelector("#wdUitslag");
  el.hidden = !dagpuzzel;
  if(!dagpuzzel) return;
  const D = L.DAGEN[dag];
  const wacht = (opslag.wachtrij || []).filter(x => x.datum === vandaag() && x.dag === dag);
  const gespeeld = uitslag.rijen.filter(r => r.Dag === dag).map(r => ({ naam:r.Speler, t:r.Tijd, h:r.Hints, f:r.Fouten }));
  for(const w of wacht) if(!gespeeld.some(g => g.naam === w.speler)) gespeeld.push({ naam:w.speler, t:w.tijd, h:w.hints, f:w.fouten, lokaal:true });
  gespeeld.sort((a, b) => (a.h > 0) - (b.h > 0) || a.t - b.t);
  const rest = namenLijst().filter(nm => !gespeeld.some(g => g.naam === nm));
  const rijen = gespeeld.map((g, i) => `<tr class="${g.naam === ik ? "ik" : ""}"><td>${i + 1}</td><td>${veilig(g.naam)}${g.lokaal ? ` <small>nog niet gedeeld</small>` : ""}</td><td>${klok(g.t)}</td><td>${g.h}</td><td>${g.f}</td></tr>`).join("")
    + rest.map(nm => `<tr class="leeg ${nm === ik ? "ik" : ""}"><td>–</td><td>${veilig(nm)}</td><td colspan="3">nog niet gespeeld</td></tr>`).join("");
  let status = "";
  if(uitslag.status === "laden") status = "Uitslag ophalen…";
  else if(uitslag.status === "oud") status = "De gedeelde uitslag voor Wend werkt nog niet: het Apps Script moet eerst worden bijgewerkt. Je tijd blijft op dit apparaat bewaard en wordt daarna alsnog gedeeld.";
  else if(uitslag.status === "fout") status = "De Google Sheet is nu niet bereikbaar. Je ziet alleen wat op dit apparaat staat.";
  const codeNodig = uitslag.status === "ok" && (opslag.wachtrij || []).length && !leesKort(CODE_SLEUTEL);
  el.innerHTML = `<h2>Uitslag van vandaag</h2>
    <p class="toel">${D.naam}, vaste Wend-puzzel (${D.label}). Iedereen speelt hem één keer. Wie zonder hints oplost staat boven wie hints gebruikte; daarna telt de tijd.</p>
    <div class="scroll"><table class="tbl vrij kr-uitslag"><thead><tr><th></th><th>Speler</th><th>Tijd</th><th>Hints</th><th>Fouten</th></tr></thead><tbody>${rijen}</tbody></table></div>
    ${status ? `<p class="toel">${status}</p>` : ""}${deelMelding ? `<p class="toel kr-let">${veilig(deelMelding)}</p>` : ""}
    ${codeNodig ? `<form class="kr-code" id="wdCodeForm"><label>Groepscode om je tijd te delen<input id="wdCode" type="password" autocomplete="off" required></label><button type="submit">Deel mijn tijd</button></form>` : ""}`;
  const f = el.querySelector("#wdCodeForm");
  if(f) f.onsubmit = e => { e.preventDefault(); zetKort(CODE_SLEUTEL, el.querySelector("#wdCode").value.trim()); verstuur(); };
}
function werkBij(){
  if(!p) return;
  const knop = doel.querySelector("#wdStartKnop"), info = doel.querySelector("#wdStartInfo");
  const sr = serverResultaat(), blok = geblokkeerd(), wachtOpSheet = dagpuzzel && API && uitslag.status === "laden";
  knop.hidden = blok;
  knop.disabled = !ik || wachtOpSheet;
  knop.textContent = ik ? `Start als ${ik}` : "Start";
  info.innerHTML = !ik ? "Kies eerst hierboven wie je bent."
    : blok ? `<b>${veilig(ik)}</b> heeft deze puzzel vandaag al gespeeld: ${klok(sr.Tijd)}. Morgen staat er een nieuwe. Oefenen kan met “Nieuwe puzzel”.`
    : wachtOpSheet ? "Even kijken of je vandaag al gespeeld hebt…"
    : dagpuzzel ? `Je tijd komt op naam van <b>${veilig(ik)}</b>. De tijd loopt zodra je start.` : "De tijd loopt zodra je start.";
  toonSoort();
  tekenUitslag();
}
function vulWie(){
  const sel = doel.querySelector("#wdWie"), lijst = namenLijst(), oud = leesKort(SPELER_SLEUTEL);
  if(lijst.includes(oud)) ik = oud; else if(!lijst.includes(ik)) ik = "";
  sel.innerHTML = `${ik ? "" : `<option value="">kies je naam…</option>`}${lijst.map(nm => `<option${nm === ik ? " selected" : ""}>${veilig(nm)}</option>`).join("")}`;
}
function toonSoort(){
  const D = L.DAGEN[dag];
  const lengtes = p ? p.woorden.map(w => w.pad.length).sort((a, b) => a - b) : [];
  const opbouw = p ? ` · ${lengtes.length} woorden van ${lengtes.slice(0, -1).join(", ")} en ${lengtes[lengtes.length - 1]} letters` : "";
  if(echtNr){
    doel.querySelector("#wdSoort").innerHTML = `<b>Echte LinkedIn-puzzel #${echtNr}</b> · ${datumKort(p.echt.datum)} · ${p.C}×${p.R}${opbouw}<br>Precies zoals hij op LinkedIn stond. Oefenpuzzel: telt niet als de vaste puzzel van de dag.`;
    return;
  }
  const regel = !dagpuzzel ? "Oefenpuzzel: telt niet als de vaste puzzel van de dag."
    : klaar ? `Deze puzzel heb je vandaag al gespeeld (${klok(tijd())}). Morgen staat er een nieuwe. Oefenen kan met “Nieuwe puzzel”.`
    : "Vaste puzzel van vandaag: iedereen krijgt dezelfde en je speelt hem één keer.";
  doel.querySelector("#wdSoort").innerHTML = `<b>${D.naam}</b> · ${p ? p.C + "×" + p.R : ""} · ${D.label} · zoals LinkedIn ${D.zoals}${opbouw}${dag === weekdag() ? " · de dag van vandaag" : ""}<br>${regel}`;
}

/* ---- starten ---- */
function start(vaste, echt){
  dagpuzzel = vaste;
  echtNr = !vaste && echt ? echt : 0;
  const seed = vaste ? L.hash(`wend-${vandaag()}-${dag}`) : (Math.random() * 4294967296) >>> 0;
  p = echtNr ? L.echtePuzzel(echtNr) : L.genereerDag(dag, seed);
  doel.querySelector("#wdEcht").value = String(echtNr);
  pogingen = []; volgorde = []; terug = []; log = []; hints = 0; fouten = 0; klaar = false; licht = null;
  verstreken = 0; sinds = null; gestart = false; sleep = null; melding = ""; meldInfo = false; koelTot = 0;
  clearTimeout(koelTimer); clearTimeout(meldTimer);
  analyseEl.innerHTML = "";
  doel.querySelectorAll("#wdDag button").forEach(b => b.setAttribute("aria-pressed", !echtNr && +b.dataset.dag === dag));
  vulWie();
  const oud = vaste && ik ? vasteStand()[standSleutel()] : null;
  if(oud && Array.isArray(oud.pogingen) && oud.pogingen.every(g => Array.isArray(g) && g.every(c => p.letters[c] && p.letters[c] !== "."))){
    pogingen = oud.pogingen; volgorde = oud.volgorde || []; log = oud.log || []; terug = oud.terug || [];
    verstreken = oud.verstreken || 0; hints = oud.hints || 0; gestart = true;
  }
  teken();
  if(oud && gestart && oud.klaar && oud.partij) klaarMaken({ partij:oud.partij, eerder:oud.eerder || 0 });
  else if(gestart){ melding = vasteMelding(); loop(zichtbaar && !document.hidden); }
  werkBij();
  teken();
}
doel.querySelector("#wdWie").onchange = e => { loop(false); ik = e.target.value; zetKort(SPELER_SLEUTEL, ik); start(dagpuzzel); };
doel.querySelector("#wdStartKnop").onclick = () => {
  if(!ik || geblokkeerd()) return;
  gestart = true; teken(); loop(zichtbaar && !document.hidden); bewaarStand();
  const eerste = bord.querySelector('[data-cel][tabindex="0"]'); if(eerste) eerste.focus({ preventScroll:true });
};
doel.querySelectorAll("#wdDag button").forEach(b => b.onclick = () => { loop(false); dag = +b.dataset.dag; start(true); });
terugKnop.onclick = () => {
  if(klaar || !terug.length) return;
  const vorig = terug.pop();
  log.push({ t:tijd(), voor:pogingen, na:vorig.pogingen, terug:true });
  pogingen = vorig.pogingen; volgorde = vorig.volgorde; licht = null; meldInfo = false;
  naZet();
};
hintKnop.onclick = geefHint;
doel.querySelector("#wdWis").onclick = () => { if(pogingen.length){ meldInfo = false; zetPogingen([], { wis:true }); } };
doel.querySelector("#wdNieuw").onclick = () => { loop(false); start(false); };
doel.querySelector("#wdEcht").onchange = e => { const nr = +e.target.value; if(!nr) return; loop(false); start(false, nr); };

document.addEventListener("visibilitychange", () => loop(zichtbaar && !document.hidden));
setInterval(() => { if(sinds !== null) klokEl.textContent = klok(tijd()); }, 250);
setInterval(() => { if(sinds !== null) bewaarStand(); }, 5000);
window.addEventListener("pagehide", () => { if(sinds !== null) bewaarStand(); });

window.Wend = {
  toon(){
    zichtbaar = true;
    const naam = leesKort(SPELER_SLEUTEL), wissel = naam && naam !== ik && namenLijst().includes(naam) && (!gestart || klaar);
    if(!p) start(true); else if(wissel) start(dagpuzzel); else loop(!document.hidden);
    haalUitslag();
  },
  verberg(){ zichtbaar = false; loop(false); }
};
})();
