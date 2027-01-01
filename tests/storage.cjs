// Standalone integration tests, node tests/storage.cjs. No user data is read.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const crypto=require('node:crypto')
const {Store,read,valid,decode,atomic}=require('../app/store.cjs')

const fixtures=path.join(__dirname,'fixtures')
fs.mkdirSync(fixtures,{recursive:true})
const run=fs.mkdtempSync(path.join(fixtures,'store-'))
const at=name=>path.join(run,name)
const plain=v=>JSON.parse(JSON.stringify(v))
const metrics={passed:0}
function test(label,fn){
  try {fn();metrics.passed++;console.log('PASS',label)}
  catch(e){console.error('FAIL',label);throw e}
}
function legacy(s){
  return JSON.stringify({version:1,tournament:s},null,2)
}
function mockFault(name,code,predicate,fn){
  const original=fs[name]
  let triggered=false
  fs[name]=function(...args){
    if(predicate(...args)){
      triggered=true
      throw Object.assign(new Error('Simulated disk fault '+code),{code})
    }
    return original(...args)
  }
  try{assert.throws(fn,{code})}finally{fs[name]=original}
  assert(triggered, 'fault not reached')
}
function noTemps(dir){
  assert.deepEqual(fs.readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('.tmp')||f.startsWith('.probe-')),[])
}

