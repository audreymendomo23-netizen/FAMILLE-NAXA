from pathlib import Path
import re,sys
s=Path(sys.argv[1]).read_text()
tables=re.findall(r'^create table public\.(cz_b2_\w+)\(',s,re.M)
functions=re.findall(r'^create function public\.(cz_b2_\w+)\(',s,re.M)
assert len(tables)==len(set(tables))==29,tables
assert set(functions)=={'cz_b2_action','cz_b2_evidence_access','cz_b2_private_document_access','cz_b2_cm_holiday','cz_b2_net_amount','cz_b2_calendar_dates_valid','cz_b2_cm_revision'} and len(functions)==7,functions
assert len(re.findall(r'^commit;',s,re.M))==1
for tag in ('$acl$','$body$','$proof$','$doc$','$holiday):
 assert s.count(tag)==2,(tag,s.count(tag))
assert s.count("^[0-9a-f]{64}$")==5
assert len(s)<220000
assert 'cz_b2_holiday_calendars' in tables
assert 'alter table public.cz_b2_holiday_calendars enable row level security;' in s
assert 'revoke all on public.cz_b2_holiday_calendars from public,anon,authenticated,service_role;' in s
assert 'grant select on public.cz_b2_holiday_calendars to service_role;' in s
# Detect unbalanced SQL parentheses outside quoted strings and line comments.
depth=0
for n,line in enumerate(s.splitlines(),1):
 clean=re.sub(r"'(?:''|[^'])*'", "''", line).split('--',1)[0]
 for char in clean:
  if char=='(': depth+=1
  elif char==')': depth-=1
  assert depth>=0,(n,'unexpected closing parenthesis')
assert depth==0,('unclosed parentheses',depth)
print("COTIZ_B2_SQL_SOURCE_INTEGRITY_PASS",len(tables),len(functions))
,'$net):
 assert s.count(tag)==2,(tag,s.count(tag))
assert s.count("^[0-9a-f]{64}$")==5
assert len(s)<220000
# Detect unbalanced SQL parentheses outside quoted strings and line comments.
depth=0
for n,line in enumerate(s.splitlines(),1):
 clean=re.sub(r"'(?:''|[^'])*'", "''", line).split('--',1)[0]
 for char in clean:
  if char=='(': depth+=1
  elif char==')': depth-=1
  assert depth>=0,(n,'unexpected closing parenthesis')
assert depth==0,('unclosed parentheses',depth)
print("COTIZ_B2_SQL_SOURCE_INTEGRITY_PASS",len(tables),len(functions))
,'$valid):
 assert s.count(tag)==2,(tag,s.count(tag))
assert s.count("^[0-9a-f]{64}$")==5
assert len(s)<220000
# Detect unbalanced SQL parentheses outside quoted strings and line comments.
depth=0
for n,line in enumerate(s.splitlines(),1):
 clean=re.sub(r"'(?:''|[^'])*'", "''", line).split('--',1)[0]
 for char in clean:
  if char=='(': depth+=1
  elif char==')': depth-=1
  assert depth>=0,(n,'unexpected closing parenthesis')
assert depth==0,('unclosed parentheses',depth)
print("COTIZ_B2_SQL_SOURCE_INTEGRITY_PASS",len(tables),len(functions))
,'$revision):
 assert s.count(tag)==2,(tag,s.count(tag))
assert s.count("^[0-9a-f]{64}$")==5
assert len(s)<220000
# Detect unbalanced SQL parentheses outside quoted strings and line comments.
depth=0
for n,line in enumerate(s.splitlines(),1):
 clean=re.sub(r"'(?:''|[^'])*'", "''", line).split('--',1)[0]
 for char in clean:
  if char=='(': depth+=1
  elif char==')': depth-=1
  assert depth>=0,(n,'unexpected closing parenthesis')
assert depth==0,('unclosed parentheses',depth)
print("COTIZ_B2_SQL_SOURCE_INTEGRITY_PASS",len(tables),len(functions))
):
 assert s.count(tag)==2,(tag,s.count(tag))
assert s.count("^[0-9a-f]{64}$")==5
assert len(s)<220000
# Detect unbalanced SQL parentheses outside quoted strings and line comments.
depth=0
for n,line in enumerate(s.splitlines(),1):
 clean=re.sub(r"'(?:''|[^'])*'", "''", line).split('--',1)[0]
 for char in clean:
  if char=='(': depth+=1
  elif char==')': depth-=1
  assert depth>=0,(n,'unexpected closing parenthesis')
assert depth==0,('unclosed parentheses',depth)
print("COTIZ_B2_SQL_SOURCE_INTEGRITY_PASS",len(tables),len(functions))
