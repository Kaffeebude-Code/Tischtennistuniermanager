import {roundBreaks} from './rules.js';

// The display only presents a committed order. It never draws or changes a rank.
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const amount = points => points.toLocaleString('de-DE',{maximumFractionDigits:8});
const pts = n => amount(n)+(n===1?' Punkt':' Punkte');
const medals = ['', 'Gold', 'Silber', 'Bronze'];
const lot = () => '<small class="lot">Losentscheid</small>';
const icons = {
  full:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  previous:'M15 5l-7 7 7 7', next:'M9 5l7 7-7 7',
  again:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  pause:'M8 5v14m8-14v14',play:'M7 4v16l12-8z',
  overview:'M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10',
  podium:'M4 19V9h5m0 10V4h6v15m0-7h5v7H4',
  trophy:'M6 4h12v3c0 12-12 12-12 0V4ZM6 6H2q0 6 6 7m10-7h4q0 6-6 7m-4 3v4m-5 0h10'
};
const icon = value => `<svg viewBox="0 0 24 24" class="aw-icon" aria-hidden="true"><path d="${icons[value]}"/></svg>`;
function action(key,text,primary=false){
  return `<button data-action="${key}" ${key==='full'?'id="full"':''} class="aw-action ${primary?'primary':''}" aria-label="${text}" title="${text}">
    ${key==='next'?'':icon(key)}<span>${text}</span>${key==='next'?icon(key):''}</button>`;
}
const top = (title,context,side='') => `<div class="aw-top">
  <img src="logo.png" width="70" height="70" alt="Vereinswappen">
  <div class="aw-brand"><div class="aw-context">${esc(context)}</div><h1>${esc(title)}</h1></div>
  ${side}${action('full','Vollbild')}</div>`;

function nav(place,n,operator=false){
  if(place===0) return action('podium','Zum Podium',true);
  const back=place<n?action('previous','Zurück'):'';
  return back+(place>1?action('next',operator?'Platz '+(place-1)+' zeigen':'Nächster Platz',true)
      :action('overview','Gesamtübersicht',true));
}

export function controls(state){
  const n=state.players.length, place=state.place??n;
  return `<section class="control aw-control">
    <div class="aw-step">${icon('trophy')}<div><strong>${place===0?'Gesamtübersicht':'Siegerehrung · Platz '+place}</strong>
    <div class="aw-hint">Weiter mit der Leertaste oder Bild ↓</div></div></div>
    ${place<n?action('again','Neu zeigen'):''}
    ${nav(place,n,true)}</section>`;
}

// Each medal has a cut edge, a recessed face and two embossed laurel branches.
function medal(rank){
  const branch = [0,1,2,3,4,5,6].map(i=>`<g transform="rotate(${i*13} 60 60)">
    <path d="M25 67Q19 63 21 55Q26 60 25 67ZM26 68Q30 65 30 60Q26 61 26 68Z"/></g>`).join('');
  return `<svg class="aw-medal" aria-hidden="true" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="disc${rank}" x1=".2" y1="0" x2=".8" y2="1">
        <stop stop-color="var(--shine)"/><stop offset=".44" stop-color="var(--base)"/>
        <stop offset=".77" stop-color="var(--shine)"/><stop offset="1" stop-color="var(--base)"/>
      </linearGradient>
    </defs>
    <circle cx="60" cy="61" r="56" fill="var(--shade)"/>
    <circle cx="60" cy="59" r="55" fill="url(#disc${rank})"/>
    <circle cx="60" cy="59" r="50" stroke="var(--shade)" stroke-dasharray=".9 2.8" stroke-width="4" fill="none" opacity=".8"/>
    <circle cx="60" cy="59" r="45" stroke="var(--shine)" stroke-width="2" fill="none"/>
    <g fill="var(--metal-ink)" opacity=".72">
      <g transform="rotate(-78 60 60)">${branch}</g>
      <g transform="translate(120) scale(-1 1) rotate(-78 60 60)">${branch}</g>
    </g>
    <path d="M60 18l2 5 6 1-4 4 1 6-5-3-5 3 1-6-4-4 6-1Z" fill="var(--metal-ink)"/>
    <text x="60" y="76" font-size="50" font-weight="850" fill="var(--metal-ink)" text-anchor="middle">${rank}</text>
  </svg>`;
}

