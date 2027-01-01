// Run with Node.js >=20: node tests/rules.mjs [seed]
// No writes or dependencies. The fixtures follow the original club README.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {draw, shuffle, byePool, pauses, roundPoints, points, handicaps, roundBreaks} from '../app/web/rules.js'
import {valid} from '../app/store.cjs'
import {ceremony} from '../app/web/awards.js'

const source = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const hash = createHash('sha256').update(source('../app/web/rules.js')).digest('hex')
// Execute just the app's standings function. Do not initialize a renderer or fake a tournament controller.
const implementation = source('../app/web/app.js').match(/^function standings\(\)\s*\{[^]*?^\}/m)
assert(implementation,'Update standings harness if its definition has changed')
const standings = new Function('state', 'roundPoints', implementation[0]+'; return standings()')
const seed = Number(process.argv[2] ?? 0x7012027) >>> 0
assert(seed, 'Seed must be nonzero')
let rng = seed
const random = () => {
  rng ^= rng << 13
  rng ^= rng >>> 17
  rng ^= rng << 5
  return (rng >>> 0) / 4294967296
}
const pick = arr => arr[Math.floor(random()*arr.length)]
const range = n => Array.from({length:n}, (_,i)=>i)
const copy = obj => JSON.parse(JSON.stringify(obj))
const asc = (a,b)=>a-b
const metrics = {
  seed, hash, teams:0, singles:0, handicaps:0, tournaments:0, rounds:0,
  matches:0, byes:0, forced:0, absences:0, late:0, corrections:0, overrides:0,
  tiedPlayers:0, tiesInFinal:0, restarts:0, largest:0
}
const f = 15/7
const teamScores = ['3:0','0:3','3:1','1:3','3:2','2:3']
const singlesScores = ['4:0','0:4','4:1','1:4','4:2','2:4','4:3','3:4']

