from scientific_independent_review import *
from tempfile import TemporaryDirectory
p={"reviewId":"a"*64};d={"reviewId":"a"*64,"reviewerId":"fixture","decision":"accept_research_only","criteria":{k:"pass" for k in CRITERIA},"rationale":"synthetic test only","conflictDeclared":False,"reviewReference":"fixture","reviewedAt":"2026-12-11"}
try:verify_decision(p,d,{},b"fake")
except PermissionError:pass
else:raise AssertionError("unregistered reviewer accepted")
with TemporaryDirectory() as tmp:
    x=Path(tmp);subprocess.run(["openssl","genpkey","-algorithm","RSA","-pkeyopt","rsa_keygen_bits:2048","-out",str(x/"private.pem")],check=True,capture_output=True)
    pub=subprocess.check_output(["openssl","pkey","-in",str(x/"private.pem"),"-pubout"]).decode()
    (x/"data").write_bytes(canon(d));sig=subprocess.check_output(["openssl","dgst","-sha256","-sign",str(x/"private.pem"),str(x/"data")])
    registry={"fixture":{"active":True,"independent":True,"identityEvidence":"synthetic","mandateReference":"synthetic","publicKeyPem":pub}}
    assert verify_decision(p,d,registry,sig)["adviceAuthorized"] is False
    try:verify_decision(p,{**d,"rationale":"tampered"},registry,sig)
    except PermissionError:pass
    else:raise AssertionError("tampered signature")
print("Reviewer enrollment, detached signature, tamper refusal PASS (synthetic; no human review)")
