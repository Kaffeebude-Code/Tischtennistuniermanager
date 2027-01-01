// Exhaustive count matrix for both modes. Keep the regular test run short.
import {strict as assert} from 'node:assert'
import {draw,roundBreaks,handicaps,roundPoints} from '../app/web/rules.js'
import {valid} from '../app/store.cjs'

let seed=20270102
const original=Math.random
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
try {
  for(const extraSingles of [true,false]){
    let played=0, rejected=0
    for(let n=2;n<=512;n++){
      const players=Array.from({length:n},(_,i)=>({name:'Test '+i,ttr:1750-i,active:true,lot:Math.random()}))
      const state={title:'Alle Teilnehmerzahlen',players,extraSingles,rounds:[],forced:null,final:null,
        step:50,cap:5,pause:15,factor:15/7,showRank:false}
      if(!extraSingles && n<4){
        assert.throws(()=>draw(state,null),/vier/)
        assert.equal(state.rounds.length,0)
        rejected++
        continue
      }
      const r=draw(state,n%2?n-1:null)
      state.rounds.push(r)
      valid(state)
      const {byes,out}=roundBreaks(r)
      assert.equal(byes.length,n%(extraSingles?2:4))
      assert.equal(out.length,0)
      const ids=[...byes,...r.matches.flatMap(m=>m.ids)]
      assert.deepEqual(ids.sort((a,b)=>a-b),players.map((_,i)=>i))
      assert.equal(r.matches.filter(m=>m.ids.length===2).length,Number(extraSingles && n%4>=2))
      for(const m of r.matches){
        assert(handicaps(m.ids,state).every(Number.isFinite))
        m.results=m.ids.length===2?['4:2']:['3:0','2:3','3:2']
      }
      r.done=true
      valid(state)
      assert(roundPoints(state,r).every(Number.isFinite))
      played++
    }
    console.log({extraSingles,played,rejected})
  }
}finally{Math.random=original}