// For a game on N sets each side's base points are N plus its set difference.
// The bonus goes to the side winning more games, not the side with the most sets.
function referenceScore(m, factor){
  if(m.override) return [...m.override]
  if(m.results.some(x=>x===null)) return null
  const extra=m.ids.length===2
  const diff=m.results.map(s=>Number(s[0])-Number(s[2]))
  const margin=diff.reduce((a,b)=>a+b,0)
  const winner=diff.filter(v=>v>0).length > diff.length/2 ? 0 : 1
  return m.ids.map((_,i)=>{
    const raw=(extra?7:15)+(i%2===0 ? margin : -margin)
    return Math.floor(raw*(extra?factor:1)+0.5)+(winner===i%2?3:0)
  })
}
function fixed(){
  const table=[
    ['3:1 2:3 3:0',22],['3:0 3:0 3:0',27],['3:2 3:2 3:2',21],
    ['3:2 2:3 3:2',19],['3:2 3:2 0:3',17]
  ]
  for(const [scores,n] of table)
    assert.deepEqual(points({ids:range(4),results:scores.split(' ')},f),[n,33-n,n,33-n])
  for(const [lose,n] of [27,24,22,20].entries()){
    assert.deepEqual(points({ids:range(2),results:['4:'+lose]},f),[n,33-n])
    assert.deepEqual(points({ids:range(2),results:[lose+':4']},f),[33-n,n])
  }
  for(const a of teamScores)for(const b of teamScores)for(const c of teamScores){
    const m={ids:range(4),results:[a,b,c]}
    const actual=points(m,f)
    assert.deepEqual(actual,referenceScore(m,f))
    assert.equal(actual[0]+actual[1],33)
    assert.deepEqual(points(m,23),actual)
    metrics.teams++
  }
  for(const s of singlesScores)for(const k of [f,1,1.5,2.4,1/3,0.5]){
    const m={ids:range(2),results:[s]}
    assert.deepEqual(points(m,k),referenceScore(m,k))
    metrics.singles++
  }
  for(const ids of [range(2),range(4)]){
    const m={ids,results:ids.length===2?[null]:['3:2',null,'0:3']}
    assert.equal(points(m,f),null)
    m.override=ids.map(i=>1.5*i)
    assert.deepEqual(points(m,f),m.override)
  }
  const ex={players:[1200,1400,1499,1400].map(ttr=>({ttr})),step:50,cap:5}
  assert.deepEqual(handicaps(range(4),ex),[4,-1,1])
  assert.deepEqual(handicaps([1,0,3,2],ex),[-4,1,-1])
  const differences=[-501,-250,-100,-99,-50,-49,-1,0,1,49,50,99,100,249,250,501]
  for (const step of [1,37,50,100])for(const cap of [0,1,5,9]){
    const h=(diff)=>range(cap).filter(i=>(i+1)*step<=Math.abs(diff)).length*Math.sign(diff)
    for (const a of differences)for(const b of differences){
      const state={players:[1300,1300+a,1300,1300+b].map(ttr=>({ttr})),step,cap}
      const net=h(a)+h(b)
      const ref=[h(a),h(b),net<0?Math.ceil(net/2):Math.floor(net/2)].map(v=>v||0)
      assert.deepEqual(handicaps(range(4),state).map(v=>v||0),ref)
      assert.deepEqual(handicaps(range(2),state).map(v=>v||0),[ref[0]])
      metrics.handicaps+=2
    }
  }
  assert.throws(()=>draw(fixture(1),null))
  assert.throws(()=>draw(fixture(3),null))
  assert.throws(()=>draw(fixture(4),1))
  const t=fixture(6)
  // Two rounds always allow four distinct extra players. By the third, remaining
  // people may be on opposite sides of both eligible TTR boundaries.
  for(let i=0;i<2;i++){
    const r=draw(t,null)
    r.done=true
    t.rounds.push(r)
  }
  assert.equal(new Set(t.rounds.flatMap(r=>r.matches[0].ids)).size,4)
  for(const n of [2,3])assert.throws(()=>draw({...fixture(n),extraSingles:false},null),/vier/)
  for(const n of [4,5,6,7,10,11,16,17,18,19,22,23]){
    const s={...fixture(n),extraSingles:false}
    for(let i=0;i<7;i++){
      const r=draw(s,null)
      const {byes,out}=roundBreaks(r)
      assert.equal(byes.length,n%4)
      assert.deepEqual(out,[])
      assert.equal(r.matches.length,Math.floor(n/4))
      assert.deepEqual([...r.matches.flatMap(m=>m.ids),...byes].sort(asc),range(n))
      for(const m of r.matches){
        assert.equal(m.ids.length,4)
        assert(handicaps(m.ids,s).every(Number.isFinite))
        m.results=['3:2','3:2','0:3']
      }
      r.done=true
      s.rounds.push(r)
      valid(s)
      const counts=range(n).map(j=>pauses(s,j))
      assert(Math.max(...counts)-Math.min(...counts)<=1)
      assert(byes.every(j=>roundPoints(s,r)[j]===s.pause))
    }
  }
  const manual={...fixture(8),extraSingles:false}
  manual.players[7].active=false
  assert.throws(()=>draw(manual,7))
  const r=draw(manual,0)
  assert.equal(r.bye,0)
  assert.equal(r.extraByes.length,2)
  assert.deepEqual(roundBreaks(r).out,[7])
  manual.rounds.push(r)
  valid(manual)
  for(const extraByes of [[0],[1,1],[-1],[r.upper[0]],[...r.extraByes,7]])
    assert.throws(()=>valid({...manual,rounds:[{...r,extraByes}]}))
  const equal=fixture(4)
  equal.rounds=[{done:true,out:[],bye:null,matches:[{ids:range(4),results:null,override:[15,15,15,15]}]}]
  equal.final=[3,0,2,1]
  assert.deepEqual(standings(copy(equal),roundPoints).ids,equal.final)
  assert.equal(standings(equal,roundPoints).tied.size,4)
  assert.match(ceremony(equal,standings(equal,roundPoints)),/aw-lot-notice/)
  const noTie=fixture(4)
  noTie.rounds=[{done:true,out:[],bye:null,matches:[{ids:range(4),results:null,override:[18,15,12,9]}]}]
  noTie.final=range(4)
  assert.doesNotMatch(ceremony(noTie,standings(noTie,roundPoints)),/aw-lot-notice/)
}

