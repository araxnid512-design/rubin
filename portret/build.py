"""Собирает игру в один файл index.html (он же идёт в APK): шрифт, уровни, движок, графика, звук, экран."""
import os
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'index.src.html'), encoding='utf-8').read()
js = '\n'.join(open(os.path.join(here, 'src', f), encoding='utf-8').read() for f in ['font.js', 'levels.js', 'engine.js', 'art.js', 'art_items.js', 'art_world.js', 'art_story.js', 'chars.js', 'audio.js', 'main.js'])
assert '</script' not in js
out = src.replace('/*JS*/', js)
open(os.path.join(here, 'index.html'), 'w', encoding='utf-8').write(out)
open(os.path.join(here, 'app_index.html'), 'w', encoding='utf-8').write('<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"></head><body>' + out + '</body></html>')
print('index.html', len(out))
