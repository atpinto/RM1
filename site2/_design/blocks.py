"""Turns the parts of a page that Quarto has rendered (figures, code with output, call-outs,
quick checks, exercises, tab sets, margin notes) into the blocks of the design.
The text, figures and R/Stata output are carried over as they are.
A block is a pair (kind, html): T text, H heading, V visual or code, B small box,
W full width, Q quick check, X exercise, S script. layout.py arranges them."""
import base64, copy, html as H, json, os, re, struct
from bs4 import BeautifulSoup, NavigableString, Comment, Tag
B = lambda s, *_: BeautifulSoup(s, "html.parser")

cls=lambda e:e.get('class',[]) if isinstance(e,Tag) else []
inner=lambda e:''.join(str(c) for c in e.contents).strip()
esc=lambda s:s.replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
def rcell(code,t):return f'<textarea class="rc" spellcheck="false" autocapitalize="off" autocomplete="off" rows="{code.count(chr(10))+1}" aria-label="R code: {re.sub(chr(60)+"[^>]+>","",t)}">{H.escape(code)}</textarea>'
def seconds(vtt):
    """length of a video, from the last time in its captions"""
    t=re.findall(r'--> (?:(\d+):)?(\d+):(\d+)[.,]',open(vtt,encoding='utf-8').read()) if os.path.exists(vtt) else []
    return int(t[-1][0] or 0)*3600+int(t[-1][1])*60+int(t[-1][2])+1 if t else 0
def png_size(f):
    with open(f,'rb') as h:b=h.read(24)
    return struct.unpack('>II',b[16:24]) if b[:4]==b'\x89PNG' else None
