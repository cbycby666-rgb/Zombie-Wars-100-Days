const $=id=>document.getElementById(id),map=$('map'),ctx=map.getContext('2d')
const key=sessionStorage.cityKey??=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
const names=[['跳过','治愈药水','神圣护盾','大净化术'],['跳过','腐化药水','黑暗护盾','黑暗降临']]
const r=[0,3,4,7],cost=[0,10,20,40],colors=['#101a26','#329cf4','#ef5456']
let state,skill=1,pos=null,version='',seq=0,applied=0
function can(){return state&&state.s>=0&&state.started&&!state.ready&&state.day<100}
function draw(){
 if(!state)return
 ctx.fillStyle='#080e15';ctx.fillRect(0,0,800,800)
 for(let i=0;i<10000;i++){
  let v=parseInt(state.map[i],16),x=i%100*8,y=Math.floor(i/100)*8
  ctx.fillStyle=colors[v&3];ctx.fillRect(x,y,7.6,7.6)
  if(v>3){ctx.strokeStyle='white';ctx.strokeRect(x+1,y+1,6,6)}
 }
 function ring(x,y,k,color){
  ctx.beginPath();ctx.arc(x*8+4,y*8+4,r[k]*8+3,0,Math.PI*2)
  ctx.fillStyle=color+'40';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();ctx.lineWidth=1
 }
 for(let i of [0,3])if(state.last[i])ring(state.last[i+1],state.last[i+2],state.last[i],i?'#ffc2b6':'#bceaff')
 if(pos&&can())ring(...pos,skill,'#e4ff85')
}
map.onpointerdown=e=>{
 if(!can())return
 let b=map.getBoundingClientRect()
 pos=[Math.floor((e.clientX-b.left)*100/b.width),Math.floor((e.clientY-b.top)*100/b.height)]
 panel();draw()
}
function panel(){
 let {s,slots,energy,ready,day,blue,total,bot}=state,html=''
 if(!state.started)html='<h2 class="'+(s?'red':'blue')+'">'+(s?'丧尸':'人类')+'指挥官</h2><p>双方准备后立即开战。每轮 5 秒，超时自动跳过。</p><button class="main" onclick="sendOp(\'ready\')" '+(state.confirmed[s]?'disabled':'')+'>'+(state.confirmed[s]?'等待对方准备':'准备开战')+'</button>'
 else {
  html='<div class="row"><span class="'+(s?'red':'blue')+'">'+(s?'丧尸':'人类')+'指挥官 · '+(bot?'人机':'双人')+'</span><time id="timer"></time></div><p>⚡ 能量 '+energy[s]+' / 60</p><div id="skills">'
  for(let i=1;i<=3;i++)html+='<button class="row '+(skill==i?'sel':'')+'" '+(ready||energy[s]<cost[i]?'disabled':'')+' onclick="choose('+i+')">'+names[s][i]+'<small>半径 '+r[i]+' · '+cost[i]+' ⚡</small></button>'
  html+='</div><div class="row"><button class="main" '+(!pos||ready?'disabled':'')+' onclick="play(skill)">'+(ready?'已锁定':pos?'确认释放':'请点地图')+'</button><button '+(ready?'disabled':'')+' onclick="play(0)">跳过蓄能</button></div>'
 }
 if(day==100)html='<h2>终局 · '+(blue*2==total?'平局':blue*2>total?'人类夺回城市':'丧尸占领城市')+'</h2>双方相差 '+Math.abs(2*blue-total)+' 人。'+'<button onclick="leave()">返回大厅</button>'
 $('action').innerHTML=html
}
function choose(i){skill=i;panel();draw()}
function play(k){if(can())sendOp('play',{day:state.day,move:[k,...(pos||[0,0])]})}

