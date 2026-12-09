import sys,threading,secrets,json,urllib.request,urllib.error,subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
from isolated_bridge import token,literal
from canonical_bridge import make_canonical_server,trusted_db,jsonarg
container=sys.argv[1]
org="10000000-0000-4000-8000-000000000001"; other="10000000-0000-4000-8000-000000000002"
site="81000000-0000-4000-8000-000000000001"; admin="20000000-0000-4000-8000-000000000001"; viewer="20000000-0000-4000-8000-000000000022"
seed={"schema":1,"farms":[{"id":site,"name":"Fixture","structure":"cooperative","version":1}],"plots":[],"cycles":[],"events":[],"outbox":[]}
trusted_db(container,"insert into agricolte_candidate.canonical_sites(site_id,organization_id,snapshot) values("+literal(site)+","+literal(org)+","+jsonarg(seed)+") returning to_json(revision);")
assert trusted_db(container,"select to_json(has_function_privilege('authenticated','agricolte_candidate.canonical_commit(uuid,uuid,uuid,integer,jsonb,jsonb)','EXECUTE'));") is False
secret=secrets.token_bytes(32);server=make_canonical_server(container,secret);threading.Thread(target=server.serve_forever,daemon=True).start()
base="http://127.0.0.1:"+str(server.server_port)
def call(path,body,actor=admin,organization=org,status=200):
    req=urllib.request.Request(base+path,data=json.dumps({"siteId":site,**body}).encode(),headers={"Authorization":"Bearer "+token(secret,actor,organization),"Content-Type":"application/json"})
    try:
        with urllib.request.urlopen(req,timeout=25) as r: code=r.status;data=json.load(r)
    except urllib.error.HTTPError as e: code=e.code;data=json.load(e)
    assert code==status,(code,status,data)
    return data
def uid():return str(uuid4())
rev=0
def cmd(kind,entity,payload,version=0):
    return {"id":uid(),"entityId":entity,"farmId":site,"kind":kind,"expectedVersion":version,"payload":payload}
def push(c,expected=200,revision=None):
    global rev
    r=call("/v1/canonical/push",{"revision":rev if revision is None else revision,"command":c},status=expected)
    if expected==200: rev=max(rev,r["revision"])
    return r
