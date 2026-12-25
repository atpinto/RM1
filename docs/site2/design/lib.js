/* Statistics and drawing helpers shared by every "Try it" box. */
const sg=e=>1/(1+Math.exp(-e)),lo=p=>Math.log(p/(1-p));
const nf=(v,d=2)=>(Math.abs(v)<.5*10**-d?0:v).toFixed(d).replace('-','−');
const $=(q,r=document)=>r.querySelector(q),$$=(q,r=document)=>[...r.querySelectorAll(q)];
const pf=p=>p<.001?'p < 0.001':'p = '+p.toFixed(p<.1?3:2);

/* ---- logistic regression by Newton-Raphson; X is an array of columns, intercept added ---- */
function inv(A){const n=A.length,M=A.map((r,i)=>[...r,...r.map((_,j)=>+(i===j))]);
  for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(M[j][i])>Math.abs(M[k][i]))k=j;[M[i],M[k]]=[M[k],M[i]];const d=M[i][i];for(let c=0;c<2*n;c++)M[i][c]/=d;
    for(let j=0;j<n;j++)if(j!==i){const f=M[j][i];if(f)for(let c=0;c<2*n;c++)M[j][c]-=f*M[i][c]}}
  return M.map(r=>r.slice(n))}
function glm(X,y){const n=y.length,Z=[new Array(n).fill(1),...X],k=Z.length;let b=new Array(k).fill(0),V,p=new Float64Array(n),ll;
  for(let it=0;it<25;it++){const g=new Array(k).fill(0),H=b.map(()=>new Array(k).fill(0));ll=0;
    for(let i=0;i<n;i++){let e=0;for(let j=0;j<k;j++)e+=Z[j][i]*b[j];const q=p[i]=sg(e),w=q*(1-q),r=y[i]-q;ll+=Math.log(y[i]?q:1-q);
      for(let j=0;j<k;j++){const z=Z[j][i];if(!z)continue;g[j]+=z*r;for(let m=0;m<=j;m++)H[j][m]+=w*z*Z[m][i]}}
    for(let j=0;j<k;j++)for(let m=0;m<j;m++)H[m][j]=H[j][m];
    V=inv(H);const s=V.map(r=>r.reduce((a,v,j)=>a+v*g[j],0));if(Math.max(...s.map(Math.abs))<1e-9)break;b=b.map((v,j)=>v+s[j])}
  return{b,V,p,ll,se:V.map((r,i)=>Math.sqrt(r[i])),Z}}
const pnorm=z=>{const t=1/(1+.2316419*Math.abs(z)),d=.3989423*Math.exp(-z*z/2),p=d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p};
const p2=z=>2*(1-pnorm(Math.abs(z)));
function qnorm(p){let a=-9,b=9;for(let i=0;i<48;i++){const m=(a+b)/2;pnorm(m)<p?a=m:b=m}return(a+b)/2}
const lgam=k=>k===1?0:k===.5?Math.log(Math.sqrt(Math.PI)):Math.log(k-1)+lgam(k-1);
const dchi=(x,k)=>x<=0?0:Math.exp((k/2-1)*Math.log(x)-x/2-k/2*Math.log(2)-lgam(k/2));
function pchi(x,k){if(x<=0)return 1;let t=k%2?2*(1-pnorm(Math.sqrt(x))):Math.exp(-x/2);for(let j=k%2?3:4;j<=k;j+=2)t+=2*dchi(x,j);return Math.min(1,t)} // upper tail

const mean=a=>{const b=a.filter(v=>v!==null);return b.reduce((s,v)=>s+v,0)/b.length};

