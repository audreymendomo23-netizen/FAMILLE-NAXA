"""Promote only exact GRILLAD cutouts accepted in visual review; source and license remain immutable."""
import hashlib, io, json, sys
from pathlib import Path
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parents[2]
source=Path(sys.argv[1])
approved={"fish":"eaf33cf901c2b8aa127d567dd27696532f65f80202d6ff5d8fa20da5d80e9c57","soya":"7463fff0374a8e55a9a8b54149593b9febcf3b01cedc6d9cf620e1b324c66d3e","chicken":"f89d31a86eb74c59a31cea4fcb5b89288c8a18b414af104d7798d1fa55399d0a","pork-ribs":"87550c3b59699747a0c93fcaecb578384039840d2aeee232eb7aed7ead97876f"}
residual = len(sys.argv) == 3 and sys.argv[2] == 'residual-2026-12-09'
assert len(sys.argv)==2 or residual
if residual:
    approved={"grilled-pork":"d305ff4910ade41cfea07aca74b911ffa527712c8b89b8f13531ba56ed532edb","chicken-skewers":"286a749de50e8b53a683c3afb958c5feb3504026c4472fc17be63000cc790b7d","omelette":"f73ea585800a391f4a47dc8e580b006f0c4f80a5245e9070959f7e697d7cefd9"}
credit=root/'apps/android/grillad/src/main/assets/licenses/grillad-menu-photo-credits.json'
web=root/'apps/web/grillad/src/classic-menu.mjs'
rows=json.loads(credit.read_text())
report={x['id']:x for x in json.loads((source/'review.json').read_text())}
assert set(approved).issubset(report)
assert len(approved)==(3 if residual else 4)
assert all(len(h)==64 for h in approved.values())
for row in rows:
    ident=row['id']
    if ident not in approved: continue
    ref=report[ident]
    data=(source/(ident+'.webp')).read_bytes()
    assert hashlib.sha256(data).hexdigest()==approved[ident]==ref['candidate_sha256'], ident
    original=row.get('original_sha256',row['sha256'])
    assert ref['source_sha256']==original
    im=Image.open(source/(ident+'.webp'))
    assert im.size==(512,512) and im.mode=='RGBA'
    hist=im.getchannel('A').histogram()
    assert sum(hist[:20])>0 and sum(hist[201:])>0
    modifications=ref['modifications']
    if residual and ident=='chicken-skewers':
        # Exact reviewed alpha-only removal of grill stand below the food.
        a=im.getchannel('A')
        ImageDraw.Draw(a).rectangle((0,449,511,511),fill=0)
        im.putalpha(a)
        assert hashlib.sha256(im.tobytes()).hexdigest()=='696f0f0bfcbd4cd496de707ebae55591bf65c17786b3fbdaa5bea7a31d3575be'
        buf=io.BytesIO()
        im.save(buf,'WEBP',lossless=True,method=6)
        data=buf.getvalue()
        modifications+='; manual alpha trim of grill stand / suppression du support du gril'
    digest=hashlib.sha256(data).hexdigest()
    filename=ident+'-'+digest[:16]+'.webp'
    row.update(original_sha256=original,original_path=row.get('original_path',row['path']),path='/grillad-menu/'+filename,sha256=digest,bytes=len(data),modifications=modifications,cutout=True)
    (root/'apps/web/grillad/public/grillad-menu'/filename).write_bytes(data)
    (root/'apps/android/grillad/src/main/res/drawable-nodpi'/(row['resource']+'.webp')).write_bytes(data)
credit.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
s=web.read_text()
start=s.index('export const referencePhotos=')
end=s.index(';\nexport const normalizeName',start)
web.write_text(s[:start]+'export const referencePhotos='+json.dumps(rows,ensure_ascii=False,indent=2)+s[end:])
print('GRILLAD_CUTOUT_PROMOTED',len(approved))
