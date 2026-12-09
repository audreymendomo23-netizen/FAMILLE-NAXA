"""Disposable trusted bridge. Never deploy; client supplies commands, never snapshots."""
import json, subprocess, base64, re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from isolated_bridge import authenticate, uuid, literal
ROOT=Path(__file__).parent
def trusted_db(container,sql):
    r=subprocess.run(["docker","exec","-i",container,"psql","-X","-qAt","-U","postgres","-d","postgres","-v","ON_ERROR_STOP=1"],input=sql,text=True,capture_output=True,timeout=15)
    if r.returncode: raise PermissionError("trusted database rejected")
    return json.loads(r.stdout.strip().splitlines()[-1])
def jsonarg(v):
    # Only base64 alphabet enters SQL literal. All names are static.
    enc=base64.b64encode(json.dumps(v,ensure_ascii=False,separators=(",",":")).encode()).decode()
    return "convert_from(decode('"+enc+"','base64'),'UTF8')::jsonb"
def make_canonical_server(container,secret,identity_config=None):
    def identity(header):
        if identity_config is None: return authenticate(secret,header)
        result=subprocess.run(['node',str(ROOT/'identity-verify.mjs'),'--stdin'],input=json.dumps({'header':header,'config':identity_config}),text=True,capture_output=True,timeout=5,check=True)
        claims=json.loads(result.stdout);return uuid(claims['actorId']),uuid(claims['organizationId'])
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def send(self,code,obj):
            raw=json.dumps(obj,separators=(",",":")).encode()
            self.send_response(code);self.send_header("Content-Type","application/json");self.send_header("Cache-Control","no-store");self.send_header("Content-Length",str(len(raw)));self.end_headers();self.wfile.write(raw)
        def do_POST(self):
            try: actor,org=identity(self.headers.get("Authorization",""))
            except Exception: return self.send(401,{"error":"unauthorized"})
            try:
                n=int(self.headers.get("Content-Length","0"))
                if not 0<n<=8192: raise ValueError("body")
                p=json.loads(self.rfile.read(n))
                site=uuid(p["siteId"])
                args=",".join(literal(x)+"::uuid" for x in (site,org,actor))
                if self.path not in ("/v1/canonical/read","/v1/canonical/push","/v1/canonical/field","/v1/canonical/receipt","/v1/session","/v1/roles","/v1/roles/change"): return self.send(404,{"error":"unknown route"})

                if self.path in ("/v1/session","/v1/roles"):
                    if set(p)!={"siteId"}: raise ValueError("shape")
                    fn="site_session" if self.path=="/v1/session" else "site_role_directory"
                    return self.send(200,trusted_db(container,"select agricolte_candidate."+fn+"("+args+");"))
                if self.path=="/v1/roles/change":
                    if set(p)!={"siteId","targetId","role","active","expectedVersion"} or p["role"] not in ("finance","field","logistics","viewer") or type(p["active"]) is not bool or type(p["expectedVersion"]) is not int or not 0<=p["expectedVersion"]<2147483647: raise ValueError("role shape")
                    target=literal(uuid(p["targetId"]))+"::uuid"
                    return self.send(200,trusted_db(container,"select agricolte_candidate.site_role_change("+args+","+target+","+literal(p["role"])+","+str(p["active"]).lower()+","+str(p["expectedVersion"])+");"))
                if self.path=="/v1/canonical/read":
                    if set(p)!={"siteId"}: raise ValueError("shape")
                    return self.send(200,trusted_db(container,"select agricolte_candidate.canonical_read("+args+");"))
                if self.path=="/v1/canonical/field":
                    if set(p)!={"siteId"}: raise ValueError("shape")
                    return self.send(200,trusted_db(container,"select agricolte_candidate.canonical_field_view("+args+");"))
                if self.path=="/v1/canonical/receipt":
                    if set(p)!={"siteId","eventId"}: raise ValueError("shape")
                    return self.send(200,trusted_db(container,"select agricolte_candidate.canonical_receipt("+args+","+literal(uuid(p["eventId"]))+"::uuid);"))
                if set(p)!={"siteId","revision","command"} or type(p["revision"]) is not int or not 0<=p["revision"]<=1000 or not isinstance(p["command"],dict): raise ValueError("shape")
                command=p["command"]
                kind=command.get("kind")
                if not isinstance(kind,str) or not re.fullmatch(r"[a-z]+\.[a-zA-Z]+",kind): raise ValueError("kind")
                before=trusted_db(container,"select agricolte_candidate.canonical_for_write("+args+","+literal(kind)+");")
                result=subprocess.run(["node",str(ROOT/"canonical_apply.mjs")],input=json.dumps({"state":before["snapshot"],"siteId":site,"command":command}),text=True,capture_output=True,timeout=10,check=True)
                applied=json.loads(result.stdout)
                if not applied["ok"]: return self.send(409,{"error":applied["reason"]})
                if not applied.get("duplicate") and p["revision"]!=before["revision"]: return self.send(409,{"error":"revision conflict"})
                try: receipt=trusted_db(container,"select agricolte_candidate.canonical_commit("+args+","+str(p["revision"])+","+jsonarg(command)+","+jsonarg(applied["state"])+");")
                except PermissionError: return self.send(409,{"error":"commit rejected; reload scope"})
                return self.send(200,receipt)
            except PermissionError: return self.send(403,{"error":"denied"})
            except (ValueError,TypeError,KeyError,subprocess.SubprocessError): return self.send(400,{"error":"invalid request"})
    return ThreadingHTTPServer(("127.0.0.1",0),Handler)
