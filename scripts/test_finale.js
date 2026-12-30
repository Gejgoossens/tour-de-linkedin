/* Test de rekenkern van de eindshow: node scripts/test_finale.js */
const F = require("../site/finale-logica.js"), assert = require("assert");
const P = ["Matta", "Bouw", "Corne"], rij = (datum, speler, spel, tijd) => ({ datum, speler, spel, tijd });
const d = F.bouw([rij("2026-12-01","Matta","Zip",5), rij("2026-12-01","Corne","Zip",8), rij("2026-11-30","Matta","Zip",99),
  rij("2026-12-02","Matta","Zip",9), rij("2026-12-02","Bouw","Zip",9), rij("2026-12-02","Corne","Zip",6), rij("2027-01-01","Matta","Zip",1)], P, "2026-12", "2026-12-31");
assert.deepStrictEqual(d.map(x => x.datum), ["2026-12-01", "2026-12-02"]);
assert.strictEqual(d[0].totaal.Bouw, 18, "gemist = langzaamste + 10");
const tot = F.optellen(d, P), z = F.ritzeges(d, P);
assert.deepStrictEqual(tot, { Matta:14, Bouw:27, Corne:14 });
assert.deepStrictEqual(F.rang(tot, z, P).map(r => r.pos), [1, 1, 3], "alles gelijk = gedeeld");
assert.strictEqual(F.leider(tot, { Matta:10, Corne:8 }, "Matta", "Corne"), "Matta", "ritzeges beslissen");
/* deadline klopt voor elke combinatie met het echte klassement */
let n = 0;
for(let gat = -12; gat <= 12; gat++) for(let t = 5; t < 40; t += 7) for(const zeges of [{ M:10, C:8 }, { M:9, C:10 }]) for(const [w, a] of [["M","C"],["C","M"]]) for(let tw = 1; tw < 60; tw++){
  const b = { M:100, C:100 + gat }, na = { ...b }; na[a] += t; na[w] += tw;
  assert.strictEqual(F.leider(na, zeges, w, a) === w, tw <= F.deadline(b, zeges, w, a, t)); n++;
}
/* volgorde: zelfde spellen, en een omslag in het laatste spel als dat kan */
const sp = [["Wend",20,25],["Zip",9,5],["Tango",40,30],["Queens",10,18],["Patches",8,9]].map(([spel, M, C]) => ({ spel, eff:{ M, C } }));
const v = F.volgorde({ M:100, C:102 }, sp, { M:10, C:8 }, "M", "C");
assert.deepStrictEqual(v.map(x => x.spel).sort(), sp.map(x => x.spel).sort());
/* verloop van een race: klok en finish kloppen, en vóór de sprint verraadt het beeld niets */
const Q = ["M", "C", "X", "Y"]; let races = 0, gelijkOp = 0, wissels = 0;
for(let i = 0; i < 400; i++){
  const T = Object.fromEntries(Q.map((p, j) => [p, 5 + (i * (7 + j * 6) + j * 11) % (i % 3 ? 40 : 9)])), grens = i % 2 ? Math.min(T.M, T.C) + i % 9 - 2 : null, r = F.verloop(T, Q, ["M", "C"], { zaad:"r" + i, grens });
  const om = F.verloop({ ...T, M:T.C, C:T.M }, Q, ["M", "C"], { zaad:"r" + i, grens });
  const ander = F.verloop({ M:T.X, C:T.Y, X:T.C, Y:T.M }, Q, ["M", "C"], { zaad:"r" + i }); if(r.apart) assert(r.start2 > r.winst + 2, "tijd voor een tweede sprint");
  let vk = 0, s = Math.sign(r.duel(1.5));
  for(let t = 0; t <= r.duur + .01; t += .05){ const k = r.klok(t); assert(k >= vk - 1e-9); vk = k;
    Q.forEach(p => { const x = r.plek(p, t); assert(x <= 1 + 1e-9 && x > 0, `${p} ${t} ${x}`); if(t < r.S[p] - 1e-6) assert(x < 1, "niet te vroeg over de streep"); });
    if(t < r.S[r.eerst] - r.samen) ["M", "C"].forEach(p => assert(Math.abs(r.plek(p, t) - om.plek(p, t)) < 1e-9, "beeld is hetzelfde als de uitslag omgekeerd is"));
    if(t < r.winst - r.samen) Q.forEach(p => assert(Math.abs(r.plek(p, t) - ander.plek(p, t)) < 1e-9, "tot vlak voor de streep kan iedereen nog winnen"));
    if(t) Q.forEach(p => assert(Math.abs(r.plek(p, t) - r.plek(p, t - .05)) < .075, `geen sprongen: ${p} ${t}`));
    if(t > 1.5 && t < r.start1 && Math.sign(r.duel(t)) !== s){ s = -s; wissels++; } }
  Q.forEach(p => assert(Math.abs(r.klok(r.S[p]) - T[p]) < 1e-6)); races++;
  if(T.M !== T.C && r.plek(r.eerst, r.start1) > r.plek(r.tweede, r.start1)) gelijkOp++;
}
assert(gelijkOp / races > .38 && gelijkOp / races < .62, "wie voorligt bij de sprint wint niet vaker: " + gelijkOp / races);
assert(wissels / races > 4, "genoeg wisselingen aan kop");
console.log("ok:", races, "races; koploper bij de sprint wint", Math.round(100 * gelijkOp / races) + "%;", (wissels / races).toFixed(1), "wisselingen per race");
console.log("ok:", n, "deadlines gecontroleerd; volgorde", v.map(x => x.spel).join(" > "));

