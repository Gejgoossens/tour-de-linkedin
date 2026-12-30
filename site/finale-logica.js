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
  function volgorde(basis, spellen, zeges, a, b){
    let beste = null, hoog = -Infinity;
    permutaties(spellen.map((_, i) => i)).forEach(v => {
      const tot = { [a]:basis[a], [b]:basis[b] }; let vorige = leider(tot, zeges, a, b), score = 0;
      v.forEach((i, k) => {
        const gat = Math.abs(tot[b] - tot[a]);
        if(k === v.length - 1) score -= gat * 3;
        tot[a] += spellen[i].eff[a]; tot[b] += spellen[i].eff[b];
        const nu = leider(tot, zeges, a, b);
        if(nu !== vorige) score += k === v.length - 1 ? 200 : 25;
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
  const api = { SPELLEN, bouw, optellen, ritzeges, rang, voorsprong, leider, volgorde, deadline };
  if(typeof module !== "undefined") module.exports = api; else root.FinaleLogica = api;
})(this);
