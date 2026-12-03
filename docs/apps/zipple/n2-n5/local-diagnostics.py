"""CI-only metadata, no env, request payload, credentials or raw Docker logs."""
import pathlib, subprocess, xml.etree.ElementTree as ET, re, tomllib

prefix="supabase_"
config=pathlib.Path("supabase/config.toml")
try:
    project_id=tomllib.loads(config.read_text(encoding="utf-8"))["project_id"]
    if not re.fullmatch(r"zipple-business-[0-9a-f]{12}",project_id): raise ValueError("unexpected stack")
except (OSError,ValueError,KeyError,TypeError):
    project_id=None
project="_"+project_id if project_id else None
for service in ("edge_runtime","kong","auth","rest","db"):
    if project is None:
        print(service,"isolated project not available");continue
    name=prefix+service+project
    r=subprocess.run(["docker","inspect","--format","{{.State.Status}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}} restarts={{.RestartCount}} health={{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}",name],capture_output=True,text=True)
    state=r.stdout.strip()
    print(service,state if r.returncode==0 and re.fullmatch(r"(?:created|running|paused|restarting|removing|exited|dead) exit=\d+ oom=(?:true|false) restarts=\d+ health=(?:none|starting|healthy|unhealthy)",state) else "not available")
    if service in ("edge_runtime","kong"):
        log=subprocess.run(["docker","logs","--tail","300",name],capture_output=True,text=True)
        raw=log.stdout+log.stderr
        for label,pattern in [("boot_failure",r"(?i)worker boot error|failed to boot|boot failure"),("oom",r"(?i)out of memory|memory limit|oomkill"),("connection_refused",r"(?i)connection refused|connect\(\) failed"),("timeout",r"(?i)timed?\s*out|deadline exceeded"),("upstream",r"(?i)upstream.*(?:error|invalid|closed|failed)")]:
            print(service,label,len(re.findall(pattern,raw)))
root=pathlib.Path("apps/android/zipple/build/outputs/androidTest-results/connected")
for file in root.rglob("*.xml"):
    try:
        for case in ET.parse(file).getroot().iter("testcase"):
            failure=case.find("failure")
            if failure is not None:
                # Extract only the stable test step label and exception class, not arbitrary payloads.
                raw=(failure.get("message") or "")+"\n"+(failure.text or "")
                # Never emit user-controlled test names, exception text, IDs or step arguments.
                kind="instrumented_step" if "ZIPPLE_BULK2_STEP_FAILED:" in raw else "unclassified"
                known=("IllegalArgumentException","IllegalStateException","AssertionError","TimeoutException","IOException","SecurityException")
                cause=next((x for x in known if re.search(r"\b"+x+r"\b",raw)),"not_captured")
                print("ANDROID_FAILURE",kind,"cause="+cause)
                # Whitelist test-authored assertion labels, never raw actual values or request data.
                for label in ("persisted table zone","persisted seating capacity","cancelled booking must persist","cancelled waiting entry must disappear","seated booking must persist","completed booking must persist after table close","completed waiting entry must disappear","booking is seated before closing","reservation must open session","waitlist must open session","close reservation table","close waiting table"):
                    if label in raw:
                        print("ANDROID_ASSERTION_LABEL",label)
    except (OSError,ET.ParseError):
        print("ANDROID_REPORT_UNREADABLE")
