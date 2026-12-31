// The lecturer editor for the main site (its folder used to be called site2).
//
//   node rm1-editor/site2.mjs mark RAW OUT   called by _design/redesign.js: finds the
//                                            editable passages in the pages Quarto made (RAW),
//                                            and writes marked copies and field lists to OUT
//   RM1_DRAFT='{...}' node rm1-editor/site2.mjs   applies one draft and rebuilds its page
//                                            and PDF (called by .github/workflows/site2-editor.yml)
//
// Each published page carries the position of its passages in the .qmd files and a
// fingerprint of those files, so a draft is applied only to the source it was written for.
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,cpSync,copyFileSync,mkdtempSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join,dirname,relative} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {identify,revise} from './fields.mjs'
import {parts} from './model.mjs'
const read=p=>readFileSync(p,'utf8')
const hash=s=>createHash('sha256').update(s).digest('hex')
const HOME='home'

function sourcesOf(root,id,slug){
  const folder=id===HOME?'':'modules/'+id+'/'
  const wrapper=folder+slug+'.qmd',src=slug==='index'?wrapper:folder+'_'+slug+'.qmd'
  if(!existsSync(join(root,src)))return null
  return {src,files:Object.fromEntries([...new Set([wrapper,src])].map(f=>[f,read(join(root,f))]))}
}
const fingerprint=files=>hash(JSON.stringify(Object.entries(files)))

// ---- mark ------------------------------------------------------------------
export function mark(root,raw,out){
  const pages=existsSync(join(raw,'index.html'))?[[HOME,'index','index.html']]:[]
  for(const id of existsSync(join(raw,'modules'))?readdirSync(join(raw,'modules')).sort():[])
    for(const f of readdirSync(join(raw,'modules',id)).filter(f=>/^[a-z0-9-]+\.html$/.test(f)&&f!=='solutions.html'))
      pages.push([id,f.slice(0,-5),'modules/'+id+'/'+f])
  let n=0
  for(const [id,slug,file] of pages){
    const s=sourcesOf(root,id,slug),html=read(join(raw,file))
    if(!s||!html.includes('id="quarto-document-content"'))continue
    const blocks=identify(s.files,html)
    let marked=html
    for(const b of [...blocks].sort((a,b)=>b.node.start-a.node.start))
      marked=marked.slice(0,b.node.start)+'<span data-rm-edit="'+b.i+'">'+marked.slice(b.node.start,b.node.end)+'</span>'+marked.slice(b.node.end)
    const data={src:s.src,slug,moduleId:id,label:id===HOME?'Course home':id.startsWith('extra')?'Matrix algebra':'Module '+Number(id.slice(0,2)),
      version:fingerprint(s.files),
      blocks:blocks.map(b=>({i:b.i,kind:b.kind,value:b.value,mode:b.mode,file:b.file,start:b.start,end:b.end,
        ...(b.tokens?.length?{tokens:b.tokens.map(({source,visible})=>({source,visible}))}:{}),...(b.number?{number:b.number}:{}),...(b.kind==='Heading'&&b.node.anchor?{anchor:b.node.anchor}:{})}))}
    mkdirSync(dirname(join(out,file)),{recursive:true})
    writeFileSync(join(out,file),marked)
    writeFileSync(join(out,file.replace(/html$/,'json')),JSON.stringify(data))
    n+=blocks.length
  }
  return [pages.length,n]
}

