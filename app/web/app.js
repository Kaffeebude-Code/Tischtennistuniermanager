import {draw, pauses, byePool, byeCount, roundBreaks, points, roundPoints, handicaps, shuffle} from './rules.js';



const params = new URLSearchParams(location.search);

const screen = params.has('anzeige');
const app = document.querySelector('#app');
const setup = document.querySelector('#setup');
const status = document.querySelector('#status');

let historyIndex = null;
const esc = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const name = id => esc(state.players[id].name);
const active = () => state.players.flatMap((p,i) => p.active ? [i] : []);
const current = () => historyIndex === null ? state.rounds.at(-1) : state.rounds[historyIndex];
const option = (v, label, selected=false) => `<option value="${v}" ${selected?'selected':''}>${label}</option>`;
const button = (action, label, primary=false) =>
  `<button data-action="${action}" class="${primary?'primary':''}">${label}</button>`;

import {updateDesktop} from './desktop.js'
import {ceremony,controls,postRender} from './awards.js'
const bridge=window.turnier
function task(name,arg){
 const result=bridge.task(name,arg)
 if(!result?.ok)throw Error(result?.error||'Kein Zugriff auf die Turnierdaten.')
 return result.value
}
let storage=task('load')
let state=storage.state
let last=JSON.stringify(state),undoStack=[],draft=false
function render(){
 drawUI()
 if(screen)postRender(state)
 else updateDesktop(state,historyIndex,undoStack.length>0&&!state?.final,storage.mode)
}
const notice=document.querySelector('#notice')
function message(){
 if(screen)return
 notice.textContent=storage.blocked?'Aktuell.turnier fehlt oder ist beschädigt. Öffne das Turnierarchiv und prüfe dort die Sicherungen.':storage.recovered?'Der letzte intakte Spielstand wurde automatisch wiederhergestellt. Bitte prüfe die letzte Eingabe.':storage.warning||''
}
function save(reason='edit'){
 const next=JSON.stringify(state)
 if(next===last&&reason==='edit'){render();return true}
 const kind=reason==='restore'?'recover':reason==='reset'?'replace':reason==='finish'?'finish':'normal'
 try{task('save',{state,kind})}
 catch(e){
  state=JSON.parse(last)
  if(historyIndex!==null&&!state?.rounds[historyIndex]?.done)historyIndex=null
  render()
  notice.textContent='Änderung nicht gespeichert. '+e.message
  alert('Änderung nicht übernommen. Bitte Speicherort prüfen und die Eingabe wiederholen.\n\n'+e.message)
  return false
 }
 if(reason==='undo')undoStack.pop()
 else if(reason==='reset'||reason==='restore'||state?.final||last==='null')undoStack=[]
 else if(reason==='edit'&&next!==last){
  undoStack.push(last)
  if(undoStack.length>30)undoStack.shift()
 }
 storage.blocked=storage.recovered=false
 storage.warning=''
 draft=false
 last=next
 message()
 render()
 return true
}
function undo(){
 if(!undoStack.length||!state||state.final)return
 if(!confirm('Letzte Änderung im Turnier rückgängig machen?'))return
 state=JSON.parse(undoStack.at(-1))
 historyIndex=null
 save('undo')
}
function move(action,expected){
 if(!state?.final)return
 const n=state.players.length,p=state.place??n
 if(expected!==undefined&&expected!==p)return
 if(screen){bridge.tool('advance',{action,expected:p});return}
 const target=action==='next'&&p>1?p-1:action==='previous'&&p>0&&p<n?p+1:action==='overview'&&p===1?0:action==='podium'&&p===0?1:action==='again'?n:p
 if(p!==target){state.place=target;save('show')}
}
const dialog=document.createElement('dialog')
dialog.id='storageBox'
dialog.setAttribute('aria-labelledby','storageTitle')
document.body.append(dialog)
function modal(title,content){
 dialog.innerHTML=`<div class="storageTitle"><h2 id="storageTitle">${title}</h2><button data-op="cancel" aria-label="Schließen">Schließen</button></div>${content}`
 dialog.showModal()
}
function settings(){
 modal('Einstellungen',`<h3>Speicherort</h3>
 <p>Im Ordner „Turnierdaten“ wird das laufende Turnier in „Aktuell.turnier“ fortgeschrieben. Nur der Endstand wird beim Turnierabschluss automatisch archiviert.</p>
 <div class="storagePath"><b>${storage.mode==='local'?'Auf diesem Gerät':'USB / Portabel'}</b><code>${esc(storage.dir)}</code></div>
 <div class="storageActions"><button data-op="choose" class="primary">USB-Stick oder Ordner wählen</button><button data-op="local" ${storage.mode==='local'?'disabled':''}>Lokal arbeiten</button></div>
 <p>Wähle auf beiden Rechnern denselben Ordner. Schließe die App vor dem Umstecken. Beim Start hat der Datenordner neben der portablen App Vorrang.</p>
 <h3>Bedienung</h3>
 <p>Gib im Satzfeld zwei Ziffern ein, etwa 3 und 1 für 3:1. Rückgängig mit Strg + Z oder ⌘ + Z. Die Siegerehrung steuerst du mit Leertaste, Pfeiltasten oder Bild ↑ und Bild ↓.</p>
 <small>Neujahrsturnier 2.1.3 · TTV Grün-Weiß Schultendorf e. V.</small>`)
}
function archive(){
 const entries=task('list')
 modal('Turnierarchiv',`<p>Beim Turnierabschluss wird der Endstand einmal archiviert. Das laufende Turnier wird beim nächsten Start automatisch fortgesetzt. Beim Laden einer anderen Datei wird es ersetzt.</p>
 <div class="storageActions"><button data-op="file">Sicherung öffnen …</button><button data-op="folder">Datenordner öffnen</button></div>
 ${storage.blocked?'<p><button data-op="fresh">Beschädigte Daten aufbewahren und neu beginnen</button></p>':''}
 <div class="arcList">${entries.map(item=>{
  if(item.damaged)return '<p>Beschädigter Eintrag · nicht lesbar</p>'
  const time=new Date(item.time).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})
  const label=(item.id==='@legacy'?'Vorher.turnier · alte Sicherung · ':'')+(item.final?'Endstand':'Früherer Spielstand · '+item.rounds+' Runden')
  return `<button data-op="load" data-id="${item.id}"><span><strong>${esc(item.title)}</strong><small>${label} · ${item.players} Teilnehmer</small></span><span>${time}　›</span></button>`
 }).join('')||'<p>Noch keine archivierten Turniere.</p>'}</div>
 <small>Auch frühere Sicherungen aus Version 1.x und 2.0 lassen sich öffnen.</small>`)
}
function discardDraft(){return !draft||confirm('Nicht übernommene Eingaben in der Meldeliste verwerfen?')}
function clearInputs(){
 draft=false
 bridge.tool('dirty',false)
 initRows()
 setup.reset()
 historyIndex=null
}
dialog.onclick=e=>{
 const b=e.target.closest('[data-op]')
 if(!b)return
 const op=b.dataset.op
 try{
  if(op==='cancel')return dialog.close()
  if(op==='folder')return bridge.tool('folder')
  if(op==='fresh'&&storage.blocked){
   if(confirm('Die beschädigten Daten bleiben erhalten. Neue Einrichtung öffnen?')&&save('restore')){dialog.close();clearInputs()}
   return
  }
  if(op==='file'||op==='load'){
   const data=op==='file'?task('file'):task('get',b.dataset.id)
   const warning=state&&!state.final?'\n\nDas laufende Turnier „'+state.title+'“ geht dabei verloren. Es wird kein Zwischenstand archiviert.':''
   const legacy=b.dataset.id==='@legacy'?'Diese ältere Datei kann zu einem anderen Turnier gehören. Bitte prüfe Turniername, Datum und Teilnehmerzahl.\n\n':''
   if(!data||!discardDraft()||!confirm(legacy+'„'+data.title+'“ mit '+data.players.length+' Teilnehmern laden?'+warning))return
   state=data;historyIndex=null
   if(save('restore')){clearInputs();dialog.close();window.scrollTo(0,0)}
   return
  }
  if(op==='local'||op==='choose'){
   if(!discardDraft())return
   const info=task('switch',op)
   if(!info)return
   storage=info
   state=storage.state
   last=JSON.stringify(state)
   undoStack=[]
   clearInputs()
   dialog.close()
   message();render();window.scrollTo(0,0)
  }
 }catch(err){alert(err.message)}
}
if(!screen){
 document.addEventListener('click',e=>{
  const tool=e.target.closest('[data-tool]')?.dataset.tool
  try{
   if(tool==='undo')undo()
   if(tool==='settings')settings()
   if(tool==='archive')archive()
   if(tool==='show'||tool==='folder')bridge.tool(tool)
  }catch(err){alert(err.message)}
 })
 setup.addEventListener('input',()=>{if(!draft){draft=true;bridge.tool('dirty',true)}})
 setup.addEventListener('paste',()=>{draft=true;bridge.tool('dirty',true)})
}
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||e.altKey||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]'))return
 if(!screen&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.shiftKey){
  e.preventDefault();if(!e.repeat)undo();return
 }
 if(!state?.final||e.ctrlKey||e.metaKey)return
 const forward=[' ','PageDown','ArrowRight','ArrowDown'].includes(e.key)
 const back=['PageUp','ArrowLeft','ArrowUp'].includes(e.key)
 if(!forward&&!back)return
 e.preventDefault()
 if(e.repeat)return
 move(forward?(state.place===1?'overview':'next'):(state.place===0?'podium':'previous'))
})

