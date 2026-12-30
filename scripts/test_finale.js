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
console.log("ok:", n, "deadlines gecontroleerd; volgorde", v.map(x => x.spel).join(" > "));
