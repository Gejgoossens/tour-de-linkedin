/* Decor van de laatste etappe: avond in Parijs, de Champs-Élysées met de Arc de Triomphe, kasseien en straaljagers.
   `nabij` 0..1: hoe dicht het peloton bij de Arc is. */
(() => {
  const g2 = (c, x0, y0, x1, y1, ...s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach(([p, k]) => g.addColorStop(p, k)); return g; };
  const boog = (c, x, y, w, h) => { c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h + w / 2); c.arc(x, y - h + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w / 2, y); };
  function arc(c, x, y, h){
    const w = h * .92, k = g2(c, x - w / 2, 0, x + w / 2, 0, [0, "#B98D57"], [.5, "#F3D9A2"], [1, "#A87C4B"]);
    const gl = c.createRadialGradient(x, y - h * .5, 0, x, y - h * .5, h * 1.3); gl.addColorStop(0, "rgba(255,196,92,.42)"); gl.addColorStop(1, "rgba(255,196,92,0)"); c.fillStyle = gl; c.fillRect(x - h * 1.4, y - h * 1.8, h * 2.8, h * 1.9);
    c.fillStyle = k; c.beginPath(); c.rect(x - w / 2, y - h * .8, w, h * .8); boog(c, x, y, w * .32, h * .59); c.fill("evenodd");
    c.fillStyle = "rgba(60,34,20,.55)"; c.beginPath(); boog(c, x, y, w * .32, h * .59); c.fill();
    /* vlag onder de boog */
    ["#2557C7", "#F4F5F7", "#D7263D"].forEach((q, i) => { c.fillStyle = q; c.fillRect(x - w * .09 + i * w * .06, y - h * .5, w * .06, h * .3); });
    c.fillStyle = k; c.fillRect(x - w * .53, y - h * .84, w * 1.06, h * .05); c.fillRect(x - w * .5, y - h, w, h * .16); c.fillRect(x - w * .53, y - h * 1.01, w * 1.06, h * .03);
    c.fillStyle = "rgba(70,42,22,.5)"; for(let i = 0; i < 12; i++) c.fillRect(x - w * .47 + i * w * .081, y - h * .95, w * .045, h * .07);
    [-1, 1].forEach(z => { const px = x + z * w * .325; c.fillStyle = "rgba(70,42,22,.38)"; c.fillRect(px - w * .1, y - h * .43, w * .2, h * .3); c.fillStyle = "rgba(255,236,190,.5)"; c.fillRect(px - w * .1, y - h * .7, w * .2, h * .16); c.beginPath(); c.arc(px, y - h * .34, w * .035, 0, 7); c.rect(px - w * .03, y - h * .3, w * .06, h * .15); c.fill(); });
  }
  function eiffel(c, x, y, h, t){
    c.fillStyle = "#8A5E33"; c.beginPath(); c.moveTo(x - h * .2, y); c.quadraticCurveTo(x - h * .05, y - h * .35, x - h * .012, y - h * .93); c.lineTo(x, y - h); c.lineTo(x + h * .012, y - h * .93); c.quadraticCurveTo(x + h * .05, y - h * .35, x + h * .2, y); c.lineTo(x + h * .1, y); c.quadraticCurveTo(x, y - h * .2, x - h * .1, y); c.fill();
    c.fillRect(x - h * .125, y - h * .22, h * .25, h * .025); c.fillRect(x - h * .06, y - h * .46, h * .12, h * .02);
    for(let i = 0; i < 26; i++){ const v = (i * .618) % 1, b = h * .19 * (1 - v) ** 2.2, q = Math.sin(t * 7 + i * 2.4); if(q > .2){ c.fillStyle = `rgba(255,236,170,${q})`; c.fillRect(x + b * Math.sin(i * 5.1) - 1, y - h * v, 2.4, 2.4); } }
    c.save(); c.translate(x, y - h * .97); c.rotate(Math.sin(t * .5) * 1.1 - 1.57); c.fillStyle = g2(c, 0, 0, h * 1.8, 0, [0, "rgba(255,240,190,.4)"], [1, "rgba(255,240,190,0)"]); c.beginPath(); c.moveTo(0, 0); c.lineTo(h * 1.8, -h * .09); c.lineTo(h * 1.8, h * .09); c.fill(); c.restore();
  }
  function achter(nabij, midden){
    return (c, W, h, off, t) => {
      c.fillStyle = g2(c, 0, 0, 0, h, [0, "#0D1230"], [.5, "#33285C"], [.8, "#A34B5C"], [1, "#F29A55"]); c.fillRect(0, 0, W, h);
      c.fillStyle = "rgba(255,255,255,.7)"; for(let i = 0; i < 40; i++) c.fillRect((i * 197.3) % W, (i * 61.7) % (h * .45), 1.5, 1.5);
      const e = Math.min(h * .62, W * .3); eiffel(c, W * .1, h - 14, e, t);
      /* gevels, laag bij de Arc en hoger naar de randen */
      const x0 = W * midden, b = Math.max(52, W / 15);
      for(let i = -1; i < W / b + 2; i++){ const wi = Math.floor(off * .05 / b) + i, px = i * b - (off * .05) % b, d = Math.min(1, Math.abs(px + b / 2 - x0) / (W * .5)), hh = h * (.1 + .24 * d) + ((wi * 53) % 5 + 5) % 5 * 3;
        c.fillStyle = "#4A3A4E"; c.fillRect(px, h - hh, b + 1, hh); c.fillStyle = "#2B2A40"; c.beginPath(); c.moveTo(px, h - hh); c.lineTo(px + 7, h - hh - 13); c.lineTo(px + b - 7, h - hh - 13); c.lineTo(px + b, h - hh); c.fill();
        for(let r = 0; r * 17 < hh - 22; r++) for(let q = 0; q < 4; q++){ c.fillStyle = ((wi * 7 + r * 5 + q * 3) % 4 + 4) % 4 ? "rgba(255,206,120,.75)" : "rgba(20,18,36,.6)"; c.fillRect(px + b * (.12 + q * .22), h - hh + 8 + r * 17, b * .1, 9); } }
      arc(c, x0, h - 6, h * (.26 + .5 * nabij));
      /* platanen met lampjes */
      const s = 66; for(let i = -1; i < W / s + 2; i++){ const wi = Math.floor(off * .3 / s) + i, px = i * s - (off * .3) % s; c.fillStyle = "#2A1C1A"; c.fillRect(px - 2, h - 40, 4, 32); c.fillStyle = "#1D2B26"; c.beginPath(); c.arc(px, h - 47, 16, 0, 7); c.arc(px - 11, h - 39, 11, 0, 7); c.arc(px + 11, h - 39, 11, 0, 7); c.fill(); for(let q = 0; q < 7; q++){ c.fillStyle = Math.sin(t * 3 + wi * 3 + q) > -.3 ? "#FFE08A" : "#8B6A3A"; c.fillRect(px - 17 + (q * 13) % 35, h - 57 + (q * 7) % 24, 2.5, 2.5); }
        if(((wi % 3) + 3) % 3 === 0) ["#2557C7", "#F4F5F7", "#D7263D"].forEach((k, z) => { c.fillStyle = k; c.fillRect(px + s / 2 + z * 7, h - 66 + Math.sin(t * 4 + z + wi) * 1.5, 7, 14); }); }
    };
  }
  function decor(c, W, H, off, hz, t, nabij = .4, midden = .56){
    window.Fiets.decor(c, W, H, off, hz, t, achter(nabij, midden));
    c.fillStyle = g2(c, 0, 0, 0, hz, [0, "rgba(9,10,24,.78)"], [.62, "rgba(9,10,24,.5)"], [1, "rgba(9,10,24,0)"]); c.fillRect(0, 0, W, hz);   // tekst blijft leesbaar
    /* kasseien: rijen worden naar voren toe groter en schuiven sneller */
    let y = hz + 5, r = 0; c.lineWidth = 1.2; c.strokeStyle = "rgba(150,140,150,.2)"; c.beginPath();
    while(y < H){ const h = 7 + (y - hz) * .05, b = h * 2.3, o = (off * (.75 + .4 * (y - hz) / (H - hz)) + (r % 2) * b / 2) % b; c.moveTo(0, y); c.lineTo(W, y); for(let x = -o; x < W; x += b){ c.moveTo(x, y); c.lineTo(x, y + h); } y += h; r++; }
    c.stroke(); c.fillStyle = g2(c, 0, hz, 0, H, [0, "rgba(255,170,90,.16)"], [.5, "rgba(255,170,90,0)"]); c.fillRect(0, hz, W, H - hz);
  }
  /* acht straaljagers met blauw-wit-rode rook, u = 0..1 over het beeld */
  function jagers(c, W, y, u, s){
    const kop = W * (-.15 + 1.6 * u);
    for(let i = 0; i < 8; i++){ const r = Math.ceil(i / 2), z = i % 2 ? 1 : -1, x = kop - r * 34 * s, yy = y + z * r * 13 * s - u * 26 * s, k = i < 3 ? "244,245,247" : z < 0 ? "50,100,230" : "225,45,65", v = Math.max(0, x);
      c.fillStyle = g2(c, x - W * 1.1, 0, x, 0, [0, `rgba(${k},0)`], [1, `rgba(${k},.72)`]); c.beginPath(); c.moveTo(x - 10 * s, yy - 2 * s); c.lineTo(x - W * 1.1, yy - 15 * s + 26 * s); c.lineTo(x - W * 1.1, yy + 15 * s + 26 * s); c.lineTo(x - 10 * s, yy + 2 * s); c.fill();
      if(v < W + 40){ c.fillStyle = "#E9ECF2"; c.beginPath(); c.moveTo(x + 12 * s, yy); c.lineTo(x - 5 * s, yy - 9 * s); c.lineTo(x - 10 * s, yy); c.lineTo(x - 5 * s, yy + 9 * s); c.fill(); } }
  }
  /* de rode vod: opblaasboog boven de laatste kilometer */
  function vod(c, x, hz, H, W){
    const b = Math.min(300, W * .42), y = hz - Math.min(120, hz * .42), d = b * .1; c.fillStyle = "#D7263D"; c.beginPath(); c.roundRect(x, y, d, H * .96 - y, d / 2); c.roundRect(x + b, y - 14, d, hz + 30 - y, d / 2); c.fill(); c.beginPath(); c.roundRect(x, y - 16, b + d, d * 1.5, d / 2); c.fill();
    c.beginPath(); c.moveTo(x + b * .36, y); c.lineTo(x + b * .74, y); c.lineTo(x + b * .55, y + b * .3); c.fill(); c.fillStyle = "#fff"; c.font = `900 italic ${d * 1.05}px "Barlow Condensed",sans-serif`; c.textAlign = "center"; c.fillText("LAATSTE KILOMETER", x + b * .55, y - 16 + d * 1.13); c.textAlign = "start";
  }
  /* feest langs de kant, g = 0..1: springende rijen, grote vlaggen, fakkels en flitsende camera's */
  const KL = ["#FFD300", "#5AA2F0", "#F0525A", "#F2F3F5", "#3FBF7F", "#F07A1A", "#B39DDB"], HUID = ["#E8B894", "#D9A07A", "#C68B63", "#F0C8A8"];
  function feest(c, W, hz, off, t, g){
    if(g < .03) return; const st = 19, o = off * .7, y0 = hz - 8;
    for(let i = -2; i < W / st + 2; i++){ const w = Math.floor(o / st) + i, x = i * st - o % st, z = ((w * 53) % 11 + 11) % 11, hop = Math.abs(Math.sin(t * (6.2 + z * .13) + w * 1.7)) * 13 * g, y = y0 - hop, h = 17 + z % 5;
      c.fillStyle = KL[z % 7]; c.fillRect(x, y - h, 12, h + hop); c.strokeStyle = c.fillStyle; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x + 1, y - h + 3); c.lineTo(x - 3, y - h - 13 - 3 * Math.sin(t * 9 + w)); c.moveTo(x + 11, y - h + 3); c.lineTo(x + 15, y - h - 13 + 3 * Math.sin(t * 9 + w)); c.stroke();
      c.fillStyle = HUID[z % 4]; c.beginPath(); c.arc(x + 6, y - h - 5, 5, 0, 7); c.fill();
      if(z === 4){ const v = Math.sin(t * 3.4 + w) * .45, k = KL[(w % 7 + 7) % 7]; c.save(); c.translate(x + 6, y - h - 4); c.rotate(v); c.fillStyle = "#D9DCE0"; c.fillRect(-1, -46, 2.4, 46); c.fillStyle = k; c.beginPath(); c.moveTo(1, -46); for(let q = 0; q <= 4; q++) c.lineTo(1 + q * 9, -46 + Math.sin(t * 8 + q + w) * 3); for(let q = 4; q >= 0; q--) c.lineTo(1 + q * 9, -24 + Math.sin(t * 8 + q + w) * 3); c.fill(); c.restore(); }
      if(z === 9 && g > .3){ const fx = x + 15, fy = y - h - 16, r = 30 + 8 * Math.sin(t * 21 + w), q = c.createRadialGradient(fx, fy, 0, fx, fy, r); q.addColorStop(0, `rgba(255,226,170,${.95 * g})`); q.addColorStop(.25, `rgba(255,80,50,${.75 * g})`); q.addColorStop(1, "rgba(255,60,40,0)"); c.fillStyle = q; c.fillRect(fx - r, fy - r, 2 * r, 2 * r); for(let s = 1; s < 4; s++){ c.fillStyle = `rgba(255,120,95,${.11 * g})`; c.beginPath(); c.arc(fx - s * 12 + Math.sin(t * 2 + s + w) * 5, fy - s * 13, 9 + s * 5, 0, 7); c.fill(); } }
      if(Math.sin(w * 91.7 + Math.floor(t * 7) * 47.3) > 1 - .035 * g){ c.fillStyle = "#fff"; c.beginPath(); c.arc(x + 6, y - h - 6, 7, 0, 7); c.fill(); } }
    c.fillStyle = "#D9DCE0"; c.fillRect(0, hz - 8, W, 8); c.fillStyle = "#F0525A"; for(let x = -(off % 60); x < W; x += 60) c.fillRect(x, hz - 8, 30, 8);
  }
  window.Parijs = { decor, feest, jagers, vod, arc };
})();
