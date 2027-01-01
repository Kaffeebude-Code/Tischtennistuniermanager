const $ = selector => document.querySelector(selector);
const onDisplay = new URLSearchParams(location.search).has('anzeige');
let tournament = null, selectedRound = null;
const strokes = {
  court:'M4 3H20L22 18H2ZM3 10H21M12 3V18M5 18V21M19 18V21',
  users:'M3 20V18C3 11 15 11 15 18V20M16 5A3 3 0 0 1 16 11M18 14Q22 15 21 20M12.5 7.5A3.5 3.5 0 1 1 5.5 7.5A3.5 3.5 0 1 1 12.5 7.5Z',
  history:'M3 11A9 9 0 1 1 5 18M3 5V11H9M12 7V12L16 14',
  archive:'M3 4H21V9H3ZM5 9V20H19V9M10 13H14',
  folder:'M2 5Q2 4 3 4H9L11 7H20Q22 7 22 9V18Q22 20 20 20H4Q2 20 2 18ZM3 10H21',
  settings:'M3 7H6M11 7H21M3 17H13M18 17H21M11 7A2.5 2.5 0 1 1 6 7A2.5 2.5 0 1 1 11 7M18 17A2.5 2.5 0 1 1 13 17A2.5 2.5 0 1 1 18 17',
  drive:'M4 4H20L22 13V20H2V13ZM2 13H22M6 16.5H7M10 16.5H11',
  undo:'M9 5L3 11L9 17M3 11H15Q21 11 21 17V19',
  display:'M2 4H22V17H2ZM12 17V21M7 21H17',
  close:'M6 6L18 18M6 18L18 6',
  arrow:'M4 12H20M14 6L20 12L14 18',
  file:'M5 3H15L20 8V21H5ZM14 3V9H19M9 13H16M9 17H14'
};
function icon(symbol){
  return `<svg class="desk-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${strokes[symbol]}"/></svg>`;
}
const detail=$('#desk-detail');
function node(type,txt){
  const n=document.createElement(type);
  if(txt!==undefined)n.textContent=txt;
  return n;
}
function showPanel(title,children){
  $('#desk-title').textContent=title;
  $('.detail-content').replaceChildren(...children);
  detail.showModal();
}
function roster(){
  if(!tournament){
    const inputs=[...document.querySelectorAll('#rows input')];
    const next=inputs.find(el=>!el.value.trim())??inputs[0];
    next?.focus();
    next?.scrollIntoView({block:'nearest'});
    return;
  }
  const header=node('tr');
  for(const name of ['Nr.','Name','TTR','Pausen'])header.append(node('th',name));
  const table=node('table'); table.append(header);
  for(const [id,p] of tournament.players.entries()){
    const pauses=tournament.rounds.filter(r=>r.done&&(r.bye===id||r.out.includes(id))).length;
    const row=node('tr');
    for(const val of [id+1,p.name,p.ttr,pauses])row.append(node('td',val));
    table.append(row);
  }
  showPanel('Teilnehmer ('+tournament.players.length+')',[table]);
}
function selectRound(index){
  const history=$('#history');
  if(history){
    history.value=index===null?'':String(index);
    history.dispatchEvent(new Event('change',{bubbles:true}));
  }
  window.scrollTo(0,0);
}
function roundHistory(){
  if(!tournament)return;
  const items=tournament.rounds.map((r,i)=>{
    const choice=node('button');
    const n=r.matches.filter(m=>m.override||m.results.every(Boolean)).length;
    choice.append(node('b','Runde '+(i+1)),node('span',r.done?'Abgeschlossen':n+' von '+r.matches.length+' gewertet'));
    choice.insertAdjacentHTML('beforeend',icon('arrow'));
    choice.onclick=()=>{detail.close();selectRound(r.done?i:null)};
    return choice;
  });
  showPanel('Rundenverlauf',items.reverse());
}
function jump(where){
  if(where==='players')return roster();
  if(where==='rounds')return roundHistory();
  if(selectedRound!==null)selectRound(null);
  window.scrollTo(0,0);
}
function handleKeys(event){
  if(event.defaultPrevented||event.isComposing||event.altKey||event.metaKey||event.ctrlKey||document.querySelector('dialog[open]'))return;
  const el=event.target;
  if(el.matches('#rows input')&&event.key==='Enter'){
    event.preventDefault();
    const fields=[...document.querySelectorAll('#rows input')];
    const neighbor=fields[fields.indexOf(el)+(event.shiftKey?-1:1)];
    neighbor?.focus();
    return;
  }
  if(!el.matches('.match select[data-match]')||!/^[0-4]$/.test(event.key)||event.repeat)return;
  const inputs=[...document.querySelectorAll('.match select[data-match]')];
  const digit=event.key;
  event.preventDefault();
  const options=[...el.options].map(o=>o.value);
  const score=el.dataset.first+':'+digit;
  if(el.dataset.first&&options.includes(score)){
    const index=inputs.indexOf(el);
    clearDigit(el);
    el.value=score;
    if(!el.dispatchEvent(new Event('change',{bubbles:true,cancelable:true})))return;
    const after=document.querySelectorAll('.match select[data-match]');
    (after[index+1]??after[index])?.focus();
  }else if(options.some(v=>v.startsWith(digit+':'))){
    clearDigit(el);
    el.dataset.first=digit;
    const preview=node('span',digit+':…');
    preview.className='typing-score';
    el.parentElement.append(preview);
    setTimeout(()=>{if(preview.isConnected)clearDigit(el)},1800);
  }
}
function clearDigit(select){
  delete select.dataset.first;
  select.parentElement?.querySelector('.typing-score')?.remove();
}
function init(){
  document.body.classList.add('operator');
  $('.rail').hidden=false;
  $('.deskbar').hidden=false;
  for(const el of document.querySelectorAll('.rail [data-symbol],.desk-tools [data-symbol],#desk-detail [data-symbol]')){
    el.insertAdjacentHTML('afterbegin',icon(el.dataset.symbol));
  }
  $('.rail').addEventListener('click',e=>{
    const jumpTo=e.target.closest('button[data-jump]');
    if(jumpTo)jump(jumpTo.dataset.jump);
  });
  $('.detail-title button').onclick=()=>detail.close();
  document.addEventListener('keydown',handleKeys);
  document.addEventListener('focusout',e=>{if(e.target.matches('select[data-match]'))clearDigit(e.target)});
  document.addEventListener('pointerdown',e=>{if(e.target.matches('select[data-match]'))clearDigit(e.target)});
}
function renderProgress(round){
  const grid=$('#app .grid');
  if(!round||!grid)return;
  const done=round.matches.filter(m=>m.override||m.results.every(Boolean)).length;
  const total=round.matches.length;
  const progress=node('div');
  progress.className='round-progress';
  progress.append(node('span',done+' von '+total+' gewertet'));
  const bar=node('progress');bar.max=total;bar.value=done;bar.setAttribute('aria-label','Gewertete Begegnungen');
  progress.append(bar);
  $('#app>h2')?.append(progress);
  if(grid.querySelector('select[data-match]')){
    const note=node('div');note.className='score-note';
    note.innerHTML='Ergebnisse direkt im Satzfeld tippen, z. B. <kbd>3</kbd> <kbd>1</kbd> für 3:1.';
    grid.before(note);
  }
}
if(!onDisplay)init();
export function updateDesktop(state,historyIndex,canUndo,mode){
  if(onDisplay)return;
  tournament=state; selectedRound=historyIndex;
  $('.desk-location').innerHTML=icon('drive')+(mode==='portable'?'USB / Portabel':'Auf diesem Gerät');
  $('.desk-tools [data-tool=undo]').hidden=!state;
  $('.desk-tools [data-tool=undo]').disabled=!canUndo;
  $('.desk-tools [data-tool=show]').disabled=!state;
  $('.rail-count').textContent=state?state.players.length:'';
  $('[data-jump=current] span').textContent=!state?'Einrichtung':state.final?'Siegerehrung':'Spielbetrieb';
  $('[data-jump=current]').title=!state?'Einrichtung':state.final?'Zur Siegerehrung':'Zum Spielbetrieb';
  $('[data-jump=current]').setAttribute('aria-current',historyIndex===null?'page':'false');
  $('[data-jump=rounds]').setAttribute('aria-current',historyIndex!==null?'page':'false');
  $('[data-jump=rounds]').disabled=!state?.rounds?.length;
  if(!state)return;
  const topnav=$('#app>nav');
  const rankBtn=topnav?.querySelector('[data-action=rank]');
  if(rankBtn){
    rankBtn.textContent=state.showRank?'Beamer-Rangliste ausblenden':'Beamer-Rangliste einblenden';
    rankBtn.title='Rangliste in der Teilnehmeransicht ein- oder ausblenden';
  }
  const pdfBtn=topnav?.querySelector('[data-action=pdf]');
  if(pdfBtn&&!pdfBtn.querySelector('svg'))pdfBtn.insertAdjacentHTML('afterbegin',icon('file'));
  const round=historyIndex===null?state.rounds.at(-1):state.rounds[historyIndex];
  if(!$('.round-progress'))renderProgress(round);
}