const tips = {
 title:'Dieser Name steht in der Teilnehmeransicht und auf der Ergebnisliste.',
 step:'Pro vollem TTR-Schritt bekommt die schwächere Seite einen Punkt Vorsprung pro Satz. Bei Schritt 50 ergeben 120 Punkte Unterschied zwei Punkte Vorsprung.',
 cap:'So viele Punkte Vorsprung sind pro Satz höchstens möglich. Im Doppel zählt der Mittelwert der beiden Einzelvorgaben, zur Null gerundet.',
 pause:'Diese Punkte gibt es für ein Freilos oder eine ausgesetzte Runde. Sie gelten auch für Runden vor einer Nachmeldung.',
 factor:'Das Zusatzeinzel geht über vier Gewinnsätze. Die Satzpunkte werden mit diesem Faktor multipliziert und gerundet. Der Sieger erhält anschließend drei Bonuspunkte.'
};
for(const [field,tip] of Object.entries(tips)){
  const input=setup.elements.namedItem(field);
  const info=document.createElement('span');
  info.className='info';
  info.tabIndex=0;
  info.textContent='?';
  info.setAttribute('aria-label',tip);
  const bubble=document.createElement('span');
  bubble.setAttribute('role','tooltip');
  bubble.id='help-'+field;
  bubble.textContent=tip;
  input.setAttribute('aria-describedby',bubble.id);
  input.before(info,bubble);
}
const rows=document.querySelector('#rows');
function appendRow(){
  const row=document.createElement('div'), n=rows.children.length+1;
  row.className='pair';
  row.innerHTML=`<input aria-label="Name ${n}" autocomplete="off" placeholder="${n===1?'Anna Becker':''}"><input aria-label="TTR ${n}" inputmode="numeric" autocomplete="off" placeholder="${n===1?'1540':''}">`;
  rows.append(row);
}
function refreshRows(){
  const filled=[...rows.children].filter(row=>[...row.children].every(c=>c.value.trim())).length;
  document.querySelector('#count').textContent=filled===1?'1 Meldung':filled+' Meldungen';
  if([...rows.lastElementChild.children].some(c=>c.value))appendRow();
}
function initRows(){
  rows.replaceChildren();
  for(let i=0;i<7;i++)appendRow();
  refreshRows();
}
initRows();
rows.oninput=refreshRows;
rows.onpaste=e=>{
  const lines=e.clipboardData.getData('text/plain').replace(/[\r\n]+$/,'').split(/\r\n?|\n/);
  const paired=lines.some(line=>/[\t;]/.test(line));
  if(lines.length===1 && !paired) return;
  e.preventDefault();
  const start=[...rows.children].indexOf(e.target.parentNode);
  const col=e.target===e.target.parentNode.lastElementChild?1:0;
  lines.forEach((line,i)=>{
    while(rows.children.length<=start+i) appendRow();
    const cells=rows.children[start+i].children;
    const parts=line.split(line.includes('\t')?'\t':';');
    if(paired){
      cells[0].value=parts[0].trim();
      cells[1].value=(parts[1]??'').trim();
    }else cells[col].value=line.trim();
  });
  refreshRows();
};
function playerFrom(person,rating,names){
  const name=person.value.trim(), value=rating.value.trim();
  if(!name){person.focus();throw Error('Bitte den Namen ergänzen.')}
  if(names.has(name.toLowerCase())){person.focus();throw Error('Name bereits vorhanden: '+name)}
  if(!/^\d+$/.test(value)||!Number.isSafeInteger(+value)){rating.focus();throw Error('Bitte den TTR-Wert für '+name+' prüfen.')}
  names.add(name.toLowerCase());
  return {name,ttr:+value,active:true,lot:Math.random()};
}
function readRows(){
  const names=new Set(), players=[];
  for(const row of rows.children){
    const [person,rating]=row.children;
    if(person.value.trim()||rating.value.trim())players.push(playerFrom(person,rating,names));
  }
  return players;
}
const late=document.querySelector('#late');
document.querySelector('#cancelLate').onclick=()=>late.close();
late.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  if(screen||!state||state.final||state.rounds.at(-1)?.done===false)return;
  if(state.players.length>=512)return alert('Maximal 512 Meldungen.');
  let p;
  const fields=e.target.elements;
  try{p=playerFrom(fields.person,fields.rating,new Set(state.players.map(x=>x.name.toLowerCase())))}
  catch(err){document.querySelector('#lateError').textContent=err.message;return}
  for(const r of state.rounds)r.out.push(state.players.length);
  state.players.push(p);
  state.forced=null;
  late.close();
  save();
};

