import tempfile,json
from pathlib import Path
from unittest.mock import patch
from corpus_ingest import build,SEEDS
from corpus_catalog import merge
def fixture(pmc,doi):
 return [{"source":{"pmcid":pmc,"doi":doi,"title":"Fixture","authors":["Fixture"],"license":"https://creativecommons.org/licenses/by/4.0/","sourceSha256":"a"*64,"retrievalSha256":"b"*64,"retrievalUrl":"https://example.invalid"},"scientificValidation":False}]
with tempfile.TemporaryDirectory() as tmp:
 p=Path(tmp)/"seed.json"
 with patch("corpus_ingest.fetch_article",fixture):build(p)
 assert json.loads(p.read_text())["scienceValidated"] is False
 assert merge({"schema":1,"scienceValidated":False,"records":[]},[p],"fixture","a"*40)["articles"]==len(SEEDS)
print("Seed report to cumulative catalog contract PASS (synthetic)")
