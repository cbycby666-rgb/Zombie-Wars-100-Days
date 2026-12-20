'use strict'
const FogCity=(()=>{
 const W=30,H=18,prices=[0,15,20,30],radius=[0,2,2,3]
 const homes=[[4,4],[5,13],[10,8],[13,3],[16,5],[13,8],[16,10],[13,13],[16,15],[19,9],[24,4],[25,13]]
 const dist=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))
 const house=(x,y)=>homes.some(([a,b])=>x===a&&y===b)
 const sites=['电站','农场','医院','兵营','民居','医院','民居','兵营','民居','医院','农场','电站']
 const strains=['普通','疾跑','毒雾','巨型','母体'],fees=[0,2,3,4,5]
 const near=(i,x,y)=>Math.max(Math.abs(homes[i][0]-x),Math.abs(homes[i][1]-y))<=1
 const safe=(x,y,g)=>homes.some((_,i)=>near(i,x,y)&&(!g||g.hp[i]>0))
 const night=day=>(day-1)%10>=6
 const wind=day=>[1,2,-1,-2,1,-1,2][Math.floor((day-1)/5)%7]
 const active=(g,name)=>sites.filter((v,i)=>v===name&&g.hp[i]>0).length
 const valid=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<W&&y>=0&&y<H
 const side=u=>u.kind===2?1:0
 const counts=g=>[0,1,2,3].map(k=>g.units.filter(u=>u.kind===k).length)
 const score=g=>{let c=counts(g);return [c[1]+c[3],c[2]]}
 function random(g){g.seed=g.seed*16807%2147483647;return g.seed/2147483647}
 function create(seed=2026){
  let g={seed,day:0,energy:[40,40],units:[],events:[],summary:[0,0,0,0],end:false,
   hp:sites.map(()=>12),food:36,med:18,power:14,dna:5,field:null,overlap:true}
  for(let i=0;i<34;i++){
   let x,y
   do{x=1+Math.floor(random(g)*13);y=1+Math.floor(random(g)*16)}
   while([x,29-x].some(a=>house(a,y)||g.units.some(u=>u.x===a&&u.y===y)))
   for(let s=0;s<2;s++)g.units.push({id:2*i+s,x:s?29-x:x,y,kind:s+1,guard:0,rest:0,goal:null})
  }
  return g
 }
 function allowed(g,s,m){
  if(!m||!valid(m.x,m.y)||!Number.isInteger(m.k))return false
  if(m.k===4){
   if(s)return Number.isInteger(m.type)&&m.type>=1&&m.type<=4&&g.dna>=fees[m.type]&&g.units.some(u=>u.x===m.x&&u.y===m.y&&u.kind===2&&!u.strain)
   return g.food>=6&&homes.some(([x,y],i)=>m.x===x&&m.y===y&&g.hp[i]<12)
  }
  return m.k>=0&&m.k<=3&&g.energy[s]>=prices[m.k]&&(s||!m.k||g.med>=[0,3,2,6][m.k])&&
    (m.id==null||(!m.k&&!house(m.x,m.y)&&g.units.some(u=>u.id===m.id&&side(u)===s)))
 }
 const skip=()=>({x:0,y:0,k:0})
 const inside=(u,m)=>(u.x-m.x)**2+(u.y-m.y)**2<=radius[m.k]**2
 function ai(g,s){
  if(!s&&g.food>=6){
   let i=g.hp.indexOf(Math.min(...g.hp))
   if(g.hp[i]<=6)return {k:4,x:homes[i][0],y:homes[i][1]}
  }
  if(s&&g.day%3===0&&g.dna>=2){
   let u=g.units.filter(v=>v.kind===2&&!v.strain).sort((a,b)=>a.x-b.x)[0]
   if(u)return {k:4,x:u.x,y:u.y,type:g.dna>=5&&g.day%2?4:g.dna>=4?3:g.dna>=3?2:1}
  }
  let best=skip(),value=0
  for(let u of g.units){
   if(side(u)===s)continue
   for(let k of [1,3]){
    let m={k,x:u.x,y:u.y}
    if(!allowed(g,s,m))continue
    let v=g.units.filter(t=>side(t)!==s&&!t.guard&&(!s||!safe(t.x,t.y,g))&&inside(t,m)).length-(k===3?1.5:0)
    if(v>value){best=m;value=v}
   }
  }
  return g.day%3===1||value>=5?best:skip()
 }
 function change(u,k){u.kind=k;u.rest=0;u.guard=0;u.goal=null;u.strain=0;u.exposure=0}
 // 从角色、建筑和本轮技能生成环境源项，给真实 MPI 和离线预览共用。
 function sources(g,orders){
  let a=Array.from({length:W*H},()=>[0,0,.12,0])
  function add(x,y,r,k,v){
   for(let b=y-r;b<=y+r;b++)for(let i=x-r;i<=x+r;i++){
    let d=Math.hypot(i-x,b-y)
    if(valid(i,b)&&d<=r)a[b*W+i][k]+=v*(1-d/(r+1))
   }
  }
  for(let u of g.units){
   if(u.kind===2)add(u.x,u.y,u.strain===2?3:1,0,(u.strain===2?.49:.2)*(night(g.day+1)?1.55:1))
   else{add(u.x,u.y,1,2,.85);if(u.guard)add(u.x,u.y,1,3,.6)}
  }
  homes.forEach(([x,y],i)=>{
   if(!g.hp[i])return
   add(x,y,1,3,.5)
   if(sites[i]==='医院'&&g.power>0)add(x,y,3,1,.27)
  })
  orders.forEach((m,s)=>{
   if(allowed(g,s,m)&&m.k>0&&m.k<=3&&!(s&&m.k===2))add(m.x,m.y,radius[m.k],s?0:1,m.k===3?1.5:.92)
  })
  return a
 }
 function preview(g,moves){
  const t=sources(g,moves).map((v,i)=>{
   const old=g.field?.tiles[i]||[0,0,0,0]
   let m=Math.min(1,old[1]*.7+v[1]),im=Math.min(1,old[3]*.85+m*.15+v[3]*.12)
   return [Math.max(0,Math.min(1,old[0]*.84+v[0]-.3*m)),m,Math.min(1,.76*old[2]+.24*v[2]),im]
  })
  const tiles=t.map((a,i)=>{
   let x=i%W,y=Math.floor(i/W),d=wind(g.day+1)
   let j=i-(Math.abs(d)===1?d:d*W/2)
   return [a[0]*.83+(Math.abs(d)===1&&(x===0||x===29)||y===0||y===17?a[0]:t[j][0])*.17,...a.slice(1)]
  })
  return {tiles,ranks:0,w:30,h:18,avg:tiles.reduce((v,a)=>v+a[0],0)/540,hot:tiles.filter(t=>t[0]>.5).length}
 }
 function advance(g,orders,environment){
  if(g.end)return
  const moves=[0,1].map(s=>allowed(g,s,orders[s])?orders[s]:skip())
  g.field=environment||preview(g,moves)
  g.day++;g.events=[];g.summary=[0,0,0,0]
  const event=(u,type)=>g.events.push({x:u.x,y:u.y,type})
  for(let s of [0,1])if(moves[s].k===4){
   let m=moves[s]
   if(s){
    let u=g.units.find(u=>u.x===m.x&&u.y===m.y)
    u.strain=m.type;g.dna-=fees[m.type];event(u,'bite')
   }else{
    let i=homes.findIndex(([x,y])=>x===m.x&&y===m.y)
    g.hp[i]=Math.min(12,g.hp[i]+8);g.food-=6;event(m,'up')
   }
   moves[s]=skip()
  }
  g.med-=[0,3,2,6][moves[0].k]
  const dark=night(g.day)
  g.power=Math.min(30,Math.max(0,g.power+active(g,'电站')*4-active(g,'医院')-active(g,'兵营')-(dark?2:0)))
  g.food=Math.min(60,Math.max(0,g.food+active(g,'农场')*3-Math.ceil(score(g)[0]/8)))
  g.med=Math.min(36,g.med+(g.power?active(g,'医院'):0)+(g.day%10===0?6:0))
  moves.forEach((m,s)=>{
   g.energy[s]=Math.min(60,g.energy[s]-prices[m.k]+8)
   if(m.id!=null)g.units.find(u=>u.id===m.id).goal={x:m.x,y:m.y,ttl:36}
  })
  for(const u of g.units){
   const s=side(u),own=moves[s],foe=moves[1-s]
   if(own.k===2&&inside(u,own))u.guard=3
   if(u.guard||!foe.k||foe.k===2||!inside(u,foe)||(!s&&safe(u.x,u.y,g)))continue
   if(own.k&&own.k!==2&&inside(u,own))continue
   change(u,s?1:2);g.summary[s?0:1]++
  }
  // 距离场绕过房屋，目标点被占用时允许在旁边等待。
  const fields=new Map()
  function field(p){
   const key=p.y*W+p.x
   if(fields.has(key))return fields.get(key)
   let d=new Int16Array(W*H).fill(999),q=[key];d[key]=0
   for(let i=0;i<q.length;i++){
    let n=q[i],x=n%W,y=Math.floor(n/W)
    for(let [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
     let j=b*W+a
     if(valid(a,b)&&!house(a,b)&&d[j]===999){d[j]=d[n]+1;q.push(j)}
    }
   }
   fields.set(key,d);return d
  }
  let taken=new Set(g.units.map(u=>u.y*W+u.x))
  const order=g.units.slice()
  for(let i=order.length-1;i>0;i--){let j=Math.floor(random(g)*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  for(let u of order){
   if(u.goal&&(!u.goal.ttl--||!dist(u,u.goal)))u.goal=null
   if(!u.goal&&u.kind===1&&safe(u.x,u.y,g))continue
   let target=u.goal
   if(!target&&u.kind!==1){
    let near=100
    if(u.strain===3)homes.forEach(([x,y],i)=>{if(g.hp[i]&&dist(u,{x,y})<near){target={x,y};near=dist(u,target)}})
    if(!target)for(let t of order)if(side(t)!==side(u)&&(u.kind===3||!safe(t.x,t.y,g))&&dist(u,t)<near){near=dist(u,t);target=t}
    if(near===1)continue
   }
   const d=u.goal?field(u.goal):null
   let best=Infinity,choice
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    let x=u.x+dx,y=u.y+dy,j=y*W+x
    if(!valid(x,y)||house(x,y)||((dx||dy)&&taken.has(j)))continue
    let v=random(g)
    if(d)v+=d[j]
    else if(target)v+=Math.hypot(x-target.x,y-target.y)
    else if(u.kind===1)v+=(safe(x,y,g)?-.35:0)+g.field.tiles[j][0]*.9
    if(v<best){best=v;choice={x,y}}
   }
   taken.delete(u.y*W+u.x);Object.assign(u,choice);taken.add(u.y*W+u.x)
   if(u.kind===2&&target&&(u.strain===1||dark&&random(g)<.27)&&dist(u,target)>1){
    let x=u.x+Math.sign(target.x-u.x),y=u.y+Math.sign(target.y-u.y)
    if(!house(x,y)&&!taken.has(y*W+x)){taken.delete(u.y*W+u.x);u.x=x;u.y=y;taken.add(y*W+x)}
   }
   if(u.goal&&!dist(u,u.goal))u.goal=null
  }
  for(let u of order)if(u.kind===1){
   let barracks=sites.some((v,i)=>v==='兵营'&&g.hp[i]&&near(i,u.x,u.y))
   u.rest=safe(u.x,u.y,g)?Math.min(3,u.rest+(barracks?2:1)):0
   if(u.rest>=3&&g.food>=3&&g.power>0&&active(g,'兵营')){
    g.food-=3;u.kind=3;u.rest=0;event(u,'up');g.summary[2]++
   }
  }
  // 勇士先斩击。锁定各自一个目标，新感染者下一轮才能攻击。
  const dead=new Set(),bitten=new Set()
  for(let u of order)if(u.kind===3&&(!dark||g.power&&random(g)<.6)){
   let z=order.find(v=>v.kind===2&&!v.guard&&!dead.has(v)&&dist(u,v)<=1)
   if(z){dead.add(z);event(z,'kill');g.summary[3]++}
  }
  for(let z of order)if(z.kind===2&&!dead.has(z)){
   let i=homes.findIndex((_,i)=>g.hp[i]>0&&near(i,z.x,z.y))
   if(i>=0&&(z.strain===3||dark&&g.day%2===0)){
    g.hp[i]=Math.max(0,g.hp[i]-(z.strain===3?4:1));event({x:homes[i][0],y:homes[i][1]},'kill');continue
   }
   let t=order.find(v=>side(v)===0&&!v.guard&&!safe(v.x,v.y,g)&&!bitten.has(v)&&dist(z,v)<=1)
   if(t)bitten.add(t)
  }
  for(let t of bitten){change(t,2);event(t,'bite');g.summary[1]++}
  g.units=g.units.filter(u=>!dead.has(u))
  for(let u of g.units){
   let [virus,drug,pop,immunity]=g.field.tiles[u.y*W+u.x]
   if(u.kind===2||u.guard||safe(u.x,u.y,g)){u.exposure=0;continue}
   u.exposure=Math.max(0,(u.exposure||0)*.85+virus*(1-immunity)*(.85+pop*.4)*(g.food?1:1.5)-drug*.6)
   if(u.exposure>=1.1){change(u,2);event(u,'bite');g.summary[1]++}
  }
  g.dna=Math.min(20,g.dna+g.summary[1]+(g.day%2===0?1:0))
  function spawn(x,y){
   if(!valid(x,y)||house(x,y)||taken.has(y*W+x)||g.units.length>=88)return
   taken.add(y*W+x);g.units.push({id:1000+g.day*540+y*W+x,x,y,kind:2,rest:0,guard:0,goal:null})
  }
  if(g.day%4===0)for(let u of g.units.slice())if(u.strain===4)spawn(u.x-1,u.y)
  if(g.day%10===0&&g.day<100)for(let y of [2,6,11,15])spawn(29,y)
  for(let u of g.units)if(u.guard)u.guard--
  // 百日战局中，人数暂时归零的一方仍能用技能夺回角色。
  // 每十天从左右两侧各补充两名单位，避免长局因斩杀而失去目标。
  if(g.day%10===0&&g.day<100){
   for(let s=0;s<2;s++)for(let j=0;j<2;j++){
    if(g.units.length>=110){
     if(s||score(g)[0]>=2)continue
     const z=g.units.filter(v=>v.kind===2).sort((a,b)=>a.x-b.x)[0]
     change(z,1);z.guard=2;g.summary[0]++;continue
    }
    let x=s?W-2:1,y=j?14:3
    for(let tries=0;tries<H;tries++,y=(y+1)%H){
     if(g.units.some(u=>u.x===x&&u.y===y))continue
     g.units.push({id:100+g.day*4+s*2+j,x,y,kind:1+s,guard:s?0:2,rest:0,goal:null});break
    }
   }
  }
  g.last=moves;g.end=g.day>=100
 }
 return {create,advance,score,counts,ai,side,allowed,skip,safe,house,homes,W,H,prices,radius,valid,
  sites,strains,fees,night,wind,sources,preview,active}
})()
if(typeof module!=='undefined')module.exports=FogCity
