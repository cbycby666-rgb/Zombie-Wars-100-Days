const $=id=>document.getElementById(id),map=$('map'),ctx=map.getContext('2d')
const key=sessionStorage.cityKey??=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
const names=[['跳过','治愈药水','神圣护盾','大净化术'],['跳过','腐化药水','黑暗护盾','黑暗降临']]
const r=[0,3,4,7],cost=[0,10,20,40],colors=['#101a26','#329cf4','#ef5456']
let state,skill=1,pos=null,version='',seq=0,applied=0
function can(){return state&&state.s>=0&&state.slots==2&&!state.ready&&state.day<100}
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
 if(s<0)html=slots==2?'<h2>观战中</h2>本房间已有两位指挥官。':
 '<h2>选择战局</h2><button class="main" onclick="sendOp(\'join\',\'lan\')">'+(slots?'加入丧尸阵营':'创建双人房间')+'</button>'+(!slots?'<button onclick="sendOp(\'join\',\'ai\')">单人挑战 AI</button>':'')+'<p>先加入者指挥人类。每轮 5 秒，双方确认后立即结算。</p>'
 else if(slots==1)html='<h2 class="blue">人类指挥官已就位</h2>等待对方打开房主的 LAN 地址并加入。对方加入后立即开始倒计时。'
 else {
  html='<div class="row"><span class="'+(s?'red':'blue')+'">'+(s?'丧尸':'人类')+'指挥官 · '+(bot?'人机':'双人')+'</span><time id="timer"></time></div><p>⚡ 能量 '+energy[s]+' / 60</p><div id="skills">'
  for(let i=1;i<=3;i++)html+='<button class="row '+(skill==i?'sel':'')+'" '+(ready||energy[s]<cost[i]?'disabled':'')+' onclick="choose('+i+')">'+names[s][i]+'<small>半径 '+r[i]+' · '+cost[i]+' ⚡</small></button>'
  html+='</div><div class="row"><button class="main" '+(!pos||ready?'disabled':'')+' onclick="play(skill)">'+(ready?'已锁定':pos?'确认释放':'请点地图')+'</button><button '+(ready?'disabled':'')+' onclick="play(0)">跳过蓄能</button></div>'
 }
 if(day==100)html='<h2>终局 · '+(blue*2==total?'平局':blue*2>total?'人类夺回城市':'丧尸占领城市')+'</h2>双方相差 '+Math.abs(2*blue-total)+' 人。'+(s==0?'<button onclick="sendOp(\'reset\')">再来一局</button>':'')
 $('action').innerHTML=html
}
function choose(i){skill=i;panel();draw()}
function play(k){if(can())sendOp('play',[state.g,state.day,k,...(pos||[0,0])].join('/'))}
$('reset').onclick=()=>{if(confirm('结束当前对局并清空房间？'))sendOp('reset')}
function render(u){
 state=u
 const {g,s,slots,day,ready,blue,total,last,history}=u
 let stamp=[g,s,slots,day,ready].join('-')
 if(version!=stamp){
  version=stamp;pos=null;if(s<0||cost[skill]>u.energy[s])skill=1
  $('reset').hidden=s!=0
  $('day').textContent='DAY '+String(Math.min(100,day+1)).padStart(3,'0')+' / 100'
  $('blue').textContent=blue;$('red').textContent=total-blue
  let pc=100*blue/total
  $('share').style.width=pc+'%';$('percent').textContent=pc.toFixed(1)+'%  /  '+(100-pc).toFixed(1)+'%'
  $('engine').textContent=u.ranks>1?'MPI × '+u.ranks:'本机计算'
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
async function sendOp(op,arg=''){
 let id=++seq
 try{
  let u=await (await fetch('/'+op+'/'+key+'/'+arg,{method:'POST',headers:{'X-City':'1'}})).json()
  if(id>applied){applied=id;$('error').textContent='';render(u)}
 }catch(e){$('error').textContent='连接中断，请检查服务端。'}
}
async function poll(){await sendOp('state');setTimeout(poll,200)}
if(location.protocol=='file:')$('error').textContent='请先启动服务器，再打开 http://127.0.0.1:8787'
else poll()