function render(u){
 state=u
 const {g,s,slots,day,ready,blue,total,last,history}=u
 let stamp=u.version
 if(version!=stamp){
  version=stamp;pos=null;if(s<0||cost[skill]>u.energy[s])skill=1
  $('reset').hidden=false
  $('day').textContent='DAY '+String(Math.min(100,day+1)).padStart(3,'0')+' / 100'
  $('blue').textContent=blue;$('red').textContent=total-blue
  let pc=100*blue/total
  $('share').style.width=pc+'%';$('percent').textContent=pc.toFixed(1)+'%  /  '+(100-pc).toFixed(1)+'%'
  $('engine').textContent=u.ranks>1?'MPI × '+u.ranks:'在线对战'
  $('delta').textContent=day?'转阵 '+u.diff+' 人':''
  $('log').innerHTML=day?'第 '+day+' 天 · '+names[0][last[0]]+' / '+names[1][last[3]]+'<br><span class="blue">恢复 '+u.plus[0]+' 人</span>　<span class="red">变成丧尸 '+u.plus[1]+' 人</span>':'双方各占一半。抢占领地，守住第 100 天。'
  let c=$('chart').getContext('2d');c.clearRect(0,0,550,120)
  c.fillStyle='#344250';c.fillRect(0,60,550,2)
  for(let i of [1,2]){
   c.beginPath();history.forEach((v,j)=>c.lineTo(j*5.5,60+(i==1?1:-1)*(0.5-v/total)*116))
   c.strokeStyle=colors[i];c.lineWidth=4;c.stroke()
  }
  panel();draw()
 }
 if($('timer'))$('timer').textContent=(Math.max(0,u.ms)/1000).toFixed(1)+'s'
}
let code=sessionStorage.cityRoom||'',versionTag='',busy=false,inflight=false
function leave(){
 delete sessionStorage.cityRoom;delete sessionStorage.cityKey
 location.replace(location.pathname)
}
function enter(op){
 let n=$('number').value.trim()
 if(op==='join'&&!/^\d{6}$/.test(n)){$('error').textContent='请填写六位数字房间号';return}
 sendOp(op,{name:$('nickname').value,code:n})
}
async function invite(){
 let url=location.origin+location.pathname+'#'+code
 try{await navigator.clipboard.writeText(url);$('copy').textContent='已复制邀请链接'}catch{prompt('复制邀请链接',url)}
}
async function sendOp(op,extra={}){
 const poll=op==='state'
 if(poll?(!code||inflight||busy):busy)return
 if(poll)inflight=true;else busy=true
 let id=++seq
 try{
  const res=await fetch('/game',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,key,code,version:versionTag,...extra}),signal:AbortSignal.timeout(90000)})
  if(!res.ok)throw Error()
  let u=await res.json()
  if(id<applied)return
  applied=id
  $('error').textContent=u.error||''
  if(u.error){
   if(u.gone){code='';delete sessionStorage.cityRoom;$('lobby').hidden=false;$('action').hidden=true;$('room').hidden=true;versionTag='';version='';state=null}
   return
  }
  if(!u.same){
   versionTag=u.version
   sessionStorage.cityRoom=code=u.code
   $('lobby').hidden=true;$('action').hidden=false;$('room').hidden=false
   $('roomid').textContent='房间 '+code
   $('players').textContent=u.names.map((v,i)=>v+(i===u.s?'（你）':'')+(u.started?'':u.confirmed[i]?' ✓':' · 未准备')).join('  /  ')
   render(u)
  }
  if($('timer'))$('timer').textContent=(u.ms/1000).toFixed(1)+'s'
 }catch(e){$('error').textContent=code?'连接中断，正在自动重连…':'暂时无法连接，请稍后重试'}
 finally{if(poll)inflight=false;else busy=false}
}
$('reset').onclick=()=>{if(confirm('退出后将放弃当前席位，确认返回大厅？'))leave()}
$('number').value=location.hash.slice(1).match(/^\d{6}$/)?.[0]||''
if($('number').value&&code&&code!==$('number').value){code='';delete sessionStorage.cityRoom}
if(code){$('lobby').hidden=true;$('room').hidden=false;$('reset').hidden=false;$('roomid').textContent='正在重连 '+code}
// Preview the same symmetric city while the lobby is open.
function preview(){
 let seed=123,blue=0,tiles=Array(10000).fill('0')
 for(let y=0;y<100;y++)for(let x=0;x<50;x++){
  seed=seed*16807%2147483647
  if(seed%10){tiles[y*100+x]='1';tiles[y*100+99-x]='2';blue++}
 }
 state={s:-1,map:tiles.join(''),last:Array(6).fill(0)}
 draw()
 $('blue').textContent=$('red').textContent=blue
 $('share').style.width='50%'
 $('percent').textContent='50% / 50%'
 $('engine').textContent='初始领地'
 $('log').textContent='创建房间后，把邀请链接发给朋友。'
 $('day').textContent='DAY 000 / 100'
}
preview()
if(location.protocol==='file:')$('error').textContent='联机版需要通过服务器网址打开。'
else {sendOp('state');setInterval(()=>sendOp('state'),400)}
