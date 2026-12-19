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
const names=[['行军','治愈药水','庇护之光','黎明净化'],['行军','感染药水','腐生护盾','瘟疫之潮']]
function skills(){
 $('skills').replaceChildren()
 for(let k=0;k<4;k++){
  let b=document.createElement('button')
  b.className='skill';b.innerHTML='<canvas></canvas><span>'+names[s][k]+'<small>'+['单体 · 指定目的地','转化 · 半径 2 格','保护 · 持续 3 轮','转化 · 半径 3 格'][k]+'</small></span><b>'+(k?'◆'+C.prices[k]:'免费')+'</b>'
  TownArt.icon(b.firstChild,[k,s])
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
 Array.from($('skills').children).forEach((b,i)=>{b.classList.toggle('active',skill===i);b.disabled=locked||C.prices[i]>g.energy[s]})
 $('hint').textContent=g.end?'对局已结束。':waiting?'等待另一台电脑加入房间。':ready?'指令已提交，等待对方。':order?'目标 ('+(order.x+1)+', '+(order.y+1)+') · 再点同一格取消':skill?'点击地图预览范围，再确认施放。':unit==null?'点选己方角色，再点击目的地。':'点击空地，角色会逐轮向目标移动。'
 $('go').textContent=g.end?'对局结束':ready?'已提交':order?'执行 · '+names[s][order.k]:'跳过并蓄能'
 $('go').disabled=locked;$('auto').disabled=$('speed').disabled=online||g.end
 $('auto').textContent=auto?'Ⅱ 暂停演变':'▷ 自动演变'
 $('speed').textContent=speed+'× 速度'
 $('mode').disabled=online||busy;$('reset').textContent=online?'退出房间':'新对局'
 $('reset').disabled=busy
 const [a,b,c,d]=g.summary
 $('log').textContent=g.day?'第 '+g.day+' 天　治愈 '+a+'　感染 '+b+'　进化 '+c+'　斩杀 '+d:'镇上的灯亮了，守住最后的街区。'
}
function accept(state){
 old=new Map(g.units.map(u=>[u.id,u]));stamp=performance.now();g=state
 if(g.last?.some(m=>m.k)){tone(780);setTimeout(()=>tone(300),270)}
 if(g.summary[2])setTimeout(()=>tone(970),600)
 if(g.day%10===0&&!g.end)toast('第 '+g.day+' 天 · 双方援军抵达')
 order=null;unit=null;hover=null
 if(C.prices[skill]>g.energy[s])skill=g.energy[s]>=15?1:0
 if(g.end){
  auto=false;let [h,z]=C.score(g)
  $('winner').textContent=h===z?'双方平局':h>z?'人类守住了暮色镇':'丧尸占领了暮色镇'
  $('final').textContent='第 '+g.day+' 天结束 · 人类 '+h+'（含勇士 '+C.counts(g)[3]+'） · 丧尸 '+z
  $('again').textContent=online?'离开房间':'再来一局'
  setTimeout(()=>{if(g===state&&!$('result').open)$('result').showModal()},950)
 }
 update()
}
function turn(){
 if(g.end||busy||waiting||ready)return
 if(online)return request('play')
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
 order={...p,k:skill,id:skill?null:unit};tone(450);update()
}
$('go').onclick=turn
$('auto').onclick=()=>{auto=!auto;next=performance.now()+3600/speed;update()}
$('speed').onclick=()=>{speed=speed===1?2:speed===2?4:1;next=performance.now()+3600/speed;update()}
$('rules').onclick=()=>{auto=false;update();$('help').showModal()}
function fresh(team=0){
 online=ready=waiting=auto=false;g=C.create(1+Math.floor(Math.random()*2000000));old=null;s=team;skill=1;unit=order=hover=null;stamp=-2000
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
 const local=location.protocol==='file:'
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
  if(!seat){seat=sessionStorage.fogSeat||=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')}
  let response=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json','X-Town':'1'},body:JSON.stringify({seat,op,day:g.day,order:order||C.skip()}),signal:AbortSignal.timeout(5000)})
  let r=await response.json()
  if(id!==gen)return false
  if(r.error){if(r.gone)fresh(s);if($('lan').open)$('joinText').textContent=r.error;else toast(r.error);return false}
  if(op==='leave')return true
  if(!online){
   online=true;$('lan').close();$('mode').value=2;s=r.s;skill=1;unit=order=hover=null;old=null;g=r.g;skills()
  }
  waiting=r.waiting;ready=r.ready;deadline=performance.now()+r.ms
  if(g.day!==r.g.day)accept(r.g)
  update();return true
 }catch{
  if($('lan').open)$('joinText').textContent='连接失败，请确认已启动新版 Node 服务。'
  else if(op==='leave'){fresh(s);toast('本机已退出，服务器暂时不可达')}
  else toast('网络连接中断，正在重试')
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
  $('timer').textContent=(online&&!waiting&&!g.end||auto)?Math.max(0,Math.ceil(((online?deadline:next)-t)/1000))+' s · 100 天':'共 100 天'
  TownArt.draw(g,old,t-stamp,t,s,order,hover,skill,unit)
 }
 requestAnimationFrame(frame)
}
skills();update();requestAnimationFrame(frame)
})()
