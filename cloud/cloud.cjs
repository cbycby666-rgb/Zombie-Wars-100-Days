const http=require('node:http'),fs=require('node:fs'),{randomInt}=require('node:crypto')
function makeRoom(){
const radius=[0,3,4,7],cost=[0,10,20,40]
let a,p,m,t,u,g=0
function reset(){
 a=new Uint8Array(10000)
 let seed=123
 for(let y=0;y<100;y++)for(let x=0;x<50;x++){
  seed=seed*16807%2147483647
  if(seed%10){a[y*100+x]=1;a[y*100+99-x]=2}
 }
 let blue=a.filter(v=>v==1).length
 p=[];m=[null,null];u={g:++g,blue,total:blue*2,day:0,history:[blue],last:Array(6).fill(0),energy:[30,30],plus:[0,0],diff:0,bot:0,ranks:1}
}
function area([k,x,y],fn){
 let r=radius[k]
 for(let j=Math.max(0,y-r);j<=Math.min(99,y+r);j++)
 for(let i=Math.max(0,x-r);i<=Math.min(99,x+r);i++)
 if((j-y)**2+(i-x)**2<=r*r)fn(j*100+i)
}
function begin(){
 t=Date.now()+5000
 if(!u.bot)return
 let k=u.energy[1]>=40?3:Math.random()<.33?1:0,best=-1
 for(let i=0;i<80;i++){
  let z=[k,Math.floor(Math.random()*100),Math.floor(Math.random()*100)],score=0
  area(z,i=>score+=a[i]==1)
  if(score>best){best=score;m[1]=z}
 }
}
const live=()=>p.length==2&&u.day<100
function tick(){
 if(!live()||(!m.every(Boolean)&&Date.now()<t))return
 let old=a.slice(),target=new Uint8Array(10000)
 u.day++
 for(let s=0;s<2;s++){
  let z=m[s]??=[0,0,0],k=z[0]
  u.energy[s]=Math.min(60,u.energy[s]-cost[k]+(u.day<100?10:0))
  if(k)area(z,i=>{
   if(k==2){if(a[i]==s+1)a[i]+=12}
   else target[i]^=s+1
  })
 }
 for(let i=0;i<a.length;i++)if(a[i]&&a[i]<3&&target[i]&&target[i]<3)a[i]=target[i]
 let b=a.slice()
 u.plus=[0,0];u.blue=0
 for(let i=0;i<a.length;i++){
  if(!a[i])continue
  if(a[i]>3)b[i]-=4
  else{
   let c=0,x=i%100
   for(let dy of [-100,0,100])for(let dx=-1;dx<=1;dx++)
    if(x+dx>=0&&x+dx<100&&(a[i+dy+dx]&3)==3-a[i])c++
   if(c>=5)b[i]=3-a[i]
  }
  let v=b[i]&3
  if(v!=(old[i]&3))u.plus[v-1]++
  if(v==1)u.blue++
 }
 a=b;u.history.push(u.blue);u.diff=u.plus[0]+u.plus[1];u.last=m.flat();m=[null,null]
 if(live())begin()
}
reset()
const names=[],confirmed=[false,false]
let started=false,seen=Date.now(),rev=0
function command({key,op,name,move,day,version}){
 let s=p.indexOf(key)
 if(s<0){
  if(op!=='join'&&op!=='create')return {error:'请重新加入房间',gone:true}
  if(p.length===2)return {error:'该房间已有两人'}
  s=p.length;p.push(key)
  names.push(String(name||'').trim().slice(0,12)||['人类指挥官','丧尸指挥官'][s])
  rev++
 }
 seen=Date.now()
 if(op==='ready'&&!started){
  if(!confirmed[s])rev++
  confirmed[s]=true
  if(confirmed.every(Boolean)){started=true;begin()}
 }
 if(started)tick()
 if(op==='play'&&started&&live()&&!m[s]&&day===u.day&&Array.isArray(move)){
  let [k,x,y]=move
  if([k,x,y].every(Number.isInteger)&&cost[k]<=u.energy[s]&&x>=0&&x<100&&y>=0&&y<100){
   m[s]=[k,x,y];tick()
  }
 }
 let current=[rev,u.day,+!!m[s],s].join('.')
 let ms=started&&live()?Math.max(0,t-Date.now()):0
 if(version===current)return {ms,same:true}
 return {...u,version:current,ms,s,slots:p.length,names,confirmed,started,ready:!!m[s],map:Array.from(a,v=>v.toString(16)).join('')}
}
return {command,update(){if(started)tick()},expired(){return Date.now()-seen>900000}}
}
const rooms=new Map(),owners=new Map()
setInterval(()=>{
 for(let [code,room] of rooms){
  if(room.expired()){rooms.delete(code);for(let [key,c] of owners)if(c===code)owners.delete(key)}
  else room.update()
 }
},100).unref()
function dispatch(data){
 const {op,key}=data
 if(!/^[0-9a-f]{32}$/.test(key)||typeof key!=='string')return {error:'无效玩家'}
 let code=String(data.code||'')
 if(op==='create'){
  if(owners.has(key))code=owners.get(key)
  else{
   if(rooms.size>=100)return {error:'房间已满，请稍后重试'}
   do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
   rooms.set(code,makeRoom());owners.set(key,code)
  }
 }
 const room=rooms.get(code)
 if(!room)return {error:'房间不存在或已过期，请核对房间号',gone:true}
 return {code,...room.command(data)}
}
const root=__dirname+'/'
const page=fs.readFileSync(root+'online.html'),script=fs.readFileSync(root+'online.js')
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 if(req.url==='/health')return res.end('ok')
 if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(page)}
 if(req.url==='/online.js'){res.setHeader('Content-Type','text/javascript; charset=utf-8');return res.end(script)}
 res.setHeader('Content-Type','application/json')
 if(req.url!=='/game'||req.method!=='POST'||req.headers['content-type']!=='application/json'){res.writeHead(404);return res.end('{}')}
 try{
  let body=''
  req.setEncoding('utf8')
  for await(const chunk of req){body+=chunk;if(body.length>1024){res.writeHead(413);res.end('{}');return}}
  res.end(JSON.stringify(dispatch(JSON.parse(body))))
 }catch{res.writeHead(400);res.end('{}')}
})
if(require.main===module)server.listen(Number(process.env.PORT||process.argv[2]||8787),'0.0.0.0',()=>console.log('Listening on '+server.address().port))
module.exports=server
