/* The lecturer editor on the pages of the main site. Adapted from docs/alternative_format_2027/rm1-editor/editor.js:
   maths with KaTeX, and edits that go to its own workflow. See rm1-editor/README.md. */
{const assetBase=document.currentScript.src.replace(/[^/]*$/,'');
const start=()=>{
  if(location.hostname==='127.0.0.1'||document.querySelector('#live-edit'))return
  const {version,slug,blocks,src,moduleId='01-simple-linear-regression',label='Module 1'}=JSON.parse(document.querySelector('#rm1-data').textContent)
  const base='https://github.com/atpinto/RM1'
  const workflow=base+'/actions/workflows/site2-editor.yml'
  const typeset=el=>{if(typeof math==='function')math(el,true)}
  const launch=document.querySelector('footer a.rm1-lecturer')
  if(!launch)return
  launch.href='#edit'
  let loading=false
  const root=document.createElement('div')
  root.id='live-edit'
  const storage='rm1site2:'+moduleId+':'+slug
  const original=blocks.map(b=>b.value)
  const drafts=new Map()
  let summary=''
  const previewText=(value,b)=>{
    const math=[]
    if(b.mode==='equation')value='$$'+value+'$$'
    const masked=value.replace(/\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g,(_,display,inline)=>{
      math.push(display?'\\['+display+'\\]':'\\('+inline+'\\)')
      return 'RM1MATH'+(math.length-1)+'END'
    })
    const md=window.markdownit({html:false,linkify:false})
    return masked.split(/\n[ \t]*\n(?:[ \t]*\n)*/).map(p=>md.renderInline(p.trim())).join('<br><br>').replace(/RM1MATH(\d+)END/g,(_,n)=>md.utils.escapeHtml(math[n]||''))
  }
  function paint(b){
    const el=document.querySelector('[data-rm-edit="'+b.i+'"]')
    if(!el)return
    /* a label such as "Reading:" sits in front of the passage in this design */
    const cut=el.dataset.rmCut,bare=cut?b.value.replace(new RegExp('^\\**'+cut.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\**\\s*'),''):b.value
    el.innerHTML=previewText(bare,b)
    el.classList.add('rm-draft')
    typeset(el)
  }
  const state=()=>({site:'site2',moduleId,slug,version,summary,changes:[...drafts].map(([i,value])=>({i,value}))})
  function persist(){
    sessionStorage.setItem(storage,JSON.stringify(state()))
    publish.textContent='Publish changes ('+drafts.size+')'
    publish.disabled=!drafts.size
  }
  function link(parent,text,url){
    const a=add('a',text,parent)
    a.href=url;a.target='_blank';a.rel='noopener noreferrer'
    return a
  }
  function openEditor(){
    if(loading)return
    if(root.isConnected){toggle(true);return}
    loading=true
    launch.textContent='Opening editor…'
    const css=document.createElement('link')
    css.rel='stylesheet';css.href=assetBase+'editor.css'
    document.head.append(css)
    const script=document.createElement('script')
    script.src=assetBase+'markdown-it.min.js'
    script.onerror=()=>{launch.textContent='Editor failed to load. Retry';loading=false}
    script.onload=()=>{
      let saved
      try{saved=JSON.parse(sessionStorage.getItem(storage))}catch{}
      loading=false
      launch.textContent='Lecturer editor'
      if(location.hash!=='#edit')return
      document.body.append(root)
      if(saved?.changes?.length&&saved.version===version){
        summary=saved.summary
        for(const {i,value} of saved.changes){blocks[i].value=value;drafts.set(i,value);paint(blocks[i])}
      }
      toggle(true)
      if(saved?.changes?.length&&saved.version!==version&&!saved.changes.every(c=>blocks[c.i]?.value===c.value)){
        show('An older draft is available')
        add('p','The course changed. Copy any text you still need before making another edit.')
        add('pre',saved.changes.map(c=>c.value).join('\n\n'))
      }
      persist()
    }
    document.head.append(script)
  }
  root.innerHTML=`<aside>${label} · Draft <button>Edit page</button><button>Recent changes</button></aside>
  <dialog><button class="closeEdit">Close</button><h2></h2><section></section></dialog>`
  const [edit,history,close]=root.querySelectorAll('button')
  const modal=root.querySelector('dialog'), content=root.querySelector('section')
  const show=title=>{
    root.querySelector('h2').textContent=title
    content.replaceChildren()
    if(!modal.open)modal.showModal()
  }
  close.onclick=()=>modal.close()
  const add=(tag,label,parent=content)=>{
    const el=document.createElement(tag)
    el.textContent=label
    parent.append(el)
    return el
  }
  let editing=false
  const fields=[...document.querySelectorAll('[data-rm-edit]')]

  const browse=add('button','Find text',edit.parentNode)
  browse.hidden=true
  edit.after(browse)
  function change(block){
    show('Edit '+block.kind.toLowerCase())
    if(block.mode==='computed')add('small','Keep %.2f where the calculated number should appear.')
    else if(block.value.includes('⟦'))add('small','Keep each part in ⟦ ⟧ brackets as it is: it is a calculated value, a dataset, a figure link or a coloured word.')
    else add('small',block.mode==='equation'?'Enter LaTeX without the outer dollar signs.':'Edit the text or select words to format. Dollar signs enclose equations.')
    const tools=add('div','')
    const draft=add('textarea',block.value)
    draft.maxLength=5000
    draft.spellcheck=block.mode!=='equation'
    draft.setAttribute('aria-label',block.kind)
    let states=[draft.value],idx=0
    const refresh=()=>{
      if(idx>=0&&states[idx]!==draft.value){
        states.splice(++idx,Infinity,draft.value)
      }
      previewBox.replaceChildren()
      save.disabled=true
      status.textContent=''
      undo.disabled=idx===0
      redo.disabled=idx===states.length-1
    }
    const format=(left,right,placeholder)=>{
      const a=draft.selectionStart,b=draft.selectionEnd
      const selected=draft.value.slice(a,b)||placeholder
      draft.setRangeText(left+selected+right,a,b)
      draft.focus()
      draft.setSelectionRange(a+left.length,a+left.length+selected.length)
      refresh()
    }
    if(block.mode!=='equation'){
      add('button','Bold',tools).onclick=()=>format('**','**','text')
      add('button','Italic',tools).onclick=()=>format('*','*','text')
      add('button','Link',tools).onclick=()=>{
        const url=window.prompt('Link address','https://')
        if(url)format('[',']('+url+')','link text')
      }
      add('button','Equation',tools).onclick=()=>format('$','$','x')
    }
    const undo=add('button','Undo',tools),redo=add('button','Redo',tools)
    undo.onclick=()=>{draft.value=states[--idx];refresh()}
    redo.onclick=()=>{draft.value=states[++idx];refresh()}
    draft.oninput=refresh
    const previewBox=add('div','')
    previewBox.className='rm-preview'
    const note=add('input','')
    note.placeholder='Describe your change for GitHub'
    note.maxLength=100
    note.setAttribute('aria-label','Change summary')
    note.value=summary
    const preview=add('button','Preview')
    const save=add('button','Save draft')
    const status=add('div','')
    status.setAttribute('role','status')
    refresh()
    async function submit(action){
      const value=draft.value.trim()
      if(value!==draft.value)draft.value=value
      if(value.includes('\n')&&block.mode!=='equation'){
        if(block.kind!=='Paragraph'||block.value.includes('⟦')||block.value.includes('\x60')){
          status.textContent='Keep this field on one line. Only ordinary paragraphs can be split.'
          return
        }
        if(value.split(/\n[ \t]*\n(?:[ \t]*\n)*/).some(p=>p.includes('\n'))){
          status.textContent='Leave a blank line between paragraphs.'
          return
        }
      }
      if(action==='save'){
        if(!note.value.trim()){status.textContent='Add a change summary.';return}
        summary=note.value.trim()
        block.value=value
        if(value===original[block.i])drafts.delete(block.i)
        else drafts.set(block.i,value)
        persist()
        paint(block)
        modal.close()
        return
      }
      const code=s=>s.match(/\x60[^\x60\n]+\x60/g)||[]
      if(JSON.stringify(code(value))!==JSON.stringify(code(block.value))||value.replace(/\x60[^\x60\n]+\x60/g,'').includes('\x60')){status.textContent='Keep existing inline code unchanged.';return}
      if(!value.trim()||/<\/?[!a-zA-Z]/.test(value)){status.textContent='Use text and Markdown only.';return}
      previewBox.innerHTML=previewText(value,block)
      previewBox.querySelectorAll('a').forEach(a=>a.onclick=e=>e.preventDefault())
      typeset(previewBox)
      save.disabled=value===block.value||draft.value!==value
      status.textContent='This saves a draft in this tab. Publish changes to update the course.'
    }
    preview.onclick=()=>submit('preview')
    save.onclick=()=>submit('save')
    draft.focus()
  }
  function toggle(on){
    if(editing===on)return
    editing=on
    launch.style.display=on?'none':''
    if(on&&location.hash!=='#edit')window.history.pushState(null,'','#edit')
    if(!on&&location.hash==='#edit')window.history.replaceState(null,'',location.pathname+location.search)
    document.body.classList.toggle('rm-editing',on)
    edit.textContent=on?'Done editing':'Edit page'
    browse.hidden=!on
    for(const el of fields){
      if(on){el.dataset.oldTab=el.getAttribute('tabindex')??'';el.tabIndex=0}
      else if(el.dataset.oldTab)el.setAttribute('tabindex',el.dataset.oldTab)
      else el.removeAttribute('tabindex')
    }
  }
  edit.onclick=()=>toggle(!editing)
  launch.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return
    event.preventDefault()
    if(location.hash!=='#edit')window.history.pushState(null,'','#edit')
    openEditor()
  })
  window.addEventListener('hashchange',()=>{
    if(location.hash==='#edit')openEditor()
    else if(editing){if(modal.open)modal.close();toggle(false)}
  })
  if(location.hash==='#edit')openEditor()
  function handle(e){
    if(!editing||modal.open||e.type==='keydown'&&e.key!=='Enter')return
    const el=e.target.closest?.('[data-rm-edit]')
    if(!el)return
    e.preventDefault()
    e.stopImmediatePropagation()
    change(blocks[Number(el.dataset.rmEdit)])
  }
  document.addEventListener('click',handle,true)
  document.addEventListener('keydown',handle,true)
  browse.onclick=()=>{
    show('Find text')
    const filter=add('input','')
    filter.placeholder='Search text, captions, quiz answers…'
    const list=add('div','')
    list.className='rm-results'
    function search(){
      list.replaceChildren()
      for(const b of blocks){
        if(!(b.kind+' '+b.value).toLowerCase().includes(filter.value.toLowerCase()))continue
        const item=add('button',b.kind+' · '+b.value.slice(0,125),list)
        item.onclick=()=>change(b)
      }
      if(!list.childNodes.length)add('p','No matching editable text.',list)
    }
    search()
    filter.oninput=search
    filter.focus()
  }
  const publish=add('button','Publish changes',edit.parentNode)
  publish.className='rm-publish'
  const discard=add('button','Discard',edit.parentNode)
  discard.onclick=()=>{
    if(drafts.size&&!confirm('Discard the drafts on this page?'))return
    sessionStorage.removeItem(storage)
    location.reload()
  }
  history.onclick=()=>{
    show('Recent changes')
    link(content,'Page history on GitHub',base+'/commits/main/'+src)
    add('p','')
    link(content,'Course history on GitHub',base+'/commits/main/modules/')
    add('p','')
    link(content,'Publication status',workflow)
  }
  publish.onclick=()=>{
    show('Publish this page')
    add('p','Review your browser drafts. Publishing requires a GitHub account with write access to atpinto/RM1.')
    for(const [i,value] of drafts){
      const details=add('details','')
      add('summary',blocks[i].kind+' · '+value.slice(0,70),details)
      add('del',original[i],details)
      add('p',value,details)
    }
    const description=add('input','')
    description.value=summary
    description.maxLength=100
    description.placeholder='Describe these edits for GitHub'
    description.setAttribute('aria-label','Commit summary')
    const data=add('textarea','')
    data.readOnly=true
    data.setAttribute('aria-label','Edits for GitHub')
    data.style.height='85px'
    description.oninput=()=>{
      summary=description.value.trim()
      persist()
      data.value=JSON.stringify(state())
    }
    description.oninput()
    const copy=add('button','1. Copy edits')
    const message=add('div','')
    message.setAttribute('role','status')
    copy.onclick=async()=>{
      if(!summary){description.focus();message.textContent='Add a short summary.';return}
      if(data.value.length>60000){message.textContent='This batch is too long for GitHub. Publish fewer edits together.';return}
      try{await navigator.clipboard.writeText(data.value);message.textContent='Copied. Open GitHub below.'}
      catch{data.select();message.textContent='Press Command+C or Ctrl+C to copy the selected text.'}
    }
    add('p','')
    link(content,'2. Open GitHub to publish ↗',workflow)
    add('p','Sign in if prompted. Select Run workflow on main, paste into the edits field, leave the test box unchecked and click Run workflow. A green tick confirms publication. Refresh this page afterwards.')
    add('small','Drafts are kept in this tab until you close it or discard them. Only paste edits you reviewed. Published text and commit history are public.')
  }
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start):start()}