setup.onsubmit = event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(setup));
  const parts = data.factor.replace(',', '.').split('/').map(Number);
  const factor = parts[0] / (parts[1] ?? 1);
  if (!Number.isSafeInteger(+data.step)||!Number.isSafeInteger(+data.cap)||!Number.isFinite(+data.pause*10000))return alert("Bitte die Eingaben für Vorgabe und Pause überprüfen.");
  if (parts.length > 2 || !parts.every(n => n > 0 && Number.isFinite(n)) || !Number.isFinite(factor*11))
    return alert('Bitte einen positiven Faktor als Zahl oder Bruch eingeben.');
  let players;
  try { players = readRows(); } catch (error) { return alert(error.message); }
  if(players.length>512)return alert('Maximal 512 Meldungen pro Turnier.');
  if (players.length < 2 || !data.title.trim()) return alert('Turniername und mindestens zwei Teilnehmer erforderlich.');
  if (data.noExtraSingles==='on' && players.length<4)
    return alert('Ohne Zusatzeinzel brauchst du mindestens vier Spieler. Ergänze die Meldeliste oder aktiviere das Zusatzeinzel.');
  state = {players, title:data.title.trim(), step:+data.step, cap:+data.cap, pause:+data.pause,
    factor, extraSingles:data.noExtraSingles !== 'on', rounds:[], showRank:false, final:null, forced:null};
  save();
};

