"""ZIPPLE adaptation of LOYABLE B7 evidence.mjs: same-SHA proof, no automatic closure."""
import csv,json,os,pathlib,sys,collections
def reconcile(rows,reports,sha,bindings,integrated):
    if len(rows)!=179 or len({r["id"] for r in rows})!=179: raise ValueError("invalid registry")
    expected={r["id"]:r for r in rows}
    if not set(bindings)<={i for i,r in expected.items() if r["statut"]!="D"}: raise ValueError("invalid or externally blocked scenario binding")
    results={}
    allowed={"PASS","PARTIAL","FAILED","INTEGRATED_SUITE","BLOCKED_EXTERNAL","NO_INDEPENDENT_SCENARIO"}
    for report in reports:
        for r in report:
            i=r.get("id")
            if i not in expected or i in results or r.get("commit")!=sha or r.get("outcome") not in allowed or r.get("historical")!=expected[i]["statut"] or r.get("expected")!=expected[i]["action_resultat_attendu"]: raise ValueError("invalid/mixed/duplicate evidence: "+str(i))
            if r["outcome"] in {"PASS","PARTIAL"} and (r.get("exit_code")!=0 or r.get("proof_type") not in {"LOCAL_UNIT","LOCAL_EDGE"} or not r.get("source")): raise ValueError("unproven executed result "+i)
            source=bindings.get(i)
            if r["outcome"] in {"PASS","PARTIAL","FAILED"}:
                if not source or r.get("source")!=source or r.get("proof_type")!=("LOCAL_UNIT" if source=="bulk-acceptance.test.mjs" else "LOCAL_EDGE"): raise ValueError("wrong scenario binding "+i)
                if r["outcome"]=="PASS" and r.get("proof_type")=="LOCAL_UNIT": raise ValueError("unit-only full acceptance "+i)
            else:
                if source: raise ValueError("bound scenario not executed "+i)
                expected_outcome="BLOCKED_EXTERNAL" if expected[i]["statut"]=="D" else "INTEGRATED_SUITE" if i=="B2-025" else "NO_INDEPENDENT_SCENARIO"
                if r["outcome"]!=expected_outcome: raise ValueError("misclassified unbound criterion "+i)
            if r["outcome"]=="INTEGRATED_SUITE" and (i!="B2-025" or integrated!={"id":"B2-025","commit":sha,"suite":"web-guest-offline","marker":"ZIPPLE_QA_CASE_PASS B2-025"}):
                results[i]="MISSING";continue
            results[i]=r["outcome"]
    outcomes={i:results.get(i,"MISSING") for i in expected}
    counts=dict(collections.Counter(outcomes.values()))
    by_bulk={b:dict(collections.Counter(outcomes[r["id"]] for r in rows if r["bulk"]==b)) for b in sorted({r["bulk"] for r in rows})}
    return {"sha":sha,"required":len(expected),"counts":counts,"by_bulk":by_bulk,"all_individual_pass":counts.get("PASS",0)==len(expected),"bulk_closed":False,"outcomes":outcomes}
if __name__=="__main__":
    root=pathlib.Path("docs/apps/zipple")
    with (root/"REGISTRE_RECETTES_B2_B6.csv").open(encoding="utf-8",newline="") as f: rows=list(csv.DictReader(f))
    evidence=pathlib.Path(sys.argv[1]);reports=[]
    for n in range(1,5):
        files=list(evidence.glob("**/acceptance-wave-"+str(n)+".json"))
        if len(files)>1: raise ValueError("duplicate wave")
        if files:
            report=json.loads(files[0].read_text(encoding="utf-8"))
            if {r.get("id") for r in report}!={r["id"] for r in rows[(n-1)*50:n*50]}: raise ValueError("wrong wave coverage")
            reports.append(report)
    bindings=json.loads((root/"n2-n5"/"acceptance-bindings.json").read_text(encoding="utf-8"))
    integrated_files=list(evidence.glob("**/integrated-B2-025.json"))
    if len(integrated_files)>1: raise ValueError("duplicate integrated evidence")
    integrated=json.loads(integrated_files[0].read_text(encoding="utf-8")) if integrated_files else None
    result=reconcile(rows,reports,os.environ["GITHUB_SHA"],bindings,integrated)
    pathlib.Path("zipple-recovery-evidence.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(result["counts"]))
    print("ZIPPLE_BULK_EVIDENCE",json.dumps(result["by_bulk"]))
    print("ZIPPLE_RECOVERY_REPORT_ONLY; bulk_closed=false")
    if result["counts"].get("MISSING",0) or result["counts"].get("FAILED",0):sys.exit(1)
