# Kör flera sökningar samtidigt (högst 4 åt gången, för att inte belasta servern)
import ra,re,sys,json
from concurrent.futures import ThreadPoolExecutor
def many(jobs,n=4):
    ra.session()
    with ThreadPoolExecutor(n) as ex: return list(ex.map(lambda j: ra.call(j[0],**j[1]),jobs))
def fetch_all(tool,kw,total,**f):
    jobs=[(tool,dict(keyword=kw,offset=o,limit=100,**f)) for o in range(0,total,100)]
    out=[]
    for t in many(jobs): out+= [b.strip() for b in re.split(r"\n(?=--- )",t) if b.startswith("--- ")]
    return out
