// Lays out the pages that Quarto has rendered in the full-width design.
//
// Quarto runs this by itself after `quarto render` (post-render in _quarto.yml), with the
// JavaScript engine it comes with, so there is nothing to install. To run it alone:
//
//     quarto run _design/redesign.js            what has changed
//     quarto run _design/redesign.js --all      every page
//
// It reads the pages in _site/ and writes the finished site to ../docs/site2/. After a
// render of one page it redoes only the module that page belongs to.
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,rmdirSync,statSync,utimesSync,writeFileSync} from 'node:fs'
import {delimiter,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import process from 'node:process'
import {decode,escAll,parse} from './html.js'
import {Module} from './blocks.js'
import {layout} from './layout.js'

const HERE=dirname(fileURLToPath(import.meta.url)),PROJECT=dirname(HERE)
const RAW=join(PROJECT,'_site'),OUT=join(PROJECT,'..','docs','site2')
const SOURCE='https://github.com/atpinto/RM1/'
const KATEX='https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/'
const read=f=>readFileSync(f,'utf8')
const write=(f,text)=>{mkdirSync(dirname(f),{recursive:true});writeFileSync(f,text)}
const changed=f=>statSync(f).mtimeMs
/** every file under a folder, as paths with / from that folder */
const files=(dir,at='')=>readdirSync(join(dir,at),{withFileTypes:true}).flatMap(e=>{const p=at?at+'/'+e.name:e.name;return e.isDirectory()?files(dir,p):[p]})
/** JSON with a space after , and : */
const json=v=>Array.isArray(v)?'['+v.map(json).join(', ')+']':v&&typeof v==='object'?'{'+Object.entries(v).map(([k,x])=>JSON.stringify(k)+': '+json(x)).join(', ')+'}':JSON.stringify(v)

// ---- the lecturer editor (see rm1-editor/README.md) ------------------------------------
// rm1-editor/site2.mjs tags the passages that can be edited; the tags go through the layout
// with the text. Without the rm1-editor folder the pages are built without the editor.
let marked=null
async function markPassages(){
  const tool=new URL('../../rm1-editor/site2.mjs',import.meta.url)
  if(!existsSync(tool)){console.log('  No rm1-editor folder, so no lecturer editor on the pages.');return}
  const bin=process.env.QUARTO_BIN_PATH                      // Quarto comes with pandoc
  if(bin){
    const tools=join(bin,'tools'),dirs=existsSync(tools)?[tools,...readdirSync(tools,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>join(tools,e.name))]:[]
    process.env.PATH=[process.env.PATH||'',...dirs].join(delimiter)
  }
  const {mark}=await import(tool.href),out=mkdtempSync(join(tmpdir(),'rm1-marked-'))
  const [pages,n]=mark(join(PROJECT,'..'),RAW,out)
  console.log(`  lecturer editor: ${n} passages on ${pages} pages`)
  marked=out
}
/** a page as Quarto made it, with the editor's tags if there are any */
function rawPage(rel){const f=marked&&join(marked,rel);return read(f&&existsSync(f)?f:join(RAW,rel))}
/** keeps the passages that are on the finished page and adds the editor's data */
function attachEditor(page,rel,root){
  const f=marked&&join(marked,rel.replace(/html$/,'json'))
  if(!f||!existsSync(f))return page.replace(/<span data-rm-edit="\d+">/g,'<span>')
  const data=JSON.parse(read(f)),tag=/data-rm-edit="(\d+)"/g
  const shown=[...new Set([...page.matchAll(tag)].map(m=>Number(m[1])))].sort((a,b)=>a-b)   // in the order of the source
  const place=new Map(shown.map((i,k)=>[i,k]))
  data.blocks=shown.map((i,k)=>({...data.blocks[i],i:k}))
  page=page.replace(tag,(_,i)=>`data-rm-edit="${place.get(Number(i))}"`)
    .replace('</footer>',' <a class="rm1-lecturer" href="#edit">Lecturer editor</a></footer>')
  const at=page.lastIndexOf('</body>')
  return page.slice(0,at)+'<script id="rm1-data" type="application/json">'+json(data).replaceAll('<','\\u003c')+`</script><script src="${root}editor/editor.js"></script>\n`+page.slice(at)
}

// ---- the site's structure, from the sidebar in _quarto.yml -----------------------------
const SHORT=JSON.parse(read(join(HERE,'short-names.json')))
const MODULES=(()=>{
  const y=read(join(PROJECT,'_quarto.yml'))
  return [...y.matchAll(/- section: "([^"]+)"\s+href: modules\/([\w-]+)\/index\.qmd/g)].map(([,title,dir])=>{
    const n=title.match(/^(\d+)\.\s*/)
    const pages=[...y.matchAll(new RegExp(`text: "([\\d.]+?)\\.? ([^"]+)"\\s+href: modules/${dir}/([\\w-]+)\\.qmd`,'g'))].map(([,no,title,page])=>({no,title,page}))
    return {dir,n:n?Number(n[1]):0,name:n?title.slice(n[0].length):title,pages}
  })
})()

