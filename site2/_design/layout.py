"""Arranges the blocks of a section in full-width rows: text beside the figure, code or
video it belongs to; long text in two columns; try-it boxes across the page."""
import re
tl=lambda h:len(re.sub(r'<[^>]+>|\s+',' ',re.sub(r'<(script|style|template)[^>]*>.*?</\1>','',h,flags=re.S)))
VID=('<figure class="vid"','<div class="lecv"')
def layout(items):
    rows=[];L=[];R=[];ORD={h:i for i,(_,h) in enumerate(items)}
    def isV(x):return any(k=='V' for k,_ in x)
    def flush():
        nonlocal L,R
        L.sort(key=lambda x:ORD.get(x[1],0))
        if L or R:rows.append((L,R))
        L,R=[],[]
    for k,h in items:
        if k=='E' :continue
        if k in 'SX':
            if k=='X':
                flush();rows.append(('X',h))
            else:rows and isinstance(rows[-1][0],list) and rows[-1][1].append(('S',h)) or R.append(('S',h))
            continue
        if k in 'WQ':flush();rows.append((k,h));continue
        if k=='H':flush();L.append((k,h));continue
        if k=='T':
            if isV(R) or (R and any(a=='B' for a,_ in R) and sum(tl(x) for _,x in L)>900):flush()
            L.append((k,h))
        if k=='B':(L if isV(R) and sum(tl(x) for _,x in L)<sum(tl(x) for _,x in R)*0+400 else R).append((k,h))
        if k=='V':
            if isV(R):flush()
            if any(a=='B' for a,_ in R):
                b=[x for x in R if x[0]=='B'];L+=b;R=[]
            R.append((k,h))
    flush();out='';i=0;J=lambda x:''.join(h for _,h in x)
    def only(r):return isinstance(r[0],list) and not [x for x in r[1] if x[0]!='S'] and r[0]
    while i<len(rows):
        r=rows[i]
        if r[0]=='X':
            xs=[]
            while i<len(rows) and rows[i][0]=='X':xs.append(rows[i][1]);i+=1
            out+=f'<div class="row r2">{"".join(xs)}</div>';continue
        if r[0] in('W','Q'):out+=f'<div class="row">{r[1]}</div>' if r[0]=='W' else r[1];i+=1;continue
        l,rr=r;ll=sum(tl(h) for _,h in l);rv=[x for x in rr if x[0]!='S'];sc=J([x for x in rr if x[0]=='S'])
        if not rv:
            n=rows[i+1] if i+1<len(rows) else None
            if ll<1500 and l and l[0][0]=='H' and n and only(n) and n[0][0][0]=='H' and sum(tl(h) for _,h in n[0])<1500 and 'level' not in '' and len(l)>1 and len(n[0])>1:
                out+=f'<div class="row r2"><div class="tx">{J(l)}</div><div class="tx">{J(n[0])}</div></div>'+sc+J([x for x in n[1]]);i+=2;continue
            if len(l)==1 and l[0][0]=='H':out+=f'<div class="row hd">{J(l)}</div>'
            elif ll>850:
                hd=J(l[:1]) if l[0][0]=='H' else '';bd=l[1:] if hd else l;out+=f'<div class="row blk">{hd}<div class="cols">{J(bd)}</div></div>'
            else:out+=f'<div class="row"><div class="tx{" txw" if "math display" in J(l) else ""}">{J(l)}</div></div>'
            out+=sc;i+=1;continue
        nx=rows[i+1] if i+1<len(rows) else None
        head=lambda x:isinstance(x[0],list) and len(x[0])==1 and x[0][0][0]=='H'
        isvid=lambda x:len([y for y in x if y[0]!='S'])==1 and x[0][1].startswith(VID)
        # reading boxes on their own, then a heading with a video: boxes under the heading
        if not l and all(k=='B' for k,_ in rv) and nx and head(nx) and isvid(nx[1]):
            rows[i+1]=(nx[0]+rv,nx[1]);out+=sc;i+=1;continue
        # a heading with a video: the text that follows goes beside the video
        if head(r) and isvid(rv) and nx and isinstance(nx[0],list) and nx[0] and nx[0][0][0]!='H' and sum(tl(h) for _,h in nx[0])<1500:
            rows[i]=(l+nx[0],rr);rows[i+1]=([],nx[1])
            if not nx[1]:rows.pop(i+1)
            continue
        if not l and len(rv)==1 and rv[0][1].startswith(VID) and nx and isinstance(nx[0],list) and nx[0] and nx[0][0][0]!='H' and isV(nx[1]) and sum(tl(h) for _,h in nx[0])<1300:
            nx[0].insert(0,rv[0]);out+=sc;i+=1;continue
        if not l and len(rv)==1 and rv[0][1].startswith(VID) and nx and only(nx) and nx[0][0][0]!='H':
            rows[i+1]=(nx[0],rv+nx[1]);out+=sc;i+=1;continue
        if not l and len(rv)==1 and rv[0][1].startswith(VID) and nx and isinstance(nx[0],list) and nx[0] and nx[0][0][0]!='H' and not isV(nx[1]):
            rows[i+1]=(nx[0]+[x for x in nx[1] if x[0]=='B'],rv+[x for x in nx[1] if x[0]=='S']);out+=sc;i+=1;continue
        if not l or(len(l)==1 and l[0][0]=='H'):
            hd=J(l);n=rows[i+1] if i+1<len(rows) else None
            if n and isinstance(n[0],list) and not n[0] and n[1] and 'code' not in J(rv)[:20]:
                out+=f'<div class="row blk">{hd}<div class="r2 row">{J(rv)}{J(n[1])}</div></div>'+sc;i+=2;continue
            big='class="code"' in J(rv)[:20] or '<table' in J(rv)
            solo='' if big or 'class="lec' in J(rv) else ' solo'
            out+=f'<div class="row blk{solo}">{hd}<div class="stackd">{J(rv)}</div></div>'+sc;i+=1;continue
        if ll>1900:
            hd=[l[0]] if l[0][0]=='H' else [];bd=l[len(hd):];tail=[];n=0
            while len(bd)>1 and n+tl(bd[-1][1])<1300:tail.insert(0,bd.pop());n+=tl(tail[0][1])
            if tail and bd:
                out+=f'<div class="row blk">{J(hd)}<div class="cols">{J(bd)}</div></div>';l=tail
        w=J(rv);k='rt' if ('class="code"' in w[:20] or 'class="wh duo' in w) and ll<700 else 'r2'
        mid=' mid' if ll<620 and l[0][0]!='H' and 'class="code' not in w[:20] and '<table' not in w else ''
        out+=f'<div class="row {k}{mid}"><div class="tx stackd0">{J(l)}</div><div class="stackd">{J(rv)}</div></div>'+sc;i+=1
    return out