function player(state, standings, rank, isPodium){
  const {ids,total,tied}=standings, id=ids[rank-1];
  return `<div class="aw-person ${tied.has(id)?'aw-by-lot':''}">
    ${tied.has(id)?lot():''}
    <div class="aw-identity"><h2 class="${isPodium?'pod-name':'aw-name'}">${esc(state.players[id].name)}</h2>
    <strong>${pts(total[id])}</strong></div></div>`;
}

function podium(state, standings, place){
  const order=standings.ids.length===2?[2,1]:[2,1,3];
  return `<div class="aw-podium" aria-live="polite">${order.map(rank=>{
    const revealed=rank>=place;
    return `<div class="aw-tier rank-${rank} ${revealed?'aw-lit':'aw-wait'} ${rank===place?'aw-latest':''}">
      ${revealed?player(state,standings,rank,true):''}
      <div class="aw-block" aria-label="Platz ${rank} · ${medals[rank]}">
        ${revealed?medal(rank):`<b>${rank}</b>`}<span>${medals[rank]}</span>
      </div>
    </div>`;
  }).join('')}</div>`;
}

function overview(state,{ids,total,tied}){
  return `<div class="aw-leaderboard">${ids.map((id,i)=>`<div class="aw-result">
    <b>${i+1}</b><div>${esc(state.players[id].name)} ${tied.has(id)?lot():''}</div>
    <strong>${amount(total[id])} <small>Pkt.</small></strong></div>`).join('')}</div>`;
}

export function ceremony(state, standings){
  const n=state.players.length, place=state.place??n;
  const content=place===0?overview(state,standings):place<=3?podium(state,standings,place)
    :`<div class="aw-solo aw-latest" aria-live="polite"><div class="place">Platz ${place}</div>${player(state,standings,place,false)}</div>`;
  const lotteryNotice=standings.tied.size
    ?'<div class="aw-lot-notice" role="status">Hinweis: Bei Punktgleichheit wurde die Reihenfolge durch Losentscheid festgelegt.</div>':'';
  return `<div class="aw-frame ${!place?'aw-all':''}">
    ${top(state.title,place===0?'Endstand':'Siegerehrung')}
    <div class="aw-center">${content}</div>
    <div class="aw-bottom">
      <div class="aw-captions">
        <div class="aw-caption">${place===0?n+' Teilnehmer':place===1?'Herzlichen Glückwunsch!':'Platz '+place+' von '+n}</div>
        ${lotteryNotice}
      </div>
      ${pagerButtons()}
      <div class="aw-nav">${nav(place,n)}</div>
    </div></div>`;
}