function registration() {
  const ids = active();
  const needed = byeCount(state,ids.length);
  const tooFew = state.extraSingles===false && ids.length<4;
  return `<section class="registration"><h2>Runde ${state.rounds.length+1} vorbereiten <span class="active-count">${ids.length} aktiv</span></h2>
    <p>Häkchen entfernen zum Aussetzen. Jede Pause zählt für die Freilosvergabe.</p>
    ${tooFew?'<p>Ohne Zusatzeinzel müssen mindestens vier Spieler aktiv sein.</p>':needed>1?`<p>Ohne Zusatzeinzel gibt es in dieser Runde <b>${needed} Freilose</b>. Du kannst das erste festlegen.</p>`:''}
    ${state.players.map((p,i) => `<label class="row"><span><input type="checkbox" data-player="${i}"
      ${p.active?'checked':''}> ${name(i)}</span><small>TTR ${p.ttr} · Pausen ${pauses(state,i)}</small></label>`).join('')}
    <nav>${button('add','+ Nachmeldung')}
    ${needed && !tooFew ? `<select id="bye" aria-label="Freilos">${option('', needed>1?'Alle Freilose auslosen':'Freilos auslosen')}
      ${ids.map(i => option(i, (needed>1?'Erstes Freilos: ':'Freilos: ')+name(i), i===state.forced)).join('')}</select>`:''}
    ${button('draw','Runde auslosen',true)}</nav></section>`;
}

