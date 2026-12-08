"""Promote only exact GRILLAD cutouts accepted in the 2026-12-08 visual review."""
import hashlib, json, sys
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[2]
source=Path(sys.argv[1])
approved={"fish":"eaf33cf901c2b8aa127d567dd27696532f65f80202d6ff5d8fa20da5d80e9c57","soya":"7463fff0374a8e55a9a8b54149593b9febcf3b01cedc6d9cf620e1b324c66d3e","chicken":"f89d31a86eb74c59a31cea4fcb5b89288c8a18b414af104d7798d1fa55399d0a","pork-ribs":"87550c3b59699747a0c93fcaecb578384039840d2aeee232eb7aed7ead97876f"}
credit=root/'apps/android/grillad/src/main/assets/licenses/grillad-menu-photo-credits.json'
web=root/'apps/web/grillad/src/classic-menu.mjs'
rows=json.loads(credit.read_text())
report={x['id']:x for x in json.loads((source/'review.json').read_text())}
assert set(approved).issubset(report)
assert len(approved)==4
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
    filename=ident+'-'+approved[ident][:16]+'.webp'
    row.update(original_sha256=original,original_path=row.get('original_path',row['path']),path='/grillad-menu/'+filename,sha256=approved[ident],bytes=len(data),modifications=ref['modifications'],cutout=True)
    (root/'apps/web/grillad/public/grillad-menu'/filename).write_bytes(data)
    (root/'apps/android/grillad/src/main/res/drawable-nodpi'/(row['resource']+'.webp')).write_bytes(data)
credit.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
s=web.read_text()
start=s.index('export const referencePhotos=')
end=s.index(';\nexport const normalizeName',start)
web.write_text(s[:start]+'export const referencePhotos='+json.dumps(rows,ensure_ascii=False,indent=2)+s[end:])
print('GRILLAD_CUTOUT_PROMOTED',len(approved))
