from scientific_tei import *
from tempfile import TemporaryDirectory
os.environ["AGRICOLTE_OPENALEX_API_KEY"]="synthetic"
row={"doi":"10.1234/test","title":"Cassava crop drought","authors":["Fixture"],"work":"W123","url":"https://content.openalex.org/works/W123.grobid-xml"}
raw=b'<TEI xmlns="http://www.tei-c.org/ns/1.0"><teiHeader><fileDesc><titleStmt><title>Cassava crop drought</title></titleStmt><publicationStmt><idno type="DOI">10.1234/test</idno><availability><licence target="https://creativecommons.org/licenses/by/4.0/"/></availability></publicationStmt></fileDesc></teiHeader><text><body><div><head>Methods</head><p>Cassava crop performance under drought was examined in this synthetic research fixture.</p></div></body></text></TEI>'
assert len(parse_tei(raw,row))==1
for invalid in (raw.replace(b'/by/4.0/',b'/by-nc/4.0/'),raw.replace(b'10.1234/test',b'10.1234/wrong'),raw.replace(b'licence',b'unknown')):
    try:parse_tei(invalid,row)
    except ValueError:pass
    else:raise AssertionError("unsafe document accepted")
class R:
    def __init__(self,data):self.data=json.dumps(data).encode()
    def __enter__(self):return self
    def __exit__(self,*a):pass
    def read(self,n):return self.data[:n]
def op(req,timeout):return R({"rate_limit":{"daily_budget_usd":1,"daily_used_usd":0.1,"daily_remaining_usd":0.9,"prepaid_balance_usd":0,"endpoint_costs_usd":{"search":0.001,"content":0.01}}})
assert budget("content",op)=="0.01"
def paid(req,timeout):return R({"rate_limit":{"daily_budget_usd":1,"daily_used_usd":0.1,"daily_remaining_usd":0.9,"prepaid_balance_usd":1,"endpoint_costs_usd":{"content":0.01}}})
try:budget("content",paid)
except Blocked:pass
else:raise AssertionError("prepaid accepted")
def graph(req,timeout):return R({"graph":[{"uri":"http://aims.fao.org/aos/agrovoc/c_1","prefLabel":[{"lang":"en","value":"cassava"},{"lang":"fr","value":"manioc"}],"broader":[{"uri":"http://aims.fao.org/aos/agrovoc/c_2"}]}]})
assert len(concept_data("http://aims.fao.org/aos/agrovoc/c_1",graph)["labels"])==2
print("TEI identity and rights, free budget, AGROVOC labels and edges PASS (synthetic)")
