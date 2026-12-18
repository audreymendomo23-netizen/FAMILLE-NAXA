"""Cross-check product volume and camera projections offline. No GPU or purchase is simulated."""
import csv
import gzip
import hashlib
import json
import math
import struct
from pathlib import Path

models = Path('apps/android/zipple/src/main/assets/dining')
manifest = json.loads((models / 'models.json').read_text())
dest = Path(__file__).with_name('projections.csv')

def cross(u, v):
    x, y, z = u
    a, b, c = v
    return (y*c-z*b, z*a-x*c, x*b-y*a)

def minus(u, v):
    return tuple(a-b for a,b in zip(u,v))

def dot(u, v):
    return sum(a*b for a,b in zip(u,v))

def project(points, yaw, pitch, zoom):
    angle, tilt = map(math.radians, (yaw, pitch))
    cy, sy = math.cos(angle), math.sin(angle)
    ct, st = math.cos(tilt), math.sin(tilt)
    focal = 1/math.tan(math.radians(43)/2)
    coords = []
    for x,y,z in points:
        y -= .09
        x,z = cy*x+sy*z, cy*z-sy*x
        y,z = ct*y-st*z, st*y+ct*z
        depth = 2.15/zoom-z
        assert .1 < depth < 10
        coords.append((round(x*focal/depth/1.12,5),round(y*focal/depth,5)))
    return coords

with dest.open('w') as f:
    w = csv.writer(f,lineterminator='\n')
    w.writerow(['Illustration','Triangles source','Triangles non dégénérés','Non coplanaire','Vues distinctes','Hors cadre initial','Hors cadre après zoom','Contrôle'])
    for row in manifest['assets']:
        data = (models/(row['key']+'.zmesh')).read_bytes()
        assert hashlib.sha256(data).hexdigest() == row['sha256']
        raw = gzip.decompress(data)
        n,m = struct.unpack_from('>HH',raw)
        pts = [tuple(i/16000 for i in p[:3]) for p in struct.iter_unpack('>hhhBBB',raw[4:4+9*n])]
        idx = struct.unpack_from(f'>{m}H',raw,4+9*n)
        valid = 0
        for a,b,c in zip(idx[::3],idx[1::3],idx[2::3]):
            normal = cross(minus(pts[b],pts[a]),minus(pts[c],pts[a]))
            if dot(normal,normal)>1e-16:
                valid += 1
                if valid==1:
                    assert any(abs(dot(normal,minus(p,pts[a])))>1e-10 for p in pts)
        assert 0 < valid <= row['triangles']
        views = [project(pts,*pose) for pose in [(0,32,1),(30,32,1),(30,90,1),(30,90,1.15),(0,32,1)]]
        assert views[-1] == views[0]
        distinct = len({tuple(v) for v in views})
        assert distinct==4
        outside = lambda view: sum(max(abs(x),abs(y))>1 for x,y in view)
        w.writerow([row['key'],m//3,valid,'Oui',distinct,outside(views[0]),outside(views[3]),'Calcul CPU, sans preuve visuelle ni mesure GPU'])
print(len(manifest['assets']),'geometries checked')