/* aftelfinale: kan er in het laatste spel een deadline lopen, dan kiest de volgorde daar altijd voor; geel gaat voor plek vier */
let geel = 0, vier = 0, geen = 0; const zg = { M:10, C:8, X:3, Y:0 }, S5 = ["Wend", "Patches", "Zip", "Tango", "Queens"];
for(let i = 0; i < 1500; i++){
  const w = (p, j) => 5 + (i * (3 + p * 5 + j) + p * 17 + j * 23 + (i >> 3) * (p + 1)) % 37, dag = S5.map((spel, j) => ({ spel, eff:Object.fromEntries(Q.map((p, q) => [p, w(q, j)])) })), b = { M:3387, C:3389, X:4066, Y:4061 };
  const kan = (x, y) => dag.some(g => { const vr = { ...b }; dag.forEach(h => { if(h !== g) Q.forEach(p => vr[p] += h.eff[p]); }); return F.staatOpen(vr, zg, g, x, y); });
  const o = F.volgorde(b, dag, zg, "M", "C", ["Y", "X"]), l = o.at(-1), vr = { ...b }; o.slice(0, -1).forEach(h => Q.forEach(p => vr[p] += h.eff[p]));
  const g = F.staatOpen(vr, zg, l, "M", "C"), h = F.staatOpen(vr, zg, l, "X", "Y"); assert.strictEqual(!!g, kan("M", "C"), "finale om het geel als het kan"); if(g) geel++; else { assert.strictEqual(!!h, kan("X", "Y")); h ? vier++ : geen++; }
  if(g){ /* het tempo van de klok verraadt niet of het lukt: op tijd en te laat lopen tot de finish gelijk */
    const T1 = { ...l.eff, X:200, Y:201, [g.wie]:g.dl }, T2 = { ...T1, [g.wie]:g.dl + 9 }, r1 = F.verloop(T1, Q, ["M", "C"], { zaad:i, grens:g.dl }), r2 = F.verloop(T2, Q, ["M", "C"], { zaad:i, grens:g.dl });
    for(let t = 0; t < r1.S[g.wie] - .5; t += .2){ assert(Math.abs(r1.klok(t) - r2.klok(t)) < 1e-9); assert(Math.abs(r1.plek(g.wie, t) - r2.plek(g.wie, t)) < 1e-9, "beeld verraadt niets"); } }
}
console.log("ok: aftelfinale om het geel", geel, "keer, om plek vier", vier, "keer, geen van beide", geen, "keer");
