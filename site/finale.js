/* De eindshow van de Tour (finale.html). Haalt zelf de scores op, blijft tot de starttijd uit config.js op de
   aftelklok staan en speelt dan scène voor scène de laatste etappe na. ?proef = generale repetitie met een
   verzonnen uitslag. Verder: knop, spatie of pijl rechts. Terug: pijl links. */
(() => {
  const CFG = window.TOUR_CONFIG, SHOW = CFG.EINDSHOW, L = window.FinaleLogica, A = window.Geluid, PR = window.Parijs, HUID = ["#F0C09A", "#D9A07A", "#E3AE88", "#F4CBA6"];
  const START = Date.parse(SHOW.start), SLOT = SHOW.datum, MAAND = SLOT.slice(0, 7), [M, C] = SHOW.duel;
  const PROEF = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("proef"), RUSTIG = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const KL = ["#3987e5","#d95926","#199e70","#c98500","#d55181","#9085e9","#e66767","#4fa83d"];
  const TR = { Wend:["#2563C9","Blauwe trui"], Zip:["#1E8A4C","Groene trui"], Patches:["#F07A1A","Oranje trui"], Tango:["#FFFFFF","Witte trui"], Queens:["#FFFFFF","Bolletjestrui"], Geel:["#FFD300","Gele trui"] };
  const BIJ = { Matta:"David", Bouw:"High variance", Corne:"Goliath", Jari:"De baas in de bolletjes", Giyo:"Het trainingsbeest", Cas:"De nieuwkomer" };
  const $ = s => document.querySelector(s), laag = $("#laag"), toneel = $("#toneel"), cv = $("#doek"), c = cv.getContext("2d");
  const esc = s => String(s).replace(/[&<>"]/g, x => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[x]));
  const mm = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`, sec = n => `${n} seconde${n === 1 ? "" : "n"}`, namen = a => a.length < 2 ? a[0] : a.slice(0, -1).join(", ") + " en " + a.at(-1);
  const klem = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), zacht = x => { x = klem(x); return x * x * (3 - 2 * x); };
  let P = CFG.SPELERS.slice(), rijen = [], D = null, scenes = [], nr = -1, t0 = 0, W = 0, H = 0, vonk = [], rook = [], keer = 0, ooit = {}, vorige = 0, scherp = 1, traag = [];
  let paar4 = null; const P0 = () => P;
  const kl = p => KL[P.indexOf(p) % KL.length], bib = p => P.indexOf(p) + 1;

  /* ===== foto's: op dit apparaat gekozen, of voor iedereen via EINDSHOW.fotos in config.js ===== */
  const foto = {};
  function laadFoto(p, src, dan){ const i = new Image(); i.onload = () => { foto[p] = i; if(nr < 0) wacht(); }; i.onerror = () => dan && dan(); i.src = src; }
  const sleutel = p => "tdl-finale-foto-" + p;
  P.forEach(p => { let s = null; try{ s = localStorage.getItem(sleutel(p)); }catch(e){} s ||= window.FOTOS?.[p] || CFG.EINDSHOW.fotos?.[p]; if(s) laadFoto(p, s); });
  function kiesFoto(p, bestand){
    if(!bestand) return; const u = URL.createObjectURL(bestand), i = new Image();
    i.onload = () => { const k = document.createElement("canvas"), n = Math.min(i.width, i.height); k.width = k.height = 640; k.getContext("2d").drawImage(i, (i.width - n) / 2, Math.max(0, (i.height - n) / 3), n, n, 0, 0, 640, 640); URL.revokeObjectURL(u);
      const s = k.toDataURL("image/jpeg", .86); try{ localStorage.setItem(sleutel(p), s); }catch(e){} laadFoto(p, s); };
    i.src = u;
  }
  const portret = (p, x = "") => `<div class="foto ${x}" style="--q:${kl(p)};${foto[p] ? `background-image:url('${foto[p].src}')` : ""}">${foto[p] ? "" : esc(p[0])}</div>`;

  /* ===== data ===== */
  async function haal(){
    const r = await fetch(CFG.APPS_SCRIPT_URL + "?action=scores", { cache:"no-store" }), j = await r.json();
    if(!j.ok) throw new Error(j.fout || "geen scores");
    const s = (j.spelers || []).filter(x => x.Actief).map(x => x.Naam); if(s.length) P = s;
    rijen = j.scores.map(x => ({ datum:x.Datum, speler:x.Speler, spel:x.Spel, tijd:x.Tijd }));
  }
  const binnen = () => L.SPELLEN.map(g => [g, P.filter(p => rijen.some(r => r.datum === SLOT && r.spel === g && r.speler === p && r.tijd > 0)).length]);
  const compleet = () => binnen().every(b => b[1] === P.length);
  /* proefrit: per spel de tijden van een willekeurige eerdere decemberdag, en nooit de echte uitslag */
  function proefRijen(){
    const eerder = rijen.filter(r => r.datum < SLOT), dagen = [...new Set(eerder.filter(r => r.datum.slice(0, 7) === MAAND).map(r => r.datum))].filter(d => [3,4].includes(new Date(d + "T12:00:00").getDay()));
    return eerder.concat(L.SPELLEN.flatMap(g => { const d = dagen[Math.floor(Math.random() * dagen.length)]; return eerder.filter(r => r.datum === d && r.spel === g).map(r => ({ ...r, datum:SLOT })); }));
  }
  function bereken(bron){
    const dagen = L.bouw(bron, P, MAAND, SLOT, CFG.STRAFSECONDEN ?? 10), laatste = dagen.at(-1), voor = dagen.slice(0, -1);
    if(!laatste || laatste.datum !== SLOT) throw new Error("er zijn nog geen tijden voor de laatste etappe");
    const zeges = L.ritzeges(dagen, P), basis = L.optellen(voor, P), eind = L.optellen(dagen, P), vier = L.rang(basis, L.ritzeges(voor, P), P).slice(3).map(r => r.p); paar4 = vier.length > 1 ? vier.slice(0, 2) : null; const orde = L.volgorde(basis, laatste.spellen, zeges, M, C, paar4);
    const na = [basis]; orde.forEach(g => { const t = { ...na.at(-1) }; P.forEach(p => t[p] += g.eff[p]); na.push(t); });
    const trui = {}; L.SPELLEN.forEach(g => { const t = L.optellen(dagen, P, g); trui[g] = P.map(p => ({ p, t:t[p] })).sort((a, b) => a.t - b.t); });
    const strijd = Object.fromEntries(orde.map(g => [g.spel, L.truiStrijd(voor, P, g.spel)]));
    const truiVoor = {}; L.SPELLEN.forEach(g => { const t = L.optellen(voor, P, g), m = Math.min(...Object.values(t)); truiVoor[g] = P.filter(p => t[p] === m); });
    /* half: na rit 1 van het laatste spel, Matta en Corne moeten dan nog */
    const half = { ...na.at(-2) }; P.forEach(p => { if(p !== M && p !== C) half[p] += orde.at(-1).eff[p]; });
    return { half, vier, truiVoor, strijd, dagen, laatste, voor, zeges, zegesVoor:L.ritzeges(voor, P), basis, eind, orde, na, trui, rang:L.rang(eind, zeges, P), dag:P.map(p => ({ p, t:laatste.totaal[p] })).sort((a, b) => a.t - b.t) };
  }
  const best = l => l.filter(x => x.t === l[0].t).map(x => x.p);
  const kop = tot => L.leider(tot, D.zeges, M, C);
  const gatZin = tot => { const g = L.voorsprong(tot, M, C); return g ? `${g > 0 ? M : C} heeft ${sec(Math.abs(g))} voorsprong` : `${M} en ${C} staan exact gelijk`; };

  /* ===== effecten ===== */
  const eens = (k, f) => { if(!ooit[k]){ ooit[k] = 1; f(); } };
  const klas = (el, k) => { el.classList.remove(k); void el.offsetWidth; el.classList.add(k); };
  const schud = () => RUSTIG || klas(toneel, "schud"), flits = () => RUSTIG || klas($("#flits"), "aan");
  const KLEUR = ["#FFD300","#5AA2F0","#F0525A","#F2F3F5","#3FBF7F","#F07A1A","#B39DDB"];
  function confetti(n = 160){ if(RUSTIG) n = 30; for(let i = 0; i < n; i++) vonk.push({ s:1, x:Math.random() * W, y:-Math.random() * H * .7, vx:(Math.random() - .5) * 60, vy:110 + Math.random() * 190, r:4 + Math.random() * 7, k:KLEUR[i % 7], l:9, h:Math.random() * 6 }); }
  function vuurwerk(x = W * (.1 + Math.random() * .8), y = H * (.1 + Math.random() * .35)){ const k = KLEUR[Math.floor(Math.random() * 7)], n = RUSTIG ? 12 : 70; for(let i = 0; i < n; i++){ const a = i / n * 6.283, v = (110 + Math.random() * 190) * Math.max(.7, W / 1100); vonk.push({ s:2, x, y, vx:Math.cos(a) * v, vy:Math.sin(a) * v, r:2 + Math.random() * 2.4, k, l:1.7 }); } A.knal(); }
  function pluim(n){ for(let i = 0; i < n; i++) rook.push({ x:W * (.12 + .76 * Math.random()), y:H * .95, vx:(Math.random() - .5) * 70, vy:-60 - Math.random() * 110, r:24, l:0, m:3 + Math.random() * 2, k:i % 3 ? "230,232,235" : "255,211,0" }); }
  function effecten(dt){
    vonk = vonk.filter(v => (v.l -= dt) > 0 && v.y < H + 30); if(vonk.length > 1600) vonk.splice(0, vonk.length - 1600);
    vonk.forEach(v => { v.x += v.vx * dt; v.y += v.vy * dt; c.fillStyle = v.k; if(v.s === 1){ v.h += dt * 6; c.save(); c.translate(v.x, v.y); c.rotate(v.h); c.fillRect(-v.r / 2, -v.r * .3 * Math.abs(Math.cos(v.h)) - 1, v.r, v.r * .6); c.restore(); } else { v.vy += 90 * dt; v.vx *= .985; c.globalAlpha = klem(v.l); c.beginPath(); c.arc(v.x, v.y, v.r, 0, 7); c.fill(); c.globalAlpha = 1; } });
    rook = rook.filter(r => (r.l += dt) < r.m); if(rook.length > 260) rook.splice(0, rook.length - 260);
    rook.forEach(r => { r.x += r.vx * dt; r.y += r.vy * dt; r.r += 42 * dt; const g = c.createRadialGradient(r.x, r.y, 0, r.x, r.y, r.r); g.addColorStop(0, `rgba(${r.k},${.34 * (1 - r.l / r.m)})`); g.addColorStop(1, `rgba(${r.k},0)`); c.fillStyle = g; c.beginPath(); c.arc(r.x, r.y, r.r, 0, 7); c.fill(); });
  }
  function lasers(t){ if(RUSTIG) return; c.save(); c.globalCompositeOperation = "lighter"; for(let i = 0; i < 10; i++){ const a = -1.57 + Math.sin(t * .8 + i * 1.7) * .95, x = i % 2 ? W : 0; const g = c.createLinearGradient(x, H, x + Math.cos(a) * H * 1.5, H + Math.sin(a) * H * 1.5); g.addColorStop(0, KLEUR[i % 7] + "66"); g.addColorStop(1, KLEUR[i % 7] + "00"); c.strokeStyle = g; c.lineWidth = 9; c.beginPath(); c.moveTo(x, H); c.lineTo(x + Math.cos(a) * H * 1.5, H + Math.sin(a) * H * 1.5); c.stroke(); } c.restore(); }
  const donker = () => PR.nacht(c, W, H), sluier = a => { c.fillStyle = `rgba(8,12,44,${a})`; c.fillRect(0, 0, W, H); };
  function stralen(t, k = "255,211,0"){ c.save(); c.translate(W / 2, H * .5); c.rotate(RUSTIG ? 0 : t * .12); c.fillStyle = `rgba(${k},.11)`; for(let i = 0; i < 16; i++){ c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(0, 0); c.lineTo(W + H, -(W + H) * .085); c.lineTo(W + H, (W + H) * .085); c.fill(); } c.restore(); }
  /* t = 0: stilstaan. `vaart` 0..1 = snelheidsstrepen achter de renner. */
  function fiets(p, x, y, s, t, o = {}){
    if(x < -170 * s || x > W + 170 * s) return;
    window.Renner(c, x, y, s, { kleur:kl(p), trui:o.kleed ? TR[o.kleed][0] : o.geel ? "#FFD300" : kl(p), stip:o.kleed === "Queens", geel:o.geel, huid:HUID[bib(p) % 4], nr:bib(p), h:t * 7 + bib(p), w:t * 10, vaart:t && !RUSTIG ? o.vaart ?? 1 : 0, juich:o.juich, blok:o.blok, tekst:o.tekst || p.toUpperCase(), foto:o.bel === false ? null : foto[p] });
  }

  /* lijngrafiek: achterstand op de beste van `wie` per meetpunt, de beste bovenaan. pt = [{ x:0..1, v:{speler:tijd} }], u = hoe ver de lijn al is.
     De schaal is bovenin ruimer, zodat ook kleine verschillen te zien zijn. as = [[x, tekst, straks?]] */
  function grafiek({ pt, u, wie, titel, nul, as, vandaag }, [x0, y0, b, h]){
    const fs = klem(Math.min(b / 34, h / 11.5), 12, 23), L0 = x0 + fs * 3.8, R0 = x0 + b - fs * 7.4, T = y0 + fs * 2.4, B = y0 + h - fs * 1.9, X = n => L0 + (R0 - L0) * n;
    const min = pt.map(q => Math.min(...wie.map(p => q.v[p]))), diep = Math.max(...pt.map((q, n) => Math.max(...wie.map(p => q.v[p])) - min[n]), 1), Y = s => T + (B - T) * Math.sqrt(Math.max(0, s) / diep);
    const i = klem(Math.floor(u), 0, pt.length - 1), f = klem(u - i), z = pt[Math.min(i + 1, pt.length - 1)], tot = {}; wie.forEach(p => tot[p] = pt[i].v[p] + (z.v[p] - pt[i].v[p]) * f); const lo = Math.min(...Object.values(tot)), xu = X(pt[i].x + (z.x - pt[i].x) * f);
    c.save(); c.fillStyle = "rgba(11,12,16,.86)"; c.fillRect(x0, y0, b, h); c.textBaseline = "middle"; c.fillStyle = "#F4F5F7"; c.font = `800 ${fs * 1.08}px "Barlow Condensed",sans-serif`; c.fillText(titel, x0 + fs * .7, y0 + fs * 1.15);
    if(vandaag != null){ c.fillStyle = "rgba(255,211,0,.09)"; c.fillRect(X(vandaag), T - fs * .6, X(1) - X(vandaag), B - T + fs * .6); c.fillStyle = "#FFD300"; c.font = `600 ${fs * .8}px "Barlow Condensed",sans-serif`; c.textAlign = "right"; c.fillText("laatste etappe", X(1), y0 + fs * 1.15); }
    c.font = `600 ${fs * .86}px "Barlow Condensed",sans-serif`; c.lineWidth = 1; c.textAlign = "right"; let vy = -99;
    [0, 5, 30, 60, 120, 300, 600].filter(s => s < diep).forEach(s => { if(s && Y(s) - vy < fs * 1.15) return; vy = Y(s); c.strokeStyle = s ? "#2F3540" : "#FFD300"; c.beginPath(); c.moveTo(L0, vy); c.lineTo(R0, vy); c.stroke(); c.fillStyle = s ? "#A9B0BC" : "#FFD300"; c.fillText(s < 60 ? s ? s + " s" : nul : s / 60 + " min", L0 - 7, vy); });
    c.textAlign = "center"; as.forEach(([x, tx, straks]) => { c.fillStyle = straks ? "#69707C" : "#C3C8D1"; c.fillText(tx, X(x), B + fs); });
    c.lineJoin = "round"; c.lineCap = "round"; const orde = wie.slice().sort((p, q) => tot[q] - tot[p]);
    orde.forEach(p => { c.strokeStyle = kl(p); c.lineWidth = klem(fs / 5, 2.4, 4.4); c.beginPath(); for(let n = 0; n <= i; n++) c[n ? "lineTo" : "moveTo"](X(pt[n].x), Y(pt[n].v[p] - min[n])); c.lineTo(xu, Y(tot[p] - lo)); c.stroke(); });
    /* namen aan het eind, uit elkaar geschoven zodat ze elkaar niet raken */
    const rij = wie.map(p => ({ p, d:tot[p] - lo, y:Y(tot[p] - lo) })).sort((q, r) => q.d - r.d), st = fs * 1.14; rij.forEach((q, n) => q.l = Math.max(q.y, n ? rij[n - 1].l + st : 0)); for(let n = rij.length - 1, g = B + fs * .3; n >= 0; n--){ rij[n].l = Math.min(rij[n].l, g); g = rij[n].l - st; }
    c.textAlign = "left"; rij.forEach(q => { c.fillStyle = kl(q.p); c.beginPath(); c.arc(xu, q.y, fs * .3, 0, 7); c.fill(); const tx = xu + fs * 1.1; c.strokeStyle = kl(q.p); c.lineWidth = 1.2; c.beginPath(); c.moveTo(xu + 5, q.y); c.lineTo(tx - 4, q.l); c.stroke(); c.font = `800 ${fs}px "Barlow Condensed",sans-serif`; const s = Math.round(q.d), tk = `${q.p} ${s ? "+" + (s < 100 ? s + " s" : mm(s)) : nul}`; c.fillStyle = "rgba(11,12,16,.8)"; c.fillRect(tx - 2, q.l - fs * .55, c.measureText(tk).width + 4, fs * 1.1); c.fillStyle = "#F4F5F7"; c.fillText(tk, tx, q.l); });
    c.restore();
  }
  /* de hele maand plus de spellen van vandaag tot en met spel k */
  const LINKS = .36;
  function lijnPunten(k, n = D.voor.length){ const a = Object.fromEntries(P.map(p => [p, 0])), pt = D.voor.map(d => { P.forEach(p => a[p] += d.totaal[p]); return { x:0, v:{ ...a } }; }).slice(-n); pt.forEach((q, i) => q.x = LINKS * i / Math.max(1, pt.length - 1)); for(let i = 1; i <= k + 1; i++) pt.push({ x:LINKS + (1 - LINKS) * i / D.orde.length, v:D.na[i] }); return pt; }
  const lijnAs = (k, n) => [...(n ? [[0, Number(D.voor.at(-n).datum.slice(8)) + " dec"]] : [[0, "1 dec"], [LINKS / 2, "15"]]), ...D.orde.map((g, i) => [LINKS + (1 - LINKS) * (i + 1) / D.orde.length, i <= k ? g.spel : "?", i > k])];
  /* de strijd om plek vier in één zin */
  function vierZin(tot){ const r = L.rang(tot, D.zeges, P).filter(x => D.vier.includes(x.p)), d = r[1].t - r[0].t; return `<b style="color:${kl(r[0].p)}">${esc(r[0].p)}</b> ${d ? sec(d) + " voor op" : "op ritzeges voor"} <b style="color:${kl(r[1].p)}">${esc(r[1].p)}</b>`; }

  /* ===== tv-balk linksboven: de top 3 van het (virtuele) klassement, zoals bij een uitzending ===== */
  const tijd = s => s < 60 ? `${s}''` : `${Math.floor(s / 60)}'${String(s % 60).padStart(2, "0")}''`;
  const VLAG = `<svg viewBox="0 0 24 24"><path d="M6 3v18M6 4h13v10H6" fill="none" stroke="#0B0C10" stroke-width="2"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${6 + (i % 3) * 4.4 + (i > 2 ? 2.2 : 0)}" y="${i > 2 ? 9 : 4}" width="2.2" height="5" fill="#0B0C10"/>`).join("")}</svg>`, PIJL = `<svg viewBox="0 0 24 24"><path d="M3 12h18M7 7.5 2.6 12 7 16.5M17 7.5l4.4 4.5-4.4 4.5" fill="none" stroke="#0B0C10" stroke-width="2.4"/></svg>`;
  let tvOud = "";
  /* half: het laatste spel is nog niet door iedereen gereden, dus het verschil met de kop zegt dan niets.
     gespeeld: hoeveel spellen van vandaag al beslist zijn. Een trui wisselt in de balk dus nooit te vroeg.
     binnen(p): is die renner al over de streep? Tikt een verschil op dit moment, dan licht het op. Vanaf plek vier telt het verschil met plek vier. */
  function tv(tot, zeges, waarde, { gespeeld = -1, binnen = null, half = false } = {}){
    const r = L.rang(tot, zeges, P), van = {}; if(D && gespeeld >= 0) D.orde.forEach((g, i) => (i < gespeeld ? best(D.trui[g.spel]) : D.truiVoor[g.spel]).forEach(p => (van[p] ||= []).push(g.spel)));
    const tikt = i => { const q = binnen && [r[i < 3 ? 0 : 3], r[i < 3 ? 1 : 4]]; return q && q[1] && (i < 2 || i === 3 || i === 4) && binnen(q[0].p) !== binnen(q[1].p); };
    const s = r.map((x, i) => `<div class="tvb ${tikt(i) ? "loopt" : ""} ${i === 3 ? "eerste4" : ""}"><i>${i ? i === 3 ? "<b>4</b>" : PIJL : VLAG}</i><p><small>${x.pos} ${esc(x.p)}</small><b>${i > 3 ? `${tijd(x.t - r[3].t)}<em>${i === 4 ? " op plek 4" : " op 4"}</em>` : half && i > 1 ? i === 2 ? "derde" : "vierde" : i ? tijd(x.t - r[0].t) : esc(waarde)}</b></p><span>${[...(x.pos === 1 ? ["Geel"] : []), ...(van[x.p] || [])].slice(0, 3).map(shirt).join("")}</span></div>`).join("");
    if(s !== tvOud){ tvOud = s; $("#tv").hidden = false; $("#tv").innerHTML = `<div class="tvl"><span>Tour<br><em>de</em><br>LinkedIn</span></div>${s}`; }
  }
  const ronden = n => n ? `Nog ${n} ${n === 1 ? "ronde" : "ronden"}` : "Finish";

  /* ===== scènes ===== */
  function maakScenes(){
    const s = [], gat0 = L.voorsprong(D.basis, M, C);
    s.push({ duur:10.5, zet(){ laag.innerHTML = `<div class="mid"><div id="tel"></div></div>`; A.zaal(.12); A.hymne(); A.zeg(["open1", "open2"]); },
      teken(t){ donker(); stralen(t); const st = [[D.dagen.length, "etappes"], [D.dagen.reduce((a, d) => a + d.spellen.length, 0), "puzzels"], [P.length, "renners"], [1, "gele trui"]], i = t < 2.4 ? 0 : t < 4.8 ? 1 : t < 7.6 ? 2 : 3; eens("t" + i, () => { $("#tel").innerHTML = `<p class="reus in ${i === 3 ? "geel" : ""}">${st[i][0]}<br>${st[i][1]}</p>`; A.boem(); schud(); if(i === 3){ flits(); confetti(120); A.juich(); A.zeg("open3", 2); } }); } });
    /* de maand in twaalf tellen */
    const cum = []; D.voor.reduce((a, d) => { const n = {}; P.forEach(p => n[p] = a[p] + d.totaal[p]); cum.push(n); return n; }, Object.fromEntries(P.map(p => [p, 0])));
    const PT = cum.map((v, i) => ({ x:i / Math.max(1, cum.length - 1), v }));
    let stand30 = null;
    s.push({ duur:15, balk(){ if(stand30) tv(Object.fromEntries(P.map(p => [p, Math.round(stand30[0][p])])), D.zegesVoor, `Etappe ${stand30[1] + 1}`); }, zet(){ stand30 = null; laag.innerHTML = `<div class="maand"><h2 class="kop">De maand in vijftien tellen</h2><p class="zin" id="md"></p></div>`; A.zaal(.45); A.helikopter(.25); },
      teken(t){ eens("c1", () => A.zeg("maand1")); if(t > 5.6) eens("c2", () => A.zeg("maand2")); if(t > 10.4) eens("c3", () => { A.zeg("maand3"); A.juich(.6); }); if(t > 3) eens("mo", () => A.motor());
        const u = klem((t - 1) / 12.5) * (cum.length - 1), i = Math.floor(u), f = zacht(u - i), a = cum[i], b = cum[Math.min(i + 1, cum.length - 1)], tot = {}; P.forEach(p => tot[p] = a[p] + (b[p] - a[p]) * f); const min = Math.min(...Object.values(tot)), smal = W < 640, hz = H * (smal ? .58 : .62); PR.land(c, W, H, t * 420, hz, t);
        const gy = $("#tv").getBoundingClientRect().bottom + (smal ? 66 : 12); grafiek({ pt:PT, u:i + f, wie:P, titel:"Achterstand op de gele trui", nul:"geel", as:[0, 9, 19, cum.length - 1].filter(n => n < cum.length).map(n => [n / (cum.length - 1), Number(D.voor[n].datum.slice(8)) + (n ? "" : " dec")]) }, smal ? [W * .04, gy, W * .92, hz - 34 - gy] : [W * .4, gy, W * .57, hz - 34 - gy]); stand30 = [tot, i];
        P.slice().sort((x, y) => tot[y] - tot[x]).forEach(p => fiets(p, W * .86 - Math.sqrt((tot[p] - min) / 800) * W * .74, hz + (H - (smal ? 80 : 26) - hz) * (.3 + .7 * (bib(p) / P.length)), klem(W / 1150, .55, 1.2), t * 1.6, { geel:tot[p] === min, bel:"achter" }));
        eens("d" + i, () => { const l = P.slice().sort((x, y) => a[x] - a[y]); $("#md").innerHTML = `${Number(D.voor[i].datum.slice(8))} december<br><b class="geel">${esc(l[0])} in het geel</b><br>${esc(l[1])} op ${sec(a[l[1]] - a[l[0]])}`; }); } });
    /* opkomst */
    const op = L.rang(D.basis, D.zegesVoor, P).map(r => r.p).reverse(), van = [0]; op.forEach(p => van.push(van.at(-1) + Math.max(3, (A.len("op_" + p) || 3) + .35)));
    s.push({ duur:van.at(-1), zet(){ laag.innerHTML = `<div class="mid" style="justify-content:flex-start;padding-top:5vh"><div id="ok"></div></div>`; A.zaal(.3); A.helikopter(.25); },
      teken(t){ const i = klem(van.findLastIndex(x => t >= x), 0, op.length - 1), p = op[i], hz = H * .7, u = (t - van[i]) / (van[i + 1] - van[i]); PR.land(c, W, H, t * 160, hz, t);
        eens("o" + i, () => { $("#ok").innerHTML = `${foto[p] ? `<div class="in">${portret(p, "op")}</div>` : ""}<p class="reus in" style="color:${kl(p)}">${esc(p)}</p><p class="zin op" style="margin-inline:auto">${BIJ[p] ? `<b class="geel">${esc(BIJ[p])}</b> · ` : ""}${op.length - i}e, ${D.zegesVoor[p]} ${D.zegesVoor[p] === 1 ? "ritzege" : "ritzeges"}</p>`; A.stil(.05); A.zeg("op_" + p, 2); if(i % 2) A.koebellen(); else A.toeter(); if(i > 3) A.koor(p); });
        fiets(p, W * (-.15 + (i === op.length - 1 ? .63 : 1.3) * (i === op.length - 1 ? zacht(u * 1.4) : .5 * u + .5 * zacht(u))), H * .9, klem(W / 620, 1.3, 2.2), t * 1.5, { bel:false, juich:i === op.length - 1 && u > .5, geel:i === op.length - 1 }); } });
    /* affiche */
    const wd = [M, C].map(p => L.optellen(D.voor, P, "Tango")[p]);
    s.push({ duur:11, zet(){ laag.innerHTML = `<div class="mid"><h2 class="kop op geel dg" style="animation-delay:1.6s">${esc(BIJ[M])} tegen ${esc(BIJ[C])}</h2><div class="vs"><div class="l">${portret(M)}<p class="kop" style="color:${kl(M)}">${esc(M)}</p></div><p class="reus in geel" style="animation-delay:1.3s;font-size:clamp(44px,10vw,150px)">vs</p><div class="r">${portret(C)}<p class="kop" style="color:${kl(C)}">${esc(C)}</p></div></div>
      <div class="tape op" style="animation-delay:2s"><b>${D.basis[M]} s</b><span>totaaltijd</span><b>${D.basis[C]} s</b><b>${D.zegesVoor[M]}</b><span>ritzeges</span><b>${D.zegesVoor[C]}</b><b>${wd[0]} s</b><span>op Tango</span><b>${wd[1]} s</b></div>
      <p class="zin op geel" style="animation-delay:2.6s">${gatZin(D.basis)}. Bij gelijke tijd tellen de ritzeges.</p></div>`; A.zaal(.25); A.helikopter(0); },
      teken(t){ donker(); stralen(t); if(t > .5) eens("a", () => { A.boem(); schud(); }); if(t > 1.05) eens("b", () => { A.boem(); schud(); }); if(t > 1.5) eens("c", () => { flits(); A.juich(); vuurwerk(W * .25); vuurwerk(W * .75); A.zeg(["vs1", "dg1", Math.abs(gat0) === 2 ? "vs2" : "vs2x", Math.abs(gat0) === 2 ? "vs3" : "strijd2"], 2); }); } });
    if(paar4) s.push(affiche4()); s.push(parijs()); const speelt = [];
    D.orde.forEach((g, k) => { if(k === D.orde.length - 1 && paar4) s.push(race(g, k, 1), vier()); s.push(race(g, k, k === D.orde.length - 1 ? 2 : 0)); speelt[s.length - 1] = k; const st = D.strijd[g.spel]; if(st && k < D.orde.length - 1) s.push(trui(g, st, k)); if(k < D.orde.length - 1) s.push(weg(g, k)); });
    const lg = D.orde.at(-1), ls = D.strijd[lg.spel];
    const eersteRace = s.findIndex((_, i) => speelt[i] === 0); s.push(winnaar(), ereronde(), weg(lg, D.orde.length - 1, true), ...(ls ? [trui(lg, ls, D.orde.length - 1)] : []), truien(), podium(), slot());
    let n = 0; s.forEach((x, i) => { if(speelt[i] != null) n = speelt[i] + 1; x.balk ||= (() => { const k = i < eersteRace ? 0 : n; return () => tv(D.na[k], D.zeges, ronden(D.orde.length - k), { gespeeld:k }); })(); });
    return s;
  }

  /* de tweede verhaallijn: wie wordt vierde? */
  function affiche4(){
    const r = L.rang(D.basis, D.zegesVoor, P).filter(x => D.vier.includes(x.p)), d = r[1].t - r[0].t;
    return { duur:11.5, zet(){ laag.innerHTML = `<div class="mid"><p class="zin op" style="margin:0">En dan die andere oorlog</p><h2 class="kop in">De strijd om plek 4</h2><div class="drie">${r.map((x, i) => `<div class="op" style="animation-delay:${.7 + i * .55}s">${portret(x.p)}<p class="kop" style="color:${kl(x.p)}">${esc(x.p)}</p><strong>${i ? "+" + (x.t - r[0].t < 100 ? sec(x.t - r[0].t) : mm(x.t - r[0].t)) : "nu vierde"}</strong><small>${D.zegesVoor[x.p]} ${D.zegesVoor[x.p] === 1 ? "ritzege" : "ritzeges"}</small></div>`).join("")}</div></div>`; A.zaal(.3); A.feest(.5); A.helikopter(0); A.zeg("vier1", 2); },
      teken(t){ donker(); stralen(t, "90,162,240"); r.forEach((x, i) => { if(t > .75 + i * .55) eens("v" + i, () => { A.boem(); schud(); A.juich(.6); }); }); if(t > 6.6) eens("z", () => A.zeg(d === 5 ? "vier5" : "vier2", 2)); } };
  }
  /* plek vier wordt als eerste vergeven, meteen na de eerste rit van het laatste spel */
  function vier(){
    const r = L.rang(D.eind, D.zeges, P).slice(3), w = r[0], n = r[1], d = n.t - w.t, WACHT = Math.max(6.5, A.len("vierwin") + .6), duo = [w.p, n.p].sort((x, y) => D.vier.indexOf(x) - D.vier.indexOf(y)); let licht = -1, wissel = 0;
    return { duur:WACHT + 4.5, balk(){ tv(D.half, D.zeges, ronden(1), { gespeeld:D.orde.length - 1, half:true }); }, zet(){ laag.innerHTML = `<div class="mid"><p class="zin op">De eerste beslissing van vanavond</p><h2 class="kop in geel">Plek 4 is voor</h2><div class="tegen keuze">${duo.map(p => `<div>${portret(p)}<b style="color:${kl(p)}">${esc(p)}</b></div>`).join("")}</div></div>`; licht = -1; wissel = 0; A.wild(0, .3); A.feest(0, .3); A.zaal(.05); A.roffel(WACHT - .2); A.zeg(["vierwin", "naam_" + w.p], 3); },
      teken(t){ PR.decor(c, W, H, 0, H * .84, t, .75, .5); sluier(.6); stralen(t, "90,162,240");
        /* het licht springt steeds sneller heen en weer tussen de twee, en gaat vlak voor de naam helemaal uit */
        if(t < WACHT){ if(t >= wissel){ wissel = t + (RUSTIG ? 1.2 : .75 - .57 * klem(t / WACHT)); licht = t > WACHT - .55 ? -1 : licht === 0 ? 1 : 0; document.querySelectorAll(".keuze > div").forEach((e, i) => e.classList.toggle("aan", i === licht)); A.hartslag(.6 + .6 * t / WACHT); } return; }
        eens("w", () => { laag.innerHTML = `<div class="mid"><div class="in">${portret(w.p)}</div><p class="reus in" style="color:${kl(w.p)};font-size:clamp(50px,11vw,170px)">${esc(w.p)}</p><p class="zin op" style="animation-delay:.6s">${d ? `${sec(d)} voor op ${esc(n.p)}` : `Precies gelijk met ${esc(n.p)}, maar meer ritzeges`}${r[2] ? `. ${esc(r[2].p)} volgt op ${mm(r[2].t - w.t)}` : ""}.</p></div>`; flits(); schud(); A.boem(); A.juich(); A.feest(1, .2); A.koor(w.p); confetti(180); vuurwerk(W * .25); vuurwerk(W * .75); }); } };
  }

  /* wat er per trui op het spel staat, bijv. "Giyo moet 17 seconden sneller zijn dan Jari" */
  const truiNaam = g => TR[g][1].toLowerCase(), truiEis = (g, st) => { const j = st.jagers[0]; return `${j.p} moet ${sec(j.gat + 1)} sneller zijn dan ${st.leider}`; };
  const n0 = (voor, n, max) => n <= max ? voor + n : voor + "veel";

  /* Parijs in zicht: de Arc komt dichterbij, straaljagers eroverheen */
  function parijs(){
    return { duur:15, zet(){ laag.innerHTML = `<p class="zin op">De laatste etappe</p><h2 class="reus in" id="pz" style="font-size:clamp(50px,12vw,190px)">Parijs</h2>`; A.zaal(.3); A.helikopter(.7); A.zeg("parijs1", 2); },
      teken(t){ const n = zacht(t / 12), hz = H * .52; PR.decor(c, W, H, t * 210, hz, t, -.25 + 1.15 * n, .56);
        if(t > 2.6) eens("a", () => { A.zeg("parijs2", 2); A.juich(); });
        if(t > 3.4) eens("b", () => { $("#pz").outerHTML = `<h2 class="kop in" id="pz">De Champs-Élysées<br>in zicht!</h2>`; A.boem(); schud(); });
        if(t > 6) eens("s", () => A.straaljagers()); if(t > 7) PR.jagers(c, W, H * .3, (t - 7) / 5, klem(W / 900, .55, 1.5));
        if(t > 7.6) eens("c", () => A.zeg("parijs3", 2)); if(t > 12.4) eens("d", () => { A.zeg("parijs4", 2); A.koebellen(); laag.insertAdjacentHTML("beforeend", `<p class="zin op geel plaat">Nog ${D.orde.length} ronden. Nog ${D.orde.length} puzzels. Eén gele trui.</p>`); });
        P.forEach((p, i) => fiets(p, W * (.16 + .13 * i) + Math.sin(t * .9 + i * 2) * W * .03, hz + (H - 84 - hz) * [.35, .8, .5, 1, .3, .7][i % 6], klem(W / 1000, .5, 1.2), t, { geel:p === kop(D.basis), bel:"achter" })); } };
  }

  /* één spel: de stopwatch loopt, iedereen finisht op zijn eigen tijd (het verloop komt uit FinaleLogica.verloop).
     In het laatste spel loopt er na de eerste finish een deadline voor de tweede van het duel. */
  function race(g, k, rit = 0){
    /* Het laatste spel gaat in twee ritten: 1 = iedereen behalve Matta en Corne, om plek vier. 2 = Matta en Corne, om het geel. */
    const iedereen = P0(), slotspel = rit === 2, om4 = rit === 1, N = D.orde.length, voor = slotspel && paar4 ? D.half : D.na[k];
    const P = om4 ? iedereen.filter(p => !SHOW.duel.includes(p)) : slotspel && paar4 ? iedereen.filter(p => SHOW.duel.includes(p)) : iedereen, T = g.eff, st = D.strijd[g.spel], geel = kop(voor), INTRO = rit ? 13 : st ? 7.5 : 5, [tk] = TR[g.spel], nabij = .3 + .6 * k / Math.max(1, N - 1);
    const nu4 = paar4 && L.rang(voor, D.zeges, iedereen).filter(x => D.vier.includes(x.p)).slice(0, 2).map(x => x.p), [M, C] = om4 ? nu4 : SHOW.duel, inzet = om4 ? "plek 4" : "het geel";
    const lijn = L.deadline(voor, D.zeges, T[M] <= T[C] ? C : M, T[M] <= T[C] ? M : C, Math.min(T[M], T[C])), R = L.verloop(T, P, [M, C], { zaad:SLOT + g.spel + (PROEF ? D.dag.map(x => x.t).join() : ""), aanloop:rit ? 16 : 13, grens:rit ? lijn : null });
    const { eerst, tweede, open, apart, winst, winnaars } = R, dl = lijn, gelijk = T[M] === T[C], l = L.leider(voor, D.zeges, M, C) || M, jager = l === M ? C : M, nodig = L.deadline(voor, D.zeges, l, jager, 1000) - 1000 + 1, UIT = Math.max(...Object.values(R.S)) + 1.6, foto2 = !open && (rit || Math.abs(T[M] - T[C]) <= 2), STOP = foto2 ? 2.7 : 0, knip = R.S[eerst] - R.samen, 
      /* tussen: in de eerdere spellen, als de een binnen is en de ander de leiding nog kan houden. Dan komt er ook een pauzescherm, maar geen rode klok. */
      tussen = !rit && !gelijk && lijn >= T[eerst], rest0 = lijn + 1 - T[eerst], roep = ["jacht_" + tweede, ...(A.heeft("n" + rest0) ? ["n" + rest0] : []), om4 ? "anders_vier" : rit ? "anders_geel" : "anders_leiding"],
      /* dicht: in de finale is de een binnen en kan de ander het al niet meer halen. Ook dan eerst het pauzeteken en de uitleg. */
      dicht = !!rit && !gelijk && !open, stop = !!rit && !gelijk,
      /* de finale neemt de tijd, ook als de ander een seconde later al binnen is: eerst alleen het grote pauzeteken, dan de uitleg stap voor stap, dan het startteken */
      TEKEN = stop ? 3.8 : 0, STAP = stop ? 1.9 : .7, PLAY = open && stop ? 1.3 : 0, praat = roep.reduce((a, x) => a + A.len(x), 0),
      KAART = dicht ? TEKEN + 3 * STAP : stop ? TEKEN + 2 * STAP + Math.max(8, praat + 1.5) + PLAY : tussen ? Math.max(6, praat + 1) : 0, duur = INTRO + UIT + STOP + KAART + 4;
    /* zit het duel vlak bij elkaar, dan staat het beeld stil voor de finishfoto, net voordat te zien is wie wint.
       Loopt er een deadline, dan staat de klok even stil: eerst groot in beeld wat er moet gebeuren, dan pas begint het tikken. */
    /* de klok blijft staan op de tijd van wie net binnen is, ook als de seconden daarna snel lopen */
    let na1 = .8; while(na1 > .05 && Math.floor(R.klok(R.S[eerst] + na1) + 1e-6) > T[eerst]) na1 -= .05; const kaartOp = R.S[eerst] + na1;
    const pauzes = [...(foto2 ? [[knip, STOP]] : []), ...(KAART ? [[kaartOp, KAART]] : [])];
    const tijdR = t => { let r = t - INTRO; for(const [o, d] of pauzes){ if(r <= o) return r; if(r < o + d) return o; r -= d; } return r; };
    /* wat de commentator bij een aankomst roept: de plek als die iets zegt, en anders gewoon een kreet */
    const aankomst = p => { const voor = P.filter(q => T[q] < T[p]).length, gelijk = P.some(q => q !== p && T[q] === T[p]); return (gelijk || rit ? "over_" : voor === 1 ? "tweede_" : voor === 2 ? "derde_" : voor === P.length - 1 ? "laatst_" : "over_") + p; };
    const lanen = [...P.filter(p => p !== M && p !== C), C, M], laan = (p, hz) => { const n = lanen.length, i = lanen.indexOf(p); return hz + (H - 74 - hz) * (n === 2 ? [.52, 1][i] : .22 + .78 * i / Math.max(1, n - 1)); }, gem = l => l.reduce((a, x) => a + x, 0) / l.length;
    const vroegst = Math.min(...P.map(p => T[p])), allen = Math.max(...P.map(p => R.S[p])); let koploper = null, sinds = 0, vtel = 0, vers = -9, stilte = 0, weg0 = 0, zoom = 0, live = "", genoemd = null, slag = 0, oogY = 0, rt = 0, tak = false, pols = 0, dgOp = false, v4Op = false, dim = 0;
    const chips = st ? [{ p:st.leider, gat:0 }, ...st.jagers] : [];
    /* klein naambordje bij wie er na de winnaar binnenkomt */
    let plaatN = 0; function plaat(p){ if($("#held .moet, #held .ff")) return; const n = ++plaatN, pos = P.filter(q => T[q] < T[p]).length + 1; $("#held").innerHTML = `<div class="klein in"><small>${pos}e in ${rit ? "deze rit" : esc(g.spel)}</small><b style="color:${kl(p)}">${esc(p)}</b><strong>${T[p]} s</strong></div>`; setTimeout(() => { if(n === plaatN && $("#held .klein")) $("#held").innerHTML = ""; }, 1900); }
    /* wie tweede binnenkomt stond hier altijd voor (of gelijk met meer ritzeges), anders was er geen tijd meer over */
    function pauze(){ const v = L.voorsprong(voor, tweede, eerst), telt = v + T[eerst] === dl, [ja, nee] = rit && !om4 ? [`${tweede} wint de Tour`, `${eerst} wint de Tour`] : om4 ? [`Plek 4 voor ${tweede}`, `Plek 4 voor ${eerst}`] : [`${tweede} houdt de leiding`, `${eerst} pakt de leiding`];
      const na = n => `style="animation-delay:${n * STAP}s"`, een = `<p class="stap op"><b style="color:${kl(eerst)}">${esc(eerst)}</b> is binnen in ${T[eerst]}. <b style="color:${kl(tweede)}">${esc(tweede)}</b> rijdt nog.</p>`;
      if(dicht) return `<div class="moet pauze">${een}<div class="wie in" ${na(1)}>${foto[tweede] ? portret(tweede, "op") : ""}<b class="naam" style="color:${kl(tweede)}">${esc(tweede)}</b></div><p class="nog in" ${na(1)}>${dl > 0 ? `moest op <strong>${dl}</strong> binnen zijn` : `stond <strong>te ver achter</strong>`}</p></div>`;
      return `<div class="moet pauze">${een}
        <p class="stap op" ${na(1)}>${esc(tweede)} begon ${v ? `met ${sec(v)} voorsprong${om4 ? " om plek 4" : ""}` : `gelijk, maar met meer ritzeges`}. Dus:</p>
        <div class="wie in" ${na(2)}>${foto[tweede] ? portret(tweede, "op") : ""}<b class="naam" style="color:${kl(tweede)}">${esc(tweede)}</b></div>
        <p class="nog in" ${na(2)}>heeft nog <strong>${sec(rest0)}</strong></p>
        <div class="ofof op" ${na(3.3)}><div class="ja"><small>Binnen op ${dl} of sneller</small>${esc(ja)}</div><div class="nee"><small>Binnen op ${dl + 1} of later</small>${esc(nee)}</div></div>
        ${telt ? `<p class="noot op" ${na(4)}>Op ${dl} staan ze precies gelijk. Dan wint ${esc(tweede)} op ritzeges.</p>` : ""}</div>`; }
    const teken = (soort, zin) => `<div class="moet teken"><svg class="in" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#F4F5F7"/><circle cx="50" cy="50" r="38" fill="none" stroke="#0B0C10" stroke-width="6"/>${soort === "pauze" ? `<path d="M35 32h11v36H35zM54 32h11v36H54z" fill="#0B0C10"/>` : `<path d="M41 31v38l30-19z" fill="#0B0C10"/>`}</svg><p class="op" style="animation-delay:.5s">${zin}</p></div>`;
    /* plek vier per seconde: wie nog rijdt, verliest elke seconde tijd op wie binnen is */
    let vierde = null; function regel4(nu, s){ if(!paar4) return; const e = $("#r4 span"), r = L.rang(nu, D.zeges, iedereen).filter(x => D.vier.includes(x.p)), [x, y] = r; if(!e) return;
      const xb = s >= T[x.p], yb = s >= T[y.p], loopt = xb !== yb; $("#r4").classList.toggle("loopt", loopt); let extra = "";
      if(om4 && loopt){ const [bi, bu] = xb ? [x.p, y.p] : [y.p, x.p], d4 = L.deadline(voor, D.zeges, bu, bi, T[bi]); extra = s <= d4 ? `, ${esc(bu)} moet uiterlijk op ${d4} binnen zijn` : ""; }
      e.innerHTML = `Plek 4: ${vierZin(nu)}${extra}${xb && yb && r[2] && s < T[r[2].p] ? `, ${esc(r[2].p)} rijdt nog` : ""}`;
      if(vierde && x.p !== vierde && s >= vroegst) { klas($("#r4"), "in"); if(xb && yb || loopt) A.oh(); } vierde = x.p; }
    return { duur, balk(t){ const r = tijdR(t); if(r < 0) return tv(voor, D.zeges, ronden(N - k), { gespeeld:k, half:slotspel && !!paar4 }); const s = Math.floor(R.klok(r) + 1e-6), nu = { ...voor }; P.forEach(p => nu[p] = voor[p] + Math.min(s, T[p]));
        const meter = Math.round((1 - Math.max(...P.map(p => R.plek(p, r)))) * 100) * 10; tv(nu, D.zeges, r >= allen ? ronden(N - k - (om4 ? 0 : 1)) : meter > 0 ? meter + " m" : "Finish", { gespeeld:r >= allen && !om4 ? k + 1 : k, half:om4 || (slotspel && !!paar4 && r < allen), binnen:s >= vroegst ? p => P.includes(p) ? s >= T[p] : slotspel : null }); },
      zet(){ vierde = null; plaatN++; koploper = null; sinds = 0; vtel = 0; vers = -9; stilte = 0; weg0 = 0; zoom = 0; live = ""; genoemd = null; slag = 0; oogY = 0; tak = false; pols = 0; dgOp = false; v4Op = false; dim = 0;
        laag.innerHTML = `<div class="mid" id="intro">${rit ? `<p class="zin op">${om4 ? `De laatste puzzel · ${esc(g.spel)} · rit 1 van 2` : `De laatste rit van het jaar · ${esc(g.spel)}`}</p><h2 class="kop in geel" style="animation-delay:.9s">${om4 ? "De strijd om plek 4" : `${esc(BIJ[M] || M)} tegen ${esc(BIJ[C] || C)}`}</h2><div class="tegen">${[M, C].map((p, i) => `<div class="op" style="animation-delay:${2.2 + i * .9}s">${portret(p, "op")}<b style="color:${kl(p)}">${esc(p)}</b></div>`).join("")}</div><p class="kop op" style="animation-delay:7.6s">${esc(`${jager} moet ${sec(nodig)} sneller zijn dan ${l}`)}</p>`
            : `<p class="zin op">${`Nog ${N - k} ronden · spel ${k + 1} van ${N}`}</p><h2 class="reus in" style="color:${({ Wend:"#8DBBFF", Zip:"#5FE08E", Patches:"#FF9A47" })[g.spel] || tk}">${esc(g.spel)}</h2><p class="zin op" style="animation-delay:.8s">${esc(gatZin(voor)) + (paar4 ? `<br>Plek 4: ${vierZin(voor)}` : "")}</p>`}
          ${st ? `<div class="inzet op" style="animation-delay:${rit ? 9 : 2.6}s">${shirt(g.spel)}<div><b>Ook op het spel: de ${truiNaam(g.spel)}</b><p>${chips.map(x => `<span style="--q:${kl(x.p)}">${esc(x.p)} ${x.gat ? "+" + x.gat : st.stand[x.p] + " s"}</span>`).join("")}</p><small>${esc(truiEis(g.spel, st))}</small></div></div>` : ""}</div>
          <div id="kopje" hidden class="renk"><div><h2 class="kop" style="color:${({ Wend:"#8DBBFF", Zip:"#5FE08E", Patches:"#FF9A47" })[g.spel] || tk}">${esc(g.spel)}${rit && paar4 ? ` <small>rit ${rit}</small>` : ""}</h2><p class="zin" id="rz" style="margin-top:4px">&nbsp;</p><div class="regels">${paar4 && !slotspel ? `<p class="tz" id="r4"><i>4</i><span>${vierZin(voor)}</span></p>` : ""}${st ? `<p class="tz" id="tz">${shirt(g.spel)}<span>${esc(truiEis(g.spel, st))}</span></p>` : ""}</div></div><div class="klokvak"><p class="klok" id="kl">0</p><small>seconden</small></div></div>
          <div id="vak" class="vakken" style="--n:${P.length}" hidden>${P.map(p => `<div id="v-${bib(p)}" class="${p === M || p === C ? "duo" : ""}" style="--q:${kl(p)}">${foto[p] ? portret(p, "mini") : ""}<span>${esc(p)}</span><b>0</b></div>`).join("")}</div><div id="held"></div><div id="uitslag"></div>`;
        A.boem(); A.demp(false); A.wild(rit ? 0 : .3); A.feest(rit ? 0 : .7, 1); A.helikopter(rit ? 0 : .1); A.zaal(rit ? .04 : .4);
        if(slotspel){ A.zeg([...(paar4 ? ["rit2"] : []), "slot1", "dg5", n0(`moet_${jager}_`, nodig, 15)], 2); } else if(om4) A.zeg(["rit1", "rit1b", n0(`moet_${jager}_`, nodig, 15)], 2); else { A.rondebel(3); A.zeg(["spel_" + g.spel, ...(st ? ["trui_nog"] : [])], 2); } },
      teken(t, dt){ const hz = H * (W < 640 ? .41 : .46);
        if(t < INTRO){ PR.decor(c, W, H, t * 60, H * .62, t, nabij, .5); sluier(rit ? .66 + .26 * klem(t / 1.2) : .62); if(rit){ const h = Math.floor(t / .95); eens("h" + h, () => A.hart()); if(t > INTRO - 3) eens("rf", () => { A.roffel(3); A.rondebel(7); }); } return; }
        const r = tijdR(t), stilstand = foto2 && t - INTRO > knip && t - INTRO < knip + STOP, T0 = R.klok(r), xF = W * .84;
        eens("start", () => { $("#intro").hidden = true; $("#kopje").hidden = $("#vak").hidden = false; $("#rz").innerHTML = "En ze zijn weg!"; A.toeter(); A.juich(rit ? 1 : .55); A.zeg(A.wissel("weg", 3), 2); A.zaal(.6); A.feest(1, .5); A.helikopter(.08); if(rit){ schud(); flits(); } });
        /* twee ontknopingen: sprint 1 om de winst (iedereen doet mee), en als het duel daar niet bij zat sprint 2 om het geel.
           Steeds: publiek zwelt aan, slow motion met inzoomen, bijna stilte, en dan de ontploffing met de winnaar groot in beeld */
        const jacht = open && r >= kaartOp && r < R.S[tweede] && T0 < dl + 1, kaart = KAART > 0 && t - INTRO > kaartOp + STOP && t - INTRO < kaartOp + STOP + KAART, druk = jacht ? klem((T0 - T[eerst]) / (dl + 1 - T[eerst])) : 0;
        const s1 = r > R.start1 + .4 && r < winst, s2 = apart && r > R.start2 + .4 && r < R.S[eerst], traag = s1 || s2, held1 = r >= winst && r < winst + 1.7, held2 = r >= R.S[eerst] && r < R.S[eerst] + 1.1;
        /* ook iedereen die daarna binnenkomt krijgt even het beeld: een kleinere zoom op de eigen baan */
        const komt = traag || held1 || jacht ? null : P.filter(p => r > R.S[p] - .55 && r < R.S[p] + .95).sort((x, y) => Math.abs(R.S[x] + .15 - r) - Math.abs(R.S[y] + .15 - r))[0];
        const doelY = jacht ? laan(tweede, hz) : held1 ? gem(winnaars.map(p => laan(p, hz))) : s1 ? gem(lanen.map(p => laan(p, hz))) : s2 ? (laan(M, hz) + laan(C, hz)) / 2 : held2 ? laan(eerst, hz) : komt ? laan(komt, hz) : oogY, doel = jacht ? .16 + .5 * druk : held1 ? .55 : s2 ? .34 : held2 ? .32 : s1 ? .2 : komt ? .27 : 0;
        if(zoom < .02) oogY = doelY || H * .7; oogY += (doelY - oogY) * Math.min(1, dt * 7); zoom += (doel - zoom) * Math.min(1, dt * (held1 || held2 ? 7 : komt ? 4.5 : traag ? 1.7 : 3)); weg0 += stilstand || kaart || r >= allen ? 0 : dt * (traag || jacht ? 90 : 330); if(!stilstand && !kaart) rt += dt * (traag || jacht ? .55 : 1);
        const naar = r < R.start1 ? klem(r / R.start1) : apart && r > winst + 1.7 && r < R.start2 ? .6 + .4 * klem((r - winst - 1.7) / Math.max(.5, R.start2 - winst - 1.7)) : -1;
        if(naar >= 0) eens(`wild${r > winst}${Math.floor(naar * 8)}`, () => A.wild(.4 + .6 * naar, 1));
        if(traag){ eens(s1 ? "dof1" : "dof2", () => { A.demp(true); A.wild(.35, .5); A.feest(.15, .4); }); if((slag -= dt) <= 0){ slag = .55; A.hart(); } }
        if(r > R.start1 - .1 && r < winst) eens("sprint1", () => { A.zeg(rit ? A.wissel("sprint", 3) : A.wissel("alle", 4), 2); $("#rz").innerHTML = `<b class="geel">${slotspel ? "De allerlaatste sprint!" : om4 ? "De sprint! Wie is er als eerste binnen?" : `Sprint om de winst! Wie pakt ${esc(g.spel)}?`}</b>`; });
        if(r >= winst) eens("los1", () => { A.demp(false, .05); A.wild(1.15, .1); A.feest(1, .3); A.juich(1.2); schud(); flits(); $("#rz").innerHTML = `<b>${esc(namen(winnaars))} ${rit ? `als eerste binnen in ${vroegst}` : `${winnaars.length > 1 ? "winnen" : "wint"} ${esc(g.spel)} in ${vroegst}`}!</b>`;
          $("#held").innerHTML = `<div class="in"><small>${rit ? "Als eerste binnen" : `${winnaars.length > 1 ? "Winnaars" : "Winnaar"} ${esc(g.spel)}`}</small><b>${esc(namen(winnaars))}</b><strong>${vroegst} s</strong></div>`; winnaars.forEach(p => vuurwerk(xF, laan(p, hz) - 60)); });
        if(r >= winst + 2.4) eens("heldweg", () => { if(!$("#held .moet")) $("#held").innerHTML = ""; });
        if(apart && r > winst + 2 && r < R.start2 - .8 && !A.bezig()) eens("nuz", () => A.zeg(om4 ? A.wissel("sprint", 3) : A.wissel("nu", 4), 2));
        if(apart && r > winst + 2) eens("nu", () => { $("#rz").innerHTML = `Nu nog: <b style="color:${kl(M)}">${esc(M)}</b> tegen <b style="color:${kl(C)}">${esc(C)}</b>, voor ${inzet}!`; });
        if(apart && r >= R.S[eerst]) eens("los2", () => { A.demp(false, .05); A.wild(open || stop ? .3 : 1.1, .1); A.feest(open || stop ? 0 : 1, .3); A.juich(1.1); });
        if(stilstand) eens("foto", () => { A.stil(.05); A.roffel(STOP); A.zeg(A.wissel("foto"), 3); A.sluiter(); flits(); $("#held").innerHTML = `<div class="ff"><b>Finishfoto</b></div>`; });
        if(foto2 && t - INTRO >= knip + STOP) eens("fotoweg", () => { if($("#held .ff")) $("#held").innerHTML = ""; });
        c.save(); if(!RUSTIG && zoom > .005){ const z = 1 + zoom; c.translate(klem(xF * (1 - z) - W * .1 * zoom, W * (1 - z), 0), klem(oogY * (1 - z) - (oogY - H * .74) * Math.min(1, zoom * 2.2), H * (1 - z), 0));   // nooit voorbij de rand van het decor
          c.scale(z, z); }
        PR.decor(c, W, H, RUSTIG ? 0 : weg0, hz, t, nabij); PR.feest(c, W, hz, RUSTIG ? 0 : weg0, RUSTIG ? 0 : t, jacht || kaart ? .15 : r > winst ? 1 : .55 + .45 * klem(r / winst));
        /* onderweg hooguit één geluid tegelijk naast het publiek */
        if(r > 2.6) eens("s1", () => A.motor()); [4.6, 8.2].forEach((s, i) => { if(r > s && r < R.start1 - 1) eens("s" + (i + 2), () => A.koor(P[(k * 2 + i) % P.length])); });   // elke ronde worden twee andere renners toegezongen
        if(slotspel){ const u = (r - 4.4) / 3.2; if(u > 0 && u < 1) PR.vod(c, W * (1.1 - 1.7 * u), hz + Math.min(120, hz * .42) + 34, H, W); if(u > .1) eens("vod", () => { A.zeg("vod", 2); A.juich(.6); }); }
        /* de finish komt pas vlak voor de eerste sprint in beeld */
        const fx = xF + 24 + W * .4 * (1 - zacht((r - R.start1 + 1.3) / 1.5)); if(fx < W + 200) PR.aankomst(c, fx, hz, H, W, slotspel || om4 ? "CHAMPS-ÉLYSÉES" : N - k === 1 ? "LAATSTE RONDE" : `NOG ${N - k} RONDEN`);
        lanen.forEach(p => { const duo = p === M || p === C, s = klem(Math.min(W / 960, (H - 74 - hz) / 250), .74, 1.45) * (P.length === 2 ? 1.35 : (duo ? om4 ? 1.2 : 1 : .92) * (.84 + .16 * lanen.indexOf(p) / Math.max(1, P.length - 1))), y = laan(p, hz), binnen = r >= R.S[p];
          const x = W * .06 + (xF - W * .06) * R.plek(p, r) + (binnen ? W * (W < 640 ? .03 : lanen.indexOf(p) % 2 ? P.length === 2 ? .045 : .1 : .015) * zacht((r - R.S[p]) / 1.2) : 0);
          if(binnen) eens("f" + p, () => { klas($("#v-" + bib(p)), "af"); if(r > winst + .1 && T[p] !== vroegst) plaat(p); if(!jacht && !((open || stop) && p === eerst)) A.juich(duo ? .9 : .75); if(r > winst + .1) vuurwerk(xF, y - 60); if(duo) schud();
            if(p === eerst) A.zeg(T[p] === vroegst && !slotspel ? "eerste_" + p : aankomst(p), 3); else if(!duo && T[p] === vroegst && T[p] < T[eerst]) A.zeg((p === winnaars[0] ? "eerste_" : "naam_") + p, 3); else if(!duo && !jacht) A.zeg(aankomst(p), r < R.S[eerst] ? 1 : 2); });
          /* loopt de klok om plek vier, dan gaat het licht alleen op die twee */
          c.save(); if(om4 && !duo) c.globalAlpha = 1 - .72 * (dim += ((jacht || kaart ? 1 : 0) - dim) * Math.min(1, dt * 3));
          fiets(p, x, y, s, binnen ? 0 : rt * 1.15, { geel:p === geel, tekst:binnen ? `${p.toUpperCase()}  ${T[p]}` : p.toUpperCase(), juich:binnen, bel:"achter" }); c.restore(); });
        c.restore(); if(zoom > .01){ const g = c.createRadialGradient(xF - W * .1, H * .7, H * .2, xF - W * .1, H * .7, W * .75); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${Math.min(.72, 1.7 * zoom)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
        /* wie rijdt er op kop? Van alle zes, en na de eerste sprint van het duel. De commentator roept wat je ziet. */
        if((r > 1.2 && r < R.start1 - .5) || (apart && r > winst + 3.8 && r < R.start2 - .6)){ const [v1, v2] = (r < winst ? P : [M, C]).map(p => ({ p, x:R.plek(p, r) })).sort((x, y) => y.x - x.x);
          if(v1.x - v2.x > .014 && v1.p !== koploper){ koploper = v1.p; if(r - sinds > 1.1){ sinds = r; vtel++; $("#rz").innerHTML = `<span style="color:${kl(koploper)}">${esc(koploper)}</span> ${["op kop!", "gaat erop en erover!", "neemt over!", "valt aan!"][vtel % 4]}`; } }
          stilte = A.bezig() ? 0 : stilte + dt;
          if(koploper && stilte > .12){ if(koploper !== genoemd){ genoemd = koploper; A.zeg(A.wissel(`aanval_${koploper}_`, 3)); stilte = 0; } else if(stilte > .55){ A.zeg(k % 2 && !rit && r > 5 && !v4Op && paar4 && ["Jari", "Cas"].every(p => paar4.includes(p)) ? (v4Op = true, "vierrit") : !dgOp && SHOW.duel.includes(koploper) ? (dgOp = true, koploper === SHOW.duel[0] ? "dg2" : k % 2 ? "dg3" : "dg4") : A.wissel("strijd", 12)); stilte = 0; } } }
        if(apart && r > R.start2 - .1 && r < R.S[eerst]) eens("spr", () => { A.zeg(A.wissel("sprint", 3), 2); $("#rz").innerHTML = `<b class="geel">De sprint tussen ${esc(M)} en ${esc(C)}!</b>`; });
        const toonT = Math.floor(T0 + 1e-6); $("#kl").textContent = toonT;
        eens("tel" + toonT, () => { P.forEach(p => { $("#v-" + bib(p)).lastElementChild.textContent = Math.min(toonT, T[p]) + (toonT >= T[p] ? " s" : ""); });
          /* de gele trui, per seconde bijgewerkt: wie nog onderweg is, verliest elke seconde tijd */
          const nu = { ...voor }; P.forEach(p => nu[p] = voor[p] + Math.min(toonT, T[p])); regel4(nu, toonT); const v = L.voorsprong(nu, M, C), wie = L.leider(nu, D.zeges, M, C), loopt = toonT >= T[eerst] && toonT < T[tweede];
          if(loopt){ if(!open) A.tik(); live = tussen && toonT <= dl ? ` <span class="geel">Nog ${sec(dl + 1 - toonT)}, anders is de leiding weg.</span>` : wie ? ` <span class="geel">${esc(wie)} nu ${v ? sec(Math.abs(v)) + " voor" : "voor op ritzeges"} ${om4 ? "in de strijd om plek 4" : "in het klassement"}.</span>` : ` <span class="geel">Nu precies gelijk!</span>`; const e = $("#lv"); if(e) e.innerHTML = live; }
          if(!rit && wie !== l && wie && toonT >= T[eerst]) eens("om" + wie, () => { klas($("#tv"), "wip"); flits(); A.oh(); }); });
        if(st) truiRegel(g, st, p => P.includes(p) ? T0 >= T[p] : slotspel);
        if(r >= R.S[eerst]){ const zin = $("#rz"), wieT = `<b>${esc(eerst)} is binnen in ${T[eerst]}!</b>`;
          /* het pauzescherm: de klok staat stil en stap voor stap staat er wat er nu moet gebeuren */
          const tp = t - INTRO - kaartOp - STOP;
          if(kaart && stop) eens("teken", () => { A.boem(); A.wild(0, .4); A.zaal(.03, .4); A.feest(0, .3); A.helikopter(0); A.sluiter(); schud(); flits(); A.zeg(A.wissel("pauze"), 3); $("#held").innerHTML = teken("pauze", "De klok staat stil"); });
          if(kaart && tp >= TEKEN) eens("kaart", () => { A.boem(); if(!stop) { A.stil(.05); A.wild(0, .4); A.zaal(.03, .4); schud(); A.zeg(roep, 3); } $("#held").innerHTML = pauze(); });
          /* de commentator zegt het op het moment dat de naam en de seconden in beeld komen */
          if(kaart && stop && tp >= TEKEN + (dicht ? 1 : 2) * STAP) eens("kaart2", () => { A.boem(); schud(); if(open) A.zeg(roep, 3); });
          if(kaart && PLAY && tp >= KAART - PLAY) eens("play", () => { A.rondebel(1); $("#held").innerHTML = teken("play", "En door!"); });
          if(KAART && !kaart && t - INTRO >= kaartOp + STOP + KAART) eens("kaartweg", () => { $("#held").innerHTML = ""; slag = 0; if(tussen) A.zaal(.4); });
          if(open || stop){
            /* tik, tak: hartslag en getal worden bij elke tel harder en groter */
            if((jacht || kaart) && (slag -= dt) <= 0){ const rest = kaart ? 99 : Math.ceil(dl + 1 - T0 - 1e-6); slag = kaart ? 1.05 - .4 * klem(tp / KAART) : rest <= 2 ? .5 : rest <= 5 ? .62 : .8; tak = !tak; pols = 1; A.hartslag(kaart ? .6 + .5 * klem(tp / KAART) : .7 + .6 * druk); if(!kaart) A.tiktak(tak, .35 + .4 * druk); if(rest <= 3 && !RUSTIG) schud(); }
            pols *= Math.exp(-dt * 5);
            if(kaart && $("#held .moet")) $("#held").style.setProperty("--pl", RUSTIG ? 0 : pols.toFixed(3));   // teken, seconden en rode rand kloppen mee
            if(jacht || kaart){ const pg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * (.42 - .16 * druk), W / 2, H / 2, Math.max(W, H) * .68); pg.addColorStop(0, "rgba(215,38,61,0)"); pg.addColorStop(1, `rgba(225,25,50,${.3 + .25 * druk + .4 * pols})`); c.fillStyle = pg; c.fillRect(0, 0, W, H); }
          }
          const over = dl + 1 - T0;
          if(open){ eens("dl", () => { A.zaal(.05, .4); A.helikopter(0); zin.innerHTML = `${wieT} <span class="geel">${esc(tweede)} moet uiterlijk op ${dl} binnen zijn.</span>`; });
            if(jacht && !kaart){ const rest = Math.max(1, Math.ceil(over - 1e-6)), smal = W < 640, gr = Math.min(H * (.34 + .3 * druk), W * (smal ? .62 : .5)) * (1 + .13 * pols), x = W * (smal ? .4 : .32), y = H * (smal ? .72 : .69);
              c.save(); c.textAlign = "center"; c.textBaseline = "middle"; c.shadowColor = "#000"; c.shadowBlur = 30; c.fillStyle = rest <= 3 && pols > .55 ? "#FFFFFF" : "#FF3B4E"; c.font = `900 italic ${gr}px "Barlow Condensed",sans-serif`; c.fillText(rest, x, y);
              c.font = `900 italic ${gr * .2}px "Barlow Condensed",sans-serif`; const br = gr * (String(rest).length > 1 ? .56 : .36), dy = smal ? gr * .56 : 0; c.globalAlpha = tak ? .25 : 1; c.textAlign = smal ? "center" : "right"; c.fillText("TIK", smal ? x - gr * .22 : x - br, y - dy); c.globalAlpha = tak ? 1 : .25; c.textAlign = smal ? "center" : "left"; c.fillText("TAK", smal ? x + gr * .22 : x + br, y - dy); c.restore();
              $("#kl").style.color = "#FF5964"; if(rest === 8 || (rest === 6 && !ooit.kk)) eens("kk", () => A.zeg(A.wissel("klok", 2), 1)); if(rest < 6) eens("af" + rest, () => { A.stil(.04); A.zeg("af" + rest, 3); }); }
            if(r < R.S[tweede]){ if(T0 > dl + .999) eens("te laat", () => { $("#held").innerHTML = `<div class="ff om"><b>De tijd is om!</b></div>`; zin.innerHTML = `<b class="geel">De tijd is om!</b>`; A.boem(); A.hartslag(1.3); A.oh(); A.stil(.05); A.zeg("om", 3); flits(); schud(); }); }
            /* gehaald of niet */
            else eens("klaar", () => { const ok = T[tweede] <= dl; $("#held").innerHTML = `<div class="moet uit in" style="--q:${ok ? "#FFD300;--wit:#0B0C10" : "#D7263D"}"><small>${esc(tweede)} finisht in ${T[tweede]}</small><b>${ok ? "Op tijd!" : "Te laat!"}</b></div>`; $("#kl").style.color = ""; A.stil(.05); A.zeg((ok ? "optijd_" : "telaat_") + tweede, 3); zin.innerHTML = `<b class="geel">${esc(tweede)}: ${T[tweede]}. ${ok ? "Op tijd!" : "Te laat!"}</b>`; A.boem(); A.juich(1.3); A.zaal(.7); A.wild(1.2, .1); A.feest(1, .2); flits(); schud(); confetti(200); vuurwerk(W * .2); vuurwerk(W * .5); });
            if(r > R.S[tweede] + 2.6) eens("klaarweg", () => { $("#held").innerHTML = ""; }); }
          else if(r >= R.S[tweede]) eens("uit", () => { if(rit && !gelijk) return; const d = T[tweede] - T[eerst]; zin.innerHTML = `<b>${gelijk ? `${esc(M)} en ${esc(C)}: allebei ${T[M]}!` : `${esc(eerst)} pakt ${sec(d)} op ${esc(tweede)}`}</b>`; if(gelijk) A.stil(.05); A.zeg(gelijk ? "samen" : n0(`pakt_${eerst}_`, d, 15), 3); });
          else if(!gelijk && (!dicht || tp >= KAART)) eens("een", () => { if(rit){ zin.innerHTML = `${wieT} <span class="geel">${esc(tweede)} haalt ${om4 ? "plek 4" : "het geel"} niet meer!</span>`; A.zeg("beslist_" + tweede, 3); $("#held").innerHTML = `<div class="moet uit in" style="--q:#D7263D"><small>${esc(tweede)} haalt ${om4 ? "plek 4" : "het geel"} niet meer</small><b>Te laat!</b></div>`; setTimeout(() => { if($("#held .uit")) $("#held").innerHTML = ""; }, 2600); A.boem(); A.wild(1.2, .1); A.feest(1, .2); schud(); A.juich(); flits(); confetti(160); } else zin.innerHTML = `${wieT} Waar blijft ${esc(tweede)}?<span id="lv">${live}</span>`; }); }
        if(r >= allen) eens("rust", () => { A.wild(.45, 3); A.feest(.7, 2); A.zaal(.45); A.helikopter(0); });
        if(r >= UIT) eens("bord", () => { $("#vak").hidden = true; $("#held").innerHTML = ""; $("#uitslag").innerHTML = bord(g, om4 ? P : iedereen, om4); });
      } };
  }
  /* de uitslag van één spel: iedereen op volgorde, met tijd, balk en verschil met de snelste */
  function bord(g, wie = P, alleen4 = false){
    const l = wie.map(p => ({ p, t:g.eff[p] })).sort((x, y) => x.t - y.t), max = l.at(-1).t, d = Math.abs(g.eff[M] - g.eff[C]), w = g.eff[M] < g.eff[C] ? M : C, v = w === M ? C : M;
    return `<div class="bord op"><h3>Uitslag ${esc(g.spel)}</h3>${l.map((x, i) => `<div class="rij ${x.p === M || x.p === C ? "duo" : ""}" style="--q:${kl(x.p)};--d:${i * .12}s"><i>${l.findIndex(y => y.t === x.t) + 1}</i>${portret(x.p, "mini")}<span>${esc(x.p)}</span><div class="bk"><u style="width:${100 * x.t / max}%"></u></div><b>${x.t} s</b><em>${x.t === l[0].t ? "snelst" : "+" + (x.t - l[0].t)}${g.raw[x.p] == null ? " · straf" : ""}</em></div>`).join("")}
      <p>${alleen4 ? "" : `<span>${d ? `<b style="color:${kl(w)}">${esc(w)} ${g.eff[w]} s</b> tegen <b style="color:${kl(v)}">${esc(v)} ${g.eff[v]} s</b>: <strong>${sec(d)} verschil</strong>` : `<b>${esc(M)} en ${esc(C)} allebei ${g.eff[M]} s</b>: <strong>geen verschil</strong>`}</span>`}${paar4 ? `<br><span>Plek 4: ${D.vier.slice().sort((x, y) => g.eff[x] - g.eff[y]).map(p => `<b style="color:${kl(p)}">${esc(p)} ${g.eff[p]} s</b>`).join(", ")}</span>` : ""}</p></div>`;
  }
  /* de truienstrijd tijdens de race: zodra één van de twee binnen is, weet je waar de ander op moet mikken */
  function truiRegel(g, st, binnen){
    const T = g.eff, l = st.leider, j = st.jagers[0].p, gat = st.jagers[0].gat, li = binnen(l), ji = binnen(j); if(!li && !ji) return;
    const fase = li && ji ? "z" : li ? "l" : "j"; eens("tr" + fase, () => { const v = gat + T[j] - T[l]; let s;
      if(fase === "z") s = v > 0 ? `${l} blijft ${sec(v)} voor op ${j}!` : v < 0 ? `${j} gaat er met ${sec(-v)} overheen!` : `${l} en ${j} staan precies gelijk!`;
      else if(fase === "j") s = `${j} op ${T[j]}. ${l} houdt de trui met ${T[j] + gat - 1} of sneller.`;
      else s = `${l} op ${T[l]}. ${j} kan niet meer.`; const e = $("#tz span"); if(e){ e.textContent = s; klas($("#tz"), "op"); if(fase === "z" && v <= 0) A.oh(); } });
  }
  /* de eindstand van een trui die nog spannend was */
  function trui(g, st, k){
    const wie = [st.leider, ...st.jagers.map(x => x.p)], na = D.trui[g.spel], win = best(na), t1 = Object.fromEntries(na.map(x => [x.p, x.t])), houdt = win.length === 1 && win[0] === st.leider, rij = [...wie, ...win.filter(p => !wie.includes(p))];
    const uitslag = win.length > 1 ? `${namen(win)} delen de ${truiNaam(g.spel)}!` : `${win[0]} ${houdt ? "houdt" : "pakt"} de ${truiNaam(g.spel)} met ${sec(na[1].t - na[0].t)} voorsprong op ${na[1].p}.`;
    return { duur:8.5, zet(){ laag.innerHTML = `<div class="tkop"><span class="in">${shirt(g.spel)}</span><div><p class="zin" style="margin:0">Beslist na ${esc(g.spel)}</p><h2 class="kop">De ${esc(truiNaam(g.spel))}</h2><p class="zin" id="tu">Van wie is hij?</p></div></div>`; A.wild(0, 1); A.zaal(.2); A.roffel(4.2); A.helikopter(0); A.zeg("trui_" + g.spel, 2, 1.9); },
      teken(t){ const f = zacht((t - .8) / 3.2), hz = H * .46, tot = {}; rij.forEach(p => tot[p] = st.stand[p] + (t1[p] - st.stand[p]) * f); const min = Math.min(...Object.values(tot)), sp = Math.max(6, ...rij.map(p => Math.max(t1[p] - na[0].t, st.stand[p] - st.stand[st.leider])));
        PR.decor(c, W, H, t * 240, hz, t, .3 + .6 * k / Math.max(1, D.orde.length - 1), .7); const open = t > 4.4;
        rij.forEach((p, i) => { const s = klem(W / 640, .85, 1.8), x = W * .8 - (tot[p] - min) / sp * W * .58, y = hz + (H - 80 - hz) * (.55 + .45 * i / Math.max(1, rij.length - 1)); fiets(p, x, y, s, t, { tekst:`${p.toUpperCase()}  ${Math.round(tot[p])} S`, juich:open && win.includes(p), kleed:open ? win.includes(p) && g.spel : p === st.leider && g.spel, bel:"achter" }); });
        if(open) eens("u", () => { $("#tu").innerHTML = `<b class="geel">${esc(uitslag)}</b>`; A.stil(.05); A.zeg([...win.map(p => "naam_" + p), win.length > 1 ? "trui_deel" : houdt ? "trui_houdt" : "trui_pakt"], 3); A.juich(); A.boem(); flits(); schud(); confetti(150); vuurwerk(W * .3); vuurwerk(W * .7); }); } };
  }
  /* na elke ronde: links de strijd om het geel, rechts die om plek vier, met de lijn van de hele maand tot en met dit spel.
     Eerst loopt de gele lijn door, daarna plek vier. Onderaan rijdt iedereen op zijn echte achterstand. */
  function weg(g, k, einde = false){
    const a = D.na[k], b = D.na[k + 1], nk = kop(b), wissel = !einde && kop(a) !== nk, over = D.orde.length - k - 1, PT = lijnPunten(k), as = lijnAs(k), KORT = Math.min(11, D.voor.length), PT4 = lijnPunten(k, KORT), as4 = lijnAs(k, KORT), n0u = PT.length - 2, na = einde ? "Eindstand" : `Na ${esc(g.spel)}`;
    const r4 = t => L.rang(t, D.zeges, P).filter(x => D.vier.includes(x.p)), wis4 = paar4 && !einde && r4(a)[0].p !== r4(b)[0].p, tijden = l => l.map(p => `<span>${esc(p)} <b>${g.eff[p]} s</b></span>`).join("");
    const T1 = 1, T2 = paar4 ? 4.9 : 99, kopM = v => { const n = Math.round(Math.abs(v)); return n ? `<span style="color:${kl(v > 0 ? M : C)}">${esc(v > 0 ? M : C)}</span> ${sec(n)} voor` : "Gelijk!"; };
    return { duur:paar4 ? 10 : 7, zet(){ laag.innerHTML = `<div class="twee ${paar4 ? "" : "een"}"><section><p class="zin">Geel · ${na}${over ? ` · nog ${over} ${over === 1 ? "ronde" : "ronden"}` : ""}</p><h2 class="kop" id="gt"></h2><p class="som"><i>${esc(g.spel)}:</i>${tijden([M, C])}<em id="wz"></em></p><div class="gr" id="g1"></div></section>
        ${paar4 ? `<section><p class="zin">De strijd om plek 4</p><h2 class="kop" id="gt4">${vierZin(a)}</h2><p class="som"><i>${esc(g.spel)}:</i>${tijden(D.vier)}<em id="wz4"></em></p><div class="gr" id="g2"></div></section>` : ""}</div>`; A.wild(.35, 1.5); A.zaal(.45); A.feest(.75, 1); A.helikopter(.1); if(einde) A.zeg("maandlijn", 2); },
      teken(t){ const f1 = zacht((t - T1) / 2.4), f2 = paar4 ? zacht((t - T2) / 2.4) : f1, r1 = $("#g1").getBoundingClientRect(), r2 = $("#g2")?.getBoundingClientRect(), hz = Math.max(r1.bottom, r2?.bottom || 0) + 44, tot = {}; P.forEach(p => { const f = D.vier.includes(p) ? f2 : f1; tot[p] = a[p] + (b[p] - a[p]) * f; });
        PR.decor(c, W, H, t * 260, hz, t, .3 + .6 * k / Math.max(1, D.orde.length - 1), .5); PR.feest(c, W, hz, t * 260, t, .6); c.fillStyle = "rgba(8,12,44,.42)"; c.fillRect(0, 0, W, hz - 60);
        grafiek({ pt:PT, u:n0u + f1, wie:P, titel:"Achterstand op de gele trui", nul:"geel", as, vandaag:LINKS }, [r1.left, r1.top, r1.width, r1.height]);
        if(r2) grafiek({ pt:PT4, u:PT4.length - 2 + f2, wie:D.vier, titel:"Achterstand op plek 4", nul:"plek 4", as:as4, vandaag:LINKS }, [r2.left, r2.top, r2.width, r2.height]);
        const min = Math.min(...Object.values(tot)), y1 = H - 78, ruim = Math.max(20, y1 - hz - 46); P.slice().sort((x, y) => bib(x) - bib(y)).forEach((p, i) => fiets(p, W * .9 - Math.sqrt((tot[p] - min) / 800) * W * .78, hz + 46 + ruim * i / Math.max(1, P.length - 1), klem(Math.min(W / 1200, ruim / 90), .45, 1.25), t * 1.4, { geel:p === kop(tot), bel:"achter" }));
        const v = L.voorsprong(tot, M, C); eens("g" + Math.round(v), () => { $("#gt").innerHTML = kopM(v); if(t > T1) A.tik(); });
        if(t > T1 + 2.4) eens("uitslag", () => { const d = Math.abs(L.voorsprong(b, M, C)); if(!einde) A.zeg([wissel && nk ? A.wissel(`wissel_${nk}_`, 2) : nk ? n0(`kop_${nk}_`, d, 20) : "kop_gelijk"], 2); if(wissel){ schud(); flits(); A.juich(); A.boem(); $("#wz").textContent = "Wissel in het geel!"; } });
        if(paar4 && t > T2) eens("t4", () => A.tik()); if(paar4 && t > T2 + .1 && t < T2 + 2.5){ const m = Object.fromEntries(P.map(p => [p, Math.round(tot[p])])), z = vierZin(m); eens("z" + z, () => { $("#gt4").innerHTML = z; A.tik(); }); }
        if(paar4 && t > T2 + 2.5) eens("u4", () => { const w = r4(b)[0].p; $("#gt4").innerHTML = vierZin(b); if(wis4){ $("#wz4").textContent = "Wissel op plek 4!"; schud(); flits(); A.boem(); A.juich(.8); } if(!einde) A.zeg([(wis4 ? "vier_" : "viernu_") + w, ...(k % 2 ? [] : [A.wissel("lijn", 2)])].filter(A.heeft), 1); }); } };
  }
  function winnaar(){
    const w = D.rang.filter(r => r.pos === 1).map(r => r.p), tweede = D.rang.find(r => r.pos > 1), v = tweede ? tweede.t - D.rang[0].t : 0;
    const STIL = Math.max(4.4, A.len("win0") + .5), w0 = w[0], over2 = !w[1] && tweede && tweede.p === (w0 === M ? C : w0 === C ? M : null), basisGat = L.voorsprong(D.basis, M, C) === 2;
    const roep = w.length > 1 ? ["samenwin", ...w.map(p => "naam_" + p)] : ["win_" + w0, ...(over2 ? ["dgwin_" + w0] : []), v === 1 && over2 ? "win3_1" : v === 0 ? "win3_0" : "win3_n", (w0 === M || w0 === C) && basisGat && over2 ? "win2_" + w0 : "win2_x"];
    return { duur:STIL + 10, zet(){ laag.innerHTML = ""; A.zaal(0, .2); A.wild(0, .2); A.helikopter(0); A.stil(.05); A.roffel(STIL - .2); A.zeg("win0", 3, .2); }, teken(t, dt){ if(t < STIL){ c.fillStyle = "#000"; c.fillRect(0, 0, W, H); eens("h" + Math.floor(t / .95), () => A.hart()); eens("stil", () => { laag.innerHTML = `<div class="mid"><p class="kop op">De winnaar van de Tour van december is</p></div>`; }); return; }
      if(t > STIL + 11) eens("fr", () => A.zeg(["win4", ...w.map(p => "vainqueur_" + p)], 3)); if(t > STIL + 4) eens("k", () => A.koor(w0)); if(t > STIL + 9) eens("k2", () => A.straaljagers());
      eens("boem", () => { A.stil(.02); A.zeg(roep, 3); flits(); schud(); A.boem(); A.fanfare(); A.juich(1.2); A.zaal(.7); A.wild(1, .1); confetti(400); for(let i = 0; i < 5; i++) vuurwerk();
        laag.innerHTML = `<div class="mid"><div class="in wf" style="display:flex;gap:16px">${w.map(p => portret(p)).join("")}</div><p class="reus in geel" style="animation-delay:.15s">${w.map(esc).join(" & ")}</p>${over2 ? `<p class="kop op dg" style="animation-delay:.5s">${w0 === M ? `${esc(BIJ[M])} verslaat ${esc(BIJ[C])}!` : `${esc(BIJ[C])} blijft overeind!`}</p>` : ""}<p class="zin op" style="animation-delay:.8s">${w.length > 1 ? "Gedeelde winst! Alles is gelijk, tot en met de ritzeges." : v ? `Wint na ${D.dagen.length} etappes met ${v < 60 ? sec(v) : mm(v)} voorsprong op ${esc(tweede.p)}.` : `Precies gelijk met ${esc(tweede.p)} na ${mm(D.rang[0].t)}. De ritzeges beslissen: ${D.zeges[w[0]]} tegen ${D.zeges[tweede.p]}.`}</p></div>`; });
      PR.decor(c, W, H, 0, H * .84, t, .75, .5); sluier(.5); stralen(t); lasers(t); if(t > STIL + 9.6) PR.jagers(c, W, H * .22, (t - STIL - 9.6) / 5, klem(W / 900, .55, 1.5)); if(Math.floor(t * 1.6) % 2) eens("v" + Math.floor(t * 1.6), () => vuurwerk()); if(!RUSTIG && Math.random() < dt * 40) confetti(2); } };
  }
  /* zoals in het echt: na de laatste streep nog één keer samen over de Champs-Élysées, de winnaar voorop, recht op de Arc af */
  function ereronde(){
    const rij = D.rang.map(r => r.p), w = D.rang.filter(r => r.pos === 1).map(r => r.p);
    return { duur:11, zet(){ laag.innerHTML = `<p class="zin op">De ereronde</p><h2 class="kop in" style="font-size:clamp(34px,5.4vw,90px)">Champs-Élysées</h2>`; A.zaal(.6); A.wild(.8, .5); A.feest(1, .4); A.helikopter(.3); A.stil(); A.hymne(); confetti(200); },
      teken(t, dt){ const hz = H * .56, off = RUSTIG ? 0 : t * 190; PR.decor(c, W, H, off, hz, t, .3 + .6 * zacht(t / 9), .62); PR.feest(c, W, hz, off, t, 1);
        if(t > 2) eens("j", () => A.straaljagers()); if(t > 3) PR.jagers(c, W, H * .24, (t - 3) / 5.5, klem(W / 900, .55, 1.5)); if(t > 1.4) eens("k", () => A.koor(w[0])); if(t > 6) eens("b", () => { A.juich(1.1); A.koebellen(); });
        rij.slice().reverse().forEach(p => { const i = rij.indexOf(p), een = w.includes(p), s = klem(Math.min(W / 1000, H / 620), .55, 1.6) * (een ? 1.25 : 1); fiets(p, W * (een ? .8 - .2 * w.indexOf(p) : .66 - .1 * i) - W * .9 * (1 - zacht(t / 2.4 - i * .12)) + Math.sin(t * .8 + i * 2) * W * .012, hz + (H - 80 - hz) * (een ? 1 : [.62, .34, .86, .5, .72][(i - 1) % 5]), s, t * .8, { geel:een, juich:een, vaart:.3, bel:"achter" }); });
        if(!RUSTIG && Math.random() < dt * 30) confetti(2); if(Math.floor(t * 1.2) % 2) eens("v" + Math.floor(t * 1.2), () => vuurwerk()); } };
  }
  const SH = "M10 4 L13 3 Q16 7 19 3 L22 4 L30 10 L26 15 L23 13 L23 29 L9 29 L9 13 L6 15 L2 10 Z";
  const shirt = g => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${SH}" fill="${TR[g][0]}"/>${g === "Queens" ? [[12,10],[20,10],[16,17],[12,23],[20,23]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3" fill="#D7263D"/>`).join("") : ""}</svg>`;
  const teken = x => `<svg viewBox="0 0 32 32" aria-hidden="true"><text x="16" y="26" text-anchor="middle" font-size="28" font-weight="900" font-family="Barlow Condensed" fill="#F2F3F5">${x}</text></svg>`;
  function truien(){
    const v = L.SPELLEN.map(g => [shirt(g), TR[g][1] + " · " + g, namen(best(D.trui[g])), D.trui[g][0].t + " s"]), z = Math.max(...P.map(p => D.zeges[p])), l = D.rang.at(-1), wie4 = D.rang[3], wie5 = D.rang[4];
    v.push([teken("1"), "Dagzege laatste etappe", namen(best(D.dag)), mm(D.dag[0].t)], [teken("★"), "Meeste ritzeges", namen(P.filter(p => D.zeges[p] === z)), z + " keer"]);
    if(wie5) v.push([teken("4"), "Plek vier", wie4.p, wie5.t - wie4.t ? `${sec(wie5.t - wie4.t)} voor ${wie5.p}` : `gelijk met ${wie5.p}`]);
    v.push([`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 5Q16 1 20 5" fill="none" stroke="#A3A9B3" stroke-width="1.6"/><rect x="10" y="6" width="12" height="3" fill="#A3A9B3"/><rect x="11" y="9" width="10" height="15" rx="2" fill="#D7263D"/><rect x="10" y="24" width="12" height="3" fill="#A3A9B3"/></svg>`, "Rode lantaarn", l.p, "+" + mm(l.t - D.rang[0].t)]);
    return { duur:v.length * .7 + .5, zet(){ laag.innerHTML = `<div class="mid tr"><h2 class="kop">De truien</h2><div class="truien">${v.map((x, i) => `<div class="op" style="animation-delay:${i * .7}s"><div class="tf">${x[0]}${foto[x[2]] ? portret(x[2], "mini") : ""}</div><small>${esc(x[1])}</small><b>${esc(x[2])}</b><small>${esc(x[3])}</small></div>`).join("")}</div></div>`; A.zaal(.2); A.helikopter(0); A.stil(); A.zeg("truien", 2); }, teken(t){ donker(); const i = Math.min(v.length - 1, Math.floor(t / .7)); eens("i" + i, () => { A.bel(); if(i === v.length - 1){ A.toeter(); A.zeg("lantaarn", 2); } }); } };
  }
  function podium(){
    const top = D.rang.slice(0, 3), KR = ["Meer rook!","Nog meer rook!","NOG MEER ROOK!","Dit kan rokeriger!","MEER! ROOK!","Bel de brandweer maar vast!"]; let n = 0;
    return { duur:4, zet(){ laag.innerHTML = `<h2 class="kop" style="text-align:center">Het podium</h2><div class="kn" style="margin-top:12px"><button class="groot" id="rk" type="button">Meer rook!</button></div>`; $("#rk").onclick = () => { n++; pluim(RUSTIG ? 6 : 14 + n * 7); A.knal(); if(n === 1 || n === 3 || n === 6) A.zeg("rook" + (n + 1 >> 1 > 2 ? 3 : n + 1 >> 1), 2); if(n > 2) schud(); if(n > 3) vuurwerk(); $("#rk").textContent = `${KR[n % KR.length]} ×${n}`; }; n = 0; A.fanfare(); A.zaal(.5); A.stil(); A.zeg("podium", 2); confetti(240); },
      teken(t, dt){ const hz = H * .62; PR.decor(c, W, H, 0, hz, t, 1, .5); PR.feest(c, W, hz, 0, t, .9); if(t > 2.5) PR.jagers(c, W, H * .2, (t - 2.5) / 5, klem(W / 900, .55, 1.5));
        const b = Math.min(W * .29, 330), h = H * .24, s = klem(Math.min(W / 520, H / 400), .85, 2.3); [[1, -1, .7], [2, 1, .5], [0, 0, 1]].forEach(([i, z, f]) => { const r = top[i]; if(!r) return; const q = zacht(t * 1.2 - (2 - i) * .4), x = W / 2 + z * b * 1.03, y = H - 60 - h * f * q; PR.blok(c, x, y, b, H - y, r.pos, !i); if(q > .9) fiets(r.p, x - 4 * s, y, s * (i ? .85 : 1), 0, { geel:r.pos === 1, juich:true, blok:true, bel:false }); });
        if(!RUSTIG && Math.random() < dt * 25) confetti(2); if(Math.floor(t / 1.8) % 2) eens("w" + Math.floor(t / 1.8), () => vuurwerk()); if(Math.random() < dt * 3) pluim(1); } };
  }
  function slot(){
    return { duur:1, zet(){ if(!PROEF) try{ localStorage.setItem("tdl-finale-gezien", SLOT); }catch(e){}
      laag.innerHTML = `<div class="mid"><h2 class="kop">Eindstand december</h2><table>${D.rang.map(r => `<tr><td>${r.pos}</td><td>${esc(r.p)}</td><td>${mm(r.t)}</td><td>${r.t - D.rang[0].t ? "+" + mm(r.t - D.rang[0].t) : ""}</td></tr>`).join("")}</table><p class="zin">Morgen staat iedereen weer op nul. En dan telt Sumbreak mee.</p><div class="kn"><button type="button" id="weer">Nog een keer</button><a class="knop" href="./">Naar het dashboard</a></div></div>`; $("#weer").onclick = () => PROEF ? location.reload() : ga(0); A.zaal(.12); A.helikopter(0); A.stil(); A.hymne(); A.zeg("eind", 2, 1); }, teken(t){ PR.decor(c, W, H, 0, H * .84, t, .75, .5); sluier(.66); stralen(t); } };
  }

  /* ===== wachtkamer ===== */
  function wacht(fout){
    const rest = START - Date.now(), mag = PROEF || rest <= 0, b = binnen(), alles = compleet();
    laag.innerHTML = `<div class="mid"><p class="zin op">${PROEF ? "Generale repetitie" : "Tour van december · etappe 31"}</p><h1 class="kop">${mag ? "De eindshow" : "De eindshow begint over"}</h1>${mag ? "" : `<p class="klok geel" id="af"></p>`}
      <div class="kn">${mag && rijen.length ? `<button class="groot" id="go" type="button">${PROEF ? "Start de proefrit" : alles ? "Start de show" : "Start toch vast"}</button>` : ""}</div>
      ${PROEF ? `<p class="klein">De laatste etappe is hier verzonnen, elke keer anders. De echte tijden worden niet gebruikt.</p>` : `<p class="binnen">Tijden binnen: ${b.map(([g, n]) => `<span>${g} ${n}/${P.length}</span>`).join("")}</p>`}
      ${mag && !PROEF && rijen.length && !alles ? `<p class="klein">Nog niet alles is ingevuld. Wie een spel mist, krijgt de straftijd.</p>` : ""}${fout ? `<p class="klein">${esc(fout)}</p>` : ""}
      <div class="fk">${P.map(p => `<label title="Foto van ${esc(p)} kiezen">${portret(p, "mini")}<span>${esc(p)}</span><input type="file" accept="image/*" data-p="${esc(p)}" id="foto-${esc(p)}" aria-label="Foto van ${esc(p)} kiezen"></label>`).join("")}</div><p class="klein">Tik op een renner om een foto te kiezen. Die blijft op dit apparaat.</p></div>`;
    laag.querySelectorAll("input[type=file]").forEach(i => i.onchange = () => kiesFoto(i.dataset.p, i.files[0]));
    const eerder = L.bouw(rijen.filter(r => r.datum < SLOT), P, MAAND, SLOT, CFG.STRAFSECONDEN ?? 10); if(eerder.length) tv(L.optellen(eerder, P), L.ritzeges(eerder, P), `Na ${eerder.length} etappes`);
    const go = $("#go"); if(go) go.onclick = begin; tik();
  }
  function tik(){ const e = $("#af"); if(!e) return; const s = Math.max(0, Math.ceil((START - Date.now()) / 1000)), d = Math.floor(s / 3600); e.textContent = `${d ? d + ":" : ""}${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; if(!s) wacht(); }
  setInterval(() => { if(nr < 0) tik(); }, 500);
  async function ververs(){ if(nr >= 0 || PROEF) return; const oud = JSON.stringify(binnen()); try{ await haal(); if(nr < 0 && oud !== JSON.stringify(binnen())) wacht(); }catch(e){} }
  setInterval(ververs, 20000);
  async function begin(){
    A.start(); const go = $("#go"); go.disabled = true; go.textContent = "Even laden…";
    try{ await Promise.race([A.laden, new Promise(k => setTimeout(k, 15000))]); if(!PROEF){ if(Date.now() < START) return; await haal(); } D = bereken(PROEF ? proefRijen() : rijen); scenes = maakScenes(); await PR.klaarzetten(W, H, [[.62, .5], [W < 640 ? .41 : .46, .56], [.52, .56], [.56, .62], [.84, .5]]); $("#balk").innerHTML = scenes.map(() => "<i></i>").join(""); if(PROEF) document.querySelectorAll("#balk i").forEach((b, i) => { b.title = `Scène ${i + 1}`; b.onclick = () => ga(i); }); ga(0); }
    catch(e){ console.error(e); nr = -1; wacht(`Starten lukt niet: ${e.message}.`); }
  }

  /* ===== regie ===== */
  function ga(i){ if(i < 0 || i >= scenes.length) return; nr = i; ooit = {}; t0 = 0; keer = 0; vonk = []; rook = []; $("#verder").hidden = i === scenes.length - 1; $("#terug").hidden = false; document.querySelectorAll("#balk i").forEach((b, k) => b.classList.toggle("af", k <= i)); laag.scrollTop = 0; A.stil(.08); A.demp(false); A.wild(0, 1.5); A.feest(0, 1.5); scenes[i].zet(); }
  const klaar = () => nr >= 0 && keer >= scenes[nr].duur;
  /* verder kan altijd, ook midden in een scène. Alleen een dubbele tik telt niet als twee keer. */
  let tikte = 0; const verder = () => { const n = performance.now(); if(nr < 0 || n - tikte < 350) return; tikte = n; ga(nr + 1); };
  $("#verder").onclick = verder; $("#terug").onclick = () => ga(nr - 1);
  $("#geluid").onclick = e => { const b = e.currentTarget, a = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", a); b.textContent = a ? "Geluid aan" : "Geluid uit"; A.zet(a); };
  if(!document.documentElement.requestFullscreen) $("#vol").hidden = true;
  $("#vol").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  addEventListener("keydown", e => { if(nr < 0) return; if(e.key === "ArrowRight" || (e.key === " " && !e.target.closest("button,a"))){ e.preventDefault(); verder(); } else if(e.key === "ArrowLeft") ga(nr - 1); });
  function kader(ms){
    /* haalt het apparaat geen 40 beelden per seconde, dan iets minder pixels: liever vloeiend dan haarscherp */
    const stap = ms - vorige; if(nr >= 0 && stap < 250 && traag.push(stap) >= 80){ if(traag.sort((a, b) => a - b)[40] > 25 && scherp > .6) scherp -= .2; traag = []; }
    const dt = Math.min(.05, (ms - vorige) / 1000 || 0), r = Math.min(2, devicePixelRatio || 1) * scherp, w = innerWidth, h = innerHeight; vorige = ms;
    if(w !== W || h !== H || cv.width !== Math.round(w * r)){ W = w; H = h; cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
    c.setTransform(r, 0, 0, r, 0, 0); c.textBaseline = "alphabetic";
    if(nr < 0){ const hz = H * .72, t = ms / 1000; PR.land(c, W, H, RUSTIG ? 0 : t * 90, hz, t); P.forEach((p, i) => fiets(p, W * (.08 + .84 * i / Math.max(1, P.length - 1)), H - 84 + (i % 2) * 12, klem(W / 1100, .42, 1.1), RUSTIG ? 0 : t, { bel:false })); sluier(.5); }
    else { t0 += dt; keer = t0; scenes[nr].teken(t0, dt); scenes[nr].balk(t0); }
    effecten(dt); { const v = $("#verder"), k = klaar(); v.classList.toggle("klaar", k); if(v.textContent !== (k ? "Verder" : "Overslaan")) v.textContent = k ? "Verder" : "Overslaan"; } $("#verder").hidden = nr < 0 || nr === scenes.length - 1; $("#terug").hidden = nr < 1;
    requestAnimationFrame(kader);
  }
  if(location.hash === "#test") window.Finale = { ga, get nr(){ return nr; }, get D(){ return D; }, get n(){ return scenes.length; }, spring:t => { t0 = t; }, scenes:() => scenes, duur:() => scenes[nr].duur };
  $("#proef").hidden = !PROEF; document.body.classList.toggle("oefen", PROEF); wacht("Scores laden…"); requestAnimationFrame(kader);
  haal().then(() => wacht()).catch(e => { console.error(e); wacht("De scores zijn nu niet te laden. Ververs de pagina om het opnieuw te proberen."); });
})();
