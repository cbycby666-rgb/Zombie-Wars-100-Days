'use strict'
const FogCity=(()=>{
 const W=30,H=18,prices=[0,15,20,30],radius=[0,2,2,3]
 const homes=[[4,4],[5,13],[10,8],[13,3],[16,5],[13,8],[16,10],[13,13],[16,15],[19,9],[24,4],[25,13]]
 const dist=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))
 const house=(x,y)=>homes.some(([a,b])=>x===a&&y===b)
 const safe=(x,y)=>homes.some(([a,b])=>Math.max(Math.abs(a-x),Math.abs(b-y))<=1)
 const valid=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<W&&y>=0&&y<H
 const side=u=>u.kind===2?1:0
 const counts=g=>[0,1,2,3].map(k=>g.units.filter(u=>u.kind===k).length)
 const score=g=>{let c=counts(g);return [c[1]+c[3],c[2]]}
 function random(g){g.seed=g.seed*16807%2147483647;return g.seed/2147483647}
 function create(seed=2026){
  let g={seed,day:0,energy:[40,40],units:[],events:[],summary:[0,0,0,0],end:false}
  for(let i=0;i<34;i++){
   let x,y
   do{x=1+Math.floor(random(g)*13);y=1+Math.floor(random(g)*16)}
   while([x,29-x].some(a=>house(a,y)||g.units.some(u=>u.x===a&&u.y===y)))
   for(let s=0;s<2;s++)g.units.push({id:2*i+s,x:s?29-x:x,y,kind:s+1,guard:0,rest:0,goal:null})
  }
  return g
 }
 function allowed(g,s,m){
  return m&&valid(m.x,m.y)&&Number.isInteger(m.k)&&m.k>=0&&m.k<=3&&g.energy[s]>=prices[m.k]&&
    (m.id==null||(!m.k&&!house(m.x,m.y)&&g.units.some(u=>u.id===m.id&&side(u)===s)))
 }
 const skip=()=>({x:0,y:0,k:0})
 const inside=(u,m)=>(u.x-m.x)**2+(u.y-m.y)**2<=radius[m.k]**2
 function ai(g,s){
  let best=skip(),value=0
  for(let u of g.units){
   if(side(u)===s)continue
   for(let k of [1,3]){
    let m={k,x:u.x,y:u.y}
    if(prices[k]>g.energy[s])continue
    let v=g.units.filter(t=>side(t)!==s&&!t.guard&&(!s||!safe(t.x,t.y))&&inside(t,m)).length-(k===3?1.5:0)
    if(v>value){best=m;value=v}
   }
  }
  return g.day%3===1||value>=5?best:skip()
 }
 function change(u,k){u.kind=k;u.rest=0;u.guard=0;u.goal=null}
 function advance(g,orders){
  if(g.end)return
  const moves=[0,1].map(s=>allowed(g,s,orders[s])?orders[s]:skip())
  g.day++;g.events=[];g.summary=[0,0,0,0]
  const event=(u,type)=>g.events.push({x:u.x,y:u.y,type})
  moves.forEach((m,s)=>{
   g.energy[s]=Math.min(60,g.energy[s]-prices[m.k]+8)
   if(m.id!=null)g.units.find(u=>u.id===m.id).goal={x:m.x,y:m.y,ttl:36}
  })
  for(const u of g.units){
   const s=side(u),own=moves[s],foe=moves[1-s]
   if(own.k===2&&inside(u,own))u.guard=3
   if(u.guard||!foe.k||foe.k===2||!inside(u,foe)||(!s&&safe(u.x,u.y)))continue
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
   if(!u.goal&&u.kind===1&&safe(u.x,u.y))continue
   let target=u.goal
   if(!target&&u.kind!==1){
    let near=100
    for(let t of order)if(side(t)!==side(u)&&(u.kind===3||!safe(t.x,t.y))&&dist(u,t)<near){near=dist(u,t);target=t}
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
    else if(u.kind===1)v+=safe(x,y)?-.38:0
    if(v<best){best=v;choice={x,y}}
   }
   taken.delete(u.y*W+u.x);Object.assign(u,choice);taken.add(u.y*W+u.x)
   if(u.goal&&!dist(u,u.goal))u.goal=null
  }
  for(let u of order)if(u.kind===1){
   u.rest=safe(u.x,u.y)?u.rest+1:0
   if(u.rest>=3){u.kind=3;u.rest=0;event(u,'up');g.summary[2]++}
  }
  // 勇士先斩击。锁定各自一个目标，新感染者下一轮才能攻击。
  const dead=new Set(),bitten=new Set()
  for(let u of order)if(u.kind===3){
   let z=order.find(v=>v.kind===2&&!v.guard&&!dead.has(v)&&dist(u,v)<=1)
   if(z){dead.add(z);event(z,'kill');g.summary[3]++}
  }
  for(let z of order)if(z.kind===2&&!dead.has(z)){
   let t=order.find(v=>side(v)===0&&!v.guard&&!safe(v.x,v.y)&&!bitten.has(v)&&dist(z,v)<=1)
   if(t)bitten.add(t)
  }
  for(let t of bitten){change(t,2);event(t,'bite');g.summary[1]++}
  g.units=g.units.filter(u=>!dead.has(u))
  for(let u of g.units)if(u.guard)u.guard--
  // 百日战局中，人数暂时归零的一方仍能用技能夺回角色。
  // 每十天从左右两侧各补充两名单位，避免长局因斩杀而失去目标。
  if(g.day%10===0&&g.day<100){
   for(let s=0;s<2;s++)for(let j=0;j<2;j++){
    let x=s?W-2:1,y=j?14:3
    for(let tries=0;tries<H;tries++,y=(y+1)%H){
     if(g.units.some(u=>u.x===x&&u.y===y))continue
     g.units.push({id:100+g.day*4+s*2+j,x,y,kind:1+s,guard:0,rest:0,goal:null});break
    }
   }
  }
  g.last=moves;g.end=g.day>=100
 }
 return {create,advance,score,counts,ai,side,allowed,skip,safe,house,homes,W,H,prices,radius,valid}
})()
if(typeof module!=='undefined')module.exports=FogCity
