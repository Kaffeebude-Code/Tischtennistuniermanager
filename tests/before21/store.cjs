const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const MAX=32*1024*1024
function read(file){
 if(fs.lstatSync(file).isSymbolicLink()||fs.statSync(file).size>MAX)throw Error('Ungültige oder zu große Sicherung.')
 return fs.readFileSync(file,'utf8')
}
function atomic(file,text){
 if(Buffer.byteLength(text)>MAX)throw Error('Der Spielstand ist zu groß.')
 const tmp=file+'.'+crypto.randomUUID()+'.tmp'
 const fd=fs.openSync(tmp,'wx',0o600)
 try{
  try{fs.writeFileSync(fd,text);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  fs.renameSync(tmp,file)
 }catch(e){try{fs.unlinkSync(tmp)}catch{}throw e}
}
function valid(s){
 function check(ok){if(!ok)throw Error('Unvollständige oder ungültige Turnierdaten.')}
 const version=1
  const number = n=>Number.isFinite(n) && n>=0;
  const bool = v=>typeof v==='boolean';
  check(version===1 && typeof s?.title==='string' && Array.isArray(s.players) && s.players.length>=2 &&
    Array.isArray(s.rounds) && number(s.pause) && Number.isInteger(s.step) && s.step>0 &&
    number(s.cap) && Number.isInteger(s.cap) && number(s.factor) && s.factor>0 && bool(s.showRank));
  const id = i=>Number.isInteger(i) && i>=0 && i<s.players.length;
  const full = list=>Array.isArray(list) && list.length===s.players.length && list.every(id)
    && new Set(list).size===list.length;
  check(s.players.every(p=>typeof p.name==='string' && p.name.trim() && number(p.ttr) &&
    Number.isSafeInteger(p.ttr) && bool(p.active) && number(p.lot)));
  check(s.forced===null || (id(s.forced) && s.players[s.forced].active));
  check(s.final===null || (full(s.final) && s.rounds.at(-1)?.done));
  for (const r of s.rounds) {
    check(bool(r.done) && (r.done || r===s.rounds.at(-1)) &&
      [r.upper,r.lower,r.out,r.matches].every(Array.isArray) && r.matches.length);
    const absent = r.bye===null ? r.out : [...r.out,r.bye];
    check(full([...r.upper,...r.lower,...absent]) && full([...r.matches.flatMap(m=>m.ids),...absent]));
    let extra = 0;
    for (const m of r.matches) {
      check(Array.isArray(m.ids) && [2,4].includes(m.ids.length));
      const single = m.ids.length===2;
      if (single) {
        extra++;
        check(m.ids.every(i=>(r.upper.length>r.lower.length?r.upper:r.lower).includes(i)));
      } else check(m.ids.every((i,j)=>(j<2?r.upper:r.lower).includes(i)));
      check(!('override' in m) || (Array.isArray(m.override) && m.override.length===m.ids.length && m.override.every(number)));
      const valid = single ? /^(4:[0-3]|[0-3]:4)$/ : /^(3:[0-2]|[0-2]:3)$/;
      check(Array.isArray(m.results) && m.results.length===(single?1:3) &&
        m.results.every(v=>v===null ? (!r.done || m.override) : typeof v==='string' && valid.test(v)));
    }
    check(extra<=1);
  }

  check(s.rounds.every(r=>r.matches.every(m=>m.results.every(v=>v===null||typeof v==="string"))))
  check(s.place==null || (Number.isInteger(s.place)&&s.place>=0&&s.place<=s.players.length));
  return s;
}
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
function decode(text,legacy=false){
 const v=JSON.parse(text)
 if(legacy&&v?.version===1&&v.tournament)return valid(v.tournament)
 if(v?.version!==2||!('tournament' in v)||v.digest!==hash(JSON.stringify(v.tournament)))throw Error('Diese Sicherung ist beschädigt oder unbekannt.')
 return v.tournament===null?null:valid(v.tournament)
}
function encode(s){
 if(s!==null)valid(s)
 return JSON.stringify({version:2,tournament:s,digest:hash(JSON.stringify(s))})
}
class Store{
 constructor(dir){
  this.dir=dir
  this.a=path.join(dir,'Aktuell.turnier')
  this.b=path.join(dir,'Vorher.turnier')
  this.arc=path.join(dir,'Archiv')
  this.pdf=path.join(dir,'Ergebnisse')
  this.current=null
  this.recovered=false
  this.blocked=false
  this.empty=true
  this.revision=null
  for(const p of [dir,this.arc,this.pdf]){
   fs.mkdirSync(p,{recursive:true})
   if(fs.lstatSync(p).isSymbolicLink())throw Error('Bitte einen direkten Datenordner wählen.')
  }
  // Detect read-only media before accepting the start of a new tournament.
  const test=path.join(dir,'.probe-'+crypto.randomUUID())
  fs.writeFileSync(test,'',{flag:'wx'})
  fs.unlinkSync(test)
  if(fs.existsSync(this.a)||fs.existsSync(this.b)){
   this.empty=false
   try{const raw=read(this.a);this.current=decode(raw);this.revision=hash(raw)}
   catch{
    try{this.current=decode(read(this.b));this.recovered=true}
    catch{this.blocked=true}
   }
  }
 }
 snapshot(state,reason){
  if(!state)return
  const label=reason|| (state.final?'Endstand':'Runde-'+state.rounds.filter(r=>r.done).length)
  const filename=new Date().toISOString().replaceAll(':','-')+'_'+label+'_'+crypto.randomUUID().slice(0,8)+'.turnier'
  atomic(path.join(this.arc,filename),encode(state))
 }
 save(state,kind='normal'){
  if(this.blocked&&kind!=='recover')throw Error('Beschädigter Spielstand. Bitte im Archiv eine Sicherung auswählen.')
  if(!this.blocked&&!this.recovered){
   const revision=fs.existsSync(this.a)?hash(read(this.a)):null
   if(revision!==this.revision)throw Error('Der Spielstand wurde außerhalb der App geändert. Bitte prüfe den Datenträger und öffne das Turnier erneut.')
  }
  const text=encode(state)
  const previous=this.current
  if(previous&&(kind==='replace'||kind==='recover'||state===null))this.snapshot(previous,previous.final?'Endstand':'Zwischenstand')
  if(kind==='round'&&state)this.snapshot(state)
  if(this.blocked){
   for(const f of [this.a,this.b])if(fs.existsSync(f))fs.copyFileSync(f,f+'.'+crypto.randomUUID()+'.defekt',fs.constants.COPYFILE_EXCL)
  }
  if(previous!==null)atomic(this.b,encode(previous))
  else if(state!==null||this.blocked)atomic(this.b,text)
  atomic(this.a,text)
  this.revision=hash(text)
  this.current=JSON.parse(text).tournament
  this.blocked=this.empty=this.recovered=false
 }
 list(){
  const files=fs.readdirSync(this.arc).filter(f=>/^[\w.\-]+\.turnier$/.test(f)).sort().reverse()
  return ['@last',...files].flatMap(id=>{
   const f=id==='@last'?this.b:path.join(this.arc,id)
   if(!fs.existsSync(f))return []
   try{
    const s=decode(read(f))
    if(!s)return []
    return [{id,time:fs.statSync(f).mtimeMs,title:s.title,players:s.players.length,rounds:s.rounds.filter(r=>r.done).length,final:!!s.final}]
   }catch{return [{id,damaged:true}]}
  })
 }
 get(id){
  if(id!=='@last'&&!/^[\w.\-]+\.turnier$/.test(id))throw Error('Ungültiger Eintrag.')
  const state=decode(read(id==='@last'?this.b:path.join(this.arc,id)))
  if(!state)throw Error('Leere Sicherung.')
  return state
 }
}
module.exports={Store,decode,read,valid,atomic}
