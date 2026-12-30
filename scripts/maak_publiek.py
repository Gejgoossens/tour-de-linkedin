"""Maakt het publiek van de eindshow uit losse stemmen: python3 maak_publiek.py <map met kokoro-bestanden> <werkmap>"""
import sys, os
import numpy as np, onnxruntime as ort, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, resample
from kokoro_onnx import Kokoro
from maak_commentaar import rek_klinker, KLANK
import pyworld as pw
SR = 24000; R = np.random.default_rng(31)
model, werk = sys.argv[1:3]; os.makedirs(werk + "/publiek", exist_ok=True)
o = ort.SessionOptions(); o.intra_op_num_threads = 2
k = Kokoro.from_session(ort.InferenceSession(f"{model}/kokoro-v1.0.onnx", o), f"{model}/voices-v1.0.bin")
STEM = [("ff_siwis", "fr-fr"), ("am_adam", "en-us"), ("am_fenrir", "en-us"), ("am_puck", "en-us"), ("bm_lewis", "en-gb"), ("bm_daniel", "en-gb"), ("af_bella", "en-us"), ("af_nicole", "en-us"), ("bf_emma", "en-gb"), ("af_sky", "en-us")]
def roep(tekst, stem, taal, rek=0, toon=1.4):
    f = k.tokenizer.phonemize(tekst, taal)
    for a, b in KLANK: f = f.replace(a, b)
    x, _ = k.create(f, voice=stem, speed=1.05, is_phonemes=True); x = x.astype(np.float64)
    f0, sp, ap = pw.wav2world(x, SR)
    if rek: f0, sp, ap = rek_klinker(f0, sp, ap, rek)
    fr = np.linspace(0, 12000, sp.shape[1]); sp = sp * 10 ** (.25 * np.minimum(3, np.log2(np.maximum(fr, 500) / 500)))[None]
    y = pw.synthesize(np.minimum(f0 * toon, 700), np.ascontiguousarray(sp), np.ascontiguousarray(ap), SR); w = np.where(np.abs(y) > .02 * np.abs(y).max())[0]; y = y[w[0]:w[-1]]
    y = np.tanh(3 * y / np.abs(y).max()); return y / np.sqrt((y ** 2).mean())
def soorten(teksten, rek=0): return [roep(t, *s, rek=rek, toon=R.uniform(1.2, 1.7)) for t in teksten for s in STEM[::1 if len(teksten) < 3 else 2]]
def anders(y): return resample(y, int(len(y) * R.uniform(.82, 1.22)))
GALM = R.standard_normal(int(SR * 1.3)) * np.exp(-np.arange(int(SR * 1.3)) / SR * 5); GALM /= np.sqrt((GALM ** 2).sum())
def ruimte(x, nat=.5): return x + nat * fftconvolve(x, GALM)[:len(x)]
def af(x, naam, n=.2):
    x = sosfilt(butter(2, [170, 6500], "bandpass", fs=SR, output="sos"), x); x = x / np.sqrt((x ** 2).mean()) * n; sf.write(f"{werk}/publiek/{naam}.wav", np.tanh(x * 1.2), SR)
def leg(x, y, i, g):
    j = min(len(x), i + len(y)); x[i:j] += g * y[:j - i]
gil = [roep(w, *s, rek=r, toon=R.uniform(1.5, 2.3)) for w, r in (("Wooo!", 1.6), ("Aaah!", 1.4), ("Yeah!", 1.2)) for s in STEM]   # gillen
lang = soorten(["Yeah!", "Hey!", "Oh!"], rek=1.3); kreet = soorten(["Allez!", "Come on!", "Go!", "Yes!"], rek=.4)
def fluit():
    """op de vingers fluiten"""
    d = R.uniform(.35, .8); t = np.arange(int(SR * d)) / SR; f = R.uniform(2100, 2900) * (1 + .28 * np.sin(np.pi * t / d) ** 2); y = np.sin(2 * np.pi * np.cumsum(f) / SR) + .12 * R.standard_normal(len(t)); return y * np.sin(np.pi * t / d) ** .5 * 1.2
def klappen(n): 
    c = np.zeros(n)
    for _ in range(int(n / SR * 90)): i = R.integers(0, n); q = R.standard_normal(420) * np.exp(-np.arange(420) / 70); c[(np.arange(420) + i) % n] += R.uniform(.2, 1) * q
    return c
def lus(sec, aantal, bronnen, nat, klap=0, fluiten=0):
    """doorlopende menigte; wat over het eind valt komt vooraan terug, zodat de herhaling niet te horen is"""
    n = SR * sec; x = klap * klappen(n)
    for _ in range(aantal):
        b = bronnen[R.integers(0, len(bronnen))]; y = anders(b[R.integers(0, len(b))])[:n]; y = y * np.sin(np.pi * np.arange(len(y)) / len(y)) ** .4; x[(np.arange(len(y)) + R.integers(0, n)) % n] += R.uniform(.15, .8) ** 1.3 * y
    for _ in range(fluiten): y = fluit(); x[(np.arange(len(y)) + R.integers(0, n)) % n] += R.uniform(.4, 1) * y
    return ruimte(np.tile(x, 2), nat)[n:]