async function tests(){
 const {draw,roundPoints,pauses,shuffle}=await import('../app/web/rules.js')
 const original=Math.random
 let seed=105271
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const player=i=>({name:['Änne Öß','T. & D.','Johann <Müller>','Kęstutis','蘇','Στέφανος','Anna '+'Meier-Schulz '.repeat(16),'Ben','Renée'][i],
       ttr:1700-i*35,lot:Math.random(),active:i!==6})
 const state={title:'Schultendorf – Neujahrsturnier',players:Array.from({length:8},(_,i)=>player(i)),
   pause:15,step:50,cap:5,factor:15/7,showRank:false,rounds:[],forced:7,final:null}
 const initial=plain(state)
 const one=draw(state,state.forced)
 state.rounds.push(one)
 one.matches.find(m=>m.ids.length===2).results=['4:0']
 const firstTeam=one.matches.find(m=>m.ids.length===4)
 firstTeam.results=['3:2',null,null]
 firstTeam.override=[15,18,14.25,10.5]
 one.done=true
 state.forced=null
 const first=plain(state)
 one.out.push(8)
 state.players.push(player(8))
 state.players[6].active=true
 const two=draw(state,3)
 state.rounds.push(two)
 two.matches[0].results[0]='0:3'
 const partial=plain(state)
 for(const m of two.matches)m.results=['0:3','2:3','3:2']
 two.done=true
 const both=plain(state)
 state.final=shuffle(state.players.map((_,i)=>i))
 state.place=state.players.length
 const final=plain(state)
 state.place=0
 const overview=plain(state)
 Math.random=original
 test('New tournament, forced bye, late player, partial scores, manual override and final draw',()=>{
   const store=new Store(at('Runden – prüfen'))
   assert(store.empty && !store.blocked && store.current===null)
   assert.deepEqual(store.list(),[])

   for(const [s,k] of [[initial,'normal'],[first,'normal'],[partial,'normal'],[both,'normal'],[final,'finish'],[overview,'normal']]){
     store.save(s,k)
     const restored=new Store(store.dir)
     assert.deepEqual(restored.current,s)
     assert.equal(restored.blocked,false)
     assert.equal(restored.recovered,false)
     assert.equal(restored.empty,false)
     assert.equal(fs.existsSync(store.b),false)
     assert.equal(restored.list().length,s.final?1:0)
     assert.deepEqual(fs.readdirSync(store.dir).filter(v=>v.endsWith('.turnier')),['Aktuell.turnier'])
   }
   assert.throws(()=>store.get('@last'))
   const archive=store.list()
   assert.equal(archive.length,1)
   const restored=store.get(archive[0].id)
   assert.deepEqual(restored,final)
   store.save(final,'finish')
   assert.deepEqual(store.list(),archive)
   assert.equal(pauses(restored,8),1)
   assert.equal(pauses(restored,7),1)
   assert.equal(pauses(restored,6),1)
   assert.equal(pauses(restored,3),1)
   assert.equal(roundPoints(restored,restored.rounds[0])[8],15)
   assert.deepEqual(restored.rounds[0].matches[1].override,[15,18,14.25,10.5])

   store.save(first,'replace')
   assert.deepEqual(new Store(store.dir).current,first)
   assert.deepEqual(store.list(),archive)
   store.save(null)
   const cleared=new Store(store.dir)
   assert.equal(cleared.current,null)
   assert(!cleared.empty)
   assert.deepEqual(cleared.list(),archive)
   assert.equal(read(store.a).includes('Schultendorf'),false)
   assert.equal(fs.existsSync(store.b),false)
   store.save(final,'recover')
   store.save(null,'replace')
   store.save(partial,'replace')
   assert.deepEqual(store.list(),archive)
   store.save(both)
   store.save(final,'finish')
   assert.equal(store.list().length,2)
   noTemps(store.dir)
 })
 test('Load existing 2.0 data, preserve old archive and Vorher.turnier',()=>{
   const old=new (require('./before21/store.cjs').Store)(at('Legacy2'))
   old.save(first,'round')
   old.save(partial)
   const b=read(old.b)
   const orig=old.list().filter(x=>x.id!=='@last')
   const s=new Store(old.dir)
   assert.deepEqual(s.current,partial)
   assert.deepEqual(s.list(),orig)
   assert.deepEqual(s.get(orig[0].id),first)
   s.save(both)
   assert.equal(read(old.b),b)
   assert.deepEqual(s.list(),orig)
   assert.deepEqual(require('./before21/store.cjs').decode(read(s.a)),both)
   s.save(final,'finish')
   assert.equal(read(old.b),b)
   assert.equal(s.list().length,2)
   assert.deepEqual(s.get(orig[0].id),first)
 })
 test('Legacy 2.0 backup requires explicit recovery with damaged or missing main file',()=>{
   for (const how of ['missing','invalid','empty','truncated']){
     const old=new (require('./before21/store.cjs').Store)(at('Legacy2-'+how))
     old.save(first,'round')
     old.save(partial)
     const previous=read(old.b)
     const next=new Store(old.dir)
     next.save({...both,title:'Anderes Turnier'},'replace')
     if(how==='missing')fs.unlinkSync(old.a)
     else fs.writeFileSync(old.a,how==='invalid'?'broken':how==='empty'?'':read(old.a).slice(0,40))
     const s=new Store(old.dir)
     assert(s.blocked && !s.recovered)
     assert.equal(s.current,null)
     assert.throws(()=>s.save(initial))
     assert.equal(s.list().find(i=>i.id==='@legacy').title,first.title)
     assert.deepEqual(s.get('@legacy'),first)
     s.save(s.get('@legacy'),'recover')
     assert.throws(()=>s.get('@legacy'))
     assert.deepEqual(new Store(old.dir).current,first)
     s.save(both)
     assert.equal(read(old.b),previous)
     assert.deepEqual(new Store(old.dir).current,both)
   }
 })
 test('Embedded checkpoint takes precedence over stale legacy data',()=>{
   const s=new Store(at('CheckpointVorAlt'))
   s.save({...first,title:'Alt'})
   fs.copyFileSync(s.a,s.b)
   s.save({...initial,title:'Neu'},'replace')
   fs.writeFileSync(s.a,read(s.a).slice(0,-100))
   const restart=new Store(s.dir)
   assert(restart.recovered && !restart.blocked)
   assert.equal(restart.current.title,'Neu')
   assert(!restart.list().some(e=>e.id==='@legacy'))
 })
 test('Switch destination carries state without duplicating an archive',()=>{
   for(const [i,s] of [partial,final,overview].entries()){
     const target=new Store(at('Transfer'+i))
     target.save(s,'replace')
     assert.deepEqual(new Store(target.dir).current,s)
     assert.equal(target.list().length,0)
     assert.equal(fs.existsSync(target.b),false)
   }
 })
 test('Legacy JSON compatibility and explicit legacy opt-in',()=>{
   for(const s of [initial,first,partial,both,final,overview]){
     assert.deepEqual(decode(legacy(s),true),s)
     assert.throws(()=>decode(legacy(s)))
   }
   const old=plain(final)
   delete old.place
   assert.deepEqual(decode(legacy(old),true),old)
   const s=new Store(at('Legacy'))
   s.save(decode(legacy(old),true),'replace')
   assert.deepEqual(new Store(s.dir).current,old)
   assert.equal(JSON.parse(read(s.a)).version,2)
 })
 test('Corrupt digest, invalid inputs and incomplete score validation',()=>{
   const s=new Store(at('Fehler'))
   s.save(final)
   const raw=read(s.a)
   assert.throws(()=>decode(raw.replaceAll('Schultendorf','Anderer Titel')))
   assert.throws(()=>decode(''))
   assert.throws(()=>decode('{"version":1,"tournament":null}',true))
   assert.throws(()=>decode('{"version":3,"tournament":{}}',true))
   for(const invalidate of [
     x=>x.players[0].ttr=-4,
     x=>x.players[1].name=' ',
     x=>x.players[2].active='yes',
     x=>x.step=0,
     x=>x.cap=-1,
     x=>x.factor=0,
     x=>x.pause=-1,
     x=>x.showRank=1,
     x=>x.place=10,
     x=>x.forced=999,
     x=>x.final[0]=x.final[1],
     x=>x.rounds[0].matches[1].override.pop(),
     x=>x.rounds[0].matches[1].override[0]=-1,
     x=>delete x.rounds[0].matches[1].override,
     x=>x.rounds[1].matches[0].results[1]=null,
     x=>x.rounds[1].matches[0].results[1]='4:3',
     x=>x.rounds[0].out.push(8),
     x=>x.rounds[0].matches[0].ids.reverse().pop(),
     x=>x.rounds[0].done=false,
     x=>x.rounds[1].done=false,
   ]){
     const changed=plain(final)
     invalidate(changed)
     assert.throws(()=>valid(changed))
     assert.throws(()=>decode(legacy(changed),true))
     assert.throws(()=>s.save(changed))
     assert.deepEqual(read(s.a),raw)
   }
   metrics.invalidCases=20
   noTemps(s.dir)
 })
 test('Damaged archive entries are isolated from healthy entries',()=>{
   const s=new Store(at('Archiv'))
   s.save(first);s.save(final,'finish')
   fs.writeFileSync(path.join(s.arc,'bad.turnier'),'xx')
   fs.writeFileSync(path.join(s.arc,'old.tmp'),'xx')
   assert(s.list().some(item=>item.id==='bad.turnier'&&item.damaged))
   assert(!s.list().some(item=>item.id==='old.tmp'))
   assert.equal(s.list().filter(item=>!item.damaged).length,1)
   assert.throws(()=>s.get('bad.turnier'))
   assert.throws(()=>s.get('nested/bad.turnier'))
   assert.throws(()=>s.get('unknown.turnier'))

   assert.deepEqual(new Store(s.dir).current,final)
 })
 for(const failure of ['truncated','digest']){
   test('Restart from embedded checkpoint after primary '+failure,()=>{
     const s=new Store(at(failure))
     s.save(first)
     s.save(partial)
     if(failure==='truncated')fs.writeFileSync(s.a,read(s.a).slice(0,-120))
     if(failure==='digest')fs.writeFileSync(s.a,read(s.a).replace('"0:3"','"3:1"'))
     const next=new Store(s.dir)
     assert(next.recovered && !next.blocked)
     assert.deepEqual(next.current,first)
     next.save(both)
     assert.deepEqual(new Store(s.dir).current,both)
     assert.equal(fs.existsSync(s.b),false)
     assert.equal(s.list().length,0)
     noTemps(s.dir)
   })
 }
 test('The embedded checkpoint never restores an explicitly discarded tournament',()=>{
    const s=new Store(at('Discard'))
    s.save(initial)
    s.save(final,'recover')
    fs.writeFileSync(s.a,read(s.a).slice(0,-100))
    assert.deepEqual(new Store(s.dir).current,final)
 })
 test('Corrupt primary + backup: block writes, preserve files, explicitly restore archive',()=>{
   const s=new Store(at('Defekt'))
   s.save(first);s.save(final,'finish')
   const entry=s.list().find(x=>x.id!=='@last')
   fs.writeFileSync(s.a,'A')
   fs.writeFileSync(s.b,'B')
   const restart=new Store(s.dir)
   assert(restart.blocked && !restart.recovered)
   assert.throws(()=>restart.save(initial))
   assert.throws(()=>restart.save(null))
   assert.equal(read(s.a),'A')
   assert.equal(read(s.b),'B')
   restart.save(restart.get(entry.id),'recover')
   assert(!restart.blocked)
   assert.deepEqual(new Store(s.dir).current,final)
   const bad=fs.readdirSync(s.dir).filter(f=>f.endsWith('.defekt')).map(f=>read(path.join(s.dir,f))).sort()
   assert.deepEqual(bad,['A']);assert.equal(read(s.b),'B')
   noTemps(s.dir)
 })
 test('Disk not writable during startup',()=>{
   mockFault('writeFileSync','EROFS',name=>String(name).includes('.probe-'),()=>new Store(at('Schreibschutz')))
   const blocked=at('statt-ordner')
   fs.writeFileSync(blocked,'old')
   assert.throws(()=>new Store(blocked))
   assert.equal(read(blocked),'old')
 })
 const cases=[
   ['openSync','ENOSPC',(file,flags)=>file.includes('Aktuell.turnier')&&flags==='wx','normal'],
   ['writeFileSync','ENOSPC',fd=>typeof fd==='number','normal'],
   ['fsyncSync','EIO',()=>true,'normal'],
   ['renameSync','EACCES',(_,file)=>file.endsWith('Aktuell.turnier'),'normal'],
   ['renameSync','EIO',(_,file)=>file.endsWith('Aktuell.turnier'),'finish'],
   ['renameSync','ENOSPC',(_,file)=>file.includes('Archiv'),'finish'],
   ['renameSync','EROFS',(_,file)=>file.includes('Archiv'),'finish'],
 ]
 for(const [i,[name,err,predicate,kind]] of cases.entries()){
   test('Simulated '+name+' '+err+' ('+kind+') leaves last committed tournament readable',()=>{
     const s=new Store(at('IO-'+i))
     s.save(first)
     const before=read(s.a)
     const target=kind==='finish'?final:both
     mockFault(name,err,predicate,()=>s.save(target,kind))
     assert.deepEqual(s.list(),[])
     assert.equal(read(s.a),before)
     assert.deepEqual(s.current,first)
     assert.deepEqual(new Store(s.dir).current,first)
     noTemps(s.dir)
     s.save(target,kind)
     assert.deepEqual(new Store(s.dir).current,target)
     assert.equal(s.list().length,kind==='finish'?1:0)
   })
 }
 test('Size limits and unsupported archives',()=>{
   const file=at('Oversize.turnier')
   fs.writeFileSync(file,'unchanged')
   assert.throws(()=>atomic(file,'x'.repeat(32*1024*1024+1)))
   assert.equal(read(file),'unchanged')
   fs.truncateSync(file,32*1024*1024+1)
   assert.throws(()=>read(file))
   fs.truncateSync(file,0)
 })
 test('No aliasing if mutable UI state changes after commit',()=>{
   const s=new Store(at('Referenzen'))
   const value=plain(first)
   s.save(value)
   value.players[0].name='XYZ'
   assert.deepEqual(s.current,first)
   assert.equal(fs.existsSync(s.b),false)
   assert.equal(JSON.parse(read(s.a)).digest,crypto.createHash('sha256').update(JSON.stringify(first)).digest('hex'))
 })
 test('Interrupted recovery preserves both bad copies and the selected recovery point',()=>{
   const s=new Store(at('Rettung'))
   s.save(first);s.save(final,'finish')
   const id=s.list().find(x=>x.id!=='@last').id
   fs.writeFileSync(s.a,'torn-a')
   fs.writeFileSync(s.b,'torn-b')
   const restart=new Store(s.dir)
   mockFault('copyFileSync','ENOSPC',file=>file===s.a,()=>restart.save(restart.get(id),'recover'))
   assert.equal(read(s.a),'torn-a')
   assert.equal(read(s.b),'torn-b')
   assert.deepEqual(restart.get(id),final)
   assert(restart.blocked)
   restart.save(first,'recover')
   assert.deepEqual(new Store(s.dir).current,first)
   noTemps(s.dir)
 })
 test('Interrupted reset preserves active state and recoverable final draw',()=>{
   const s=new Store(at('Abbruch'))
   s.save(both);s.save(final,'finish');s.save(overview)
   mockFault('renameSync','EIO',(_,file)=>file===s.a,()=>s.save(null))
   const restored=new Store(s.dir)
   assert.deepEqual(restored.current,overview)
   assert.equal(fs.existsSync(restored.b),false)
   assert(restored.list().some(item=>item.id!=='@last' && item.final))
   noTemps(s.dir)
 })
 test('Simulated USB disconnect, reconnect, save and reopen from copied media',()=>{
   const dir=at('USB')
   const s=new Store(dir)
   s.save(first)
   fs.renameSync(dir,at('offline'))
   assert.throws(()=>s.save(partial))
   assert.deepEqual(s.current,first)
   fs.renameSync(at('offline'),dir)
   s.save(partial)
   fs.cpSync(dir,at('Mac-Kopie'),{recursive:true})
   const copyStore=new Store(at('Mac-Kopie'))
   assert.deepEqual(copyStore.current,partial)
   assert(!fs.existsSync(copyStore.b))
   assert.deepEqual(copyStore.list(),[])
   noTemps(s.dir)
 })
 test('Simulated storage error on binary PDF replacement leaves previous bytes intact',()=>{
   const s=new Store(at('Dateiausgabe'))
   const pdf=path.join(s.pdf,'Stand – März.pdf')
   const sample=Buffer.from([0xff,0x01,0x00,0x8e,0x3b,0x0a])
   atomic(pdf,sample)
   mockFault('renameSync','EACCES',(_,file)=>file===pdf,()=>atomic(pdf,Buffer.from('updated')))
   assert.deepEqual(fs.readFileSync(pdf),sample)
   atomic(pdf,Buffer.from('new'))
   assert.equal(read(pdf),'new')
   noTemps(s.dir)
 })
 console.log('Store:',metrics)
}
tests().catch(err=>{console.error(err);process.exitCode=1})
