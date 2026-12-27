#!/usr/bin/env python3
# ============================================================================
# Records every line of the game (scripts/voice-lines.mjs) with an open speech
# model, checks each recording with a speech recogniser, and packs the result:
#
#   3d/voice/<group>-<hash>.mp3   the recordings of one chapter, end to end
#   3d/js/voice_lines.js          where each line is, how long, how loud when
#
# Only needed after a line changed or was added:
#
#   pip install sherpa-onnx numpy scipy          (and ffmpeg on the PATH)
#   python3 scripts/make-voices.py --models DIR [--work DIR] [--jobs 4]
#
# DIR holds two unpacked downloads from the sherpa-onnx releases on GitHub:
#   kokoro-multi-lang-v1_0 (Kokoro 82M, Apache 2.0) and
#   sherpa-onnx-whisper-small.en (Whisper, MIT).
# Lines recorded before are kept in --work and not made again.
# ============================================================================
import argparse, hashlib, json, os, re, subprocess, sys
from multiprocessing import Pool
import numpy as np
from scipy.signal import butter, resample_poly, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 24000
ENV_HZ = 15  # mouth positions per second


# The model skips words its dictionary does not have, so these are spelled out for it (its own phonetic letters).
SOUNDS = {
    "that's": 'ð ˈ æ t s', "that'd": 'ð ˈ æ ɾ ə d', "what's": 'w ˌ ʌ t s', "someone's": 's ˈ ʌ m w ˌ ʌ n z', "hacker's": 'h ˈ æ k ə ɹ z',
    "one's": 'w ˈ ʌ n z', "pencil's": 'p ˈ ɛ n s ᵊ l z', "ending's": 'ˈ ɛ n d ɪ ŋ z', "drawing's": 'd ɹ ˈ Y ŋ z',
    'arrived': 'ə ɹ ˈ I v d', 'boomstick': 'b ˈ u m s t ˌ ɪ k', 'bowsy': 'b ˈ W z i', 'brr': 'b ɹ ˈ ɜ ɹ', 'brrt': 'b ɹ ˈ ɜ ɹ t', 'chonk': 'ʧ ˈ ɑ ŋ k',
    'copied': 'k ˈ ɑ p i d', 'corrupted': 'k ə ɹ ˈ ʌ p t ᵻ d', 'deleted': 'd ə l ˈ i ɾ ᵻ d', 'downloads': 'd ˈ W n l ˌ O d z',
    'dropkick': 'd ɹ ˈ ɑ p k ˌ ɪ k', 'effects': 'ə f ˈ ɛ k t s', 'finishes': 'f ˈ ɪ n ə ʃ ᵻ z', 'fireballs': 'f ˈ I ə ɹ b ˌ ɔ l z',
    'gwahaha': 'ɡ w ˈ ɑ h ɑ h ˌ ɑ', 'limits': 'l ˈ ɪ m ə t s', 'listened': 'l ˈ ɪ s ᵊ n d', 'located': 'l ˈ O k ˌ A ɾ ᵻ d', 'mia': 'm ˈ i ə',
    'minigun': 'm ˈ ɪ n i ɡ ˌ ʌ n', 'redstone': 'ɹ ˈ ɛ d s t ˌ O n', 'retargeting': 'ɹ i t ˈ ɑ ɹ ɡ ə ɾ ɪ ŋ', 'selected': 's ə l ˈ ɛ k t ᵻ d',
    'shhh': 'ʃ ʃ ʃ', 'sticktacular': 's t ɪ k t ˈ æ k j ə l ə ɹ', 'turrets': 't ˈ ɜ ɹ ə t s', 'virabots': 'v ˈ ɪ ɹ ə b ˌ ɑ t s', 'vira': 'v ˈ ɪ ɹ ə',
    'wants': 'w ˈ ɑ n t s',
}


def hush(fn, *args):
    """The model library talks to stderr from C; keep the log readable."""
    keep = os.dup(2)
    null = os.open(os.devnull, os.O_WRONLY)
    os.dup2(null, 2)
    try:
        return fn(*args)
    finally:
        os.dup2(keep, 2)
        os.close(null)
        os.close(keep)


TTS = ASR = WORK = None


