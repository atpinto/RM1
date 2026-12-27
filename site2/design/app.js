/* Page behaviour: quick checks, exercises, navigation, R/Stata switch, saved progress. */
const store={get(k,d){try{return JSON.parse(localStorage.getItem('rm1-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('rm1-'+k,JSON.stringify(v))}catch{}}};
const MAC={'\\P':'\\htmlClass{cp}{#1}','\\O':'\\htmlClass{co}{#1}','\\L':'\\htmlClass{cl}{#1}'};
const HERE=document.body.dataset,NUM=+HERE.n||0,PLACE=location.pathname.split('/').slice(-2).join('/'); /* e.g. 09-logistic-regression/odds.html */
/* the pages write maths as \\( \\); the interactive boxes also use $ $ */
const math=(el,page)=>window.renderMathInElement&&renderMathInElement(el,{delimiters:[{left:'\\[',right:'\\]',display:true},{left:'\\(',right:'\\)',display:false},...(page?[]:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}])],trust:true,strict:false,throwOnError:false,macros:{...MAC},ignoredTags:['script','style','pre','code','textarea','option','svg']});
/* ---- quick checks: which questions have been answered correctly, page by page ---- */
const right=store.get('qc3',{});
const verdict=(d,ok,w)=>{const y=$('.why',d);y.className='why'+(ok?'':' bad');y.innerHTML=`<b>${ok?'Correct.':'Not quite.'}</b> ${w}`;math(y,true);if(ok){const all=$$('.q').indexOf(d),k=PLACE,r=right[k]||{n:0,q:[]};right[k]={n:$$('.q').length,q:[...new Set([...r.q,all])]};store.set('qc2',right);ticks()}};
const main=$('main');
main.addEventListener('change',e=>{const l=e.target.closest('.q label[data-k]');if(!l||e.target.type!=='radio')return;const d=l.closest('.q'),ok=l.dataset.ok==='1';$$('label',d).forEach(x=>x.classList.remove('ok','no'));l.classList.add(ok?'ok':'no');verdict(d,ok,$('template',d).content.querySelector(`[data-k="${l.dataset.k}"]`).innerHTML)});
const num=d=>{const i=$('input',d),v=parseFloat(i.value.replace(',','.').replace('−','-'));if(isNaN(v)){$('.why',d).textContent='Type a number, then press Check.';return}const ok=Math.abs(v-i.dataset.a)<=+i.dataset.t+1e-9;verdict(d,ok,ok?$('template',d).content.firstElementChild.innerHTML:'Try again.')};
main.addEventListener('click',e=>{const b=e.target;if(b.matches('.q .num button'))num(b.closest('.q'));const z=b.closest('.zoom');if(z){const d=$('#zoom');$('.pb',d).innerHTML='';const im=$('img',z).cloneNode();im.removeAttribute('loading');$('.pb',d).append(im);d.showModal()}const o=b.closest('[data-dlg]');if(o){const d=document.getElementById(o.dataset.dlg);d&&d.showModal()}});
main.addEventListener('keydown',e=>{if(e.key!=='Enter')return;if(e.target.matches('.q .num input'))num(e.target.closest('.q'))});
document.addEventListener('click',e=>{if(e.target.matches('dialog.pop,[data-close]'))e.target.closest('dialog').close()});

/* ---- quick checks open in a pop-up: a one-line button stays in the page ---- */
function popups(root){$$('.qc',root).forEach((b,i)=>{const s=b.closest('section.s'),n=$$('.q',b).length,h=$('h2',s),t=h?h.lastChild.textContent:'Quick check',d=document.createElement('dialog'),l=document.createElement('button');
  d.className='pop qd';d.id='qc-'+i;d.setAttribute('aria-label','Quick check: '+t);d.innerHTML=`<header><strong>Check yourself: ${t}</strong><button data-close>Close</button></header>`;
  l.className='launch';l.dataset.dlg=d.id;l.innerHTML=`<b>Check yourself</b><span>${n} question${n>1?'s':''} on this section</span><em></em><i>Start</i>`;
  b.replaceWith(l);const h3=$('h3',b);h3&&h3.remove();d.append(b);const f=document.createElement('footer');f.innerHTML='<span></span><button class="btn" data-close>Back to the notes</button>';d.append(f);l.after(d);
  const score=()=>{const y=$$('.why',d).map(w=>w.innerHTML?(w.classList.contains('bad')?0:1):null),tried=y.some(v=>v!==null),ok=y.filter(v=>v===1).length,x=tried?`${ok} of ${n} correct`:'';$('em',l).textContent=$('span',f).textContent=x;$('i',l).textContent=tried?'Review':'Start';l.classList.toggle('all',ok===n)};
  new MutationObserver(score).observe(b,{subtree:true,childList:true})})}

/* ---- R / Stata, for the whole page at once ---- */
let LANG=store.get('lang','r');
const lang=l=>{LANG=l;$$('[data-l]').forEach(e=>e.hidden=e.dataset.l!==l);$$('#lang button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===l));store.set('lang',l)};
$('#lang').addEventListener('click',e=>{if(e.target.dataset.k)lang(e.target.dataset.k)});
document.addEventListener('click',e=>{const b=e.target.closest('.code button');if(b)navigator.clipboard.writeText($$('pre:not(.out),textarea',b.closest('.code')).filter(p=>p.offsetParent).map(p=>p.value??p.textContent).join('\n\n')).then(()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy',1500)}).catch(()=>{b.textContent='Select and copy'})});
document.addEventListener('play',e=>$$('video').forEach(v=>v!==e.target&&v.pause()),true);
function activities(root){$$('[data-steps]',root).forEach(u=>{const k='steps-'+u.dataset.steps,s=store.get(k,[]);$$('input',u).forEach((c,i)=>{c.id=k+i;c.checked=!!s[i];c.addEventListener('change',()=>store.set(k,$$('input',u).map(x=>x.checked)))})})}

/* ---- the strip of links to the sections; a tick when every question of a page is right ---- */
const nav=$('.bar nav'),dir=PLACE.split('/')[0];
const ticks=()=>$$('a',nav).forEach(a=>{const r=right[dir+'/'+a.getAttribute('href')];a.classList.toggle('done',!!r&&r.n>0&&r.q.length===r.n)});
const on=$('a.on',nav);if(on){const x=on.offsetLeft-nav.offsetLeft;if(x+on.offsetWidth+30>nav.clientWidth)nav.scrollLeft=x-60}
/* ---- all modules, and search ---- */
$('#menu').addEventListener('click',()=>$('#dlg').showModal());$('#dlg').addEventListener('click',e=>{if(e.target.id==='dlg'||e.target.closest('#shut'))$('#dlg').close()});
let index;$('#find').addEventListener('input',async e=>{const box=$('#found'),q=e.target.value.trim().toLowerCase();$('#mods').hidden=q.length>2;if(q.length<3){box.innerHTML='';return}
  index=index||fetch(HERE.root+'search.json').then(r=>r.json()).catch(()=>[]);const all=await index;if(e.target.value.trim().toLowerCase()!==q)return;
  const w=q.split(/\s+/),hits=[],seen={};for(const x of all){const t=(x.section||'').toLowerCase(),b=x.text.toLowerCase(),T=x.title.toLowerCase();if(!w.every(k=>t.includes(k)||b.includes(k)||T.includes(k)))continue;const at=b.indexOf(w[0]);hits.push({x,at,s:(w.every(k=>t.includes(k))?6:0)+(w.every(k=>T.includes(k))?4:0)+(b.includes(q)?2:0)})}
  hits.sort((a,b)=>b.s-a.s);box.innerHTML='';const ul=document.createElement('ul');
  for(const{x,at}of hits){const p=x.href.split('#')[0];if(/index\.html$/.test(p)||(seen[p]=(seen[p]||0)+1)>2)continue;const a=document.createElement('a');a.href=HERE.root+x.href;const h=document.createElement('strong');h.textContent=x.title;const d=document.createElement('span');d.textContent=(x.section&&x.section!==x.title?x.section+'. ':'')+(at>=0?'…'+x.text.slice(Math.max(0,at-40),at+90).replace(/\s+/g,' ')+'…':'');a.append(h,d);const li=document.createElement('li');li.append(a);ul.append(li);if(ul.children.length>=25)break}
  box.append(ul.children.length?ul:'Nothing found. Try a single word.')});
/* ---- start the page ---- */
popups(main);activities(main);ticks();lang(LANG);math(main,true);
if(typeof START!=='undefined'){const s=START[HERE.n];if(s)s()}
if(typeof rlive==='function')rlive(main);
/* a link to something inside the page: go there again once the pictures have their size */
if(location.hash){const e=document.getElementById(location.hash.slice(1));if(e){const p=e.closest('dialog');p?p.showModal():setTimeout(()=>e.scrollIntoView(),350)}}
if(typeof redraws!=='undefined'){const again=()=>redraws.forEach(f=>f());new MutationObserver(again).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});matchMedia('(prefers-color-scheme:dark)').addEventListener('change',again);document.fonts.ready.then(again)}
