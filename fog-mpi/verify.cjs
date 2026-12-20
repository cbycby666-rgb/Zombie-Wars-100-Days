'use strict'
const assert=require('node:assert/strict'),open=require('./worker.cjs'),C=require('./game')
async function simulation(p,overlap,days){
 const g=C.create(),w=open(p,64,10)
 const result=[]
 try{
  await w.ready
  for(let day=1;day<=days;day++){
   let moves=[C.ai(g,0),C.ai(g,1)]
   const f=await w.step(day,C.night(day),C.wind(day),overlap,C.sources(g,moves))
   assert.equal(f.heat.length,54000);assert.equal(f.tiles.length,540);assert.equal(f.metrics.length,p)
   assert(f.tiles.flat().every(v=>Number.isFinite(v)&&v>=0&&v<=1.00001))
   C.advance(g,moves,f)
   assert.equal(g.units.length,new Set(g.units.map(u=>u.x+u.y*30)).size)
   assert(g.units.every(u=>!C.house(u.x,u.y)))
   result.push({tiles:f.tiles,heat:f.heat,hot:f.hot,units:JSON.stringify(g.units),hp:g.hp.slice(),time:Math.max(...f.metrics.map(m=>m[3]))})
  }
  if(days===100)assert(g.end)
  console.log(p,overlap?'overlap':'immediate',days,'days, median ms',result.map(r=>r.time).sort((a,b)=>a-b)[Math.floor(days/2)],'final',C.score(g))
 }finally{w.stop()}
 return result
}
async function test(){
 // 覆盖四条分区的边界、昼夜切换、技能与 100 天对局。
 let ref=await simulation(1,false,100)
 for(let [p,overlap] of [[4,true],[4,false],[2,true]]){
  let data=await simulation(p,overlap,100)
  data.forEach((v,i)=>{
   let {time,...actual}=v,{time:t,...expected}=ref[i]
   assert.deepEqual(actual,expected,'diverged on day '+(i+1))
  })
 }
 console.log('PASS: all 100 snapshots match the one-rank reference')
}
test().catch(err=>{console.error(err.message);process.exitCode=1})
