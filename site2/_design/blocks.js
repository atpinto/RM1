// Turns the parts of a page that Quarto has rendered (figures, code with output, call-outs,
// quick checks, exercises, tab sets, margin notes) into the blocks of the design.
// The text, figures and R/Stata output are carried over as they are.
// A block is a pair [kind, html]: T text, H heading, V visual or code, B small box,
// W full width, Q quick check, X exercise, S script, E end of a section. layout.js arranges them.
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {decode,parse,esc,escAll,Element,Text} from './html.js'

const read=f=>readFileSync(f,'utf8')
const upper=s=>s.slice(0,1).toUpperCase()+s.slice(1)
/** $x$ -> \(x\), for text that Quarto has not seen */
const maths=(s,not='$')=>s.replace(not==='$<'?/\$([^$<]+)\$/g:/\$([^$]+)\$/g,(_,x)=>'\\('+x+'\\)')
const only=(attrs,...keep)=>Object.fromEntries(Object.entries(attrs).filter(([k])=>keep.includes(k)))
const codeBox=(code,title)=>`<textarea class="rc" spellcheck="false" autocapitalize="off" autocomplete="off" rows="${code.split('\n').length}" aria-label="R code: ${title.replace(/<[^>]+>/g,'')}">${escAll(code)}</textarea>`

/** length of a video in seconds, from the last time in its captions */
function seconds(vtt){
  if(!existsSync(vtt))return 0
  const t=[...read(vtt).matchAll(/--> (?:(\d+):)?(\d+):(\d+)[.,]/g)].at(-1)
  return t?Number(t[1]||0)*3600+Number(t[2])*60+Number(t[3])+1:0
}
/** width and height of a PNG */
function pngSize(f){
  const b=readFileSync(f)
  return b.length>=24&&b.toString('latin1',0,4)==='\x89PNG'?[b.readUInt32BE(16),b.readUInt32BE(20)]:null
}

export class Module{
  dialogs=new Map()        // pop-ups: id -> [title, html]
  figures=new Map()        // figure id -> ['Figure', number]
  css=new Set()            // style sheets that the widgets on the page need
  figureCount=0;tableCount=0;questions=0;liveSteps=0;key=''
  constructor(n,folder,exercises){this.n=n;this.folder=folder;this.exercises=exercises}

