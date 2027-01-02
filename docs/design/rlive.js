/* Live R in the exercises and in the "Run me!" examples, with webR (R compiled for the browser).
   R loads the first time someone presses the button. RX (written into each page with live R by
   _design/redesign.js from the {webr} cells) holds the set-up code and answer checks. */
const WEBR='https://webr.r-wasm.org/v0.6.0/';
const RL={};
async function startR(say){
  say('Loading R. The first time takes a little while…');
  const{WebR,ChannelType}=await import(WEBR+'webr.mjs');
  const w=new WebR({baseUrl:WEBR,channelType:ChannelType.PostMessage,interactive:false});await w.init();
  /* data files are fetched by the page and put in /data; read.csv() looks there first */
  await w.FS.mkdir('/data');
  await w.evalRVoid(`options(width=78,digits=7);.tools<-new.env()
    .tools$read.csv<-function(file,...){f<-if(is.character(file))file.path("/data",basename(file))else"";utils::read.csv(if(nzchar(f)&&file.exists(f))f else file,...)}
    base::attach(.tools,name="course tools",warn.conflicts=FALSE)`);
  return w}
const getR=say=>RL.w||(RL.w=startR(say).catch(e=>{RL.w=null;throw e}));
const have=new Set(['stats','graphics','grDevices','utils','datasets','methods','base','splines','parallel','tools','stats4','grid']);
/* the data files and packages that a piece of code names */
async function need(w,code,say,packages=RX.packages){
  for(const u of new Set([...code.matchAll(/["'](https:\/\/[^"']+\.csv)["']/g)].map(m=>m[1])))if(!have.has(u)){const r=await fetch(u);if(!r.ok)throw new Error('The data file didn’t load: '+u);await w.FS.writeFile('/data/'+u.split('/').pop(),new Uint8Array(await r.arrayBuffer()));have.add(u)}
  const p=[...new Set([...packages,...[...code.matchAll(/\b(?:library|require)\((\w[\w.]*)\)|\b([a-zA-Z][\w.]*):::?\w/g)].map(m=>m[1]||m[2])])].filter(x=>!have.has(x));
  if(p.length){say(`Getting the R package${p.length>1?'s':''} ${p.join(', ')}. This happens once per visit…`);await w.installPackages(p,{quiet:true});p.forEach(x=>have.add(x))}}
let rq=Promise.resolve(); /* one run at a time */
/* A "Run me!" example works on its own: R starts with an empty workspace, runs the earlier code
   that the example needs (template.su, found by _run-me.R; its result is kept), then the example.
   Until the reader changes the code, its messages and warnings are left out, as they are in the
   printed output, so that both show the same. */
async function runMe(w,box,code,say){
  const same=code===$('textarea',box).defaultValue;
  const su=$('template.su',box).content.textContent,id='s'+$$('.runme').indexOf(box),libs=[...(su+'\n'+code).matchAll(/^[ \t]*library\((\w[\w.]*)\)/gm)].map(m=>m[1]);
  await need(w,su+'\n'+code,say,[]);say('Running…');
  const sh=await new w.Shelter();try{
    await w.objs.globalEnv.bind('.src',su);
    await w.evalRVoid(`local({options(width=80,useFancyQuotes=FALSE);g<-globalenv();mine<-function()grep("^[.](src|setup|tools)",ls(g,all.names=TRUE),value=TRUE,invert=TRUE);rm(list=mine(),envir=g)
      suppressWarnings(suppressPackageStartupMessages({${libs.map(l=>`library(${l})`).join(';')}}))
      if(is.null(.tools$${id})){utils::capture.output(suppressWarnings(suppressMessages(eval(parse(text=g$.src),g))));assign("${id}",mget(mine(),envir=g),envir=.tools)}
      else list2env(.tools$${id},g)})`);
    const c=await sh.captureR(code,{env:w.objs.globalEnv,withAutoprint:true,captureStreams:true,captureConditions:false,captureGraphics:{width:560,height:420}});
    /* an error that the code catches with try() is part of the printed output */
    const hide=same&&!c.output.some(o=>o.type==='stderr'&&/^Error/.test(o.data));
    return{text:c.output.filter(o=>!(hide&&o.type==='stderr')).map(o=>o.data).filter(t=>!t.startsWith('Waiting for profiling')).join('\n'),img:c.images,ck:null}}finally{sh.purge()}}