// ---- in-browser R exercises, from the {webr} cells of the .qmd files -------------------
function exercises(folder){
  const ex=new Map(),setups=[]
  const get=k=>{if(!ex.has(k))ex.set(k,{code:'',check:'',sol:'',note:'',hint:''});return ex.get(k)}
  for(const f of readdirSync(folder).filter(f=>/^_.*\.qmd$/.test(f)).sort()){
    const q=read(join(folder,f))
    for(const [,cell] of q.matchAll(/```\{webr\}\n([\s\S]*?)```/g)){
      const o=Object.fromEntries([...cell.matchAll(/#\|\s*([\w-]+):\s*(.*)/g)].map(m=>[m[1],m[2]])),body=cell.replace(/^#\|.*\n/gm,'').trimEnd()
      if(o.setup==='true')setups.push([o.exercise?o.exercise.replace(/^[[\]]+|[[\]]+$/g,'').split(',').map(x=>x.trim()):null,body])
      else if(o.exercise!==undefined)get(o.exercise)[o.check==='true'?'check':'code']=body
    }
    for(const [,kind,k,body] of q.matchAll(/::: \{\.(solution|hint) exercise="([\w-]+)"\}\n([\s\S]*?)\n:::/g)){
      const e=get(k)
      if(kind==='hint')e.hint=body.trim()
      else{
        e.sol=[...body.matchAll(/```\w*\s*\n([\s\S]*?)```/g)].map(m=>m[1]).join('\n').trimEnd()||body.trim()
        e.note=body.includes('```')?body.replace(/```\w*\s*\n[\s\S]*?```/g,'').trim():''
      }
    }
  }
  const page=join(folder,'exercises.qmd'),m=existsSync(page)&&read(page).match(/^webr:\s*\n\s+packages:\s*\[([^\]]*)\]/m)
  const packages=m?m[1].split(',').map(p=>p.replace(/^[ '"]+|[ '"]+$/g,'')).filter(Boolean):[]
  const setup=k=>setups.filter(([g])=>!g||g.includes(k)).map(([,b])=>b).join('\n')
  return {ex,setup,packages,live:setups.filter(([g])=>!g).map(([,b])=>b).join('\n')}
}

// ---- pieces of the page ----------------------------------------------------------------
function drawer(root,here){
  const li=m=>`<li><a href="${root}modules/${m.dir}/index.html"${m.dir===here?' class="on"':''}><b>${m.n||''}</b><span>${m.name}</span></a></li>`
  return '<dialog class="draw" id="dlg" aria-label="All modules"><header><strong>Regression Modelling for Biostatistics 1</strong><button id="shut">Close</button></header>'
    +'<div class="find"><label for="find">Search the notes</label><input type="search" id="find" autocomplete="off"><div id="found" aria-live="polite"></div></div>'
    +`<ol id="mods"><li><a href="${root}index.html"${here?'':' class="on"'}><b></b><span>Unit home</span></a></li>${MODULES.filter(m=>m.n).map(li).join('')}<li class="more"><strong>Extra material</strong></li>${MODULES.filter(m=>!m.n).map(li).join('')}</ol></dialog>`
}
/** a finished page: bar, drawer, content, footer and only the scripts this page uses */
function shell({title,main,root,module:m,page='',nav='',css=[],data,foot}){
  const widgets=['data-w=','id="hero"','class="weeks'].some(x=>main.includes(x)),d=root+'design/'
  const js=['lib.js',...(widgets?['data.js','data2.js','widgets9.js','widgets2.js']:[]),...(main.includes('class="ex')?['rlive.js']:[]),'app.js']
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${escAll(decode(title.replace(/<[^>]+>/g,'')))}</title>
<meta name="generator" content="Quarto, RM1 design">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="${root}images/favicon.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono&family=IBM+Plex+Sans:wght@400;500;600&family=Spectral:wght@500;600&display=swap">
<link rel="stylesheet" href="${KATEX}katex.min.css">${[...css].sort().map(x=>`<link rel="stylesheet" href="${x}">`).join('')}<link rel="stylesheet" href="${d}style.css"></head>
<body data-root="${root}" data-n="${m?m.n:'home'}" data-page="${page}">
<div class="bar pad"><a class="logo" href="${root}index.html" aria-label="Unit home"><img src="${root}images/bca-logo.png" width="440" height="435" alt="Biostatistics Collaboration of Australia"></a><button class="menu" id="menu"><i></i>Modules</button><nav aria-label="Sections in this module">${nav}</nav><div class="seg" id="lang" role="group" aria-label="Software"><button data-k="r" aria-pressed="true">R</button><button data-k="stata" aria-pressed="false">Stata</button></div></div>
${drawer(root,m?m.dir:'')}
<dialog class="pop" id="zoom" aria-label="Enlarged figure"><header><strong>Figure</strong><button data-close>Close</button></header><div class="pb"></div></dialog>
<main>
${main}
</main>
<footer class="pad">${foot}</footer>
<script src="${KATEX}katex.min.js"></script><script src="${KATEX}contrib/auto-render.min.js"></script>
${data?'<script>const RX='+json(data).replaceAll('</','<\\/')+';</script>\n':''}${js.map(x=>`<script src="${d}${x}"></script>`).join('')}
</body></html>
`
}
/** the band that opens a module; pic is the .opening-picture block of index.qmd */
function hero(title,pic){
  if(!pic)return `<header class="hero pad"><div class="top"><h1>${title}</h1></div></header>`
  const modes=(pic.get('data-modes')||pic.get('modes')||'').split('|').filter(x=>x.includes(':')).map(x=>[x.slice(0,x.indexOf(':')).trim(),x.slice(x.indexOf(':')+1).trim()])
  const seg=modes.length?'<div class="seg" id="herom">'+modes.map(([k,t],i)=>`<button aria-pressed="${i?'false':'true'}" data-m="${k}">${t}</button>`).join('')+'</div>':''
  return `<header class="hero pad"><div class="top"><h1>${title}</h1><div>${pic.inner}</div></div><canvas id="hero" role="img" aria-label="${escAll(pic.get('alt')||pic.get('data-alt')||'')}"></canvas>`
    +`<div class="btns under"><div class="read-out" id="heroo" aria-live="polite"></div>${seg}</div></header>`
}
/** objectives and the week's checklist */
function plan(main,m){
  const ob=main.first('.plan-objectives');ob.find('h2').remove()
  const steps=main.select('.plan-activities tbody tr').map(tr=>{
    const td=tr.all('td'),a=td[2].find('a'),how=td[2].trimmed()
    return `<li><label><input type="checkbox"><span>${td[1].inner}${a||!how?'':` (${how})`}</span>${a?`<a href="${a.get('href')}">${a.trimmed()}</a>`:''}</label></li>`
  }).join('')
  for(const o of ob.all('ol'))o.attrs.class='obj'
  for(const p of ob.all('p'))if(p.trimmed()==='By the end of this week you should be able to:')p.remove()
  const note=main.first('.column-margin')
  return `<div class="plan pad"><div><h2>By the end of this ${m.n?'week':'module'}</h2>${ob.inner}</div><div><h2>${m.n?'This week’s activities':'Activities'}</h2><ul class="steps" data-steps="${m.dir}">${steps}</ul>${note?`<div class="note book">${note.inner}</div>`:''}</div></div>`
}
const links=(m,page)=>`<div class="get"><a class="btn nx" href="index.pdf">Download the notes (PDF)</a><a class="btn nx" href="${SOURCE}${page?`blob/main/site2/modules/${m.dir}/_${page}.qmd`:`tree/main/site2/modules/${m.dir}`}">Quarto source</a></div>`
const pager=(a,b)=>`<nav class="pager" aria-label="Previous and next page"><a class="pv" href="${a[0]}"><small>Previous</small>${a[1]}</a><a class="nt" href="${b[0]}"><small>Next</small>${b[1]}</a></nav>`

// ---- a module: overview page and one page per section ----------------------------------
const content=rel=>parse(rawPage(rel)).first('main#quarto-document-content')
const label=m=>(m.n?`Module ${m.n}: `:'')+m.name

function buildModule(m,foot){
  const folder=`modules/${m.dir}/`,has=p=>existsSync(join(RAW,folder,p+'.html'))
  if(!has('index'))return
  const pages=m.pages.filter(p=>has(p.page))
  // solutions are drafts until released: shown when Quarto has rendered them
  if(has('solutions')&&content(folder+'solutions.html'))pages.push({no:'',title:'Solutions',page:'solutions'})
  const R=exercises(join(PROJECT,folder)),M=new Module(m.n,join(RAW,folder),R),short=SHORT[m.dir]||{}
  const full=p=>`${p.no} ${p.title}`.trim(),brief=p=>`${p.no} ${short[p.page]||(p.page==='exercises'?'Exercises':p.title)}`.trim()
  const nav=at=>[['index','Overview'],...pages.map(p=>[p.page,brief(p)])].map(([k,t])=>`<a href="${k}.html"${k===at?' class="on" aria-current="page"':''}>${t}</a>`).join('')
  const i=MODULES.indexOf(m),near=x=>x?[`../${x.dir}/index.html`,label(x)]:['../../index.html','Unit home']
  const before=near(MODULES[i-1]),after=near(MODULES[i+1]),steps=[['index.html',label(m)],...pages.map(p=>[p.page+'.html',full(p)])]
  const popups=h=>[...M.dialogs].filter(([k])=>h.includes(`data-dlg="${k}"`)).map(([k,[t,b]])=>`<dialog class="pop" id="${k}"><header><strong>${t}</strong><button data-close>Close</button></header><div class="pb">${b}</div></dialog>`).join('')
  const done=[]
  // overview
  const main=M.clean(content(folder+'index.html')),title=parse(rawPage(folder+'index.html')).first('h1.title').inner
  const moved=main.all('script').find(s=>s.text().includes('var moved'))??''
  let body=hero(title,main.first('.opening-picture'))+plan(main,m)+`<div class="toc pad"><h2>The notes for this ${m.n?'week':'module'}</h2><div class="cards">`
    +pages.map(p=>`<a href="${p.page}.html"><b>${p.no}</b>${p.title}</a>`).join('')+`</div>${links(m)}</div><div class="pad">${pager(before,steps[1]??after)}</div>${moved}`
  done.push({page:'index',title,body:body+popups(body)})
  // sections
  pages.forEach((p,j)=>{
    M.dialogs=new Map()
    const rows=layout(M.section(content(folder+p.page+'.html'))),key=M.key
    body=`<section class="s pad" id="${p.page}"><div class="crumb"><a href="index.html">${label(m)}</a>${links(m,p.no&&p.page)}</div>`
      +`<div class="sh${key?'':' one'}"><h2><small>${p.no}</small>${p.title}</h2>${key?`<div class="key">${key}</div>`:''}</div>${rows}${pager(steps[j],steps[j+2]??after)}</section>`
    const data=body.includes('class="ex')?{packages:R.packages,live:R.live,ex:Object.fromEntries([...R.ex].map(([k,e])=>[k,{setup:R.setup(k),check:e.check}]))}:null
    done.push({page:p.page,title:full(p),body:body+popups(body),data})
  })
  // figure numbers in the links to figures: the numbers run through the module
  for(const {page,title,body,data} of done){
    const main=body.replace(/<a class="quarto-xref"[^>]*href="#([\w-]+)"[^>]*>[\s\S]*?<\/a>/g,(all,id)=>{
      const f=M.figures.get(id);return f?`<a class="quarto-xref" href="#${id}">${f[0]} ${m.n?m.n+'.':''}${f[1]}</a>`:all})
    write(join(OUT,folder,page+'.html'),attachEditor(shell({title:title+' | RM1',main,root:'../../',module:m,page,nav:nav(page),css:M.css,data,foot}),folder+page+'.html','../../'))
  }
  console.log(`  ${m.dir}: ${done.length} pages, ${M.figureCount} figures, ${M.questions} quick-check questions`)
}

// ---- home page -------------------------------------------------------------------------
function buildHome(foot){
  const M=new Module(0,RAW,null),page=content('index.html'),banner=page.first('figure.rm1-banner picture').remove(),main=M.clean(page)
  main.first('figure.rm1-banner')?.remove()
  const weeks=main.select('#modules > table tbody tr').map(tr=>{
    const [n,t,about]=tr.all('td'),a=t.find('a')
    return `<a href="${a.get('href')}"><canvas data-n="${n.trimmed()}" aria-hidden="true"></canvas><strong>${n.trimmed()}. ${a.inner}</strong><span>${about.inner}</span></a>`}).join('')
  main.first('#modules > table').remove()
  const text=main.select('section.level2').filter(s=>s.get('id')!=='modules').map(s=>`<div>${M.tables(s).inner}</div>`).join('')
  write(join(OUT,'index.html'),attachEditor(shell({title:'Regression Modelling for Biostatistics 1',main:`<header class="mast"><h1>${banner}</h1></header><div class="weeks pad">${weeks}</div><div class="pad about row r3">${text}</div>`,root:'',foot}),'index.html',''))
}

// ---- everything else: figures, PDFs, videos, scripts, stand-alone pages ----------------
function copyFiles(all,pages){
  const keep=new Set(pages)
  // a module whose solutions are still a draft: nothing of them goes out
  const drafts=all.filter(f=>/^modules\/[^/]+\/solutions\.html$/.test(f)&&!pages.has(f)).map(f=>f.slice(0,-5))
  for(const f of all){
    if(pages.has(f)||f==='quiz.css'||drafts.some(d=>f===d+'.html'||f.startsWith(d+'_files/')))continue
    keep.add(f)
    const a=join(RAW,f),b=join(OUT,f),s=statSync(a),old=existsSync(b)&&statSync(b)
    if(!old||s.mtimeMs>old.mtimeMs+1000||s.size!==old.size){mkdirSync(dirname(b),{recursive:true});copyFileSync(a,b);utimesSync(b,s.atime,s.mtime)}
  }
  if(!existsSync(OUT))return
  for(const f of files(OUT))if(!keep.has(f)){                // no longer part of the site
    rmSync(join(OUT,f))
    for(let d=dirname(join(OUT,f));d!==OUT&&!readdirSync(d).length;d=dirname(d))rmdirSync(d)
  }
}

const all=existsSync(RAW)?files(RAW).filter(f=>!f.startsWith('site_libs/')):[]
// the pages Quarto made, except drafts (which it leaves empty)
const pages=new Set(all.filter(f=>f.endsWith('.html')&&read(join(RAW,f)).includes('id="quarto-document-content"')))
if(!pages.has('index.html')){console.error('Nothing in _site yet: run `quarto render` first.');process.exit(1)}
copyFiles(all,pages)
const home=join(OUT,'index.html')
const design=[...readdirSync(HERE).map(f=>join(HERE,f)),join(PROJECT,'_quarto.yml')].some(f=>!existsSync(home)||changed(f)>changed(home))
const fresh=[...pages].filter(f=>process.argv.includes('--all')||design||!existsSync(join(OUT,f))||changed(join(RAW,f))>changed(join(OUT,f)))
console.log('Laying out the pages in docs/site2')
try{
  await markPassages()
  const foot=parse(read(join(RAW,'index.html'))).first('.rm1-credits')?.inner??'Regression Modelling for Biostatistics 1'
  if(fresh.includes('index.html'))buildHome(foot)
  for(const m of MODULES)if(fresh.some(f=>f.startsWith(`modules/${m.dir}/`)))buildModule(m,foot)
}finally{if(marked)rmSync(marked,{recursive:true,force:true})}
const left=[...pages].filter(f=>!existsSync(join(OUT,f))).sort()
if(left.length)console.log('  not in the menu of _quarto.yml, so not in the site:',left.join(' '))
