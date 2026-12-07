/* Patches: trainingsversie van het rechthoekenspel. Bord, bediening, hint en de analyse achteraf.
   Bediening, uiterlijk en hint volgen LinkedIn (linkedin.com/games/patches): sleep van hoek tot hoek om een stuk
   te tekenen (het moet precies één aanwijzing bevatten), tik op een stuk om het te wissen. Aanwijzingen zijn
   gekleurde vormpjes in de kleuren van LinkedIn; getekende stukken krijgen een rand in die kleur en een badge
   met het aantal vakjes. De hint toont een kaartje met uitleg en "Laat zien"; staat er een fout op het bord,
   dan zet hij het eerst terug naar de laatste correcte stand. Daarna 10 seconden wachten.
   De logica (oplosser, hint, generator, echte puzzels) staat in patches-logica.js. */
(function(){
"use strict";
const L = window.PatchesLogica;
const doel = document.getElementById("speelPatches");
if(!L || !doel) return;

const SPEL = "Patches", OPSLAG = "tdl-patches";
function lees(){ try{ return JSON.parse(localStorage.getItem(OPSLAG)) || {}; }catch(err){ return {}; } }
function bewaar(o){ try{ localStorage.setItem(OPSLAG, JSON.stringify(o)); }catch(err){} }
const opslag = Object.assign({ partijen:[] }, lees());
opslag.partijen = opslag.partijen.filter(x => x.dag >= 0 && x.dag < 7);
const VAST_VANAF = [4, 4, 5, 4, 6, 6, 6];
const vastVanaf = () => VAST_VANAF[dag];
const pauzeVanaf = () => Math.max(1, Math.round(VAST_VANAF[dag] * 4) / 10);
const secTekst = x => `${String(x).replace(".", ",")} ${x === 1 ? "seconde" : "seconden"}`;
const weekdag = () => (new Date().getDay() + 6) % 7;
let dag = weekdag();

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
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${a})`;

/* ---- stand ---- */
let p = null, kleur = [], echtNr = 0;
let stukken = [], terug = [], log = [];
let hints = 0, fouten = 0, klaar = false, dagpuzzel = true;
let verstreken = 0, sinds = null, zichtbaar = false, gestart = false;
let sleep = null, hintKaart = null, melding = "", meldInfo = false, meldTimer = null;
const KOEL_MS = 10000;
let koelTot = 0, koelTimer = null;

function vasteStand(){ if(!opslag.vast || opslag.vast.datum !== vandaag()) opslag.vast = { datum:vandaag(), dagen:{} }; return opslag.vast.dagen; }
const standSleutel = () => `${ik}|${dag}`;
const vanMij = x => x.wie === undefined || x.wie === ik;
function bewaarStand(extra){
  if(!dagpuzzel || !gestart || !p) return;
  const dagen = vasteStand();
  dagen[standSleutel()] = Object.assign(dagen[standSleutel()] || {}, { stukken, log, terug, verstreken:tijd(), hints, klaar }, extra || {});
  bewaar(opslag);
}
function tijd(){ return verstreken + (sinds === null ? 0 : (performance.now() - sinds) / 1000); }
function loop(aan){
  if(aan && sinds === null && !klaar && p && gestart) sinds = performance.now();
  if(!aan && sinds !== null){ verstreken = tijd(); sinds = null; bewaarStand(); }
}

/* ---- opbouw ---- */
const VORMNAAM = { any:"elke vorm", square:"vierkant", wide:"liggende rechthoek", tall:"staande rechthoek" };
doel.innerHTML = `
<section class="kr">
  <h2>Patches-training</h2>
  <p class="toel">Verdeel het hele bord in rechthoeken. Elk stuk bevat precies één aanwijzing en heeft de vorm van dat vormpje: vierkant, liggend, staand of (gestippeld) elke vorm. Staat er een getal in, dan is het stuk precies zo groot.</p>
  <div class="kr-balk">
    <div class="tabs kr-dagen" id="pcDag" role="group" aria-label="Kies een dag">${L.DAGEN.map((d, i) => `<button data-dag="${i}" title="${d.naam}: ${d.label}, zoals LinkedIn ${d.zoals}">${d.kort}<small>${d.klein}</small></button>`).join("")}</div>
    <div class="kr-klok" id="pcKlok" aria-label="Tijd">0:00</div>
  </div>
  <label class="kr-wie">Je speelt als <select id="pcWie" aria-label="Wie speelt er"></select></label>
  <label class="kr-wie sb-echt">Of speel een echte LinkedIn-puzzel <select id="pcEcht" aria-label="Echte LinkedIn-puzzel"><option value="0">kies…</option>${L.ECHT.slice().reverse().map(e => `<option value="${e.nr}">#${e.nr} · ${datumKort(e.datum)} · ${e.N}×${e.N}</option>`).join("")}</select></label>
  <p class="kr-soort" id="pcSoort"></p>
  <div class="kr-veld pc-veld">
    <div class="pc-bord" id="pcBord"></div>
    <div class="kr-start" id="pcStart"><button type="button" id="pcStartKnop">Start</button><span id="pcStartInfo"></span></div>
  </div>
  <p class="tg-melding" id="pcMelding" role="status" aria-live="polite"></p>
  <div class="kr-knoppen tg-knoppen">
    <button id="pcTerug">Ongedaan maken</button>
    <button id="pcHint" class="sb-hintknop"><span>Hint</span></button>
  </div>
  <div class="kr-hint pc-hint" id="pcHintKaart" role="status" aria-live="polite" hidden></div>
  <div class="kr-knoppen tg-knoppen sb-extra"><button id="pcWis">Wissen</button><button id="pcNieuw">Nieuwe puzzel</button></div>
  <details class="kr-uitleg">
    <summary>Zo speel je</summary>
    <ul>
      <li>Sleep vanuit een leeg vakje: de rechthoek groeit mee met waar je heen sleept. Er moet precies één aanwijzing in staan.</li>
      <li>Begin je in een stuk dat er al ligt, dan pas je dat stuk aan: sleep naar buiten om het groter te maken (een half stuk maak je zo af), sleep naar binnen om het kleiner te maken.</li>
      <li>Een stuk kan niet over een ander stuk heen en niet om twee aanwijzingen heen. Tik op een stuk om het te wissen.</li>
      <li>Klopt een stuk niet met zijn aanwijzing (verkeerde vorm of grootte), dan zegt het spel dat.</li>
      <li>De hint werkt als op LinkedIn: een kaartje met de redenering en de omlijnde vakjes, en “Laat zien” tekent het voor je. Stond er een fout op het bord, dan zet de hint eerst terug naar de laatste correcte stand. Na een hint moet je 10 seconden wachten.</li>
      <li>Met het toetsenbord: pijltjes om te bewegen, spatie om te beginnen en te eindigen met tekenen, Delete om een stuk te wissen.</li>
    </ul>
  </details>
</section>
<section class="kr-na" id="pcUitslag" hidden></section>
<div id="pcAnalyse"></div>`;
const bord = doel.querySelector("#pcBord"), klokEl = doel.querySelector("#pcKlok"), meldingEl = doel.querySelector("#pcMelding");
const analyseEl = doel.querySelector("#pcAnalyse"), kaartEl = doel.querySelector("#pcHintKaart");
const terugKnop = doel.querySelector("#pcTerug"), hintKnop = doel.querySelector("#pcHint");

/* ---- tekenen ---- */
function vormHtml(a, k){
  const kl = kleur[k], getal = a.n ? `<b>${a.n}</b>` : "";
  if(a.vorm === "any") return `<span class="pc-vorm any" style="--k:${kl};--kz:${rgba(kl, .4)}"><i class="w"></i><i class="t"></i>${getal}</span>`;
  return `<span class="pc-vorm ${a.vorm}" style="--k:${kl}">${getal}</span>`;
}
function rechthoekStijl(cellen){
  const rh = L.rechthoekVan(p.C, cellen);
  return `left:${rh.c / p.C * 100}%;top:${rh.r / p.R * 100}%;width:${rh.w / p.C * 100}%;height:${rh.h / p.R * 100}%`;
}
/* mark: { licht:[vakjes], rand:[[vakjes]…], fout:[stukken], goed:[vakjes] } */
function bordHtml(st, mark, mini, voorbeeld){
  const { R, C } = p, aanwOp = new Map(p.aanw.map((a, k) => [a.cel, k]));
  let cellen = "";
  for(let i = 0; i < R * C; i++){
    const r = (i / C) | 0, c = i % C, k = aanwOp.get(i);
    let kl = "pc-cel";
    if(c === C - 1) kl += " rr"; if(r === R - 1) kl += " ro";
    if(mark && mark.licht && mark.licht.includes(i)) kl += " licht";
    const s = st.find(x => x.cellen.includes(i));
    const naam = k !== undefined ? `${L.naamCel(p, i)}, aanwijzing ${VORMNAAM[p.aanw[k].vorm]}${p.aanw[k].n ? `, ${p.aanw[k].n} vakjes` : ""}` : `${L.naamCel(p, i)}${s ? ", in een stuk" : ""}`;
    cellen += mini ? `<div class="${kl}">${k !== undefined ? vormHtml(p.aanw[k], k) : ""}</div>`
      : `<button type="button" class="${kl}" data-cel="${i}" tabindex="-1" aria-label="${naam}">${k !== undefined ? vormHtml(p.aanw[k], k) : ""}</button>`;
  }
  const stukHtml = (s, extra) => {
    const k = L.aanwIn(p, s.cellen), kl = k >= 0 ? kleur[k] : "#666";
    return `<div class="pc-stuk${extra || ""}" style="${rechthoekStijl(s.cellen)};--k:${kl};--kz:${rgba(kl, .4)}"><span class="pc-maat">${s.cellen.length}</span></div>`;
  };
  let lagen = st.map(s => stukHtml(s, mark && mark.fout && mark.fout.some(f => f.cellen.join() === s.cellen.join()) ? " fout" : "")).join("");
  if(voorbeeld) lagen += stukHtml(voorbeeld, L.aantalAanw(p, voorbeeld.cellen) === 1 && voorbeeld.cellen.length > 1 ? " voorbeeld" : " voorbeeld ongeldig");
  if(mark && mark.rand) lagen += mark.rand.map(cel => `<div class="pc-hintrand" style="${rechthoekStijl(cel)}"></div>`).join("");
  if(mark && mark.goed) lagen += `<div class="pc-hintrand goed" style="${rechthoekStijl(mark.goed)}"></div>`;
  return `<div class="pc-raster" style="--r:${R};--c:${C}">${cellen}</div><div class="pc-lagen">${lagen}</div>`;
}
function miniBord(st, mark){ return `<div class="pc-bord pc-mini" style="--c:${p.C}" aria-hidden="true">${bordHtml(st, mark, true)}</div>`; }
function teken(){
  bord.style.setProperty("--c", p.C);
  const focus = document.activeElement && bord.contains(document.activeElement) ? +document.activeElement.dataset.cel : -1;
  const mark = hintKaart && hintKaart.type !== "fout" ? { licht:hintKaart.licht, rand:hintKaart.rand } : null;
  const zichtbaar = sleep && sleep.idx >= 0 && sleep.voorbeeld ? stukken.filter((x, i) => i !== sleep.idx) : stukken;
  bord.innerHTML = bordHtml(zichtbaar, mark, false, sleep && sleep.voorbeeld);
  const doelCel = focus >= 0 ? focus : (sleep && sleep.cursor >= 0 ? sleep.cursor : 0);
  bord.querySelectorAll("[data-cel]").forEach(b => b.tabIndex = +b.dataset.cel === doelCel ? 0 : -1);
  if(focus >= 0){ const el = bord.querySelector(`[data-cel="${focus}"]`); if(el) el.focus({ preventScroll:true }); }
  meldingEl.textContent = melding;
  meldingEl.classList.toggle("info", meldInfo);
  bord.classList.toggle("klaar", klaar);
  bord.classList.toggle("wacht", !gestart);
  doel.querySelector("#pcStart").hidden = gestart;
  terugKnop.disabled = klaar || !gestart || !terug.length;
  doel.querySelector("#pcWis").disabled = klaar || !gestart || !stukken.length;
  hintKnop.disabled = klaar || !gestart;
  hintKnop.classList.toggle("koelt", performance.now() < koelTot);
  klokEl.textContent = klok(tijd());
}
function zegKort(t, info, ms){
  melding = t; meldInfo = !!info;
  clearTimeout(meldTimer);
  meldTimer = setTimeout(() => { if(melding === t){ melding = vasteMelding(); meldInfo = false; teken(); } }, ms || 3000);
}
/* meldingen zoals LinkedIn: een stuk dat niet klopt met zijn aanwijzing, of een vol bord met gaten */
function vasteMelding(){
  if(klaar || !gestart) return "";
  for(const s of stukken){ const f = L.regelFout(p, s.cellen); if(f) return f; }
  if(stukken.length === p.aanw.length && stukken.reduce((n, s) => n + s.cellen.length, 0) < p.R * p.C) return "Oeps! Vul elk vakje van het bord.";
  return "";
}
function toonKaart(k){
  hintKaart = k;
  kaartEl.hidden = !k;
  if(!k){ kaartEl.innerHTML = ""; return; }
  kaartEl.innerHTML = `<button type="button" class="kr-hint-sluit" aria-label="Hint sluiten">&times;</button><div class="kr-hint-kop">Hint</div>
    <p>${k.voorvoegsel ? `${k.voorvoegsel} ` : ""}${k.tekst}</p>${k.stukken ? `<button type="button" class="kr-toon">Laat zien</button>` : ""}`;
  kaartEl.querySelector(".kr-hint-sluit").onclick = () => { toonKaart(null); teken(); };
  const toon = kaartEl.querySelector(".kr-toon");
  if(toon) toon.onclick = () => { const nieuw = k.stukken; toonKaart(null); zetStukken(nieuw, { toon:true }); };
}

/* ---- stukken veranderen ---- */
function zetStukken(nieuw, extra){
  if(klaar || !gestart) return;
  terug.push(stukken);
  log.push(Object.assign({ t:tijd(), voor:stukken, na:nieuw }, extra || {}));
  stukken = nieuw;
  if(hintKaart && hintKaart.licht && hintKaart.licht.every(x => nieuw.some(s => s.cellen.includes(x)))) toonKaart(null);
  naZet();
}
function naZet(){
  if(L.opgelost(p, stukken)){ melding = "Puzzel klaar!"; meldInfo = true; klaarMaken(); }
  else { clearTimeout(meldTimer); melding = vasteMelding(); meldInfo = false; }
  bewaarStand();
  teken();
}
function wis(cel){
  const s = stukken.find(x => x.cellen.includes(cel));
  if(s) zetStukken(stukken.filter(x => x !== s));
}

/* ---- tekenen zoals LinkedIn ----
   Begin je in een leeg vakje, dan groeit er een nieuw stuk mee naar elk vakje waar je heen sleept.
   Begin je in een bestaand stuk, dan pas je dat stuk aan: sleep je erbuiten, dan groeit het tot daar
   (een half stuk kun je zo afmaken); sleep je erbinnen, dan krimpt het aan de kant waar je vandaan beweegt.
   Een rechthoek met twee aanwijzingen of over een ander stuk heen kan niet: dan blijft het stuk zoals het was.
   Een tik op een stuk wist het. */
function celOp(x, y){
  const r = bord.getBoundingClientRect();
  const c = Math.floor((x - r.left) / r.width * p.C), rij = Math.floor((y - r.top) / r.height * p.R);
  return c < 0 || rij < 0 || c >= p.C || rij >= p.R ? -1 : rij * p.C + c;
}
function begin(c, id){
  const idx = stukken.findIndex(s => s.cellen.includes(c));
  sleep = { idx, van:c, vorige:c, cellen:idx >= 0 ? stukken[idx].cellen.slice() : [c], bewogen:false, id, voorbeeld:null, cursor:c };
}
function sleepNaar(l){
  const s = sleep;
  if(l < 0 || l === s.vorige) return;
  const C = p.C, u = L.rechthoekVan(C, s.cellen), rl = (l / C) | 0, cl = l % C;
  let nieuw;
  if(s.idx >= 0 && rl >= u.r && rl < u.r + u.h && cl >= u.c && cl < u.c + u.w){
    /* binnen het stuk: krimpen aan de kant waar je vandaan beweegt */
    const rv = (s.vorige / C) | 0, cv = s.vorige % C;
    const boven = rl > rv ? rl : u.r, onder = rl < rv ? rl : u.r + u.h - 1;
    const links = cl > cv ? cl : u.c, rechts = cl < cv ? cl : u.c + u.w - 1;
    nieuw = L.vakjes(p.R, C, { r:boven, c:links, h:onder - boven + 1, w:rechts - links + 1 });
  } else nieuw = L.vakjes(p.R, C, L.rechthoekVan(C, [...s.cellen, l]));
  s.vorige = l; s.cursor = l;
  const anderen = stukken.filter((x, i) => i !== s.idx);
  if(L.aantalAanw(p, nieuw) > 1 || anderen.some(x => x.cellen.some(y => nieuw.includes(y)))) return;
  s.cellen = nieuw; s.bewogen = true; s.voorbeeld = { cellen:nieuw };
  /* klopt daarmee de hele puzzel, dan meteen afronden (zoals LinkedIn) */
  if(L.aantalAanw(p, nieuw) === 1 && L.opgelost(p, [...anderen, { cellen:nieuw }])){ sleep = null; zetStukken(s.idx >= 0 ? stukken.map((x, i) => i === s.idx ? { cellen:nieuw } : x) : [...stukken, { cellen:nieuw }]); return; }
  teken();
}
function eindig(){
  const s = sleep; sleep = null;
  if(!s) return;
  if(!s.bewogen){ wis(s.van); return; }
  const geldig = L.aantalAanw(p, s.cellen) === 1 && s.cellen.length > 1;
  if(s.idx >= 0){
    if(geldig) zetStukken(stukken.map((x, i) => i === s.idx ? { cellen:s.cellen } : x));
    else zetStukken(stukken.filter((x, i) => i !== s.idx));   // aanwijzing eruit gekrompen: stuk weg
  } else if(geldig) zetStukken([...stukken, { cellen:s.cellen }]);
  else teken();
}
bord.addEventListener("pointerdown", e => {
  if(klaar || !gestart || !p || e.button > 0) return;
  const c = celOp(e.clientX, e.clientY);
  if(c < 0) return;
  begin(c, e.pointerId);
  try{ bord.setPointerCapture(e.pointerId); }catch(err){}
  e.preventDefault();
});
bord.addEventListener("pointermove", e => { if(sleep && e.pointerId === sleep.id) sleepNaar(celOp(e.clientX, e.clientY)); });
bord.addEventListener("pointerup", e => { if(sleep && e.pointerId === sleep.id) eindig(); });
bord.addEventListener("pointercancel", () => { sleep = null; teken(); });
bord.addEventListener("keydown", e => {
  const el = e.target.closest("[data-cel]");
  if(!el || klaar || !gestart) return;
  const c = +el.dataset.cel, st = { ArrowUp:-p.C, ArrowDown:p.C, ArrowLeft:-1, ArrowRight:1 }[e.key];
  if(st){
    e.preventDefault();
    const d = c + st;
    if(d < 0 || d >= p.R * p.C || (Math.abs(st) === 1 && ((d / p.C) | 0) !== ((c / p.C) | 0))) return;
    if(sleep) sleepNaar(d);
    el.tabIndex = -1; const nu = bord.querySelector(`[data-cel="${d}"]`); if(nu){ nu.tabIndex = 0; nu.focus(); }
  } else if(e.key === " " || e.key === "Enter"){
    e.preventDefault();
    if(!sleep){ begin(c, "toets"); sleep.voorbeeld = { cellen:sleep.cellen }; teken(); }
    else if(!sleep.bewogen){ sleep = null; teken(); }
    else eindig();
  } else if(e.key === "Delete" || e.key === "Backspace"){ e.preventDefault(); wis(c); }
  else if(e.key === "Escape" && sleep){ sleep = null; teken(); }
});

/* ---- hint zoals LinkedIn ---- */
function geefHint(){
  if(klaar || !gestart) return;
  if(hintKaart){ const wasFout = hintKaart.type === "fout"; toonKaart(null); teken(); if(!wasFout) return; }
  if(performance.now() < koelTot){ zegKort("Je moet even wachten voordat je weer een hint kunt gebruiken.", true, 3000); teken(); return; }
  if(L.botstMetOplossing(p, stukken)){
    /* terug naar de laatste stand zonder fouten (LinkedIn zoekt die in de ongedaan-stapel) */
    let goed = [];
    for(let i = terug.length - 1; i >= 0; i--) if(!L.botstMetOplossing(p, terug[i])){ goed = terug[i]; break; }
    hints++;
    zetStukken(goed, { hint:true, tech:"fout", tekst:L.TECHNIEKEN.fout.uitleg });
    toonKaart({ type:"fout", tekst:"Oeps! Je bord had fouten. We hebben het teruggezet naar de laatste correcte stand." });
  } else {
    const h = L.zoekHint(p, stukken);
    if(!h) return;
    hints++;
    log.push({ t:tijd(), hint:true, voor:stukken, na:stukken, tech:h.type, tekst:L.TECHNIEKEN[h.type].uitleg, mark:{ licht:h.licht, rand:h.rand } });
    toonKaart({ type:h.type, tekst:L.TECHNIEKEN[h.type].uitleg, licht:h.licht, rand:h.rand, stukken:h.stukken });
  }
  koelTot = performance.now() + KOEL_MS;
  clearTimeout(koelTimer);
  koelTimer = setTimeout(teken, KOEL_MS);
  bewaarStand();
  teken();
}

/* ---- analyse achteraf ---- */
function klaarMaken(terugkijken){
  klaar = true; toonKaart(null);
  loop(false);
  const totaal = tijd();
  /* foute stukken: een getekend stuk dat niet in de oplossing past */
  const fout = [], sl = s => s.cellen.slice().sort((a, b) => a - b).join(",");
  log.forEach((z, i) => {
    if(z.hint || z.toon) return;
    const oud = new Set(z.voor.map(sl));
    const nieuw = z.na.filter(s => !oud.has(sl(s)));
    for(const s of nieuw){
      const k = L.aanwIn(p, s.cellen);
      if(k >= 0 && s.cellen.some(x => !p.opl[k].includes(x))){
        let hersteld = null;
        for(let j = i + 1; j < log.length; j++) if(!log[j].na.some(x => sl(x) === sl(s))){ hersteld = log[j].t; break; }
        fout.push({ z, s, k, hersteld });
      }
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
  const tikken = log.filter(z => !z.hint && !L.botstMetOplossing(p, z.na)).map(z => `<u style="left:${z.t / totaal * 100}%"></u>`).join("");
  const foutTikken = fout.map(f => `<s class="sb-fout" style="left:${f.z.t / totaal * 100}%"></s>`).join("");
  const hintTikken = hintMomenten.map(m => `<s style="left:${m.t / totaal * 100}%"></s>`).join("");
  const kaarten = vast.map((m, i) => {
    let mark, uitleg;
    if(m.tech === "fout"){ mark = { fout:m.z.voor.filter(s => { const k = L.aanwIn(p, s.cellen); return k < 0 || s.cellen.some(x => !p.opl[k].includes(x)); }) }; uitleg = `<b>Er lag al een fout stuk.</b> Het rood gestreepte stuk past niet in de oplossing; daardoor klopte de rest ook niet meer.`; }
    else { const h = L.zoekHint(p, m.z.voor); mark = h ? { licht:h.licht, rand:h.rand } : null; uitleg = `<b>${T[m.tech].naam}.</b> ${T[m.tech].uitleg}`; }
    return `<div class="kr-kaart">${miniBord(m.z.voor, mark)}<div><h3><span class="kr-nr">${i + 1}</span>${Math.round(m.duur)} s stil na ${klok(m.t - m.duur)}</h3><p>${uitleg}</p></div></div>`;
  }).join("");
  const foutKaarten = fout.slice(0, 6).map((f, i) => {
    const a = p.aanw[f.k], duurde = f.hersteld === null ? "" : ` Je had het na ${Math.max(1, Math.round(f.hersteld - f.z.t))} s weer weg.`;
    const zelfde = L.rechthoekVan(p.C, f.s.cellen), goed = L.rechthoekVan(p.C, p.opl[f.k]);
    const verschil = f.s.cellen.length !== p.opl[f.k].length ? `het goede stuk heeft ${p.opl[f.k].length} vakjes, jij tekende er ${f.s.cellen.length}` : `${goed.w}×${goed.h} klopt, maar het ligt op een andere plek`;
    return `<div class="kr-kaart">${miniBord(f.z.na, { fout:[f.s], goed:p.opl[f.k] })}<div><h3><span class="kr-nr">${i + 1}</span>Fout stuk na ${klok(f.z.t)}</h3>
      <p>Het stuk bij de ${VORMNAAM[a.vorm]}${a.n ? ` met ${a.n}` : ""} op ${L.naamCel(p, a.cel)} (${zelfde.w}×${zelfde.h}) past niet in de oplossing: ${verschil}.${duurde}</p>
      <p class="kr-deed">Het goede stuk is wit omlijnd.</p></div></div>`;
  }).join("");
  const hintKaarten = hintMomenten.slice(0, 8).map((m, i) => {
    const sec = Math.round(m.duur), tech = m.z.tech;
    const start = tech === "fout" ? "Er lag een fout stuk op het bord; de hint zette het bord terug." : m.naHint ? "Je vroeg deze hint direct na de vorige." : sec < 3 ? "Je vroeg deze hint vrijwel meteen." : `Je zocht ${sec} s voordat je deze hint vroeg.`;
    return `<div class="kr-kaart">${miniBord(m.z.voor, m.z.mark || null)}<div><h3><span class="kr-nr hint">${i + 1}</span>Hint na ${klok(m.t)}: ${T[tech].naam.toLowerCase()}</h3><p>${m.z.tekst}</p><p class="kr-deed"><b>Waarom je hem nodig had.</b> ${start} ${T[tech].tip}</p></div></div>`;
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
    <p class="toel">${recordTekst}</p>
    <div class="kr-tegels">
      <div><b>${klok(totaal)}</b><span>tijd</span></div>
      <div><b>${partij.h}</b><span>${partij.h === 1 ? "hint" : "hints"}</span></div>
      <div><b>${partij.f}</b><span>${partij.f === 1 ? "fout stuk" : "foute stukken"}</span></div>
      <div><b>${langst ? Math.round(langst) + " s" : "geen"}</b><span>langste stilstand</span></div>
    </div>
    ${vorm}
    <div class="kr-knoppen"><button id="pcVolgende" class="hoofd">Oefenpuzzel spelen</button></div>
  </section>
  <section class="kr-na"><h2>Foute stukken</h2>
    ${fout.length ? `<p class="toel">Een fout stuk past wel bij zijn aanwijzing, maar niet in de oplossing. Rood gestreept is wat je tekende, wit omlijnd waar het stuk moest.</p>${foutKaarten}` : `<p class="conclusie">Geen. Elk stuk dat je tekende, hoorde in de oplossing.</p>`}
  </section>
  <section class="kr-na"><h2>Waar liep je vast</h2>
    ${vast.length ? `<p class="toel">De rode blokken zijn je langste denkpauzes (vanaf ${secTekst(vastVanaf())}). Per pauze zie je het bord van dat moment en de stap die LinkedIns hint daar had gegeven: omlijnd wat zeker is.</p>
    <div class="kr-lijn" aria-hidden="true">${blokken}${tikken}${foutTikken}${hintTikken}</div>
    <div class="kr-lijn-as" aria-hidden="true"><span>0:00</span><span>${klok(totaal)}</span></div>${kaarten}` : `<p class="conclusie">Nergens. Je stond nooit langer dan ${secTekst(vastVanaf())} stil.</p>`}
  </section>
  <section class="kr-na"><h2>Je hints</h2>${hintMomenten.length ? hintKaarten : `<p class="conclusie">Geen. Je hebt deze puzzel helemaal zelf opgelost.</p>`}</section>
  ${rijen.length ? `<section class="kr-na"><h2>Denktijd per soort stap</h2>
    <p class="toel">Bij elke denkpauze van ${secTekst(pauzeVanaf())} of meer is gekeken welke hint LinkedIn op dat moment had gegeven.</p>
    <div class="scroll"><table class="tbl vrij kr-tech"><thead><tr><th>Soort stap</th><th>Totaal</th><th>Pauzes</th><th>Per keer</th><th>Jouw gem.</th></tr></thead><tbody>${techTabel}</tbody></table></div>${tip}</section>` : tip ? `<section class="kr-na">${tip}</section>` : ""}`;
  analyseEl.querySelector("#pcVolgende").onclick = () => { start(false); doel.scrollIntoView({ behavior:"smooth", block:"start" }); };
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
  const el = doel.querySelector("#pcUitslag");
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
  else if(uitslag.status === "oud") status = "De gedeelde uitslag voor Patches werkt nog niet: het Apps Script moet eerst worden bijgewerkt. Je tijd blijft op dit apparaat bewaard en wordt daarna alsnog gedeeld.";
  else if(uitslag.status === "fout") status = "De Google Sheet is nu niet bereikbaar. Je ziet alleen wat op dit apparaat staat.";
  const codeNodig = uitslag.status === "ok" && (opslag.wachtrij || []).length && !leesKort(CODE_SLEUTEL);
  el.innerHTML = `<h2>Uitslag van vandaag</h2>
    <p class="toel">${D.naam}, vaste Patches-puzzel (${D.label}). Iedereen speelt hem één keer. Wie zonder hints oplost staat boven wie hints gebruikte; daarna telt de tijd.</p>
    <div class="scroll"><table class="tbl vrij kr-uitslag"><thead><tr><th></th><th>Speler</th><th>Tijd</th><th>Hints</th><th>Fouten</th></tr></thead><tbody>${rijen}</tbody></table></div>
    ${status ? `<p class="toel">${status}</p>` : ""}${deelMelding ? `<p class="toel kr-let">${veilig(deelMelding)}</p>` : ""}
    ${codeNodig ? `<form class="kr-code" id="pcCodeForm"><label>Groepscode om je tijd te delen<input id="pcCode" type="password" autocomplete="off" required></label><button type="submit">Deel mijn tijd</button></form>` : ""}`;
  const f = el.querySelector("#pcCodeForm");
  if(f) f.onsubmit = e => { e.preventDefault(); zetKort(CODE_SLEUTEL, el.querySelector("#pcCode").value.trim()); verstuur(); };
}
function werkBij(){
  if(!p) return;
  const knop = doel.querySelector("#pcStartKnop"), info = doel.querySelector("#pcStartInfo");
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
  const sel = doel.querySelector("#pcWie"), lijst = namenLijst(), oud = leesKort(SPELER_SLEUTEL);
  if(lijst.includes(oud)) ik = oud; else if(!lijst.includes(ik)) ik = "";
  sel.innerHTML = `${ik ? "" : `<option value="">kies je naam…</option>`}${lijst.map(nm => `<option${nm === ik ? " selected" : ""}>${veilig(nm)}</option>`).join("")}`;
}
function toonSoort(){
  const D = L.DAGEN[dag];
  const opbouw = p ? ` · ${p.aanw.length} stukken` : "";
  if(echtNr){
    doel.querySelector("#pcSoort").innerHTML = `<b>Echte LinkedIn-puzzel #${echtNr}</b> · ${datumKort(p.echt.datum)} · ${p.C}×${p.R}${opbouw}<br>Precies zoals hij op LinkedIn stond, in dezelfde kleuren. Oefenpuzzel: telt niet als de vaste puzzel van de dag.`;
    return;
  }
  const regel = !dagpuzzel ? "Oefenpuzzel: telt niet als de vaste puzzel van de dag."
    : klaar ? `Deze puzzel heb je vandaag al gespeeld (${klok(tijd())}). Morgen staat er een nieuwe. Oefenen kan met “Nieuwe puzzel”.`
    : "Vaste puzzel van vandaag: iedereen krijgt dezelfde en je speelt hem één keer.";
  doel.querySelector("#pcSoort").innerHTML = `<b>${D.naam}</b> · ${p ? p.C + "×" + p.R : ""} · ${D.label} · zoals LinkedIn ${D.zoals}${opbouw}${dag === weekdag() ? " · de dag van vandaag" : ""}<br>${regel}`;
}

