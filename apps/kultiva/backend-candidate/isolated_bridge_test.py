import json, os, sys, threading, urllib.request, urllib.error, secrets, time, subprocess
from pathlib import Path
from isolated_bridge import make_server,token
from uuid import uuid4
secret=secrets.token_bytes(32); server=make_server(sys.argv[1],secret)
threading.Thread(target=server.serve_forever,daemon=True).start()
base="http://127.0.0.1:"+str(server.server_port)
org="10000000-0000-4000-8000-000000000001"; other="10000000-0000-4000-8000-000000000002"
owner="20000000-0000-4000-8000-000000000001"; outsider="20000000-0000-4000-8000-000000000002"; expert="30000000-0000-4000-8000-000000000001"
case=str(uuid4()); event=str(uuid4()); grant=str(uuid4())
def call(path,p,auth,expected=200):
    req=urllib.request.Request(base+path,data=json.dumps(p).encode(),headers={"Content-Type":"application/json","Authorization":"Bearer "+auth})
    try:
        with urllib.request.urlopen(req,timeout=20) as r: code=r.status; data=json.load(r)
    except urllib.error.HTTPError as e: code=e.code;data=json.load(e)
    assert code==expected,(path,code,data);return data
o=token(secret,owner,org); x=token(secret,outsider,other); e=token(secret,expert,org)
try:
    call("/v1/cases/open",{"caseId":case,"subject":"Fixture"},o+"x",401)
    call("/v1/cases/open",{"caseId":case,"subject":"Fixture"},token(secret,owner,org,int(time.time())-1),401)
    assert call("/v1/cases/open",{"caseId":case,"subject":"Fixture"},o)["result"]==case
    p={"caseId":case,"eventId":event,"observedAt":"2026-01-01T00:00:00Z","note":"Web puis Android","severity":2}
    assert call("/v1/sync/observation",p,o)["eventId"]==event
    assert call("/v1/sync/observation",p,o)["eventId"]==event
    call("/v1/sync/observation",{**p,"note":"collision"},o,403)
    call("/v1/sync/observation",p,x,403)
    assert len(call("/v1/cases/observations",{"caseId":case},o)["result"])==1
    assert call("/v1/cases/observations",{"caseId":case},x)["result"]==[]
    call("/v1/cases/grant",{"caseId":case,"grantId":grant,"expertId":expert,"subject":True,"observations":True},o)
    assert len(call("/v1/cases/observations",{"caseId":case},e)["result"])==1
    call("/v1/cases/note",{"caseId":case,"grantId":grant,"noteId":str(uuid4()),"note":"Avis fixture"},e)
    # Execute the actual browser-compatible JS adapter against the same HTTP/Postgres server.
    web_event=str(uuid4())
    subprocess.run(["node",str(Path(__file__).with_name("isolated_web_client.mjs")),base,o,org,case,web_event],check=True,timeout=20)
    assert len(call("/v1/cases/observations",{"caseId":case},e)["result"])==2
    assert len(call("/v1/sync/pull",{"caseId":case},e)["observations"])==2
    call("/v1/sync/pull",{"caseId":case},x,403)
    call("/v1/cases/close",{"caseId":case},e,403)
    call("/v1/cases/close",{"caseId":case},o)
    assert call("/v1/cases/observations",{"caseId":case},e)["result"]==[]
    call("/v1/sync/pull",{"caseId":case},e,403)
    call("/v1/sync/observation",{**p,"eventId":str(uuid4())},o,403)
    print("AGRICOLTE isolated signed-token HTTP + SQL roundtrip PASS")
finally: server.shutdown();server.server_close()
