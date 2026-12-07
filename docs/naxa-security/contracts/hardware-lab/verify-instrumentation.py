"""Convert AndroidJUnitRunner's raw protocol to evidence; fail closed."""
import re
import sys
from collections import Counter
from pathlib import Path
import xml.etree.ElementTree as ET

EXPECTED = {
    "qr01_nativeBitmapRoundTrip", "qr02_malformedAndUnreadable",
    "gps01_freshnessAccuracyAndBounds", "gps02_androidMockProviderIsRejected",
    "storage01_contentResolverAndSha256", "storage02_bounds",
    "device01_reportCapabilitiesWithoutCertification", "presenceCsvNativeParity",
}
CLASS = "cm.naxa.naxasecurity.SecurityVirtualHardwareTest"

def verify(raw):
    started, passed, terminal = Counter(), Counter(), []
    fields = {}
    for line in raw.splitlines():
        if line.startswith("INSTRUMENTATION_STATUS: "):
            key, sep, value = line[len("INSTRUMENTATION_STATUS: "):].partition("=")
            if sep and key in {"class", "test", "numtests"}:
                fields[key] = value.strip()
        elif line.startswith("INSTRUMENTATION_STATUS_CODE:"):
            code = int(line.split(":", 1)[1].strip())
            assert code in (0, 1), f"Non-success instrumentation status: {code}"
            name = fields.get("test")
            assert fields.get("class") == CLASS and name in EXPECTED, f"Unexpected case: {fields}"
            assert fields.get("numtests") == str(len(EXPECTED)), f"Unexpected case count: {fields}"
            (started if code == 1 else passed)[name] += 1
            assert passed[name] <= started[name] <= 1, f"Invalid lifecycle for {name}"
            fields = {}
        elif line.startswith("INSTRUMENTATION_CODE:"):
            terminal.append(int(line.split(":", 1)[1].strip()))
    assert not re.search(r"INSTRUMENTATION_FAILED|shortMsg=|FAILURES!!!|Process crashed", raw, re.I), "Instrumentation failed"
    assert terminal == [-1], f"Missing or invalid terminal result: {terminal}"
    assert re.search(rf"(?m)^OK \({len(EXPECTED)} tests\)\s*$", raw), "Missing successful runner summary"
    expected = Counter({name: 1 for name in EXPECTED})
    assert started == passed == expected, f"Missing, skipped, duplicate or failed cases: {started=} {passed=}"
    return sorted(passed)

if __name__ == "__main__":
    names = verify(Path(sys.argv[1]).read_text(encoding="utf-8"))
    suite = ET.Element("testsuite", name=CLASS, tests=str(len(EXPECTED)), failures="0", errors="0", skipped="0")
    for name in names:
        ET.SubElement(suite, "testcase", classname=CLASS, name=name)
    ET.ElementTree(suite).write(sys.argv[2], encoding="utf-8", xml_declaration=True)
    print(f"VIRTUAL qualification: {len(names)}/{len(EXPECTED)} actual instrumented cases; no physical certification.")
