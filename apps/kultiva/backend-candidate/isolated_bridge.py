"""Disposable loopback HTTP bridge only; real signed fixture tokens, PostgreSQL RLS mock auth.uid.
Never deploy this server, fixture issuer or privileged psql transport in production."""
import base64, hashlib, hmac, json, re, subprocess, time, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from uuid import UUID
from datetime import datetime
ISS="agricolte-ci"; AUD="agricolte-isolated"
def b64(b): return base64.urlsafe_b64encode(b).decode().rstrip("=")
def unb64(s): return base64.urlsafe_b64decode(s+"="*((-len(s))%4))
def uuid(v):
    if not isinstance(v,str) or str(UUID(v))!=v: raise ValueError("uuid")
    return v
def token(secret,sub,org,exp=None):
    p=b64(json.dumps({"alg":"HS256","typ":"JWT"}).encode())+"."+b64(json.dumps({"iss":ISS,"aud":AUD,"sub":sub,"org":org,"exp":int(time.time())+60 if exp is None else exp}).encode())
    return p+"."+b64(hmac.digest(secret,p.encode(),"sha256"))
def authenticate(secret,header):
    if not header.startswith("Bearer ") or len(header)>4096: raise ValueError("auth")
    a,b,c=header[7:].split(".")
    if not hmac.compare_digest(hmac.digest(secret,(a+"."+b).encode(),"sha256"),unb64(c)): raise ValueError("auth")
    h=json.loads(unb64(a)); p=json.loads(unb64(b))
    if h!={"alg":"HS256","typ":"JWT"} or p.get("iss")!=ISS or p.get("aud")!=AUD or type(p.get("exp")) is not int or not time.time()<p["exp"]<=time.time()+300: raise ValueError("auth")
    return uuid(p["sub"]),uuid(p["org"])
def literal(v):
    # Standard-conforming strings, reject control characters. SQL identifiers are static.
    if not isinstance(v,str) or any(ord(c)<32 for c in v) or len(v)>500: raise ValueError("text")
    return "'"+v.replace("'","''")+"'"
