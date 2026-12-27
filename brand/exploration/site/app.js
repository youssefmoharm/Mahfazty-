{
const $=i=>document.getElementById(i);let S={logo:'A',pal:'A',mode:'l',lang:'en'};
try{const s=JSON.parse(localStorage.mahfaztyPick||'{}');for(const k in S)if({logo:/^[A-F]$/,pal:/^[A-D]$/,mode:/^[ld]$/,lang:/^(en|ar)$/}[k].test(s[k]))S[k]=s[k]}catch{}
const grp=(key,name,opts)=>`<fieldset><legend>${name}</legend><div class="o">${opts.map(([v,h,l])=>`<button type="button" data-k="${key}" data-v="${v}" aria-label="${l}" title="${l}">${h}</button>`).join('')}</div></fieldset>`;
$('ctl').innerHTML=grp('logo','Logo',LOGOS.map(l=>[l.k,mark(l.k,'currentColor','currentColor',26),`${l.k}. ${l.n}`]))+grp('pal','Palette',PALS.map(p=>[p.k,`<span class="sw">${p.hex.slice(0,4).map(h=>`<i style="background:#${h}"></i>`).join('')}</span>`,`${p.k}. ${p.n}`]))+grp('mode','Theme',[['l','Light','Light theme'],['d','Dark','Dark theme']])+grp('lang','Language',[['en','English','English'],['ar','العربية','Arabic']]);
let lastPal,lastLogo;
function draw(){
 document.querySelectorAll('#ctl button').forEach(b=>b.setAttribute('aria-pressed',S[b.dataset.k]===b.dataset.v));
 const o=S.mode,D=PAL[S.pal+'d'].t,[p,a]=markCols(S.pal,'d');
 $('live').innerHTML=`<div class="stage" style="background:#${D.bg}">${mark(S.logo,p,a,0,'bigm')}${lockup(S.logo,'bi',p,a)}</div>${dash(S.pal,o,S.lang,S.logo)}`;
 if(lastPal!==S.pal)$('lgs').innerHTML=LOGOS.map(l=>logoBlock(l,S.pal)).join('');
 if(lastLogo!==S.logo)$('pls').innerHTML=PALS.map(x=>palBlock(x,S.logo)).join('');
 lastPal=S.pal;lastLogo=S.logo;try{localStorage.mahfaztyPick=JSON.stringify(S)}catch{}}
$('ctl').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S[b.dataset.k]=b.dataset.v;draw()}});
$('copy').addEventListener('click',async()=>{const s=`Approved: logo ${S.logo} (${logo(S.logo).n}) with palette ${S.pal} (${palOf(S.pal).n}).`;try{await navigator.clipboard.writeText(s);$('said').textContent='Copied: '+s}catch{$('said').textContent=s}});
$('score').innerHTML=scoreTable();$('tys').innerHTML=typeBlock();$('tgs').innerHTML=tagBlock();draw();
const tip=(pl,i)=>{const t=pl.querySelector('.tip'),L=T[pl.closest('.dash').lang];t.hidden=i==null;if(i==null)return;t.dataset.i=i;t.style.left=X(i)+'%';t.className='tip'+(i>5?' r':'');t.innerHTML=`<span dir="auto">${L.mon[i]}: ${NW[i]?nf(NW[i]*1000):L.gap}<br>${L.put}: ${nf(PUT[i]*1000)}</span>`};
document.addEventListener('pointermove',e=>{const pl=e.target.closest?.('.plot');document.querySelectorAll('.tip:not([hidden])').forEach(t=>t.parentNode!==pl&&(t.hidden=true));if(pl){const r=pl.getBoundingClientRect();tip(pl,Math.max(0,Math.min(11,Math.round((e.clientX-r.left)/r.width*11))))}});
document.addEventListener('keydown',e=>{const pl=e.target.closest?.('.plot'),d={ArrowLeft:-1,ArrowRight:1}[e.key];if(pl&&d){e.preventDefault();tip(pl,Math.max(0,Math.min(11,+(pl.querySelector('.tip').dataset.i??11)+d)))}});
document.addEventListener('focusout',e=>{const pl=e.target.closest?.('.plot');if(pl)tip(pl,null)});
}