/* ---- starten ---- */
function start(vaste, echt){
  dagpuzzel = vaste;
  echtNr = !vaste && echt ? echt : 0;
  const seed = vaste ? L.hash(`patches-${vandaag()}-${dag}`) : (Math.random() * 4294967296) >>> 0;
  p = echtNr ? L.echtePuzzel(echtNr) : L.genereerDag(dag, seed);
  kleur = L.kleuren(p);
  doel.querySelector("#pcEcht").value = String(echtNr);
  stukken = []; terug = []; log = []; hints = 0; fouten = 0; klaar = false;
  verstreken = 0; sinds = null; gestart = false; sleep = null; melding = ""; meldInfo = false; koelTot = 0;
  clearTimeout(koelTimer); clearTimeout(meldTimer); toonKaart(null);
  analyseEl.innerHTML = "";
  doel.querySelectorAll("#pcDag button").forEach(b => b.setAttribute("aria-pressed", !echtNr && +b.dataset.dag === dag));
  vulWie();
  const oud = vaste && ik ? vasteStand()[standSleutel()] : null;
  if(oud && Array.isArray(oud.stukken) && oud.stukken.every(s => Array.isArray(s.cellen) && s.cellen.every(x => x >= 0 && x < p.R * p.C))){
    stukken = oud.stukken; log = oud.log || []; terug = oud.terug || [];
    verstreken = oud.verstreken || 0; hints = oud.hints || 0; gestart = true;
  }
  teken();
  if(oud && gestart && oud.klaar && oud.partij) klaarMaken({ partij:oud.partij, eerder:oud.eerder || 0 });
  else if(gestart){ melding = vasteMelding(); loop(zichtbaar && !document.hidden); }
  werkBij();
  teken();
}
doel.querySelector("#pcWie").onchange = e => { loop(false); ik = e.target.value; zetKort(SPELER_SLEUTEL, ik); start(dagpuzzel); };
doel.querySelector("#pcStartKnop").onclick = () => {
  if(!ik || geblokkeerd()) return;
  gestart = true; teken(); loop(zichtbaar && !document.hidden); bewaarStand();
  const eerste = bord.querySelector('[data-cel="0"]'); if(eerste) eerste.focus({ preventScroll:true });
};
doel.querySelectorAll("#pcDag button").forEach(b => b.onclick = () => { loop(false); dag = +b.dataset.dag; start(true); });
terugKnop.onclick = () => {
  if(klaar || !terug.length) return;
  const vorig = terug.pop();
  log.push({ t:tijd(), voor:stukken, na:vorig, terug:true });
  stukken = vorig;
  naZet();
};
hintKnop.onclick = geefHint;
doel.querySelector("#pcWis").onclick = () => { if(stukken.length) zetStukken([], { wis:true }); };
doel.querySelector("#pcNieuw").onclick = () => { loop(false); start(false); };
doel.querySelector("#pcEcht").onchange = e => { const nr = +e.target.value; if(!nr) return; loop(false); start(false, nr); };

document.addEventListener("visibilitychange", () => loop(zichtbaar && !document.hidden));
setInterval(() => { if(sinds !== null) klokEl.textContent = klok(tijd()); }, 250);
setInterval(() => { if(sinds !== null) bewaarStand(); }, 5000);
window.addEventListener("pagehide", () => { if(sinds !== null) bewaarStand(); });

window.Patches = {
  toon(){
    zichtbaar = true;
    const naam = leesKort(SPELER_SLEUTEL), wissel = naam && naam !== ik && namenLijst().includes(naam) && (!gestart || klaar);
    if(!p) start(true); else if(wissel) start(dagpuzzel); else loop(!document.hidden);
    haalUitslag();
  },
  verberg(){ zichtbaar = false; loop(false); }
};
})();
