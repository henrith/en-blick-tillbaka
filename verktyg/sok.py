# q.py <fil> <verktyg> <json>: en sökning med egen anslutning, högst två försök à 12 s. Hoppar över redan hämtade svar.
import ra,sys,json,os,time
f,tool,a=sys.argv[1],sys.argv[2],json.loads(sys.argv[3])
if os.path.exists(f) and not open(f).read().startswith("FEL"): print("finns",f); sys.exit()
t=time.time(); o="FEL"
for i in range(2):
    try:
        _,s=ra.post({"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"generic-client","version":"1.0"}}},None,12)
        r,_=ra.post({"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":tool,"arguments":a}},s,12)
        o="\n".join(c.get("text","") for c in r["result"]["content"]); break
    except Exception as e: o="FEL "+repr(e)
os.makedirs(os.path.dirname(f) or ".",exist_ok=True); open(f,"w").write(o); print(f"{time.time()-t:4.1f}s {f} {len(o)}", o[:70].replace("\n"," ") if o.startswith("FEL") else "ok")
