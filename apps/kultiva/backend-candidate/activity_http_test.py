import sys, threading, secrets, subprocess, json, urllib.request, urllib.error
from pathlib import Path
from uuid import uuid4
from isolated_bridge import make_server, token, db, literal
container=sys.argv[1]; root=Path(__file__).parent
setup=(root/"site-activity-test.sql").read_text().split("set local role authenticated;")[0]+"commit;\n"
subprocess.run(["docker","exec","-i",container,"psql","-X","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],input=setup,text=True,check=True)
org="10000000-0000-4000-8000-000000000001"; other="10000000-0000-4000-8000-000000000002"
site="81000000-0000-4000-8000-000000000001"; adm="20000000-0000-4000-8000-000000000001"; field="20000000-0000-4000-8000-000000000012"; logi="20000000-0000-4000-8000-000000000021"; viewer="20000000-0000-4000-8000-000000000022"
def assign(user,role,active=True,version=0):
    return db(container,adm,"select to_json(agricolte_candidate.assign_site_role("+literal(site)+"::uuid,"+literal(user)+"::uuid,"+literal(role)+","+str(active).lower()+","+str(version)+"));")
assign(field,"field");assign(logi,"logistics");assign(viewer,"viewer")
secret=secrets.token_bytes(32);server=make_server(container,secret);threading.Thread(target=server.serve_forever,daemon=True).start()
base="http://127.0.0.1:"+str(server.server_port)
def call(path,p,actor,code=200,organization=org):
    req=urllib.request.Request(base+path,data=json.dumps({"siteId":site,**p}).encode(),headers={"Authorization":"Bearer "+token(secret,actor,organization),"Content-Type":"application/json"})
    try:
        with urllib.request.urlopen(req,timeout=15) as r: status=r.status;data=json.load(r)
    except urllib.error.HTTPError as e: status=e.code;data=json.load(e)
    assert status==code,(path,status,code,data)
    return data
p={"domain":"field","eventId":str(uuid4()),"activityId":str(uuid4()),"expectedVersion":0,"command":{"kind":"record","date":"2026-12-01","reference":"F-1","note":"Field observation fixture"}}
try:
    a=call("/v1/activity/push",p,field)
    assert a==call("/v1/activity/push",p,field) and a["businessMutation"] is False
    call("/v1/activity/push",{**p,"domain":"logistics"},field,403)
    call("/v1/activity/pull",{"domain":"field"},logi,403)
    call("/v1/activity/pull",{"domain":"field"},viewer,403,other)
    v=call("/v1/activity/pull",{"domain":"field"},viewer)
    assert len(v["events"])==1 and v["events"][0]["receipt"]==a
    assert call("/v1/activity/pull",{"domain":"field","after":v["next"]},viewer)["events"]==[]
    review={**p,"eventId":str(uuid4()),"expectedVersion":1,"command":{"kind":"review","date":"2026-12-02","reference":"review"}}
    call("/v1/activity/push",review,viewer,403)
    call("/v1/activity/push",review,field,403)
    assert call("/v1/activity/push",review,adm)["version"]==2
    assign(field,"field",False,1)
    call("/v1/activity/pull",{"domain":"field"},field,403)
    call("/v1/activity/push",p,field,403)
    print("AGRICOLTE activity HTTP domain isolation, replay and review PASS")
finally: server.shutdown();server.server_close()