function scoreOptions(match,value,allowEmpty) {
  const max = match.ids.length === 2 ? 4 : 3;
  const scores = Array.from({length:max}, (_,i) => `${max}:${i}`)
    .concat(Array.from({length:max}, (_,i) => `${i}:${max}`));
  return (allowEmpty?option('','–'):'')+scores.map(s=>option(s,s,s===value)).join('');
}

function results(match, index, row, editable) {
  const value = match.results[row];
  if (!editable || match.override) return value ?? '–';
  return `<select aria-label="Sätze Spiel ${index+1}.${row+1}" data-match="${index}" data-row="${row}">
    ${scoreOptions(match,value,!current().done)}</select>`;
}

function card(m, i) {
  const r = current(), extra = m.ids.length === 2;
  const editable = !screen && !state.final;
  const h = handicaps(m.ids, state);
  const scores = points(m, state.factor);
  const title = extra ? `Zusatzeinzel · ${r.upper.includes(m.ids[0])?'oben':'unten'} · 4 Gewinnsätze` :
    `Begegnung ${i+1-(r.matches[0].ids.length===2?1:0)}`;
  return `<section class="match"><h2>${title}<span class="match-state ${scores?'complete':''}">${scores?'Gewertet':'Offen'}</span></h2><table>
    <tr><th>Links</th><th>Vorgabe</th><th>Rechts</th><th>Sätze</th></tr>
    ${h.map((v,j) => `<tr><td>${j===2?[0,2].map(k=>name(m.ids[k])).join(' / '):name(m.ids[2*j])}</td>
      <td><b class="score">${Math.max(0,v)}:${Math.max(0,-v)}</b></td>
      <td>${j===2?[1,3].map(k=>name(m.ids[k])).join(' / '):name(m.ids[2*j+1])}</td><td>${results(m,i,j,editable)}</td></tr>`).join('')}
    </table>${scores?`<p>${m.override?'Sonderwertung':'Rundenpunkte'}</p>`:''}
    ${scores?m.ids.map((id,j)=>`${name(id)} <b>${scores[j]}</b>`).join(' · '):''}
    ${editable?`<details><summary>Sonderwertung</summary><p>Individuelle Punkte statt Satzergebnissen</p>
      ${button('override:'+i,'Punkte festlegen')}
      ${m.override?button('clear:'+i,'Zurück zu Satzergebnissen'):''}</details>`:''}</section>`;
}

function playerHistory(id) {
  const rows = state.rounds.filter(r=>r.done).map((r,i)=>{
    const m = r.matches.find(m=>m.ids.includes(id));
    const pos = m?.ids.indexOf(id);
    const team = m?.ids.length===4;
    const role = !m ? (roundBreaks(r).byes.includes(id)?'Freilos':'Ausgesetzt') : !team?'Zusatzeinzel':pos<2?'Oben':'Unten';
    const score = j=>{
      const value=m.results[j];
      return !value?'–':pos%2?value.split(':').reverse().join(':'):value;
    };
    return `<tr><td>${i+1}</td><td>${role}</td><td>${team?name(m.ids[pos^2]):'–'}</td>
      <td>${m?name(m.ids[pos^1]):'–'}</td><td>${m?score(Math.floor(pos/2)):'–'}</td>
      <td>${team?score(2):'–'}</td><td>${roundPoints(state,r)[id]}${m?.override?' (manuell)':''}</td></tr>`;
  });
  return `<section class="history"><h2>${name(id)}: Spielverlauf</h2>
    <table><tr><th>Runde</th><th>Rolle</th><th>Partner</th><th>Einzelgegner</th><th>Einzel</th><th>Doppel</th><th>Punkte</th></tr>
    ${rows.join('')}</table></section>`;
}

