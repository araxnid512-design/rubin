"""Собирает index.html: встраивает шрифты (fonts.css) в index.src.html, чтобы игра работала без интернета."""
import os
here=os.path.dirname(os.path.abspath(__file__))
src=open(os.path.join(here,'index.src.html'),encoding='utf-8').read()
fonts=open(os.path.join(here,'fonts.css'),encoding='utf-8').read()
assert '/*FONTS*/' in src
open(os.path.join(here,'index.html'),'w',encoding='utf-8').write(src.replace('/*FONTS*/','/* Cormorant Garamond, Alegreya Sans — SIL Open Font License 1.1 */\n'+fonts,1))
print('index.html built')
page=open(os.path.join(here,'index.html'),encoding='utf-8').read()
open(os.path.join(here,'app_index.html'),'w',encoding='utf-8').write('<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>'+page+'</body></html>')
import json,base64
mj=json.load(open(os.path.join(here,'model','model.json')))
wb=open(os.path.join(here,'model','group1-shard1of1.bin'),'rb').read()
art={'modelTopology':mj['modelTopology'],'format':mj.get('format'),'generatedBy':mj.get('generatedBy'),'convertedBy':mj.get('convertedBy'),'weightSpecs':[w for g in mj['weightsManifest'] for w in g['weights']],'signature':mj.get('signature'),'userDefinedMetadata':mj.get('userDefinedMetadata')}
open(os.path.join(here,'lib','model.js'),'w').write('window.BP_MODEL='+json.dumps(art,separators=(',',':'))+';window.BP_WEIGHTS="'+base64.b64encode(wb).decode()+'";')
print('lib/model.js built')

# Веб-версия (артефакт) не может хранить двоичную модель — кладём её частями в base64 (в git эти части не попадают).
sep = os.path.join(here, 'lib', 'sep.onnx')
if os.path.exists(sep):
    b = base64.b64encode(open(sep, 'rb').read()).decode(); n = 3; k = -(-len(b) // n)
    for i in range(n):
        open(os.path.join(here, 'lib', f'sep-{i + 1}.js'), 'w').write('window.SEP_PARTS.push("' + b[i * k:(i + 1) * k] + '");\n')
    print('lib/sep-1..3.js built')
