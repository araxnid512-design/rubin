"""Собирает страницу скачивания: подставляет снимки, иконку, размер и контрольную сумму APK."""
import base64, hashlib, os, sys
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'download.src.html'), encoding='utf-8').read()
data = open(os.path.join(here, 'dist', 'portret.apk'), 'rb').read()
uri = lambda p: 'data:image/png;base64,' + base64.b64encode(open(os.path.join(here, p), 'rb').read()).decode()
rep = {'{{ICON}}': uri('dist/icon512.png'), '{{TOUCH}}': uri('screens/shot-touch.png'), '{{YARD}}': uri('screens/shot-yard.png'), '{{LIBRARY}}': uri('screens/shot-library.png'),
       '{{FOREST}}': uri('screens/shot-forest.png'), '{{BOSS1}}': uri('screens/shot-boss1.png'), '{{BOSS5}}': uri('screens/shot-boss5.png'), '{{GREEN}}': uri('screens/shot-greenhouse.png'), '{{MAP}}': uri('screens/shot-map.png'), '{{ROOF}}': uri('screens/shot-roof.png'),
       '{{TALK}}': uri('screens/shot-talk.png'), '{{DIARY}}': uri('screens/shot-diary.png'), '{{FRAME}}': uri('screens/shot-frame.png'), '{{HALL}}': uri('screens/shot-hall.png'),
       '{{SIZE}}': f'{len(data) / 1024:.0f} КБ', '{{SHA}}': hashlib.sha256(data).hexdigest(), '{{VERIFIED}}': sys.argv[1] if len(sys.argv) > 1 else ''}
for a, b in rep.items(): src = src.replace(a, b)
assert '{{' not in src
open(os.path.join(here, 'download.html'), 'w', encoding='utf-8').write(src)
print('download.html', len(src))