function standings() {
  const rounds = state.rounds.filter(r=>r.done).map(r=>roundPoints(state,r));
  const ids = state.players.map((_,i)=>i);
  const total = ids.map(i=>Number(rounds.reduce((sum,r)=>sum+r[i],0).toFixed(8)));
  ids.sort((a,b)=>total[b]-total[a] || (state.final ? state.final.indexOf(a)-state.final.indexOf(b) : 0));
  const tied = new Set();
  for(let i=1;i<ids.length;i++){
    if(total[ids[i]]===total[ids[i-1]]){tied.add(ids[i]);tied.add(ids[i-1]);}
  }
  return {rounds,ids,total,tied};
}
function lotBadge(tied,id){
  return state.final && tied.has(id)?'<small class="lot">Losentscheid</small>':'';
}

function ranking(){
  const {ids,total,rounds,tied}=standings();
  const lotteryNotice=state.final&&tied.size
    ?'<p class="lot-notice" role="status">Hinweis: Bei Punktgleichheit wurde die Reihenfolge durch Losentscheid festgelegt.</p>':'';

  const columns = screen?'':rounds.map((_,i)=>`<th>R${i+1}</th>`).join('');
  return `<section class="ranking ${state.final?'final':''}"><h2>${state.final?'Endstand':'Gesamtrangliste'}</h2>
    ${lotteryNotice}
    ${screen?'':'<p>Namen auswählen, um Partner, Gegner und Ergebnisse zu sehen.</p>'}
    <table><tr><th>Platz</th><th>Name</th>${columns}<th>Punkte</th></tr>
    ${ids.map((id,i)=>`<tr><td>${state.final?i+1:ids.findIndex(j=>total[j]===total[id])+1}</td>
      <td>${screen?name(id):button('player:'+id,name(id))} ${lotBadge(tied,id)}</td>
      ${screen?'':rounds.map(r=>`<td>${r[id]}</td>`).join('')}
      <td><b>${total[id]}</b></td></tr>`).join('')}</table></section>`;
}

function drawUI() {
  setup.hidden = screen || !!state || !!storage.blocked;
  status.textContent = screen?'Teilnehmeransicht':state?.final?'Endstand':'Turnierleitung';
  document.body.classList.toggle('awards',!!(screen && state?.final));
  if (screen && state?.final) {
    app.innerHTML = ceremony(state,standings());
    return;
  }
  if (!state) {
    app.innerHTML = screen?'Noch kein Turnier eingerichtet.':storage.blocked?'<button data-tool="archive" class="primary">Turnierarchiv öffnen</button>':'';
    return;
  }
  const r = current(), recent = state.rounds.at(-1);
  let html = `<div class="tournament"><h1>${esc(state.title)}</h1><span>${state.players.length} Teilnehmer</span></div>`;
  if (!screen) {
    html += `<nav><a href="?anzeige" target="_blank">Teilnehmeransicht</a>
      ${state.final ? button('pdf','Ergebnisse als PDF speichern',true) : button('rank',`Rangliste ${state.showRank?'aus':'ein'}blenden`)}
      <select id="history" aria-label="Rundenauswahl">${option('','Aktuell')}
      ${state.rounds.map((round,i)=>round.done?option(i,`Runde ${i+1}`,i===historyIndex):'').join('')}</select>
      ${button('reset','Neues Turnier')}</nav>`;
    if(state.final) html+=controls(state);
  }
  if (!screen && historyIndex===null && !state.final && (!recent || recent.done)) {
    html += registration();
    if (recent) html += `<nav>${button('finish','Turnier abschließen')}</nav>`;
  }
  if (r && (historyIndex!==null || !r.done || screen)) {
    const {byes,out}=roundBreaks(r);
    html += `<h2>Runde ${state.rounds.indexOf(r)+1}${r.done?' · abgeschlossen':''}</h2>
      <p>${byes.length>1?'Freilose':'Freilos'}: ${byes.map(name).join(', ')||'–'} &nbsp; · &nbsp; Aussetzend: ${out.map(name).join(', ')||'–'}</p>
      <div class="grid">${r.matches.map(card).join('')}</div>`;
    if (!screen && !r.done) {
      const all = r.matches.flatMap(m=>m.ids);
      html += `<nav>${button('undo','Zurück zur Auslosung')}
        <button class="primary" data-action="close" ${r.matches.every(m=>points(m,state.factor))?'':'disabled'}>Runde abschließen</button></nav>
        <details><summary>Paarungen manuell ändern</summary><p>Vor der Ergebniseingabe zwei Spieler derselben Gruppe tauschen.</p>
        <nav>${['first','second'].map(key=>`<select id="${key}" aria-label="${key==='first'?'Erster':'Zweiter'} Tauschspieler">
        ${all.map(i=>option(i,`${name(i)} · ${r.upper.includes(i)?'oben':'unten'}`)).join('')}</select>`).join('')}
        ${button('swap','Tauschen')}</nav></details>`;
    }
  }
  if ((!screen || state.showRank) && state.rounds.some(r=>r.done)) html += ranking();
  if (screen) html = `<button id="full" data-action="full">Vollbild</button>` + html;
  if (screen && !r) html += '<p>Die Auslosung steht noch aus.</p>';
  app.innerHTML = html;
}