try:
    plot,cycle,lot,offer,order,batch,group,member,pledge=[uid() for _ in range(9)]
    push(cmd("plot.create",plot,{"name":"P","areaM2":100}))
    push(cmd("cycle.create",cycle,{"plotId":plot,"crop":"Maïs","start":"2026-12-01"}))
    harvest=cmd("event.record",lot,{"cycleId":cycle,"type":"harvest","date":"2026-12-02","note":"R","quantity":10000,"unit":"g"})
    receipt=push(harvest);assert receipt==push(harvest,revision=2)
    push(cmd("offer.create",offer,{"lotId":lot,"title":"Maïs","quantityG":8000,"priceXafPerKg":1000}))
    push(cmd("batch.create",batch,{"lotId":lot,"product":"Farine","date":"2026-12-03","inputG":3000,"outputG":2000,"reference":"B"}),409)
    push(cmd("order.reserve",order,{"offerId":offer,"buyerAlias":"A","quantityG":6000},1))
    push(cmd("order.reserve",uid(),{"offerId":offer,"buyerAlias":"B","quantityG":3000},2),409)
    push(cmd("order.partial",order,{"quantityG":2000,"reference":"L"},1))
    push(cmd("order.cancelRemainder",order,{"reference":"C"},2))
    push(cmd("offer.close",offer,{"reference":"F"},3))
    push(cmd("batch.create",batch,{"lotId":lot,"product":"Farine","date":"2026-12-03","inputG":5000,"outputG":4000,"reference":"B"}))
    push(cmd("group.create",group,{"name":"Coop","capacity":1}))
    push(cmd("member.add",member,{"groupId":group,"alias":"M","reference":"M"}))
    push(cmd("member.add",uid(),{"groupId":group,"alias":"Autre","reference":"A"}),409)
    push(cmd("pledge.create",pledge,{"memberId":member,"amountXaf":2500,"purpose":"Cotisation","due":"2026-12-10"}))
    push(cmd("pledge.cancel",pledge,{"date":"2026-12-09","reference":"C"},1))
    push(cmd("plot.create",uid(),{"name":"Stale","areaM2":100}),409,revision=0)
    call("/v1/canonical/read",{},actor=viewer,status=403)
    call("/v1/canonical/read",{},organization=other,status=403)
    snap=call("/v1/canonical/read",{})
    assert snap["revision"]==rev and len(snap["snapshot"]["outbox"])==rev
    assert snap["snapshot"]["orders"][0]["deliveredG"]==2000 and snap["snapshot"]["batches"][0]["inputG"]==5000 and snap["snapshot"]["pledges"][0]["status"]=="cancelled"
    # Two independent clients compete for the same 3000 g remaining; no last-write-wins.
    prior=rev
    competitors=[cmd("offer.create",uid(),{"lotId":lot,"title":"Concurrent","quantityG":2000,"priceXafPerKg":1000}) for _ in range(2)]
    def race(c):
        req=urllib.request.Request(base+"/v1/canonical/push",data=json.dumps({"siteId":site,"revision":prior,"command":c}).encode(),headers={"Authorization":"Bearer "+token(secret,admin,org),"Content-Type":"application/json"})
        try:
            with urllib.request.urlopen(req,timeout=25) as r: return r.status
        except urllib.error.HTTPError as e: return e.code
    with ThreadPoolExecutor(max_workers=2) as pool: outcomes=list(pool.map(race,competitors))
    assert sorted(outcomes)==[200,409],outcomes
    after=call("/v1/canonical/read",{})
    assert after["revision"]==prior+1 and len([o for o in after["snapshot"]["offers"] if o["state"]=="open"])==1
    print("AGRICOLTE canonical concurrent stock allocation CAS PASS")
    subprocess.run(["node",str(Path(__file__).parent/"canonical_web_client.mjs"),base,token(secret,admin,org),site,org,uid(),uid()],check=True,timeout=40)
    # Previously revoked field agent re-enabled for this test only.
    field="20000000-0000-4000-8000-000000000012"
    def assign(active,version):
        return trusted_db(container,"select set_config('request.jwt.claim.sub',"+literal(admin)+",false);select to_json(agricolte_candidate.assign_site_role("+literal(site)+"::uuid,"+literal(field)+"::uuid,'field',"+str(active).lower()+","+str(version)+"));")
    assert assign(True,2)==3
    view=call("/v1/canonical/field",{},actor=field)
    assert "snapshot" not in view and "orders" not in view and "outbox" not in view
    rev=view["revision"]
    def field_push(c,status=200):
        global rev
        r=call("/v1/canonical/push",{"revision":rev,"command":c},actor=field,status=status)
        if status==200: rev=r["revision"]
        return r
    herd,pond,fish=uid(),uid(),uid()
    h=cmd("herd.create",herd,{"name":"Bovins","species":"Bovin","count":10,"date":"2026-12-01"})
    ack=field_push(h)
    assert ack==call("/v1/canonical/receipt",{"eventId":h["id"]},actor=field)
    call("/v1/canonical/receipt",{"eventId":h["id"]},actor=admin,status=403)
    field_push(cmd("herd.event",herd,{"type":"death","quantity":11,"date":"2026-12-02","note":"R"},1),409)
    field_push(cmd("herd.event",herd,{"type":"death","quantity":2,"date":"2026-12-02","note":"R"},1))
    field_push(cmd("pond.create",pond,{"name":"P","areaM2":30}))
    field_push(cmd("fish.create",fish,{"pondId":pond,"species":"Tilapia","count":100,"date":"2026-12-01"}))
    field_push(cmd("fish.close",fish,{"date":"2026-12-02"},1),409)
    field_push(cmd("fish.event",fish,{"type":"harvest","quantity":100,"date":"2026-12-02","note":"R"},1))
    field_push(cmd("fish.close",fish,{"date":"2026-12-03"},2))
    field_push(cmd("plot.create",uid(),{"name":"Denied","areaM2":100}),403)
    call("/v1/canonical/read",{},actor=field,status=403)
    view=call("/v1/canonical/field",{},actor=field)
    assert view["herds"][0]["count"]==8 and view["fishCycles"][0]["status"]=="closed"
    assert assign(False,3)==4
    call("/v1/canonical/field",{},actor=field,status=403)
    call("/v1/canonical/receipt",{"eventId":h["id"]},actor=field,status=403)
    field_push(h,403)
    print("AGRICOLTE canonical livestock aquaculture field scope and receipt revocation PASS")
    print("AGRICOLTE canonical production, stock, order, transformation and cooperative HTTP PASS")
finally:server.shutdown();server.server_close()
