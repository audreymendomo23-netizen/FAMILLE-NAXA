from corpus_discovery import select_candidates
from corpus_ingest import SEEDS
def row(p,d,oa="Y"):return {"pmcid":p,"doi":d,"isOpenAccess":oa}
data={"resultList":{"result":[row("PMC5032846",SEEDS["PMC5032846"]),row("PMC1","10.1234/a"),row("PMC1","10.1234/b"),row("PMC2","10.1234/A"),row("PMC3","10.1234/c","N"),row("PMC4","invalid"),row("PMC5","10.1234/e")]}}
assert select_candidates(data)==[("PMC1","10.1234/a"),("PMC5","10.1234/e")]
print("Bounded discovery metadata dedup fixture PASS; no real article or license inferred")
