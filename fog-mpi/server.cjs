'use strict'
const http=require('node:http'),os=require('node:os'),fs=require('node:fs')
const C=require('./game.js'),open=require('./worker.cjs')
const assets=new Map(['index.html','art.js','game.js','client.js'].map(f=>['/'+f,fs.readFileSync(__dirname+'/'+f)]))
const port=Number(process.argv[2])||8789
const p=Number(process.argv[3])||4,scale=Number(process.argv[4])||64,steps=Number(process.argv[5])||10
if(![1,2,4].includes(p)||![16,32,64].includes(scale)||!Number.isInteger(steps)||steps<1||steps>40)throw Error('Use node server.cjs port 1|2|4 16|32|64 1..40')
const worker=open(p,scale,steps)
let g,players=[],moves=[],seen=[],deadline=0,bot=false
function clear(){players=[];moves=[];seen=[];deadline=0;bot=false;g=null}
async function tick(){
 if(!g)return
 if(players.some((s,i)=>s!=='AI'&&Date.now()-seen[i]>180000))return clear()
 if(players.length!==2||g.end||(!(moves[0]&&moves[1])&&(bot||Date.now()<deadline)))return
 let orders=[0,1].map(i=>moves[i]||C.skip())
 let day=g.day+1
 const field=await worker.step(day,C.night(day),C.wind(day),g.overlap,C.sources(g,orders))
 C.advance(g,orders,field)
 moves=[];deadline=Date.now()+15000
}
async function route({op,seat,day,order,overlap,team}){
 if(typeof seat!=='string'||!/^[a-f0-9]{32}$/.test(seat))return {error:'无效身份'}
 await tick()
 let s=players.indexOf(seat)
 if(s<0){
  if((op==='host'||op==='solo')&&!players.length){
   g=C.create();bot=op==='solo'
   s=bot&&team===1?1:0;players[s]=seat
   if(bot)players[1-s]='AI'
  }else if(op==='join'&&players.length===1){players.push(seat);s=1;deadline=Date.now()+15000}
  else return {gone:op==='state'||op==='play'||op==='leave',error:op==='join'&&!players.length?'请先由房主创建对局。':op==='state'||op==='play'||op==='leave'?'房间已结束或过期。':'已有对局，请先退出原房间。'}
 }
 seen[s]=Date.now()
 if(op==='leave'){clear();return {}}
 if(op==='play'&&players.length===2&&!g.end&&day===g.day&&!moves[s]){
  if(!C.allowed(g,s,order))return {error:'资源或目标已变化，请重新选择。'}
  if((s===0||bot)&&typeof overlap==='boolean')g.overlap=overlap
  moves[s]={k:order.k,x:order.x,y:order.y,id:order.k?null:order.id,type:order.type}
  if(bot)moves[1-s]=C.ai(g,1-s)
  await tick()
 }
 // 相同轮次的轮询不重复传热力图。
 return {g:op==='state'&&day===g.day?undefined:g,s,bot,waiting:players.length<2,ready:!!moves[s],ms:Math.max(0,deadline-Date.now())}
}
// 一局对应一份常驻环境。按序处理网络与计时器事件，避免同一轮推进两次。
let queue=Promise.resolve()
function enqueue(fn){
 const task=queue.then(fn)
 queue=task.catch(err=>{console.error(err);clear()})
 return task
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 const url=req.url==='/'?'/index.html':req.url
 if(req.method==='GET'&&assets.has(url)){
  res.setHeader('Content-Type',url.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8')
  return res.end(assets.get(url))
 }
 if(url!=='/room'||req.method!=='POST'||req.headers['x-town']!=='1'){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type','application/json')
 try{
  let body=''
  for await(let part of req){body+=part;if(body.length>2048)throw Error()}
  const data=JSON.parse(body)
  if(!data||typeof data!=='object')throw Error()
  res.end(JSON.stringify(await enqueue(()=>route(data))))
 }catch{res.writeHead(400);res.end('{"error":"请求失败，请检查 MPI 终端。"}')}
})
worker.ready.then(()=>{
 setInterval(()=>enqueue(tick),200).unref()
 server.listen(port,'0.0.0.0',()=>{
  console.log('MPI',p,'ranks',30*scale,'x',18*scale,'steps',steps)
  console.log('Local http://127.0.0.1:'+port)
  for(let a of Object.values(os.networkInterfaces()).flat())if(a.family==='IPv4'&&!a.internal)console.log('LAN http://'+a.address+':'+port)
 })
}).catch(err=>{console.error(err);worker.stop();process.exitCode=1})
for(let sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{server.close();worker.stop()})
