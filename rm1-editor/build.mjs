import {readFileSync,writeFileSync,existsSync,copyFileSync,mkdirSync,cpSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {parse} from './parse5.js'
export const run=promisify(execFile)
const read=p=>readFileSync(p,'utf8')
const text=n=>n.nodeName==='#text'?n.value:(n.childNodes||[]).map(text).join('')
const bundled='/Applications/RStudio.app/Contents/Resources/app/quarto/bin/quarto'
const quarto=existsSync(bundled)?bundled:'quarto'

// For text-only revisions, carry the published Stata transcripts through the
// isolated build. Stop if the commands differ from those in the transcript.
export function preserveStata(site,docs,{folder,pages}){
  for(const slug of pages){
    if(slug==='index')continue
    const setup=site+folder+slug+'.qmd'
    writeFileSync(setup,read(setup).replace(/^```\{stata\}\n([\s\S]+?)\n```/gm,(_,opts)=>{
      if(!opts.includes('*| echo: false'))throw Error('Unexpected Stata setup in '+slug)
      return ''
    }))
    const file=site+folder+'_'+slug+'.qmd'
    const original=read(file)
    if(!original.includes('```{stata}'))continue
    const html=read(docs+folder+slug+'.html')
    const cells=[]
    function visit(node){
      if(node.tagName==='pre'&&node.attrs.some(a=>a.name==='class'&&a.value.split(' ').includes('stata'))){
        let cell=node
        while(cell&&!cell.attrs?.some(a=>a.name==='class'&&a.value.split(' ').includes('cell')))cell=cell.parentNode
        if(!cell)throw Error('Cannot locate Stata output in '+slug)
        const {startOffset,endOffset}=cell.sourceCodeLocation
        // output printed below the commands, not among them
        const below=[]
        const collect=n=>{
          if(n.tagName==='pre'&&n!==node)below.push(text(n).replace(/\s+$/,''))
          else if(n!==node)for(const c of n.childNodes||[])collect(c)
        }
        collect(cell)
        cells.push({transcript:text(node).trim(),markup:html.slice(startOffset,endOffset),below})
      }
      for(const c of node.childNodes||[])visit(c)
    }
    visit(parse(html,{sourceCodeLocationInfo:true}))
    const updated=original.replace(/^```\{stata\}\n([\s\S]+?)\n```/gm,(_,chunk)=>{
      const commands=chunk.split('\n').filter(l=>!l.startsWith('*|')).join('\n').trim()
      const {transcript,markup,below=[]}=cells.shift()||{}
      if(!commands||!transcript||!(transcript===commands||transcript.startsWith(commands+'\n##'))||[transcript,...below].some(v=>v.includes('```')))throw Error('Stata transcript does not match '+slug)
      return ['::: {.content-visible when-format="html"}','```{=html}',markup,'```',':::','','::: {.content-visible when-format="typst"}','```stata',transcript,'```',...below.flatMap(v=>['','```',v,'```']),':::'].join('\n')
    })
    if(cells.length)throw Error('Unexpected Stata output in '+slug)
    writeFileSync(file,updated)
  }
}
export async function build(dir,slugs,spec,report=()=>{}){
  const {folder,label}=spec
  const site=dir+'/alternative_format_2027/',docs=dir+'/docs/alternative_format_2027/',out=site+'_site/'
  // Quarto indexes later modules to resolve sidebar URLs.
  cpSync(new URL('./quarto-extensions/',import.meta.url),site+'_extensions/',{recursive:true})
  preserveStata(site,docs,spec)
  const env={...process.env,HOME:dir+'/.render-home'}
  mkdirSync(env.HOME,{recursive:true})
  if(!env.R_LIBS_USER)env.R_LIBS_USER=(await run('Rscript',['-e','cat(.libPaths()[1])'])).stdout.trim()
  async function render(slug,format){
    report(format==='typst'?'Building the '+label+' PDF…':'Rendering '+slug+'…')
    try{
      const {stderr}=await run(quarto,['render',folder+slug+'.qmd','--to',format],{cwd:site,env,timeout:240000,maxBuffer:4000000})
      if(/had status [1-9]|execution halted|processing failed/i.test(stderr))throw Error(stderr)
    }catch(e){
      const log=e.stderr||e.message
      console.error(log)
      throw Error('Quarto failed on '+slug+' ('+format+'). '+(log.split('\n').find(l=>/error|not found|failed|could not/i.test(l))||'See the editor terminal.').slice(0,300))
    }
  }
  const files=[]
  let index=JSON.parse(read(docs+'search.json'))
  for(const slug of slugs){
    await render(slug,'html')
    const relative=folder+slug+'.html',html=read(out+relative)
    if(/href="[^"]+\.qmd(?:#|")/.test(html))throw Error('Unresolved Quarto links in '+slug)
    if(!html.includes('</html>')||!html.includes('id="quarto-content"')||html.includes('data-rm-edit='))throw Error('Incomplete HTML for '+slug)
    const before=read(docs+relative)
    if((html.match(/class="sidebar-item-text/g)||[]).length<(before.match(/class="sidebar-item-text/g)||[]).length)throw Error('Course navigation is incomplete.')
    for(const [,asset] of html.matchAll(/(?:src|href)="([^"#?]+)(?:[?#][^"]*)?"/g)){
      if(/^[a-z]+:|^\//i.test(asset))continue
      const path=resolve(dirname(docs+relative),asset)
      if(!path.startsWith(docs))continue
      const name=path.slice(docs.length)
      const generatedTheme=/^site_libs\/bootstrap\/bootstrap-[0-9a-f]+\.min\.css$/.test(name)
      if((name.startsWith(folder+slug+'_files/')||generatedTheme)&&existsSync(out+name)){
        mkdirSync(dirname(path),{recursive:true})
        copyFileSync(out+name,path);files.push('docs/alternative_format_2027/'+name)
      }else if(!existsSync(path)&&/\.(css|js|png|svg|woff2?)$/i.test(name))throw Error('Missing site resource '+name)
    }
    const entries=JSON.parse(read(out+'search.json')).filter(row=>row.href.split('#')[0]===relative)
    if(!entries.length)throw Error('No search entries found for '+slug)
    const at=index.findIndex(row=>row.href.split('#')[0]===relative)
    index=index.filter(row=>row.href.split('#')[0]!==relative)
    index.splice(at<0?index.length:at,0,...entries)
    copyFileSync(out+relative,docs+relative)
    files.push('docs/alternative_format_2027/'+relative)
  }
  writeFileSync(docs+'search.json',JSON.stringify(index,null,2))
  if(spec.id==='home')return [...new Set([...files,'docs/alternative_format_2027/search.json'])]
  await render('index','typst')
  const pdf=folder+'index.pdf',bytes=readFileSync(out+pdf)
  if(bytes.length<50000||bytes.subarray(0,5).toString()!=='%PDF-'||!bytes.subarray(-100).includes('%%EOF'))throw Error('The PDF did not finish rendering.')
  copyFileSync(out+pdf,docs+pdf)
  return [...new Set([...files,'docs/alternative_format_2027/search.json','docs/alternative_format_2027/'+pdf])]
}
