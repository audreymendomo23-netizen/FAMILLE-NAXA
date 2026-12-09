# Synthetic workbook only. Standard library ZIP/OOXML; no network.
import io, sys, zipfile
from xml.sax.saxutils import escape
mode=sys.argv[1]
ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
pkg='http://schemas.openxmlformats.org/package/2006/relationships'
strings=[]
def cell(col,row,value):
    ref=f'{chr(65+col)}{row}'
    if isinstance(value,int):
        return f'<c r="{ref}"><v>{value}</v></c>'
    if value not in strings: strings.append(value)
    return f'<c r="{ref}" t="s"><v>{strings.index(value)}</v></c>'
def sheet(rows):
    body=''
    for i,row in enumerate(rows,1):
        body+=f'<row r="{i}">'+''.join(cell(j,i,v) for j,v in enumerate(row) if v is not None)+'</row>'
    return f'<worksheet xmlns="{ns}"><sheetData>{body}</sheetData></worksheet>'
survey=sheet([['type','name','label','required','relevant','max_length'],['select_one visit','kind','Type','yes'],['text','reason','Motif','yes',"${kind} = 'other'",100]])
if mode=='formula': survey=survey.replace('<v>100</v>','<f>1+99</f><v>100</v>')
choices=sheet([['list_name','name','label'],['visit','normal','Normal'],['visit','other','Autre']])
extra='<sheet name="settings" sheetId="3" r:id="rId3"/>' if mode=='extra' else ''
external=f'<Relationship Id="external" Type="{rel}/hyperlink" Target="https://invalid.example/" TargetMode="External"/>' if mode=='external' else ''
buf=io.BytesIO()
with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>')
    z.writestr('_rels/.rels',f'<Relationships xmlns="{pkg}"><Relationship Id="rId1" Type="{rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
    z.writestr('xl/workbook.xml',f'<workbook xmlns="{ns}" xmlns:r="{rel}"><sheets><sheet name="survey" sheetId="1" r:id="rId1"/><sheet name="choices" sheetId="2" r:id="rId2"/>{extra}</sheets></workbook>')
    z.writestr('xl/_rels/workbook.xml.rels',f'<Relationships xmlns="{pkg}"><Relationship Id="rId1" Type="{rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="{rel}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId4" Type="{rel}/sharedStrings" Target="sharedStrings.xml"/>{external}</Relationships>')
    z.writestr('xl/worksheets/sheet1.xml',survey)
    z.writestr('xl/worksheets/sheet2.xml',choices)
    z.writestr('xl/sharedStrings.xml',f'<sst xmlns="{ns}">'+''.join('<si><t>'+escape(s)+'</t></si>' for s in strings)+'</sst>')
    if mode=='bomb':z.writestr('xl/unused.xml','x'*(2*1024*1024+1))
data=bytearray(buf.getvalue())
if mode=='crc':
    # Change CRC in first central-directory entry (local and central must agree).
    i=data.index(b'PK\x01\x02');data[i+16]^=1
sys.stdout.buffer.write(data)
