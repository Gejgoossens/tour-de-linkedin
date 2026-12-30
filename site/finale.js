/* De eindshow van de Tour (finale.html). Haalt zelf de scores op, blijft tot de starttijd uit config.js op de
   aftelklok staan en speelt dan scène voor scène de laatste etappe na. ?proef = generale repetitie met een
   verzonnen uitslag. Verder: knop, spatie of pijl rechts. Terug: pijl links. */
(() => {
  const CFG = window.TOUR_CONFIG, SHOW = CFG.EINDSHOW, L = window.FinaleLogica, F = window.Fiets, A = window.Geluid;
  const START = Date.parse(SHOW.start), SLOT = SHOW.datum, MAAND = SLOT.slice(0, 7), [M, C] = SHOW.duel;
  const PROEF = new URLSearchParams(location.search).has("proef"), RUSTIG = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const KL = ["#3987e5","#d95926","#199e70","#c98500","#d55181","#9085e9","#e66767","#4fa83d"];
  const TR = { Wend:["#2563C9","Blauwe trui"], Zip:["#1E8A4C","Groene trui"], Patches:["#F07A1A","Oranje trui"], Tango:["#FFFFFF","Witte trui"], Queens:["#FFFFFF","Bolletjestrui"], Geel:["#FFD300","Gele trui"] };
  const BIJ = { Matta:"De jager", Bouw:"De sprinter", Corne:"De metronoom", Jari:"De baas in de bolletjes", Giyo:"Het trainingsbeest", Cas:"De nieuwkomer" };
  const $ = s => document.querySelector(s), laag = $("#laag"), toneel = $("#toneel"), cv = $("#doek"), c = cv.getContext("2d");
  const esc = s => String(s).replace(/[&<>"]/g, x => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[x]));
  const mm = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`, sec = n => `${n} seconde${n === 1 ? "" : "n"}`, namen = a => a.length < 2 ? a[0] : a.slice(0, -1).join(", ") + " en " + a.at(-1);
  const klem = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), zacht = x => { x = klem(x); return x * x * (3 - 2 * x); };
  let P = CFG.SPELERS.slice(), rijen = [], D = null, scenes = [], nr = -1, t0 = 0, W = 0, H = 0, vonk = [], rook = [], keer = 0, ooit = {}, vorige = 0;
  const kl = p => KL[P.indexOf(p) % KL.length], bib = p => P.indexOf(p) + 1;

  /* ===== foto's: site/finale/<naam>.jpg, of op dit apparaat gekozen ===== */
  const foto = {};
  function laadFoto(p, src, dan){ const i = new Image(); i.onload = () => { foto[p] = i; if(nr < 0) wacht(); }; i.onerror = () => dan && dan(); i.src = src; }
  const sleutel = p => "tdl-finale-foto-" + p;
  [M, C].forEach(p => { let s = null; try{ s = localStorage.getItem(sleutel(p)); }catch(e){} laadFoto(p, s || `finale/${p.toLowerCase()}.jpg`); });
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
    const zeges = L.ritzeges(dagen, P), basis = L.optellen(voor, P), eind = L.optellen(dagen, P), orde = L.volgorde(basis, laatste.spellen, zeges, M, C);
    const na = [basis]; orde.forEach(g => { const t = { ...na.at(-1) }; P.forEach(p => t[p] += g.eff[p]); na.push(t); });
    const trui = {}; L.SPELLEN.forEach(g => { const t = L.optellen(dagen, P, g); trui[g] = P.map(p => ({ p, t:t[p] })).sort((a, b) => a.t - b.t); });
    return { dagen, laatste, voor, zeges, zegesVoor:L.ritzeges(voor, P), basis, eind, orde, na, trui, rang:L.rang(eind, zeges, P), dag:P.map(p => ({ p, t:laatste.totaal[p] })).sort((a, b) => a.t - b.t) };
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
    rook.forEach(r => { r.x += r.vx * dt; r.y += r.vy * dt; r.r += 42 * dt; c.fillStyle = `rgba(${r.k},${.2 * (1 - r.l / r.m)})`; c.beginPath(); c.arc(r.x, r.y, r.r, 0, 7); c.fill(); });
  }
  function lasers(t){ if(RUSTIG) return; c.save(); c.globalCompositeOperation = "lighter"; for(let i = 0; i < 10; i++){ const a = -1.57 + Math.sin(t * .8 + i * 1.7) * .95, x = i % 2 ? W : 0; const g = c.createLinearGradient(x, H, x + Math.cos(a) * H * 1.5, H + Math.sin(a) * H * 1.5); g.addColorStop(0, KLEUR[i % 7] + "66"); g.addColorStop(1, KLEUR[i % 7] + "00"); c.strokeStyle = g; c.lineWidth = 9; c.beginPath(); c.moveTo(x, H); c.lineTo(x + Math.cos(a) * H * 1.5, H + Math.sin(a) * H * 1.5); c.stroke(); } c.restore(); }
  function donker(){ const g = c.createRadialGradient(W / 2, H * .5, 0, W / 2, H * .5, Math.max(W, H) * .75); g.addColorStop(0, "#1D2230"); g.addColorStop(1, "#07080B"); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  function stralen(t, k = "255,211,0"){ c.save(); c.translate(W / 2, H * .5); c.rotate(RUSTIG ? 0 : t * .12); c.fillStyle = `rgba(${k},.11)`; for(let i = 0; i < 16; i++){ c.rotate(Math.PI / 8); c.beginPath(); c.moveTo(0, 0); c.lineTo(W + H, -(W + H) * .085); c.lineTo(W + H, (W + H) * .085); c.fill(); } c.restore(); }
  function fiets(p, x, y, s, t, o = {}){
    if(x < -120 || x > W + 160) return;
    F.renner(c, x, y, s, t * 7 + bib(p), t * 10, { frame:kl(p), trui:o.geel ? "#FFD300" : kl(p), huid:F.HUID[bib(p) % 4], helm:"#F2F3F5", label:kl(p), geel:o.geel, naam:p, bib:bib(p), tekst:o.tekst || p.toUpperCase(), juich:o.juich });
    if(foto[p] && o.bel !== false){ const na = o.bel === "achter", r = (na ? 21 : 27) * s, fx = na ? x - 56 * s : x + 15 * s, fy = na ? y - 32 * s : y - 60 * s - r - 34 * Math.max(.6, s * .7); c.save(); c.beginPath(); c.arc(fx, fy, r, 0, 7); c.fillStyle = kl(p); c.fill(); c.beginPath(); c.arc(fx, fy, r - 3, 0, 7); c.clip(); c.drawImage(foto[p], fx - r, fy - r, r * 2, r * 2); c.restore(); }
  }
  function finishlijn(x, y0, y1){ for(let y = y0, i = 0; y < y1; y += 10, i++) for(let k = 0; k < 3; k++){ c.fillStyle = (i + k) % 2 ? "#0B0C0E" : "#F2F3F5"; c.fillRect(x + k * 10, y, 10, 10); } }

  /* ===== scènes ===== */
  function maakScenes(){
    const s = [], gat0 = L.voorsprong(D.basis, M, C);
    s.push({ duur:7.5, zet(){ laag.innerHTML = `<div class="mid"><div id="tel"></div></div>`; A.zaal(.05); },
      teken(t){ donker(); stralen(t); const st = [[D.dagen.length, "etappes"], [D.dagen.reduce((a, d) => a + d.spellen.length, 0), "puzzels"], [P.length, "renners"], [1, "gele trui"]], i = Math.min(3, Math.floor(t / 1.6)); eens("t" + i, () => { $("#tel").innerHTML = `<p class="reus in ${i === 3 ? "geel" : ""}">${st[i][0]}<br>${st[i][1]}</p>`; A.boem(); schud(); if(i === 3){ flits(); confetti(80); A.juich(); } }); } });
    /* de maand in twaalf tellen */
    const cum = []; D.voor.reduce((a, d) => { const n = {}; P.forEach(p => n[p] = a[p] + d.totaal[p]); cum.push(n); return n; }, Object.fromEntries(P.map(p => [p, 0])));
    s.push({ duur:15, zet(){ laag.innerHTML = `<h2 class="kop">De maand in vijftien tellen</h2><p class="zin" id="md"></p>`; A.zaal(.12); },
      teken(t){ const u = klem((t - 1) / 12.5) * (cum.length - 1), i = Math.floor(u), f = zacht(u - i), a = cum[i], b = cum[Math.min(i + 1, cum.length - 1)], tot = {}; P.forEach(p => tot[p] = a[p] + (b[p] - a[p]) * f); const min = Math.min(...Object.values(tot)), hz = H * .44; F.decor(c, W, H, t * 420, hz, t);
        P.slice().sort((x, y) => tot[y] - tot[x]).forEach(p => fiets(p, W * .84 - Math.sqrt((tot[p] - min) / 800) * W * .74, hz + (H * .87 - hz) * (.3 + .7 * (bib(p) / P.length)), klem(W / 1000, .62, 1.35), t * 1.6, { geel:tot[p] === min }));
        eens("d" + i, () => { const l = P.slice().sort((x, y) => a[x] - a[y]); $("#md").textContent = `${Number(D.voor[i].datum.slice(8))} december · ${l[0]} in het geel, ${l[1]} op ${mm(a[l[1]] - a[l[0]])}`; A.tik(); }); } });
    /* opkomst */
    s.push({ duur:P.length * 1.7 + .6, zet(){ laag.innerHTML = `<div class="mid" style="justify-content:flex-start;padding-top:5vh"><div id="ok"></div></div>`; A.zaal(.18); },
      teken(t){ const l = L.rang(D.basis, D.zegesVoor, P).map(r => r.p).reverse(), i = Math.min(l.length - 1, Math.floor(t / 1.7)), p = l[i], hz = H * .5; F.decor(c, W, H, t * 160, hz, t); eens("o" + i, () => { $("#ok").innerHTML = `<p class="reus in" style="color:${kl(p)}">${esc(p)}</p><p class="zin op" style="margin-inline:auto">${esc(BIJ[p] || "")} · ${l.length - i}e, ${D.zegesVoor[p]} ${D.zegesVoor[p] === 1 ? "ritzege" : "ritzeges"}</p>`; A.hoorn(); }); fiets(p, W * (-.15 + (i === l.length - 1 ? .63 : 1.3) * zacht((t - i * 1.7) / 1.7)), H * .86, klem(W / 520, 1.5, 2.8), t * 1.5, { bel:false, juich:i === l.length - 1 }); } });
    /* affiche */
    const wd = [M, C].map(p => L.optellen(D.voor, P, "Tango")[p]);
    s.push({ duur:4.5, zet(){ laag.innerHTML = `<div class="mid"><div class="vs"><div class="l">${portret(M)}<p class="kop" style="color:${kl(M)}">${esc(M)}</p></div><p class="reus in geel" style="animation-delay:1.3s;font-size:clamp(44px,10vw,150px)">vs</p><div class="r">${portret(C)}<p class="kop" style="color:${kl(C)}">${esc(C)}</p></div></div>
      <div class="tape op" style="animation-delay:2s"><b>${D.basis[M]} s</b><span>totaaltijd</span><b>${D.basis[C]} s</b><b>${D.zegesVoor[M]}</b><span>ritzeges</span><b>${D.zegesVoor[C]}</b><b>${wd[0]} s</b><span>op Tango</span><b>${wd[1]} s</b></div>
      <p class="zin op geel" style="animation-delay:2.6s">${gatZin(D.basis)}. Bij gelijke tijd tellen de ritzeges.</p></div>`; A.zaal(.2); },
      teken(t){ donker(); stralen(t); if(t > .5) eens("a", () => { A.boem(); schud(); }); if(t > 1.05) eens("b", () => { A.boem(); schud(); }); if(t > 1.5) eens("c", () => { flits(); A.hoorn(); vuurwerk(W * .25); vuurwerk(W * .75); }); } });
    D.orde.forEach((g, k) => { s.push(race(g, k)); if(k < D.orde.length - 1) s.push(weg(g, k)); });
    s.push(winnaar(), truien(), podium(), slot());
    return s;
  }
  const stand = tot => { const r = L.rang(tot, D.zeges, P); return `<div class="stand">${r.map((x, i) => `<span style="--q:${kl(x.p)}">${i + 1} ${esc(x.p)} ${i ? "+" + mm(x.t - r[0].t) : mm(x.t)}</span>`).join("")}</div>`; };

  /* één spel: de klok loopt, iedereen finisht op zijn eigen tijd. In het laatste spel loopt er een deadline. */
  function race(g, k){
    const slotspel = k === D.orde.length - 1, voor = D.na[k], T = g.eff, max = Math.max(...P.map(p => T[p])), eerst = T[M] <= T[C] ? M : C, tweede = eerst === M ? C : M, gelijk = T[M] === T[C];
    const dl = L.deadline(voor, D.zeges, tweede, eerst, T[eerst]), INTRO = slotspel ? 6 : 3, open = slotspel && !gelijk && dl >= T[eerst];
    const uit = {}, n1 = slotspel ? 9 : 0, n2 = open ? klem((Math.min(T[tweede], dl + 1) - T[eerst]) * 1.1, 3.5, 11) : 0, n2b = open ? Math.max(0, T[tweede] - dl - 1) * .12 : 0, na = slotspel ? 2.5 : 0;
    /* showtijd → stopwatch */
    const klok = t => { t -= INTRO; if(t <= 0) return 0; if(!slotspel) return Math.min(max, max * t / 8.5); if(t < n1) return T[eerst] * t / n1; t -= n1;
      if(open){ const q = Math.min(T[tweede], dl + 1); if(t < n2) return T[eerst] + (q - T[eerst]) * t / n2; t -= n2; if(t < n2b) return q + (T[tweede] - q) * t / n2b; t -= n2b; return T[tweede] + Math.max(0, max - T[tweede]) * klem(t / na); }
      return T[eerst] + (max - T[eerst]) * klem(t / 3.5); };
    const duur = INTRO + (slotspel ? n1 + (open ? n2 + n2b : 3.5) + na : 8.5) + .8, [tk] = TR[g.spel], nodig = (() => { const l = kop(voor) || M, a = l === M ? C : M; return `${a} moet ${sec(L.deadline(voor, D.zeges, l, a, 100) - 100 + 1)} sneller zijn dan ${l}`; })();
    return { duur, zet(){ P.forEach(p => delete uit[p]); laag.innerHTML = `<div class="mid" id="intro"><p class="zin op">${slotspel ? "Het allerlaatste spel van de Tour" : `Spel ${k + 1} van ${D.orde.length}`}</p><h2 class="reus in" style="color:${tk}">${esc(g.spel)}</h2><p class="${slotspel ? "kop geel" : "zin"} op" style="animation-delay:.8s">${esc(slotspel ? nodig : gatZin(voor))}</p></div><div id="kopje" hidden class="renk"><div><h2 class="kop" style="color:${tk}">${esc(g.spel)}</h2><p class="zin" id="rz" style="margin-top:4px">&nbsp;</p><div id="in" class="stand los"></div></div><p class="klok" id="kl">0</p></div>`; A.boem(); A.zaal(slotspel ? .02 : .14); if(slotspel) A.roffel(5.5); },
      teken(t, dt){ const T0 = klok(t), hz = H * .36, xF = W * .82; if(t < INTRO){ donker(); if(!slotspel) stralen(t); else { const h = Math.floor(t / .95); eens("h" + h, () => A.hart()); } return; }
        eens("start", () => { $("#intro").hidden = true; $("#kopje").hidden = false; $("#rz").innerHTML = "En ze zijn weg!"; A.hoorn(); A.zeg(slotspel ? `Het laatste spel: ${g.spel}! En ze zijn weg!` : `${g.spel}! En ze zijn weg!`); A.zaal(slotspel ? .1 : .22); if(slotspel) schud(); });
        F.decor(c, W, H, RUSTIG ? 0 : t * 300, hz, t); finishlijn(xF + 24, hz + 4, H);
        const rest = P.filter(p => p !== M && p !== C);
        /* vaste banen, zodat de volgorde niets verraadt */
        const vast = [...rest, C, M];
        vast.forEach((p, i) => { const duo = p === M || p === C, u = klem(T0 / T[p]), a = Math.sin(bib(p) * 2.4 + k) * .55, f = u + a * Math.sin(6.283 * u) / 6.283, s = duo ? klem(W / 720, .78, 1.75) : klem(W / 1250, .55, 1.02), y = hz + (H - 74 - hz) * [.17, .31, .45, .59, .79, 1][i + 6 - vast.length], binnen = T0 >= T[p];
          if(binnen) uit[p] = (uit[p] || 0) + dt;
          const x = W * .13 + (xF - W * .13) * f + (duo ? 0 : (uit[p] || 0) * W * .3);
          if(binnen) eens("f" + p, () => { A.bel(); $("#in").insertAdjacentHTML("beforeend", `<span class="in" style="--q:${kl(p)}">${esc(p)} ${T[p]}${g.raw[p] == null ? " straf" : ""}</span>`); if(duo){ schud(); vuurwerk(xF, y - 60); } });
          fiets(p, x, y, s, binnen ? 0 : t, { geel:p === kop(voor), tekst:binnen ? `${p.toUpperCase()}  ${T[p]}` : p.toUpperCase(), juich:binnen && duo, bel:"achter" }); });
        const toonT = Math.floor(T0 + 1e-6); $("#kl").textContent = toonT; eens("s" + toonT, () => A.tik());
        if(T0 >= T[eerst]){ const zin = $("#rz");
          if(open){ eens("dl", () => { A.zaal(.03); A.zeg(`${eerst} is binnen! ${tweede} moet uiterlijk op ${dl} finishen!`); zin.innerHTML = `<b>${esc(eerst)} is binnen in ${T[eerst]}!</b> <span class="geel">${esc(tweede)} moet uiterlijk op ${dl} binnen zijn.</span>`; });
            if(T0 < T[tweede]){ const h = Math.floor(t / .62); eens("hh" + h, () => A.hart()); $("#kl").style.color = T0 > dl - 1.5 ? "#FF5964" : "var(--geel)"; if(T0 > dl + .999) eens("te laat", () => { zin.innerHTML = `<b class="geel">De tijd is om!</b>`; A.boem(); flits(); schud(); }); }
            else eens("klaar", () => { A.zeg(T[tweede] <= dl ? "Op tijd! Op tijd!" : "Te laat! Het is voorbij!"); zin.innerHTML = `<b class="geel">${esc(tweede)}: ${T[tweede]}. ${T[tweede] <= dl ? "Op tijd!" : "Te laat!"}</b>`; A.juich(); A.zaal(.3); flits(); }); }
          else if(T0 >= T[tweede]) eens("uit", () => { const d = T[tweede] - T[eerst]; zin.innerHTML = `<b>${gelijk ? `${esc(M)} en ${esc(C)}: allebei ${T[M]}!` : `${esc(eerst)} pakt ${sec(d)} op ${esc(tweede)}`}</b>`; A.juich(); });
          else if(!gelijk) eens("een", () => { zin.innerHTML = `<b>${esc(eerst)} is binnen in ${T[eerst]}!</b>`; }); }
      } };
  }
  /* de weg: hoe ver liggen Matta en Corne nu uit elkaar? */
  function weg(g, k){
    const a = L.voorsprong(D.na[k], M, C), b = L.voorsprong(D.na[k + 1], M, C), wissel = kop(D.na[k]) !== kop(D.na[k + 1]), px = () => Math.min(W * .62 / Math.max(Math.abs(a), Math.abs(b), 4), W * .06);
    const tr = best(D.trui[g.spel]), nt = D.trui[g.spel].find(x => !tr.includes(x.p)), dagw = Math.min(...P.map(p => g.eff[p]));
    return { duur:6.2, zet(){ laag.innerHTML = `<p class="zin" style="margin:0">Na ${esc(g.spel)} · virtueel klassement</p><h2 class="kop" id="gt"></h2><p class="zin" id="wz">&nbsp;</p>${stand(D.na[k])}`; A.zaal(.12); },
      teken(t){ const f = zacht((t - 1.2) / 2.8), v = a + (b - a) * f, hz = H * .42, q = px(); F.decor(c, W, H, t * 260, hz, t);
        /* meetlint in seconden */
        const xm = W * .5 + v * q / 2, xc = W * .5 - v * q / 2, y = H - (W < 640 ? 196 : 118), st = [1, 2, 5, 10, 20, 50].find(z => z * q > 46) || 50, ach = Math.min(xm, xc);
        c.fillStyle = "#FFD300"; c.fillRect(ach, hz + 14, Math.abs(xm - xc), 6); c.font = `800 ${klem(W / 60, 14, 22)}px "Barlow Condensed",sans-serif`; c.textAlign = "center"; for(let i = 0; i * st <= Math.abs(v) + .01; i++){ c.fillRect(ach + i * st * q - 1.5, hz + 8, 3, 18); if(i) c.fillText(i * st + " s", ach + i * st * q, hz + 44); } c.textAlign = "start";
        const s = klem(W / 620, .85, 1.95); fiets(C, xc - 15 * s, y - 34 * s, s * .94, t, { geel:v < 0 }); fiets(M, xm - 15 * s, y + 14, s, t, { geel:v > 0 });
        const n = Math.round(Math.abs(v)); eens("g" + Math.round(v), () => { $("#gt").innerHTML = n ? `<span style="color:${kl(v > 0 ? M : C)}">${esc(v > 0 ? M : C)}</span> +${mm(n)}` : "Gelijk!"; if(t > 1.2) A.tik(); });
        if(t > 4) eens("uitslag", () => { const nk = kop(D.na[k + 1]); A.zeg(wissel && nk ? `Wissel aan kop! ${nk} rijdt in het geel!` : `${gatZin(D.na[k + 1])}.`); if(wissel){ A.sirene(); schud(); flits(); A.juich(); } $("#wz").innerHTML = `${wissel ? `<b class="geel">Wissel! ${esc(kop(D.na[k + 1]) || "Niemand")} rijdt virtueel in het geel. </b>` : ""}${esc(namen(P.filter(p => g.eff[p] === dagw)))} ${P.filter(p => g.eff[p] === dagw).length > 1 ? "waren" : "was"} het snelst in ${dagw}.<br>${TR[g.spel][1]}: <b>${esc(namen(tr))}</b>${nt ? `, met ${sec(nt.t - D.trui[g.spel][0].t)} voorsprong op ${esc(nt.p)}` : ""}.`; laag.querySelector(".stand").outerHTML = stand(D.na[k + 1]); }); } };
  }
  function winnaar(){
    const w = D.rang.filter(r => r.pos === 1).map(r => r.p), tweede = D.rang.find(r => r.pos > 1), v = tweede ? tweede.t - D.rang[0].t : 0;
    return { duur:8, zet(){ laag.innerHTML = ""; A.zaal(0, .2); A.roffel(2.6); }, teken(t, dt){ if(t < 2.8){ c.fillStyle = "#000"; c.fillRect(0, 0, W, H); eens("stil", () => { laag.innerHTML = `<div class="mid"><p class="kop op">De winnaar van de Tour van december is</p></div>`; }); return; }
      eens("boem", () => { A.zeg(`${namen(w)}! ${namen(w)} wint de Tour van december!`, 1.4); flits(); schud(); A.boem(); A.fanfare(); A.juich(); A.zaal(.35); confetti(400); for(let i = 0; i < 5; i++) vuurwerk();
        laag.innerHTML = `<div class="mid"><div class="in" style="display:flex;gap:16px">${w.map(p => portret(p)).join("")}</div><p class="reus in geel" style="animation-delay:.15s">${w.map(esc).join(" & ")}</p><p class="zin op" style="animation-delay:.8s">${w.length > 1 ? "Gedeelde winst! Alles is gelijk, tot en met de ritzeges." : v ? `Wint na ${D.dagen.length} etappes met ${v < 60 ? sec(v) : mm(v)} voorsprong op ${esc(tweede.p)}.` : `Precies gelijk met ${esc(tweede.p)} na ${mm(D.rang[0].t)}. De ritzeges beslissen: ${D.zeges[w[0]]} tegen ${D.zeges[tweede.p]}.`}</p></div>`; });
      donker(); stralen(t); lasers(t); if(Math.floor(t * 1.6) % 2) eens("v" + Math.floor(t * 1.6), () => vuurwerk()); if(!RUSTIG && Math.random() < dt * 40) confetti(2); } };
  }
  const SH = "M10 4 L13 3 Q16 7 19 3 L22 4 L30 10 L26 15 L23 13 L23 29 L9 29 L9 13 L6 15 L2 10 Z";
  const shirt = g => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${SH}" fill="${TR[g][0]}"/>${g === "Queens" ? [[12,10],[20,10],[16,17],[12,23],[20,23]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3" fill="#D7263D"/>`).join("") : ""}</svg>`;
  function truien(){
    const v = L.SPELLEN.map(g => [shirt(g), TR[g][1] + " · " + g, namen(best(D.trui[g])), D.trui[g][0].t + " s"]), z = Math.max(...P.map(p => D.zeges[p])), l = D.rang.at(-1), wie4 = D.rang[3], wie5 = D.rang[4];
    v.push([shirt("Geel"), "Dagzege laatste etappe", namen(best(D.dag)), mm(D.dag[0].t)], [shirt("Geel"), "Meeste ritzeges", namen(P.filter(p => D.zeges[p] === z)), z + " keer"]);
    if(wie5) v.push([`<svg viewBox="0 0 32 32" aria-hidden="true"><text x="16" y="25" text-anchor="middle" font-size="27" font-weight="900" font-family="Barlow Condensed" fill="#F2F3F5">4</text></svg>`, "Plek vier", wie4.p, wie5.t - wie4.t ? `${sec(wie5.t - wie4.t)} voor ${wie5.p}` : `gelijk met ${wie5.p}`]);
    v.push([`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 5Q16 1 20 5" fill="none" stroke="#A3A9B3" stroke-width="1.6"/><rect x="10" y="6" width="12" height="3" fill="#A3A9B3"/><rect x="11" y="9" width="10" height="15" rx="2" fill="#D7263D"/><rect x="10" y="24" width="12" height="3" fill="#A3A9B3"/></svg>`, "Rode lantaarn", l.p, "+" + mm(l.t - D.rang[0].t)]);
    return { duur:v.length * .7 + .5, zet(){ laag.innerHTML = `<div class="mid"><h2 class="kop">De truien</h2><div class="truien">${v.map((x, i) => `<div class="op" style="animation-delay:${i * .7}s">${x[0]}<small>${esc(x[1])}</small><b>${esc(x[2])}</b><small>${esc(x[3])}</small></div>`).join("")}</div></div>`; A.zaal(.15); }, teken(t){ donker(); const i = Math.min(v.length - 1, Math.floor(t / .7)); eens("i" + i, () => { A.bel(); if(i === v.length - 1) A.hoorn(); }); } };
  }
  function podium(){
    const top = D.rang.slice(0, 3), KR = ["Meer rook!","Nog meer rook!","NOG MEER ROOK!","Dit kan rokeriger!","MEER! ROOK!","Bel de brandweer maar vast!"]; let n = 0;
    return { duur:4, zet(){ laag.innerHTML = `<h2 class="kop" style="text-align:center">Het podium</h2><div class="kn" style="margin-top:12px"><button class="groot" id="rk" type="button">Meer rook!</button></div>`; $("#rk").onclick = () => { n++; pluim(RUSTIG ? 6 : 14 + n * 7); A.knal(); if(n > 2) schud(); if(n > 3) vuurwerk(); $("#rk").textContent = `${KR[n % KR.length]} ×${n}`; }; n = 0; A.fanfare(); A.zaal(.3); confetti(240); },
      teken(t, dt){ donker(); stralen(t); lasers(t); const b = Math.min(W * .28, 280), h = H * .2, s = klem(W / 620, .8, 1.9); [[1, -1, .72], [2, 1, .5], [0, 0, 1]].forEach(([i, z, f]) => { const r = top[i]; if(!r) return; const q = zacht(t * 1.2 - (2 - i) * .4), x = W / 2 + z * b * 1.04, y = H - 70 - h * f * q; c.fillStyle = i ? "#2C323D" : "#FFD300"; c.fillRect(x - b / 2, y, b, H - y); c.fillStyle = i ? "#F2F3F5" : "#0B0C10"; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.font = `900 italic ${h * .42}px "Barlow Condensed",sans-serif`; c.fillText(r.pos, x, y + h * .4); c.textAlign = "start"; if(q > .9) fiets(r.p, x - 8 * s, y, s * (i ? .85 : 1), 0, { geel:r.pos === 1, juich:true }); });
        if(!RUSTIG && Math.random() < dt * 25) confetti(2); if(Math.floor(t / 1.8) % 2) eens("w" + Math.floor(t / 1.8), () => vuurwerk()); if(Math.random() < dt * 3) pluim(1); } };
  }
  function slot(){
    return { duur:1, zet(){ if(!PROEF) try{ localStorage.setItem("tdl-finale-gezien", SLOT); }catch(e){}
      laag.innerHTML = `<div class="mid"><h2 class="kop">Eindstand december</h2><table>${D.rang.map(r => `<tr><td>${r.pos}</td><td>${esc(r.p)}</td><td>${mm(r.t)}</td><td>${r.t - D.rang[0].t ? "+" + mm(r.t - D.rang[0].t) : ""}</td></tr>`).join("")}</table><p class="zin">Morgen staat iedereen weer op nul. En dan telt Sumbreak mee.</p><div class="kn"><button type="button" id="weer">Nog een keer</button><a class="knop" href="./">Naar het dashboard</a></div></div>`; $("#weer").onclick = () => PROEF ? location.reload() : ga(0); A.zaal(.06); }, teken(t){ donker(); stralen(t); } };
  }

  /* ===== wachtkamer ===== */
  function wacht(fout){
    const rest = START - Date.now(), mag = PROEF || rest <= 0, b = binnen(), alles = compleet();
    laag.innerHTML = `<div class="mid"><p class="zin op">${PROEF ? "Generale repetitie" : "Tour van december · etappe 31"}</p><h1 class="kop">${mag ? "De eindshow" : "De eindshow begint over"}</h1>${mag ? "" : `<p class="klok geel" id="af"></p>`}
      <div class="kn">${mag && rijen.length ? `<button class="groot" id="go" type="button">${PROEF ? "Start de proefrit" : alles ? "Start de show" : "Start toch vast"}</button>` : ""}${PROEF ? "" : `<a class="knop" href="?proef">Proefrit bekijken</a>`}</div>
      ${PROEF ? `<p class="klein">De laatste etappe is hier verzonnen, elke keer anders. De echte tijden worden niet gebruikt.</p>` : `<p class="binnen">Tijden binnen: ${b.map(([g, n]) => `<span>${g} ${n}/${P.length}</span>`).join("")}</p>`}
      ${mag && !PROEF && rijen.length && !alles ? `<p class="klein">Nog niet alles is ingevuld. Wie een spel mist, krijgt de straftijd.</p>` : ""}${fout ? `<p class="klein">${esc(fout)}</p>` : ""}
      <div class="fk">${[M, C].map(p => `<label class="knop">Foto ${esc(p)} ${foto[p] ? "wijzigen" : "kiezen"}<input type="file" accept="image/*" data-p="${esc(p)}" id="foto-${esc(p)}"></label>`).join("")}</div><p class="klein">Een foto die je hier kiest, blijft op dit apparaat.</p></div>`;
    laag.querySelectorAll("input[type=file]").forEach(i => i.onchange = () => kiesFoto(i.dataset.p, i.files[0]));
    const go = $("#go"); if(go) go.onclick = begin; tik();
  }
  function tik(){ const e = $("#af"); if(!e) return; const s = Math.max(0, Math.ceil((START - Date.now()) / 1000)), d = Math.floor(s / 3600); e.textContent = `${d ? d + ":" : ""}${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; if(!s) wacht(); }
  setInterval(() => { if(nr < 0) tik(); }, 500);
  async function ververs(){ if(nr >= 0 || PROEF) return; const oud = JSON.stringify(binnen()); try{ await haal(); if(nr < 0 && oud !== JSON.stringify(binnen())) wacht(); }catch(e){} }
  setInterval(ververs, 20000);
  async function begin(){
    A.start(); const go = $("#go"); go.disabled = true;
    try{ if(!PROEF){ if(Date.now() < START) return; await haal(); } D = bereken(PROEF ? proefRijen() : rijen); scenes = maakScenes(); $("#balk").innerHTML = scenes.map(() => "<i></i>").join(""); ga(0); }
    catch(e){ console.error(e); nr = -1; wacht(`Starten lukt niet: ${e.message}.`); }
  }

  /* ===== regie ===== */
  function ga(i){ if(i < 0 || i >= scenes.length) return; nr = i; ooit = {}; t0 = 0; keer = 0; vonk = []; rook = []; $("#verder").hidden = i === scenes.length - 1; $("#terug").hidden = false; document.querySelectorAll("#balk i").forEach((b, k) => b.classList.toggle("af", k <= i)); laag.scrollTop = 0; scenes[i].zet(); }
  const klaar = () => nr >= 0 && keer >= scenes[nr].duur;
  const verder = () => { if(klaar()) ga(nr + 1); };
  $("#verder").onclick = verder; $("#terug").onclick = () => ga(nr - 1);
  $("#geluid").onclick = e => { const b = e.currentTarget, a = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", a); b.textContent = a ? "Geluid aan" : "Geluid uit"; A.zet(a); };
  if(!document.documentElement.requestFullscreen) $("#vol").hidden = true;
  $("#vol").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  addEventListener("keydown", e => { if(nr < 0) return; if(e.key === "ArrowRight" || (e.key === " " && !e.target.closest("button,a"))){ e.preventDefault(); verder(); } else if(e.key === "ArrowLeft") ga(nr - 1); });
  function kader(ms){
    const dt = Math.min(.05, (ms - vorige) / 1000 || 0), r = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight; vorige = ms;
    if(w !== W || h !== H || cv.width !== Math.round(w * r)){ W = w; H = h; cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
    c.setTransform(r, 0, 0, r, 0, 0); c.textBaseline = "alphabetic";
    if(nr < 0){ const hz = H * .72, t = ms / 1000; F.decor(c, W, H, RUSTIG ? 0 : t * 90, hz, t); P.forEach((p, i) => fiets(p, W * (.08 + .84 * i / Math.max(1, P.length - 1)), H - 84 + (i % 2) * 12, klem(W / 1100, .42, 1.1), RUSTIG ? 0 : t, { bel:false })); c.fillStyle = "rgba(11,12,16,.66)"; c.fillRect(0, 0, W, H); }
    else { t0 += dt; keer = t0; scenes[nr].teken(t0, dt); }
    effecten(dt); $("#verder").classList.toggle("klaar", klaar()); $("#verder").hidden = nr < 0 || nr === scenes.length - 1; $("#terug").hidden = nr < 1;
    requestAnimationFrame(kader);
  }
  if(location.hash === "#test") window.Finale = { ga, get nr(){ return nr; }, get D(){ return D; }, get n(){ return scenes.length; }, spring:t => { t0 = t; }, duur:() => scenes[nr].duur };
  $("#proef").hidden = !PROEF; document.body.classList.toggle("oefen", PROEF); wacht("Scores laden…"); requestAnimationFrame(kader);
  haal().then(() => wacht()).catch(e => { console.error(e); wacht("De scores zijn nu niet te laden. Ververs de pagina om het opnieuw te proberen."); });
})();
