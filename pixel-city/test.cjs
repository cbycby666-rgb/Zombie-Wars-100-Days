const assert=require('node:assert/strict'),C=require('./game.js')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const skip=C.skip()
// 地图点击时客户端需要用导出的 valid 判断目标是否越界。
assert(C.valid(0,0)&&C.valid(C.W-1,C.H-1))
assert(!C.valid(C.W,0)&&!C.valid(0,-1)&&!C.valid(0.5,1))
function battle(...units){
 let g=C.create()
 g.units=units.map(([x,y,kind],id)=>({id,x,y,kind,rest:0,guard:0,goal:null}))
 return g
}
let g=battle([3,4,1],[3,5,2])
for(let i=0;i<3;i++)C.advance(g,[skip,{x:3,y:4,k:1}])
assert.equal(g.units[0].kind,3)
g=battle([7,6,3],[7,7,2])
C.advance(g,[]);assert.equal(g.summary[3],1);assert.equal(g.units.length,1)
g=battle([7,6,1],[7,7,2],[6,6,1],[6,7,1],[6,8,1],[7,8,1],[8,7,1],[8,6,1],[8,8,1])
C.advance(g,[]);assert.equal(g.summary[1],1)
g=battle([1,1,1],[27,17,2])
C.advance(g,[{k:0,id:0,x:7,y:6},{k:0,id:1,x:25,y:17}])
assert.deepEqual(g.units.map(u=>u.x),[2,26])
for(let seed=1;seed<=10;seed++){
 g=C.create(seed)
 for(let day=1;day<=100;day++){
  C.advance(g,[C.ai(g,0),C.ai(g,1)])
  assert.equal(g.day,day);assert.equal(g.end,day===100)
  let cells=new Set()
  for(let u of g.units){
   assert(!C.house(u.x,u.y));assert(u.x>=0&&u.x<C.W&&u.y>=0&&u.y<C.H)
   cells.add(u.x+u.y*C.W)
  }
  assert.equal(cells.size,g.units.length)
 }
}
console.log('PASS movement, safety, evolution, combat, 10 x 100 days')
async function main(){
 const port=19237,child=spawn(process.execPath,[__dirname+'/server.cjs',String(port)],{windowsHide:true})
 try{
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('server exited')})])
  async function call(i,op,day,order){
   let r=await fetch('http://127.0.0.1:'+port+'/room',{method:'POST',headers:{'X-Town':'1','Content-Type':'application/json'},body:JSON.stringify({op,seat:String(i).repeat(32),day,order})})
   return r.json()
  }
  assert((await call(1,'host')).waiting)
  assert.equal((await call(2,'join')).s,1)
  assert((await call(3,'join')).error)
  assert.equal((await call(1,'play',0,{k:1,x:500,y:5})).ready,false)
  for(let day=0;day<100;day++){
   let a=await call(1,'play',day,day%3?skip:{x:24,y:9,k:1})
   assert(a.ready);assert(!a.g.end)
   let b=await call(2,'play',day,day%3?skip:{x:9,y:8,k:1})
   assert.equal(b.g.day,day+1);assert.equal(b.g.end,day===99)
   assert.deepEqual((await call(1,'state')).g,b.g)
  }
  await call(2,'leave')
  assert((await call(1,'state')).gone)
  console.log('PASS local server, two seats, 100 synchronized days and exit')
 }finally{child.kill()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
