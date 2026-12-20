'use strict'
;(()=>{
const C=FogCity,$=id=>document.getElementById(id),map=$('map')
let g=C.create(),s=0,old,stamp=-2000,skill=1,unit=null,order=null,hover=null,auto=false,speed=1,next=0,audio,sound=false,toastId
let online=false,seat='',gen=0,waiting=false,ready=false,busy=false,deadline=0
function toast(text){$('message').textContent=text;clearTimeout(toastId);toastId=setTimeout(()=>$('message').textContent='',2300)}
function tone(freq){
 if(!sound)return
 const osc=audio.createOscillator(),gain=audio.createGain()
 osc.type='triangle';osc.frequency.value=freq;osc.connect(gain);gain.connect(audio.destination)
 gain.gain.setValueAtTime(.13,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.3);osc.start();osc.stop(audio.currentTime+.31)
}
$('sound').onclick=()=>{audio??=new AudioContext();audio.resume();sound=!sound;$('sound').textContent='音效 '+(sound?'开':'关');tone(560)}
const names=[['行军','治愈药水','庇护之光','黎明净化','抢修'],['行军','感染药水','腐生护盾','瘟疫之潮','进化']]
const local=location.protocol==='file:'||location.pathname.endsWith('solo.html')
let view=1,bot=false,overlap=true
const solo=()=>!online||bot
function zone(){
 const pos=hover||order
 let text=['','金线内可避难 · 指向建筑查看耐久，指向角色查看状态。','热力图　蓝色低风险 → 黄色警戒 → 红色高风险','单位 ms · 蓝色计算，紫色提交，金色等待。总时间含源项注入。','横向分区 · 虚线处每个子步交换上、下边界。'][view]
 if(pos&&C.valid(pos.x,pos.y)){
  const i=C.homes.findIndex(([x,y])=>x===pos.x&&y===pos.y),u=g.units.find(v=>v.x===pos.x&&v.y===pos.y)
  const cell=g.field?.tiles[pos.y*C.W+pos.x]
  text=i>=0?C.sites[i]+'　耐久 '+g.hp[i]+'/12':u?u.kind===2?C.strains[u.strain||0]+'丧尸':(u.kind===1?'人类':'勇士')+' · 暴露 '+Math.round((u.exposure||0)/1.1*100)+'%':C.safe(pos.x,pos.y,g)?'避难区':'街区'
  if(cell)text+='　'+cell.map((v,i)=>['病毒','药物','人口密度','免疫'][i]+' '+Math.round(v*100)+'%').join('　')
 }
 if($('zone').textContent!==text)$('zone').textContent=text
}
function instruments(){
 const f=g.field,day=Math.min(g.day+1,100),dark=C.night(day)
 $('stock').innerHTML='<span>粮 '+g.food+'</span><span>电 '+g.power+'</span><span>药 '+g.med+'</span><span>进化 '+g.dna+'</span>'
 $('weather').textContent=(dark?'☾ 夜晚':'☀ 白天')+'　风 '+({1:'→',2:'↓','-1':'←','-2':'↑'})[C.wind(day)]
 $('risk').textContent='病毒均值 '+(f?(f.avg*100).toFixed(1)+'%':'—')
 $('engine').textContent=local?'离线预览 · 30 × 18':f?.ranks?'MPI × '+f.ranks+' · '+f.w+' × '+f.h+' · '+f.steps+' 子步':'MPI · 首轮后显示实测'
 $('overlap').disabled=local||busy||waiting||ready||g.end||online&&!bot&&s===1
 $('overlap').textContent=local?'离线模式':overlap?'通信重叠':'立即等待'
 $('console').hidden=view!==3
 for(let i=1;i<=4;i++)$('v'+i).classList.toggle('active',view===i)
 let html=local?'本页是轻量预览。<br>运行 start.cmd 后用 8789 端口打开 MPI 版。':'结束第一轮后显示性能数据。'
 if(f?.ranks){
  const max=Math.max(...f.metrics.map(m=>m[3]))
  html='<strong>第 '+g.day+' 天 · '+(g.overlap?'重叠':'立即等待')+' · '+max.toFixed(2)+' ms</strong><br>计算 / 提交 / 等待 / 总计'
  f.metrics.forEach((r,i)=>{
   html+='<div>进程 '+i+'　'+r.map(v=>v.toFixed(2)).join(' / ')+'</div><div class="bar">'+r.slice(0,3).map((v,j)=>'<i style="width:'+v/max*100+'%;background:'+['#5fc3ee','#bc91fa','#ffd073'][j]+'"></i>').join('')+'</div>'
  })
  html+='有效吞吐 '+f.mb.toFixed(1)+' MB/s<br>高风险网格 '+f.hot.toLocaleString()+' / '+(f.w*f.h).toLocaleString()
 }
 $('console').innerHTML=html
 zone()
}
function selectView(i){view=i;instruments()}
for(let i=1;i<=4;i++)$('v'+i).onclick=()=>selectView(i)
window.addEventListener('keydown',e=>{if(/^F[1-4]$/.test(e.key)){e.preventDefault();selectView(+e.key[1])}})
$('overlap').onclick=()=>{overlap=!overlap;instruments();toast('下轮使用'+$('overlap').textContent)}
$('mutant').onchange=$('support').onclick=()=>{skill=4;order=unit=null;update()}
function skills(){
 $('skills').replaceChildren()
 for(let k=0;k<4;k++){
  let b=document.createElement('button')
  b.className='skill';b.innerHTML='<canvas></canvas><span>'+names[s][k]+'<small>'+['单体 · 指定目的地','转化 · 半径 2 格','保护 · 持续 3 轮','转化 · 半径 3 格'][k]+'</small></span><b>'+(k?'◆'+C.prices[k]:'免费')+'</b>'
  TownArt.icon(b.firstChild,[k,s])
  if(!s&&k)b.querySelector('small').textContent+=' · '+[0,3,2,6][k]+' 药'
  b.onclick=()=>{skill=k;order=null;unit=null;update()}
  $('skills').append(b)
 }
}
function update(){
 let [h,z]=C.score(g)
 $('day').textContent=String(Math.min(100,g.day+Number(!g.end))).padStart(2,'0')
 $('h').textContent=h;$('z').textContent=z;$('ratio').style.width=100*h/(h+z||1)+'%'
 $('knights').textContent=C.counts(g)[3];$('rest').textContent=g.units.filter(u=>u.rest).length
 $('side').textContent=s?'丧尸阵营':'人类阵营';$('side').style.color=s?'#b9ed7a':'#8ce4ff'
 $('power').textContent=g.energy[s]+' / 60';$('fill').style.width=100*g.energy[s]/60+'%'
 const locked=g.end||waiting||ready||busy
 Array.from($('skills').children).forEach((b,i)=>{b.classList.toggle('active',skill===i);b.disabled=locked||!C.allowed(g,s,{k:i,x:0,y:0})})
 $('support').textContent=s?'进化丧尸':'抢修建筑 · 6 粮'
 $('support').classList.toggle('active',skill===4)
 $('support').disabled=locked||(!s&&g.food<6)
 $('mutant').hidden=!s;$('mutant').disabled=locked
 $('hint').textContent=g.end?'对局已结束。':waiting?'等待另一台电脑加入房间。':ready?'指令已提交，等待对方。':order?'目标 ('+(order.x+1)+', '+(order.y+1)+') · 再点同一格取消':skill?'点击地图预览范围，再确认施放。':unit==null?'点选己方角色，再点击目的地。':'点击空地，角色会逐轮向目标移动。'
 if(!locked&&skill===4&&!order)$('hint').textContent=s?'选择进化类型，再点普通丧尸。':'点选受损建筑或废墟，修复 8 点耐久。'
 $('go').textContent=g.end?'对局结束':busy?'结算中…':ready?'已提交':order?'执行 · '+names[s][order.k]:'跳过并蓄能'
 $('go').disabled=locked;$('auto').disabled=$('speed').disabled=!solo()||g.end
 $('auto').textContent=auto?'Ⅱ 暂停演变':'▷ 自动演变'
 $('speed').textContent=speed+'× 速度'
 $('mode').disabled=online||busy;$('reset').textContent=online?'退出房间':'新对局'
 instruments()
 $('reset').disabled=busy
 const [a,b,c,d]=g.summary
 $('log').textContent=g.day?'第 '+g.day+' 天　治愈 '+a+'　感染 '+b+'　进化 '+c+'　斩杀 '+d:'镇上的灯亮了，守住最后的街区。'
}
function accept(state){
 old=new Map(g.units.map(u=>[u.id,u]));stamp=performance.now();g=state
 if(g.last?.some(m=>m.k)){tone(780);setTimeout(()=>tone(300),270)}
 if(g.summary[2])setTimeout(()=>tone(970),600)
 if(g.day%10===0&&!g.end)toast('第 '+g.day+' 天 · 尸潮来袭')
 order=null;unit=null;hover=null
 if(skill===4||!C.allowed(g,s,{k:skill,x:0,y:0}))skill=C.allowed(g,s,{k:1,x:0,y:0})?1:0
 next=performance.now()+3600/speed
 if(g.end){
  auto=false;let [h,z]=C.score(g)
  $('winner').textContent=h===z?'双方平局':h>z?'人类守住了暮色镇':'丧尸占领了暮色镇'
  $('final').textContent='第 '+g.day+' 天结束 · 人类 '+h+'（含勇士 '+C.counts(g)[3]+'） · 丧尸 '+z
  $('again').textContent=online?'离开房间':'再来一局'
  setTimeout(()=>{if(g===state&&!$('result').open)$('result').showModal()},950)
 }
 update()
}
async function turn(){
 if(g.end||busy||waiting||ready)return
 if(!local){
  if(!online&&!await request('solo')){auto=false;update();return}
  if(!bot&&waiting||g.end)return
  if(!await request('play')){auto=false;update()}
  return
 }
 const moves=[];moves[s]=order||C.skip();moves[1-s]=C.ai(g,1-s)
 let state=JSON.parse(JSON.stringify(g));C.advance(state,moves);accept(state)
 next=performance.now()+3600/speed
}
function point(e){
 let r=map.getBoundingClientRect()
 return {x:Math.floor((e.clientX-r.left)*C.W/r.width),y:Math.floor((e.clientY-r.top)*C.H/r.height)}
}
map.onpointermove=e=>{if(e.pointerType==='mouse')hover=point(e)}
map.onpointerleave=()=>hover=null
map.onclick=e=>{
 if(g.end||ready||waiting||busy)return
 const p=point(e)
 if(!C.valid(p.x,p.y))return
 if(order&&order.x===p.x&&order.y===p.y){order=null;unit=null;hover=null;update();return}
 if(!skill){
  let u=g.units.find(u=>u.x===p.x&&u.y===p.y)
  if(u&&C.side(u)===s){unit=unit===u.id?null:u.id;order=null;update();return}
  if(unit==null)return toast('先点选己方角色')
  if(C.house(p.x,p.y)||u)return toast('请选择空地')
 }
 const pick={...p,k:skill,id:skill?null:unit,type:+$('mutant').value}
 if(!C.allowed(g,s,pick))return toast(skill===4?(s?'需普通丧尸及足够进化点':'需要受损建筑及 6 粮食'):'能量或药物不足')
 order=pick;tone(450);update()
}
$('go').onclick=turn
$('auto').onclick=()=>{auto=!auto;next=performance.now()+3600/speed;update()}
$('speed').onclick=()=>{speed=speed===1?2:speed===2?4:1;next=performance.now()+3600/speed;update()}
$('rules').onclick=()=>{auto=false;update();$('help').showModal()}
function fresh(team=0){
 online=bot=ready=waiting=auto=false;g=C.create(local?1+Math.floor(Math.random()*2000000):2026);old=null;s=team;skill=1;unit=order=hover=null;stamp=-2000
 $('mode').value=s;$('message').textContent='';skills();update()
}
async function reset(){
 if(busy)return
 if(online){if(!await request('leave'))return}
 fresh(s)
}
$('reset').onclick=reset
$('again').onclick=()=>{$('result').close();reset()}
$('mode').onchange=()=>{
 let mode=+$('mode').value
 if(mode!==2)return fresh(mode)
 auto=false;update()
 $('joinText').textContent=local?'双人模式需要房主运行目录中的 start.cmd，双方打开终端显示的局域网网址。':'房主创建，人类与丧尸各占一个席位。每轮 15 秒，双方确认后立即结算。'
 $('host').disabled=$('guest').disabled=local
 $('lan').showModal()
}
$('lan').onclose=()=>{if(!online)$('mode').value=s}
$('back').onclick=()=>$('lan').close()
async function request(op){
 if(busy)return false
 const poll=op==='state'
 if(!poll){busy=true;update()}
 const id=++gen
 try{
  if(!seat){seat=sessionStorage.fogMPISeat||=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')}
  let response=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json','X-Town':'1'},body:JSON.stringify({seat,op,team:s,overlap,day:g.day,order:order||C.skip()}),signal:AbortSignal.timeout(12000)})
  let r=await response.json()
  if(id!==gen)return false
  if(r.error){if(r.gone)fresh(s);if($('lan').open)$('joinText').textContent=r.error;else toast(r.error);return false}
  if(op==='leave')return true
  let resume=false
  if(!online){
   resume=r.g.day!==g.day||op==='solo'&&(!r.bot||s!==r.s)
   online=true;bot=r.bot;$('lan').close();$('mode').value=bot?r.s:2;s=r.s
   if(resume||!bot){skill=1;unit=order=hover=null;overlap=r.g.overlap}
   old=null;g=r.g;skills()
  }
  waiting=r.waiting;ready=r.ready;deadline=performance.now()+r.ms
  if(r.g&&g.day!==r.g.day){if(!bot&&s===1)overlap=r.g.overlap;accept(r.g)}
  update();return !resume
 }catch{
  if($('lan').open)$('joinText').textContent='连接失败，请确认已启动新版 Node 服务。'
  else if(op==='leave'){fresh(s);toast('本机已退出，服务器暂时不可达')}
  else toast('连接失败，请检查新版 MPI 终端。')
  return false
 }finally{if(!poll){busy=false;update()}}
}
$('host').onclick=()=>request('host');$('guest').onclick=()=>request('join')
let polling=false
setInterval(async()=>{
 if(!online||busy||g.end||polling)return
 polling=true
 try{await request('state')}finally{polling=false}
},550)
let lastDraw=0
function frame(t){
 if(auto&&t>=next)turn()
 if(t-lastDraw>32){
  lastDraw=t
  $('timer').textContent=(!solo()&&!waiting&&!g.end||auto)?Math.max(0,Math.ceil(((solo()?next:deadline)-t)/1000))+' s · 100 天':'共 100 天'
  zone()
  TownArt.draw(g,old,t-stamp,t,s,order,hover,skill,unit,view)
 }
 requestAnimationFrame(frame)
}
skills();update();requestAnimationFrame(frame)
})()
