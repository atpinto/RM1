import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {apply,install,model} from './model.mjs'

function setup(t){
  const root=mkdtempSync(join(tmpdir(),'rm1-test-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  for(const dir of ['docs/alternative_format_2027','alternative_format_2027'])mkdirSync(join(root,dir),{recursive:true})
  const source=join(root,'alternative_format_2027/index.qmd'),page=join(root,'docs/alternative_format_2027/index.html')
  writeFileSync(source,'First paragraph.\n\nSecond paragraph.\n')
  writeFileSync(page,'<body><main><p>First paragraph.</p><p>Second paragraph.</p></main></body>')
  install(root,'index','home')
  const {version}=model(root,'index','home')
  const draft={moduleId:'home',slug:'index',summary:'Update introduction',version,changes:[{i:0,value:'Welcome.  \n\nIntroduction.'}]}
  return {root,source,page,draft}
}
test('a layout change keeps a published draft valid and preserves the banner',t=>{
  const {root,source,draft}=setup(t)
  const banner='<!-- banner -->\n\n'
  writeFileSync(source,banner+readFileSync(source,'utf8'))
  assert.notEqual(model(root,'index','home').version,draft.version)
  apply(root,draft)
  assert.equal(readFileSync(source,'utf8'),banner+'Welcome.\n\nIntroduction.\n\nSecond paragraph.\n')
})
test('a changed paragraph blocks stale edits even when the HTML was not rebuilt',t=>{
  const {root,source,draft}=setup(t)
  const newText='Another edit.\n\nSecond paragraph.\n'
  writeFileSync(source,newText)
  assert.throws(()=>apply(root,draft),/Page has changed/)
  assert.equal(readFileSync(source,'utf8'),newText)
})
test('an unknown draft version is rejected',t=>{
  const {root,draft}=setup(t)
  assert.throws(()=>apply(root,{...draft,version:'old'}),/Page has changed/)
})
test('validation also applies to the second paragraph',t=>{
  const {root,draft,source}=setup(t)
  draft.changes[0].value='Welcome.\n\n<script>no</script>'
  assert.throws(()=>apply(root,draft),/Use plain text/)
  assert.equal(readFileSync(source,'utf8'),'First paragraph.\n\nSecond paragraph.\n')
})
