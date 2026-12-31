import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {identify,mark,revise} from './fields.mjs'
import {select} from './course.mjs'
const read=p=>readFileSync(p,'utf8')
const hash=s=>createHash('sha256').update(s).digest('hex')
export const strip=html=>html.replace(/<!-- RM1 editor -->[\s\S]*?<!-- end RM1 editor -->\n?/g,'').replace(/ data-rm-edit="\d+"/g,'')
export function model(root,slug,id){
  const {pages,folder}=select(root,id)
  if(!pages.includes(slug))throw Error('Unsupported page')
  const wrapper='alternative_format_2027/'+folder+slug+'.qmd'
  const src=slug==='index'?wrapper:'alternative_format_2027/'+folder+'_'+slug+'.qmd'
  const sources=Object.fromEntries([...new Set([wrapper,src])].map(f=>[f,read(join(root,f))]))
  const file='docs/alternative_format_2027/'+folder+slug+'.html'
  const html=strip(read(join(root,file)))
  const blocks=identify(sources,html)
  const version=hash(JSON.stringify([slug,sources,blocks.map(b=>[b.file,b.start,b.value])]))
  return {wrapper,src,sources,html,file,blocks,version}
}
export function install(root,slug,id){
  const {label,id:moduleId}=select(root,id)
  const {src,html,file,blocks,version}=model(root,slug,id)
  if(!blocks.length)throw Error('No editable fields for '+slug)
  const data=JSON.stringify({src,version,slug,moduleId,label,blocks:blocks.map(({i,kind,value,mode})=>({i,kind,value,mode}))}).replaceAll('<','\\u003c')
  const assets='<!-- RM1 editor --><script id="rm1-data" type="application/json">'+data+'</script><script src="'+(moduleId==='home'?'':'../../')+'rm1-editor/editor.js" defer></script><!-- end RM1 editor -->\n'
  writeFileSync(join(root,file),mark(html,blocks).replace('</body>',()=>assets+'</body>'))
  return blocks.length
}
// A layout-only change (for example a new banner) can move every byte
// offset without changing the ordered fields shown by the published editor.
// Only trust a matching snapshot from this checkout, never a client-supplied map.
function sameSnapshot(root,page,draft){
  const data=read(join(root,page.file)).match(/<script id="rm1-data" type="application\/json">([\s\S]*?)<\/script>/)?.[1]
  if(!data)return false
  const saved=JSON.parse(data)
  return saved.version===draft.version && saved.slug===draft.slug &&
    saved.src===page.src && saved.blocks.length===page.blocks.length &&
    page.blocks.every(({i,kind,value,mode},index)=>{
      const old=saved.blocks[index]
      return old.i===i && old.kind===kind && old.mode===mode && old.value===value
    })
}
export function parts(value){
  if(typeof value!=='string'||value.length>5000)throw Error('Invalid draft text')
  return value.split(/\n[ \t]*\n(?:[ \t]*\n)*/).map(p=>p.trim())
}
export function apply(root,draft){
  const {slug,version,changes,summary}=draft
  const page=model(root,slug,draft.moduleId)
  const {blocks,sources,html,version:current}=page
  if(current!==version&&!sameSnapshot(root,page,draft))throw Error('Page has changed. Refresh and reapply your edits to the latest version.')
  if(typeof summary!=='string'||!summary.trim()||summary.length>100||/[\x00-\x1f]/.test(summary))throw Error('Invalid summary')
  if(!Array.isArray(changes)||!changes.length||changes.length>blocks.length)throw Error('Invalid edits')
  const seen=new Set()
  const touched=new Set()
  for(const {i,value} of changes.sort((a,b)=>b.i-a.i)){
    const b=blocks[i]
    if(!Number.isInteger(i)||!b||seen.has(i)||b.value===value)throw Error('Invalid field')
    seen.add(i)
    const paragraphs=parts(value)
    if(paragraphs.length===1){
      sources[b.file]=revise(b,value,sources[b.file],html).source
    }else{
      if(b.kind!=='Paragraph'||b.mode!=='text'||b.tokens?.length||b.value.includes('\x60'))
        throw Error('Only ordinary paragraphs can be split. Keep code, references and other fields together.')
      const source=sources[b.file]
      for(const section of paragraphs)revise(b,section,source,html)
      sources[b.file]=source.slice(0,b.start)+paragraphs.join('\n\n')+source.slice(b.end)
    }
    touched.add(b.file)
  }
  for(const file of touched)writeFileSync(join(root,file),sources[file])
  return [...touched]
}
