from pathlib import Path
import re,sys
s=Path(sys.argv[1]).read_text()
tables=re.findall(r'^create table public\.(cz_b2_\w+)\(',s,re.M)
functions=re.findall(r'^create function public\.(cz_b2_\w+)\(',s,re.M)
assert len(tables)==len(set(tables))==28,tables
assert set(functions)=={'cz_b2_action','cz_b2_evidence_access','cz_b2_private_document_access','cz_b2_cm_holiday','cz_b2_net_amount'} and len(functions)==5,functions
assert len(re.findall(r'^commit;',s,re.M))==1
for tag in ('$acl$','$body$','$proof$','$doc$','$holiday$','$net$'):
 assert s.count(tag)==2,(tag,s.count(tag))
assert s.count("^[0-9a-f]{64}$")==5
assert len(s)<220000
print("COTIZ_B2_SQL_SOURCE_INTEGRITY_PASS",len(tables),len(functions))
