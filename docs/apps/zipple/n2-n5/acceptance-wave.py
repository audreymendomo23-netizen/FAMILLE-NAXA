import csv, json, os, pathlib, re, subprocess, sys
root=pathlib.Path("docs/apps/zipple")
wave=int(os.environ["ZIPPLE_ACCEPTANCE_WAVE"])
assert 1<=wave<=4
with (root/"REGISTRE_RECETTES_B2_B6.csv").open(encoding="utf-8",newline="") as f:
    rows=list(csv.DictReader(f))
assert len(rows)==179 and len({r["id"] for r in rows})==179
# Explicit executable scenario bindings; never equate a partial marker with exhaustive acceptance.
bindings=json.loads((root/"n2-n5"/"acceptance-bindings.json").read_text(encoding="utf-8"))
assert set(bindings)<= {r["id"] for r in rows}
assert all(re.fullmatch(r"(?:local-wave[1-3]-business|bulk-acceptance)\.test\.mjs",f) for f in bindings.values())
selected=rows[(wave-1)*50:wave*50]
assert len(selected)==(50 if wave<4 else 29)
report=[]
for r in selected:
    case=r["id"]
    print("ZIPPLE_ACCEPTANCE_START",case,flush=True)
    suite=bindings.get(case)
    result={"id":case,"historical":r["statut"],"expected":r["action_resultat_attendu"],"commit":os.environ.get("GITHUB_SHA","local")}
    if suite:
        command=["node","--test","--test-name-pattern="+case,str(root/"n2-n5"/suite)]
        p=subprocess.run(command,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
        print(p.stdout,flush=True)
        full=bool(re.search(r"ZIPPLE_QA_CASE_PASS "+case+r"\b",p.stdout))
        partial=bool(re.search(r"ZIPPLE_QA_CASE_PARTIAL (?:B[2-6]-\d{3} )*"+case+r"\b",p.stdout))
        result["outcome"]="FAILED" if p.returncode or not (full or partial) else ("PASS" if full else "PARTIAL")
        result["exit_code"]=p.returncode
        result["source"]=suite
        result["proof_type"]="LOCAL_UNIT" if suite=="bulk-acceptance.test.mjs" else "LOCAL_EDGE"
    elif case=="B2-025":
        result["outcome"]="INTEGRATED_SUITE";result["suite"]="web-guest-offline"
    elif r["statut"]=="D":
        result["outcome"]="BLOCKED_EXTERNAL";result["reason"]=r["preuve_ou_reserve"]
    else:
        result["outcome"]="NO_INDEPENDENT_SCENARIO";result["reason"]=r["preuve_ou_reserve"]
    report.append(result)
    print("ZIPPLE_ACCEPTANCE_RESULT",case,result["outcome"],flush=True)
out=pathlib.Path(os.environ["RUNNER_TEMP"])/"zipple-workspace-evidence"
out.mkdir(parents=True,exist_ok=True)
(out/f"acceptance-wave-{wave}.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
print("ZIPPLE_ACCEPTANCE_WAVE",wave,len(report),flush=True)
# Report gaps honestly; independent executed failures must fail the lane.
sys.exit(int(any(r["outcome"]=="FAILED" for r in report)))
