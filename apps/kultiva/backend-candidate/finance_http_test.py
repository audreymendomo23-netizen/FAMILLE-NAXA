import sys, threading, secrets, subprocess, json, urllib.request, urllib.error
from pathlib import Path
from uuid import uuid4
from isolated_bridge import make_server, token, db, literal
container=sys.argv[1]
# Setup only in disposable CI PostgreSQL, trusted provisioner; SQL fixture itself rolls back.
root=Path(__file__).parent
setup=(root/"finance-sync-test.sql").read_text().split("set local role authenticated;")[0]+"commit;\n"
subprocess.run(["docker","exec","-i",container,"psql","-X","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],input=setup,text=True,check=True)
org="10000000-0000-4000-8000-000000000001"; other="10000000-0000-4000-8000-000000000002"
site="81000000-0000-4000-8000-000000000001"; adm="20000000-0000-4000-8000-000000000001"; fin="20000000-0000-4000-8000-000000000011"
def assign(active,version):
    return db(container,adm,"select to_json(agricolte_candidate.assign_site_role("+literal(site)+"::uuid,"+literal(fin)+"::uuid,'finance',"+str(active).lower()+","+str(version)+"));")
assert assign(True,0)==1
secret=secrets.token_bytes(32); server=make_server(container,secret);threading.Thread(target=server.serve_forever,daemon=True).start()
base="http://127.0.0.1:"+str(server.server_port); auth=token(secret,fin,org)
event=str(uuid4()); entry=str(uuid4())
def pull(t,expected):
    req=urllib.request.Request(base+"/v1/finance/pull",data=json.dumps({"siteId":site,"after":"0"}).encode(),headers={"Authorization":"Bearer "+t,"Content-Type":"application/json"})
    try:
        with urllib.request.urlopen(req,timeout=15) as r: code=r.status
    except urllib.error.HTTPError as e: code=e.code
    assert code==expected,(code,expected)
try:
    subprocess.run(["node",str(root/"finance_web_client.mjs"),base,auth,org,site,event,entry],check=True,timeout=30)
    pull(token(secret,fin,other),403)
    assert assign(False,1)==2
    pull(auth,403)
    print("AGRICOLTE finance HTTP token scope and revocation PASS")
finally: server.shutdown();server.server_close()