def m_new(name):return BeautifulSoup('','html.parser').new_tag(name)
class Module:
    def __init__(s,n,folder,exercises,project):
        s.n=n;s.dir=folder;s.project=project;s.EX=exercises;s.dlg={};s.figs={};s.nf=s.nt=0;s.css=set()
    def clean(s,m):
        for c in m.find_all(string=lambda t:isinstance(t,Comment)):c.extract()
        for l in m.find_all('link',rel='stylesheet'):s.css.add(l['href'])
        for q in('a[aria-hidden=true]','.code-copy-button','.tabset-margin-container','.exercise-loading-indicator','link','header.quarto-title-block','nav','.anchorjs-link'):
            for e in m.select(q):e.decompose()
        for e in m.find_all(True):
            for a in('data-anchor-id','data-quarto-postprocess'):
                if a in e.attrs:del e[a]
        # the lecturer editor's tags: a label that the layout moves or drops ("Try it:",
        # "Reading:") goes in front of the tag; data-rm-cut remembers it
        for e in m.select('span[data-rm-edit]'):
            c=[x for x in e.contents if str(x).strip()]
            if not c:continue
            if isinstance(c[0],NavigableString):
                k=re.match(r'\s*(Try it(?: \(optional\))?:|Exercise \d+:)\s*',c[0])
                if k and len(e.get_text())>k.end():
                    e.insert_before(NavigableString(k[0]));x=c[0][k.end():];c[0].replace_with(NavigableString(x[:1].upper()+x[1:] if k[1][0]=='E' else x));e['data-rm-cut']=k[1]
            elif c[0].name=='strong':
                if len(c)==1:c[0].unwrap();e.wrap(m_new('strong'))
                elif c[0].get_text().strip().endswith(':'):
                    e['data-rm-cut']=c[0].get_text().strip();e.insert_before(c[0].extract())
                    x=e.contents[0]
                    if isinstance(x,NavigableString) and x[:1]==' ':e.insert_before(NavigableString(' '));x.replace_with(NavigableString(x[1:]))
        for a in m.find_all('a'):
            for k in('data-original-href','target','role'):a.attrs.pop(k,None) if not a.get('href','').startswith('http') else None
        for b in m.select('button.ds-chip'):
            b.replace_with(B(f'<button class="chip" data-dlg="{b.get("data-bs-target","#")[1:]}">{b.get_text(strip=True)}</button>','html.parser'))
        for i in m.find_all('img'):
            if not i.find_parent(class_='ds-modal'):s.pic(i)
        ng=m.select_one('img.notation-graph') or m.select_one('img[src*=notation-graph]')
        if ng:
            s.pic(ng);s.dlg['notation-dlg']=('Notation on a graph',f'<div class="popfig">{ng}</div>');(ng.find_parent('p') or ng).decompose()
            for b in m.find_all('button'):
                if 'notation' in b.get_text():b.attrs={'class':'btn','data-dlg':'notation-dlg'}
        for x in m.select('.ds-modal'):
            k=x['id']
            if k not in s.dlg:s.dlg[k]=(x.select_one('.modal-title').get_text(' ',strip=True),inner(s.tables(x.select_one('.modal-body'))))
            x.decompose()
        for x in m.select('.diag-popup'):
            t=x.select_one('.diag-pop-title');tt=t.get_text(strip=True)
            (t.find_parent('p') or t).decompose()
            for i in x.find_all('img'):s.pic(i)
            s.dlg[x['id']]=(tt,'<div class="popfig">'+''.join(str(i) for i in x.find_all('img'))+'</div>'+''.join(str(p) for p in x.find_all(['p','ul']) if not p.find('img')));x.decompose()
        return m
    def tables(s,e):
        for t in e.find_all('table'):
            t.attrs={k:v for k,v in t.attrs.items() if k=='id'}
            for x in t.find_all(['td','th']):
                st=x.get('style','');x.attrs={k:v for k,v in x.attrs.items() if k in('colspan','rowspan')}
                if 'right' in st or 'center' in st:x['class']='n' if 'right' in st else 'ctr'
            for x in t.find_all(['tr','thead','tbody','colgroup']):x.attrs={}
            for x in t.find_all('colgroup'):x.decompose()
            if 'scroll' not in cls(t.parent):t.wrap(B('','html.parser').new_tag('div',attrs={'class':'scroll'}))
        return e
    def pic(s,i):
        src=i['src'];f=os.path.join(s.dir,src);a={'src':src,'alt':i.get('alt',''),'loading':'lazy'}
        d=png_size(f) if os.path.exists(f) else None
        if d:a['width'],a['height']=map(str,d)
        i.attrs=a

    # ---- code -----------------------------------------------------------
    def pre(s,p):
        t=p.get_text().rstrip('\n');o=[]
        for l in t.split('\n'):
            e=esc(l)
            if l.startswith('##'):o.append(f'<b>{e[3:] if e.startswith("## ") else e[2:]}</b>')
            elif re.match(r'\s*(#|\*(?!\|)|//)',l):o.append(f'<i>{e}</i>')
            elif re.match(r'\. |> ',l) and 'cell-code' not in str(p.parent.get('class','')) and False:o.append(e)
            else:o.append(re.sub(r'(\s#(?!\d)[^"\n]*|\s//[^\n]*)$',r'<i>\1</i>',e))
        return '\n'.join(o)
    def pane(s,p):
        out='';
        def go(e):
            nonlocal out
            for c in list(e.children):
                if isinstance(c,NavigableString):continue
                k=cls(c)
                if c.name=='pre':
                    par=c.find_parent(class_='cell-output')
                    out+=f'<pre class="{"out" if par else ""}" tabindex="0">{esc(c.get_text().rstrip()) if par else s.pre(c)}</pre>'
                elif c.name=='details':go(c)
                elif c.name in('summary','script','style'):continue
                elif c.name=='img':s.pic(c);out+=f'<div class="wh">{c}</div>'
                elif c.name=='table':out+='<div class="wh">'+str(s.tables(B(str(c),'html.parser')))+'</div>'
                elif 'quarto-video' in k or c.name=='iframe':out+=s.video(c)
                elif c.name in('p','ul','ol','figcaption') and not c.find(['img','pre','iframe']):out+=f'<div class="pt">{c}</div>'
                else:go(c)
        go(p);return re.sub(r'</pre>(\s*)<pre class="" tabindex="0">','\n\n',out)
    def tabset(s,t):
        names=[a.get_text(strip=True) for a in t.select('.nav-tabs a')];panes=t.select('.tab-pane');h='';hd='';vids=[]
        for nm,p in zip(names,panes):
            l=nm.lower();c=s.pane(p);vids.append('<iframe' in c and '<pre' not in c)
            hd+=f'<span data-l="{l}"{" hidden" if l!="r" else ""}>{nm}</span>';h+=f'<div data-l="{l}"{" hidden" if l!="r" else ""}>{c}</div>'
        if vids and all(vids):return 'V',f'<div class="lecv">{h}</div>'
        return 'V',f'<div class="code"><header>{hd}<button>Copy</button></header>{h}</div>'
    def video(s,e):
        v=e.find('video') if e.name!='video' else e
        if v:
            return s.film(v['src'][:-4],v.get('title',''),v['poster'],v.find('track')['src'])
        i=e if e.name=='iframe' else e.find('iframe');u=i['src'];t=i.get('title') or 'Lecture video'
        if 'atpinto.github.io' in u:
            h=re.search(r'height:\s*(\d+)px',i.get('style',''))
            return f'<iframe class="sim" src="{u}" title="{t}" loading="lazy" style="height:{h[1] if h else 900}px"></iframe>'
        return f'<figure class="vid"><iframe src="{u}" title="{t}" loading="lazy" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe><figcaption><strong>{t}</strong><span>Lecture video</span></figcaption></figure>'
    def film(s,base,title,poster=None,track=None):
        n=seconds(os.path.join(s.dir,track or base+'.vtt'))
        return f'<figure class="vid"><video controls playsinline preload="none" poster="{poster or base+".jpg"}" src="{base}.mp4"><track kind="captions" src="{track or base+".vtt"}" srclang="en" label="English" default></video><figcaption><strong>{title}</strong>'+(f'<span>{n} seconds</span>' if n else '')+'</figcaption></figure>'
    # ---- the blocks written for this design -----------------------------
    def concept(s,e):return 'V',s.film('../../videos/'+e['name'],e.get('title',''))
    def widget(s,e):return 'W',f'<div class="try"><header>Try it: {e.get("title","")}</header><div class="in" data-w="{e.get("data-widget") or e.get("widget")}"></div></div>'
    def say(s,e):
        o=''
        for p in e.find_all('p'):
            b=p.find('strong');k=b.get_text().strip(' :') if b else '';b and b.extract();o+=f'<p{"" if k=="Write" else " class=no"}><b>{k}</b><span>{inner(p)}</span></p>'
        return 'B',f'<div class="say"><b>How to say it</b>{o}</div>'
    # ---- block kinds: T text, V visual, B small box, W full width ----------
    def fig(s,e,src=''):
        imgs=e.find_all('img');tb=e.find('table');cap=e.find('figcaption') or e.find('caption');c=inner(cap) if cap else ''
        cs=e.find_all('figcaption')
        if len(cs)>1 and len(imgs)>1:
            main=[x for x in cs if not re.match(r'\s*\([a-z]\)',x.get_text())]
            if main:c=inner(main[-1])+' '+' '.join('<span class="sub">'+x.get_text(' ',strip=True)+'.</span>' for x in cs if x is not main[-1])
        fid=e.get('id') or next((x['id'] for x in e.find_all(id=True) if x['id'].startswith(('fig-','tbl-'))),'')
        if cap:
            cap.extract();c=re.sub(r'\$([^$<]+)\$',r'\\(\1\\)',c)
            m=re.match(r'(Figure|Table)(\s|&nbsp;|\xa0)*(\d+)',c)
            if m:
                if m[1]=='Figure':s.nf+=1;k=s.nf
                else:s.nt+=1;k=s.nt
                s.figs[fid]=(m[1],k);c=re.sub(r'^(Figure|Table)(\s|&nbsp;|\xa0)*\d+',f'<strong>{m[1]} {str(s.n)+"." if s.n else ""}{k}</strong>',c).replace('</strong>:','</strong>',1)
        if imgs:
            for i in imgs:s.pic(i)
            body='<div class="wh'+(' duo' if len(imgs)>1 else '')+'">'+''.join(f'<button class="zoom" aria-label="Enlarge figure">{i}</button>' for i in imgs)+'</div>'
        elif tb:body=str(s.tables(B(str(tb),'html.parser')))
        else:body=inner(e)
        return f'<figure class="fig" id="{fid}">{body}'+(f'<figcaption>{c}</figcaption>' if c else '')+src+'</figure>',len(imgs)
    def cell(s,e):
        o=[];src=''
        for d in e.find_all('details',class_='code-fold',recursive=False):
            src=f'<details class="src"><summary>Code for this figure</summary><pre tabindex="0">{s.pre(d.find("pre"))}</pre></details>';d.extract()
        code=e.find('div',class_='code-copy-outer-scaffold',recursive=False)
        w=e.find('script',type=re.compile(r'webr-\d+-contents'))
        if w:
            j=json.loads(base64.b64decode(w.string.strip()))
            if j['attr'].get('exercise'):return o
            s.live=getattr(s,'live',-1)+1
            return [('V',f'<div class="ex step" data-step="{s.live}">'+rcell(j["code"],f"Step {s.live+1}")+f'<div class="btns"><button data-r="run" class="go">Run Code</button><button data-r="x">Start over</button></div><div class="rout" aria-live="polite"></div><div class="res" aria-live="polite"></div></div>')]
        if code or e.select('.cell-output pre'):
            return [('V',f'<div class="code"><header><span>R</span><button>Copy</button></header>{s.pane(e)}</div>')]
        if e.find('img'):h,n=s.fig(e,src);o.append(('V',h))
        elif e.find('table'):h,n=s.fig(e);o.append(('V',h))
        elif e.get_text(strip=True) or e.find(['script','button','svg']):
            for c in e.find_all(class_='cell-output-display',recursive=False) or [e]:
                x=s.items(c);o+=x
        return o
    def callout(s,e):
        k=cls(e);t=e.select_one('.callout-title-container');[x.decompose() for x in t.select('.screen-reader-only')];tt=inner(t);b=e.select_one('.callout-body-container')
        for i in b.find_all('img'):s.pic(i)
        s.tables(b);body=''.join(h for _,h in s.items(b));col='callout-collapse' in str(e)
        if 'callout-warning' in k:return 'B',f'<div class="warn"><b>{"Watch out" if tt.strip()=="Warning" else "Watch out: "+tt[0].lower()+tt[1:] if not re.match(r"[A-Z]{2}|Stata|R |<",tt) else "Watch out: "+tt}</b>{body}</div>'
        if 'key concepts' in tt.lower():return 'W',f'<div class="keys"><h3>{tt}</h3>{body}</div>'
        if col:return 'B',f'<details class="deep"><summary>{tt}</summary><div>{body}</div></details>'
        return 'B',f'<div class="noteb"><b>{tt}</b>{body}</div>'
    def reading(s,e):
        t=e.get('data-title','');return 'B',f'<div class="readb"><b>Reading: {t}</b>{inner(e)}</div>'
    def tryit(s,e):
        h=e.find(['h3','h2']);t=inner(h);h.decompose();tx='';raw=''
        for c in list(e.children):
            if isinstance(c,NavigableString):
                if c.strip():tx+=str(c)
                continue
            if c.name in('p','ul','ol') and not c.find(['iframe','button','svg']) and not raw:tx+=str(c)
            elif c.name=='script':raw+=s.script(c)
            elif 'quarto-video' in cls(c) or c.name=='iframe' or c.find('iframe'):raw+=s.video(c)
            elif 'code-fold' in cls(c):continue
            elif 'interactive' in cls(c):raw+=f'<div data-w="{c.get("data-widget") or c.get("widget")}"></div>'
            elif c.name in('p','ul','ol'):raw+=str(c)
            else:
                for q in c.find_all('script'):q.replace_with(B(s.script(q),'html.parser'))
                raw+=str(c)
        t=t if t.startswith('Try') else 'Try it: '+t
        k='embed' if '<script' in raw else 'plain'
        if '<iframe' in raw:k='embed'
        return 'W',f'<div class="try" id="{e.get("id","")}"><header>{t}</header><div class="in"><div class="intro">{tx}</div><div class="{k}">{raw}</div></div></div>'
    def script(s,q):
        return str(q)
    def quiz(s,e):
        qs=[];p='';lead='';figs=''.join(h for x in e.find_all('div',class_='cell',recursive=False) if x.find('img') for _,h in s.cell(x))+''.join(s.callout(x)[1] for x in e.find_all('div',class_='callout',recursive=False))
        for x in e.find_all('div',class_=['cell','callout'],recursive=False):x.decompose()
        def add(w,q):
            q=re.sub(r'^\s*(<strong>\s*(\d+|Q)\.?\s*</strong>\.?|(\d+|Q)\.)\s*','',q.strip());qs.append((q,w))
        for x in e.find_all(['p','div'],recursive=True):
            if x.find_parent(class_='rm1-quiz') or x.name=='div' and 'rm1-mcq' not in cls(x):continue
            if x.name=='p':
                n=x.find(class_='rm1-num')
                if n:
                    i=n.find('input');w=n.select_one('.rm1-num-why');[y.decompose() for y in w.select('.if-right,.if-wrong')];why=inner(w);a,t=i['data-answer'],i.get('data-tol','0');n.decompose()
                    q=(p+' ' if p and not x.get_text(strip=True) else '')+inner(x);p=''
                    add(f'<div class="num"><input type="text" inputmode="decimal" id="QID" aria-label="Your answer" data-a="{a}" data-t="{t}"><button class="btn">Check</button></div><template><span>{why}</span></template>',q)
                else:p+=('</p><p>' if p else '')+inner(x)
            else:
                o='';wh='';
                for j,l in enumerate(x.select('label')):
                    ok=l.input['value']=='1';k=l.input['data-k'];o+=f'<label data-ok="{int(ok)}" data-k="{k}"><input type="radio" name="QID" value="{k}"><span>{inner(l.span)}</span></label>'
                for y in x.select('.rm1-why'):
                    st=y.find('strong');st and st.decompose();wh+=f'<span data-k="{y["data-k"]}">{inner(y)}</span>'
                add(o+f'<template>{wh}</template>',p);p=''
        s.q=getattr(s,'q',0);h=''
        for i,(q,w) in enumerate(qs):s.q+=1;h+=f'<div class="q" data-i="{i}"><p>{q}</p>{w.replace("QID",f"q{s.n}-{s.q}")}<div class="why" aria-live="polite"></div></div>'
        figs=f'<div class="ql">{figs}</div>' if figs else ''
        return f'<div class="qc" data-qs><h3>Quick check</h3>{figs}<div class="qs">{h}</div></div>' if qs else ''
    def gallery(s,e):
        h=''
        for it in e.select('.diag-item'):
            i=it.find('img');s.pic(i);ps=[p for p in it.find_all('p') if not p.find('img')];h+=f'<button class="gal" data-dlg="{it["data-popup"]}">{i}<span>{inner(ps[-1])}</span></button>'
        return 'W',f'<div class="gallery">{h}</div>'
    def items(s,e):
        o=[]
        for c in list(e.children):
            if isinstance(c,NavigableString):
                if c.strip():o.append(('T',f'<p>{c}</p>'))
                continue
            k=cls(c)
            if c.name in('script','style'):
                if c.name=='script' and c.get('type') and 'javascript' not in c['type']:continue
                o.append(('S',s.script(c) if c.name=='script' else str(c)));continue
            if 'key-idea' in k:s.key=inner(c)
            elif 'concept-video' in k:o.append(s.concept(c))
            elif 'interactive' in k and (c.get('widget') or c.get('data-widget')):o.append(s.widget(c))
            elif 'say-it' in k:o.append(s.say(c))
            elif 'quick-check' in k:o.append(('Q',s.quiz(c)))
            elif 'try-it' in k:o.append(s.tryit(c))
            elif 'reading-popup' in k:o.append(s.reading(c))
            elif 'diag-gallery' in k:o.append(s.gallery(c))
            elif 'callout' in k:o.append(s.callout(c))
            elif 'column-margin' in k:
                x=s.items(c.find('div') or c);t=''.join(h for q,h in x if q=='T');o+=[('B',h) for q,h in x if q!='T']
                if t:
                    t=re.sub(r'<p>\s*<strong>((?:<span data-rm[^>]*>)?[^<]*?):?((?:</span>)?)</strong>(?=\s*</p>)',r'<b>\1\2</b><p>',t,count=1).replace('<b></b>','').replace('<p></p>','');rd=re.match(r'<p>\s*<strong>((?:Optional r|R)eading):?</strong>:?\s*',t)
                    o.append(('B',f'<div class="readb"><b>{rd[1]}</b><p>{t[rd.end():]}</div>' if rd else f'<div class="noteb">{t}</div>'))
            elif 'deriv-link' in k:
                a=c.find('a');t=c.select_one('.deriv-text');[x.decompose() for x in t.select('.deriv-prompt')];t=re.sub(r'^\s*Watch the derivation:?\s*','',inner(t));t=t[0].upper()+t[1:] if t[0].isalpha() else t;o.append(('B',f'<a class="lec" href="{a["href"]}"><i></i><span><strong>Watch the derivation</strong><br><small>{t}</small></span></a>'))
            elif 'sim-embed' in k:o.append(('W',s.video(c)))
            elif 'sim-open' in k:o.append(('W',str(c)))
            elif 'panel-tabset' in k:o.append(s.tabset(c))
            elif 'quarto-video' in k or 'ratio' in k or c.name=='iframe':
                h=s.video(c);o.append(('V' if 'class="vid"' in h else 'B',h))
            elif 'quarto-layout-panel' in k and not c.find('pre'):o.append(('V',s.fig(c)[0]))
            elif 'cell' in k:o+=s.cell(c)
            elif 'quarto-float' in k or c.name=='figure':o.append(('V',s.fig(c)[0]))
            elif c.name=='section' and c.select_one('.exercise-solution') and not c.find('section'):
                k=c.select_one('[data-exercise]')['data-exercise'];o.append(('X',s.exercise(c,k)))
            elif c.name=='section':
                h=c.find(['h2','h3','h4','h5'],recursive=False);t=inner(h) if h else '';lv=h.name if h else 'h3'
                if h:h.extract()
                o.append(('H',f'<h3 id="{c.get("id","")}">{t}</h3>' if lv in('h2','h3') else f'<h4 id="{c.get("id","")}">{t}</h4>'));o+=s.items(c);o.append(('E',''))
            elif c.name in('h3','h4'):o.append(('H',f'<h3>{inner(c)}</h3>'))
            elif c.name=='table':o.append(('V',str(s.tables(B(str(c),'html.parser')))))
            elif c.name in('p','ul','ol','blockquote','dl','hr','pre'):
                if c.find('img'):o.append(('V',s.fig(c)[0]));continue
                if c.name=='p' and not c.get_text(strip=True) and not c.find(True):continue
                s.tables(c);h=str(c);o.append(('T',h))
            elif c.name=='details':
                p=c.find('pre');o.append(('T',f'<details class="src"><summary>Code for this figure</summary><pre tabindex="0">{s.pre(p)}</pre></details>')) if p else o.append(('T',str(c)))
            elif c.name=='div':o+=s.items(c)
            elif c.get_text(strip=True) or c.name in('button','a'):o.append(('T',str(c)))
        return o
    def tidy(s,it):
        o=[]
        for k,h in it:
            if k=='B' and 'class="readb"' in h and o and o[-1][0]=='B' and 'class="readb"' in o[-1][1]:
                b=re.search(r'</b>(.*)</div>$',h,re.S)[1];o[-1]=('B',o[-1][1][:-6]+f'<details><summary>About this reading</summary>{b}</details></div>');continue
            o.append((k,h))
        return o
    def section(s,main):
        """the blocks of one page; s.key is its key idea"""
        s.key='';return s.tidy(s.items(s.clean(main)))
    def exercise(s,c,k):
        J=s.EX['ex'][k]
        h=c.find(['h4','h3']);t=re.sub(r'^\s*Exercise \d+:\s*','',inner(h));t=t[0].upper()+t[1:];body=''.join(str(p) for p in c.find_all(['p','ul','ol'],recursive=False) if not p.find_parent(class_='hint'))
        note=J.get('note','')
        md=lambda x:re.sub(r'`([^`]+)`',r'<code>\1</code>',esc(x)).replace('\n',' ');note=re.sub(r'\$([^$]+)\$',r'\\(\1\\)',md(note));hint=re.sub(r'\$([^$]+)\$',r'\\(\1\\)',md(re.sub(r'```\w*','',J['hint']).replace('# ','').strip()))
        return f'<div class="ex" data-ex="{k}"><h3>{t}</h3>{body}'+rcell(J['code'],t)+f'<div class="btns"><button data-r="run" class="go">Run Code</button><button data-r="h">Hint</button><button data-r="s">Solution</button><button data-r="x">Start over</button></div><div class="rout" aria-live="polite"></div><div class="res" aria-live="polite"></div><template class="h">{hint}</template><template class="s"><pre class="sol">{esc(J["sol"])}</pre>{"<p>"+note+"</p>" if note else ""}</template></div>'