  // ---- tidy the page --------------------------------------------------------------
  clean(m){
    for(const c of m.comments)c.remove()
    for(const l of m.all('link'))if((l.get('rel')||'').split(' ').includes('stylesheet'))this.css.add(l.get('href'))
    for(const q of ['a[aria-hidden=true]','.code-copy-button','.tabset-margin-container','.exercise-loading-indicator','link','header.quarto-title-block','nav','.anchorjs-link'])
      for(const e of m.select(q))e.remove()
    for(const e of m.all()){delete e.attrs['data-anchor-id'];delete e.attrs['data-quarto-postprocess']}
    this.editorTags(m)
    for(const a of m.all('a'))if(!(a.get('href')||'').startsWith('http'))for(const k of ['data-original-href','target','role'])delete a.attrs[k]
    for(const b of m.select('button.ds-chip'))b.replace(parse(`<button class="chip" data-dlg="${(b.get('data-bs-target')??'#').slice(1)}">${b.trimmed()}</button>`))
    for(const i of m.all('img'))if(!i.around(p=>p.has('ds-modal')))this.picture(i)
    // the notation graph is one pop-up for the whole module
    const graph=m.first('img.notation-graph')||m.first('img[src*=notation-graph]')
    if(graph){
      this.picture(graph);this.dialogs.set('notation-dlg',['Notation on a graph',`<div class="popfig">${graph}</div>`]);(graph.around('p')||graph).remove()
      for(const b of m.all('button'))if(b.text().includes('notation'))b.attrs={class:'btn','data-dlg':'notation-dlg'}
    }
    for(const x of m.select('.ds-modal')){
      const k=x.get('id')
      if(!this.dialogs.has(k))this.dialogs.set(k,[x.first('.modal-title').trimmed(' '),this.tables(x.first('.modal-body')).inner])
      x.remove()
    }
    for(const x of m.select('.diag-popup')){
      const t=x.first('.diag-pop-title'),title=t.trimmed();(t.around('p')||t).remove()
      for(const i of x.all('img'))this.picture(i)
      this.dialogs.set(x.get('id'),[title,'<div class="popfig">'+x.all('img').join('')+'</div>'+x.all('p ul').filter(p=>!p.find('img')).join('')]);x.remove()
    }
    return m
  }
  /** The lecturer editor's tags: a label that the layout moves or drops ("Try it:", "Reading:")
      goes in front of the tag; data-rm-cut remembers it. */
  editorTags(m){
    for(const e of m.select('span[data-rm-edit]')){
      const c=e.children.filter(x=>String(x).trim()),first=c[0]
      if(!first)continue
      if(first instanceof Text){
        const k=first.value.match(/^\s*(Try it(?: \(optional\))?:|Exercise \d+:)\s*/)
        if(k&&e.text().length>k[0].length){
          e.before(new Text(k[0]))
          const rest=first.value.slice(k[0].length);first.replace(new Text(k[1][0]==='E'?upper(rest):rest));e.attrs['data-rm-cut']=k[1]
        }
      }else if(first.name==='strong'){
        if(c.length===1){first.unwrap();e.wrap(new Element('strong'))}
        else if(first.text().trim().endsWith(':')){
          e.attrs['data-rm-cut']=first.text().trim();e.before(first)
          const x=e.children[0]
          if(x instanceof Text&&x.value[0]===' '){e.before(new Text(' '));x.replace(new Text(x.value.slice(1)))}
        }
      }
    }
  }
  tables(e){
    for(const t of e.all('table')){
      t.attrs=only(t.attrs,'id')
      for(const x of t.all('td th')){
        const st=x.get('style')||'';x.attrs=only(x.attrs,'colspan','rowspan')
        if(st.includes('right')||st.includes('center'))x.attrs.class=st.includes('right')?'n':'ctr'
      }
      for(const x of t.all('tr thead tbody colgroup'))x.attrs={}
      for(const x of t.all('colgroup'))x.remove()
      if(!t.parent.has('scroll'))t.wrap(new Element('div',{class:'scroll'}))
    }
    return e
  }
  /** a table on its own, as HTML */
  table(t){return String(this.tables(parse(String(t))))}
  picture(i){
    const src=i.get('src'),f=join(this.folder,src),d=existsSync(f)?pngSize(f):null
    const alt=i.get('alt')??'';i.attrs={src,alt,loading:'lazy',...(d?{width:d[0],height:d[1]}:{})}
  }

