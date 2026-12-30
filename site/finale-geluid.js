/* Geluid van de eindshow. Commentaar en publiek staan als fragmenten in finale/stem.bin (register: finale/stem.json,
   gemaakt met scripts/maak_commentaar.py en maak_publiek.py). Helikopter, koebellen, toeters, motoren en muziek
   maakt de browser zelf. */
(() => {
  let a = null, uit = null, sfeer = null, praat = null, ruis = null, zaal = null, wild = null, feest = null, bons = null, gat = null, dof = null, heli = null, aan = true;
  let reg = null, bin = null, nu = null; const buf = new Map(), teller = {}, log = [];

  /* ===== fragmenten ===== */
  const laden = (async () => {
    try{
      if(window.STEM){ reg = window.STEM.reg; bin = Uint8Array.from(atob(window.STEM.bin), x => x.charCodeAt(0)).buffer; return; }
      const v = (document.currentScript?.src || document.querySelector('script[src*="finale-geluid"]')?.src || "").split("?")[1] || "";
      reg = await (await fetch("finale/stem.json?" + v)).json(); const r = await fetch("finale/stem.bin?" + v); if(!r.ok) throw new Error("stem.bin " + r.status); bin = await r.arrayBuffer();
    }catch(e){ console.warn("Commentaar niet geladen, de show gaat door zonder stem.", e); reg = reg || {}; }
  })();
  function haal(k){
    if(!bin || !reg[k]) return Promise.resolve(null);
    if(!buf.has(k)){ const [i, n] = reg[k]; buf.set(k, new Promise(ok => a.decodeAudioData(bin.slice(i, i + n), ok, () => ok(null)))); if(buf.size > 45) buf.delete(buf.keys().next().value); }
    return buf.get(k);
  }
  const len = k => reg?.[k]?.[2] || 0;
  async function speel(k, g = 1, doel = sfeer, lus = false){ if(!a) return null; const b = await haal(k); if(!b) return null; const s = a.createBufferSource(), v = a.createGain(); s.buffer = b; s.loop = lus; v.gain.value = g; s.connect(v); v.connect(doel); s.start(); return { s, v }; }

  function start(){
    if(a){ a.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
    a = new AC(); uit = a.createGain(); uit.gain.value = aan ? .74 : 0; const lim = a.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 12; lim.release.value = .12; const plafond = a.createGain(); plafond.gain.value = .62; lim.connect(plafond); plafond.connect(uit); uit.connect(a.destination);
    /* de stem heeft een eigen begrenzer, zodat het publiek hem nooit wegdrukt */
    const lim2 = a.createDynamicsCompressor(); lim2.threshold.value = -6; lim2.ratio.value = 12; lim2.connect(uit);
    sfeer = a.createGain(); dof = a.createBiquadFilter(); dof.type = "lowpass"; dof.frequency.value = 18000; gat = a.createBiquadFilter(); gat.type = "peaking"; gat.frequency.value = 1700; gat.Q.value = .6; sfeer.connect(gat); gat.connect(dof); dof.connect(lim);
    /* hartslag en klok gaan buiten het publiek om: die blijven vol en scherp als de rest stilvalt */
    bons = a.createGain(); bons.gain.value = 1.25; bons.connect(lim2); praat = a.createGain(); praat.gain.value = 1.35; praat.connect(lim2);
    ruis = a.createBuffer(1, a.sampleRate * 3, a.sampleRate); const d = ruis.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    zaal = a.createGain(); zaal.gain.value = 0; zaal.connect(sfeer);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = ruis; s.loop = true; f.type = "bandpass"; f.frequency.value = 800; f.Q.value = .5; g.gain.value = .1; s.connect(f); f.connect(g); g.connect(zaal); s.start();
    wild = a.createGain(); wild.gain.value = 0; wild.connect(sfeer); laden.then(() => { speel("p_zaal", 2.6, zaal, true); speel("p_wild", 3.1, wild, true); speel("p_feest", 2.7, feest, true); }); feest = a.createGain(); feest.gain.value = 0; feest.connect(sfeer);
    /* helikopter: laag gerommel dat elf keer per seconde klapt */
    const h = a.createBufferSource(), hf = a.createBiquadFilter(), hm = a.createGain(), lfo = a.createOscillator(), lg = a.createGain(); heli = a.createGain(); heli.gain.value = 0;
    h.buffer = ruis; h.loop = true; hf.type = "lowpass"; hf.frequency.value = 340; hf.Q.value = 2; hm.gain.value = .5; lfo.type = "sawtooth"; lfo.frequency.value = 11; lg.gain.value = -.5; lfo.connect(lg); lg.connect(hm.gain); h.connect(hf); hf.connect(hm); hm.connect(heli); heli.connect(sfeer); h.start(); lfo.start();
  }

  /* ===== commentator: hogere voorrang breekt in, gelijke voorrang sluit aan, lagere valt weg ===== */
  async function zeg(ks, voorrang = 1, wacht = 0){
    ks = [].concat(ks).filter(k => { const ok = !reg || reg[k]; if(!ok) console.warn("geen opname:", k); return k && ok; }); if(!a || !ks.length) return;
    const n = a.currentTime; let begin = n + wacht;
    if(nu && n < nu.tot - .15){ if(voorrang < nu.voorrang) return; if(voorrang === nu.voorrang){ if(nu.tot - n > 3.4) return; begin = Math.max(begin, nu.tot + .06); } else stil(.07); }
    ks = ks.map(andere);   // pas kiezen als de zin echt uitgesproken wordt
    const duur = ks.reduce((t, k) => t + len(k) + .06, 0), groep = nu && nu.tot > n ? nu.groep : { s:[], weg:false };
    const ik = nu = { voorrang, tot:begin + duur, groep }; log.push([ks.join("+"), Math.round(n * 10) / 10]);
    const bs = await Promise.all(ks.map(haal)); if(groep.weg) return;
    let t = Math.max(begin, a.currentTime + .01); sfeer.gain.cancelScheduledValues(n); /* het publiek maakt ruimte in de toonhoogte van de stem, maar blijft verder gewoon doorgaan */
    sfeer.gain.setTargetAtTime(voorrang > 1 ? .46 : .58, t, .05); gat.gain.cancelScheduledValues(n); gat.gain.setTargetAtTime(-11, t, .05);
    bs.forEach(b => { if(!b) return; const s = a.createBufferSource(), v = a.createGain(); s.buffer = b; s.connect(v); v.connect(praat); s.start(t); groep.s.push({ s, v }); t += b.duration + .02; });
    ik.tot = t; sfeer.gain.setTargetAtTime(1, t, .2); gat.gain.setTargetAtTime(0, t, .2);
  }
  function stil(f = .15){ if(!a || !nu) return; const n = a.currentTime; nu.groep.weg = true; nu.groep.s.forEach(({ s, v }) => { v.gain.setTargetAtTime(0, n, f / 3); try{ s.stop(n + f); }catch(e){} }); nu = null; gat.gain.cancelScheduledValues(n); gat.gain.setTargetAtTime(0, n, .2); sfeer.gain.cancelScheduledValues(n); sfeer.gain.setTargetAtTime(1, n, .2); }
  const bezig = () => !!(a && nu && a.currentTime < nu.tot - .15);
  /* Steeds een andere zin. Een stapel per soort (over_, kop_, aanval_, ...), gedeeld door alle renners: pas als alle
     varianten geweest zijn begint het opnieuw, en nooit twee keer dezelfde achter elkaar. */
  function trek(soort, n){ const s = teller[soort] ||= { over:[], vorig:0 }; let i = s.over.findIndex(x => x <= n && x !== s.vorig);
    if(i < 0){ s.over = Array.from({ length:n }, (_, q) => q + 1); for(let q = n; --q > 0;){ const r = Math.floor(Math.random() * (q + 1)); [s.over[q], s.over[r]] = [s.over[r], s.over[q]]; } i = n > 1 && s.over[0] === s.vorig ? 1 : 0; }
    return s.vorig = s.over.splice(i, 1)[0]; }
  const aantal = f => { let n = 0; while(reg?.[f(n + 1)]) n++; return n; };
  const wissel = (k, n = 1) => k + trek(k.split("_")[0] + "#", aantal(i => k + i) || n);
  const andere = k => { const n = aantal(i => i < 2 ? k : k + "~" + i); if(n < 2) return k; const i = trek(k.split("_")[0], n); return i < 2 ? k : k + "~" + i; };

  /* ===== bouwstenen ===== */
  function toon(f, t, d, type = "sawtooth", g = .16, f2, doel = sfeer){
    if(!a) return; const o = a.createOscillator(), v = a.createGain(), n = a.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, n); if(f2) o.frequency.exponentialRampToValueAtTime(f2, n + d);
    v.gain.setValueAtTime(.0001, n); v.gain.exponentialRampToValueAtTime(g, n + .02); v.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(v); v.connect(doel); o.start(n); o.stop(n + d + .05);
  }
  function sis(t, d, g, freq = 1500, type = "lowpass", f2, op = 0){
    if(!a) return; const s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain(), n = a.currentTime + t; s.buffer = ruis; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, n); if(f2) f.frequency.exponentialRampToValueAtTime(f2, n + d);
    v.gain.setValueAtTime(op ? .0001 : g, n); if(op) v.gain.exponentialRampToValueAtTime(g, n + op); v.gain.exponentialRampToValueAtTime(.0001, n + d); s.connect(f); f.connect(v); v.connect(sfeer); s.start(n, Math.random()); s.stop(n + d);
  }
  /* aangehouden akkoord van strijkers en koor, met een trage aanzet */
  function akkoord(fs, t, d, g = .05){
    if(!a) return; const n = a.currentTime + t, f = a.createBiquadFilter(), v = a.createGain(); f.type = "lowpass"; f.frequency.setValueAtTime(500, n); f.frequency.linearRampToValueAtTime(2600, n + d * .7); v.gain.setValueAtTime(.0001, n); v.gain.exponentialRampToValueAtTime(g, n + Math.min(.5, d * .3)); v.gain.setValueAtTime(g, n + d * .8); v.gain.exponentialRampToValueAtTime(.0001, n + d + .4); f.connect(v); v.connect(sfeer);
    fs.forEach(x => [-7, 0, 6].forEach(c => { const o = a.createOscillator(); o.type = "sawtooth"; o.frequency.value = x; o.detune.value = c; o.connect(f); o.start(n); o.stop(n + d + .5); }));
  }
  const pauk = (t, f = 73) => { toon(f, t, .9, "sine", .7, f * .7); sis(t, .12, .25, 400); };

  window.Geluid = {
    start, laden, len:k => { let m = len(k); for(let i = 2; reg?.[k + "~" + i]; i++) m = Math.max(m, len(k + "~" + i)); return m; }, zeg, stil, bezig, wissel, log, heeft:k => !!reg?.[k],
    zet(x){ aan = x; if(uit) uit.gain.setTargetAtTime(x ? .74 : 0, a.currentTime, .02); },
    zaal(g, t = 1){ if(a) zaal.gain.setTargetAtTime(g, a.currentTime, t / 3); },
    /* schreeuwende menigte, los van het rustige publiek */
    wild(g, t = 1){ if(a) wild.gain.setTargetAtTime(g, a.currentTime, t / 3); },
    /* supportersvak met trommels en spreekkoor */
    feest(g, t = 1){ if(a) feest.gain.setTargetAtTime(g, a.currentTime, t / 3); },
    /* alles behalve het commentaar klinkt even dof en ver weg */
    demp(x, t = .5){ if(a) dof.frequency.setTargetAtTime(x ? 260 : 18000, a.currentTime, t / 3); },
    helikopter(g, t = 2){ if(a) heli.gain.setTargetAtTime(g, a.currentTime, t / 3); },
    boem(){ toon(130, 0, 1.1, "sine", .9, 28); sis(0, .8, .5, 700); },
    tik(){ toon(1500, 0, .05, "square", .04); },
    bel(){ toon(1320, 0, .5, "triangle", .2); toon(1980, 0, .35, "sine", .1); },
    /* de bel voor de volgende ronde */
    rondebel(n = 5){ for(let i = 0; i < n; i++) [[523, 1.6, .22], [1247, 1.2, .14], [1865, .8, .09], [2790, .5, .05]].forEach(([f, d, g]) => toon(f, i * .42, d, "sine", g)); },
    koebellen(n = 14){ for(let i = 0; i < n; i++){ const t = i * .13 + Math.random() * .08, b = [540, 610, 720][i % 3]; [[1, .12], [1.51, .08], [2.32, .04]].forEach(([m, g]) => toon(b * m, t, .28, "square", g * .5)); } },
    toeter(){ [311, 392, 466].forEach(f => { toon(f, 0, .28, "sawtooth", .1); toon(f, .36, .9, "sawtooth", .1); }); },
    /* de reclamekaravaan: een vrolijk toeterriedeltje */
    karavaan(){ [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { toon(f, i * .15, i === 5 ? .6 : .14, "sawtooth", .09); toon(f * 1.26, i * .15, i === 5 ? .6 : .14, "square", .03); }); },
    /* motor die langsrijdt: toon zakt zodra hij voorbij is */
    motor(){ [92, 138, 185].forEach((f, i) => { if(!a) return; const o = a.createOscillator(), v = a.createGain(), n = a.currentTime; o.type = "sawtooth"; o.frequency.setValueAtTime(f * 1.15, n); o.frequency.linearRampToValueAtTime(f * 1.2, n + 1); o.frequency.exponentialRampToValueAtTime(f * .8, n + 1.7); v.gain.setValueAtTime(.0001, n); v.gain.exponentialRampToValueAtTime(.11 / (i + 1), n + 1.2); v.gain.exponentialRampToValueAtTime(.0001, n + 2.8); o.connect(v); v.connect(sfeer); o.start(n); o.stop(n + 3); }); },
    straaljagers(){ sis(0, 5.5, .75, 300, "bandpass", 1500, 2.2); sis(.3, 5, .6, 900, "lowpass", 160, 2); toon(70, .4, 4.5, "sawtooth", .12, 44); },
    ratel(d = 1.4){ for(let t = 0; t < d; t += .034) sis(t, .012, .13, 5200, "highpass"); },
    /* camera van de finishfoto */
    sluiter(){ sis(0, .03, .5, 5200, "highpass"); sis(.09, .04, .4, 3600, "highpass"); toon(2300, .02, .05, "square", .07); },
    hart(){ toon(62, 0, .2, "sine", .6, 40); toon(56, .22, .24, "sine", .45, 36); },
    /* de aftelfinale: boem-boem, steeds harder, en een klok die tikt en takt */
    hartslag(g = 1){ [[0, 1], [.2, .72]].forEach(([t, k]) => { toon(105, t, .2, "sine", g * k, 42, bons); toon(190, t, .07, "triangle", .5 * g * k, 70, bons); }); },
    tiktak(tak, g = .5){ const f = tak ? 780 : 1180; toon(f, 0, .07, "square", g * .5, f * .8, bons); toon(f * 2.4, 0, .03, "triangle", g, f * 2, bons); },
    hoorn(){ [220, 277, 330].forEach(f => toon(f, 0, .9, "sawtooth", .1)); },
    sirene(){ for(let i = 0; i < 4; i++){ toon(600, i * .32, .17, "square", .06); toon(850, i * .32 + .16, .17, "square", .06); } },
    roffel(d = 3){ for(let t = 0; t < d; t += .045) sis(t, .07, .06 + .2 * t / d, 2600, "bandpass"); },
    juich(g = 1){ speel("p_juich", 1.7 * g); if(!bin) sis(0, 2.8, .5, 1300, "bandpass"); },
    oh(){ speel("p_oh", 1.4); }, allez(){ speel("p_allez", 1.2); }, koor(p){ if(reg?.["p_koor_" + p]) speel("p_koor_" + p, 1.25); },
    knal(){ sis(0, .5, .28, 1100); toon(90, 0, .3, "sine", .3, 35); },
    /* eigen openingshymne: pauken, koorakkoorden en een stijgende melodie */
    hymne(){
      [[[147,220,294,370],0,1.9],[[196,247,294,392],1.9,1.9],[[165,247,330,392],3.8,1.9],[[220,277,330,440],5.7,1.7],[[147,220,294,370,587],7.4,3]].forEach(([f, t, d]) => { akkoord(f, t, d, .045); pauk(t); });
      [6.4, 6.65, 6.9, 7.15].forEach(t => pauk(t, 110)); [[587,0],[587,.95],[659,1.9],[784,2.85],[740,3.8],[659,4.75],[880,5.7],[1175,7.4]].forEach(([f, t], i) => toon(f, t, i === 7 ? 2.8 : 1, "triangle", .1));
    },
    fanfare(){ [[392,0,.16],[392,.18,.16],[392,.36,.16],[523,.54,.5],[659,.54,.5],[466,1.08,.4],[587,1.08,.4],[523,1.5,1.5],[659,1.5,1.5],[784,1.5,1.5],[1047,1.5,1.5]].forEach(([f, t, d]) => { toon(f, t, d, "sawtooth", .11); toon(f / 2, t, d, "square", .05); }); akkoord([262, 330, 392, 523], 1.5, 3, .04); [0, .54, 1.08, 1.5].forEach(t => pauk(t, 65)); }
  };
})();
