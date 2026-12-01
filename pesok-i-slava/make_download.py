"""Собирает страницу скачивания: подставляет снимки, иконки, размер и контрольную сумму APK."""
import base64, hashlib, os, sys
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'download.src.html'), encoding='utf-8').read()
apk = os.path.join(here, 'dist', 'pesok-i-slava.apk')
data = open(apk, 'rb').read()
def uri(path, mime):
    return f'data:{mime};base64,' + base64.b64encode(open(os.path.join(here, path), 'rb').read()).decode()
rep = {
    '{{FIGHT}}': uri('screens/shot-fight.jpg', 'image/jpeg'),
    '{{YARD}}': uri('screens/shot-yard.jpg', 'image/jpeg'),
    '{{INTRO}}': uri('screens/shot-intro.jpg', 'image/jpeg'),
    '{{APPICON}}': uri('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', 'image/png'),
    '{{SIZE}}': f'{len(data)/1024:.0f} КБ',
    '{{SHA}}': hashlib.sha256(data).hexdigest(),
    '{{VERIFIED}}': sys.argv[1] if len(sys.argv) > 1 else '',
}
for k in ['skl', 'gladius', 'visor', 'nav_arena', 'laurel', 'barracks']:
    rep['{{I_' + k + '}}'] = uri(f'screens/icons/{k}.png', 'image/png')
for a, b in rep.items():
    src = src.replace(a, b)
assert '{{' not in src, src[src.index('{{'):src.index('{{') + 40]
open(os.path.join(here, 'download.html'), 'w', encoding='utf-8').write(src)
print('download.html', len(src))
