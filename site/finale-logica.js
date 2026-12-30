/* Rekenkern van de eindshow (finale.html): standen, beslissing bij gelijke tijd, volgorde van de spellen
   en de deadline in het laatste spel. Geen DOM, dus te testen met: node scripts/test_finale.js */
(function(root){
  const SPELLEN = ["Wend", "Patches", "Zip", "Tango", "Queens"];

  /* rijen [{datum,speler,spel,tijd}] → per dag per spel de tijden; gemist = langzaamste tijd van die dag + straf */
  function bouw(rijen, spelers, maand, slotDatum, straf = 10){
    const dag = {};
    rijen.forEach(r => {
      const t = Number(r.tijd), d = String(r.datum).slice(0, 10);
      if(d.slice(0, 7) !== maand || d > slotDatum || !SPELLEN.includes(r.spel) || !spelers.includes(r.speler) || !(t > 0)) return;
      ((dag[d] ||= {})[r.spel] ||= {})[r.speler] = t;
    });
    return Object.keys(dag).sort().map(d => {
      const spellen = SPELLEN.filter(s => dag[d][s]).map(spel => {
        const raw = dag[d][spel], max = Math.max(...Object.values(raw)), eff = {};
        spelers.forEach(p => eff[p] = raw[p] ?? max + straf);
        return { spel, raw, eff };
      });
      const totaal = {}; spelers.forEach(p => totaal[p] = spellen.reduce((a, g) => a + g.eff[p], 0));
      return { datum:d, spellen, totaal };
    });
  }
  function optellen(dagen, spelers, spel){
    const s = {}; spelers.forEach(p => s[p] = 0);
    dagen.forEach(d => d.spellen.forEach(g => { if(!spel || g.spel === spel) spelers.forEach(p => s[p] += g.eff[p]); }));
    return s;
  }
  function ritzeges(dagen, spelers){
    const z = {}; spelers.forEach(p => z[p] = 0);
    dagen.forEach(d => { const m = Math.min(...spelers.map(p => d.totaal[p])); spelers.forEach(p => { if(d.totaal[p] === m) z[p]++; }); });
    return z;
  }
  /* gele trui: laagste tijd, dan de meeste ritzeges. pos is gelijk als ook dat gelijk is. */
  function rang(tot, zeges, spelers){
    const a = spelers.map(p => ({ p, t:tot[p], z:zeges ? zeges[p] : 0 })).sort((x, y) => x.t - y.t || y.z - x.z || spelers.indexOf(x.p) - spelers.indexOf(y.p));
    a.forEach((r, i) => r.pos = i && a[i - 1].t === r.t && a[i - 1].z === r.z ? a[i - 1].pos : i + 1);
    return a;
  }
  /* > 0: a staat voor op b; bij gelijke tijd beslist het aantal ritzeges */
  const voorsprong = (tot, a, b) => tot[b] - tot[a];
  function leider(tot, zeges, a, b){ const g = voorsprong(tot, a, b); return g > 0 ? a : g < 0 ? b : zeges[a] > zeges[b] ? a : zeges[b] > zeges[a] ? b : null; }

  function permutaties(l){ return l.length < 2 ? [l] : l.flatMap((x, i) => permutaties([...l.slice(0, i), ...l.slice(i + 1)]).map(r => [x, ...r])); }
  /* de volgorde die het duel het langst openhoudt: omslag in het laatste spel, veel wissels, kleine gaten */
  /* De finale is het mooist als er in het laatste spel een deadline loopt: de ene is binnen en de ander moet nog op tijd
     komen. Kan dat voor het geel (a, b), dan gaat dat altijd voor. Een deadline om plek vier (paar4) is mooi meegenomen. */
  function staatOpen(tot, zeges, g, x, y){
    const Tx = g.eff[x], Ty = g.eff[y]; if(Tx === Ty) return null; const e = Tx < Ty ? x : y, w = e === x ? y : x, dl = deadline(tot, zeges, w, e, g.eff[e]);
    return dl >= g.eff[e] ? { eerst:e, wie:w, dl, venster:dl + 1 - g.eff[e], marge:Math.abs(g.eff[w] - dl - .5) } : null;
  }
  const mooi = o => 60 - Math.min(40, o.marge * 3) - (o.venster < 3 ? 12 : o.venster > 14 ? Math.min(20, o.venster - 14) : 0);
  function volgorde(basis, spellen, zeges, a, b, paar4){
    let beste = null, hoog = -Infinity;
    permutaties(spellen.map((_, i) => i)).forEach(v => {
      const tot = { ...basis }; let vorige = leider(tot, zeges, a, b), score = 0;
      v.forEach((i, k) => {
        const gat = Math.abs(tot[b] - tot[a]);
        if(k === v.length - 1) score -= gat * 3;
        const vr = { ...tot }, v4 = paar4 && Math.sign(voorsprong(tot, ...paar4)); Object.keys(tot).forEach(p => { if(p in spellen[i].eff) tot[p] += spellen[i].eff[p]; });
        if(paar4 && Math.sign(voorsprong(tot, ...paar4)) !== v4) score += 8;
        const nu = leider(tot, zeges, a, b);
        if(nu !== vorige) score += k === v.length - 1 ? 200 : 25;
        if(k === v.length - 1){ /* staat er na de eerste finish nog een deadline open? dat is het mooiste slot */
          const g = staatOpen(vr, zeges, spellen[i], a, b), h = paar4 && staatOpen(vr, zeges, spellen[i], ...paar4);
          if(g) score += 20000 + mooi(g) * 4; else score -= Math.abs(spellen[i].eff[a] - spellen[i].eff[b]) * 2;
          if(h) score += 150 + mooi(h);   // plek vier rijdt een eigen rit, dus dat kan er mooi bij
        }
        if(k < v.length - 1) score -= Math.abs(tot[b] - tot[a]);
        vorige = nu;
      });
      if(score > hoog){ hoog = score; beste = v; }
    });
    return beste.map(i => spellen[i]);
  }
  /* de laatste hele seconde waarop `wie` nog wint van `ander`, die al binnen is in tAnder */
  function deadline(tot, zeges, wie, ander, tAnder){
    const gelijk = tot[ander] + tAnder - tot[wie];
    return zeges[wie] > zeges[ander] ? gelijk : gelijk - 1;
  }
  /* is de trui van dit spel nog spannend? Een jager telt mee als die het gat deze maand al eens op één dag goedmaakte */
  function truiStrijd(voor, spelers, spel){
    const s = optellen(voor, spelers, spel), r = spelers.map(p => ({ p, t:s[p] })).sort((x, y) => x.t - y.t), l = r[0];
    const jagers = r.slice(1).map(x => ({ p:x.p, gat:x.t - l.t, kan:Math.max(...voor.flatMap(d => d.spellen.filter(g => g.spel === spel).map(g => g.eff[l.p] - g.eff[x.p]))) })).filter(x => x.kan >= x.gat);
    return jagers.length ? { leider:l.p, jagers:jagers.slice(0, 2), stand:s } : null;
  }

  /* ===== verloop van één race =====
     De stopwatch loopt niet even snel: rond een finish vertraagt hij. Tot vlak voor de streep rijdt iedereen in één
     groep en wisselt de kop; dat gewoel hangt alleen af van `zaad`, niet van de uitslag. Dan sprint iedereen mee om de
     winst (sprint 1). Zit het duel daar niet bij de winnaars, dan volgt later hun eigen sprint (sprint 2). */
  const klem = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), zacht = x => { x = klem(x); return x * x * (3 - 2 * x); };
  function getal(s){ let h = 2166136261; for(const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; }
  const SPRINT = 2.6, SAMEN = .4;
  function verloop(T, spelers, [a, b], { zaad = "", aanloop = 13, grens = null } = {}){
    const eerst = T[a] <= T[b] ? a : b, tweede = eerst === a ? b : a, open = grens != null && T[a] !== T[b] && grens >= T[eerst], q = open ? Math.min(T[tweede], grens + 1) : null;
    /* het aftellen: per seconde een eigen tempo. Dat hangt alleen af van hoeveel tijd er nog is, dus het verraadt niet of het lukt. */
    const n0 = open ? grens + 1 - T[eerst] : 0, laat = klem(9 / Math.max(1, n0), 1.7, 3.4), vroeg = klem(7 / Math.max(1, n0 - 5), .3, 1.3), tel = v => grens + 1 - v <= 5 ? laat : vroeg;
    const punten = [...new Set([...spelers.map(p => T[p]), ...(open ? Array.from({ length:q - T[eerst] }, (_, i) => T[eerst] + i + 1) : [])])].sort((x, y) => x - y), k = [[0, 0], [aanloop, punten[0]]];
    punten.slice(1).forEach((u, i) => { const v = punten[i], d = u - v;
      const s = open && v >= T[eerst] && u <= q ? tel(v) * d : open && u <= T[tweede] && v >= q ? klem(d * .15, .8, 2.5) : u === T[eerst] ? klem(d * .5, 3, 4.2) : !open && v >= T[eerst] && u <= T[tweede] ? klem((T[tweede] - T[eerst]) * .6, 2.4, 9) * d / (T[tweede] - T[eerst]) : klem(d * .45, 1.7, 2.5);
      k.push([k.at(-1)[0] + s, u]); });
    /* na de winnaar moet er tijd zijn voor een eigen sprint van het duel */
    const u0 = punten[0], apart = T[eerst] > u0;
    if(apart){ const n = k.findIndex(z => z[1] === T[eerst]), nu = k[n][0] - aanloop, f = Math.max(1, 7.6 / nu); for(let i = k.length - 1; i > 1; i--) k[i][0] += i <= n ? (k[i][0] - aanloop) * (f - 1) : nu * (f - 1); }
    const om = (x, i, j) => { const n = k.findIndex(z => z[i] >= x); if(n < 0) return k.at(-1)[j]; if(!n) return k[0][j]; const [p, r] = [k[n - 1], k[n]]; return p[j] + (r[j] - p[j]) * (x - p[i]) / (r[i] - p[i] || 1); };
    const klok = t => om(t, 0, 1), S = {}; spelers.forEach(p => S[p] = om(T[p], 1, 0));
    const f = getal(zaad + "duel") * 6.283, f2 = getal(zaad + "tempo") * 6.283, w = {}; spelers.forEach(p => w[p] = [getal(zaad + p) * 6.283, getal(p + zaad) * 6.283]);
    /* > 0: a rijdt voor b */
    const duel = t => .05 * Math.sin(2.05 * t + f) + .022 * Math.sin(5.1 * t + f2);
    const groep = t => .13 + .55 * zacht(t / aanloop) + .04 * klem((t - aanloop) / 12);
    const wiebel = (p, t) => zacht(t / 1.5) * (p === a ? duel(t) : p === b ? -duel(t) : .06 * Math.sin(1.1 * t + w[p][0]) + .03 * Math.sin(2.7 * t + w[p][1]) - .012);
    const los = (p, t) => groep(t) + wiebel(p, t), winst = aanloop, start1 = winst - SPRINT, start2 = S[eerst] - SPRINT;
    /* van x naar de streep (1) in `duur` seconden */
    const jaag = (x, u) => { u = klem(u) ** 1.6; return x * (1 - u) + u; };
    const kraak = (x, t, br, eind) => { const kr = x + (Math.max(x, .955) - x) * (1 - Math.exp(-(t - br) * .9)), e = klem((t - (eind - .45)) / .45); return kr + (1 - kr) * e * e; };
    /* sprint 1, en wie niet wint valt terug in de groep */
    function eersteDeel(p, t){
      if(t < start1) return los(p, t); const br = winst - SAMEN, x = jaag(los(p, start1), (Math.min(t, br) - start1) / SPRINT); if(t < br) return x;
      return x + (.77 + .8 * wiebel(p, t) - x) * zacht((t - br) / 2.4);
    }
    function plek(p, t){
      if(t >= S[p]) return 1;
      if(T[p] === u0) return t < start1 ? los(p, t) : jaag(los(p, start1), (t - start1) / SPRINT);
      if(p !== a && p !== b){ const d = Math.min(1.6, S[p] - winst + SAMEN - .05), j = S[p] - d; return t < j ? eersteDeel(p, t) : jaag(eersteDeel(p, j), (t - j) / d); }
      if(!apart){ const br = winst - SAMEN; return t < br ? eersteDeel(p, t) : kraak(eersteDeel(p, br), t, br, S[p]); }
      if(t < start2) return eersteDeel(p, t);
      const x0 = eersteDeel(p, start2), br = S[eerst] - SAMEN; if(p === eerst || S[tweede] - S[eerst] < .05 || t < br) return jaag(x0, (t - start2) / SPRINT);
      return kraak(jaag(x0, (br - start2) / SPRINT), t, br, S[p]);
    }
    return { eerst, tweede, open, apart, klok, plek, S, duel, winst, start1, start2, winnaars:spelers.filter(p => T[p] === u0), samen:SAMEN, duur:k.at(-1)[0] };
  }
  const api = { truiStrijd, staatOpen, verloop,  SPELLEN, bouw, optellen, ritzeges, rang, voorsprong, leider, volgorde, deadline };
  if(typeof module !== "undefined") module.exports = api; else root.FinaleLogica = api;
})(this);
