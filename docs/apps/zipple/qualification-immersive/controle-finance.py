"""Run against extracted CI proof directories. This checks artifacts only, never a payment or filing."""
from pathlib import Path
from subprocess import check_output
from statistics import median
import csv, json, sys, re, hashlib

base=Path(sys.argv[1])
android=base/'android'
web=base/'web'
def report(name):
    lines=(android/name).read_text().split('HISTOGRAM:')[0]
    def read(label):
        match=re.search('^'+label+r': (\d+)',lines,re.M)
        assert match, label
        return int(match[1])
    total=read("Total frames rendered")
    late=read("Janky frames")
    assert 0<=late<=total and total>0
    return [name, total, late,round(100*late/total,2)]+[read(f'{p}th percentile') for p in (50,90,95,99)]
def pngs(path,names):
    digests=set()
    for name in names:
        raw=(path/(name+'.png')).read_bytes()
        assert raw.startswith(b'\x89PNG') and len(raw)>1000
        digests.add(hashlib.sha256(raw).hexdigest())
    assert len(digests)==len(names)
    print(path.name,len(names),'distinct PNGs')
def center(path):
    return check_output(['ffmpeg','-loglevel','error','-i',str(path),'-vf','crop=iw/2:ih*0.17:iw/4:ih*0.29','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
assert "OK (1 test)" in (android/'timing-result.txt').read_text()
results=(android/'result.txt').read_text()
assert 'OK (13 tests)' in results and 'FAILURES!!!' not in results
for scenario in ('routesAndPermissions','accountantReadAndReceipt','fiscalScopeAndOriginals','paymentConsentAndAmounts','operationRightsAndStationModes','compareFourDishes'):
    assert scenario in results,scenario
pngs(android,'navigation navigation-nuit recherche operations dsf comptable paiement plats plats-tour'.split())
assert center(android/'plats.png')!=center(android/'plats-tour.png')
pngs(web,['paiement-'+s for s in 'choix consentement attente caisse confirme'.split()])
pngs(web/'design','navigation navigation-nuit recherche recherche-vide operations operations-vide postes-snack postes-restaurant postes-bar postes-attente'.split())
frame=check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(android/'studio.mp4')])
assert float(frame)>0
print('seconds recorded',float(frame))
raw=dict(line.split('=',1) for line in (android/'geometry.txt').read_text().splitlines())
hits=list(map(int,raw['warm_ns'].split(',')))
assert len(hits)==20 and min(hits)>0 and 0<int(raw['bytes'])<=4*1024*1024
print('ndole cold ms',int(raw['cold_ns'])/1e6,'cache median microseconds',median(hits)/1000,'resident cache bytes',raw['bytes'])
with open(base/'fluidite.csv','w',encoding='utf8') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['Relevé HWUI','Images','Saccadées','Part en %','Médiane ms','P90 ms','P95 ms','P99 ms'])
    for name in ('navigation.txt','frames-sombre.txt','frames-recompose.txt','frames-tickets.txt'):
        row=report(name)
        w.writerow(row)
        print(row)
stats=json.loads((web/'immersive-performance.json').read_text())
samples=[sample for test in stats for sample in test['samples']]
assert len(samples)>=25 and all(x["drawCalls"]>0 and x["cacheBytes"]>0 for x in samples)
print('QR software samples',len(samples),'uploads',sum(s['uploads'] for s in samples),'peak geometry',max(s['cacheBytes'] for s in samples))
