// Shared renderers for the comparison page and the Figma boards.
const paint=(s,p,a)=>s.replaceAll('{p}',p).replaceAll('{a}',a);
const mark=(k,p,a,size,cls='')=>`<svg class="${cls}" viewBox="0 0 96 96" ${size?`width="${size}" height="${size}"`:''} role="img" aria-label="Concept ${k} symbol">${paint(MARKS[k],p,a)}</svg>`;
const logo=k=>LOGOS.find(l=>l.k===k), palOf=k=>PALS.find(p=>p.k===k);
const fit=(w,x,y,h,byWidth)=>{const [a,b,c,d]=WM[w].b,s=byWidth?byWidth/(c-a):h/(d-b);return{w:(c-a)*s,h:(d-b)*s,g:c=>`<path transform="translate(${x-a*s} ${y-b*s}) scale(${s})" d="${WM[w].d}" fill="${c}"/>`}};
function lockup(k,kind,p,a,h){
 const l=logo(k),m=paint(MARKS[k],p,a);let W,H=96,s='';
 if(kind==='en'){const t=fit(l.en,120,29,38);W=120+t.w;s=m+t.g(p)}
 else if(kind==='ar'){const t=fit(l.ar,0,3,90);W=t.w+122;s=t.g(p)+`<g transform="translate(${t.w+24} 0)">${m}</g>`}
 else{const t=fit(l.ar,0,0,63),e=fit(l.en,0,0,0,t.w);const y=96-e.h;const e2=fit(l.en,0,y,0,t.w);W=t.w+122;s=t.g(p)+e2.g(p)+`<g transform="translate(${t.w+24} 0)">${m}</g>`}
 return `<svg class="lock" viewBox="0 0 ${W.toFixed(1)} ${H}" overflow="visible" ${h?`height="${h}" width="${(W*h/H).toFixed(1)}"`:''} role="img" aria-label="${kind==='en'?'MAHFAZTY':kind==='ar'?'محفظتي':'محفظتي MAHFAZTY'}">${s}</svg>`}
const vars=(p,m)=>{const x=PAL[p+m];return Object.entries(x.t).map(([k,v])=>`--${k}:#${v}`).concat(x.c.map((v,i)=>`--c${i+1}:#${v}`)).join(';')};
const markCols=(p,m)=>{const t=PAL[p+m].t;return m==='d'?['#'+t.tx,'#'+(p==='B'?'38BDF8':t.pr)]:['#'+(p==='D'?t.tx:p==='B'?'172554':t.pr),'#'+({A:'C39A4E',B:'2563EB',C:'B99A5B',D:'B08D4E'})[p]]};
const T={en:{hi:'Good morning, Salma',nw:'Net worth',as:'Total assets',li:'Total liabilities',mo:'this month',add:'you added',mk:'from the market',perf:'Net worth over 12 months',put:'Money you put in',al:'What you own',est:'estimate',mkt:'Markets',att:'Worth a look',btn:'Add an asset',btn2:'Record a transaction',tag:'Sample data',gap:'No May snapshot',
 cls:['Real estate','Gold','Stocks','Funds','Cash','Silver'],gold:'Gold 21K, per gram',gs:'Updated 2:30 PM, delayed',fund:'Money market fund unit',fs:'Last price 3 days ago',stale:'Not current',a1:'Your flat was last valued 7 months ago.',a1b:'Update valuation',a2:'47% of your assets are in one property.',mon:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],cur:'EGP',nav:['Overview','Assets','Transactions','Markets','Assistant']},