  // ---- code -----------------------------------------------------------------------
  /** code with comments in <i> and output (lines that start with ##) in <b> */
  code(p){
    return p.text().replace(/\n+$/,'').split('\n').map(l=>{
      const e=esc(l)
      if(l.startsWith('##'))return `<b>${e.slice(e.startsWith('## ')?3:2)}</b>`
      if(/^\s*(#|\*(?!\|)|\/\/)/.test(l))return `<i>${e}</i>`
      return e.replace(/(\s#(?!\d)[^"\n]*|\s\/\/[^\n]*)$/,(_,x)=>`<i>${x}</i>`)
    }).join('\n')
  }
  pane(p){
    let out=''
    const go=e=>{
      for(const c of e.elements){
        if(c.name==='pre'){
          const output=c.around(x=>x.has('cell-output'))
          out+=`<pre class="${output?'out':''}" tabindex="0">${output?esc(c.text().trimEnd()):this.code(c)}</pre>`
        }
        else if(c.name==='details')go(c)
        else if(['summary','script','style'].includes(c.name))continue
        else if(c.name==='img'){this.picture(c);out+=`<div class="wh">${c}</div>`}
        else if(c.name==='table')out+='<div class="wh">'+this.table(c)+'</div>'
        else if(c.has('quarto-video')||c.name==='iframe')out+=this.video(c)
        else if(['p','ul','ol','figcaption'].includes(c.name)&&!c.find('img pre iframe'))out+=`<div class="pt">${c}</div>`
        else go(c)
      }
    }
    go(p);return out.replace(/<\/pre>(\s*)<pre class="" tabindex="0">/g,'\n\n')
  }
  /** R and Stata side by side; the switch at the top of the page chooses */
  tabset(t){
    const names=t.select('.nav-tabs a').map(a=>a.trimmed()),panes=t.select('.tab-pane')
    if(panes.some(p=>p.first('script.run-me')))return ['V','<div class="live">'+names.map((name,i)=>{
      const l=name.toLowerCase(),head=`<header><span>${name}</span><button>Copy</button></header>`,at=` data-l="${l}"${l!=='r'?' hidden':''}`
      return panes[i].first('script.run-me')?this.runMe(panes[i],head,at):`<div class="code"${at}>${head}${this.pane(panes[i])}</div>`
    }).join('')+'</div>']
    let body='',head='';const videos=[]
    for(let i=0;i<Math.min(names.length,panes.length);i++){
      const l=names[i].toLowerCase(),c=this.pane(panes[i]),hidden=l!=='r'?' hidden':''
      videos.push(c.includes('<iframe')&&!c.includes('<pre'))
      head+=`<span data-l="${l}"${hidden}>${names[i]}</span>`;body+=`<div data-l="${l}"${hidden}>${c}</div>`
    }
    if(videos.length&&videos.every(Boolean))return ['V',`<div class="lecv">${body}</div>`]
    return ['V',`<div class="code"><header>${head}<button>Copy</button></header>${body}</div>`]
  }

  /** an R example that can be edited and run on the page (#| run-me: true). The output from
      the render is kept in a template, shown only if R can't start. For slow examples
      (#| run-me: slow) it is on the page until the reader runs the code */
  runMe(p,head,lang=''){
    const code=[];let out='',text=[]
    const flush=()=>{if(text.join('').trim())out+=`<pre tabindex="0">${text.join('\n')}</pre>`;text=[]}
    for(const [part,printed,body] of this.pane(p).matchAll(/<pre class="(out)?" tabindex="0">([\s\S]*?)<\/pre>|<div class="(?:wh|pt)">[\s\S]*?<\/div>/g)){
      if(body===undefined){flush();out+=part;continue}
      if(printed){text.push(body);continue}
      if(code.length)code.push('')
      for(const l of body.split('\n')){const b=l.match(/^<b>(.*)<\/b>$/);if(b)text.push(b[1]);else code.push(l)}
    }
    flush()
    const r=decode(code.join('\n').replace(/<\/?i>/g,'').replace(/\n{3,}/g,'\n\n').trim()),script=p.first('script.run-me'),slow=script.has('slow'),setup=JSON.parse(script.text())
    return `<div class="ex runme"${lang}><div class="code">${head}${codeBox(r,'live example')}</div><div class="btns"><button data-r="run" class="go">Run me!</button><button data-r="x">Start over</button><span>Live R: change the code and run it again.${slow?' The first run can take 30 seconds.':''}</span></div><div class="res" aria-live="polite"></div><div class="rout" aria-live="polite">${slow?out:''}</div>${slow?'':`<template class="o">${out}</template>`}<template class="su">${escAll(setup)}</template></div>`
  }

  // ---- videos and simulations -----------------------------------------------------
  video(e){
    const v=e.name==='video'?e:e.find('video')
    if(v)return this.film(v.get('src').slice(0,-4),v.get('title')??'',v.get('poster'),v.find('track').get('src'))
    const i=e.name==='iframe'?e:e.find('iframe'),u=i.get('src'),t=i.get('title')||'Lecture video'
    if(u.includes('atpinto.github.io')){
      const h=(i.get('style')||'').match(/height:\s*(\d+)px/)
      return `<iframe class="sim" src="${u}" title="${t}" loading="lazy" style="height:${h?h[1]:900}px"></iframe>`
    }
    return `<figure class="vid"><iframe src="${u}" title="${t}" loading="lazy" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe><figcaption><strong>${t}</strong><span>Lecture video</span></figcaption></figure>`
  }
  film(base,title,poster,track){
    const n=seconds(join(this.folder,track||base+'.vtt'))
    return `<figure class="vid"><video controls playsinline preload="none" poster="${poster||base+'.jpg'}" src="${base}.mp4"><track kind="captions" src="${track||base+'.vtt'}" srclang="en" label="English" default></video><figcaption><strong>${title}</strong>${n?`<span>${n} seconds</span>`:''}</figcaption></figure>`
  }

  // ---- the blocks written for this design -----------------------------------------
  concept(e){return ['V',this.film('../../videos/'+(e.get('name')??e.get('data-name')),e.get('title')??'')]}
  widget(e){return ['W',`<div class="try"><header>Try it: ${e.get('title')??''}</header><div class="in" data-w="${e.get('data-widget')||e.get('widget')}"></div></div>`]}
  say(e){
    let o=''
    for(const p of e.all('p')){
      const b=p.find('strong'),k=b?b.text().replace(/^[ :]+|[ :]+$/g,''):'';b?.remove()
      o+=`<p${k==='Write'?'':' class=no'}><b>${k}</b><span>${p.inner}</span></p>`
    }
    return ['B',`<div class="say"><b>How to say it</b>${o}</div>`]
  }

  // ---- figures --------------------------------------------------------------------
  figure(e,source=''){
    const images=e.all('img'),table=e.find('table'),cap=e.find('figcaption')||e.find('caption'),caps=e.all('figcaption')
    let c=cap?cap.inner:''
    if(caps.length>1&&images.length>1){
      const main=caps.filter(x=>!/^\s*\([a-z]\)/.test(x.text())).at(-1)
      if(main)c=main.inner+' '+caps.filter(x=>x!==main).map(x=>'<span class="sub">'+x.trimmed(' ')+'.</span>').join(' ')
    }
    const id=e.get('id')||e.find(x=>/^(fig|tbl)-/.test(x.get('id')||''))?.get('id')||''
    if(cap){
      cap.remove();c=maths(c,'$<')
      const start=/^(Figure|Table)(\s|&nbsp;|\xa0)*(\d+)/,m=c.match(start)
      if(m){                                                // numbers run through the module
        const k=m[1]==='Figure'?++this.figureCount:++this.tableCount
        this.figures.set(id,[m[1],k])
        c=c.replace(start,()=>`<strong>${m[1]} ${this.n?this.n+'.':''}${k}</strong>`).replace('</strong>:','</strong>')
      }
    }
    let body
    if(images.length){
      for(const i of images)this.picture(i)
      body=`<div class="wh${images.length>1?' duo':''}">`+images.map(i=>`<button class="zoom" aria-label="Enlarge figure">${i}</button>`).join('')+'</div>'
    }else body=table?this.table(table):e.inner
    return `<figure class="fig" id="${id}">${body}${c?`<figcaption>${c}</figcaption>`:''}${source}</figure>`
  }
  /** a code chunk with what it printed */
  cell(e){
    if(e.first('script.run-me'))return [['V',`<div class="live">${this.runMe(e,'<header><span>R</span><button>Copy</button></header>')}</div>`]]
    let source=''
    for(const d of e.elements.filter(x=>x.name==='details'&&x.has('code-fold'))){source=this.codeFold(d.find('pre'));d.remove()}
    const code=e.elements.some(x=>x.name==='div'&&x.has('code-copy-outer-scaffold'))
    const webr=e.find(x=>x.name==='script'&&/webr-\d+-contents/.test(x.get('type')||''))
    if(webr){
      const j=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(webr.text().trim()),x=>x.charCodeAt(0))))
      if(j.attr.exercise)return []
      const n=this.liveSteps++
      return [['V',`<div class="ex step" data-step="${n}">`+codeBox(j.code,`Step ${n+1}`)+'<div class="btns"><button data-r="run" class="go">Run Code</button><button data-r="x">Start over</button></div><div class="rout" aria-live="polite"></div><div class="res" aria-live="polite"></div></div>']]
    }
    if(code||e.first('.cell-output pre'))return [['V',`<div class="code"><header><span>R</span><button>Copy</button></header>${this.pane(e)}</div>`]]
    if(e.find('img'))return [['V',this.figure(e,source)]]
    if(e.find('table'))return [['V',this.figure(e)]]
    if(e.trimmed()||e.find('script button svg')){
      const shown=e.elements.filter(x=>x.has('cell-output-display'))
      return (shown.length?shown:[e]).flatMap(c=>this.items(c))
    }
    return []
  }
  codeFold(pre){return `<details class="src"><summary>Code for this figure</summary><pre tabindex="0">${this.code(pre)}</pre></details>`}

  // ---- boxes ----------------------------------------------------------------------
  callout(e){
    const t=e.first('.callout-title-container');for(const x of t.select('.screen-reader-only'))x.remove()
    const title=t.inner,b=e.first('.callout-body-container')
    for(const i of b.all('img'))this.picture(i)
    this.tables(b)
    const body=this.items(b).map(([,h])=>h).join(''),folded=String(e).includes('callout-collapse')
    if(e.has('callout-warning')){
      const keep=/^([A-Z]{2}|Stata|R |<)/.test(title)
      return ['B',`<div class="warn"><b>${title.trim()==='Warning'?'Watch out':'Watch out: '+(keep?title:title[0].toLowerCase()+title.slice(1))}</b>${body}</div>`]
    }
    if(title.toLowerCase().includes('key concepts'))return ['W',`<div class="keys"><h3>${title}</h3>${body}</div>`]
    if(folded)return ['B',`<details class="deep"><summary>${title}</summary><div>${body}</div></details>`]
    return ['B',`<div class="noteb"><b>${title}</b>${body}</div>`]
  }
  reading(e){return ['B',`<div class="readb"><b>Reading: ${e.get('data-title')??''}</b>${e.inner}</div>`]}
  margin(e){
    const x=this.items(e.find('div')||e),o=x.filter(([q])=>q!=='T').map(([,h])=>['B',h])
    let t=x.filter(([q])=>q==='T').map(([,h])=>h).join('')
    if(t){
      t=t.replace(/<p>\s*<strong>((?:<span data-rm[^>]*>)?[^<]*?):?((?:<\/span>)?)<\/strong>(?=\s*<\/p>)/,(_,a,b)=>`<b>${a}${b}</b><p>`).replaceAll('<b></b>','').replaceAll('<p></p>','')
      const r=t.match(/^<p>\s*<strong>((?:Optional r|R)eading):?<\/strong>:?\s*/)
      o.push(['B',r?`<div class="readb"><b>${r[1]}</b><p>${t.slice(r[0].length)}</div>`:`<div class="noteb">${t}</div>`])
    }
    return o
  }
  derivation(e){
    const a=e.find('a'),x=e.first('.deriv-text');for(const y of x.select('.deriv-prompt'))y.remove()
    const t=x.inner.replace(/^\s*Watch the derivation:?\s*/,'')
    return ['B',`<a class="lec" href="${a.get('href')}"><i></i><span><strong>Watch the derivation</strong><br><small>${/^\p{L}/u.test(t)?upper(t):t}</small></span></a>`]
  }
  tryit(e){
    const h=e.find('h3 h2');let title=h.inner,intro='',raw='';h.remove()
    for(const c of [...e.children]){
      if(!(c instanceof Element)){if(c.value.trim())intro+=c;continue}
      if(['p','ul','ol'].includes(c.name)&&!c.find('iframe button svg')&&!raw)intro+=c
      else if(c.name==='script')raw+=c
      else if(c.has('quarto-video')||c.name==='iframe'||c.find('iframe'))raw+=this.video(c)
      else if(c.has('code-fold'))continue
      else if(c.has('interactive'))raw+=`<div data-w="${c.get('data-widget')||c.get('widget')}"></div>`
      else raw+=c
    }
    if(!title.startsWith('Try'))title='Try it: '+title
    return ['W',`<div class="try" id="${e.get('id')??''}"><header>${title}</header><div class="in"><div class="intro">${intro}</div><div class="${/<script|<iframe/.test(raw)?'embed':'plain'}">${raw}</div></div></div>`]
  }
  gallery(e){
    return ['W',`<div class="gallery">${e.select('.diag-item').map(it=>{
      const i=it.find('img');this.picture(i)
      return `<button class="gal" data-dlg="${it.get('data-popup')}">${i}<span>${it.all('p').filter(p=>!p.find('img')).at(-1).inner}</span></button>`}).join('')}</div>`]
  }

  // ---- quick checks and exercises -------------------------------------------------
  quiz(e){
    const direct=c=>e.elements.filter(x=>x.name==='div'&&x.has(c)),list=[]
    let figs=direct('cell').filter(x=>x.find('img')).flatMap(x=>this.cell(x)).map(([,h])=>h).join('')+direct('callout').map(x=>this.callout(x)[1]).join('')
    for(const x of e.elements)if(x.name==='div'&&(x.has('cell')||x.has('callout')))x.remove()
    const add=(answers,q)=>list.push([q.trim().replace(/^\s*(<strong>\s*(\d+|Q)\.?\s*<\/strong>\.?|(\d+|Q)\.)\s*/,''),answers])
    let text=''
    for(const x of e.all('p div')){
      if(x.around(p=>p.has('rm1-quiz'))||x.name==='div'&&!x.has('rm1-mcq'))continue
      if(x.name==='p'){
        const n=x.find(y=>y.has('rm1-num'))
        if(n){                                              // type a number
          const i=n.find('input'),w=n.first('.rm1-num-why');for(const y of w.select('.if-right,.if-wrong'))y.remove()
          const why=w.inner;n.remove()
          const q=(text&&!x.trimmed()?text+' ':'')+x.inner;text=''
          add(`<div class="num"><input type="text" inputmode="decimal" id="QID" aria-label="Your answer" data-a="${i.get('data-answer')}" data-t="${i.get('data-tol')??'0'}"><button class="btn">Check</button></div><template><span>${why}</span></template>`,q)
        }else text+=(text?'</p><p>':'')+x.inner
      }else{                                                // choose an answer
        let o='',why=''
        for(const l of x.select('label')){
          const i=l.find('input'),k=i.get('data-k')
          o+=`<label data-ok="${i.get('value')==='1'?1:0}" data-k="${k}"><input type="radio" name="QID" value="${k}"><span>${l.find('span').inner}</span></label>`
        }
        for(const y of x.select('.rm1-why')){y.find('strong')?.remove();why+=`<span data-k="${y.get('data-k')}">${y.inner}</span>`}
        add(o+`<template>${why}</template>`,text);text=''
      }
    }
    if(!list.length)return ''
    const h=list.map(([q,w],i)=>{const id=`q${this.n}-${++this.questions}`;return `<div class="q" data-i="${i}"><p>${q}</p>${w.replaceAll('QID',id)}<div class="why" aria-live="polite"></div></div>`}).join('')
    return `<div class="qc" data-qs><h3>Quick check</h3>${figs?`<div class="ql">${figs}</div>`:''}<div class="qs">${h}</div></div>`
  }
  exercise(c,k){
    const x=this.exercises.ex.get(k),md=s=>maths(esc(s).replace(/`([^`]+)`/g,(_,y)=>`<code>${y}</code>`).replaceAll('\n',' '))
    const title=upper(c.find('h4 h3').inner.replace(/^\s*Exercise \d+:\s*/,'')),note=md(x.note),hint=md(x.hint.replace(/```\w*/g,'').replaceAll('# ','').trim())
    const body=c.elements.filter(p=>['p','ul','ol'].includes(p.name)&&!p.around(y=>y.has('hint'))).join('')
    return `<div class="ex" data-ex="${k}"><h3>${title}</h3>${body}${codeBox(x.code,title)}<div class="btns"><button data-r="run" class="go">Run Code</button><button data-r="h">Hint</button><button data-r="s">Solution</button><button data-r="x">Start over</button></div><div class="rout" aria-live="polite"></div><div class="res" aria-live="polite"></div><template class="h">${hint}</template><template class="s"><pre class="sol">${esc(x.sol)}</pre>${note?'<p>'+note+'</p>':''}</template></div>`
  }

  // ---- the page, part by part -----------------------------------------------------
  items(e){
    const o=[]
    for(const c of [...e.children]){
      if(!(c instanceof Element)){if(c.value.trim())o.push(['T',`<p>${c}</p>`]);continue}
      const n=c.name
      if(n==='script'&&c.get('type')&&!c.get('type').includes('javascript'))continue
      if(n==='script'||n==='style')o.push(['S',String(c)])
      else if(c.has('key-idea'))this.key=c.inner
      else if(c.has('concept-video'))o.push(this.concept(c))
      else if(c.has('interactive')&&(c.get('widget')||c.get('data-widget')))o.push(this.widget(c))
      else if(c.has('say-it'))o.push(this.say(c))
      else if(c.has('quick-check'))o.push(['Q',this.quiz(c)])
      else if(c.has('try-it'))o.push(this.tryit(c))
      else if(c.has('reading-popup'))o.push(this.reading(c))
      else if(c.has('diag-gallery'))o.push(this.gallery(c))
      else if(c.has('callout'))o.push(this.callout(c))
      else if(c.has('column-margin'))o.push(...this.margin(c))
      else if(c.has('deriv-link'))o.push(this.derivation(c))
      else if(c.has('sim-embed'))o.push(['W',this.video(c)])
      else if(c.has('sim-open'))o.push(['W',String(c)])
      else if(c.has('panel-tabset'))o.push(this.tabset(c))
      else if(c.has('quarto-video')||c.has('ratio')||n==='iframe'){const h=this.video(c);o.push([h.includes('class="vid"')?'V':'B',h])}
      else if(c.has('quarto-layout-panel')&&!c.find('pre'))o.push(['V',this.figure(c)])
      else if(c.has('cell'))o.push(...this.cell(c))
      else if(c.has('quarto-float')||n==='figure')o.push(['V',this.figure(c)])
      else if(n==='section'&&c.first('.exercise-solution')&&!c.find('section'))o.push(['X',this.exercise(c,c.first('[data-exercise]').get('data-exercise'))])
      else if(n==='section'){
        const h=c.elements.find(x=>/^h[2-5]$/.test(x.name)),t=h?h.inner:'',size=!h||h.name==='h2'||h.name==='h3'?'h3':'h4'
        h?.remove()
        o.push(['H',`<${size} id="${c.get('id')??''}">${t}</${size}>`],...this.items(c),['E',''])
      }
      else if(n==='h3'||n==='h4')o.push(['H',`<h3>${c.inner}</h3>`])
      else if(n==='table')o.push(['V',this.table(c)])
      else if(['p','ul','ol','blockquote','dl','hr','pre'].includes(n)){
        if(c.find('img'))o.push(['V',this.figure(c)])
        else if(n==='p'&&!c.trimmed()&&!c.find())continue
        else{this.tables(c);o.push(['T',String(c)])}
      }
      else if(n==='details'){const p=c.find('pre');o.push(['T',p?this.codeFold(p):String(c)])}
      else if(n==='div')o.push(...this.items(c))
      else if(c.trimmed()||n==='button'||n==='a')o.push(['T',String(c)])
    }
    return o
  }
  /** two reading boxes in a row become one, with the second folded inside */
  tidy(items){
    const o=[],reads=([k,h])=>k==='B'&&h.includes('class="readb"')
    for(const x of items){
      const last=o.at(-1)
      if(last&&reads(x)&&reads(last)){
        const b=x[1].match(/<\/b>([\s\S]*)<\/div>$/)[1]
        o[o.length-1]=['B',last[1].slice(0,-6)+`<details><summary>About this reading</summary>${b}</details></div>`]
      }else o.push(x)
    }
    return o
  }
  /** the blocks of one page; its key idea goes in this.key */
  section(main){this.key='';return this.tidy(this.items(this.clean(main)))}
}