// ---- publish ---------------------------------------------------------------
export const pageData=html=>JSON.parse(html.match(/<script id="rm1-data" type="application\/json">([\s\S]*?)<\/script>/)?.[1]||'null')
export function apply(root,draft){
  const {moduleId:id,slug,version,summary,changes}=draft
  if(draft.site!=='site2')throw Error('These edits are not for this site.')
  if(id!==HOME&&!/^(?:0[1-9]|1[0-2]|extra)-[a-z-]+$/.test(id)||!/^[a-z0-9-]+$/.test(slug)||id===HOME&&slug!=='index')throw Error('Unsupported page')
  const page='docs/'+(id===HOME?'':'modules/'+id+'/')+slug+'.html'
  const s=existsSync(join(root,page))&&sourcesOf(root,id,slug),data=s&&pageData(read(join(root,page)))
  if(!data)throw Error('Unsupported page')
  if(data.version!==version||fingerprint(s.files)!==version)throw Error('Page has changed. Refresh and reapply your edits to the latest version.')
  if(typeof summary!=='string'||!summary.trim()||summary.length>100||/[\x00-\x1f]/.test(summary))throw Error('Invalid summary')
  if(!Array.isArray(changes)||!changes.length||changes.length>data.blocks.length)throw Error('Invalid edits')
  const seen=new Set(),touched=new Set(),sources=s.files
  // from the end of each file, so that the positions of the earlier passages stay right
  const order=changes.map(c=>({...c,b:data.blocks[c.i]}))
  for(const {i,b,value} of order){
    if(!Number.isInteger(i)||!b||seen.has(i)||b.value===value)throw Error('Invalid field')
    if(!(b.file in sources))throw Error('Invalid field')
    seen.add(i)
  }
  for(const {b,value} of order.sort((a,c)=>c.b.start-a.b.start)){
    const block={...b,tokens:b.tokens?.map(t=>({...t,markup:t.visible})),node:{at:0,start:0,end:0,anchor:b.anchor||''}}
    const paragraphs=parts(value),source=sources[b.file]
    if(paragraphs.length===1)sources[b.file]=revise(block,value,source,'').source
    else{
      if(b.kind!=='Paragraph'||b.mode!=='text'||b.tokens?.length||b.value.includes('\x60'))
        throw Error('Only ordinary paragraphs can be split. Keep code, references and other fields together.')
      for(const p of paragraphs)revise(block,p,source,'')
      sources[b.file]=source.slice(0,b.start)+paragraphs.join('\n\n')+source.slice(b.end)
    }
    touched.add(b.file)
  }
  for(const f of touched)writeFileSync(join(root,f),sources[f])
  return {files:[...touched],page,data}
}
function run(cmd,args,cwd){
  const r=spawnSync(cmd,args,{cwd,encoding:'utf8',maxBuffer:5e7,env:{...process.env,RM1_DRAFT:''}})
  if(r.status!==0){console.error((r.stdout||'').slice(-3000)+(r.stderr||'').slice(-5000));throw Error(cmd+' '+args.join(' ')+' failed. See the log above.')}
}
const output=html=>[...html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map(m=>m[1].replace(/<[^>]+>/g,'')).join('\n')
export function publish(root,draft){
  const temp=mkdtempSync(join(tmpdir(),'rm1-site2-'))
  try{
    // everything but the build folders and the other two versions of the course
    const skip=/^((docs\/)?(material_2026|alternative_format_2027)|_site|_freeze|\.quarto|\.git|Data)(\/|$)/
    for(const n of readdirSync(root).filter(n=>!skip.test(n)))cpSync(join(root,n),join(temp,n),{recursive:true,filter:p=>!skip.test(relative(root,p))})
    const {files,page,data}=apply(temp,draft)
    const home=data.moduleId===HOME,folder=home?'':'modules/'+data.moduleId+'/'
    const before=read(join(root,page)),published=JSON.parse(read(join(root,'docs/search.json')))
    console.log('Rendering '+(home?'the home page':data.label)+'…')
    // the home page is always needed (its footer goes on every page); then the whole module
    run('quarto',['render','index.qmd','--no-clean'],temp)
    if(!home)run('quarto',['render',folder.slice(0,-1),'--no-clean'],temp)
    const after=read(join(temp,page)),now=pageData(after)
    if(!now)throw Error('The editor could not be attached to the new page.')
    // the text edits must be there, and nothing else may have changed
    for(const {i,value} of draft.changes)for(const p of parts(value))
      if(!now.blocks.some(b=>b.kind===data.blocks[i].kind&&b.value===p))throw Error('An edited field is missing after rendering. Review the Markdown.')
    if(output(before)!==output(after))throw Error('The R or Stata output on this page came out different from the published page, so nothing was published. Render the site on your computer instead.')
    const rows=JSON.parse(read(join(temp,'_site/search.json'))),mine=r=>r.href.split('#')[0]===folder+data.slug+'.html'
    const entries=rows.filter(mine),at=published.findIndex(mine),index=published.filter(r=>!mine(r))
    if(entries.length)index.splice(at<0?index.length:at,0,...entries)
    writeFileSync(join(root,'docs/search.json'),JSON.stringify(entries.length?index:published,null,2))
    const result=[...files,page,...(home?[]:['docs/'+folder+'index.pdf'])]
    if(!home){
      const pdf=readFileSync(join(temp,result.at(-1)))
      if(pdf.length<50000||pdf.subarray(0,5).toString()!=='%PDF-')throw Error('The PDF did not finish rendering.')
    }
    for(const f of result)copyFileSync(join(temp,f),join(root,f))
    return result
  }finally{rmSync(temp,{recursive:true,force:true})}
}
if(process.argv[1]?.endsWith('site2.mjs')){
  if(process.argv[2]==='mark'){
    const [pages,n]=mark(process.cwd(),process.argv[3],process.argv[4])
    console.log('  lecturer editor: '+n+' editable passages on '+pages+' pages')
  }else{
    const draft=JSON.parse(process.env.RM1_DRAFT||'null')
    if(!draft)throw Error('No edits given')
    for(const f of publish(process.cwd(),draft))console.log('  '+f)
  }
}