ar:{hi:'صباح الخير يا سلمى',nw:'صافي ثروتك',as:'إجمالي أصولك',li:'إجمالي التزاماتك',mo:'هذا الشهر',add:'أضفتها أنت',mk:'من حركة السوق',perf:'صافي ثروتك خلال 12 شهرًا',put:'الأموال التي أضفتها',al:'توزيع أصولك',est:'تقديري',mkt:'الأسواق',att:'يستحق نظرة',btn:'أضف أصلًا',btn2:'سجّل معاملة',tag:'بيانات تجريبية',gap:'لا توجد لقطة لشهر مايو',
 cls:['عقارات','ذهب','أسهم','صناديق','نقد','فضة'],gold:'ذهب عيار 21، للجرام',gs:'آخر تحديث 2:30 م، متأخر',fund:'وثيقة صندوق نقدي',fs:'آخر سعر منذ 3 أيام',stale:'غير محدّث',a1:'آخر تقييم لشقتك كان منذ 7 أشهر.',a1b:'حدّث التقييم',a2:'47% من أصولك في عقار واحد.',mon:['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'],cur:'ج.م',nav:['نظرة عامة','الأصول','المعاملات','الأسواق','المساعد']}};
const VAL=[2400000,1150000,620000,480000,365000,85000],PCT=[47,23,12,9,7,2],nf=n=>n.toLocaleString('en-US');
const NW=[3620,3655,3710,3705,null,3820,3905,3960,4040,4110,4215,4350],PUT=[3620,3640,3665,3690,3715,3760,3800,3840,3880,3930,3980,4040];
const X=i=>i/11*100,Y=v=>100-(v-3400)/10;
const num=s=>`<bdi dir="ltr">${s}</bdi>`;
function chart(t){
 const seg=(a,b)=>NW.slice(a,b).map((v,i)=>`${i?'L':'M'}${X(a+i).toFixed(2)} ${Y(v)}`).join('');
 return `<div class="plot" dir="ltr" tabindex="0" role="img" aria-label="${t.perf}: 3.62M to 4.35M. ${t.gap}.">
 <div class="grid">${[4400,4000,3600].map(v=>`<i style="top:${Y(v)}%"><b>${(v/1000).toFixed(1)}M</b></i>`).join('')}</div>
 <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${PUT.map((v,i)=>`${i?'L':'M'}${X(i).toFixed(2)} ${Y(v)}`).join('')}" class="put"/><path d="M${X(3)} ${Y(3705)}L${X(5)} ${Y(3820)}" class="gap"/><path d="${seg(0,4)}${seg(5,12)}" class="nw"/></svg>
 <u style="left:${X(11)}%;top:${Y(4350)}%"></u><em class="gapl" style="left:${X(4)}%">${t.gap}</em><div class="tip" hidden></div></div>
 <div class="mons" dir="ltr">${[0,3,6,9,11].map(i=>`<span>${t.mon[i]}</span>`).join('')}</div>
 <div class="key"><span><i class="k1"></i>${t.nw}</span><span><i class="k2"></i>${t.put}</span></div>`}
function donut(t){let a=0;const R=40,C=2*Math.PI*R;
 return `<svg class="donut" viewBox="0 0 100 100" role="img" aria-label="${t.al}">${PCT.map((p,i)=>{const o=`<circle cx="50" cy="50" r="${R}" fill="none" stroke="var(--c${i+1})" stroke-width="15" stroke-dasharray="${(p/100*C-1.2).toFixed(2)} ${C}" stroke-dashoffset="${(-a/100*C).toFixed(2)}" transform="rotate(-90 50 50)"/>`;a+=p;return o}).join('')}</svg>`}