function startRound() {
  const ids = active();
  if (state.extraSingles===false && ids.length<4)
    return alert('Ohne Zusatzeinzel müssen mindestens vier Spieler aktiv sein. Bitte die Teilnahme prüfen.');
  if (ids.length<2) return alert('Mindestens zwei aktive Spieler erforderlich.');
  const needed=byeCount(state,ids.length);
  let bye = null;
  if (needed) {
    const pool = byePool(state,ids);
    if (needed>1) {
      const manual=state.forced===null?'':'Das erste Freilos erhält '+state.players[state.forced].name+'. ';
      if (!confirm(`Bei ${ids.length} Aktiven ohne Zusatzeinzel sind ${needed} Freilose erforderlich. Jede Pause zählt ${state.pause} Punkte.\n\n${manual}Bei der Auslosung haben Spieler mit den wenigsten Pausen Vorrang. Runde so auslosen?`)) return;
    } else if (state.forced===null && pauses(state,pool[0]) &&
        !confirm('Alle haben pausiert. Unter den Spielern mit den wenigsten Pausen losen?')) return;
    bye = state.forced ?? shuffle(pool)[0];
  }
  state.rounds.push(draw(state,bye));
}

function swap(r) {
  if (r.matches.some(m=>m.override || m.results.some(Boolean))) return alert('Tausch nur vor dem ersten Ergebnis möglich.');
  const a = +document.querySelector('#first').value, b = +document.querySelector('#second').value;
  if (a===b || r.upper.includes(a)!==r.upper.includes(b)) return alert('Zwei verschiedene Spieler derselben Gruppe wählen.');
  for (const m of r.matches) m.ids = m.ids.map(i=>i===a?b:i===b?a:i);
}

async function override(m) {
  const values = [];
  for (const id of m.ids) {
    const s = await ask(`Sonderwertung für ${state.players[id].name} (Punkte)`,m.override?.[values.length]??state.pause);
    if (s===null) return;
    const n = Number(s.replace(',','.'));
    if (!s.trim() || !Number.isFinite(n) || n<0) return alert('Bitte nichtnegative Punkte eingeben.');
    values.push(n);
  }
  m.override = values;
}

function clearOverride(r,m) {
  if (screen || state.final || !m?.override) return;
  if (!r.done || m.results.every(Boolean)) {
    delete m.override;
    save();
    return;
  }
  // Keep the manual score until every missing result is supplied in one edit.
  const ids=m.ids;
  const labels=[name(ids[0])+' gegen '+name(ids[1])];
  if(ids.length===4)labels.push(name(ids[2])+' gegen '+name(ids[3]),
    name(ids[0])+' / '+name(ids[2])+' gegen '+name(ids[1])+' / '+name(ids[3]));
  modal('Satzergebnisse ergänzen',`<p>Die Sonderwertung bleibt bis zur Übernahme aller Ergebnisse erhalten.</p>
    <form>${m.results.map((v,i)=>`<label>${labels[i]}<select required>${scoreOptions(m,v,true)}</select></label>`).join('')}
    <div class="storageActions"><button type="button" data-op="cancel">Abbrechen</button>
    <button class="primary" type="submit">Satzergebnisse übernehmen</button></div></form>`);
  const form=dialog.querySelector('form');
  form.onsubmit=e=>{
    e.preventDefault();
    const values=[...form.querySelectorAll('select')].map(el=>el.value);
    if (values.length!==m.results.length || !values.every(Boolean) || state.final || current()!==r) return;
    dialog.close();
    m.results=values;
    delete m.override;
    save();
  };
}