function player(i){
  const names=['Jörg Müller','O’Malley','Łukasz Żółć','Núñez','Zoë & Frida','Özlem Şahin','長い名前','🎾','E\u0301lodie','Max <Club>','Jasmin von der '+'Schultendorf-'.repeat(12)+'Wiese']
  return {name:names[i%names.length]+' '+i,ttr:pick([900,1211,1500,1500,1500,1799,1899]),active:true,lot:random()}
}
function fixture(n){
  return {title:'Vereinsmeisterschaft • Winter',players:range(n).map(player),rounds:[],forced:null,final:null,
    showRank:false,step:50,cap:5,factor:f,pause:15}
}
function expectedRound(state,round){
  const values=state.players.map(()=>state.pause)
  for(const match of round.matches){
    const scores=referenceScore(match,state.factor)
    match.ids.forEach((id,i)=>values[id]=scores===null?null:scores[i])
  }
  return values
}
function checkRanks(s){
  const scores=s.rounds.filter(r=>r.done).map(r=>expectedRound(s,r))
  const totals=s.players.map((_,i)=>scores.reduce((a,b)=>a+b[i],0))
  const ids=(s.final?[...s.final]:range(s.players.length)).sort((a,b)=>totals[b]-totals[a])
  const tied=ids.filter(i=>ids.some(j=>j!==i && totals[i]===totals[j]))
  const actual=standings(s,roundPoints)
  assert.deepEqual(actual.ids,ids)
  assert.deepEqual(actual.total,totals)
  assert.deepEqual(actual.rounds,scores)
  assert.deepEqual([...actual.tied].sort(asc),tied.sort(asc))
  return tied.length
}
function testDraw(s,active,bye){
  const original=JSON.stringify(s)
  const round=draw(s,bye)
  assert.equal(JSON.stringify(s),original,'drawing mutated previous rounds or TTR order')
  const ordered=active.filter(i=>i!==bye).sort((a,b)=>s.players[b].ttr-s.players[a].ttr||s.players[a].lot-s.players[b].lot)
  const {upper,lower,out,matches}=round,n=ordered.length
  assert.equal(round.bye,bye)
  assert.equal(round.done,false)
  assert.deepEqual(out,range(s.players.length).filter(i=>!active.includes(i)))
  assert.deepEqual(upper.concat(lower),ordered)
  assert.equal(Math.abs(upper.length-lower.length),n%4)
  assert.equal(matches.filter(m=>m.ids.length===4).length,Math.floor(n/4))
  assert.equal(matches.filter(m=>m.ids.length===2).length,(n%4)/2)
  assert.deepEqual([...matches.flatMap(m=>m.ids),...out,...(bye===null?[]:[bye])].sort(asc),range(s.players.length))
  for(const m of matches){
    assert.deepEqual(m.results,m.ids.length===2?[null]:[null,null,null])
    if(m.ids.length===4){
      assert.deepEqual(m.ids.map(i=>upper.includes(i)),[true,true,false,false])
    }else{
      assert(m.ids.every(i=>(upper.length>lower.length?upper:lower).includes(i)))
      // Check the minimum possible extra-match load over both possible TTR group boundaries.
      const loads=s.players.map(()=>0)
      for(const r of s.rounds)for(const game of r.matches)if(game.ids.length===2)game.ids.forEach(i=>loads[i]++)
      const minSum=arr=>arr.map(i=>loads[i]).sort(asc).slice(0,2).reduce((a,b)=>a+b)
      const L=n/2+1
      assert.equal(minSum(m.ids),Math.min(minSum(ordered.slice(0,L)),minSum(ordered.slice(-L))))
    }
  }
  assert.deepEqual(roundPoints(s,round),expectedRound(s,round))
  return round
}
function simulate(n,rCount,changing){
  let state=fixture(n)
  state.pause=pick([0,13.5,15,15,17])
  state.factor=pick([f,f,1.8,2.5])
  const pauseCounts=state.players.map(()=>0)
  for(let r=0;r<rCount;r++){
    if(changing&&r===2){
      const id=state.players.length
      state.rounds.forEach(x=>x.out.push(id))
      state.players.push(player(id))
      pauseCounts.push(r)
      assert(state.rounds.every(x=>roundPoints(state,x)[id]===state.pause))
      metrics.late++
    }
    if(changing&&r>0){
      state.players.forEach(p=>p.active=random()>.16)
      if(state.players.filter(p=>p.active).length<2)state.players[0].active=state.players[1].active=true
    }
    const active=range(state.players.length).filter(i=>state.players[i].active)
    const minPause=Math.min(...active.map(i=>pauseCounts[i]))
    const pool=active.filter(i=>pauseCounts[i]===minPause)
    assert.deepEqual(byePool(state,active),pool)
    let bye=null
    if(active.length%2){
      const forced=changing&&r%3===1
      bye=forced?pick(active):shuffle(pool)[0]
      metrics.byes++
      if(forced)metrics.forced++
    }
    const round=testDraw(state,active,bye)
    state.rounds.push(round)
    assert.deepEqual(state.players.map((_,i)=>pauses(state,i)),pauseCounts)
    round.matches.forEach((m,k)=>{
      m.results=m.results.map(()=>pick(m.ids.length===4?teamScores:singlesScores))
      if(changing&&r===3&&k===0){
        m.results[0]=null
        m.override=m.ids.map(()=>pick([0,6.5,17.25,19]))
        metrics.overrides++
      }
    })
    assert.deepEqual(roundPoints(state,round),expectedRound(state,round))
    if(bye!==null)pauseCounts[bye]++
    for(const i of round.out)pauseCounts[i]++
    round.done=true
    assert.deepEqual(state.players.map((_,i)=>pauses(state,i)),pauseCounts)
    checkRanks(state)
    metrics.rounds++
    metrics.absences+=round.out.length
    metrics.matches+=round.matches.length
    if(r===4){
      const later=JSON.stringify(state.rounds.slice(1))
      const old=state.rounds[0].matches[0]
      old.results[0]=old.results[0].split(':').reverse().join(':')
      checkRanks(state)
      assert.equal(JSON.stringify(state.rounds.slice(1)),later)
      metrics.corrections++
    }
    if(r%2===1){
      const previous=state
      state=copy(previous)
      assert.deepEqual(state,previous)
      checkRanks(state)
      metrics.restarts++
    }
  }
  const ids=range(state.players.length)
  state.final=shuffle(ids)
  assert.deepEqual([...state.final].sort(asc),ids)
  const ties=checkRanks(state)
  metrics.tiedPlayers+=ties
  metrics.tiesInFinal+=Number(ties>0)
  assert.deepEqual(standings(copy(state),roundPoints),standings(state,roundPoints))
  metrics.restarts++
  metrics.largest=Math.max(state.players.length,metrics.largest)
  metrics.tournaments++
}
const originalRandom=Math.random
try{
  Math.random=random
  fixed()
  for(const n of [...range(31).map(i=>i+2),37,42,49,63,64,100,128]){
    simulate(n,6,false)
    simulate(n,8,true)
  }
  console.log('PASS',JSON.stringify(metrics,null,2))
}catch(error){
  console.error('First failure after:',metrics)
  throw error
}finally{
  Math.random=originalRandom
}