# rustig: ver weg en zonder losse woorden, dus een deken in plaats van geroezemoes
x = lus(12, 520, [lang], 1.4, .25); x = sosfilt(butter(1, 2200, "lowpass", fs=SR, output="sos"), x); af(x, "p_zaal", .15)
# wild: dichtbij, gillen, schreeuwen, klappen, fluiten
af(lus(14, 1000, [gil, gil, gil, lang, kreet], .45, 1.1, 30), "p_wild", .24)
# ontploffing bij een finish
n = int(SR * 6.5); t = np.arange(n) / SR; x = klappen(n) * .7
for _ in range(420): leg(x, anders((gil if R.random() < .6 else lang)[R.integers(0, 15)]), int(SR * min(4.6, R.exponential(1.1))), R.uniform(.1, 1))
for _ in range(10): leg(x, fluit(), int(SR * R.uniform(.3, 4)), R.uniform(.4, 1))
x = ruimte(x, .7) * np.minimum(1, t / .07) * np.exp(-np.maximum(0, t - 2.8) / 1.2); x[-3000:] *= np.linspace(1, 0, 3000); af(x, "p_juich", .26)
oh = soorten(["Oh!"], rek=1.5); n = int(SR * 3); x = np.zeros(n)
for _ in range(120): leg(x, anders(oh[R.integers(0, 10)]), int(SR * R.uniform(0, .35)), R.uniform(.2, 1))
t = np.arange(n) / SR; x = ruimte(x) * np.exp(-np.maximum(0, t - .9) / .6); x[-2000:] *= np.linspace(1, 0, 2000); af(x, "p_oh", .2)
def koor(tekst, naam, maten=4, maat=1.5, klap=True):
    b = [roep(tekst, *s, rek=.35, toon=R.uniform(1.25, 1.6)) for s in STEM]; n = int(SR * (maten * maat + 1)); x = np.zeros(n)
    for m in range(maten):
        for _ in range(45): leg(x, anders(b[R.integers(0, 10)]), int(SR * (m * maat + abs(R.normal(0, .035)))), R.uniform(.2, 1) * (.75 + .1 * m))
        if klap:
            for q in (.75, .94, 1.13):
                for _ in range(40): c = R.standard_normal(500) * np.exp(-np.arange(500) / 90); leg(x, c, int(SR * (m * maat + q * maat / 1.5 + abs(R.normal(0, .014)))), R.uniform(.4, 1.6))
    x = ruimte(x, .7); x[-3000:] *= np.linspace(1, 0, 3000); af(x, naam, .2)
for tekst, naam in (("Matta!", "Matta"), ("Cornay!", "Corne"), ("Yari!", "Jari"), ("Cass!", "Cas"), ("Gheeyo!", "Giyo"), ("Bough!", "Bouw")): koor(tekst, "p_koor_" + naam)
koor("Allez!", "p_allez", 6, .95, False)

def feest():
    """supportersvak: trommels, meeklappen en spreekkoor op 128 tellen per minuut. Loopt rond zonder naad."""
    tel = SR * 60 / 128; n = int(tel * 16); x = np.zeros(n)
    def zet(y, t, g): x[(np.arange(len(y)) + int(t * tel)) % n] += g * y
    s = np.arange(int(SR * .42)) / SR; diep = np.sin(2 * np.pi * (58 * s + 5 * (1 - np.exp(-s * 28)))) * np.exp(-s * 9) + .25 * R.standard_normal(len(s)) * np.exp(-s * 90)
    h = np.arange(int(SR * .16)) / SR; hoog = (np.sin(2 * np.pi * 210 * h) + .8 * R.standard_normal(len(h))) * np.exp(-h * 34)
    for m in range(4):
        for q in (0, 1.5, 2, 3.5): zet(diep, m * 4 + q, 26)
        for q in (.5, 1, 1.25, 2.5, 3, 3.25): zet(hoog, m * 4 + q, 7)
        for q in (1, 3):
            for _ in range(60): zet(R.standard_normal(480) * np.exp(-np.arange(480) / 85), m * 4 + q + abs(R.normal(0, .03)), R.uniform(.6, 2.2))
    allez = [roep("Allez!", *q, rek=.3, toon=R.uniform(1.3, 1.7)) for q in STEM]; hey = [roep("Hey!", *q, rek=.15, toon=R.uniform(1.4, 1.9)) for q in STEM]
    for t in (0, 2, 4, 5, 6, 8, 10, 12, 13, 14):
        for _ in range(42): zet(anders(allez[R.integers(0, 10)]), t + abs(R.normal(0, .05)), R.uniform(.3, 1.2))
    for t in (7, 7.5, 15, 15.5):
        for _ in range(42): zet(anders(hey[R.integers(0, 10)]), t + abs(R.normal(0, .04)), R.uniform(.3, 1.3))
    for t in (3, 11):   # luchthoorns
        d = np.arange(int(SR * .7)) / SR; zet(np.sign(np.sin(2 * np.pi * 415 * d)) * np.minimum(1, d * 40) * np.minimum(1, (.7 - d) * 12), t, 2.2); zet(np.sign(np.sin(2 * np.pi * 523 * d)) * np.minimum(1, d * 40) * np.minimum(1, (.7 - d) * 12), t, 1.6)
    return ruimte(np.tile(x, 2), .35)[n:]
af(feest(), "p_feest", .24)