app.onclick = async e => {
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (action==='full') {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.fullscreenEnabled) document.documentElement.requestFullscreen().catch(err=>alert(err.message));
    else alert('Bitte Vollbild über das Menü Ansicht aktivieren.');
    return;
  }
  if(['next','previous','overview','podium','again'].includes(action)&&state?.final)return move(action);
  if (!action || screen) return;
  const [cmd,index] = action.split(':');
  const r = current();
  switch (cmd) {
    case 'player': {
      const modal = document.querySelector('dialog');
      modal.querySelector('div').innerHTML = playerHistory(+index);
      modal.showModal();
      return;
    }
    case 'pdf': {
      if(!state.final) return;
      e.target.closest('button').disabled=true;
      try{
        const {ids,total,rounds,tied}=standings();
        const saved=await window.turnier.pdf({title:state.title, rows:ids.map(i=>({name:state.players[i].name,ttr:state.players[i].ttr,total:total[i],lot:tied.has(i),scores:rounds.map(r=>r[i])}))});
        if(saved) alert('Die Ergebnisliste wurde gespeichert.');
      }catch(error){alert('PDF konnte nicht gespeichert werden. '+error.message)}
      finally{e.target.closest('button').disabled=false}
      return;
    }

    case 'add': late.querySelector('form').reset();document.querySelector('#lateError').textContent='';late.showModal();return;
    case 'rank': state.showRank = !state.showRank; break;
    case 'draw': startRound(); break;
    case 'undo':
      if (!confirm('Aktuelle Auslosung und alle Ergebnisse dieser Runde verwerfen?')) return;
      state.rounds.pop(); break;
    case 'swap': swap(r); break;
    case 'override': await override(r.matches[index]); break;
    case 'clear': return clearOverride(r,r.matches[index]);
    case 'close': r.done = true; state.forced = null; break;
    case 'finish':
      if (!confirm((standings().tied.size ? 'Bei Punktgleichheit entscheidet jetzt das Los über die Platzierung.\n\n' : '')+'Turnier abschließen und den Endstand archivieren? Danach sind keine Korrekturen mehr möglich.')) return;
      state.place=state.players.length; state.final = shuffle(state.players.map((_,i)=>i)); break;
    case 'reset':
      if (!confirm(state.final?'Neues Turnier einrichten? Alle archivierten Endstände bleiben erhalten.':'Laufendes Turnier „'+state.title+'“ verwerfen und neu beginnen?\n\nDer aktuelle Spielstand geht dabei verloren. Nur abgeschlossene Turniere werden archiviert.')) return;
      state=null;historyIndex=null;if(save('reset'))clearInputs();return;
  }
  save(cmd==='finish'?'finish':'edit');
};

app.onchange = event => {
  const t=event.target;
  if (screen) return;
  if (t.id==='first' || t.id==='second') return;
  if (t.id==='history') {
    historyIndex = t.value==='' ? null : +t.value;
    return render();
  }
  if (t.id==='bye') state.forced = t.value==='' ? null : +t.value;
  if (t.dataset.player!==undefined) {
    state.players[t.dataset.player].active = t.checked;
    state.forced = null;
  }
  if (t.dataset.match!==undefined && !state.final) current().matches[t.dataset.match].results[t.dataset.row] = t.value || null;
  if (!save() && t.dataset.match!==undefined) {
    event.preventDefault();
    document.querySelector(`select[data-match="${t.dataset.match}"][data-row="${t.dataset.row}"]`)?.focus();
  }
};

if(screen){
 document.body.classList.add('screen')
 bridge.onLive(data=>{state=data;historyIndex=null;render()})
}else bridge.onAdvance(({action,expected})=>move(action,expected))
message()
render()

function ask(title,value=''){
 return new Promise(resolve=>{
 const d=document.querySelector('#entry'),input=d.querySelector('input')
 d.querySelector('span').textContent=title
 input.value=value
 d.returnValue='cancel'
 d.onclose=()=>resolve(d.returnValue==='ok'?input.value:null)
 d.showModal()
 input.select()
 })
}
