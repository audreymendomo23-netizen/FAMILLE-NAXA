"""Local audit of the two pinned assets. Preserves files, formulas and cached errors."""
import csv, hashlib, io, sys, zipfile, re
from pathlib import Path
from xml.etree import ElementTree as ET
root=Path('apps/android/zipple/src/main/assets/dsf')
w=csv.writer(sys.stdout,lineterminator='\n')
w.writerow(['Régime','Onglet','Nom','Cellules de formule','Cellules en erreur dans le modèle','Empreinte du modèle'])
for regime,n,sha in [('Normal',74,'62ab79a85e4e8fc0681c0be3a3b20dbb31304e8eeb28dd2b6e2eae43a26e220a'),('SMT',28,'ae9715e11e629ba3212f3a9215a8875d51d64488f4457bd7e06a44e085ba8204')]:
    raw=(root/f'DSF_{regime}_VEROUILLE-09-03-2021.xlsx').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==sha
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        assert not z.testzip()
        names=ET.fromstring(z.read('xl/workbook.xml')).find('{*}sheets')
        links={r.get('Id'):r.get('Target') for r in ET.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
        assert len(names)==n
        for i,sheet in enumerate(names,1):
            rel=sheet.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')
            xml=ET.fromstring(z.read('xl/'+links[rel]))
            errors=[]
            formulas=0
            for cell in xml.iterfind('.//{*}c'):
                if cell.find('{*}f') is not None: formulas+=1
                if cell.get('t')=='e': errors.append(cell.get('r')+' '+str(cell.findtext('{*}v')))
            w.writerow([regime,i,sheet.get('name'),formulas,' | '.join(errors),sha])
