// A small HTML reader for the pages Quarto writes: enough of a document tree for layout,
// with nothing to install. It keeps the text and tags exactly as they are in the page
// and does not repair or complete the HTML, as a browser would.

const VOID=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '))
const RAW=new Set(['script','style'])                       // their text is not HTML
const HIDDEN=new Set(['script','style','template','rt','rp'])  // their text is not part of text()
const KEEP=new Set(['pre','textarea'])                      // white space matters inside these
const ENTITIES=Object.fromEntries(`quot:22 amp:26 lt:3c gt:3e nbsp:a0 iexcl:a1 cent:a2 pound:a3 curren:a4 yen:a5 brvbar:a6 sect:a7 uml:a8 copy:a9
ordf:aa laquo:ab not:ac shy:ad reg:ae macr:af deg:b0 plusmn:b1 sup2:b2 sup3:b3 acute:b4 micro:b5 para:b6
middot:b7 cedil:b8 sup1:b9 ordm:ba raquo:bb frac14:bc frac12:bd frac34:be iquest:bf Agrave:c0 Aacute:c1
Acirc:c2 Atilde:c3 Auml:c4 Aring:c5 AElig:c6 Ccedil:c7 Egrave:c8 Eacute:c9 Ecirc:ca Euml:cb Igrave:cc
Iacute:cd Icirc:ce Iuml:cf ETH:d0 Ntilde:d1 Ograve:d2 Oacute:d3 Ocirc:d4 Otilde:d5 Ouml:d6 times:d7 Oslash:d8
Ugrave:d9 Uacute:da Ucirc:db Uuml:dc Yacute:dd THORN:de szlig:df agrave:e0 aacute:e1 acirc:e2 atilde:e3
auml:e4 aring:e5 aelig:e6 ccedil:e7 egrave:e8 eacute:e9 ecirc:ea euml:eb igrave:ec iacute:ed icirc:ee iuml:ef
eth:f0 ntilde:f1 ograve:f2 oacute:f3 ocirc:f4 otilde:f5 ouml:f6 divide:f7 oslash:f8 ugrave:f9 uacute:fa
ucirc:fb uuml:fc yacute:fd thorn:fe yuml:ff OElig:152 oelig:153 Scaron:160 scaron:161 Yuml:178 fnof:192
circ:2c6 tilde:2dc Alpha:391 Beta:392 Gamma:393 Delta:394 Epsilon:395 Zeta:396 Eta:397 Theta:398 Iota:399
Kappa:39a Lambda:39b Mu:39c Nu:39d Xi:39e Omicron:39f Pi:3a0 Rho:3a1 Sigma:3a3 Tau:3a4 Upsilon:3a5 Phi:3a6
Chi:3a7 Psi:3a8 Omega:3a9 alpha:3b1 beta:3b2 gamma:3b3 delta:3b4 epsilon:3b5 zeta:3b6 eta:3b7 theta:3b8
iota:3b9 kappa:3ba lambda:3bb mu:3bc nu:3bd xi:3be omicron:3bf pi:3c0 rho:3c1 sigmaf:3c2 sigma:3c3 tau:3c4
upsilon:3c5 phi:3c6 chi:3c7 psi:3c8 omega:3c9 thetasym:3d1 upsih:3d2 piv:3d6 ensp:2002 emsp:2003 thinsp:2009
zwnj:200c zwj:200d lrm:200e rlm:200f ndash:2013 mdash:2014 lsquo:2018 rsquo:2019 sbquo:201a ldquo:201c
rdquo:201d bdquo:201e dagger:2020 Dagger:2021 bull:2022 hellip:2026 permil:2030 prime:2032 Prime:2033
lsaquo:2039 rsaquo:203a oline:203e frasl:2044 euro:20ac image:2111 weierp:2118 real:211c trade:2122
alefsym:2135 larr:2190 uarr:2191 rarr:2192 darr:2193 harr:2194 crarr:21b5 lArr:21d0 uArr:21d1 rArr:21d2
dArr:21d3 hArr:21d4 forall:2200 part:2202 exist:2203 empty:2205 nabla:2207 isin:2208 notin:2209 ni:220b
prod:220f sum:2211 minus:2212 lowast:2217 radic:221a prop:221d infin:221e ang:2220 and:2227 or:2228 cap:2229
cup:222a int:222b there4:2234 sim:223c cong:2245 asymp:2248 ne:2260 equiv:2261 le:2264 ge:2265 sub:2282
sup:2283 nsub:2284 sube:2286 supe:2287 oplus:2295 otimes:2297 perp:22a5 sdot:22c5 lceil:2308 rceil:2309
lfloor:230a rfloor:230b lang:2329 rang:232a loz:25ca spades:2660 clubs:2663 hearts:2665 diams:2666`.split(/\s+/).map(x=>{const[k,v]=x.split(':');return[k,String.fromCodePoint(parseInt(v,16))]}))
ENTITIES.apos="'"

