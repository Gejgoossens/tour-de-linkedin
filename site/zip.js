/* Zip: trainingsversie van het padspel. Bord, bediening, hint en de analyse achteraf.
   Bediening, uiterlijk en hint volgen LinkedIn (linkedin.com/games/zip): sleep een pad vanaf 1 langs de nummers
   op volgorde, terugslepen maakt het pad korter, en een tik op het pad knipt het daar af. Het pad is een dikke lijn
   in een van de zeven kleurthema's van LinkedIn; de hint wist het pad tot vóór de eerste fout en verlengt het
   met één vakje, met een pijltje naar het volgende vakje. Daarna 10 seconden wachten.
   De logica (oplosser, generator, echte puzzels) staat in zip-logica.js. */
(function(){
"use strict";
const L = window.ZipLogica;
const doel = document.getElementById("speelZip");
if(!L || !doel) return;

const SPEL = "Zip", OPSLAG = "tdl-zip";
function lees(){ try{ return JSON.parse(localStorage.getItem(OPSLAG)) || {}; }catch(err){ return {}; } }
function bewaar(o){ try{ localStorage.setItem(OPSLAG, JSON.stringify(o)); }catch(err){} }
const opslag = Object.assign({ partijen:[] }, lees());
opslag.partijen = opslag.partijen.filter(x => x.dag >= 0 && x.dag < 7);
/* Vanaf hoeveel seconden stilstand telt een pauze als "vastlopen" (ma t/m zo)? 6×6 sneller dan 8×8. */
const VAST_VANAF = [3, 3, 4, 4, 4, 4, 5];
const vastVanaf = () => VAST_VANAF[dag];
const pauzeVanaf = () => Math.max(1, Math.round(VAST_VANAF[dag] * 4) / 10);
const secTekst = x => `${String(x).replace(".", ",")} ${x === 1 ? "seconde" : "seconden"}`;
const weekdag = () => (new Date().getDay() + 6) % 7;
let dag = weekdag();

/* de zeven kleurthema's van LinkedIn: vakjes in de achtergrondkleur, het pad van begin- via midden- naar eindkleur */
const THEMA = [
  { bg:"rgba(238, 53, 46, 0.3)",  kleuren:["#ee352e", "#ee5b14", "#f69b01"] },
  { bg:"rgba(238, 91, 20, 0.3)",  kleuren:["#ee5b14", "#f27b0b", "#f69b01"] },
  { bg:"rgba(105, 205, 56, 0.3)", kleuren:["#69cd38", "#35b03a", "#00933c"] },
  { bg:"rgba(0, 147, 60, 0.3)",   kleuren:["#00933c", "#019a8f", "#01a1e2"] },
  { bg:"rgba(1, 161, 226, 0.3)",  kleuren:["#01a1e2", "#0175dc", "#0049d5"] },
  { bg:"rgba(0, 73, 213, 0.3)",   kleuren:["#0049d5", "#5d3ec1", "#b933ad"] },
  { bg:"rgba(185, 51, 173, 0.3)", kleuren:["#b933ad", "#d4346e", "#ee352e"] }
];
let thema = THEMA[Math.floor(Math.random() * THEMA.length)];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function mengKleur(t){
  const [a, m, e] = thema.kleuren.map(hex), [x, y, f] = t < .5 ? [a, m, t * 2] : [m, e, (t - .5) * 2];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * f)).join(",")})`;
}

/* ---- wie speelt er, en de gedeelde uitslag in de Google Sheet ---- */
const API = (window.TOUR_CONFIG || {}).APPS_SCRIPT_URL || "";
const CODE_SLEUTEL = "tdl-groepscode", SPELER_SLEUTEL = "tdl-stat-speler";
const veilig = t => String(t).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const leesKort = k => { try{ return localStorage.getItem(k) || ""; }catch(err){ return ""; } };
const zetKort = (k, v) => { try{ v ? localStorage.setItem(k, v) : localStorage.removeItem(k); }catch(err){} };
function namenLijst(){
  try{ return spelerLijst.length ? spelerLijst.filter(x => x.Actief).map(x => x.Naam) : spelers.slice(); }catch(err){ return []; }
}
let ik = "";
let uitslag = { datum:"", status:"laden", rijen:[] };
let deelMelding = "";
function datumKort(d){ const [j, m, dd] = d.split("-").map(Number); return `${dd} ${["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"][m - 1]} ${j}`; }
function klok(s){ s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
function vandaag(){ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

/* ---- stand van de lopende puzzel ---- */
let p = null;          // puzzel: { N, nummers, muren, opl, echt? }
let echtNr = 0;
let pad = [];          // het getekende pad, begint altijd op 1
let terug = [];        // ongedaan-stapel: eerdere paden
let log = [];          // { t, voor, na, hint?, terug?, wis?, tech?, tekst? }
let hints = 0, fouten = 0, klaar = false, dagpuzzel = true;
let verstreken = 0, sinds = null, zichtbaar = false, gestart = false;
let sleep = null, pijl = -1, melding = "", meldInfo = false, meldTimer = null;
const KOEL_MS = 10000;
let koelTot = 0, koelTimer = null;

function vasteStand(){
  if(!opslag.vast || opslag.vast.datum !== vandaag()) opslag.vast = { datum:vandaag(), dagen:{} };
  return opslag.vast.dagen;
}
const standSleutel = () => `${ik}|${dag}`;
const vanMij = x => x.wie === undefined || x.wie === ik;
function bewaarStand(extra){
  if(!dagpuzzel || !gestart || !p) return;
  const dagen = vasteStand();
  dagen[standSleutel()] = Object.assign(dagen[standSleutel()] || {}, { pad, log, terug, verstreken:tijd(), hints, klaar }, extra || {});
  bewaar(opslag);
}
function tijd(){ return verstreken + (sinds === null ? 0 : (performance.now() - sinds) / 1000); }
function loop(aan){
  if(aan && sinds === null && !klaar && p && gestart) sinds = performance.now();
  if(!aan && sinds !== null){ verstreken = tijd(); sinds = null; bewaarStand(); }
}

/* ---- opbouw ---- */
doel.innerHTML = `
<section class="kr">
  <h2>Zip-training</h2>
  <p class="toel">Trek één pad door het hele bord. Begin bij 1 en ga langs 2, 3 en verder op volgorde naar het laatste nummer. Elk vakje komt precies één keer in het pad, alleen recht (nooit schuin) en nooit door een dikke muur.</p>
  <div class="kr-balk">
    <div class="tabs kr-dagen" id="zpDag" role="group" aria-label="Kies een dag">${L.DAGEN.map((d, i) => `<button data-dag="${i}" title="${d.naam}: ${d.label}, zoals LinkedIn ${d.zoals}">${d.kort}<small>${d.klein}</small></button>`).join("")}</div>
    <div class="kr-klok" id="zpKlok" aria-label="Tijd">0:00</div>
  </div>
  <label class="kr-wie">Je speelt als <select id="zpWie" aria-label="Wie speelt er"></select></label>
  <label class="kr-wie sb-echt">Of speel een echte LinkedIn-puzzel <select id="zpEcht" aria-label="Echte LinkedIn-puzzel"><option value="0">kies…</option>${L.ECHT.slice().reverse().map(e => `<option value="${e.nr}">#${e.nr} · ${datumKort(e.datum)} · ${e.N}×${e.N}</option>`).join("")}</select></label>
  <p class="kr-soort" id="zpSoort"></p>
  <div class="kr-veld zp-veld">
    <div class="zp-bord" id="zpBord"></div>
    <div class="kr-start" id="zpStart"><button type="button" id="zpStartKnop">Start</button><span id="zpStartInfo"></span></div>
  </div>
  <p class="tg-melding" id="zpMelding" role="status" aria-live="polite"></p>
  <div class="kr-knoppen tg-knoppen">
    <button id="zpTerug">Ongedaan maken</button>
    <button id="zpHint" class="sb-hintknop"><span>Hint</span></button>
  </div>
  <div class="kr-knoppen tg-knoppen sb-extra"><button id="zpWis">Wissen</button><button id="zpNieuw">Nieuwe puzzel</button></div>
  <p class="sb-voorlees" id="zpVoorlees" role="status" aria-live="polite"></p>
  <details class="kr-uitleg">
    <summary>Zo speel je</summary>
    <ul>
      <li>Sleep vanaf 1 door de vakjes. Sleep je terug, dan wordt het pad korter. Tik op een vakje van je pad om het daar af te knippen.</li>
      <li>Met de pijltjestoetsen kan het ook: elke toets is één stap, terug over je pad maakt het korter.</li>
      <li>De nummers moeten op volgorde. Kom je eerst langs een later nummer, dan zegt het spel dat.</li>
      <li>Je bent klaar als het pad op het laatste nummer eindigt en elk vakje gevuld is.</li>
      <li>De hint werkt als op LinkedIn: hij wist je pad tot vóór je eerste fout en verlengt het met één vakje. Het pijltje wijst waar het daarna heen moet. Na een hint moet je 10 seconden wachten.</li>
      <li>Na afloop zie je waar je vastliep, waar je pad de verkeerde kant op ging en wat de goede stap was.</li>
    </ul>
  </details>
