"""Contrôle hors ligne des captures sans modification. Python 3 et FFmpeg."""
from pathlib import Path
from subprocess import check_output
from sys import argv
import json

root = Path(argv[1])
def rgb(file):
    return check_output(['ffmpeg','-loglevel','error','-i',str(file),'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])

def compare(folder, left, right, identical=False):
    a,b = (rgb(root/folder/(name+'.png')) for name in [left,right])
    assert len(a)==len(b)>0
    pixels = sum(a[i:i+3]!=b[i:i+3] for i in range(0,len(a),3))
    ratio = round(300*pixels/len(a),3)
    print(folder,left,right,pixels,ratio)
    assert (pixels==0 if identical else ratio>.1), (folder,left,right,ratio)

qr=root/'qr'
if qr.exists():
    proof=json.loads((qr/'mesures.json').read_text())
    assert proof['mode']=='demo' and proof['errors']==[]
    assert all(int(s['data']['drawCalls'])>0 and int(s['data']['productVolumes'])>0 for s in proof['proof'])
    for a,b in [('perspective','rotation'),('rotation','dessus'),('dessus','separation'),('assemblage','zoom'),('table','table-dessus')]:
        compare('qr',a,b)
    compare('qr','assemblage','dessus',True)
    compare('qr','perspective','recentrage',True)
    if (qr/'univers.json').exists():
        samples=json.loads((qr/'univers.json').read_text())
        for label in ['salade','snack','boissons','grillades']:
            group=[s for s in samples if s['label']==label]
            assert {s['pose'] for s in group}>={'perspective','rotation','zoom'}
            assert all(int(s['stats']['drawCalls'])>0 and int(s['stats']['productVolumes'])>0 for s in group)
            compare('qr',label+'-perspective',label+'-rotation')
            compare('qr',label+'-rotation',label+'-zoom')

android=root/'android'
if android.exists():
    assert 'OK (' in (android/'result.txt').read_text()
    for a,b in [('perspective','rotation'),('rotation','dessus'),('dessus','zoom')]:
        compare('android','mesh-'+a,'mesh-'+b)
    compare('android','mesh-perspective','mesh-retour',True)
    compare('android','plateau','eclate')
    for left,right,identical in [('plateau','eclate',False),('plateau','recompose',True)]:
        def center(name):
            return check_output(['ffmpeg','-loglevel','error','-i',str(android/(name+'.png')),'-vf','crop=iw/2:ih*0.17:iw/4:ih*0.29','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
        assert (center(left)==center(right))==identical
        print('android',left,right,'centre identique' if identical else 'centre différent')
    assert (android/'studio.mp4').stat().st_size>0
assert qr.exists() or android.exists()
