import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {apply,pageData} from './site2.mjs'
// runs on the course itself: node --test rm1-editor/site2.test.mjs (from the RM1 folder)
const root=process.cwd(),read=f=>readFileSync(f,'utf8')
const pages=[['home','index','index.html'],...readdirSync('docs/site2/modules').flatMap(m=>readdirSync('docs/site2/modules/'+m).filter(f=>f.endsWith('.html')).map(f=>[m,f.slice(0,-5),'modules/'+m+'/'+f]))]
  .filter(p=>pageData(read('docs/site2/'+p[2])))
function copy(t){
  const dir=mkdtempSync(join(tmpdir(),'rm1-site2-test-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  for(const n of ['site2/index.qmd','site2/modules','docs/site2/index.html','docs/site2/modules'])cpSync(join(root,n),join(dir,n),{recursive:true,filter:p=>!/_files$|\.pdf$/.test(p)})
  return dir
}
const draft=([moduleId,slug,file],changes)=>({site:'site2',moduleId,slug,version:pageData(read('docs/site2/'+file)).version,summary:'Test',changes})
test('every passage on every page can be edited, and only that passage changes',t=>{
  const dir=copy(t);let n=0
  for(const p of pages)for(const b of pageData(read('docs/site2/'+p[2])).blocks){
    const before=read(b.file)
    apply(dir,draft(p,[{i:b.i,value:b.mode==='equation'?b.value+' + 1':b.value+' (edited)'}]))
    const after=read(join(dir,b.file));writeFileSync(join(dir,b.file),before)
    let a=0;while(before[a]===after[a])a++
    let z=0;while(z<before.length-a&&before.at(-1-z)===after.at(-1-z))z++
    assert.ok(a>=b.start&&before.length-z<=before.indexOf('\n',b.end)+1,p[2]+': '+b.value.slice(0,60))
    n++
  }
  console.log(n+' passages')
})
test('several edits on one page land in the right places',t=>{
  const dir=copy(t),p=pages.find(p=>p[1]==='odds'),bs=pageData(read('docs/site2/'+p[2])).blocks.filter(b=>b.kind==='Paragraph'&&!b.tokens)
  apply(dir,draft(p,[bs[0],bs[2],bs[1]].map((b,k)=>({i:b.i,value:'Paragraph number '+k+'.'}))))
  const s=read(join(dir,bs[0].file));for(const k of [0,1,2])assert.ok(s.includes('\nParagraph number '+k+'.\n'))
})
test('stale, foreign and unsafe drafts are refused',t=>{
  const dir=copy(t),p=pages.find(p=>p[1]==='odds'),b=pageData(read('docs/site2/'+p[2])).blocks.find(b=>b.kind==='Paragraph'&&!b.tokens),d=draft(p,[{i:b.i,value:'New.'}])
  assert.throws(()=>apply(dir,{...d,version:'old'}),/Page has changed/)
  assert.throws(()=>apply(dir,{...d,site:undefined}),/not for site2/)
  assert.throws(()=>apply(dir,{...d,moduleId:'../site'}),/Unsupported page/)
  assert.throws(()=>apply(dir,{...d,changes:[{i:b.i,value:'<script>x</script>'}]}),/Use plain text/)
  assert.throws(()=>apply(dir,{...d,changes:[{i:b.i,value:'Run `r 1+1`.'}]}),/inline code/)
  writeFileSync(join(dir,b.file),read(b.file)+'\nchanged by hand\n')
  assert.throws(()=>apply(dir,d),/Page has changed/)
})
