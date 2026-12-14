/* Invoerscherm: tijden opslaan in de Google Sheet via Apps Script.
   Per spel (alle spelers tegelijk, zoals LinkedIn de uitslag per spel toont) of per speler (alle spellen),
   of vooraf ingevuld uit screenshots van de LinkedIn-leaderboards (uitgelezen door Gemini via Apps Script). */
(() => {
  const knop = document.getElementById("invoerKnop");
  if(!CFG.APPS_SCRIPT_URL) return; // zonder koppeling geen invoer; knop blijft verborgen
  knop.hidden = false;

  const CODE_SLEUTEL = "tdl-groepscode", MODUS_SLEUTEL = "tdl-invoer-modus", SPELER_SLEUTEL = "tdl-stat-speler";
  const dlg = document.getElementById("invoer");
  const form = document.getElementById("invoerForm");
  const kies = document.getElementById("inKies");
  const kiesLabel = document.getElementById("inKiesLabel");
  const kiesDatum = document.getElementById("inDatum");
  const velden = document.getElementById("inTijden");
  const codeRij = document.getElementById("inCodeRij");
  const codeVeld = document.getElementById("inCode");
  const melding = document.getElementById("inMelding");
  const opslaan = document.getElementById("inOpslaan");
  const foto = document.getElementById("inFoto"), fotoKnop = document.getElementById("inFotoKnop");
  const ikKies = document.getElementById("inIk"), kiesVak = document.getElementById("inKiesVak");
  const nacht = document.getElementById("inNacht");
  let origineel = {};
  let gelezen = null; // uit screenshots: [{ spel, tabblad, regels:[{ naam, speler, tijd }] }]; null = gewone invoer

  const lees = k => { try{ return localStorage.getItem(k) || ""; }catch(err){ return ""; } };
  const bewaar = (k, v) => { try{ v ? localStorage.setItem(k, v) : localStorage.removeItem(k); }catch(err){} };
  let modus = lees(MODUS_SLEUTEL) === "speler" ? "speler" : "spel";

  const vandaag = () => isoDatum(new Date());
  /* alle spellen uit config.js plus wat er in de data staat, zonder spellen die op deze datum nog niet meetellen */
  const spellenLijst = () => [...new Set([...alleSpellen, ...(CFG.SPELLEN || [])])].filter(sp => spelTeltOp(sp, kiesDatum.value || vandaag()));
  const actieveSpelers = () => spelerLijst.length ? spelerLijst.filter(s => s.Actief).map(s => s.Naam) : spelers;
  const sleutel = (speler, spel) => `${kiesDatum.value}|${speler}|${spel}`;

  /* "32", "0:32" of "1:05" → seconden; leeg → null; onzin → NaN */
  function leesTijd(v){
    v = v.trim();
    if(!v) return null;
    let m = v.match(/^(\d+)$/);
    if(m) return Number(m[1]);
    m = v.match(/^(\d+)[:.](\d{1,2})$/);
    if(m && Number(m[2]) < 60) return Number(m[1]) * 60 + Number(m[2]);
    return NaN;
  }

  function toon(tekst, soort){
    melding.textContent = tekst;
    melding.className = "in-melding" + (soort ? " " + soort : "");
  }

  /* de rijen van het formulier: per spel één rij per speler, per speler één rij per spel */
  function rijen(){
    const k = kies.value;
    return modus === "spel"
      ? actieveSpelers().map(p => ({ speler:p, spel:k, label:p, icoon:`<span class="bib">${spelers.indexOf(p) + 1 || "–"}</span>` }))
      : spellenLijst().map(sp => ({ speler:k, spel:sp, label:sp, icoon:truiSvg(truiVoor(sp).kleur, 22) }));
  }

  function vulVelden(){
    origineel = {};
    velden.innerHTML = rijen().map((r, i) => {
      const t = tijdVan.get(sleutel(r.speler, r.spel));
      if(t !== undefined) origineel[r.speler + "|" + r.spel] = t;
      return `<label class="in-tijd" for="in-${i}">${r.icoon}<span>${esc(r.label)}</span>
        <input id="in-${i}" data-speler="${esc(r.speler)}" data-spel="${esc(r.spel)}" inputmode="numeric" autocomplete="off" placeholder="–" value="${t !== undefined ? fmt(t) : ""}"></label>`;
    }).join("");
    const al = Object.keys(origineel).length;
    toon(al ? `Er ${al === 1 ? "staat al 1 tijd" : `staan al ${al} tijden`} voor ${kies.value} op deze dag. Pas aan of maak een veld leeg om te wissen.` : "");
  }

  /* is deze keuze (spel of speler) op deze datum al compleet? */
  function compleet(k){
    return modus === "spel"
      ? actieveSpelers().filter(p => !eerste[p] || eerste[p] <= kiesDatum.value).every(p => tijdVan.has(sleutel(p, k)))
      : spellenLijst().some(sp => tijdVan.has(sleutel(k, sp)));
  }
  function volgende(na){
    const lijst = modus === "spel" ? spellenLijst() : actieveSpelers();
    const i = lijst.indexOf(na);
    return [...lijst.slice(i + 1), ...lijst.slice(0, i + 1)].find(k => !compleet(k));
  }

  function vulKeuze(voorkeur){
    gelezen = null;
    kiesVak.hidden = false;
    const lijst = modus === "spel" ? spellenLijst() : actieveSpelers();
    kiesLabel.textContent = modus === "spel" ? "Spel" : "Speler";
    kies.innerHTML = lijst.map(k => `<option>${esc(k)}</option>`).join("");
    kies.value = voorkeur && lijst.includes(voorkeur) ? voorkeur : (lijst.find(k => !compleet(k)) || lijst[0]);
    document.querySelectorAll("#inModus button").forEach(b => b.setAttribute("aria-pressed", b.dataset.modus === modus));
    document.getElementById("inUitleg").textContent = modus === "spel"
      ? "Neem de uitslag van één spel over uit LinkedIn. Tijden als 32 of 0:32; niet gespeeld? Laat leeg."
      : "Tijden als 32 of 0:32. Niet gespeeld? Laat het veld leeg.";
  }

  /* ===== screenshots ===== */

  function vulIk(){
    const lijst = actieveSpelers(), nu = ikKies.value || lees(SPELER_SLEUTEL);
    ikKies.innerHTML = `<option value="">kies…</option>` + lijst.map(p => `<option>${esc(p)}</option>`).join("");
    ikKies.value = lijst.includes(nu) ? nu : "";
  }
  ikKies.onchange = () => { if(ikKies.value) bewaar(SPELER_SLEUTEL, ikKies.value); };

  /* verkleinen tot hoogstens 1600 px: tekst blijft leesbaar en het versturen gaat snel */
  function verklein(bestand){
    return new Promise((ok, mis) => {
      const url = URL.createObjectURL(bestand), img = new Image();
      img.onload = () => {
        const f = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok({ mime:"image/jpeg", data:c.toDataURL("image/jpeg", 0.85).split(",")[1] });
      };
      img.onerror = () => { URL.revokeObjectURL(url); mis(new Error(`${bestand.name} is geen afbeelding`)); };
      img.src = url;
    });
  }

  /* de gelezen tijden als formulier, per spel alle actieve spelers; wat niet op de screenshot staat, blijft zoals het was */
  function toonGelezen(){
    origineel = {};
    const volgorde = [...new Set([...(CFG.SPELLEN || []), ...alleSpellen])];
    const perSpel = new Map();
    for(const u of gelezen) if(u.spel) perSpel.set(u.spel, u); // een latere screenshot van hetzelfde spel wint
    const spellen = [...perSpel.keys()].sort((a, b) => volgorde.indexOf(a) - volgorde.indexOf(b));
    let i = 0;
    velden.innerHTML = spellen.map(spel => {
      const u = perSpel.get(spel), vanScreenshot = new Map(u.regels.filter(r => r.speler).map(r => [r.speler, r]));
      const onbekend = u.regels.filter(r => !r.speler);
      const telt = spelTeltOp(spel, kiesDatum.value);
      const rijen = actieveSpelers().map(p => {
        const oud = tijdVan.get(sleutel(p, spel)), r = vanScreenshot.get(p);
        if(oud !== undefined) origineel[p + "|" + spel] = oud;
        const t = r ? r.tijd : oud;
        const extra = r ? (r.naam !== p && !/^(you|jij)$/i.test(r.naam) ? esc(r.naam) : "") + (oud !== undefined && oud !== r.tijd ? ` · stond op ${fmt(oud)}` : "")
                        : (oud !== undefined ? "niet op screenshot, staat al" : "niet op screenshot");
        return `<label class="in-tijd" for="in-${i}"><span class="bib">${spelers.indexOf(p) + 1 || "–"}</span><span>${esc(p)}${extra ? `<small>${extra}</small>` : ""}</span>
          <input id="in-${i++}" data-speler="${esc(p)}" data-spel="${esc(spel)}" inputmode="numeric" autocomplete="off" placeholder="–" value="${t !== undefined ? fmt(t) : ""}"></label>`;
      }).join("");
      const waarschuw = [
        u.tabblad === "Yesterday" ? "Deze screenshot staat op <b>Yesterday</b>. Klopt de datum?" : "",
        !telt ? `${esc(spel)} telt op deze datum nog niet mee.` : "",
        onbekend.length ? "Niet herkend: " + onbekend.map(r => `${esc(r.naam)} ${fmt(r.tijd)}`).join(", ") + ". Vul zelf in bij de goede speler." : ""
      ].filter(Boolean).map(t => `<p class="toel let-op">${t}</p>`).join("");
      return `<div class="in-groep"><h3>${truiSvg(truiVoor(spel).kleur, 20)}${esc(spel)}</h3>${waarschuw}<div class="in-tijden">${rijen}</div></div>`;
    }).join("");
    const n = spellen.reduce((som, sp) => som + perSpel.get(sp).regels.filter(r => r.speler).length, 0);
    const mislukt = gelezen.filter(u => !u.spel).length;
    toon(spellen.length
      ? `${n} ${n === 1 ? "tijd" : "tijden"} gelezen uit ${spellen.length} ${spellen.length === 1 ? "spel" : "spellen"}.${mislukt ? ` ${mislukt} screenshot${mislukt === 1 ? "" : "s"} niet herkend.` : ""} Kijk ze na en druk op Opslaan.`
      : "Op deze screenshots herkende Gemini geen leaderboard.", spellen.length ? "goed" : "fout");
  }

  function zetGelezen(uitslagen){
    gelezen = uitslagen;
    kiesVak.hidden = true;
    document.querySelectorAll("#inModus button").forEach(b => b.setAttribute("aria-pressed", "false"));
    document.getElementById("inUitleg").textContent = "Gelezen uit je screenshots. Gemini kan zich vergissen: kijk de tijden na voor je opslaat.";
    toonGelezen();
  }

  foto.onchange = async () => {
    const bestanden = [...foto.files];
    foto.value = "";
    if(!bestanden.length) return;
    if(bestanden.length > 8) return toon("Maximaal 8 screenshots tegelijk.", "fout");
    if(!ikKies.value){ ikKies.focus(); return toon("Kies eerst wie jij bent: zo weet Gemini wie \u201cYou\u201d is.", "fout"); }
    const code = codeRij.hidden ? lees(CODE_SLEUTEL) : codeVeld.value.trim();
    if(!code){ codeRij.hidden = false; codeVeld.focus(); return toon("Vul eerst de groepscode in.", "fout"); }

    fotoKnop.classList.add("bezig");
    toon(`${bestanden.length === 1 ? "Screenshot" : bestanden.length + " screenshots"} uitlezen…`);
    let antwoord;
    try{
      const afbeeldingen = await Promise.all(bestanden.map(verklein));
      const r = await fetch(CFG.APPS_SCRIPT_URL, {
        method:"POST",
        headers:{ "Content-Type":"text/plain;charset=utf-8" },
        body:JSON.stringify({ code, soort:"screenshots", ik:ikKies.value, afbeeldingen })
      });
      antwoord = await r.json();
    }catch(err){
      console.error(err);
      antwoord = { ok:false, fout:err.message && /afbeelding/.test(err.message) ? err.message : "Geen verbinding met de Google Sheet. Probeer het opnieuw." };
    }
    fotoKnop.classList.remove("bezig");
    if(!antwoord.ok){
      if(antwoord.code === "groepscode"){ bewaar(CODE_SLEUTEL, ""); codeVeld.value = ""; codeRij.hidden = false; codeVeld.focus(); }
      return toon(antwoord.fout || "Uitlezen is mislukt.", "fout");
    }
    bewaar(CODE_SLEUTEL, code);
    codeRij.hidden = true;
    zetGelezen(antwoord.uitslagen || []);
    (velden.querySelector("input") || opslaan).focus();
  };

  /* na middernacht is "vandaag" op LinkedIn vaak nog de dag ervoor */
  const gisteren = () => { const d = new Date(); d.setDate(d.getDate() - 1); return isoDatum(d); };
  const checkNacht = () => { nacht.hidden = !(new Date().getHours() < 6 && kiesDatum.value === vandaag()); };
  document.getElementById("inGisteren").onclick = () => { kiesDatum.value = gisteren(); kiesDatum.onchange(); };

  document.querySelectorAll("#inModus button").forEach(b => b.onclick = () => {
    modus = b.dataset.modus; bewaar(MODUS_SLEUTEL, modus);
    vulKeuze(); vulVelden();
  });

  knop.onclick = () => {
    kiesDatum.max = vandaag();
    if(!kiesDatum.value || kiesDatum.value > kiesDatum.max) kiesDatum.value = vandaag();
    codeRij.hidden = !!lees(CODE_SLEUTEL);
    vulIk();
    checkNacht();
    if(gelezen){ toonGelezen(); dlg.showModal(); return; }
    vulKeuze(kies.value);
    vulVelden();
    dlg.showModal();
    (velden.querySelector("input") || kies).focus();
  };
  document.getElementById("inSluit").onclick = () => dlg.close();
  dlg.addEventListener("click", e => { if(e.target === dlg) dlg.close(); });
  kies.onchange = vulVelden;
  kiesDatum.onchange = () => { checkNacht(); if(gelezen) return toonGelezen(); vulKeuze(kies.value); vulVelden(); };

  form.onsubmit = async e => {
    e.preventDefault();
    const datum = kiesDatum.value, keuze = gelezen ? "Screenshots" : kies.value;
    if(!datum || datum > vandaag()) return toon("Kies een datum van vandaag of eerder.", "fout");

    const scores = [];
    for(const inp of velden.querySelectorAll("input")){
      const { speler, spel } = inp.dataset, t = leesTijd(inp.value), oud = origineel[speler + "|" + spel];
      inp.removeAttribute("aria-invalid");
      if(Number.isNaN(t) || (t !== null && (t < 1 || t > 3600))){
        inp.setAttribute("aria-invalid", "true");
        inp.focus();
        return toon(`${gelezen ? `${spel}, ${speler}` : modus === "spel" ? speler : spel}: vul een tijd in als 32 of 0:32 (maximaal 60:00).`, "fout");
      }
      if(t === null && oud !== undefined) scores.push({ speler, spel, tijd:null });
      else if(t !== null && t !== oud) scores.push({ speler, spel, tijd:t });
    }
    if(!scores.length) return toon(Object.keys(origineel).length ? "Er is niets veranderd." : "Vul minstens één tijd in.", "fout");

    const code = codeRij.hidden ? lees(CODE_SLEUTEL) : codeVeld.value.trim();
    if(!code){ codeRij.hidden = false; codeVeld.focus(); return toon("Vul de groepscode in.", "fout"); }

    opslaan.disabled = true;
    toon("Opslaan…");
    let antwoord;
    try{
      const r = await fetch(CFG.APPS_SCRIPT_URL, {
        method:"POST",
        headers:{ "Content-Type":"text/plain;charset=utf-8" }, // text/plain voorkomt een CORS-preflight
        body:JSON.stringify({ code, datum, scores })
      });
      antwoord = await r.json();
    }catch(err){
      console.error(err);
      antwoord = { ok:false, fout:"Geen verbinding met de Google Sheet. Probeer het opnieuw." };
    }
    opslaan.disabled = false;

    if(!antwoord.ok){
      if(antwoord.code === "groepscode"){ bewaar(CODE_SLEUTEL, ""); codeVeld.value = ""; codeRij.hidden = false; codeVeld.focus(); }
      return toon(antwoord.fout || "Opslaan is mislukt.", "fout");
    }
    bewaar(CODE_SLEUTEL, code);
    codeRij.hidden = true;
    const delen = [];
    if(antwoord.opgeslagen) delen.push(`${antwoord.opgeslagen} ${antwoord.opgeslagen === 1 ? "tijd" : "tijden"} opgeslagen`);
    if(antwoord.gewist) delen.push(`${antwoord.gewist} gewist`);
    const klaar = `${keuze}: ${delen.join(", ")}.`;

    toon(klaar + " Dashboard bijwerken…", "goed");
    await laad();
    if(gelezen){
      vulKeuze();
      vulVelden();
      return toon(`${klaar} Alles staat erin.`, "goed");
    }
    const nu = volgende(keuze);
    vulKeuze(nu || keuze);
    vulVelden();
    toon(nu ? `${klaar} Nu ${nu}?` : `${klaar} Alles is ingevuld voor deze dag.`, "goed");
    (velden.querySelector("input") || kies).focus();
  };
})();
