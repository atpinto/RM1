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
  const wrapper='site/'+folder+slug+'.qmd'
  const src=slug==='index'?wrapper:'site/'+folder+'_'+slug+'.qmd'
  const sources=Object.fromEntries([...new Set([wrapper,src])].map(f=>[f,read(join(root,f))]))
  const file='docs/site/'+folder+slug+'.html'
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
export function apply(root,draft){
  const {slug,version,changes,summary}=draft
  const {blocks,sources,html,version:current}=model(root,slug,draft.moduleId)
  if(current!==version)throw Error('Page has changed. Refresh and reapply your edits to the latest version.')
  if(typeof summary!=='string'||!summary.trim()||summary.length>100||/[\x00-\x1f]/.test(summary))throw Error('Invalid summary')
  if(!Array.isArray(changes)||!changes.length||changes.length>blocks.length)throw Error('Invalid edits')
  const seen=new Set()
  const touched=new Set()
  for(const {i,value} of changes.sort((a,b)=>b.i-a.i)){
    const b=blocks[i]
    if(!Number.isInteger(i)||!b||seen.has(i)||b.value===value)throw Error('Invalid field')
    seen.add(i)
    const result=revise(b,value,sources[b.file],html)
    sources[b.file]=result.source
    touched.add(b.file)
  }
  for(const file of touched)writeFileSync(join(root,file),sources[file])
  return [...touched]
}
