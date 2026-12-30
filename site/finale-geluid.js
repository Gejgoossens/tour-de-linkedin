/* Geluid van de eindshow, volledig in de browser gemaakt (geen geluidsbestanden). */
(() => {
  let a = null, uit = null, ruis = null, zaal = null, aan = true;
  function start(){
    if(a){ a.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
    a = new AC(); uit = a.createDynamicsCompressor(); const v = a.createGain(); v.gain.value = aan ? .8 : 0; uit.connect(v); v.connect(a.destination); uit.v = v;
    ruis = a.createBuffer(1, a.sampleRate * 3, a.sampleRate); const d = ruis.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    /* publiek: gefilterde ruis die blijft doorlopen */
    const s = a.createBufferSource(), f = a.createBiquadFilter(); zaal = a.createGain(); s.buffer = ruis; s.loop = true; f.type = "bandpass"; f.frequency.value = 900; f.Q.value = .6; zaal.gain.value = 0; s.connect(f); f.connect(zaal); zaal.connect(uit); s.start();
  }
  function toon(f, t, d, type = "sawtooth", g = .16, f2){
    if(!a) return; const o = a.createOscillator(), v = a.createGain(), n = a.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, n); if(f2) o.frequency.exponentialRampToValueAtTime(f2, n + d);
    v.gain.setValueAtTime(.0001, n); v.gain.exponentialRampToValueAtTime(g, n + .02); v.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(v); v.connect(uit); o.start(n); o.stop(n + d + .05);
  }
  function sis(t, d, g, freq = 1500, type = "lowpass"){
    if(!a) return; const s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain(), n = a.currentTime + t; s.buffer = ruis; f.type = type; f.frequency.value = freq;
    v.gain.setValueAtTime(g, n); v.gain.exponentialRampToValueAtTime(.0001, n + d); s.connect(f); f.connect(v); v.connect(uit); s.start(n, Math.random()); s.stop(n + d);
  }
  window.Geluid = {
    start, zet(x){ aan = x; if(!x && window.speechSynthesis) speechSynthesis.cancel(); if(uit) uit.v.gain.value = x ? .8 : 0; },
    zaal(g, t = 1){ if(a) zaal.gain.setTargetAtTime(g, a.currentTime, t / 3); },
    /* commentaarstem, alleen als het apparaat een Nederlandse stem heeft */
    zeg(tekst, wacht = 0){
      const s = window.speechSynthesis; if(!a || !aan || !s) return;
      const stem = s.getVoices().find(v => /^nl/i.test(v.lang)); if(!stem) return;
      setTimeout(() => { if(!aan) return; s.cancel(); const u = new SpeechSynthesisUtterance(tekst); u.voice = stem; u.lang = stem.lang; u.rate = 1.12; u.pitch = 1.1; s.speak(u); }, wacht * 1000);
    },
    boem(){ toon(130, 0, 1.1, "sine", .9, 28); sis(0, .8, .5, 700); },
    tik(){ toon(1500, 0, .05, "square", .06); },
    bel(){ toon(1320, 0, .5, "triangle", .2); toon(1980, 0, .35, "sine", .1); },
    hart(){ toon(62, 0, .2, "sine", .8, 40); toon(56, .22, .24, "sine", .6, 36); },
    hoorn(){ [220, 277, 330].forEach(f => toon(f, 0, .9, "sawtooth", .1)); },
    sirene(){ for(let i = 0; i < 4; i++){ toon(600, i * .32, .17, "square", .07); toon(850, i * .32 + .16, .17, "square", .07); } },
    roffel(d = 3){ for(let t = 0; t < d; t += .045) sis(t, .07, .08 + .22 * t / d, 2600, "bandpass"); },
    juich(){ sis(0, 2.8, .5, 1300, "bandpass"); sis(.1, 2.5, .3, 2600, "bandpass"); },
    knal(){ sis(0, .5, .3, 1100); toon(90, 0, .3, "sine", .3, 35); },
    fanfare(){ [[392,0,.16],[392,.18,.16],[392,.36,.16],[523,.54,.5],[659,.54,.5],[466,1.08,.4],[587,1.08,.4],[523,1.5,1.5],[659,1.5,1.5],[784,1.5,1.5],[1047,1.5,1.5]].forEach(([f, t, d]) => { toon(f, t, d, "sawtooth", .11); toon(f / 2, t, d, "square", .05); }); }
  };
})();