def db(container,actor,sql):
    query="SET standard_conforming_strings=on; SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub',"+literal(actor)+",false); "+sql
    result=subprocess.run(["docker","exec","-i",container,"psql","-X","-qAt","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],input=query,text=True,capture_output=True,timeout=10)
    if result.returncode: raise PermissionError("db rejected")
    return json.loads(result.stdout.strip().splitlines()[-1])
def make_server(container,secret,port=0):
    if len(secret)<32: raise ValueError("fixture key too short")
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def send(self,code,obj):
            raw=json.dumps(obj,separators=(",",":")).encode()
            self.send_response(code); self.send_header("Content-Type","application/json");self.send_header("Cache-Control","no-store");self.send_header("Content-Length",str(len(raw)));self.end_headers();self.wfile.write(raw)
        def do_POST(self):
            try: actor,org=authenticate(secret,self.headers.get("Authorization",""))
            except Exception: return self.send(401,{"error":"unauthorized"})
            try:
                n=int(self.headers.get("Content-Length","0"))
                if not 0<n<=16384: raise ValueError("size")
                p=json.loads(self.rfile.read(n))
                if self.path in ("/v1/activity/push","/v1/activity/pull"):
                    site=uuid(p["siteId"]); sv=literal(site)+"::uuid"; ov=literal(org)+"::uuid"
                    domain=p["domain"]
                    if domain not in ("field","logistics"): raise ValueError("domain")
                    dv=literal(domain); write=self.path=="/v1/activity/push"
                    if not db(container,actor,"select to_json(agricolte_candidate.activity_site_scope("+sv+","+ov+","+dv+","+str(write).lower()+"));"): raise PermissionError("activity scope")
                    if write:
                        eid=literal(uuid(p["eventId"]))+"::uuid"; aid=literal(uuid(p["activityId"]))+"::uuid"; version=p["expectedVersion"]
                        if type(version) is not int or not 0<=version<=2147483647 or not isinstance(p["command"],dict): raise ValueError("event")
                        payload=json.dumps(p["command"],ensure_ascii=True,separators=(",",":"))
                        if len(payload)>500: raise ValueError("payload bound")
                        return self.send(200,db(container,actor,"select agricolte_candidate.apply_site_activity("+sv+","+eid+","+aid+","+dv+","+str(version)+","+literal(payload)+"::jsonb);"))
                    cursor=p.get("after","0")
                    if not isinstance(cursor,str) or not re.fullmatch(r"0|[1-9][0-9]{0,18}",cursor) or int(cursor)>9223372036854775807: raise ValueError("cursor")
                    rows=db(container,actor,"select coalesce(json_agg(json_build_object('receipt',result,'command',command) order by sequence),'[]'::json) from (select * from agricolte_candidate.site_activity_events where site_id="+sv+" and organization_id="+ov+" and domain="+dv+" and sequence>"+cursor+" order by sequence limit 101) q;")
                    page=rows[:100]
                    return self.send(200,{"siteId":site,"organizationId":org,"domain":domain,"events":page,"next":page[-1]["receipt"]["sequence"] if page else cursor,"hasMore":len(rows)>100})
                if self.path in ("/v1/finance/push","/v1/finance/pull"):
                    site=uuid(p["siteId"]); sv=literal(site)+"::uuid"; ov=literal(org)+"::uuid"
                    if not db(container,actor,"select to_json(agricolte_candidate.finance_site_scope("+sv+","+ov+"));"): raise PermissionError("finance scope")
                    if self.path=="/v1/finance/push":
                        eid=literal(uuid(p["eventId"]))+"::uuid"; entry=literal(uuid(p["entryId"]))+"::uuid"; version=p["expectedVersion"]
                        if type(version) is not int or not 0<=version<=2147483647 or not isinstance(p["command"],dict): raise ValueError("event")
                        payload=json.dumps(p["command"],ensure_ascii=True,separators=(",",":"))
                        if len(payload)>500: raise ValueError("payload bound")
                        result=db(container,actor,"select agricolte_candidate.apply_finance_event("+sv+","+eid+","+entry+","+str(version)+","+literal(payload)+"::jsonb);")
                        return self.send(200,result)
                    cursor=p.get("after","0")
                    if not isinstance(cursor,str) or not re.fullmatch(r"0|[1-9][0-9]{0,18}",cursor) or int(cursor)>9223372036854775807: raise ValueError("cursor")
                    rows=db(container,actor,"select coalesce(json_agg(json_build_object('receipt',result,'command',command) order by sequence),'[]'::json) from (select * from agricolte_candidate.finance_events where site_id="+sv+" and organization_id="+ov+" and sequence>"+cursor+" order by sequence limit 101) q;")
                    page=rows[:100]
                    return self.send(200,{"siteId":site,"organizationId":org,"events":page,"next":page[-1]["receipt"]["sequence"] if page else cursor,"hasMore":len(rows)>100})
                case=uuid(p["caseId"]); caseval=literal(case)+"::uuid"
                # All paths apply RLS and explicitly scope to the token organisation.
                membership="exists(select 1 from agricolte_candidate.cases where id="+caseval+" and organization_id="+literal(org)+"::uuid)"
                if self.path=="/v1/cases/open":
                    sql="select to_json(agricolte_candidate.open_case("+caseval+","+literal(org)+"::uuid,"+literal(p["subject"])+"));"
                elif self.path=="/v1/cases/observations":
                    sql="select coalesce(json_agg(json_build_object('id',id,'caseId',case_id,'observedAt',observed_at,'note',note,'severity',severity) order by observed_at,id),'[]'::json) from agricolte_candidate.observations where case_id="+caseval+" and organization_id="+literal(org)+"::uuid;"
                elif self.path=="/v1/sync/pull":
                    if not db(container,actor,"select to_json("+membership+");"): raise PermissionError("scope")
                    sql="select coalesce(json_agg(json_build_object('id',id,'caseId',case_id,'observedAt',observed_at,'note',note,'severity',severity) order by observed_at,id),'[]'::json) from (select * from agricolte_candidate.observations where case_id="+caseval+" and organization_id="+literal(org)+"::uuid order by observed_at,id limit 101) q;"
                    rows=db(container,actor,sql)
                    if len(rows)>100: return self.send(409,{"error":"snapshot_limit"})
                    return self.send(200,{"scope":org,"caseId":case,"observations":rows})
                elif self.path=="/v1/sync/observation":
                    eid=uuid(p["eventId"]); at=p["observedAt"]; parsed=datetime.fromisoformat(at.replace("Z","+00:00"))
                    if parsed.tzinfo is None: raise ValueError("timezone")
                    if type(p.get("severity")) is not int or not 0<=p["severity"]<=5: raise ValueError("severity")
                    if not db(container,actor,"select to_json("+membership+");"): raise PermissionError("scope")
                    sql="select to_json(agricolte_candidate.record_observation("+literal(eid)+"::uuid,"+caseval+","+literal(at)+"::timestamptz,"+literal(p["note"])+","+str(p["severity"])+"::smallint));"
                    result=db(container,actor,sql)
                    if result!=eid: raise PermissionError("receipt")
                    return self.send(200,{"eventId":eid,"caseId":case,"state":"acknowledged","scope":org})
                elif self.path=="/v1/cases/grant":
                    if not db(container,actor,"select to_json("+membership+");"): raise PermissionError("scope")
                    if type(p.get("subject")) is not bool or type(p.get("observations")) is not bool: raise ValueError("fields")
                    sql="select to_json(agricolte_candidate.issue_grant("+literal(uuid(p["grantId"]))+"::uuid,"+caseval+","+literal(uuid(p["expertId"]))+"::uuid,now()+interval '1 day',"+str(p["subject"]).lower()+","+str(p["observations"]).lower()+"));"
                elif self.path=="/v1/cases/note":
                    if not db(container,actor,"select to_json("+membership+");"): raise PermissionError("scope")
                    grant=literal(uuid(p["grantId"]))+"::uuid"
                    if not db(container,actor,"select to_json(exists(select 1 from agricolte_candidate.grants where id="+grant+" and case_id="+caseval+" and organization_id="+literal(org)+"::uuid));"): raise PermissionError("grant")
                    sql="select to_json(agricolte_candidate.submit_expert_note("+literal(uuid(p["noteId"]))+"::uuid,"+grant+","+literal(p["note"])+"));"
                elif self.path=="/v1/cases/close":
                    if not db(container,actor,"select to_json("+membership+");"): raise PermissionError("scope")
                    sql="select to_json(agricolte_candidate.close_case("+caseval+"));"
                else: return self.send(404,{"error":"route"})
                self.send(200,{"result":db(container,actor,sql)})
            except PermissionError: self.send(403,{"error":"denied"})
            except Exception: self.send(400,{"error":"invalid"})
    return ThreadingHTTPServer(("127.0.0.1",port),Handler)
