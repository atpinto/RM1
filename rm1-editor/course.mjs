import {existsSync,readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
export const first='01-simple-linear-regression'
export function course(root){
  const modules=join(root,'alternative_format_2027/modules')
  return readdirSync(modules).filter(d=>/^(?:0[1-9]|1[0-2]|extra)-[a-z-]+$/.test(d)).sort().map(id=>{
    const folder='modules/'+id+'/'
    const read=slug=>readFileSync(join(modules,id,slug+'.qmd'),'utf8')
    const published=slug=>slug!=='solutions'&&/^[a-z0-9-]+$/.test(slug)&&existsSync(join(modules,id,slug+'.qmd'))&&existsSync(join(root,'docs/alternative_format_2027',folder,slug+'.html'))&&!/^draft:\s*true/m.test(read(slug))
    const pages=['index',...Array.from(read('index').matchAll(/\{\{< include _([\w-]+)\.qmd >\}\}/g),m=>m[1])].filter(published)
    const label=id.startsWith('extra')?'Matrix algebra':'Module '+Number(id.slice(0,2))
    return {id,folder,pages,label}
  })
}
export function select(root,id=first){
  if(id==='home')return {id,folder:'',label:'Course home',pages:['index']}
  const spec=course(root).find(m=>m.id===id)
  if(!spec)throw Error('Unknown module')
  return spec
}
