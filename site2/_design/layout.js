// Arranges the blocks of a section in full-width rows: text beside the figure, code or
// video it belongs to; long text in two columns; try-it boxes across the page.
const size=h=>[...h.replace(/<(script|style|template)[^>]*>[\s\S]*?<\/\1>/g,'').replace(/<[^>]+>|\s+/g,' ')].length
const total=x=>x.reduce((n,[,h])=>n+size(h),0)
const join=x=>x.map(([,h])=>h).join('')
const isVideo=h=>h.startsWith('<figure class="vid"')||h.startsWith('<div class="lecv"')
const hasVisual=x=>x.some(([k])=>k==='V')

/** Rows are {left, right} (lists of blocks) or {kind: 'W'|'Q'|'X', html}. */
function rowsOf(items){
  const rows=[],order=new Map(items.map(([,h],i)=>[h,i]))
  let left=[],right=[]
  const flush=()=>{
    left.sort((a,b)=>(order.get(a[1])??0)-(order.get(b[1])??0))
    if(left.length||right.length)rows.push({left,right})
    left=[];right=[]
  }
  for(const x of items){
    const [k,h]=x
    if(k==='X'||k==='W'||k==='Q'){flush();rows.push({kind:k,html:h})}
    else if(k==='S')(rows.at(-1)?.right??right).push(x)
    else if(k==='H'){flush();left.push(x)}
    else if(k==='T'){
      if(hasVisual(right)||right.some(([a])=>a==='B')&&total(left)>900)flush()
      left.push(x)
    }
    else if(k==='B')(hasVisual(right)&&total(left)<400?left:right).push(x)
    else if(k==='V'){
      if(hasVisual(right))flush()
      if(right.some(([a])=>a==='B')){left.push(...right.filter(([a])=>a==='B'));right=[]}
      right.push(x)
    }
  }
  flush();return rows
}

export function layout(items){
  const rows=rowsOf(items);let out='',i=0
  const visible=x=>x.filter(([k])=>k!=='S')
  const textOnly=r=>r?.left?.length&&!visible(r.right).length
  const headingOnly=r=>r.left?.length===1&&r.left[0][0]==='H'
  const startsWithText=r=>r?.left?.length&&r.left[0][0]!=='H'
  while(i<rows.length){
    const r=rows[i],next=rows[i+1]
    if(r.kind==='X'){
      let x='';while(rows[i]?.kind==='X')x+=rows[i++].html
      out+=`<div class="row r2">${x}</div>`;continue
    }
    if(r.kind){out+=r.kind==='W'?`<div class="row">${r.html}</div>`:r.html;i++;continue}
    let l=r.left
    const right=visible(r.right),scripts=join(r.right.filter(([k])=>k==='S')),length=total(l)
    // text only
    if(!right.length){
      if(length<1500&&l[0]?.[0]==='H'&&textOnly(next)&&next.left[0][0]==='H'&&total(next.left)<1500&&l.length>1&&next.left.length>1){
        out+=`<div class="row r2"><div class="tx">${join(l)}</div><div class="tx">${join(next.left)}</div></div>`+scripts+join(next.right);i+=2;continue
      }
      if(headingOnly(r))out+=`<div class="row hd">${join(l)}</div>`
      else if(length>850){
        const head=l[0][0]==='H'?l.slice(0,1):[]
        out+=`<div class="row blk">${join(head)}<div class="cols">${join(l.slice(head.length))}</div></div>`
      }else out+=`<div class="row"><div class="tx${join(l).includes('math display')?' txw':''}">${join(l)}</div></div>`
      out+=scripts;i++;continue
    }
    const nextVideo=next?.right&&visible(next.right).length===1&&isVideo(next.right[0][1])
    const video=right.length===1&&isVideo(r.right[0][1]),alone=!l.length&&right.length===1&&isVideo(right[0][1])
    // reading boxes on their own, then a heading with a video: boxes under the heading
    if(!l.length&&right.every(([k])=>k==='B')&&next&&headingOnly(next)&&nextVideo){
      rows[i+1]={left:[...next.left,...right],right:next.right};out+=scripts;i++;continue
    }
    // a heading with a video: the text that follows goes beside the video
    if(headingOnly(r)&&video&&startsWithText(next)&&total(next.left)<1500){
      rows[i]={left:[...l,...next.left],right:r.right};rows[i+1]={left:[],right:next.right}
      if(!next.right.length)rows.splice(i+1,1)
      continue
    }
    // a video on its own goes with the text of the next row
    if(alone&&startsWithText(next)){
      if(hasVisual(next.right)&&total(next.left)<1300){next.left.unshift(right[0]);out+=scripts;i++;continue}
      if(textOnly(next)){rows[i+1]={left:next.left,right:[...right,...next.right]};out+=scripts;i++;continue}
      if(!hasVisual(next.right)){
        rows[i+1]={left:[...next.left,...next.right.filter(([k])=>k==='B')],right:[...right,...next.right.filter(([k])=>k==='S')]};out+=scripts;i++;continue
      }
    }
    // no text beside it: two in a row share the width
    if(!l.length||headingOnly(r)){
      const w=join(right)
      if(next?.left&&!next.left.length&&next.right.length&&!w.slice(0,20).includes('code')){
        out+=`<div class="row blk">${join(l)}<div class="r2 row">${w}${join(next.right)}</div></div>`+scripts;i+=2;continue
      }
      const big=w.slice(0,20).includes('class="code"')||w.includes('<table')
      out+=`<div class="row blk${big||w.includes('class="lec')?'':' solo'}">${join(l)}<div class="stackd">${w}</div></div>`+scripts;i++;continue
    }
    // long text: its first part in columns, the last part beside the visual
    if(length>1900){
      const head=l[0][0]==='H'?l.slice(0,1):[],body=l.slice(head.length),tail=[];let n=0
      while(body.length>1&&n+size(body.at(-1)[1])<1300){tail.unshift(body.pop());n+=size(tail[0][1])}
      if(tail.length&&body.length){out+=`<div class="row blk">${join(head)}<div class="cols">${join(body)}</div></div>`;l=tail}
    }
    const w=join(right),code=w.slice(0,20).includes('class="code')
    const shape=(w.slice(0,20).includes('class="code"')||w.includes('class="wh duo'))&&length<700?'rt':'r2'
    const mid=length<620&&l[0][0]!=='H'&&!code&&!w.includes('<table')?' mid':''
    out+=`<div class="row ${shape}${mid}"><div class="tx stackd0">${join(l)}</div><div class="stackd">${w}</div></div>`+scripts;i++
  }
  return out
}
