from corpus_ingest import extract
xml=b'''<article xmlns:xlink="http://www.w3.org/1999/xlink"><front><article-meta><article-id pub-id-type="pmc">1</article-id><article-id pub-id-type="doi">10.0/test</article-id><title-group><article-title>Fixture</article-title></title-group><contrib-group><contrib contrib-type="author"><name><surname>Fixture</surname><given-names>A</given-names></name></contrib></contrib-group><permissions><license xlink:href="https://creativecommons.org/licenses/by/4.0/"/></permissions></article-meta></front><body><sec><title>Methods</title><p>This is a synthetic fixture for license verification and chunk extraction only.</p></sec></body></article>'''
r=extract(xml,"PMC1","10.0/test")
assert len(r)==1 and r[0]["source"]["authors"]==["A Fixture"] and r[0]["scientificValidation"] is False
try: extract(xml.replace(b"/by/4.0/",b"/by-nc/4.0/"),"PMC1","10.0/test")
except ValueError: pass
else: raise AssertionError("unapproved license")
print("Corpus license and extraction fixture PASS")

# DOI case is not an identity change; only explicitly linked CC rights are accepted.
assert extract(xml.replace(b"10.0/test",b"10.0/TEST"),"PMC1","10.0/test")
nested=xml.replace(b'<license xlink:href="https://creativecommons.org/licenses/by/4.0/"/>',b'<license><license-p><ext-link xlink:href="https://creativecommons.org/licenses/by/4.0/">CC BY</ext-link></license-p></license>')
assert extract(nested,"PMC1","10.0/test")
for bad in [nested.replace(b"/by/4.0/",b"/by-nc/4.0/"),nested.replace(b"https://creativecommons.org/licenses/by/4.0/",b"https://example.org/free"),xml.replace(b'<article-title>Fixture</article-title>',b'')]:
    try:extract(bad,"PMC1","10.0/test")
    except ValueError:pass
    else:raise AssertionError("unsafe or unattributed admission")
print("Explicit nested license, DOI normalization and fail-closed attribution PASS")
