import {mkdtempSync,cpSync,copyFileSync,mkdirSync,rmSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {build} from './build.mjs'
import {course,select} from './course.mjs'
import {model,apply,install,strip,parts} from './model.mjs'
const root=process.cwd()
if(process.argv[2]==='install'){
  console.log('home',install(root,'index','home'))
  for(const m of course(root))for(const slug of m.pages)console.log(m.id,slug,install(root,slug,m.id))
  process.exit()
}
const draft=JSON.parse(process.env.RM1_DRAFT)
delete process.env.RM1_DRAFT
const slug=draft.slug
const spec=select(root,draft.moduleId)
const {pages,folder,id}=spec
if(!pages.includes(slug))throw Error("Unsupported page")
const temp=mkdtempSync(join(tmpdir(),'rm1-render-'))
try{
  for(const name of ['alternative_format_2027','docs/alternative_format_2027'])cpSync(name,join(temp,name),{recursive:true})
  const before=model(root,slug,id)
  const files=apply(temp,draft)
  for(const p of pages){
    const f=join(temp,'docs/alternative_format_2027',folder,p+'.html')
    writeFileSync(f,strip(readFileSync(f,'utf8')))
  }
  const output=await build(temp,[slug],spec,console.log)
  // Do not copy transient Quarto configuration or cached Stata wrappers back.
  for(const f of [...files,...output]){
    if(!files.includes(f)&&!f.startsWith('docs/alternative_format_2027/'+folder)&&f!=='docs/alternative_format_2027/search.json'&&!/^docs\/alternative_format_2027\/site_libs\/bootstrap\/bootstrap-[0-9a-f]+\.min\.css$/.test(f))throw Error('Unexpected output path')
    mkdirSync(dirname(resolve(f)),{recursive:true})
    copyFileSync(join(temp,f),f)
  }
  const after=model(root,slug,id)
  for(const change of draft.changes){
    const original=before.blocks[change.i]
    const values=parts(change.value)
    if(!after.blocks.some((b,i)=>values.every((value,j)=>{
      const field=after.blocks[i+j]
      return field?.file===original.file && field.kind===original.kind && field.value===value
    })))throw Error('An edited field is missing after rendering. Review the Markdown.')
  }
  install(root,slug,id)
}finally{rmSync(temp,{recursive:true,force:true})}
