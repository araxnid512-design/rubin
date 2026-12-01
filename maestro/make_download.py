"""Собирает страницу скачивания: подставляет снимки, иконку, размер и контрольную сумму APK."""
import base64, hashlib, os, sys
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'download.src.html'), encoding='utf-8').read()
data = open(os.path.join(here, 'dist', 'maestro.apk'), 'rb').read()
def uri(path, mime):
    return f'data:{mime};base64,' + base64.b64encode(open(os.path.join(here, path), 'rb').read()).decode()
rep = {
    '{{CONCERT}}': uri('screens/shot-concert.jpg', 'image/jpeg'),
    '{{HANDS}}': uri('screens/shot-hands.jpg', 'image/jpeg'),
    '{{MID}}': uri('screens/shot-mid.jpg', 'image/jpeg'),
    '{{GAME}}': uri('screens/shot-game.jpg', 'image/jpeg'),
    '{{STUDY}}': uri('screens/shot-study.jpg', 'image/jpeg'),
    '{{APPICON}}': uri('android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', 'image/png'),
    '{{SIZE}}': f'{len(data) / 1048576:.1f} МБ'.replace('.', ','),
    '{{SHA}}': hashlib.sha256(data).hexdigest(),
    '{{VERIFIED}}': sys.argv[1] if len(sys.argv) > 1 else '',
}
for a, b in rep.items():
    src = src.replace(a, b)
assert '{{' not in src, src[src.index('{{'):src.index('{{') + 40]
open(os.path.join(here, 'download.html'), 'w', encoding='utf-8').write(src)
print('download.html', len(src))
