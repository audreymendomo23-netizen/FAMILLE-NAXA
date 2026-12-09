import sys,subprocess,json,threading,urllib.request,urllib.error
from uuid import uuid4
from pathlib import Path
from canonical_bridge import make_canonical_server
container=sys.argv[1];root=Path(__file__).parent
org="10000000-0000-4000-8000-000000000001";site="81000000-0000-4000-8000-000000000001";other="81000000-0000-4000-8000-000000000002";admin="20000000-0000-4000-8000-000000000001";field="20000000-0000-4000-8000-000000000012"
fixture=json.loads(subprocess.check_output(["node",str(root/"identity_fixture.mjs"),org,admin,field],text=True))
server=make_canonical_server(container,b"",fixture["config"]);threading.Thread(target=server.serve_forever,daemon=True).start();base="http://127.0.0.1:"+str(server.server_port)
def call(path,body,token,status=200):
    req=urllib.request.Request(base+path,data=json.dumps(body).encode(),headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"})
    try:
        with urllib.request.urlopen(req,timeout=20) as r: code=r.status;data=json.load(r)
    except urllib.error.HTTPError as e: code=e.code;data=json.load(e)
    assert code==status,(path,code,status,data)
    return data
try:
    for k in ["expired","wrongAudience","wrongIssuer","unknownKey","tampered"]: call("/v1/session",{"siteId":site},fixture[k],401)
    a=call("/v1/session",{"siteId":site},fixture["admin"]);assert a["actorId"]==admin and a["role"]=="administrator"
    call("/v1/session",{"siteId":other},fixture["admin"],403)
    directory=call("/v1/roles",{"siteId":site},fixture["admin"]);f=next(x for x in directory["members"] if x["actorId"]==field);assert f["active"] is False
    call("/v1/session",{"siteId":site},fixture["field"],403)
    change={"siteId":site,"targetId":field,"role":"field","active":True,"expectedVersion":f["version"]}
    result=call("/v1/roles/change",change,fixture["admin"]);assert result["version"]==f["version"]+1
    a=call("/v1/session",{"siteId":site},fixture["forgedRole"]);assert a["actorId"]==field and a["role"]=="field"
    call("/v1/roles",{"siteId":site},fixture["forgedRole"],403)
    call("/v1/roles/change",{**change,"role":"administrator"},fixture["admin"],400)
    call("/v1/roles/change",{**change,"targetId":admin},fixture["admin"],403)
    call("/v1/roles/change",change,fixture["admin"],403)
    call("/v1/roles/change",{**change,"active":False,"expectedVersion":result["version"]},fixture["admin"])
    call("/v1/session",{"siteId":site},fixture["field"],403)
    subprocess.run(["node",str(root/"session_web_client.mjs"),base,fixture["admin"],site,org,str(uuid4()),str(uuid4())],check=True,timeout=50)
    print("AGRICOLTE asymmetric identity verification, scoped role directory and immediate revocation PASS")
finally:server.shutdown();server.server_close()