</section>
<section class="kr-na" id="zpUitslag" hidden></section>
<div id="zpAnalyse"></div>`;

const bord = doel.querySelector("#zpBord"), klokEl = doel.querySelector("#zpKlok"), meldingEl = doel.querySelector("#zpMelding");
const voorleesEl = doel.querySelector("#zpVoorlees"), analyseEl = doel.querySelector("#zpAnalyse");
const terugKnop = doel.querySelector("#zpTerug"), hintKnop = doel.querySelector("#zpHint");

/* ---- tekenen ---- */
/* Eén bord-tekening voor het speelbord en de minibordjes. mark: { doel:vakje, fout:[vakjes], pijl:vakje } */
function bordHtml(st, mark, mini){
  const N = p.N, NN = N * N, op = new Map(st.map((c, k) => [c, k]));
  const volgende = (() => { let v = 1; for(const c of st) if(p._nr[c] === v) v++; return p.nummers[v - 1]; })();
  let cellen = "";
  for(let i = 0; i < NN; i++){
    const r = (i / N) | 0, c = i % N, nr = p._nr[i];
    let k = "zp-cel";
    if(op.has(i)) k += " vol";
    if(mark && mark.doel === i) k += " doel";
    if(mark && mark.fout && mark.fout.includes(i)) k += " fout";
    if(c === N - 1) k += " rr"; if(r === N - 1) k += " ro";
    const wat = nr ? `nummer ${nr}` : "leeg vakje";
    cellen += `<${mini ? "div" : "button type=\"button\" tabindex=\"-1\""} class="${k}" data-cel="${i}"${mini ? "" : ` aria-label="${L.naamCel(p, i)}, ${wat}${op.has(i) ? ", in het pad" : ""}"`}>${nr ? `<span class="zp-nr${!mini && i === volgende && !klaar ? " volgende" : ""}">${nr}</span>` : ""}</${mini ? "div" : "button"}>`;
  }
  /* muren als dikke balken op de grens tussen twee vakjes */
  const muren = p.muren.map(([a, b]) => {
    const r = (a / N) | 0, c = a % N;
    return b === a + 1
      ? `<i class="zp-muur v" style="left:${(c + 1) / N * 100}%;top:${r / N * 100}%;height:${100 / N}%"></i>`
      : `<i class="zp-muur h" style="left:${c / N * 100}%;top:${(r + 1) / N * 100}%;width:${100 / N}%"></i>`;
  }).join("");
  /* het pad: korte stukjes met een kleur die over de lengte van het bord verloopt */
  const xy = c => [(c % N) + .5, ((c / N) | 0) + .5];
  let lijn = "";
  if(st.length === 1){ const [x, y] = xy(st[0]); lijn = `<circle cx="${x}" cy="${y}" r=".3" fill="${mengKleur(0)}"/>`; }
  for(let k = 1; k < st.length; k++){
    const [x1, y1] = xy(st[k - 1]), [x2, y2] = xy(st[k]);
    lijn += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${mengKleur((k - .5) / Math.max(1, NN - 1))}"/>`;
  }
  let pijlHtml = "";
  if(mark && mark.pijl >= 0 && st.length){
    const [x1, y1] = xy(st[st.length - 1]), [x2, y2] = xy(mark.pijl), hoek = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    pijlHtml = `<g transform="translate(${x1} ${y1}) rotate(${hoek})"><path d="M.16 0 L-.06 -.15 M.16 0 L-.06 .15 M.16 0 H-.16" class="zp-pijl"/></g>`;
  }
  return `<div class="zp-raster" style="--n:${N}">${cellen}</div>
    <svg class="zp-pad" viewBox="0 0 ${N} ${N}" aria-hidden="true"><g stroke-width=".6" stroke-linecap="round">${lijn}</g>${pijlHtml}</svg>
    <div class="zp-muren" aria-hidden="true">${muren}</div>`;
}
function miniBord(st, mark){ return `<div class="zp-bord zp-mini" style="--n:${p.N};--bg:${thema.bg}" aria-hidden="true">${bordHtml(st, mark, true)}</div>`; }
function teken(){
  bord.style.setProperty("--n", p.N);
  bord.style.setProperty("--bg", thema.bg);
  bord.style.setProperty("--ring", thema.kleuren[0]);
  const actief = document.activeElement && bord.contains(document.activeElement) ? +document.activeElement.dataset.cel : -1;
  bord.innerHTML = bordHtml(pad, { pijl }, false);
  const kop = pad[pad.length - 1];
  bord.querySelectorAll("[data-cel]").forEach(b => b.tabIndex = +b.dataset.cel === kop ? 0 : -1);
  if(actief >= 0){ const el = bord.querySelector(`[data-cel="${kop}"]`); if(el) el.focus({ preventScroll:true }); }
  meldingEl.textContent = melding;
  meldingEl.classList.toggle("info", meldInfo);
  bord.classList.toggle("klaar", klaar);
  bord.classList.toggle("wacht", !gestart);
  doel.querySelector("#zpStart").hidden = gestart;
  terugKnop.disabled = klaar || !gestart || !terug.length;
  doel.querySelector("#zpWis").disabled = klaar || !gestart || pad.length < 2;
  hintKnop.disabled = klaar || !gestart;
  hintKnop.classList.toggle("koelt", performance.now() < koelTot);
  klokEl.textContent = klok(tijd());
}
function zegKort(t, info, ms){
  melding = t; meldInfo = !!info;
  clearTimeout(meldTimer);
  meldTimer = setTimeout(() => { if(melding === t){ melding = ""; meldInfo = false; teken(); } }, ms || 2500);
}

