// 仅在专用测试端口使用，完成后释放房间。
const assert=require('node:assert/strict'),C=require('./game.js')
const url='http://127.0.0.1:'+(process.argv[2]||19879)
const keys=[0,1,2].map(()=>require('node:crypto').randomBytes(16).toString('hex'))
async function call(s,op,day,order=C.skip(),team=0){
 const resp=await fetch(url+'/room',{method:'POST',headers:{'X-Town':'1','content-type':'application/json'},body:JSON.stringify({op,seat:keys[s],day,order,team,overlap:day%2===0})})
 assert.equal(resp.status,200)
 return resp.json()
}
async function test(){
 assert.equal((await fetch(url)).status,200)
 for(let team of [0,1]){
  let a=await call(0,'solo',0,C.skip(),team)
  assert(a.bot&&a.s===team)
  let unit=a.g.units.find(u=>u.kind===2)
  const m=team?{x:unit.x,y:unit.y,k:4,type:3}:{x:unit.x,y:unit.y,k:1}
  let b=await call(0,'play',0,m)
  assert.equal(b.g.day,1)
  assert.equal(b.g.field.ranks,4);assert.equal(b.g.field.heat.length,54000)
  if(team)assert(b.g.units.some(u=>u.strain===3))
  else assert(b.g.summary[0]>0)
  await call(0,'leave')
 }
 let host=await call(0,'host')
 assert(host.waiting);assert.equal((await call(1,'join')).s,1)
 assert((await call(2,'join')).error)
 assert((await call(0,'play',0,{x:31,y:1,k:1})).error)
 for(let d=0;d<100;d++){
  const a=await call(0,'play',d)
  assert(a.ready)
  let {g}=await call(1,'play',d)
  assert.equal(g.day,d+1);assert.equal(g.end,d===99)
  assert.equal(g.overlap,d%2===0)
  assert.equal(g.field.metrics.length,4)
  assert.deepEqual((await call(0,'state',d)).g,g)
  assert.equal((await call(0,'state',d+1)).g,undefined)
  if(d%10===9&&d!==99)assert(C.score(g)[0]>=2)
 }
 await call(0,'leave');assert((await call(1,'state',100)).gone)
 console.log('PASS HTTP, both solo factions, evolution, targeting, 100 synchronized turns, 4 MPI ranks, alternating overlap')
}
test().catch(err=>{console.error(err);process.exitCode=1})