export const decode=s=>s.replace(/&(?:#[xX]([0-9a-fA-F]+)|#(\d+)|([a-zA-Z][a-zA-Z0-9]*));?/g,(all,hex,dec,name)=>
  hex?String.fromCodePoint(parseInt(hex,16)):dec?String.fromCodePoint(+dec):all.endsWith(';')&&Object.hasOwn(ENTITIES,name)?ENTITIES[name]:all)
/** text -> HTML */
export const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
/** text -> HTML that is also safe inside an attribute */
export const escAll=s=>esc(s).replace(/"/g,'&quot;').replace(/'/g,'&#x27;')
const attribute=v=>{v=esc(v);return v.includes('"')?v.includes("'")?'"'+v.replace(/"/g,'&quot;')+'"':"'"+v+"'":'"'+v+'"'}

class Node{
  parent=null
  /** take this node out of the page */
  remove(){if(this.parent){this.parent.children.splice(this.parent.children.indexOf(this),1);this.parent=null}return this}
  before(node){this.parent.insert(this.parent.children.indexOf(this),node)}
  replace(node){this.before(node);this.remove()}
}
export class Text extends Node{
  constructor(value,hidden=null){super();this.value=value;this.hidden=hidden}
  toString(){return RAW.has(this.parent?.name)?this.value:esc(this.value)}
}
class Comment extends Node{
  constructor(value){super();this.value=value}
  toString(){return '<!--'+this.value+'-->'}
}
export class Element extends Node{
  constructor(name,attrs={}){super();this.name=name;this.attrs=attrs;this.children=[]}
  get(k){return this.attrs[k]}
  get classes(){return (this.attrs.class||'').split(/\s+/).filter(Boolean)}
  has(c){return this.classes.includes(c)}
  insert(i,node){
    const list=node instanceof Element&&node.name==='#page'?[...node.children]:[node]
    for(const n of list){n.remove();n.parent=this}
    this.children.splice(i,0,...list)
  }
  append(node){this.insert(this.children.length,node)}
  /** put this element inside another one, in the same place */
  wrap(outer){this.before(outer);outer.append(this)}
  /** replace this element by what it contains */
  unwrap(){const p=this.parent,i=p.children.indexOf(this),kids=[...this.children];this.remove();kids.reverse().forEach(k=>p.insert(i,k))}
  get elements(){return this.children.filter(c=>c instanceof Element)}
  *walk(){for(const c of [...this.children]){yield c;if(c instanceof Element)yield*c.walk()}}
  /** every element inside, in order; only those with one of these names or for which test is true */
  all(test=()=>true){
    const f=typeof test==='string'?e=>test.split(' ').includes(e.name):test,out=[]
    for(const n of this.walk())if(n instanceof Element&&f(n))out.push(n)
    return out
  }
  /** the first such element */
  find(test=()=>true){
    const f=typeof test==='string'?e=>test.split(' ').includes(e.name):test
    for(const n of this.walk())if(n instanceof Element&&f(n))return n
    return null
  }
  /** the nearest element around this one */
  around(test){const f=typeof test==='string'?e=>e.name===test:test;for(let p=this.parent;p;p=p.parent)if(p.name!=='#page'&&f(p))return p;return null}
  /** simple CSS selectors: tag, #id, .class, [attr], [attr=v], [attr*=v], "a b", "a > b", "a, b" */
  select(css){const m=matcher(css);return this.all(m)}
  first(css){return this.find(matcher(css))}
  get comments(){return [...this.walk()].filter(n=>n instanceof Comment)}
  strings(){
    const want=HIDDEN.has(this.name)?this.name:null
    return [...this.walk()].filter(n=>n instanceof Text&&n.hidden===want).map(n=>n.value)
  }
  text(){return this.strings().join('')}
  /** the text without the space around each piece */
  trimmed(between=''){return this.strings().map(s=>s.trim()).filter(Boolean).join(between)}
  get inner(){return this.children.join('').trim()}
  toString(){
    if(this.name==='#page')return this.children.join('')
    const a=Object.entries(this.attrs).sort(([a],[b])=>a<b?-1:1).map(([k,v])=>' '+k+'='+attribute(String(v))).join('')
    return VOID.has(this.name)?`<${this.name}${a}/>`:`<${this.name}${a}>${this.children.join('')}</${this.name}>`
  }
}

const cache=new Map()
function matcher(css){
  if(cache.has(css))return cache.get(css)
  const one=s=>{
    const tests=[]
    for(const m of s.matchAll(/^[\w-]+|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:(\*?=)([^\]]*))?\]/g)){
      if(m[1])tests.push(e=>e.attrs.id===m[1])
      else if(m[2])tests.push(e=>e.has(m[2]))
      else if(m[3])tests.push(e=>{const v=e.attrs[m[3]];return v!==undefined&&(!m[4]||(m[4]==='='?v===m[5]:v.includes(m[5])))})
      else tests.push(e=>e.name===m[0])
    }
    return e=>tests.every(t=>t(e))
  }
  const chains=css.split(',').map(c=>{
    const parts=c.trim().split(/\s+/),steps=[]
    let child=false
    for(const p of parts){if(p==='>'){child=true;continue}steps.push({test:one(p),child});child=false}
    return steps
  })
  const fits=(e,steps,i)=>{
    if(!steps[i].test(e))return false
    if(!i)return true
    for(let p=e.parent;p&&p.name!=='#page';p=p.parent){if(fits(p,steps,i-1))return true;if(steps[i].child)return false}
    return false
  }
  const f=e=>chains.some(s=>fits(e,s,s.length-1))
  cache.set(css,f);return f
}

/** HTML -> the tree */
export function parse(html){
  const page=new Element('#page'),stack=[page]
  let text='',at=0
  const top=()=>stack[stack.length-1]
  const flush=()=>{
    if(!text)return
    if(/^[ \n\t\f\r]*$/.test(text)&&!stack.some(e=>KEEP.has(e.name)))text=text.includes('\n')?'\n':' '
    let hidden=null
    for(const e of stack)if(HIDDEN.has(e.name))hidden=e.name
    const t=new Text(text,hidden);t.parent=top();top().children.push(t);text=''
  }
  const tag=/<(\/?)([a-zA-Z][^\s/>]*)((?:\s+|\/(?!>)|[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?|=)*)\s*(\/?)>|<!--([\s\S]*?)-->|<![^>]*>|<\?[^>]*>/g
  while(at<html.length){
    tag.lastIndex=at
    const m=tag.exec(html)
    if(!m){text+=decode(html.slice(at));break}
    text+=decode(html.slice(at,m.index));at=tag.lastIndex
    if(m[5]!==undefined){flush();const c=new Comment(m[5]);c.parent=top();top().children.push(c);continue}
    if(!m[2]){flush();continue}
    flush()
    const name=m[2].toLowerCase()
    if(m[1]){                                               // closes the nearest open one
      const i=stack.findLastIndex(e=>e.name===name)
      if(i>0)stack.length=i
      continue
    }
    const attrs={}
    for(const a of m[3].matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)){
      const k=a[1].toLowerCase(),v=decode(a[2]??a[3]??a[4]??'')
      attrs[k]=k==='class'||k==='rel'?v.split(/\s+/).filter(Boolean).join(' '):v
    }
    const e=new Element(name,attrs);e.parent=top();top().children.push(e)
    if(VOID.has(name)||m[4])continue
    if(RAW.has(name)){
      const end=new RegExp('</'+name+'\\s*>','gi');end.lastIndex=at
      const z=end.exec(html),stop=z?z.index:html.length,body=html.slice(at,stop)
      if(body){const t=new Text(body,name);t.parent=e;e.children.push(t)}
      at=z?end.lastIndex:html.length
      continue
    }
    stack.push(e)
  }
  flush()
  return page
}