/* ---- het pad veranderen ---- */
function zetPad(nieuw, extra){
  if(klaar || !gestart) return;
  const voor = pad;
  if(nieuw.length === voor.length && nieuw.every((c, k) => c === voor[k])) return;
  terug.push(voor);
  pad = nieuw;
  log.push(Object.assign({ t:tijd(), voor, na:nieuw }, extra || {}));
  naZet();
}
function naZet(){
  if(L.klaar(p, pad)){ melding = ""; klaarMaken(); }
  else if(pad[pad.length - 1] === p.nummers[p.nummers.length - 1]) zegKort("Oeps! Vul elk vakje van het bord.", false, 3500);
  bewaarStand();
  teken();
}
/* één stap van het pad richting vakje c (voor slepen en pijltjes); geeft false als het niet kan */
function stapNaar(st, c){
  const kop = st[st.length - 1];
  if(st.length > 1 && st[st.length - 2] === c) return st.slice(0, -1);
  const f = L.stapFout(p, st, c);
  if(f === "volgorde"){ zegKort("Oeps! Volg de nummers op volgorde."); return null; }
  if(f) return null;
  return st.concat(c);
}

/* slepen: het vakje onder de vinger uitrekenen uit de positie op het bord */
function celOp(x, y){
  const r = bord.getBoundingClientRect(), N = p.N;
  const c = Math.floor((x - r.left) / r.width * N), rij = Math.floor((y - r.top) / r.height * N);
  return c < 0 || rij < 0 || c >= N || rij >= N ? -1 : rij * N + c;
}
function sleepNaar(c){
  if(c < 0) return;
  let st = sleep.pad, veilig = 0;
  /* een snelle veeg kan vakjes overslaan: loop er stap voor stap heen */
  while(st[st.length - 1] !== c && veilig++ < p.N * 2){
    const kop = st[st.length - 1], N = p.N;
    const dr = ((c / N) | 0) - ((kop / N) | 0), dc = c % N - kop % N;
    const volg = Math.abs(dr) >= Math.abs(dc) ? kop + Math.sign(dr) * N : kop + Math.sign(dc);
    const nieuw = stapNaar(st, volg);
    if(!nieuw) break;
    st = nieuw;
  }
  if(st !== sleep.pad){ sleep.pad = st; pad = st; pijl = -1; teken(); }
}
bord.addEventListener("pointerdown", e => {
  if(klaar || !gestart || !p || e.button > 0) return;
  const c = celOp(e.clientX, e.clientY);
  if(c < 0) return;
  const i = pad.indexOf(c);
  let start = pad;
  if(i >= 0) start = pad.slice(0, i + 1);                          // tik op het pad: knip het daar af
  else { const n = stapNaar(pad, c); if(!n) return; start = n; }   // tik naast de kop: één stap
  sleep = { begin:pad, pad:start, id:e.pointerId };
  pad = start; pijl = -1;
  try{ bord.setPointerCapture(e.pointerId); }catch(err){}
  e.preventDefault();
  teken();
});
bord.addEventListener("pointermove", e => { if(sleep && e.pointerId === sleep.id) sleepNaar(celOp(e.clientX, e.clientY)); });
function stopSlepen(e){
  if(!sleep || (e && e.pointerId !== sleep.id)) return;
  const s = sleep; sleep = null;
  pad = s.begin;
  zetPad(s.pad);
  teken();
}
bord.addEventListener("pointerup", stopSlepen);
bord.addEventListener("pointercancel", stopSlepen);
bord.addEventListener("keydown", e => {
  if(klaar || !gestart || !p) return;
  const st = { ArrowUp:-p.N, ArrowDown:p.N, ArrowLeft:-1, ArrowRight:1 }[e.key];
  if(!st) return;
  e.preventDefault();
  const kop = pad[pad.length - 1], c = kop + st;
  if(c < 0 || c >= p.N * p.N || (Math.abs(st) === 1 && ((c / p.N) | 0) !== ((kop / p.N) | 0))) return;
  const nieuw = stapNaar(pad, c);
  if(nieuw){ pijl = -1; zetPad(nieuw); }
});

