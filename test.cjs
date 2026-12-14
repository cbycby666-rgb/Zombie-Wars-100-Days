// Run only against an empty test room.
const assert=require('node:assert/strict')
const url='http://127.0.0.1:'+(process.argv[2]||18787)
async function api(s,op='state',args=''){
 const res=await fetch(url+'/'+op+'/'+String(s).repeat(32)+'/'+args,{method:'POST',headers:{'X-City':'1'}})
 return res.json()
}
async function run(){
 let page=await (await fetch(url)).text()
 assert(page.includes('async function poll'))
 assert.equal((await api(0)).slots,0)
 const a=await api(0,'join','lan')
 let b=await api(1,'join','lan')
 assert.equal(b.s,1);assert.equal(a.s,0)
 assert.equal((await api(2,'join','lan')).s,-1)
 let i=a.map.indexOf('1',1000),xy=(i%100)+'/'+Math.floor(i/100)
 let move=(s,k,d=b.day)=>api(s,'play',[b.g,d,k,xy].join('/'))
 await move(0,1);await move(0,0)
 b=await move(1,1)
 assert.equal(b.map,a.map);assert.equal(b.last[0],1)
 await move(0,2);b=await move(1,1)
 assert.equal(b.map[i],'9')
 assert.equal(!!(await move(0,1,0)).ready,false)
 await new Promise(resolve=>setTimeout(resolve,5300))
 b=await api(1);assert.equal(b.day,3);assert.equal(b.map[i],'5')
 await move(0,0);b=await move(1,0);assert.equal(b.map[i],'1')
 for(let d=4;d<100;d++){
  await move(0,d%5?0:3);b=await move(1,1)
  assert.equal(b.day,d+1);assert.equal(b.history.length,d+2)
  assert.equal(b.blue,b.map.split('').filter(v=>(parseInt(v,16)&3)==1).length)
 }
 assert.equal((await move(0,1)).day,100)
 await api(0,'reset')
 b=await api(0,'join','ai');assert.equal(b.bot,1)
 assert.equal((await move(0,1)).day,1)
 await api(0,'reset')
 console.log('PASS: 100 turns, shields, timeout, AI and reset')
}
run().catch(e=>{console.error(e);process.exitCode=1})