const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function celebrate(root, delay){
  const canvas=document.createElement('canvas');
  if(!canvas.getContext || !window.requestAnimationFrame) return;
  canvas.className='aw-fetti';
  canvas.setAttribute('aria-hidden','true');
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  root.appendChild(canvas);
  const dpr=Math.min(window.devicePixelRatio || 1,2);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  canvas.width=w*dpr; canvas.height=h*dpr; ctx.scale(dpr,dpr);
  const paper=Array.from({length:148},(_,i)=>({
    side:i%2,vx:.04+Math.random()*.37,vy:1.55+Math.random()*.71,
    spin:Math.random()*11+5,fall:Math.random()*.48,phase:Math.random()*Math.PI,
    size:(.006+.006*Math.random())*Math.min(w,h),
    color:['#ffce60','#fffae8','#5bdeb0','#ff906c','#ffe19f'][i%5]
  }));
  const start=performance.now()+delay;
  function draw(now){
    if(!canvas.isConnected)return;
    const time=(now-start)/1000;
    if(time>4||reduced()){canvas.remove();return}
    ctx.clearRect(0,0,w,h);
    for (const p of paper){
      const t=time-p.fall;
      if(t<0)continue;
      const x=(p.side?w:0)+(p.side?-w:w)*(p.vx*(1-Math.exp(-1.3*t))+.026*Math.sin(p.phase+t*4));
      const y=h*(.89-p.vy*t+1.07*t*t)+Math.cos(p.phase+t*5)*9;
      if(y<-20||y>h+20)continue;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(p.phase+p.spin*t);
      ctx.fillStyle=p.color;
      ctx.fillRect(-p.size*.32,-p.size*.7,p.size*.64,p.size*1.4*Math.cos(p.spin*.48*t));
      ctx.restore();
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

function pagerButtons(){
  const btn=(key,label)=>`<button data-page="${key}" aria-label="${label}" title="${label}">${icon(key)}</button>`;
  return `<div class="aw-pager" hidden>${btn('previous','Vorige Seite')}<strong></strong>${btn('next','Nächste Seite')}${btn('pause','Seitenwechsel pausieren')}</div>`;
}

// Keep the current board page across each incoming score change.
let boardKey='', index=0, paused=false, due=0, detach=()=>{}, lastPlace=null;
function board(root,state){
  const round=state?.rounds.at(-1),grid=root.querySelector('.grid'),list=root.querySelector('.ranking table');
  const names=i=>esc(state.players[i].name);
  const n=round?.matches.length||0;
  const done=grid?.querySelectorAll('.complete').length||0;
  const progress=n?`<div class="aw-progress"><b>${done} / ${n}</b> gewertet<div><i style="width:${100*done/n}%"></i></div></div>`:'';
  const {byes,out}=round?roundBreaks(round):{byes:[],out:[]};
  const pauses=round?[
    byes.length?`<span><b>${byes.length===1?'Freilos':'Freilose'}</b> ${byes.map(names).join(', ')}</span>`:'',
    out.length?`<span><b>Aussetzend</b> ${out.map(names).join(', ')}</span>`:''
  ].join(''):'';
  const label=round?'Runde '+state.rounds.length+(round.done?' · abgeschlossen':''): 'Teilnehmeransicht';
  root.innerHTML=`<div class="aw-frame aw-board">
    ${top(state?.title || 'Tischtennis',label,progress)}
    ${pauses?`<div class="aw-rest">${pauses}</div>`:''}
    <div class="aw-center"></div>
    <div class="aw-bottom"><div class="aw-caption">${round?'Begegnungen':'Turniervorbereitung'}</div>
      ${pagerButtons()}
      <div class="aw-n">${state?state.players.length+' Teilnehmer':''}</div>
    </div></div>`;
  const center=root.querySelector('.aw-center');
  if(grid)center.appendChild(grid);
  else center.innerHTML=`<div class="aw-idle">${icon('trophy')}<strong>${state?'Die Auslosung steht noch aus.':'Das Turnier wird vorbereitet.'}</strong></div>`;
  if(list){
    const standings=document.createElement('div');
    standings.className='aw-leaderboard';
    for (const tr of [...list.rows].slice(1)){
      const [rank,person,points]=[...tr.cells].map(el=>esc(el.textContent.trim()));
      standings.insertAdjacentHTML('beforeend',`<div class="aw-result"><b>${rank}</b><div>${person}</div><strong>${points} <small>Pkt.</small></strong></div>`);
    }
    center.appendChild(standings);
  }
}

function paginate(root,key,isLive){
  if(key!==boardKey){boardKey=key;index=0;paused=false;due=0}
  const frame=root.querySelector('.aw-frame'), center=root.querySelector('.aw-center');
  const pager=frame.querySelector('.aw-pager'), caption=frame.querySelector('.aw-caption');
  const groups=[...center.querySelectorAll('.grid,.aw-leaderboard')];
  if(!groups.length)return;
  let pages=[],timer,reset;
  const signal=new AbortController();
  function show(n){
    clearTimeout(timer);
    if(!pages.length || !root.contains(frame))return;
    index=(n+pages.length)%pages.length;
    const page=pages[index];
    for(const group of groups){
      group.hidden=group!==page.group;
      if(!group.hidden)for(const row of group.children)row.hidden=!page.refs.includes(row);
    }
    if(isLive)caption.textContent=page.group.classList.contains('grid')?'Begegnungen':'Gesamtrangliste';
    pager.hidden=pages.length===1;
    pager.querySelector('strong').textContent=(index+1)+' / '+pages.length;
    const toggle=pager.querySelector('[data-page="pause"]');
    toggle.innerHTML=icon(paused?'play':'pause');
    toggle.title=paused?'Automatisch weiterblättern':'Seitenwechsel pausieren';
    toggle.setAttribute('aria-label',toggle.title);
    center.scrollTop=0;
    if(!paused&&pages.length>1){
      // Re-rendering after a point is entered must not restart the rotation.
      if(!due)due=Date.now()+15000;
      timer=setTimeout(()=>{due=0;show(index+1)},Math.max(0,due-Date.now()));
    }else due=0;
  }
  function layout(){
    if(!root.contains(frame))return;
    pages=[];
    for(const group of groups){
      group.hidden=false;
      for(const row of group.children)row.hidden=false;
    }
    // Measure rendered rows, including long names and manual match scores.
    const available=Math.max(1,center.clientHeight-2);
    for(const group of groups){
      const items=[...group.children];
      const style=getComputedStyle(group);
      const count=Math.max(1,style.gridTemplateColumns.split(' ').length);
      const gap=parseFloat(style.rowGap)||0;
      let used=0,refs=[];
      for(let i=0;i<items.length;i+=count){
        const row=items.slice(i,i+count);
        const height=Math.max(...row.map(el=>el.offsetHeight));
        if(used+height>available && refs.length){
          pages.push({group,refs}); refs=[];used=0;
        }
        refs.push(...row);
        used+=gap+height;
      }
      if(refs.length) pages.push({group,refs});
    }
    show(Math.min(index,pages.length-1));
  }
  const move=delta=>{paused=true;show(index+delta)};
  pager.onclick=event=>{
    const action=event.target.closest('button')?.dataset.page;
    if(action==='pause'){paused=!paused;show(index)}
    if(action==='next')move(1);
    if(action==='previous')move(-1);
  };
  if(isLive)window.addEventListener('keydown',e=>{
    if(pages.length<2||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
    const delta=({ArrowLeft:-1,PageUp:-1,ArrowRight:1,PageDown:1})[e.key];
    if(delta){e.preventDefault();move(delta)}
  },{signal:signal.signal});
  window.addEventListener('resize',()=>{clearTimeout(reset);reset=setTimeout(layout,80)},{signal:signal.signal});
  detach=()=>{clearTimeout(timer);clearTimeout(reset);signal.abort()};
  layout();
}

export function postRender(state){
  if(!document.body.classList.contains('screen'))return;
  detach();detach=()=>{};
  const root=document.querySelector('#app');
  if(!state?.final){
    lastPlace=null;
    board(root,state);
    paginate(root,(state?.title??'')+'|'+(state?.rounds.length??0)+'|'+!!state?.showRank,true);
    return;
  }
  const place=state.place??state.players.length;
  const previous=lastPlace;
  lastPlace=place;
  if(place===0){paginate(root,'final|'+state.title,false);return}
  boardKey='';
  const frame=root.querySelector('.aw-frame');
  if(!frame||reduced()||previous!==null&&place>=previous)return;
  frame.classList.add('aw-arrive');
  const tie=frame.querySelector('.aw-latest .aw-by-lot');
  if(tie)frame.classList.add('aw-suspense');
  if(place===1)celebrate(frame,tie?880:180);
}