/* ---- hint zoals LinkedIn ---- */
function geefHint(){
  if(klaar || !gestart) return;
  if(performance.now() < koelTot){ zegKort("Je moet even wachten voordat je weer een hint kunt gebruiken.", true, 3000); teken(); return; }
  const h = L.hint(p, pad);
  if(!h) return;
  hints++;
  const tech = L.techniek(p, h.wis ? pad.slice(0, L.eersteFout(p, pad)) : pad);
  const basis = h.wis ? pad.slice(0, L.eersteFout(p, pad)) : pad;
  pijl = h.richting === undefined ? -1 : h.richting;
  zetPad(h.pad, { hint:true, tech, basis, tekst:L.beschrijf(p, basis, tech) });
  pijl = h.richting === undefined ? -1 : h.richting;
  zegKort(h.wis ? "We hebben je pad gewist tot je eerste fout, en het verlengd." : "We hebben je pad verlengd!", true, 4000);
  voorleesEl.textContent = melding;
  koelTot = performance.now() + KOEL_MS;
  clearTimeout(koelTimer);
  koelTimer = setTimeout(() => { voorleesEl.textContent = "De hintknop werkt weer."; teken(); }, KOEL_MS);
  teken();
}

/* ---- analyse achteraf ---- */
function klaarMaken(terugkijken){
  klaar = true; pijl = -1;
  loop(false);
  const totaal = tijd();
  /* foute stukken: een zet waarna het pad niet meer op de oplossing lag, terwijl het dat ervoor wel deed */
  const fout = [];
  log.forEach((z, i) => {
    if(z.hint || L.eersteFout(p, z.voor) >= 0 || L.eersteFout(p, z.na) < 0) return;
    let hersteld = null;
    for(let k = i + 1; k < log.length; k++) if(L.eersteFout(p, log[k].na) < 0){ hersteld = log[k].t; break; }
    fout.push({ z, hersteld });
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
  const tikken = log.filter(z => !z.hint && L.eersteFout(p, z.na) < 0).map(z => `<u style="left:${z.t / totaal * 100}%"></u>`).join("");
  const foutTikken = fout.map(f => `<s class="sb-fout" style="left:${f.z.t / totaal * 100}%"></s>`).join("");
  const hintTikken = hintMomenten.map(m => `<s style="left:${m.t / totaal * 100}%"></s>`).join("");

  const kaarten = vast.map((m, i) => {
    const goed = L.eersteFout(p, m.z.voor) < 0;
    const mark = goed ? { doel:p.opl[m.z.voor.length], pijl:p.opl[m.z.voor.length] } : { fout:m.z.voor.slice(L.eersteFout(p, m.z.voor)) };
    const uitleg = goed ? `<b>${T[m.tech].naam}.</b> ${L.beschrijf(p, m.z.voor, m.tech)}` : `<b>Je pad lag al verkeerd.</b> De rood gestreepte vakjes horen niet op deze plek in het pad; je zocht verder op een spoor dat niet kon kloppen.`;
    return `<div class="kr-kaart">${miniBord(m.z.voor, mark)}<div><h3><span class="kr-nr">${i + 1}</span>${Math.round(m.duur)} s stil na ${klok(m.t - m.duur)}</h3><p>${uitleg}</p></div></div>`;
  }).join("");
  const foutKaarten = fout.slice(0, 6).map((f, i) => {
    const k = L.eersteFout(p, f.z.na), basis = f.z.na.slice(0, k);
    const tech = L.techniek(p, basis);
    const duurde = f.hersteld === null ? "" : ` Je had het na ${Math.max(1, Math.round(f.hersteld - f.z.t))} s hersteld.`;
    return `<div class="kr-kaart">${miniBord(f.z.na, { fout:f.z.na.slice(k), doel:p.opl[k] })}<div><h3><span class="kr-nr">${i + 1}</span>Verkeerde kant op na ${klok(f.z.t)}</h3>
      <p>Vanaf ${L.naamCel(p, basis[basis.length - 1])} ging je pad naar ${L.naamCel(p, f.z.na[k])}, maar daar kon de oplossing niet langs.${duurde}</p>
      <p class="kr-deed"><b>Wat wel kon (omlijnd).</b> ${L.beschrijf(p, basis, tech)}</p></div></div>`;
  }).join("");
  const hintKaarten = hintMomenten.slice(0, 8).map((m, i) => {
    const sec = Math.round(m.duur), tech = m.z.tech;
    const start = tech === "fout" ? "Je pad lag al verkeerd; de hint wiste het stuk na je eerste fout." : m.naHint ? "Je vroeg deze hint direct na de vorige." : sec < 3 ? "Je vroeg deze hint vrijwel meteen." : `Je zocht ${sec} s voordat je deze hint vroeg.`;
    return `<div class="kr-kaart">${miniBord(m.z.na, { pijl:p.opl[m.z.na.length] ?? -1, doel:m.z.na[m.z.na.length - 1] })}<div><h3><span class="kr-nr hint">${i + 1}</span>Hint na ${klok(m.t)}</h3><p>${m.z.tekst}</p><p class="kr-deed"><b>Waarom je hem nodig had.</b> ${start} ${T[tech].tip}</p></div></div>`;
  }).join("");
  const gem = {};
  for(const x of opslag.partijen.filter(vanMij)) for(const k in x.tech || {}){ const g = gem[k] || (gem[k] = [0, 0]); g[0] += x.tech[k][0]; g[1] += x.tech[k][1]; }
  const rijen = Object.keys(perTech).filter(k => perTech[k].aantal && T[k]).sort((a, b) => perTech[b].tijd - perTech[a].tijd);
  const maxT = Math.max(1, ...rijen.map(k => perTech[k].tijd));
  const techTabel = rijen.map(k => {
    const s = perTech[k], nu = s.tijd / s.aantal, g = gem[k] && gem[k][1] ? gem[k][0] / gem[k][1] : nu;
    return `<tr><td>${T[k].naam}<span class="kr-staaf"><i style="width:${s.tijd / maxT * 100}%"></i></span></td><td>${Math.round(s.tijd)} s</td><td>${s.aantal}×</td><td>${nu.toFixed(1)} s</td><td>${g.toFixed(1)} s</td></tr>`;
  }).join("");
  const zwak = fout.length > 1 ? "fout" : rijen[0];
  const tip = zwak ? `<p class="kr-tip"><b>Hier win je de meeste tijd: ${T[zwak].naam.toLowerCase()}.</b> ${T[zwak].tip}</p>` : "";
  const reeks = [...eerder, partij].slice(-12), top = Math.max(...reeks.map(x => x.t));
  const vorm = reeks.length > 1 ? `<div class="kr-vorm" role="img" aria-label="Je laatste ${reeks.length} tijden op ${dn}">${reeks.map((x, i) => `<i class="${i === reeks.length - 1 ? "nu" : ""}" style="height:${Math.max(8, x.t / top * 100)}%" title="${x.d}: ${klok(x.t)}"></i>`).join("")}</div><p class="toel">Je laatste ${reeks.length} tijden op ${dn}; de gele is deze puzzel.</p>` : "";

  analyseEl.innerHTML = `
  <section class="kr-na">
    <h2>${ik ? veilig(ik) + ": opgelost" : "Opgelost"} in ${klok(totaal)}</h2>
    <p class="toel">${recordTekst}</p>
    <div class="kr-tegels">
      <div><b>${klok(totaal)}</b><span>tijd</span></div>
      <div><b>${partij.h}</b><span>${partij.h === 1 ? "hint" : "hints"}</span></div>
      <div><b>${partij.f}</b><span>${partij.f === 1 ? "verkeerde afslag" : "verkeerde afslagen"}</span></div>
      <div><b>${langst ? Math.round(langst) + " s" : "geen"}</b><span>langste stilstand</span></div>
    </div>
    ${vorm}
    <div class="kr-knoppen"><button id="zpVolgende" class="hoofd">Oefenpuzzel spelen</button></div>
  </section>
  <section class="kr-na">
    <h2>Verkeerde afslagen</h2>
    ${fout.length ? `<p class="toel">Een verkeerde afslag is een stuk pad dat niet in de oplossing past. Rood gestreept zie je waar je heen ging, omlijnd het vakje waar het pad wél heen moest.</p>${foutKaarten}${fout.length > 6 ? `<p class="toel">En nog ${fout.length - 6} daarna.</p>` : ""}` : `<p class="conclusie">Geen. Je pad lag de hele tijd op de oplossing.</p>`}
  </section>
  <section class="kr-na">
    <h2>Waar liep je vast</h2>
    ${vast.length ? `<p class="toel">De rode blokken zijn je langste denkpauzes (vanaf ${secTekst(vastVanaf())}), de witte streepjes je goede stukken, de rode je verkeerde afslagen${hintMomenten.length ? " en de gele je hints" : ""}. Per pauze zie je het bord van dat moment en de stap die er lag.</p>
    <div class="kr-lijn" aria-hidden="true">${blokken}${tikken}${foutTikken}${hintTikken}</div>
    <div class="kr-lijn-as" aria-hidden="true"><span>0:00</span><span>${klok(totaal)}</span></div>${kaarten}` : `<p class="conclusie">Nergens. Je stond nooit langer dan ${secTekst(vastVanaf())} stil.</p>`}
  </section>
  <section class="kr-na">
    <h2>Je hints</h2>
    ${hintMomenten.length ? hintKaarten : `<p class="conclusie">Geen. Je hebt deze puzzel helemaal zelf opgelost.</p>`}
  </section>
  ${rijen.length ? `<section class="kr-na"><h2>Denktijd per soort stap</h2>
    <p class="toel">Bij elke denkpauze van ${secTekst(pauzeVanaf())} of meer is gekeken wat voor stap er op dat moment lag.</p>
    <div class="scroll"><table class="tbl vrij kr-tech"><thead><tr><th>Soort stap</th><th>Totaal</th><th>Pauzes</th><th>Per keer</th><th>Jouw gem.</th></tr></thead><tbody>${techTabel}</tbody></table></div>${tip}</section>` : tip ? `<section class="kr-na">${tip}</section>` : ""}`;
  analyseEl.querySelector("#zpVolgende").onclick = () => { start(false); doel.scrollIntoView({ behavior:"smooth", block:"start" }); };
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
    /* een script van vóór de Zip-training kent dit spel niet en zou alle trainingen teruggeven */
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
    try{
      const r = await fetch(API, { method:"POST", headers:{ "Content-Type":"text/plain;charset=utf-8" }, body:JSON.stringify(Object.assign({ code, soort:"training", spel:SPEL }, item)) });
      j = await r.json();
    }catch(err){ deelMelding = "Geen verbinding met de Google Sheet. Je tijd wordt later opnieuw verstuurd."; break; }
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
  const el = doel.querySelector("#zpUitslag");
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
  else if(uitslag.status === "oud") status = "De gedeelde uitslag voor Zip werkt nog niet: het Apps Script moet eerst worden bijgewerkt. Je tijd blijft op dit apparaat bewaard en wordt daarna alsnog gedeeld.";
  else if(uitslag.status === "fout") status = "De Google Sheet is nu niet bereikbaar. Je ziet alleen wat op dit apparaat staat.";
  const codeNodig = uitslag.status === "ok" && (opslag.wachtrij || []).length && !leesKort(CODE_SLEUTEL);
  el.innerHTML = `<h2>Uitslag van vandaag</h2>
    <p class="toel">${D.naam}, vaste Zip-puzzel (${D.label}). Iedereen speelt hem één keer. Wie zonder hints oplost staat boven wie hints gebruikte; daarna telt de tijd.</p>
    <div class="scroll"><table class="tbl vrij kr-uitslag"><thead><tr><th></th><th>Speler</th><th>Tijd</th><th>Hints</th><th>Afslagen</th></tr></thead><tbody>${rijen}</tbody></table></div>
    ${status ? `<p class="toel">${status}</p>` : ""}
    ${deelMelding ? `<p class="toel kr-let">${veilig(deelMelding)}</p>` : ""}
    ${codeNodig ? `<form class="kr-code" id="zpCodeForm"><label>Groepscode om je tijd te delen<input id="zpCode" type="password" autocomplete="off" required></label><button type="submit">Deel mijn tijd</button></form>` : ""}`;
  const f = el.querySelector("#zpCodeForm");
  if(f) f.onsubmit = e => { e.preventDefault(); zetKort(CODE_SLEUTEL, el.querySelector("#zpCode").value.trim()); verstuur(); };
}
function werkBij(){
  if(!p) return;
  const knop = doel.querySelector("#zpStartKnop"), info = doel.querySelector("#zpStartInfo");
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
  const sel = doel.querySelector("#zpWie"), lijst = namenLijst(), oud = leesKort(SPELER_SLEUTEL);
  if(lijst.includes(oud)) ik = oud; else if(!lijst.includes(ik)) ik = "";
  sel.innerHTML = `${ik ? "" : `<option value="">kies je naam…</option>`}${lijst.map(nm => `<option${nm === ik ? " selected" : ""}>${veilig(nm)}</option>`).join("")}`;
}
function toonSoort(){
  const D = L.DAGEN[dag];
  const opbouw = p ? ` · ${p.nummers.length} nummers, ${p.muren.length} muren` : "";
  if(echtNr){
    doel.querySelector("#zpSoort").innerHTML = `<b>Echte LinkedIn-puzzel #${echtNr}</b> · ${datumKort(p.echt.datum)} · ${p.N}×${p.N}${opbouw}<br>Precies zoals hij op LinkedIn stond. Oefenpuzzel: telt niet als de vaste puzzel van de dag.`;
    return;
  }
  const regel = !dagpuzzel ? "Oefenpuzzel: telt niet als de vaste puzzel van de dag."
    : klaar ? `Deze puzzel heb je vandaag al gespeeld (${klok(tijd())}). Morgen staat er een nieuwe. Oefenen kan met “Nieuwe puzzel”.`
    : "Vaste puzzel van vandaag: iedereen krijgt dezelfde en je speelt hem één keer.";
  doel.querySelector("#zpSoort").innerHTML = `<b>${D.naam}</b> · ${p ? p.N + "×" + p.N : ""} · ${D.label} · zoals LinkedIn ${D.zoals}${opbouw}${dag === weekdag() ? " · de dag van vandaag" : ""}<br>${regel}`;
}

/* ---- starten ---- */
function start(vaste, echt){
  dagpuzzel = vaste;
  echtNr = !vaste && echt ? echt : 0;
  const seed = vaste ? L.hash(`zip-${vandaag()}-${dag}`) : (Math.random() * 4294967296) >>> 0;
  p = echtNr ? L.echtePuzzel(echtNr) : L.genereerDag(dag, seed);
  thema = THEMA[(vaste ? seed : (Math.random() * 4294967296) >>> 0) % THEMA.length];
  doel.querySelector("#zpEcht").value = String(echtNr);
  pad = [p.nummers[0]]; terug = []; log = []; hints = 0; fouten = 0; klaar = false; pijl = -1;
  verstreken = 0; sinds = null; gestart = false; sleep = null; melding = ""; meldInfo = false; koelTot = 0;
  clearTimeout(koelTimer); clearTimeout(meldTimer);
  analyseEl.innerHTML = ""; voorleesEl.textContent = "";
  doel.querySelectorAll("#zpDag button").forEach(b => b.setAttribute("aria-pressed", !echtNr && +b.dataset.dag === dag));
  vulWie();
  const oud = vaste && ik ? vasteStand()[standSleutel()] : null;
  if(oud && Array.isArray(oud.pad) && oud.pad[0] === p.nummers[0] && oud.pad.every(c => c >= 0 && c < p.N * p.N)){
    pad = oud.pad.slice(); log = oud.log || []; terug = oud.terug || [];
    verstreken = oud.verstreken || 0; hints = oud.hints || 0; gestart = true;
  }
  teken();
  if(oud && gestart && oud.klaar && oud.partij) klaarMaken({ partij:oud.partij, eerder:oud.eerder || 0 });
  else if(gestart) loop(zichtbaar && !document.hidden);
  werkBij();
  teken();
}
doel.querySelector("#zpWie").onchange = e => { loop(false); ik = e.target.value; zetKort(SPELER_SLEUTEL, ik); start(dagpuzzel); };
doel.querySelector("#zpStartKnop").onclick = () => {
  if(!ik || geblokkeerd()) return;
  gestart = true;
  teken();
  loop(zichtbaar && !document.hidden);
  bewaarStand();
  const kop = bord.querySelector(`[data-cel="${pad[pad.length - 1]}"]`);
  if(kop) kop.focus({ preventScroll:true });
};
doel.querySelectorAll("#zpDag button").forEach(b => b.onclick = () => { loop(false); dag = +b.dataset.dag; start(true); });
terugKnop.onclick = () => {
  if(klaar || !terug.length) return;
  const vorig = terug.pop();
  log.push({ t:tijd(), voor:pad, na:vorig, terug:true });
  pad = vorig; pijl = -1;
  naZet();
};
hintKnop.onclick = geefHint;
doel.querySelector("#zpWis").onclick = () => { pijl = -1; zetPad([p.nummers[0]], { wis:true }); };
doel.querySelector("#zpNieuw").onclick = () => { loop(false); start(false); };
doel.querySelector("#zpEcht").onchange = e => { const nr = +e.target.value; if(!nr) return; loop(false); start(false, nr); };

document.addEventListener("visibilitychange", () => loop(zichtbaar && !document.hidden));
setInterval(() => { if(sinds !== null) klokEl.textContent = klok(tijd()); }, 250);
setInterval(() => { if(sinds !== null) bewaarStand(); }, 5000);
window.addEventListener("pagehide", () => { if(sinds !== null) bewaarStand(); });

window.Zip = {
  toon(){
    zichtbaar = true;
    const naam = leesKort(SPELER_SLEUTEL), wissel = naam && naam !== ik && namenLijst().includes(naam) && (!gestart || klaar);
    if(!p) start(true); else if(wissel) start(dagpuzzel); else loop(!document.hidden);
    haalUitslag();
  },
  verberg(){ zichtbaar = false; loop(false); }
};
})();