function runR(box,code,say){const go=async()=>{const w=await getR(say);say('Running…');if(box.matches('.runme'))return runMe(w,box,code,say);const X=RX.ex[box.dataset.ex]||{setup:RX.live,check:''};await need(w,X.setup+'\n'+code+'\n'+X.check,say);say('Running…');
  const sh=await new w.Shelter();try{
    const su='.setup'+(box.dataset.ex||'');await w.objs.globalEnv.bind('.src',X.setup);
    await w.evalRVoid(`if(!exists("${su}")){${su}<-new.env();eval(parse(text=.src),${su})}`);
    /* the steps in one section share their results; each exercise starts fresh */
    const step=box.dataset.step!==undefined;const env=await sh.evalR(step?`if(!exists("${su}s"))${su}s<-new.env(parent=${su});${su}s`:`new.env(parent=${su})`);
    if(step)for(const b of $$('.ex.step',main)){if(b===box)break;await need(w,$('textarea',b).value,say);await w.objs.globalEnv.bind('.src',$('textarea',b).value);await w.evalRVoid(`local({eval(parse(text=.src),e)},list2env(list(e=${su}s)))`)}
    const c=await sh.captureR(code,{env,withAutoprint:true,captureStreams:true,captureConditions:false,captureGraphics:{width:560,height:420}});
    const out={text:c.output.map(o=>o.data).join('\n'),img:c.images,ck:null};
    const ck=X.check;if(ck){await env.bind('.result',c.result);const r=await sh.evalR(`tryCatch({.envir_result<-environment();z<-{${ck}\n};paste0(if(isTRUE(z$correct))"1"else"0",z$message)},error=function(e)"0That runs, but it isn’t the answer yet. Check the hint.")`,{env});out.ck=await r.toString()}
    return out}finally{sh.purge()}};
  const p=rq.then(go);rq=p.catch(()=>{});return p}
function rlive(root){$$('.ex',root).forEach(box=>{const ta=$('textarea',box),first=ta.value,ro=$('.rout',box),keep=ro.innerHTML,res=$('.res',box);
  const fit=()=>{ta.rows=ta.value.split('\n').length;if(ta.scrollWidth>ta.clientWidth)ta.rows++}; /* room for the scroll bar */fit();ta.addEventListener('input',fit);
  const run=async()=>{const b=$('[data-r=run]',box);if(b.disabled)return;if(/_{4,}/.test(ta.value)){res.textContent='Replace ______ with your code, then run it.';const i=ta.value.search(/_{4,}/),k=ta.value.slice(i).match(/^_+/)[0].length;ta.focus();ta.setSelectionRange(i,i+k);return}
    b.disabled=true;res.textContent='';try{const o=await runR(box,ta.value,t=>res.textContent=t);ro.innerHTML='';res.textContent='';if(o.text.trim()){const p=document.createElement('pre');p.tabIndex=0;p.textContent=o.text;ro.append(p)}
      for(const im of o.img){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);c.setAttribute('role','img');c.setAttribute('aria-label','Plot made by your code');ro.append(c)}
      if(!o.text.trim()&&!o.img.length)res.textContent='That ran and printed nothing. Type an object’s name on the last line to see it.';
      if(o.ck){const ok=o.ck[0]==='1',m=o.ck.slice(1).replace(/^(Correct!|Not quite\.)\s*/,'');res.innerHTML=`<b class="${ok?'cg':'cc'}">${ok?'Correct.':'Not yet.'}</b> `;res.append(m)}}
    catch(e){const m=String(e.message||e);if(RL.w){ro.innerHTML='';const p=document.createElement('pre');p.className='er';p.textContent=m;ro.append(p);res.textContent=''}else{const o=$('template.o',box);if(o)ro.innerHTML=o.innerHTML;
      res.textContent='R didn’t start. Check your connection and press '+b.textContent+' again.'+(ro.children.length?' This is the output of the original code.':'')+' ('+m.slice(0,120)+')'}}
    b.disabled=false};
  box.addEventListener('click',e=>{const a=e.target.dataset.r;if(a==='run')run();else if(a==='h'||a==='s'){res.innerHTML=$('template.'+a,box).innerHTML;math(res,true)}else if(a==='x'){ta.value=first;fit();ro.innerHTML=keep;res.textContent=''}});
  ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();run()}})})}