function dash(p,m,lang,k,compact){const t=T[lang],[cp,ca]=markCols(p,m);
 const up='<span class="ar" aria-hidden="true">▲</span>';
 return `<div class="dash ${compact?'compact':''}" dir="${lang==='ar'?'rtl':'ltr'}" lang="${lang}" style="${vars(p,m)}">
 <div class="top">${lockup(k,lang==='ar'?'ar':'en',cp,ca,compact?22:26)}<span class="nav">${t.nav.map((n,i)=>`<span class="${i?'':'on'}">${n}</span>`).join('')}</span><span class="pill">${t.cur}</span><span class="pill q">${t.tag}</span></div>
 <div class="hero"><div><p class="lab">${compact?'':t.hi+' · '}${t.nw}</p><p class="big">${num('4,350,000')} <small>${t.cur}</small></p>
 <p class="ok">${up} ${num('+135,000')} (${num('+3.2%')}) ${t.mo}</p><p class="sub">${num('+60,000')} ${t.add} · ${num('+75,000')} ${t.mk}</p></div>
 <dl><div><dt>${t.as}</dt><dd>${num('5,100,000')}</dd></div><div><dt>${t.li}</dt><dd>${num('−750,000')}</dd></div></dl></div>
 <div class="cols"><section class="c"><div class="hd"><h4>${t.perf}</h4><span class="flt" dir="ltr">${(compact?['1M','6M','1Y','ALL']:['1D','1W','1M','3M','6M','YTD','1Y','ALL']).map(x=>`<span class="${x==='1Y'?'on':''}">${x}</span>`).join('')}</span></div>${chart(t)}</section>
 <section class="c"><h4>${t.al}</h4><div class="al">${donut(t)}<ul>${VAL.map((v,i)=>`<li><i style="background:var(--c${i+1})"></i><span>${t.cls[i]}${i?'':` <small>${t.est}</small>`}</span><b>${num(PCT[i]+'%')}</b><b class="v">${num(nf(v))}</b></li>`).join('')}</ul></div></section></div>
 ${compact?'':`<div class="cols"><section class="c"><h4>${t.mkt}</h4>
 <div class="row"><span>${t.gold}<small>${t.gs}</small></span><b>${num('5,000')}</b><b class="ok">${up} ${num('+25 (+0.5%)')}</b></div>
 <div class="row"><span>${t.fund}<small>${t.fs}</small></span><b>${num('12.40')}</b><b class="wr">◷ ${t.stale}</b></div></section>
 <section class="c"><h4>${t.att}</h4><div class="row"><span>${t.a1}</span><b class="lnk">${t.a1b}</b></div><div class="row"><span>${t.a2}</span></div></section></div>`}
 <div class="btns"><span class="btn">${t.btn}</span><span class="btn s">${t.btn2}</span></div></div>`}
function logoBlock(l,p){const [lp,la]=markCols(p,'l'),[dp,da]=markCols(p,'d'),L=PAL[p+'l'].t,D=PAL[p+'d'].t;
 const g=[...Array(12)].map((_,i)=>`<path d="M${4+i*8} 0V96M0 ${4+i*8}H96"/>`).join('');
 return `<article class="lg" id="logo-${l.k}"><div class="hero2" style="background:#${D.bg}">${mark(l.k,dp,da)}</div>
 <div class="txt"><h3>${l.k}. ${l.n}</h3><p class="say">${l.say}</p><p>${l.mean}</p>
 <dl><div><dt>Geometry</dt><dd>${l.geo}</dd></div><div><dt>Colour</dt><dd>${l.col}</dd></div><div><dt>Wordmark</dt><dd>${l.type}</dd></div><div><dt>Small sizes</dt><dd>${l.small}</dd></div><div><dt>Watch out for</dt><dd>${l.risk}</dd></div></dl></div>
 <div class="tests"><figure style="background:#${L.bg};color:${lp}"><svg class="con" viewBox="0 0 96 96" aria-hidden="true"><g class="gl">${g}</g>${paint(MARKS[l.k],lp,la)}</svg><figcaption style="color:#${L.t2}">Construction, 8-unit grid</figcaption></figure>
 <figure class="sz" style="background:#fff;color:#333"><div>${[64,40,24,16].map(s=>mark(l.k,lp,la,s)).join('')}</div><figcaption>64, 40, 24 and 16 px</figcaption></figure>
 <figure style="background:#fff;color:#333"><div>${mark(l.k,'#000','#000',56)}<span class="inv">${mark(l.k,'#fff','#fff',56)}</span>${mark(l.k,lp,lp,56)}</div><figcaption>Black, white and one colour</figcaption></figure>
 <figure style="background:#${L.bg};color:#${L.t2}"><div><span class="app" style="background:#${D.bg}">${mark(l.k,dp,da,48)}</span><span class="app" style="background:#fff">${mark(l.k,lp,la,48)}</span></div><figcaption>App icon, dark and light</figcaption></figure></div>
 <div class="locks"><figure style="background:#${L.bg};color:#${L.t2}">${lockup(l.k,'ar',lp,la,52)}<figcaption>Arabic first</figcaption></figure><figure style="background:#${D.bg};color:#${D.t2}">${lockup(l.k,'bi',dp,da,64)}<figcaption>Bilingual</figcaption></figure><figure style="background:#${L.bg};color:#${L.t2}">${lockup(l.k,'en',lp,la,46)}<figcaption>English first</figcaption></figure></div></article>`}