/* ---- svg plot: draws at the width it is given ---- */
const T=(x,y,s,c='',a='start',st='')=>`<text x="${x}" y="${y}" text-anchor="${a}" class="${c}" ${st?`style="${st}"`:''}>${s}</text>`;
class Plot{
  constructor(svg,o){Object.assign(this,{l:52,r:14,t:30,b:44},o);this.svg=svg;this.w=svg.clientWidth||600;this.h=o.h||300;this.s='';
    const[a,b]=o.x,[c,d]=o.y;this.X=v=>this.l+(v-a)/(b-a)*(this.w-this.l-this.r);this.Y=v=>this.h-this.b-(v-c)/(d-c)*(this.h-this.t-this.b)}
  add(h){this.s+=h;return this}
  axes(xt,yt,xl,yl,yc='var(--mut)',fx=String,fy=v=>String(v).replace('-','−')){
    for(const v of yt)this.add(`<path d="M${this.l} ${this.Y(v)}H${this.w-this.r}" stroke="var(--line)"/>`+T(this.l-8,this.Y(v)+5,fy(v),'','end'));
    for(const v of xt)this.add(T(this.X(v),this.h-this.b+20,fx(v),'','middle'));
    return this.add(T((this.l+this.w-this.r)/2,this.h-4,xl,'','middle')+T(4,16,yl,'hd','start',`fill:${yc}`))}
  curve(f,col,w=3.5,a=this.x[0],b=this.x[1],ex=''){let d='';for(let i=0;i<=120;i++){const v=a+(b-a)*i/120;d+=(i?'L':'M')+this.X(v).toFixed(1)+' '+this.Y(f(v)).toFixed(1)}return this.add(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" ${ex}/>`)}
  band(f,g,col){let d='';for(let i=0;i<=60;i++){const v=this.x[0]+(this.x[1]-this.x[0])*i/60;d+=(i?'L':'M')+this.X(v)+' '+this.Y(f(v))}for(let i=60;i>=0;i--){const v=this.x[0]+(this.x[1]-this.x[0])*i/60;d+='L'+this.X(v)+' '+this.Y(g(v))}return this.add(`<path d="${d}Z" style="fill:${col};opacity:.2"/>`)}
  dot(x,y,r,col,ex=''){return this.add(`<circle cx="${this.X(x)}" cy="${this.Y(y)}" r="${r}" style="fill:${col}" ${ex}/>`)}
  rect(x0,y0,x1,y1,col,ex=''){return this.add(`<rect x="${this.X(x0)}" y="${this.Y(y1)}" width="${Math.max(0,this.X(x1)-this.X(x0))}" height="${Math.max(0,this.Y(y0)-this.Y(y1))}" style="fill:${col}" ${ex}/>`)}
  done(clip){this.svg.setAttribute('viewBox',`0 0 ${this.w} ${this.h}`);this.svg.style.height=this.h+'px';this.svg.innerHTML=this.s}
}
/* canvas sized for the screen; returns ctx in css pixels. Colours are read from the page tokens. */
function cv(c,h){const w=c.clientWidth,d=Math.min(devicePixelRatio||1,2);c.width=w*d;c.height=h*d;c.style.height=h+'px';const g=c.getContext('2d');g.scale(d,d);return[g,w]}
const probe=document.createElement('i');probe.hidden=true;document.documentElement.append(probe);
const tok=n=>{probe.style.color=`var(--${n})`;return getComputedStyle(probe).color};
/* mount: html, then draw() now, on resize and on input */
const redraws=new Set();
function mount(name,html,setup){const el=$(`[data-w=${name}]`);if(!el)return;el.innerHTML=html;const draw=setup(el);let w=0;
  const f=()=>{if(el.clientWidth)draw()};el.addEventListener('input',f);redraws.add(f);
  const ro=new ResizeObserver(()=>{if(el.clientWidth!==w){w=el.clientWidth;f()}});ro.observe(el)}
const range=(id,lab,min,max,step,v)=>`<label>${lab}<span data-s="${id}"></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`;
const val=id=>+document.getElementById(id).value,chk=id=>document.getElementById(id).checked,show=(id,t)=>{$(`[data-s="${id}"]`).textContent=t};
const out=(...a)=>a.map(([l,v,c=''])=>`<div>${l}<b class="${c}">${v}</b></div>`).join('');
const press=(box,b)=>$$('button',box).forEach(x=>x.setAttribute('aria-pressed',x===b));

/* ---- linear regression by least squares; X is an array of columns, intercept added ---- */
function ols(X,y){const n=y.length,Z=[new Array(n).fill(1),...X],k=Z.length,A=Z.map(a=>Z.map(b=>{let s=0;for(let i=0;i<n;i++)s+=a[i]*b[i];return s})),c=Z.map(a=>{let s=0;for(let i=0;i<n;i++)s+=a[i]*y[i];return s});
  const V=inv(A),b=V.map(r=>r.reduce((s,v,j)=>s+v*c[j],0)),f=y.map((_,i)=>b.reduce((s,v,j)=>s+v*Z[j][i],0));let sse=0,my=mean(y),sst=0;y.forEach((v,i)=>{sse+=(v-f[i])**2;sst+=(v-my)**2});const s2=sse/(n-k);
  return{b,V,f,sse,sst,s:Math.sqrt(s2),se:V.map((r,i)=>Math.sqrt(r[i]*s2)),r2:1-sse/sst,k,n,aic:n*Math.log(sse/n)+n*(Math.log(2*Math.PI)+1)+2*(k+1),bic:n*Math.log(sse/n)+n*(Math.log(2*Math.PI)+1)+Math.log(n)*(k+1)}}
/* restricted cubic spline basis (Harrell), without the intercept */
const cube=u=>u>0?u*u*u:0;
const rcsCols=(x,k)=>{const K=k.length,a=k[K-2],z=k[K-1],d=(z-k[0])**2;return[x,...Array.from({length:K-2},(_,j)=>x.map(v=>(cube(v-k[j])-cube(v-a)*(z-k[j])/(z-a)+cube(v-z)*(a-k[j])/(z-a))/d))]};
const pct=(x,q)=>{const s=[...x].sort((a,b)=>a-b),h=(s.length-1)*q,i=Math.floor(h);return s[i]+(h-i)*((s[i+1]??s[i])-s[i])};
const KQ={3:[.1,.5,.9],4:[.05,.35,.65,.95],5:[.05,.275,.5,.725,.95],6:[.05,.23,.41,.59,.77,.95],7:[.025,.1833,.3417,.5,.6583,.8167,.975]};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rnorm=u=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(2*Math.PI*u());
