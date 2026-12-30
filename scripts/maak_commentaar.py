"""Neemt het commentaar van de eindshow op (alleen nodig als je commentaar_teksten.py wijzigt).
  pip install kokoro-onnx pyworld scipy soundfile imageio-ffmpeg
  python3 maak_commentaar.py <map met kokoro-v1.0.onnx en voices-v1.0.bin> <werkmap> [deel/totaal] [sleutel ...]
Daarna: python3 pak_commentaar.py <werkmap> ../site/finale
Een spraakmodel (Kokoro, Apache 2.0) leest de zin voor; daarna gaan toonhoogte, melodie en helderheid omhoog,
want harder praten klinkt hoger en scherper, niet alleen luider."""
import sys, os, hashlib
import numpy as np, onnxruntime as ort, pyworld as pw, soundfile as sf
from scipy.signal import butter, sosfilt
from kokoro_onnx import Kokoro
from commentaar_teksten import Z

STEM = {"G": ("bm_george", "en-gb"), "F": ("am_fenrir", "en-us"), "S": ("ff_siwis", "fr-fr")}
#        tempo, toon, melodie, helderheid (dB/octaaf boven 500 Hz), drive
KRACHT = {1: (1.0, 1.03, 1.15, 0.0, 1.0), 2: (1.14, 1.26, 1.45, 1.6, 2.2), 3: (1.08, 1.52, 1.5, 3.0, 4.0)}
KLANK = [("kˈɔːneɪ", "kɔːɹnˈeɪ"), ("kˈɔːɹneɪ", "kɔːɹnˈeɪ"), ("ɡˈiːjˈəʊ", "ɡˈiːjəʊ"), ("mˈatə", "mˈatɑː"), ("mˈæɾə", "mˈætɑː")]

def rek_klinker(f0, sp, ap, duur):
    """houdt de laatste klinker van een geschreeuwde naam `duur` seconden aan"""
    st = np.where(f0 > 0)[0]
    if len(st) < 30: return f0, sp, ap
    eind = st[-1]; begin = eind
    while begin > 0 and f0[begin - 1] > 0: begin -= 1
    begin = max(begin, eind - 44); a, b = begin + (eind - begin) // 4, eind - 4
    if b - a < 5: return f0, sp, ap
    n = max(b - a, int(duur * 200))
    idx = np.concatenate([np.arange(a), np.linspace(a, b, n), np.arange(b, len(f0))])
    i = np.clip(np.round(idx).astype(int), 0, len(f0) - 1)
    g = f0[i].copy(); u = np.arange(n); g[a:a + n] *= 1 + .1 * np.sin(np.pi * np.minimum(1, u / n * 1.15)) + .012 * np.sin(u * .19)   # uithaal met een beetje trilling
    return g, sp[i], ap[i]

def schreeuw(x, sr, kracht, rek):
    _, toon, melodie, helder, drive = KRACHT[kracht]
    x = x.astype(np.float64); f0, t = pw.harvest(x, sr, f0_floor=60, f0_ceil=500); f0 = pw.stonemask(x, f0, t, sr)
    sp = pw.cheaptrick(x, f0, t, sr); ap = pw.d4c(x, f0, t, sr)
    if rek: f0, sp, ap = rek_klinker(f0, sp, ap, rek)
    v = f0 > 0
    if v.any():
        l = np.log(f0[v]); g = np.median(l); f0 = f0.copy(); f0[v] = np.clip(np.exp(g + np.log(toon) + (l - g) * melodie), 70, 480)
    fr = np.linspace(0, sr / 2, sp.shape[1]); okt = np.log2(np.maximum(fr, 500) / 500); okt = np.minimum(okt, 3)
    sp = sp * 10 ** (helder * okt / 10)[None, :]
    y = pw.synthesize(f0, np.ascontiguousarray(sp), np.ascontiguousarray(ap), sr)
    y = sosfilt(butter(2, 110, "highpass", fs=sr, output="sos"), y); y /= np.abs(y).max() + 1e-9
    # compressie: omhullende gladstrijken, daarna zacht vervormen
    omh = np.sqrt(sosfilt(butter(1, 9, "lowpass", fs=sr, output="sos"), y ** 2).clip(1e-7)); y = y / (omh + .06) ** (.25 + .12 * kracht)
    y /= np.abs(y).max(); y = np.tanh(y * drive) / np.tanh(drive)
    # korte nagalm van een stadion
    n = int(sr * .09); e = np.zeros(len(y) + n * 4); e[:len(y)] += y
    for k, g in ((1, .13), (2, .07), (3, .04)): e[n * k:n * k + len(y)] += g * (kracht - .4) / 2 * y
    e /= np.sqrt((e ** 2)[np.abs(e) > .02].mean()); return np.tanh(e * .24)

def main():
    model, werk = sys.argv[1:3]; deel = sys.argv[3] if len(sys.argv) > 3 else "0/1"; alleen = sys.argv[4:]
    i, n = map(int, deel.split("/")); os.makedirs(werk, exist_ok=True)
    o = ort.SessionOptions(); o.intra_op_num_threads = 1 if n > 1 else 4
    k = Kokoro.from_session(ort.InferenceSession(f"{model}/kokoro-v1.0.onnx", o), f"{model}/voices-v1.0.bin")
    for j, (s, (stem, kr, tekst)) in enumerate(sorted(Z.items())):
        if j % n != i or (alleen and s not in alleen): continue
        h = hashlib.md5(repr((stem, kr, tekst, STEM[stem], KRACHT[kr], KLANK)).encode()).hexdigest()[:8]; uit = f"{werk}/{s}.wav"
        if os.path.exists(uit) and os.path.exists(uit + "." + h): continue
        naam, taal = STEM[stem]; f = k.tokenizer.phonemize(tekst, taal)
        for a, b in KLANK: f = f.replace(a, b)
        x, sr = k.create(f, voice=naam, speed=KRACHT[kr][0], is_phonemes=True)
        los = kr == 3 and (s.startswith(("naam_", "win_", "vs1")))
        y = schreeuw(x, sr, kr, 1.5 if s.startswith("win_") else .7 if los else .3 if kr == 3 else 0)
        nz = np.where(np.abs(y) > .015)[0]; y = y[max(0, nz[0] - 400):nz[-1] + 1500]; y[-1200:] *= np.linspace(1, 0, 1200)
        sf.write(uit, y, sr); open(uit + "." + h, "w").close()
if __name__ == "__main__": main()