def setup(models, work):
    global TTS, ASR, WORK
    import sherpa_onnx as so
    WORK = work
    k = os.path.join(models, 'kokoro-multi-lang-v1_0', '')
    extra = os.path.join(work, f'extra-{os.getpid()}.txt')
    with open(extra, 'w') as f:
        f.writelines(f'{word} {sounds}\n' for word, sounds in SOUNDS.items())
    w = os.path.join(models, 'sherpa-onnx-whisper-small.en', 'small.en-')

    def build():
        kokoro = so.OfflineTtsKokoroModelConfig(model=k + 'model.onnx', voices=k + 'voices.bin', tokens=k + 'tokens.txt',
                                                data_dir=k + 'espeak-ng-data', dict_dir=k + 'dict',
                                                lexicon=f'{extra},{k}lexicon-us-en.txt,{k}lexicon-zh.txt')
        tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=kokoro, num_threads=1), max_num_sentences=1))
        asr = so.OfflineRecognizer.from_whisper(encoder=w + 'encoder.int8.onnx', decoder=w + 'decoder.int8.onnx',
                                                tokens=w + 'tokens.txt', language='en', num_threads=1)
        return tts, asr
    TTS, ASR = hush(build)
    os.remove(extra)


def hear(x):
    s = ASR.create_stream()
    x16 = resample_poly(np.concatenate([np.zeros(SR // 4), x, np.zeros(SR // 2)]), 2, 3).astype(np.float32)
    s.accept_waveform(16000, x16)
    ASR.decode_stream(s)
    return s.result.text.strip()


NUMBERS = {'4 0 4': 'four oh four', '404': 'four oh four', '8': 'eight', '10': 'ten', '20': 'twenty', '30': 'thirty', '60': 'sixty', '3': 'three', '2': 'two',
           '12': 'twelve', '1': 'one', '1.21': 'one point two one'}


def plain(t):
    t = t.lower().replace('’', "'").replace('okay', 'ok').replace('veera', 'vira')
    t = ' '.join(NUMBERS.get(w.strip('.,!?:'), w) for w in re.sub(r'[-,]', ' ', t).split())
    return re.sub(r'[^a-z0-9]', '', t)


def misheard(want, got):
    """Share of the letters the recogniser got wrong."""
    a, b = plain(want), plain(got)
    row = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        prev, row[0] = row[0], i
        for j, cb in enumerate(b, 1):
            prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (ca != cb))
    return row[-1] / max(1, len(a))


def loudness(x):
    k = sosfilt(butter(2, 60, 'high', fs=SR, output='sos'), x)
    k = k + 0.6 * sosfilt(butter(1, 1500, 'high', fs=SR, output='sos'), x)
    p = np.convolve(k ** 2, np.ones(SR // 10) / (SR // 10), 'same')
    p = p[p > p.max() * 0.03]
    return 10 * np.log10(p.mean() + 1e-12)


def master(x):
    """Trims, clears the rumble, lifts the consonants and evens out the level, so quiet words survive a fight."""
    x = sosfilt(butter(2, 95, 'high', fs=SR, output='sos'), x)
    x = x + 0.5 * sosfilt(butter(1, [2200, 5200], 'band', fs=SR, output='sos'), x)
    level = np.sqrt(np.convolve(x ** 2, np.ones(480) / 480, 'same')) + 1e-6
    on = np.where(level > level.max() * 0.006)[0]  # low enough to keep a soft first P or TH
    a, b = max(0, on[0] - 480), min(len(x), on[-1] + 1200)
    x, level = x[a:b], level[a:b]
    x = x * np.minimum(6, (level / level.max()) ** -0.45)
    x = x * 10 ** ((-17 - loudness(x)) / 20)
    x = np.tanh(x * 1.05) / np.tanh(1.05) if np.abs(x).max() > 0.9 else x
    x[:120] *= np.linspace(0, 1, 120)
    x[-480:] *= np.linspace(1, 0, 480)
    return np.clip(x, -0.97, 0.97)


def speak(sid, semi, pace, text):
    r = 2 ** (semi / 12)
    a = hush(lambda: TTS.generate(text, sid=sid, speed=pace / r))
    x = np.array(a.samples, dtype=np.float64)
    # Played faster is higher and smaller, slower is lower and bigger; the model is asked for the opposite pace.
    n = int(len(x) / r)
    if r > 1:
        x = sosfilt(butter(8, min(0.98, 1 / r), output='sos'), x)
    return np.interp(np.arange(n) * r, np.arange(len(x)), x)


def record(line):
    text, (sid, semi, pace) = line['say'], line['cast']
    pace = float(pace)
    own = {w: SOUNDS[w] for w in re.findall(r"[a-z']+", text.lower()) if w in SOUNDS}
    name = hashlib.sha1(json.dumps([text, [sid, semi, pace], 4] + ([own] if own else [])).encode()).hexdigest()[:16]
    meta = os.path.join(WORK, name + '.json')
    if os.path.exists(meta):
        return {**line, **json.load(open(meta))}
    best = None
    # A line the recogniser trips over is tried again a little slower, then nearer the model's own pitch.
    for p, s, t in [(pace, semi, text), (pace * 0.9, semi, text), (pace * 0.88, semi * 0.6, text.replace('...', ',')), (pace * 0.84, semi * 0.3, text.replace('!', '.'))]:
        x = master(speak(sid, s, p, t))
        got = hush(hear, x)
        miss = misheard(text, got)
        if best is None or miss < best[1] - 0.02:
            best = (x, miss, got)
        if best[1] <= 0.08:
            break
    x, miss, got = best
    mp3 = os.path.join(WORK, name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-write_id3v2', '0', mp3],
                   input=x.astype(np.float32).tobytes(), check=True)
    hop = SR // ENV_HZ
    env = [float(np.sqrt(np.mean(x[i:i + hop] ** 2))) for i in range(0, len(x), hop)]
    top = max(env)
    out = {'file': name + '.mp3', 'ms': round(len(x) / SR * 1000), 'env': ''.join('0123456789'[min(9, int(e / top * 9.99))] for e in env), 'miss': round(miss, 3), 'got': got}
    json.dump(out, open(meta, 'w'))
    return {**line, **out}


def pack(lines, work):
    """One file per group, and the table that finds a line in it."""
    folder = os.path.join(ROOT, '3d', 'voice')
    os.makedirs(folder, exist_ok=True)
    packs, table = {}, {}
    for line in lines:
        data = open(os.path.join(work, line['file']), 'rb').read()
        if data[:3] == b'ID3':  # nobody reads the encoder's name tag
            data = data[10 + (data[6] << 21 | data[7] << 14 | data[8] << 7 | data[9]):]
        blob = packs.setdefault(line['group'], bytearray())
        table.setdefault(line['voice'], {})[line['key'].split('|', 1)[1]] = [line['group'], len(blob), len(data), line['ms'], line['env']]
        blob += data
    names = {}
    for group, blob in packs.items():
        names[group] = f'{group}-{hashlib.sha1(blob).hexdigest()[:8]}.mp3'
    for old in os.listdir(folder):
        if old.endswith('.mp3') and old not in names.values():
            os.remove(os.path.join(folder, old))
    for group, blob in packs.items():
        open(os.path.join(folder, names[group]), 'wb').write(blob)
    with open(os.path.join(ROOT, '3d', 'js', 'voice_lines.js'), 'w') as f:
        f.write('// Written by scripts/make-voices.py: do not edit. Each line: [pack, first byte, bytes, ms, loudness 0-9, %d a second].\n' % ENV_HZ)
        f.write(f'export const ENV_HZ = {ENV_HZ};\n')
        f.write('export const PACKS = ' + json.dumps(names) + ';\n')
        f.write('export const CLIPS = {\n')
        for voice, rows in table.items():
            f.write(f'{voice}: {{\n' + ',\n'.join(json.dumps(k, ensure_ascii=False) + ':' + json.dumps(v, separators=(',', ':')) for k, v in rows.items()) + '\n},\n')
        f.write('};\n')
    return names, {g: len(b) for g, b in packs.items()}


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--models', required=True)
    ap.add_argument('--work', default=os.path.join(ROOT, '.voices'))
    ap.add_argument('--jobs', type=int, default=4)
    ap.add_argument('--part', default='0/1', help='record only every n-th line, for example 1/4, and do not pack')
    a = ap.parse_args()
    os.makedirs(a.work, exist_ok=True)
    lines = json.loads(subprocess.run(['node', os.path.join(ROOT, 'scripts', 'voice-lines.mjs')], capture_output=True, check=True, text=True).stdout)
    i, n = map(int, a.part.split('/'))
    with Pool(a.jobs, setup, (a.models, a.work)) as pool:
        done = pool.map(record, lines[i::n], chunksize=2)
    done.sort(key=lambda l: -l['miss'])
    print(len(done), 'lines,', round(sum(l['ms'] for l in done) / 1000), 's; misheard more than 15%:')
    for l in done:
        if l['miss'] > 0.15:
            print(f"  {l['miss']:.2f} {l['voice']:16} {l['say']}  =>  {l['got']}")
    if n == 1:
        order = {l['key']: j for j, l in enumerate(lines)}
        done.sort(key=lambda l: order[l['key']])
        print(*pack(done, a.work))
