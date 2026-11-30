/* Sumbreak: trainingsversie van het samenvoegspel. Bord, bediening, hints en de analyse achteraf.
   Bediening volgt LinkedIn: sleep een tegel op een gelijke buur (of tik de ene en dan de andere).
   De som komt op de tegel waar je hem loslaat; het andere vakje blijft leeg. Win met één tegel.
   De logica (generator en oplosser) staat in sumbreak-logica.js. */
(function(){
"use strict";
const L = window.SumbreakLogica;
const doel = document.getElementById("speelSumbreak");
if(!L || !doel) return;

const SPEL = "Sumbreak", OPSLAG = "tdl-sumbreak";

function lees(){ try{ return JSON.parse(localStorage.getItem(OPSLAG)) || {}; }catch(err){ return {}; } }
function bewaar(o){ try{ localStorage.setItem(OPSLAG, JSON.stringify(o)); }catch(err){} }
const opslag = Object.assign({ waarschuw:false, partijen:[] }, lees());
opslag.partijen = opslag.partijen.filter(x => x.dag >= 0 && x.dag < 7);
/* Vanaf hoeveel seconden stilstand telt een pauze als "vastlopen" (per dag, ma t/m zo)?
   Een samenvoeging kost meestal een seconde; op grote borden zoek je langer naar de goede volgorde.
   Een denkpauze voor de techniektabel telt vanaf 40% daarvan, met een ondergrens van 1 seconde. */
const VAST_VANAF = [3, 3, 4, 4, 5, 5, 6];
const vastVanaf = () => VAST_VANAF[dag];
const pauzeVanaf = () => Math.max(1, Math.round(VAST_VANAF[dag] * 4) / 10);
const secTekst = x => `${String(x).replace(".", ",")} ${x === 1 ? "seconde" : "seconden"}`;
const weekdag = () => (new Date().getDay() + 6) % 7;   // 0 = maandag
let dag = weekdag();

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
/* uitslag van vandaag: status "laden", "ok", "oud" (script nog niet bijgewerkt) of "fout" */
let uitslag = { datum:"", status:"laden", rijen:[] };
let deelMelding = "";

function klok(s){ s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
function vandaag(){ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

/* ---- stand van de lopende puzzel ---- */
let p = null;          // puzzel: { R, C, vorm, start, grond }
let staat = null;      // per vakje het getal, 0 = leeg
let terug = [];        // ongedaan-stapel: [{ zet, voor }]
let log = [];          // alles wat er gebeurde: { t, zet?, terug?, opnieuw?, hint?, voor, na }
let hints = 0, fouten = 0, klaar = false, dagpuzzel = true, hint = null;
let verstreken = 0, sinds = null, zichtbaar = false, gestart = false;
let sel = -1, sleep = null, nieuw = -1, melding = "", meldTimer = null;

/* De vaste puzzel van een dag speel je één keer. De stand wordt bewaard, zodat herladen
   geen nieuwe poging geeft en je de analyse later die dag kunt teruglezen. */
function vasteStand(){
  if(!opslag.vast || opslag.vast.datum !== vandaag()) opslag.vast = { datum:vandaag(), dagen:{} };
  return opslag.vast.dagen;
}
const standSleutel = () => `${ik}|${dag}`;
const vanMij = x => x.wie === undefined || x.wie === ik;
function bewaarStand(extra){
  if(!dagpuzzel || !gestart || !p) return;
  const dagen = vasteStand();
  dagen[standSleutel()] = Object.assign(dagen[standSleutel()] || {}, { staat, log, terug, verstreken:tijd(), hints, klaar }, extra || {});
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
  <h2>Sumbreak-training</h2>
  <p class="toel">Sleep een tegel op een buur met hetzelfde getal: ze worden samen één tegel met de som. Alleen boven, onder, links en rechts, nooit schuin. Tegels schuiven niet, dus elk vakje dat leeg raakt blijft een gat. Voeg samen tot er één tegel over is.</p>
  <div class="kr-balk">
    <div class="tabs kr-dagen" id="sbDag" role="group" aria-label="Kies een dag: maandag is het makkelijkst, zondag het moeilijkst">${L.DAGEN.map((d, i) => `<button data-dag="${i}" title="${d.naam}: ${d.label}, ${d.R}×${d.C}">${d.kort}<small>${d.klein}</small></button>`).join("")}</div>
    <div class="kr-klok" id="sbKlok" aria-label="Tijd">0:00</div>
  </div>
  <label class="kr-wie">Je speelt als <select id="sbWie" aria-label="Wie speelt er"></select></label>
  <p class="kr-soort" id="sbSoort"></p>
  <div class="kr-veld sb-veld" id="sbVeld">
    <div class="sb-bord" id="sbBord"><div class="sb-raster" id="sbRaster" role="grid" aria-label="Sumbreak-bord"></div></div>
    <div class="kr-start" id="sbStart"><button type="button" id="sbStartKnop">Start</button><span id="sbStartInfo"></span></div>
  </div>
  <p class="tg-melding" id="sbMelding" role="status" aria-live="polite"></p>
  <div class="kr-knoppen tg-knoppen">
    <button id="sbTerug">Ongedaan maken</button>
    <button id="sbHint">Hint</button>
    <button id="sbOpnieuw">Opnieuw</button>
    <button id="sbNieuw">Nieuwe puzzel</button>
  </div>
  <div class="kr-hint" id="sbHintTekst" role="status" aria-live="polite" hidden></div>
  <label class="kr-auto"><input type="checkbox" id="sbWaarschuw"> Waarschuw zodra een zet vastloopt (LinkedIn zegt het pas als er niets meer kan)</label>
  <details class="kr-uitleg">
    <summary>Zo speel je</summary>
    <ul>
      <li>Sleep een tegel op een gelijke buur, of tik eerst de ene en dan de andere. De som komt op de tegel waar je hem loslaat.</li>
      <li>Alleen boven, onder, links of rechts. Schuin telt niet, en over een leeg vakje heen ook niet.</li>
      <li>Tegels schuiven nooit. Een gat blijft een gat, dus let op welke kant je op sleept.</li>
      <li>Een tegel waarvan alle buren groter zijn, zit voorgoed vast: buren worden alleen maar groter.</li>
      <li>Begin bij de kleinste getallen. Die kunnen alleen met elkaar samen.</li>
      <li>Een hint wijst een zet aan die nog tot één tegel kan leiden en legt uit waarom. Zit je al vast, dan zegt hij hoeveel zetten je terug moet.</li>
      <li>Na afloop zie je waar je vastliep, welke zetten fout waren en wat er beter kon.</li>
    </ul>
  </details>
</section>
<section class="kr-na" id="sbUitslag" hidden></section>
<div id="sbAnalyse"></div>`;

const bord = doel.querySelector("#sbBord"), raster = doel.querySelector("#sbRaster");
const klokEl = doel.querySelector("#sbKlok"), hintEl = doel.querySelector("#sbHintTekst"), meldingEl = doel.querySelector("#sbMelding");
const analyseEl = doel.querySelector("#sbAnalyse"), waarschuwEl = doel.querySelector("#sbWaarschuw");
waarschuwEl.checked = !!opslag.waarschuw;

/* ---- tekenen ---- */
function niveau(v){ return Math.max(1, Math.min(12, Math.round(Math.log2(v / p.grond)))); }
/* h: optionele markering { bron, doel, fout:[...], dof } */
function celKlasse(st, i, h){
  if(!p.vorm[i]) return ["sb-cel gat", ""];
  if(!st[i]) return ["sb-cel leeg", ""];
  let k = `sb-cel tegel n${niveau(st[i])} d${String(st[i]).length}`;
  if(h){
    if(i === h.bron) k += h.foutZet ? " bron rood" : " bron";
    else if(i === h.doel) k += " doel";
    else if(h.fout && h.fout.includes(i)) k += " fout";
    else if(h.dof !== false) k += " dof";
  }
  return [k, String(st[i])];
}
function bordStijl(){ return `--r:${p.R};--c:${p.C}`; }
/* statisch minibord voor de analyse */
function miniBord(st, h){
  let html = "";
  for(let i = 0; i < p.R * p.C; i++){
    const [k, inh] = celKlasse(st, i, h);
    html += `<div class="${k}">${inh}</div>`;
  }
  return `<div class="sb-bord sb-mini" style="${bordStijl()}" aria-hidden="true"><div class="sb-raster">${html}</div></div>`;
}

function bouwBord(){
  bord.setAttribute("style", bordStijl());
  raster.innerHTML = Array.from({ length:p.R * p.C }, (_, i) => `<button type="button" data-cel="${i}" tabindex="-1"></button>`).join("");
  const eerste = p.start.findIndex(v => v);
  if(eerste >= 0) raster.children[eerste].tabIndex = 0;
  teken();
}
function partners(c){ return c < 0 || !staat[c] ? [] : L.buren(p, c).filter(j => staat[j] === staat[c]); }
function teken(){
  const cellen = raster.children, actief = sleep && sleep.bewogen ? sleep.van : sel, kan = partners(actief);
  for(let i = 0; i < p.R * p.C; i++){
    let [k, inh] = celKlasse(staat, i, hint);
    if(i === actief) k += " sel";
    if(kan.includes(i)) k += " kan";
    if(sleep && sleep.boven === i && kan.includes(i)) k += " boven";
    if(i === nieuw) k += " nieuw";
    if(sleep && sleep.bewogen && i === sleep.van) k += " sleept";
    const el = cellen[i];
    if(el.className !== k) el.className = k;
    if(el._inh !== inh){ el.textContent = inh; el._inh = inh; }
    el.disabled = !p.vorm[i];
    el.setAttribute("aria-label", !p.vorm[i] ? "geen vakje" : `${L.naamCel(p, i)}, ${staat[i] ? staat[i] : "leeg"}${i === actief ? ", gekozen" : ""}${kan.includes(i) ? ", kan samen" : ""}`);
  }
  nieuw = -1;
  meldingEl.textContent = melding;
  bord.classList.toggle("klaar", klaar);
  doel.querySelector("#sbTerug").disabled = klaar || !gestart || !terug.length;
  doel.querySelector("#sbHint").disabled = klaar || !gestart;
  doel.querySelector("#sbOpnieuw").disabled = klaar || !gestart || !terug.length;
  bord.classList.toggle("wacht", !gestart);
  doel.querySelector("#sbStart").hidden = gestart;
  klokEl.textContent = klok(tijd());
}
function zegKort(t){
  melding = t;
  clearTimeout(meldTimer);
  meldTimer = setTimeout(() => { if(melding === t){ melding = standMelding(); teken(); } }, 2200);
}
/* wat er onder het bord staat zolang er niets anders te melden is */
function standMelding(){
  if(klaar || !gestart || L.tegels(staat).length <= 1) return "";
  if(!L.zetten(p, staat).length) return "Geen samenvoegingen meer mogelijk. Maak zetten ongedaan of begin opnieuw.";
  if(opslag.waarschuw && !L.oplosbaar(p, staat)){
    const b = L.blokkade(p, staat);
    return `Deze stand loopt vast. ${b ? L.blokTekst(p, staat, b).replace(/^Dan /, "").replace(/^./, c => c.toUpperCase()) : "Er is geen volgorde meer die op één tegel eindigt."}`;
  }
  return "";
}
function toonHint(h, tekst){
  hint = h;
  hintEl.hidden = !tekst;
  hintEl.innerHTML = tekst ? `<button type="button" class="kr-hint-sluit" aria-label="Hint sluiten">&times;</button><div class="kr-hint-kop">Hint</div><p>${tekst}</p>${h && h.doe ? `<button type="button" class="kr-toon">Laat zien</button>` : ""}` : "";
  if(!tekst) return;
  hintEl.querySelector(".kr-hint-sluit").onclick = () => { toonHint(null); teken(); };
  const toon = hintEl.querySelector(".kr-toon");
  if(toon) toon.onclick = h.doe;
}

/* ---- zetten ---- */
function voegSamen(van, naar){
  if(klaar || !gestart || !L.kanZet(staat, van, naar, p)) return;
  const voor = staat, na = L.doe(staat, [van, naar]);
  log.push({ t:tijd(), zet:[van, naar], voor, na });
  terug.push({ zet:[van, naar], voor });
  staat = na; nieuw = naar; sel = -1;
  naZet();
}
function naZet(){
  toonHint(null);
  clearTimeout(meldTimer);
  if(L.tegels(staat).length === 1){ melding = ""; klaarMaken(); }
  else { melding = standMelding(); bewaarStand(); }
  teken();
}
function ongedaan(n){
  if(klaar || !terug.length) return;
  let voor = staat;
  for(let k = 0; k < (n || 1) && terug.length; k++) voor = terug.pop().voor;
  log.push({ t:tijd(), terug:true, voor:staat, na:voor });
  staat = voor; sel = -1;
  naZet();
}
function opnieuw(){
  if(klaar || !terug.length) return;
  log.push({ t:tijd(), terug:true, opnieuw:true, voor:staat, na:p.start.slice() });
  staat = p.start.slice(); terug = []; sel = -1;
  naZet();
}

/* slepen en tikken */
const celOnder = (x, y) => { const el = document.elementFromPoint(x, y); const c = el && el.closest && el.closest("#sbRaster [data-cel]"); return c ? +c.dataset.cel : -1; };
raster.addEventListener("pointerdown", e => {
  const el = e.target.closest("[data-cel]");
  if(!el || klaar || !gestart || e.button > 0) return;
  const c = +el.dataset.cel;
  if(!staat[c]){ sel = -1; teken(); return; }
  if(sel >= 0 && sel !== c && L.kanZet(staat, sel, c, p)){ voegSamen(sel, c); return; }
  sleep = { van:c, x:e.clientX, y:e.clientY, bewogen:false, boven:-1, el, id:e.pointerId };
  try{ raster.setPointerCapture(e.pointerId); }catch(err){}
  e.preventDefault();
});
raster.addEventListener("pointermove", e => {
  if(!sleep || e.pointerId !== sleep.id) return;
  const dx = e.clientX - sleep.x, dy = e.clientY - sleep.y;
  if(!sleep.bewogen && Math.hypot(dx, dy) > 8){ sleep.bewogen = true; sel = -1; sleep.el.classList.add("sleept"); }
  if(!sleep.bewogen) return;
  sleep.el.style.transform = `translate(${dx}px,${dy}px)`;
  const b = celOnder(e.clientX, e.clientY);
  if(b !== sleep.boven){ sleep.boven = b; teken(); }
});
function stopSlepen(e, annuleer){
  if(!sleep || (e && e.pointerId !== sleep.id)) return;
  const s = sleep; sleep = null;
  /* eerst kijken waar hij landt: zolang de tegel terugveert, ligt hij nog onder de vinger */
  const b = s.bewogen && !annuleer ? celOnder(e.clientX, e.clientY) : -1;
  s.el.style.transform = ""; s.el.classList.remove("sleept");
  if(annuleer){ teken(); return; }
  if(s.bewogen){
    if(b >= 0 && b !== s.van){
      if(L.kanZet(staat, s.van, b, p)) return voegSamen(s.van, b);
      zegKort(staat[b] ? (L.buren(p, s.van).includes(b) ? "Alleen gelijke getallen kunnen samen." : "Alleen directe buren kunnen samen: boven, onder, links of rechts.") : "Over een leeg vakje heen kan niets samen.");
    }
  } else sel = sel === s.van ? -1 : s.van;
  raster.children[s.van].focus({ preventScroll:true });
  teken();
}
raster.addEventListener("pointerup", e => stopSlepen(e, false));
raster.addEventListener("pointercancel", e => stopSlepen(e, true));
raster.addEventListener("keydown", e => {
  const el = e.target.closest("[data-cel]");
  if(!el || !p) return;
  const c = +el.dataset.cel;
  const stapje = { ArrowUp:-p.C, ArrowDown:p.C, ArrowLeft:-1, ArrowRight:1 }[e.key];
  if(stapje){
    e.preventDefault();
    let d = c;
    do{
      const v = d + stapje;
      if(v < 0 || v >= p.R * p.C || (Math.abs(stapje) === 1 && ((v / p.C) | 0) !== ((d / p.C) | 0))) return;
      d = v;
    } while(!p.vorm[d]);
    el.tabIndex = -1; raster.children[d].tabIndex = 0; raster.children[d].focus();
  } else if(e.key === "Enter" || e.key === " "){
    e.preventDefault();
    if(klaar || !gestart) return;
    if(sel >= 0 && sel !== c && L.kanZet(staat, sel, c, p)) return voegSamen(sel, c);
    sel = sel === c || !staat[c] ? -1 : c;
    teken();
  } else if(e.key === "Escape"){ sel = -1; teken(); }
});

/* ---- hints ---- */
/* de laatste zet die de stand onoplosbaar maakte, als index in de ongedaan-stapel */
function laatsteFout(){
  for(let j = terug.length - 1; j >= 0; j--){
    if(L.oplosbaar(p, terug[j].voor)) return j;
  }
  return -1;
}
function hintMark(h){ return { bron:h.zet[0], doel:h.zet[1] }; }
function geefHint(){
  if(klaar || !gestart) return;
  hints++;
  sel = -1;
  const item = { t:tijd(), hint:true, voor:staat, na:staat };
  log.push(item);
  if(!L.oplosbaar(p, staat)){
    const j = laatsteFout(), n = terug.length - j, z = terug[j].zet;
    const na = j + 1 < terug.length ? terug[j + 1].voor : staat;
    const b = L.blokkade(p, na);
    item.tech = "fout";
    item.h = { bron:-1, doel:-1, fout:[z[1]] };
    item.tekst = `De zet waarbij de ${na[z[1]] / 2} op ${L.naamCel(p, z[0])} ${L.richtingNaam(p, z[0], z[1])} ging, liep vast. ${L.blokTekst(p, na, b)}`;
    toonHint(Object.assign({ doe:() => ongedaan(n) }, n === 1 ? item.h : { bron:-1, doel:-1, dof:false }),
      `<b>Eerst terug.</b> ${n === 1 ? "Je laatste zet" : `${n} zetten geleden: de zet`} liep vast. ${L.blokTekst(p, na, b)} </p><p class="kr-actie">Maak ${n === 1 ? "die zet" : `${n} zetten`} ongedaan.`);
  } else {
    const h = L.stap(p, staat);
    item.h = hintMark(h); item.tech = L.techniek(h); item.tekst = L.beschrijf(p, staat, h);
    toonHint(Object.assign({ doe:() => voegSamen(h.zet[0], h.zet[1]) }, item.h), `<b>${L.TECHNIEKEN[item.tech].naam}.</b> ${item.tekst}`);
  }
  bewaarStand();
  teken();
}

/* ---- analyse achteraf ---- */
function klaarMaken(terugkijken){
  klaar = true;
  sel = -1;
  loop(false);
  const totaal = tijd();
  /* foute zetten: van een stand die nog kon naar een die vastloopt */
  const fout = [];
  log.forEach((z, i) => {
    if(!z.zet || !L.oplosbaar(p, z.voor) || L.oplosbaar(p, z.na)) return;
    /* wanneer was de stand weer goed? */
    let hersteld = null;
    for(let k = i + 1; k < log.length; k++) if(!log[k].hint && L.oplosbaar(p, log[k].na)){ hersteld = log[k].t; break; }
    fout.push({ z, i, hersteld });
  });
  fouten = fout.length;
  /* per zet: hoe lang dacht je na, en wat was op dat moment de makkelijkste stap? */
  const momenten = [], perTech = {}, hintMomenten = [];
  let vorige = 0, vorigeHint = false;
  for(const z of log){
    const duur = z.t - vorige; vorige = z.t;
    if(z.hint){
      const s = perTech[z.tech] || (perTech[z.tech] = { tijd:0, aantal:0 });
      s.tijd += duur; s.aantal++;
      hintMomenten.push({ duur, t:z.t, z, naHint:vorigeHint });
      vorigeHint = true;
      continue;
    }
    vorigeHint = false;
    const h = L.oplosbaar(p, z.voor) ? L.stap(p, z.voor) : null;
    const t = L.techniek(h);
    const s = perTech[t] || (perTech[t] = { tijd:0, aantal:0 });
    s.tijd += duur;
    if(duur >= pauzeVanaf()){ s.aantal++; momenten.push({ duur, t:z.t, z, h, tech:t }); }
  }
  const vast = [...momenten].sort((a, b) => b.duur - a.duur).filter(m => m.duur >= vastVanaf()).slice(0, 3).sort((a, b) => a.t - b.t);

  let eerder = opslag.partijen.filter(x => x.dag === dag && vanMij(x)), partij;
  if(terugkijken){
    partij = terugkijken.partij;
    eerder = eerder.slice(0, terugkijken.eerder);
  } else {
    partij = { d:vandaag(), dag, wie:ik, t:Math.round(totaal), h:hints, f:fouten, vast:dagpuzzel, tech:{} };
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

function zetTekst(st, [van, naar]){ return `de ${st[van]} op ${L.naamCel(p, van)} ${L.richtingNaam(p, van, naar)}`; }

function tekenAnalyse({ totaal, vast, perTech, record, eerder, partij, hintMomenten, fout, terugkijken }){
  const T = L.TECHNIEKEN;
  const langst = vast.length ? Math.max(...vast.map(m => m.duur)) : 0;
  const dn = L.DAGEN[dag].naam.toLowerCase();
  const recordTekst = record === null ? `Je eerste tijd op een ${dn}puzzel.`
    : partij.t < record ? `Nieuw record op ${dn}. Het oude stond op ${klok(record)}.`
    : `Je record op ${dn} is ${klok(record)}.`;

  /* tijdlijn: waar zat de tijd? */
  const blokken = vast.map((m, i) => `<i class="vast" style="left:${(m.t - m.duur) / totaal * 100}%;width:${m.duur / totaal * 100}%"><b>${i + 1}</b></i>`).join("");
  const tikken = log.filter(z => z.zet && L.oplosbaar(p, z.na)).map(z => `<u style="left:${z.t / totaal * 100}%"></u>`).join("");
  const foutTikken = fout.map(f => `<s class="sb-fout" style="left:${f.z.t / totaal * 100}%"></s>`).join("");

  const kaarten = vast.map((m, i) => {
    let uitleg, mark = null;
    if(!m.h){
      const b = L.blokkade(p, m.z.voor);
      uitleg = `<b>De stand liep al vast.</b> ${b ? L.blokTekst(p, m.z.voor, b).replace(/^Dan /, "").replace(/^./, c => c.toUpperCase()) : "Er was geen volgorde meer die op één tegel eindigde."} Je zocht naar een zet die er niet meer was.`;
    } else {
      mark = hintMark(m.h);
      uitleg = `<b>${T[m.tech].naam}.</b> ${L.beschrijf(p, m.z.voor, m.h)}`;
    }
    let deed = "";
    if(m.h){
      const raak = m.z.zet && m.z.zet[0] === m.h.zet[0] && m.z.zet[1] === m.h.zet[1];
      const wat = m.z.opnieuw ? "begon je opnieuw" : m.z.terug ? "maakte je een zet ongedaan" : `schoof je ${zetTekst(m.z.voor, m.z.zet)}`;
      const goed = m.z.zet && L.oplosbaar(p, m.z.na);
      deed = `<p class="kr-deed">Daarna ${wat}. ${raak ? "Dat was precies deze zet: je zag hem, het duurde alleen even." : goed ? "Dat kon ook, maar de zet hiernaast was makkelijker te zien." : m.z.zet ? "Daarmee liep het vast; de zet hiernaast had wel gekund." : ""}</p>`;
    }
    return `<div class="kr-kaart">
      ${miniBord(m.z.voor, mark)}
      <div><h3><span class="kr-nr">${i + 1}</span>${Math.round(m.duur)} s stil na ${klok(m.t - m.duur)}</h3><p>${uitleg}</p>${deed}</div>
    </div>`;
  }).join("");

  /* foute zetten: wat ging er mis, en wat had wel gekund? */
  const foutKaarten = fout.slice(0, 6).map((f, i) => {
    const b = L.blokkade(p, f.z.na), beter = L.stap(p, f.z.voor);
    const zelfdePaar = beter && beter.zet[0] === f.z.zet[1] && beter.zet[1] === f.z.zet[0];
    const duurde = f.hersteld === null ? "" : ` Je had het na ${Math.max(1, Math.round(f.hersteld - f.z.t))} s hersteld.`;
    return `<div class="kr-kaart">
      ${miniBord(f.z.voor, { bron:f.z.zet[0], doel:f.z.zet[1], dof:false, foutZet:true })}
      <div><h3><span class="kr-nr">${i + 1}</span>Foute zet na ${klok(f.z.t)}</h3>
      <p>Je schoof ${zetTekst(f.z.voor, f.z.zet)}. ${L.blokTekst(p, f.z.na, b)}${duurde}</p>
      ${beter ? `<p class="kr-deed">${zelfdePaar ? `<b>Andersom had het gekund.</b> Sleep ${zetTekst(f.z.voor, beter.zet)}, dan komt de ${f.z.voor[beter.zet[0]] * 2} op ${L.naamCel(p, beter.zet[1])}.` : `<b>Wat wel kon.</b> ${L.beschrijf(p, f.z.voor, beter)}`}</p>` : ""}</div>
    </div>`;
  }).join("");

  /* hints: welke vroeg je, en waarom had je ze nodig? */
  const hintTikken = hintMomenten.map(m => `<s style="left:${m.t / totaal * 100}%"></s>`).join("");
  const hintKaarten = hintMomenten.slice(0, 8).map((m, i) => {
    const tech = m.z.tech, sec = Math.round(m.duur);
    let waarom;
    if(tech === "fout") waarom = `Je had deze hint nodig omdat de stand al vastliep. Zolang je dat niet ziet, zoek je naar een zet die er niet is. ${T.fout.tip}`;
    else {
      const start = m.naHint ? "Je vroeg deze hint direct na de vorige: ook de volgende zet zag je niet."
        : sec < 3 ? "Je vroeg deze hint vrijwel meteen, zonder eerst zelf te zoeken."
        : `Je zocht ${sec} s voordat je deze hint vroeg.`;
      waarom = `${start} De zet die je miste is van het soort <b>${T[tech].naam.toLowerCase()}</b>. ${T[tech].tip}`;
    }
    return `<div class="kr-kaart">
      ${miniBord(m.z.voor, m.z.h)}
      <div><h3><span class="kr-nr hint">${i + 1}</span>Hint na ${klok(m.t)}</h3><p>${m.z.tekst}</p><p class="kr-deed"><b>Waarom je hem nodig had.</b> ${waarom}</p></div>
    </div>`;
  }).join("");
  const hintTel = {};
  for(const m of hintMomenten) hintTel[m.z.tech] = (hintTel[m.z.tech] || 0) + 1;
  const hintSom = Object.keys(hintTel).sort((a, b) => hintTel[b] - hintTel[a]).map(k => `${hintTel[k]}× ${T[k].naam.toLowerCase()}`).join(", ");

  /* technieken: deze puzzel naast je eigen gemiddelde */
  const gem = {};
  for(const x of opslag.partijen.filter(vanMij)) for(const k in x.tech || {}){ const g = gem[k] || (gem[k] = [0, 0]); g[0] += x.tech[k][0]; g[1] += x.tech[k][1]; }
  const rijen = Object.keys(perTech).filter(k => perTech[k].aantal && T[k]).sort((a, b) => perTech[b].tijd - perTech[a].tijd);
  const maxT = Math.max(1, ...rijen.map(k => perTech[k].tijd));
  const techTabel = rijen.map(k => {
    const s = perTech[k], nu = s.tijd / s.aantal, g = gem[k] && gem[k][1] ? gem[k][0] / gem[k][1] : nu;
    return `<tr><td>${T[k].naam}<span class="kr-staaf"><i style="width:${s.tijd / maxT * 100}%"></i></span></td><td>${Math.round(s.tijd)} s</td><td>${s.aantal}×</td><td>${nu.toFixed(1)} s</td><td>${g.toFixed(1)} s</td></tr>`;
  }).join("");
  const zwak = fout.length > 1 && fout.length >= (rijen.length ? perTech[rijen[0]].aantal : 0) ? "fout" : rijen[0];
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
      <div><b>${partij.f}</b><span>${partij.f === 1 ? "foute zet" : "foute zetten"}</span></div>
      <div><b>${langst ? Math.round(langst) + " s" : "geen"}</b><span>langste stilstand</span></div>
    </div>
    ${vorm}
    <div class="kr-knoppen"><button id="sbVolgende" class="hoofd">Oefenpuzzel spelen</button></div>
  </section>
  <section class="kr-na">
    <h2>Foute zetten</h2>
    ${fout.length ? `<p class="toel">Een foute zet is een samenvoeging waarna geen enkele volgorde meer op één tegel eindigt. Op het bordje zie je de stand ervoor; de rode rand is de tegel die je sleepte, de gele waar je hem losliet.</p>
    ${foutKaarten}${fout.length > 6 ? `<p class="toel">En nog ${fout.length - 6} foute zetten daarna.</p>` : ""}` : `<p class="conclusie">Geen. Elke zet die je deed, kon nog tot één tegel leiden.</p>`}
  </section>
  <section class="kr-na">
    <h2>Waar liep je vast</h2>
    ${vast.length ? `<p class="toel">De rode blokken zijn je langste denkpauzes (vanaf ${secTekst(vastVanaf())} op een ${dn}puzzel), de witte streepjes je goede zetten, de rode streepjes je foute zetten${hintMomenten.length ? " en de gele je hints" : ""}. Per pauze zie je de stand van dat moment en de makkelijkste zet die er lag.</p>
    <div class="kr-lijn" aria-hidden="true">${blokken}${tikken}${foutTikken}${hintTikken}</div>
    <div class="kr-lijn-as" aria-hidden="true"><span>0:00</span><span>${klok(totaal)}</span></div>
    ${kaarten}` : `<p class="conclusie">Nergens. Je hebt geen enkele keer langer dan ${secTekst(vastVanaf())} stilgestaan. Op een ${dn}puzzel telt dat als vastlopen.</p>`}
  </section>
  <section class="kr-na">
    <h2>Je hints</h2>
    ${hintMomenten.length ? `<p class="toel">Je gebruikte ${hintMomenten.length === 1 ? "1 hint" : hintMomenten.length + " hints"}: ${hintSom}. Per hint zie je de stand van dat moment, de zet die de hint aanwees en waarom je hem nodig had.</p>
    ${hintKaarten}${hintMomenten.length > 8 ? `<p class="toel">En nog ${hintMomenten.length - 8} hints daarna.</p>` : ""}` : `<p class="conclusie">Geen. Je hebt deze puzzel helemaal zelf opgelost.</p>`}
  </section>
  ${rijen.length ? `<section class="kr-na">
    <h2>Denktijd per techniek</h2>
    <p class="toel">Bij elke denkpauze van ${secTekst(pauzeVanaf())} of meer is gekeken welke zet op dat moment het makkelijkst te vinden was. Zo zie je welk soort zet je het meeste tijd kost.</p>
    <div class="scroll"><table class="tbl vrij kr-tech"><thead><tr><th>Techniek</th><th>Totaal</th><th>Pauzes</th><th>Per keer</th><th>Jouw gem.</th></tr></thead><tbody>${techTabel}</tbody></table></div>
    ${tip}
  </section>` : tip ? `<section class="kr-na">${tip}</section>` : ""}`;
  analyseEl.querySelector("#sbVolgende").onclick = () => { start(false); doel.scrollIntoView({ behavior:"smooth", block:"start" }); };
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
    /* een script van vóór de Sumbreak-training kent dit spel niet en zou alle trainingen teruggeven */
    uitslag = j.ok && Array.isArray(j.training) && j.versie >= 3 ? { datum, status:"ok", rijen:j.training } : { datum, status:"oud", rijen:[] };
  }catch(err){
    uitslag = { datum, status:"fout", rijen:[] };
  }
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
  const el = doel.querySelector("#sbUitslag");
  el.hidden = !dagpuzzel;
  if(!dagpuzzel) return;
  const D = L.DAGEN[dag];
  const wacht = (opslag.wachtrij || []).filter(x => x.datum === vandaag() && x.dag === dag);
  const gespeeld = uitslag.rijen.filter(r => r.Dag === dag).map(r => ({ naam:r.Speler, t:r.Tijd, h:r.Hints, f:r.Fouten }));
  for(const w of wacht) if(!gespeeld.some(g => g.naam === w.speler)) gespeeld.push({ naam:w.speler, t:w.tijd, h:w.hints, f:w.fouten, lokaal:true });
  gespeeld.sort((a, b) => (a.h > 0) - (b.h > 0) || a.t - b.t);   // zonder hints gaat voor, daarna telt de tijd
  const rest = namenLijst().filter(nm => !gespeeld.some(g => g.naam === nm));
  const rijen = gespeeld.map((g, i) => `<tr class="${g.naam === ik ? "ik" : ""}"><td>${i + 1}</td><td>${veilig(g.naam)}${g.lokaal ? ` <small>nog niet gedeeld</small>` : ""}</td><td>${klok(g.t)}</td><td>${g.h}</td><td>${g.f}</td></tr>`).join("")
    + rest.map(nm => `<tr class="leeg ${nm === ik ? "ik" : ""}"><td>–</td><td>${veilig(nm)}</td><td colspan="3">nog niet gespeeld</td></tr>`).join("");
  let status = "";
  if(uitslag.status === "laden") status = "Uitslag ophalen…";
  else if(uitslag.status === "oud") status = "De gedeelde uitslag voor Sumbreak werkt nog niet: het Apps Script moet eerst worden bijgewerkt. Je tijd blijft op dit apparaat bewaard en wordt daarna alsnog gedeeld.";
  else if(uitslag.status === "fout") status = "De Google Sheet is nu niet bereikbaar. Je ziet alleen wat op dit apparaat staat.";
  const codeNodig = uitslag.status === "ok" && (opslag.wachtrij || []).length && !leesKort(CODE_SLEUTEL);
  el.innerHTML = `<h2>Uitslag van vandaag</h2>
    <p class="toel">${D.naam}, vaste Sumbreak-puzzel (${D.label}). Iedereen speelt hem één keer. Wie zonder hints oplost staat boven wie hints gebruikte; daarna telt de tijd.</p>
    <div class="scroll"><table class="tbl vrij kr-uitslag"><thead><tr><th></th><th>Speler</th><th>Tijd</th><th>Hints</th><th>Fouten</th></tr></thead><tbody>${rijen}</tbody></table></div>
    ${status ? `<p class="toel">${status}</p>` : ""}
    ${deelMelding ? `<p class="toel kr-let">${veilig(deelMelding)}</p>` : ""}
    ${codeNodig ? `<form class="kr-code" id="sbCodeForm"><label>Groepscode om je tijd te delen<input id="sbCode" type="password" autocomplete="off" required></label><button type="submit">Deel mijn tijd</button></form>` : ""}`;
  const f = el.querySelector("#sbCodeForm");
  if(f) f.onsubmit = e => { e.preventDefault(); zetKort(CODE_SLEUTEL, el.querySelector("#sbCode").value.trim()); verstuur(); };
}

/* startknop, naam en uitslag opnieuw tekenen; na het ophalen van de uitslag of het wisselen van speler */
function werkBij(){
  if(!p) return;
  const knop = doel.querySelector("#sbStartKnop"), info = doel.querySelector("#sbStartInfo");
  const sr = serverResultaat(), blok = geblokkeerd();
  const wachtOpSheet = dagpuzzel && API && uitslag.status === "laden";
  knop.hidden = blok;
  knop.disabled = !ik || wachtOpSheet;
  knop.textContent = ik ? `Start als ${ik}` : "Start";
  info.innerHTML = !ik ? "Kies eerst hierboven wie je bent."
    : blok ? `<b>${veilig(ik)}</b> heeft deze puzzel vandaag al gespeeld: ${klok(sr.Tijd)}. Morgen staat er een nieuwe. Oefenen kan met “Nieuwe puzzel”.`
    : wachtOpSheet ? "Even kijken of je vandaag al gespeeld hebt…"
    : dagpuzzel ? `Je tijd komt op naam van <b>${veilig(ik)}</b>. De tijd loopt zodra je start.`
    : "De tijd loopt zodra je start.";
  toonSoort();
  tekenUitslag();
}
function vulWie(){
  const sel = doel.querySelector("#sbWie"), lijst = namenLijst();
  const oud = leesKort(SPELER_SLEUTEL);
  if(lijst.includes(oud)) ik = oud;   // dezelfde naam als bij de andere trainingen en de statistieken
  else if(!lijst.includes(ik)) ik = "";
  sel.innerHTML = `${ik ? "" : `<option value="">kies je naam…</option>`}${lijst.map(nm => `<option${nm === ik ? " selected" : ""}>${veilig(nm)}</option>`).join("")}`;
}

function toonSoort(){
  const D = L.DAGEN[dag];
  const regel = !dagpuzzel ? "Oefenpuzzel: telt niet als de vaste puzzel van de dag."
    : klaar ? `Deze puzzel heb je vandaag al gespeeld (${klok(tijd())}). Morgen staat er een nieuwe. Oefenen kan met “Nieuwe puzzel”.`
    : "Vaste puzzel van vandaag: iedereen krijgt dezelfde en je speelt hem één keer.";
  const opbouw = p ? ` · ${L.tegels(p.start).length} tegels` : "";
  doel.querySelector("#sbSoort").innerHTML = `<b>${D.naam}</b> · ${D.R}×${D.C} · ${D.label}${opbouw}${dag === weekdag() ? " · de dag van vandaag" : ""}<br>${regel}`;
}

/* ---- starten ---- */
function start(vaste){
  dagpuzzel = vaste;
  const seed = vaste ? L.hash(`sumbreak-${vandaag()}-${dag}`) : (Math.random() * 4294967296) >>> 0;
  p = L.genereerDag(dag, seed);
  staat = p.start.slice();
  terug = []; log = []; hints = 0; fouten = 0; klaar = false; hint = null;
  verstreken = 0; sinds = null; gestart = false; sel = -1; sleep = null; melding = "";
  clearTimeout(meldTimer);
  analyseEl.innerHTML = "";
  toonHint(null);
  doel.querySelectorAll("#sbDag button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.dag === dag));
  vulWie();
  const oud = vaste && ik ? vasteStand()[standSleutel()] : null;
  if(oud && Array.isArray(oud.staat) && oud.staat.length === p.R * p.C && oud.staat.every((v, i) => p.vorm[i] || !v) && oud.staat.reduce((a, b) => a + b, 0) === p.start.reduce((a, b) => a + b, 0)){
    staat = oud.staat.slice(); log = oud.log || []; terug = oud.terug || [];
    verstreken = oud.verstreken || 0; hints = oud.hints || 0; gestart = true;
  }
  bouwBord();
  if(oud && gestart && oud.klaar && oud.partij) klaarMaken({ partij:oud.partij, eerder:oud.eerder || 0 });
  else if(gestart){ melding = standMelding(); loop(zichtbaar && !document.hidden); }
  werkBij();
  teken();
}
doel.querySelector("#sbWie").onchange = e => {
  loop(false);
  ik = e.target.value;
  zetKort(SPELER_SLEUTEL, ik);
  start(dagpuzzel);
};
doel.querySelector("#sbStartKnop").onclick = () => {
  if(!ik || geblokkeerd()) return;
  gestart = true;
  teken();
  loop(zichtbaar && !document.hidden);
  bewaarStand();
  const eerste = raster.querySelector('[tabindex="0"]');
  if(eerste) eerste.focus({ preventScroll:true });
};

doel.querySelectorAll("#sbDag button").forEach(b => b.onclick = () => { loop(false); dag = +b.dataset.dag; start(true); });
doel.querySelector("#sbTerug").onclick = () => ongedaan(1);
doel.querySelector("#sbHint").onclick = geefHint;
doel.querySelector("#sbOpnieuw").onclick = opnieuw;
doel.querySelector("#sbNieuw").onclick = () => { loop(false); start(false); };
waarschuwEl.onchange = () => { opslag.waarschuw = waarschuwEl.checked; bewaar(opslag); if(p && gestart){ melding = standMelding(); teken(); } };

document.addEventListener("visibilitychange", () => loop(zichtbaar && !document.hidden));
setInterval(() => { if(sinds !== null) klokEl.textContent = klok(tijd()); }, 250);
setInterval(() => { if(sinds !== null) bewaarStand(); }, 5000);
window.addEventListener("pagehide", () => { if(sinds !== null) bewaarStand(); });

/* trainen.js roept dit aan bij het wisselen van spel of weergave; de klok loopt alleen als het bord in beeld is */
window.Sumbreak = {
  toon(){
    zichtbaar = true;
    /* bij een andere training een andere naam gekozen? Dan hier ook, tenzij er een puzzel loopt */
    const naam = leesKort(SPELER_SLEUTEL), wissel = naam && naam !== ik && namenLijst().includes(naam) && (!gestart || klaar);
    if(!p) start(true); else if(wissel) start(dagpuzzel); else loop(!document.hidden);
    haalUitslag();
  },
  verberg(){ zichtbaar = false; loop(false); }
};
})();
