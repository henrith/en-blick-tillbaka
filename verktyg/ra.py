#!/usr/bin/env python3
# Liten MCP-klient för Riksarkivets publika server (ra-mcp). Loggar varje anrop.
import json,sys,urllib.request,os,time
URL="https://riksarkivet-ra-mcp.hf.space/mcp"
D=os.path.dirname(os.path.abspath(__file__))
SID=os.path.join(D,".sid")
def post(body,sid=None,timeout=120):
    h={"Content-Type":"application/json","Accept":"application/json, text/event-stream","User-Agent":"generic-client/1.0"}
    if sid:h["mcp-session-id"]=sid
    r=urllib.request.urlopen(urllib.request.Request(URL,json.dumps(body).encode(),h),timeout=timeout)
    t=r.read().decode(); out=None
    for l in t.splitlines():
        if l.startswith("data:"):
            j=json.loads(l[5:])
            if "result" in j or "error" in j: out=j
    return out,r.headers.get("mcp-session-id")
def session(new=False):
    if not new and os.path.exists(SID): return open(SID).read()
    _,s=post({"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"generic-client","version":"1.0"}}})
    try: post({"jsonrpc":"2.0","method":"notifications/initialized"},s)
    except Exception: pass
    open(SID,"w").write(s); return s
def rpc(method,params):
    for i in range(4):
        try:
            o,_=post({"jsonrpc":"2.0","id":2,"method":method,"params":params},session(i>0)); 
            if o: return o
        except Exception as e: err=e; time.sleep(1+i*2)
    raise err
def call(tool,**a):
    a.setdefault("research_context","Genealogy: tracing a family line in church records")
    o=rpc("tools/call",{"name":tool,"arguments":a})
    txt="\n".join(c.get("text","") for c in o.get("result",{}).get("content",[])) if "result" in o else json.dumps(o)
    with open(os.path.join(D,"log.jsonl"),"a") as f: f.write(json.dumps({"tool":tool,"args":a,"out":txt},ensure_ascii=False)+"\n")
    return txt
if __name__=="__main__":
    if sys.argv[1]=="tools":
        o=rpc("tools/list",{})
        for t in o["result"]["tools"]:
            print("##",t["name"]); print((t.get("description")or"")[:int(sys.argv[2]) if len(sys.argv)>2 else 200]); print(json.dumps({k:(v.get("description")or"")[:110] for k,v in t["inputSchema"].get("properties",{}).items()},ensure_ascii=False))
    else: print(call(sys.argv[1],**json.loads(sys.argv[2])))
