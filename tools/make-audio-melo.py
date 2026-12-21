#!/usr/bin/env python3
"""Озвучка всех корейских фраз открытой моделью MeloTTS (MIT, https://github.com/myshell-ai/MeloTTS).

Установка (один раз, нужен Python 3.10 или 3.11):
    python3 -m venv .melo-venv && source .melo-venv/bin/activate
    pip install git+https://github.com/myshell-ai/MeloTTS.git
    python -m unidic download
Запуск из папки приложения:
    python tools/make-audio-melo.py            # только недостающие файлы
    python tools/make-audio-melo.py --force    # перезаписать всё
Создаёт audio/<имя>.m4a для каждой строки audio/list.tsv (на macOS конвертирует через afconvert, иначе через ffmpeg).
"""
import os, sys, subprocess, shutil, tempfile, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FORCE = '--force' in sys.argv
SPEED = float(os.environ.get('SPEED', '0.95'))

from melo.api import TTS  # noqa: E402

model = TTS(language='KR', device='cpu')
spk = model.hps.data.spk2id['KR']
tmp = tempfile.mkdtemp()
rows = [l.rstrip('\n').split('\t') for l in open(os.path.join(ROOT, 'audio', 'list.tsv'), encoding='utf-8') if '\t' in l]
done = 0
t0 = time.time()
for k, (h, text) in enumerate(rows):
    out = os.path.join(ROOT, 'audio', h + '.m4a')
    if os.path.exists(out) and os.path.getsize(out) > 0 and not FORCE:
        continue
    wav = os.path.join(tmp, h + '.wav')
    # точка в конце даёт естественную интонацию законченной фразы
    model.tts_to_file(text if text[-1] in '.?!' else text + '.', spk, wav, speed=SPEED, quiet=True)
    if shutil.which('afconvert'):
        subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', wav, out], check=True)
    else:
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-c:a', 'aac', '-b:a', '64k', out], check=True)
    os.remove(wav)
    done += 1
    if done % 50 == 0:
        print(f'{k + 1}/{len(rows)} ({time.time() - t0:.0f} с)', flush=True)
print(f'Готово: создано {done} файлов, всего строк {len(rows)}.')
