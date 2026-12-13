import {readFileSync,writeFileSync,existsSync,copyFileSync,mkdirSync,cpSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {parseFragment} from 'parse5'
export const run=promisify(execFile)
export const folder='modules/01-simple-linear-regression/'
export const pages=['index','what-is-regression','regression-model','least-squares','reading-output','exercises']
const read=p=>readFileSync(p,'utf8')
const text=n=>n.nodeName==='#text'?n.value:(n.childNodes||[]).map(text).join('')
const bundled='/Applications/RStudio.app/Contents/Resources/app/quarto/bin/quarto'
const quarto=existsSync(bundled)?bundled:'quarto'

// For text-only revisions, carry the published Stata transcripts through the
// isolated build. Stop if the commands differ from those in the transcript.
function preserveStata(site,docs){
  for(const slug of ['regression-model','reading-output']){
    const file=site+folder+'_'+slug+'.qmd'
    const original=read(file),html=read(docs+folder+slug+'.html')
    const snippet=html.match(/<pre class="sourceCode stata[^"]*"><code[^>]*>([\s\S]*?)<\/code><\/pre>/)?.[1]
    if(!snippet)throw Error('No Stata transcript available for '+slug)
    const transcript=text(parseFragment(snippet)).trim()
    const chunk=original.match(/```\{stata\}\n([\s\S]+?)\n```/)
    const commands=chunk?.[1].split('\n').filter(l=>!l.startsWith('*|')).join('\n').trim()
    if(!commands||!transcript.startsWith(commands+'\n##')||transcript.includes('```'))throw Error('Stata commands changed. Rebuild the Stata results before publishing.')
    const start=html.lastIndexOf('<div class="cell"',html.indexOf(snippet))
    const end=html.indexOf('</details>\n</div>',html.indexOf(snippet))
    if(start<0||end<0)throw Error('Cannot preserve the Stata output for '+slug)
    const cell=html.slice(start,end+'</details>\n</div>'.length)
    const replacement=['::: {.content-visible when-format="html"}','```{=html}',cell,'```',':::','','::: {.content-visible when-format="typst"}','```stata',transcript,'```',':::'].join('\n')
    writeFileSync(file,original.replace(chunk[0],()=>replacement))
  }
  const setup=site+folder+'reading-output.qmd'
  writeFileSync(setup,read(setup).replace(/```\{stata\}\n[\s\S]+?\n```/,''))
}
export async function build(dir,slugs,report=()=>{}){
  const site=dir+'/site/',docs=dir+'/docs/site/',out=site+'_site/'
  // Quarto indexes later modules to resolve sidebar URLs.
  cpSync(new URL('./quarto-extensions/',import.meta.url),site+'_extensions/',{recursive:true})
  preserveStata(site,docs)
  const env={...process.env,HOME:dir+'/.render-home'}
  mkdirSync(env.HOME,{recursive:true})
  if(!env.R_LIBS_USER)env.R_LIBS_USER=(await run('Rscript',['-e','cat(.libPaths()[1])'])).stdout.trim()
  async function render(slug,format){
    report(format==='typst'?'Building the Module 1 PDF…':'Rendering '+slug+'…')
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
        copyFileSync(out+name,path);files.push('docs/site/'+name)
      }else if(!existsSync(path)&&/\.(css|js|png|svg|woff2?)$/i.test(name))throw Error('Missing site resource '+name)
    }
    const entries=JSON.parse(read(out+'search.json')).filter(row=>row.href.split('#')[0]===relative)
    if(!entries.length)throw Error('No search entries found for '+slug)
    const at=index.findIndex(row=>row.href.split('#')[0]===relative)
    index=index.filter(row=>row.href.split('#')[0]!==relative)
    index.splice(at<0?index.length:at,0,...entries)
    copyFileSync(out+relative,docs+relative)
    files.push('docs/site/'+relative)
  }
  await render('index','typst')
  const pdf=folder+'index.pdf',bytes=readFileSync(out+pdf)
  if(bytes.length<50000||bytes.subarray(0,5).toString()!=='%PDF-'||!bytes.subarray(-100).includes('%%EOF'))throw Error('The PDF did not finish rendering.')
  copyFileSync(out+pdf,docs+pdf)
  writeFileSync(docs+'search.json',JSON.stringify(index,null,2))
  return [...new Set([...files,'docs/site/search.json','docs/site/'+pdf])]
}
