import {parseFragment,parse} from './parse5.js'
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
const binary='/Applications/RStudio.app/Contents/Resources/app/quarto/bin/tools/'+(process.arch==='arm64'?'aarch64':'x86_64')+'/pandoc'
const pandoc=existsSync(binary)?binary:'pandoc'
function render(values){
  values=values.map(v=>v.replace(/\[([^\]]+)\]\{\.underline\}/g,'RMUNDERSTART$1RMUNDEREND'))
  const output=execFileSync(pandoc,['-f','markdown-raw_html-raw_tex-raw_attribute-fenced_divs-bracketed_spans-native_spans-link_attributes-header_attributes-auto_identifiers-implicit_figures','-t','html5','--mathjax','--wrap=none'],{input:values.map(v=>'RMSTART '+v+' RMEND').join('\n\n'),encoding:'utf8'})
  const parts=Array.from(output.matchAll(/<p>RMSTART ([\s\S]*?) RMEND<\/p>/g),m=>m[1])
  if(parts.length!==values.length)throw Error('Cannot render this formatting.')
  return parts.map(v=>v.replace(/RMUNDERSTART(.+?)RMUNDEREND/g,'<u>$1</u>'))
}
function fields(file,source){
  const rows=[]
  let vector=false,code=false,comment=false,front=source.startsWith('---'),offset=0
  const lines=source.split('\n')
  for(let n=0;n<lines.length;n++){
    const s=lines[n],base=offset
    offset+=s.length+1
    function add(kind,raw,pos=s.indexOf(raw),mode='text',value=raw){
      if(!value.trim()||pos<0)return
      rows.push({file,kind,start:base+pos,end:base+pos+raw.length,value,mode,line:n+1})
    }
    if(front){
      if(n && s==='---')front=false
      const m=s.match(/^(title|subtitle): "(.+)"$/)
      if(m)add(m[1]==='title'?'Page title':'Subtitle',m[2],s.indexOf('"')+1,'quoted')
      continue
    }
    if(/^\s*```/.test(s)){code=!code;continue}
    if(code){
      const cap=s.match(/^#\| fig-cap: "(.+)"$/)
      if(cap)add('Figure caption',cap[1],s.indexOf('"')+1,'quoted',JSON.parse('"'+cap[1]+'"'))
      const sub=s.match(/^#\|   - "(.+)"$/)
      if(sub&&/^#\| fig-(?:sub)?cap:$/.test(lines.slice(0,n).reverse().find(l=>!l.startsWith('#|   - '))||''))add('Figure caption',sub[1],s.indexOf('"')+1,'quoted',JSON.parse('"'+sub[1]+'"'))
      const table=s.match(/^#\| tbl-cap: "(.+)"$/)
      if(table)add('Table caption',table[1],s.indexOf('"')+1,'quoted',JSON.parse('"'+table[1]+'"'))
      const rawCaption=s.match(/^<figcaption>([^<>]+)<\/figcaption>$/)
      if(rawCaption)add('Figure caption',rawCaption[1],12,'literal')
      const expr=s.match(/^#\| fig-cap: !expr 'sprintf\("([^"]+)"/)
      if(expr)add('Figure caption',expr[1],s.indexOf('"')+1,'computed')
      if(/^(q|why)\d+ <- c\(/.test(s))vector=true
      const isChoice=vector
      if(!s.trimEnd().endsWith(','))vector=false
      if(isChoice||(/^cat\(/.test(s)&&(s.includes('quiz_')||s.includes('**')))){
        const strings=[...s.matchAll(/"((?:[^"\\]|\\.)*)"/g)]
        for(const m of strings){
          const prefix=m[1].match(/^(?:\\n)*\*\*(?:Q|\d+)\.\*\*\s*/)?.[0]||''
          const raw=m[1].slice(prefix.length)
          if(raw.includes('%.')||!raw||/\\n/.test(raw))continue
          try{add('Quiz',raw,m.index+1+prefix.length,'quoted',JSON.parse('"'+raw+'"'))}catch{}
        }
      }
      continue
    }
    if(s.includes('<!--'))comment=true
    if(comment){if(s.includes('-->'))comment=false;continue}
    if(!s.trim()||/^(:{3}|\{\{<|<|\x60|---)/.test(s))continue
    if(s==='$$'){
      const end=lines.indexOf('$$',n+1)
      if(end>n){
        const body=lines.slice(n+1,end).join('\n')
        add('Equation',body,s.length+1,'equation')
        offset+=body.length+4;n=end
      }
      continue
    }
    const tableCaption=s.match(/^: (.+) \{#tbl-[\w-]+\}$/)
    if(tableCaption){add('Table caption',tableCaption[1],2);continue}
    const fig=s.match(/^!\[(.+?)\]\(/)
    if(fig){add('Figure caption',fig[1],2);continue}
    if(s.startsWith('|')){
      for(const cell of s.matchAll(/\|([^|]+)/g)){
        const v=cell[1].trim()
        if(v&&!/^[-:☐]+$/.test(v))add('Table cell',v,cell.index+1+cell[1].indexOf(v))
      }
      continue
    }
    const head=s.match(/^#+\s+(.+?)(?:\s+\{[^}]+\})?$/)
    if(head){add('Heading',head[1]);continue}
    const list=s.match(/^\s*(?:[-*]|\d+\.|[a-z]\))\s+(.+)$/)
    if(list){add('List item',list[1]);continue}
    if(!s.includes('{{<'))add('Paragraph',s.trim())
  }
  return rows
}
const attr=(n,k)=>n.attrs?.find(a=>a.name===k)?.value||''
const cls=(n,k)=>attr(n,'class').split(/\s+/).includes(k)
const text=n=>n.nodeName==='#text'?n.value:(n.childNodes||[]).map(text).join('')
const norm=v=>v.replace(/[\s\u00a0]+/g,' ').replace(/[’‘]/g,"'").replace(/[“”]/g,'"').trim()
function nodes(html){
  const items=[]
  function walk(el,within=false,margin=false){
    within ||= el.tagName==='main'
    margin ||= cls(el,'column-margin')||cls(el,'reading')||cls(el,'notation')
    if(['pre','script','style','nav','code'].includes(el.tagName))return
    const tag=el.tagName,loc=el.sourceCodeLocation
    if(within && loc?.endTag && (/^(p|li|td|th|h[1-6]|figcaption)$/.test(tag)||cls(el,'rm1-why')||(tag==='span'&&cls(el.parentNode,'rm1-quiz-opt')))){
      let start=loc.startTag.endOffset,end=loc.endTag.startOffset
      let body=html.slice(start,end)
      const numeric=body.indexOf('<span class="rm1-quiz rm1-num">')
      if(numeric>=0){end=start+numeric;body=body.slice(0,numeric)}
      if(!/<(?:img|input|div|ul|ol|p|script|iframe)\b/.test(body)){
        const prefix=body.match(/^\s*(?:\([a-z]\)\s*|(?:Figure|Table)(?:&nbsp;|\s)+\d+:\s*|<strong>(?:Q\.|\d+\.|Not quite\.|Correct\.)<\/strong>\s*)?/)?.[0]||''
        start+=prefix.length
        end-=body.match(/\s*$/)[0].length
        const value=text(parseFragment(html.slice(start,end)))
        items.push({at:loc.startTag.endOffset-1,start,end,tag,margin,value,anchor:attr(el.parentNode,'id'),quiz:cls(el,'rm1-why')||tag==='span'||prefix.includes('<strong>')})
      }
    }
    for(const c of el.childNodes||[])walk(c,within,margin)
  }
  walk(parse(html,{sourceCodeLocationInfo:true}))
  return items
}
function rendered(value,block){
  if(block.mode==='equation')return '<span class="math display">\\[\n'+value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'\n\\]</span>'
  return render([value])[0]
}
export function identify(sources,html){
  const rows=Object.entries(sources).flatMap(([file,s])=>fields(file,s))
  const available=nodes(html),result=[]
  for(const b of rows){
    if(b.mode!=='text')continue
    b.tokens=[]
    // [**log-odds**]{.cl}: the coloured words of site2 stay as they are
    b.value=b.value.replace(/`r [^`]+`|@fig-[\w-]+|\[[^\]\n]+\]\{\.c\w\d?\}/g,source=>{
      b.tokens.push({source})
      return 'RMLOCK'+b.tokens.length+'X'
    })
  }
  const fragments=render(rows.map(b=>b.mode==='equation'?'equation':b.value))
  for(const [idx,b] of rows.entries()){
    let expected=norm(text(parseFragment(b.mode==='equation'?rendered(b.value,b):fragments[idx])))
    if(b.mode==="literal")expected=norm(b.value)
    const possible=available.filter(v=>{
      if(v.used)return false
      if(b.kind.endsWith('caption')&&v.tag!=='figcaption')return false
      if(b.kind==='Table cell'&&!['th','td'].includes(v.tag))return false
      if(b.kind==='Quiz'&&!v.quiz)return false
      if(b.kind==='Heading'&&!/^h/.test(v.tag))return false
      if(b.tokens?.length){
        const pattern=expected.split(/RMLOCK\d+X/).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('(.+?)')
        const parts=norm(v.value).match(new RegExp('^'+pattern+'$'))
        if(!parts)return false
        const inner=html.slice(v.start,v.end)
        const tokens=b.tokens.map(({source},i)=>{
          const visible=parts[i+1]
          let markup=visible
          if(source.startsWith('@fig-'))markup=inner.match(new RegExp('<a href="#'+source.slice(1)+'" class="quarto-xref">[^<]+</a>'))?.[0]
          else if(source.startsWith('`r dataset('))markup=inner.match(/<button type="button" class="ds-chip"[^>]*>.*?<\/button>/)?.[0]
          else if(source.startsWith('[')){if(visible!==source.replace(/^\[|\]\{.*$|\*/g,''))return null}
          else if(!/^[−+\d.,%-]+$/.test(visible))return null
          if(!markup)return null
          return {source,markup,visible}
        })
        if(tokens.some(t=>!t))return false
        v.tokens=tokens
        return true
      }
      if(b.mode==='computed'){
        const [left,right]=expected.split('%.2f')
        return right && norm(v.value).startsWith(left)&&norm(v.value).endsWith(right)
      }
      return norm(v.value)===expected
    })
    const match=possible[0]
    if(!match)continue
    if(match.tokens){
      b.tokens=match.tokens
      b.value=b.value.replace(/RMLOCK(\d+)X/g,(_,n)=>'⟦'+n+': '+b.tokens[n-1].visible+'⟧')
    }
    match.used=true
    if(b.mode==='computed')b.number=match.value.match(/-?\d+\.\d{2}(?= mmHg)/)?.[0]
    if(match.margin&&b.kind==='Paragraph')b.kind='Margin note'
    result.push({...b,node:match,i:result.length})
  }
  return result
}
export function mark(html,blocks){
  for(const b of [...blocks].sort((a,b)=>b.node.at-a.node.at))
    html=html.slice(0,b.node.at)+' data-rm-edit="'+b.i+'"'+html.slice(b.node.at)
  return html
}
export function revise(b,value,source,html){
  const code=s=>s.match(/\x60[^\x60\n]+\x60/g)||[]
  if(typeof value!=='string'||JSON.stringify(code(value))!==JSON.stringify(code(b.value))||value.replace(/\x60[^\x60\n]+\x60/g,'').includes('\x60'))throw Error('Keep existing inline code unchanged.')

  if(typeof value!=='string'||/RM(LOCK|UNDER|START|END)/.test(value)||!value.trim()||value.trim()!==value||value.length>5000||/[\x00-\x09\x0b-\x1f]/.test(value)||/\{\{<|<\/?[a-zA-Z!]|!\[|\{[.#=]|\\(?:href|url|html|include|input|write|def|newcommand)/i.test(value.replaceAll('{.underline}','')))throw Error('Use plain text, Markdown emphasis, links or LaTeX. Keep code and HTML out of the text.')
  if(b.mode!=='equation'&&(/\n|^(?:#{1,6}\s|:::|---|\d+\.\s|[-+*]\s)/.test(value)||(value.match(/\$/g)||[]).length%2))throw Error('Use one paragraph and pair the dollar signs around each equation.')
  if(b.mode==='equation'&&/\$|\n\s*\n/.test(value))throw Error('Enter only the LaTeX inside the display equation.')
  if(b.kind==='Table cell'&&value.includes('|'))throw Error('Keep table separators outside the cell.')
  if(b.mode==='literal'&&/[<>]|\*|\]\(/.test(value))throw Error('Use plain text and inline equations in this diagram caption.')
  let raw=value,display=value
  if(b.tokens?.length){
    for(const [i,t] of b.tokens.entries()){
      const token='⟦'+(i+1)+': '+t.visible+'⟧'
      if(value.split(token).length!==2)throw Error('Keep each calculated value or reference in brackets unchanged.')
      raw=raw.replace(token,()=>t.source)
      display=display.replace(token,'RMLOCK'+(i+1)+'X')
    }
  }
  if(b.mode==='quoted')raw=JSON.stringify(value).slice(1,-1)
  if(b.mode==='computed'){
    if(!b.number||value.split('%.2f').length!==2||/[%'"\\]/.test(value.replace('%.2f','')))throw Error('Keep the calculated value %.2f unchanged and avoid quotes or extra percent signs.')
    display=value.replace('%.2f',b.number)
  }
  if(b.kind==='Heading'&&b.node.anchor&&/^[a-zA-Z][\w.-]*$/.test(b.node.anchor)){
    const tail=source.slice(b.end).split('\n')[0]
    if(!tail.includes('{'))raw+=' {#'+b.node.anchor+'}'
    else if(!tail.includes('#')){
      source=source.slice(0,b.end)+source.slice(b.end).replace('{','{#'+b.node.anchor+' ')
    }
  }
  const fragment=rendered(display,b)
  function check(n){
    if(n.tagName&&!/^(strong|em|sup|sub|del|span|a|u|s|br|code)$/.test(n.tagName))throw Error('Unsupported formatting.')
    if(n.tagName==='a'&&!/^(https?:\/\/|mailto:|#|[\w./-]+\.(?:qmd|html|pdf)(?:#|$))/i.test(attr(n,'href')))throw Error('Use a web address, email or course link.')
    for(const child of n.childNodes||[])check(child)
  }
  check(parseFragment(fragment))
  let replacement=fragment.replace(/href="([^"]+)\.qmd(?=[#"])/g,'href="$1.html')
  if(b.tokens?.length){
    if(/<[^>]*RMLOCK/.test(replacement))throw Error('Keep calculated values out of link addresses.')
    replacement=replacement.replace(/RMLOCK(\d+)X/g,(_,n)=>b.tokens[n-1].markup)
  }
  const visible=text(parseFragment(replacement))
  let updated=html.slice(0,b.node.start)+replacement+html.slice(b.node.end)
  if(b.kind==='Figure caption'){
    const start=updated.lastIndexOf('<figure',b.node.at)
    if(start>=0){
      const title=visible.replace(/\\[()]/g,'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
      const head=updated.slice(start,b.node.at).replace(/(title="Figure(?:&nbsp;|\s)+\d+: )[^"]*"/,(_,prefix)=>prefix+title+'"')
      updated=updated.slice(0,start)+head+updated.slice(b.node.at)
    }
  }
  return {source:source.slice(0,b.start)+raw+source.slice(b.end),html:updated,fragment:replacement,visible}
}
