"""Offline candidate cutouts from licensed GRILLAD reference photographs.
Never overwrite a source, publish automatically or assign a new article alias.
"""
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageDraw
from rembg import new_session, remove

root = Path(__file__).resolve().parents[2]
manifest = json.loads((root / 'apps/android/grillad/src/main/assets/licenses/grillad-menu-photo-credits.json').read_text())
out = root / 'artifacts/grillad-cutout-candidates'
out.mkdir(parents=True, exist_ok=True)
# Retry only the unaccepted sources; accepted cutouts are never reprocessed.
manifest = [ref for ref in manifest if not ref.get('cutout')]
assert {ref['id'] for ref in manifest} == {'grilled-pork', 'chicken-skewers', 'omelette'}
model = 'birefnet-general-lite'
session = new_session(model)
records = []
sheet = Image.new('RGB', (780, 260 * ((len(manifest) + 2) // 3)), '#eeeeee')
draw = ImageDraw.Draw(sheet)
for i, ref in enumerate(manifest):
    source = root / 'apps/web/grillad/public' / ref['path'].lstrip('/')
    data = source.read_bytes()
    assert hashlib.sha256(data).hexdigest() == ref['sha256'], ref['id']
    image = Image.open(source).convert('RGB')
    # Segment original colour pixels: do not retain a matted/bleached RGB image.
    confidence = remove(image, session=session, only_mask=True).convert('L')
    alpha = confidence.point(lambda p: max(0, min(255, round((p-32)*255/(224-32)))))
    cut = image.convert('RGBA')
    cut.putalpha(alpha)
    histogram = alpha.histogram()
    count = cut.width * cut.height
    transparent = sum(histogram[:20]) / count
    opaque = sum(histogram[201:]) / count
    # Exclude empty/opaque candidates; semantic and edge quality still require human review.
    # Reject masks made mostly of semi-transparent foreground (previous omelette defect).
    solid_ratio = opaque / max(1-transparent, 1/count)
    valid = transparent >= .02 and opaque >= .02 and solid_ratio >= .65
    record = dict(ref, source_sha256=ref['sha256'], transparent_fraction=transparent, opaque_fraction=opaque,
                  status='artistic_review_required' if valid else 'rejected_alpha', model=model, solid_foreground_ratio=solid_ratio,
                  modifications=ref['modifications']+'; automatic background removal / détourage automatique')
    if valid:
        bbox = alpha.point(lambda p: 255 if p >= 20 else 0).getbbox()
        cut = cut.crop(bbox)
        cut.thumbnail((480, 480), Image.Resampling.LANCZOS)
        canvas = Image.new('RGBA', (512, 512))
        canvas.alpha_composite(cut, ((512-cut.width)//2, (512-cut.height)//2))
        path = out / (ref['id'] + '.webp')
        canvas.save(path, 'WEBP', lossless=True, method=6)
        check = Image.open(path).convert('RGBA').getchannel('A').histogram()
        assert sum(check[:20]) > 0 and sum(check[201:]) > 0
        record.update(candidate=path.name, candidate_sha256=hashlib.sha256(path.read_bytes()).hexdigest())
        preview = canvas.resize((230,230), Image.Resampling.LANCZOS)
        sheet.paste(preview, ((i%3)*260+15,(i//3)*260),preview)
    draw.text(((i%3)*260+12,(i//3)*260+234), ref['id']+' — '+record['status'], fill='#222222')
    records.append(record)
sheet.save(out / 'contact-sheet.jpg')
(out / 'review.json').write_text(json.dumps(records, ensure_ascii=False, indent=2))
print('GRILLAD_RESIDUAL_CUTOUT_CANDIDATES', sum('candidate' in x for x in records), '/', len(records))
