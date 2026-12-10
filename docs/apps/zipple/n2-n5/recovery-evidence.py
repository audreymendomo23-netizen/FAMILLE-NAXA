"""ZIPPLE adaptation of LOYABLE B7 evidence.mjs: same-SHA proof, no automatic closure."""
import csv,json,os,pathlib,sys,collections
# Supplemental browser proofs, not independent or full acceptance. Exact markers and same SHA required.
BROWSER_MARKERS=json.loads(r'{"web-operations":{"B3-031":["ZIPPLE_BULK3_REAL_EDGE_REFUND_PASS"],"B3-043":["ZIPPLE_BULK3_REAL_BROWSER_OFFLINE_PRODUCTION_PASS","ZIPPLE_BULK3_REAL_WEB_OFFLINE_REVIEW_PASS"],"B3-040":["ZIPPLE_BULK3_REAL_BROWSER_GROUP_STATEMENT_PASS"],"B3-044":["ZIPPLE_BULK3_REAL_CONTROLS_AND_SCAN_PASS"],"B5-013":["ZIPPLE_N7_REAL_EDGE_PILOTAGE_UI_PASS"],"B5-014":["ZIPPLE_N7_REAL_EDGE_PILOTAGE_UI_PASS"],"B6-023":["ZIPPLE_BULK3_REAL_BROWSER_OFFLINE_PRODUCTION_PASS","ZIPPLE_BULK2_STATION_OFFLINE_RESYNC_PASS"],"B2-032":["ZIPPLE_BULK2_REAL_EDGE_QR_RESERVATION_PASS","ZIPPLE_REAL_FLOOR_PERMISSION_AND_OVERLAP_PASS"],"B2-036":["ZIPPLE_BULK5_REAL_POST_SATISFACTION_UI_PASS"],"B3-046":["ZIPPLE_QA_CASE_PARTIAL B3-010 PDF_AND_WHATSAPP_DRAFT_PASS","ZIPPLE_BULK3_REAL_EDGE_LEDGER_EXPORT_PASS","ZIPPLE_BULK3_REAL_EDGE_DOCUMENT_PASS"]},"web-workspaces":{"B6-007":["ZIPPLE_BULK45_REAL_BROWSER_NINE_WORKSPACES_PASS"],"B6-011":["ZIPPLE_PROFILE_LANGUAGE_APPLIED_PASS"],"B4-017":["ZIPPLE_QA_CASE_PARTIAL B4-017 ZONE_EDIT_DEACTIVATE_COURIER_PASS"],"B5-007":["ZIPPLE_QA_CASE_PARTIAL B5-007 APPROVED_AMOUNT_SUMMARY_PASS"],"B5-005":["ZIPPLE_QA_CASE_PARTIAL B5-005 HR_HISTORY_FILTERS_PASS"],"B4-025":["ZIPPLE_BULK4_REAL_BROWSER_LOYALTY_DELIVERY_CONNECTIONS_PASS"],"B6-009":["ZIPPLE_BUSINESS_VIEWPORT_KEYBOARD_PASS"],"B6-014":["ZIPPLE_BUSINESS_VIEWPORT_KEYBOARD_PASS","ZIPPLE_REAL_BROWSER_GUEST_CARD_AND_REDEMPTION_PASS"],"B4-014":["ZIPPLE_PROFESSIONAL_REFERRAL_CODE_PASS"]},"android-native":{"B3-045":["ZIPPLE_BULK3_ANDROID_REAL_ERP_LEDGER_EVIDENCE_OFFLINE_REVIEW_PASS"],"B6-008":["ZIPPLE_BULK3_ANDROID_REAL_ERP_LEDGER_EVIDENCE_OFFLINE_REVIEW_PASS","ZIPPLE_BULK45_NATIVE_WORKSPACE_PERSISTENCE_PASS","ZIPPLE_BULK2_ANDROID_REAL_EDGE_SPLIT_QUANTITY_AMOUNT_AND_CASH_PASS"],"B6-023":["ZIPPLE_BULK2_NATIVE_RETRY_IDEMPOTENCE_PASS"]}}')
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
    if len(sys.argv)>1 and sys.argv[1]=="capture-browser":
        suite=sys.argv[2];lines=set(pathlib.Path(sys.argv[3]).read_text(encoding="utf-8").splitlines());expected=BROWSER_MARKERS[suite]
        found={case:markers for case,markers in expected.items() if all("# "+marker in lines for marker in markers)}
        if found!=expected: raise ValueError("missing positive browser markers "+str(set(expected)-set(found)))
        out=pathlib.Path(os.environ["RUNNER_TEMP"])/"zipple-workspace-evidence";out.mkdir(parents=True,exist_ok=True)
        (out/("integrated-partial-"+suite+".json")).write_text(json.dumps({"commit":os.environ["GITHUB_SHA"],"suite":suite,"cases":found}),encoding="utf-8");sys.exit(0)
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
    supplemental={}
    missing_browser=[]
    for suite,expected in BROWSER_MARKERS.items():
        captures=list(evidence.glob("**/integrated-partial-"+suite+".json"))
        if len(captures)>1: raise ValueError("duplicate browser proof "+suite)
        if not captures:
            missing_browser.append(suite)
            continue
        actual=json.loads(captures[0].read_text(encoding="utf-8"))
        if actual!={"commit":os.environ["GITHUB_SHA"],"suite":suite,"cases":expected}: raise ValueError("invalid browser proof "+suite)
        for case,markers in expected.items(): supplemental.setdefault(case,[]).append({"suite":suite,"markers":markers})
    target=[r for r in rows if r["statut"] in {"P","A"}]
    if len(target)!=81: raise ValueError("unexpected internal scope; reconcile mandate explicitly")
    result["integrated_partial"]=supplemental
    result["missing_browser_proofs"]=missing_browser
    successful={r["id"] for r in target if result["outcomes"][r["id"]] in {"PASS","PARTIAL","INTEGRATED_SUITE"}}
    failed={r["id"] for r in target if result["outcomes"][r["id"]] in {"FAILED","MISSING"}}
    supplementary={r["id"] for r in target if r["id"] in supplemental}
    result["internal_scope"]={"total":len(target),"independent_planned":sum(r["id"] in bindings for r in target),"independent_successful":sum(r["id"] in successful and r["id"] in bindings for r in target),"supplemental":len(supplementary),"covered_at_least_partially":len((successful|supplementary)-failed),"failed_or_missing":len(failed),"outcomes":{r["id"]:result["outcomes"][r["id"]] for r in target}}
    # A technical green is never a functional closure. Preserve the actual list of unfinished requirements.
    result["closure_pending"]=[{"id":r["id"],"requirement":r["action_resultat_attendu"],"reserve":r["preuve_ou_reserve"],"outcome":result["outcomes"][r["id"]],"supplemental":supplemental.get(r["id"],[])} for r in target if result["outcomes"][r["id"]]!="PASS"]
    result["matrix_result"]=os.environ.get("ZIPPLE_MATRIX_RESULT","not_provided")
    print("ZIPPLE_INTERNAL_SCOPE",json.dumps({k:v for k,v in result["internal_scope"].items() if k!="outcomes"}))
    pathlib.Path("zipple-recovery-evidence.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(result["counts"]))
    print("ZIPPLE_BULK_EVIDENCE",json.dumps(result["by_bulk"]))
    print("ZIPPLE_RECOVERY_REPORT_ONLY; bulk_closed=false")
    if missing_browser or result["counts"].get("MISSING",0) or result["counts"].get("FAILED",0) or result["matrix_result"] not in {"success","not_provided"}:sys.exit(1)