function palBlock(p,k){const sw=m=>`<div class="roles" style="${vars(p.k,m)};background:var(--bg);color:var(--tx)"><h4>${m==='l'?'Light':'Dark'} tokens</h4><ul>${ROLES.map(([r,n])=>`<li><i style="background:var(--${r})"></i><span>${n}<small>#${PAL[p.k+m].t[r]}${CONTRAST[p.k+m][r]?` · ${CONTRAST[p.k+m][r]}:1`:r==='pr'?` · ${CONTRAST[p.k+m].btn}:1`:''}</small></span></li>`).join('')}</ul></div>`;
 return `<article class="pl" id="palette-${p.k}"><div class="strip">${p.hex.map((h,i)=>`<span style="background:#${h};color:${['F4F6F8','E2E8F0','FFFFFF','D8C9A7','F5F3EC','A7A7A7','C6A66B','FAFAF8','D9B979','38BDF8','70A98B','39B99B'].includes(h)?'#111':'#fff'}">${p.names[i]}<b>#${h}</b></span>`).join('')}</div>
 <div class="ptx"><div><h3>${p.k}. ${p.n}</h3><p class="mood">${p.mood}</p></div><p><b>Works because.</b> ${p.good}</p><p><b>Costs you.</b> ${p.bad}</p></div>
 <div class="pair">${dash(p.k,'l','en',k,1)}${dash(p.k,'d','ar',k,1)}</div><div class="pair">${sw('l')}${sw('d')}</div></article>`}
const scoreTable=()=>`<div class="scroll"><table class="score"><thead><tr><th>Criterion</th>${PALS.map(p=>`<th>${p.k}. ${p.n}</th>`).join('')}</tr></thead><tbody>${CRIT.map((c,i)=>`<tr><th>${c}</th>${PALS.map(p=>`<td><span class="dots" aria-label="${p.s[i]} of 5">${'●'.repeat(p.s[i])}<i>${'●'.repeat(5-p.s[i])}</i></span></td>`).join('')}</tr>`).join('')}<tr class="tot"><th>Total of 45</th>${PALS.map(p=>`<td>${p.s.reduce((a,b)=>a+b)}</td>`).join('')}</tr></tbody></table></div>`;
const typeBlock=()=>TYPES.map(t=>`<article class="ty${t.pick?' pick':''}"><h3>${t.n}${t.pick?' <mark>Recommended</mark>':''}</h3><div class="spec"><p dir="rtl" lang="ar" style="font-family:${t.h},sans-serif" class="s1">صافي ثروتك اليوم</p><p style="font-family:${t.h},sans-serif" class="s1">Your net worth today</p><p dir="rtl" lang="ar" style="font-family:${t.b},sans-serif">اشتريت 25 جرام ذهب 21K بسعر تقديري، وآخر تحديث للأسعار كان اليوم.</p><p style="font-family:${t.b},sans-serif">You bought 25 grams of 21K gold. Prices were last updated today.</p><div class="nums" style="font-family:${t.b},sans-serif"><span>4,350,000.00</span><span>1,111,111.11</span><span>−750,000.00</span></div></div><p class="note">${t.note}</p></article>`).join('');
const tagBlock=()=>`<ol class="tags">${TAGS.map(t=>`<li class="${t[3]?'pick':''}"><div><b>${t[0]}</b>${t[3]?' <mark>Primary</mark>':''}<span dir="rtl" lang="ar">${t[1]}</span></div><p>${t[2]}</p></li>`).join('')}</ol>`;
