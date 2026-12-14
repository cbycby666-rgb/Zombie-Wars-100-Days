const server=require('./cloud.cjs'),assert=require('node:assert/strict')
server.listen(0,'127.0.0.1',async()=>{
 try{
  const base='http://127.0.0.1:'+server.address().port
  assert.equal(await (await fetch(base+'/health')).text(),'ok')
  assert.match(await (await fetch(base)).text(),/online.js/)
  let code
  const call=async(n,op,extra={})=>(await fetch(base+'/game',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:String(n).repeat(32),code,op,...extra})})).json()
  let a=await call(1,'create',{name:'玩家一'})
  code=a.code
  assert.match(code,/^[0-9]{6}$/)
  assert.equal((await call(1,'create')).code,code)
  const other=(await call(3,'create')).code
  assert.notEqual(other,code)
  assert.equal((await call(2,'join')).s,1)
  assert.ok((await call(3,'join')).error)
  assert.equal((await call(1,'ready')).started,false)
  assert.equal((await call(2,'ready')).started,true)
  let b
  for(let day=0;day<100;day++){
   let m=await call(1,'play',{day,move:[1,60,30]})
   assert.ok(m.ready)
   b=await call(2,'play',{day,move:[1,20,50]})
   assert.equal(b.day,day+1)
   if(day===30){
    const reconnect=await call(1,'state')
    assert.equal(reconnect.map,b.map)
    assert.equal(reconnect.s,0)
    assert.ok((await call(1,'state',{version:reconnect.version})).same)
   }
  }
  assert.equal((await call(3,'state',{code:other})).day,0)
  assert.equal((await call(1,'play',{day:100,move:[0,0,0]})).day,100)
  console.log('PASS: rooms, readiness, reconnection, 100 rounds, final lock')
 }finally{server.close()}
})
