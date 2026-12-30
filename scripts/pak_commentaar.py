"""Pakt de opnames in één bestand (stem.bin) met een register (stem.json): python3 pak_commentaar.py <werkmap> <doelmap>"""
import sys, json, glob, os, subprocess
from concurrent.futures import ThreadPoolExecutor
import imageio_ffmpeg, soundfile as sf
from commentaar_teksten import Z
werk, doel = sys.argv[1:3]; ff = imageio_ffmpeg.get_ffmpeg_exe()
bron = [(s, f"{werk}/{s}.wav", "40k") for s in sorted(Z)] + [(os.path.basename(f)[:-4], f, "48k") for f in sorted(glob.glob(f"{werk}/publiek/*.wav"))]
def mp3(b): return subprocess.run([ff, "-v", "error", "-i", b[1], "-ac", "1", "-ar", "24000", "-b:a", b[2], "-write_xing", "0", "-map_metadata", "-1", "-f", "mp3", "-"], capture_output=True, check=True).stdout
with ThreadPoolExecutor(4) as p: d = list(p.map(mp3, bron))
reg, plek = {}, 0
for (s, f, _), x in zip(bron, d): i = sf.info(f); reg[s] = [plek, len(x), round(i.frames / i.samplerate, 2)]; plek += len(x)
os.makedirs(doel, exist_ok=True); open(f"{doel}/stem.bin", "wb").write(b"".join(d)); json.dump(reg, open(f"{doel}/stem.json", "w"), separators=(",", ":"))
print(len(reg), "fragmenten,", round(plek / 1e6, 2), "MB,", round(sum(v[2] for v in reg.values())), "seconden")
