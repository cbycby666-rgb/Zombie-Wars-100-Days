const http=require('node:http'),os=require('node:os'),fs=require('node:fs'),C=require('./game.js')
const assets=new Map(['index.html','art.js','game.js','client.js'].map(f=>['/'+f,fs.readFileSync(__dirname+'/'+f)]))
let g,players=[],moves=[],deadline=0,lastSeen=[]
function clear(){players=[];moves=[];deadline=0;lastSeen=[]}
function tick(){
 if(players.some((_,i)=>Date.now()-lastSeen[i]>180000))return clear()
 if(players.length===2&&!g.end&&((moves[0]&&moves[1])||Date.now()>=deadline)){
  C.advance(g,moves);moves=[];deadline=Date.now()+15000
 }
}
setInterval(tick,100)
function route({op,seat,day,order}){
 if(!/^[a-f0-9]{32}$/.test(seat)||typeof seat!=='string')return {error:'无效身份'}
 tick()
 let s=players.indexOf(seat)
 if(s<0){
  if(op==='host'&&!players.length){g=C.create();players.push(seat);s=0}
  else if(op==='join'&&players.length===1){players.push(seat);s=1;deadline=Date.now()+15000}
  else return {gone:true,error:op==='join'&&!players.length?'请先由房主创建对局。':op==='join'||op==='host'?'房间已被占用。':'对方已退出或房间已过期。'}
 }
 lastSeen[s]=Date.now()
 if(op==='leave'){clear();return {}}
 if(op==='play'&&players.length===2&&!g.end&&day===g.day&&!moves[s]&&C.allowed(g,s,order)){
  moves[s]={x:order.x,y:order.y,k:order.k,id:order.id};tick()
 }
 return {g,s,waiting:players.length<2,ready:!!moves[s],ms:Math.max(0,deadline-Date.now())}
}
const port=Number(process.argv[2])||8788
http.createServer(async(req,res)=>{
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
  res.end(JSON.stringify(route(JSON.parse(body))))
 }catch{res.writeHead(400);res.end('{}')}
}).listen(port,'0.0.0.0',()=>{
 console.log('Local http://127.0.0.1:'+port)
 for(const a of Object.values(os.networkInterfaces()).flat())if(a.family==='IPv4'&&!a.internal)console.log('LAN http://'+a.address+':'+port)
})
