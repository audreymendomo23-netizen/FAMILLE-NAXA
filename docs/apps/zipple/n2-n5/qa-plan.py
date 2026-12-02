import csv, json, pathlib, os, re
root=pathlib.Path("docs/apps/zipple")
with (root/"REGISTRE_RECETTES_B2_B6.csv").open(encoding="utf-8",newline="") as f:
    rows=list(csv.DictReader(f))
assert len(rows)==len({r["id"] for r in rows})
assert {r["bulk"] for r in rows}=={"2","3","4","5","6"}
assert all(r["statut"] in {"V","P","A","D"} for r in rows)
bindings=json.loads((root/"n2-n5"/"acceptance-bindings.json").read_text(encoding="utf-8"))
assert set(bindings)<= {r["id"] for r in rows}
assert all((root/"n2-n5"/f).is_file() and re.fullmatch(r"(?:local-wave[1-3]-business|bulk-acceptance)\.test\.mjs",f) for f in bindings.values())
cases=[dict(id=r["id"],bulk=r["bulk"],wave=i//50+1,historical=r["statut"],expected=r["action_resultat_attendu"],execution=("independent_local_unit" if bindings.get(r["id"])=="bulk-acceptance.test.mjs" else "independent_local_edge") if r["id"] in bindings else ("integrated_suite" if r["id"]=="B2-025" else "external_dependency" if r["statut"]=="D" else "integrated_or_to_individualize"),source=bindings.get(r["id"]),reserve=r["preuve_ou_reserve"]) for i,r in enumerate(rows)]

manifest=json.loads((root/"n2-n5"/"qa-waves.json").read_text(encoding="utf-8"))
assert [sum(c["wave"]==w for c in cases) for w in range(1,5)]==[50,50,50,29]
assert [len(w["actions"]) for w in manifest["api"]]==[50,50,50,36]
# Fail early, before starting expensive Supabase matrices: the manifest must
# cover the real exposed gateway actions exactly once, not merely have the right count.
source=(root/"n2-n5"/"business-gateway.mjs").read_text(encoding="utf-8")
def exposed_actions(name):
    match=re.search(r"const "+name+r"=new Set\(\[([^\]]+)\]\)",source)
    assert match is not None, name
    return re.findall(r'"([a-z_]+)"',match.group(1))
registered=[action for w in manifest["api"] for action in w["actions"]]
exposed=exposed_actions("professionalActions")+exposed_actions("publicActions")
assert len(registered)==len(set(registered)), "Duplicate API action in QA waves"
assert sorted(registered)==sorted(exposed), {"missing":sorted(set(exposed)-set(registered)), "unexpected":sorted(set(registered)-set(exposed))}
assert all(0<len(w["actions"])<=50 for w in manifest["api"])
print("ZIPPLE_BULK1_API_MANIFEST_EXACT",len(registered))
out=pathlib.Path(os.environ.get("RUNNER_TEMP","."))/"zipple-qa-plan.json"
out.write_text(json.dumps(dict(commit=os.environ.get("GITHUB_SHA","local"),cases=cases,api_waves=manifest["api"]),ensure_ascii=False,indent=2),encoding="utf-8")
for c in cases: print("wave",c["wave"],c["id"],c["execution"])
print("QA_CASES",len(cases))
