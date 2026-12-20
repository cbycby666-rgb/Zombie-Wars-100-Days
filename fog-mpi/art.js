'use strict'
const TownArt=(()=>{
 const C=FogCity,$=id=>document.getElementById(id),map=$('map'),ctx=map.getContext('2d')
 const cloth=['','#57bfff','#9ad269','#ffc054'],ink='#11192b'
 function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
 function sprite(c,lines,palette,x,y,size=2){
  lines.forEach((r,j)=>[...r].forEach((k,i)=>{if(palette[k])rect(c,x+i*size,y+j*size,size,size,palette[k])}))
 }
 const characters=[null,[
 '...######....','..#CCCCCC#...','.#CwwCCCCB#..','.#CCBBBBBBB#.','.#BBhhhhhh#..','.#BhsssssS#..','.#BhsksskS#..','..#hsSSSS#...','..#rrwrrr#...','.#CBCCCBC#...','.#s#CCwCBs#..','..##BBBb##...','...#bb#bb#...','...###.###...'],[
 '....#..#.....','...######....','..#CCCCCC#...','.#CwCCBBBC#..','.#CCCCCCCB#..','.#CkkCCkkB#..','.#CrkCCrkB#..','..#BCBBCCB#..','...#kkwkk#...','..#hrrrrh##..','.#BCrrBhBCC#.','..##hhhB###..','...#h#.h#....','..###.###....'],[
 '...#rr##.....','..#rrr#....w.','..#BBBB#..ww.','.#BwwCCB#.ww.','.#CwCCCBB#ww.','.#BkkkkkB#wC.','.#BkwkkwB#wC.','..#BCCC#.#C#.','.#rrwrrr#hwh#','.#BCwwCB#s#..','.#ChCwhBB#...','..#hBBBB#....','..#bb##bb#...','..###..###...']]
 function person(c,k,x,y,flip=false,walk=0){
  c.save();c.translate(Math.round(x),Math.round(y))
  if(flip)c.scale(-1,1)
  const p={'#':ink,C:cloth[k],B:['','#3170ad','#579158','#a56c43'][k],h:k===2?'#58445e':'#623947',b:'#67546b',r:k===2?'#ee6971':'#ff704d',w:'#fff4cc',k:'#192037',s:'#ffd39b',S:'#e69464'}
  sprite(c,characters[k],p,-13,-15+walk)
  c.restore()
 }
 function cottage(c,x,y,k){
  const roof=['#bb5545','#5069a1','#478481'][k%3],sun=['#ff9663','#94b0d6','#7ec6ae'][k%3]
  c.save();c.translate(x,y)
  const r=(x,y,w,h,a)=>rect(c,x,y,w,h,a)
  r(-16,-12,32,27,ink);r(-14,-8,28,20,'#a77555');r(-13,-6,26,15,'#e6b67b')
  r(6,-25,7,13,ink);r(8,-23,3,10,'#a36959')
  for(let i=0;i<7;i++){
   let w=5+2*i,Y=-24+i*3
   r(-w-2,Y-2,2*w+4,6,ink);r(-w,Y-1,w*2,4,roof);r(-w,Y-1,3,3,sun)
   if(i%2)r(-w+3,Y,2*w-6,1,sun)
  }
  r(-18,-5,36,3,'#512f3e');r(-4,0,9,13,'#513340');r(-2,1,5,11,'#8f5440');r(1,6,2,2,'#ffe19d')
  for(let i of [-12,6]){r(i,-2,7,9,'#654239');r(i+1,0,5,5,'#ffe896');r(i+3,0,1,5,'#e1904f')}
  r(-6,12,13,2,'#cab39b');r(-3,-16,7,7,'#763f38');r(-2,-15,5,5,'#ffd56c')
  c.restore()
 }
 function icon(canvas,k){
  canvas.width=canvas.height=36
  let c=canvas.getContext('2d')
  if(typeof k==='number'){if(k)person(c,k,18,19,k===2);else{c.save();c.translate(18,22);c.scale(.86,.86);cottage(c,0,0,0);c.restore()}return}
  let [type,s]=k
  let a=s?'#b6ea68':'#59d7fb',b=s?'#619a38':'#2782c9'
  if(type===3){a=s?'#eb8efd':'#ffb667';b=s?'#a449ce':'#ed6846'}
  let p={'#':ink,w:'#fffbd4',a,b,c:'#94a5c5',d:'#495d81',o:'#bd7956'}
  let lines=type===0?['.......ww......','.......ww......','.......ww......','......waaw.....','.....waaaaw....','....waabbaaw...','...waab..baaw..','..waab....baaw.','.waab..ww..baaw','..bb..waaw..bb.','.....waaaaw....','....waabbaaw...','...waab..baaw..','..wab......baw.']:
  type===2?['......www......','....wwaaaww....','..wwaaaaaaaww..','.wwaabbbbbaaww.','.waabbbaabbbaaw','.waabbaaaabbaaw','.waabbaaabbaaw.','..waabbabbbaaw.','..waabbbbbaaw..','...waabbbaaw...','....waabaaw....','.....waaaw.....','......waw......','.......w.......']:
  ['.....#####.....','.....#ooo#.....','....#wwccc#....','....##wcw##....','.....#w.c#.....','....#wc.cc#....','...#wc...cc#...','..#waaawaaac#..','.#wawaaaaaabc#.','.#wawaaaabbbc#.','.#waaaaabbbbc#.','..#waabbbbbc#..','...#ccbbbbc#...','....#######....']
  sprite(c,lines,p,3,4)
  if(type===3){rect(c,27,2,2,10,a);rect(c,23,6,10,2,a);rect(c,1,12,4,4,'#fffbd4')}
 }
 for(let [id,k] of Object.entries({crest:0,human:1,zombie:2,a:1,b:2,c:3,d:0}))icon($(id),k)
 let seed=15
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
 const bg=document.createElement('canvas');bg.width=960;bg.height=576
 const c=bg.getContext('2d')
 function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
 }
 function pine(x,y,s){
  const r=(dx,dy,w,h,col)=>rect(c,x+dx*s,y+dy*s,w*s,h*s,col)
  r(-2,-4,4,7,'#453447');r(-6,-2,12,2,'#122739')
  for(let j=0;j<3;j++)for(let i=0;i<4;i++){
   let w=i*2+2-j,h=-9-j*5+i*2
   r(-w-1,h,w*2+2,3,'#102634');r(-w,h,w*2,2,['#155052','#267064','#41856b'][j]);r(-w,h,w,1,'#54946e')
  }
 }
 for(let y=0;y<576;y+=8)for(let x=0;x<960;x+=8){
  let road=Math.abs(y+4-288)<22||Math.abs(x+4-480)<22||[240,720].some(a=>Math.abs(x+4-a)<13)||[80,496].some(a=>Math.abs(y+4-a)<12)
  let col=road?['#49505c','#4b535f','#474f59']:x<480?['#264c4c','#294d4b','#284e50']:['#384c43','#364942','#334a43']
  rect(c,x,y,8,8,col[Math.floor(rnd()*3)])
  if(rnd()<.17)rect(c,x,y,4,2,road?'#626674':'#507462')
  if(!road&&rnd()<.035){
   rect(c,x,y,2,5,'#6c996d');rect(c,x+3,y+2,2,3,'#50876b')
   if(rnd()<.2)rect(c,x,y,3,2,'#edc77a')
  }
 }
 for(let i=0;i<960;i+=32)rect(c,i,287,15,2,'#ad9662')
 for(let i=0;i<576;i+=32)rect(c,479,i,2,15,'#ad9662')
 for(let x=0;x<960;x+=16){pine(x,18+rnd()*14,1.6);pine(x,592+rnd()*8,1.6)}
 for(let y=18;y<590;y+=22){pine(2,y,1.6);pine(958,y,1.6)}
 for(let x of [60,225,365,595,735,898])for(let y of [269,319]){
  rect(c,x,y-17,3,19,ink);rect(c,x-3,y-21,9,10,ink);rect(c,x-1,y-19,5,6,'#ffe397');glow(c,x+1,y-15,30,'#ffb84799')
 }
 const mid=x=>x*32+16
 function circle(x,y,r,col,fill=false,w=2){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
  if(fill){ctx.fillStyle=col;ctx.fill()}else{ctx.lineWidth=w;ctx.strokeStyle=col;ctx.stroke()}
 }
 function line(x,y,a,b,col){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke()
 }
 const layer=document.createElement('canvas'),heat=document.createElement('canvas')
 layer.width=960;layer.height=576
 let previous=null,mode=0,prevDay=-1
 function landscape(g,view){
  if(previous===g&&mode===view&&prevDay===g.day)return
  previous=g;mode=view;prevDay=g.day
  const c=layer.getContext('2d'),f=g.field
  c.drawImage(bg,0,0)
  if(C.night(Math.min(100,g.day+1)))rect(c,0,0,960,576,'#0a134892')
  if(view===2&&f){
   heat.width=f.heat?300:30;heat.height=f.heat?180:18
   let hc=heat.getContext('2d')
   const colors=['#14294f','#14416a','#145983','#176e96','#178d99','#35a891','#6fb85b','#a6ca4e','#d1db55','#ffd75e','#f8ac46','#fa8c37','#fa5f3a','#ee4046','#e02b43','#c61e37']
   for(let i=0;i<heat.width*heat.height;i++){
    const k=f.heat?parseInt(f.heat[i],16):Math.round(f.tiles[i][0]*15)
    rect(hc,i%heat.width,Math.floor(i/heat.width),1,1,colors[k])
   }
   c.globalAlpha=.78;c.drawImage(heat,0,0,960,576);c.globalAlpha=1
  }else if(f)f.tiles.forEach(([v,m],i)=>{
   if(v>.12||m>.3)glow(c,mid(i%30),mid(Math.floor(i/30)),44,v>m?'rgba(153,236,83,'+v*.43+')':'rgba(42,193,245,'+m*.34+')')
  })
  for(let y=0;y<C.H;y++)for(let x=0;x<C.W;x++)if(C.safe(x,y,g)){
   rect(c,x*32,y*32,32,32,'#ffbf471b')
   for(let [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(!C.safe(x+dx,y+dy,g))
    for(let i=2;i<32;i+=8)rect(c,x*32+(dx?(dx<0?0:30):i),y*32+(dy?(dy<0?0:30):i),dx?2:5,dy?2:5,'#e9bf66')
  }
  c.font='bold 13px Microsoft YaHei, sans-serif';c.textAlign='center'
  C.homes.forEach(([a,b],i)=>{
   let x=mid(a),y=mid(b)
   if(g.hp[i]){
    glow(c,x,y,54,'#ffac395d');cottage(c,x,y+2,i)
   }else{
    rect(c,x-14,y,28,12,'#252138')
    for(let j=0;j<6;j++)rect(c,x-13+j*4,y-j%3*4,6,9,j%2?'#71575a':'#554957')
   }
   rect(c,x-9,y-20,18,17,'#101a2c')
   c.fillStyle=g.hp[i]?'#ffdf8b':'#f7746c'
   c.fillText(!g.hp[i]?'废':C.sites[i]==='农场'?'田':C.sites[i][0],x,y-7)
   if(g.hp[i]!==12){rect(c,x-12,y+11,24,4,ink);rect(c,x-12,y+11,2*g.hp[i],3,'#ff9263')}
  })
  if(view===4&&f?.ranks){
   let dy=576/f.ranks
   for(let i=0;i<f.ranks;i++){
    rect(c,0,i*dy,960,dy,['#81c9ff36','#ae93ff36','#ffc37036','#6eecd036'][i])
    for(let j=0;j<960;j+=14)rect(c,j,i*dy,9,2,'#d9eaff')
    rect(c,6,i*dy+4,90,22,'#101827e6');c.fillStyle='#fff'
    c.fillText('Rank '+i,51,i*dy+19)
   }
  }
 }
 function draw(g,old,age,t,s,order,hover,skill,unit,view){
  landscape(g,view);ctx.drawImage(layer,0,0)
  for(let [i,[x,y]] of C.homes.entries()){
   if(!g.hp[i])continue
   let v=(t/85+i*6)%24
   rect(ctx,mid(x)+8+Math.sin(v/5)*4,mid(y)-23-v,5,5,'rgba(209,211,195,'+(.36-v*.014)+')')
  }
  let p=Math.max(0,Math.min(1,(age-270)/390));p=p*p*(3-2*p)
  for(let u of g.units){
   let prev=old?.get(u.id)||u
   let x=mid(prev.x+(u.x-prev.x)*p),y=mid(prev.y+(u.y-prev.y)*p)
   if(u.id===unit||u.id===order?.id){
    circle(x,y,17,'#ffdf86',false,3)
    let dest=order?.id===u.id?order:hover
    if(dest){ctx.setLineDash([5,5]);line(x,y,mid(dest.x),mid(dest.y),'#ffe195');ctx.setLineDash([])}
   }else if(u.goal&&C.side(u)===s){rect(ctx,x-2,y-19,5,4,'#ffdc7e')}
   rect(ctx,x-11,y+9,23,5,'#0b17297d')
   let k=age<285?prev.kind:u.kind
   person(ctx,k,x,y,u.x<prev.x||u.x===prev.x&&k===2,(p>0&&p<1)?-Math.abs(Math.sin(p*7))*3:Math.floor((t/500+u.id*.27)%2))
   if(u.strain){
    rect(ctx,x+3,y-19,15,15,ink)
    ctx.fillStyle=['','#ffca72','#bbfa5d','#ff836b','#fc98fe'][u.strain]
    ctx.font='bold 12px Microsoft YaHei, sans-serif';ctx.fillText(' 跑毒巨母'[u.strain],x+4,y-7)
   }
   if(u.exposure>.2)rect(ctx,x-10,y+12,Math.min(20,Math.round(u.exposure*18)),3,'#c8ed5c')
   if(u.guard)circle(x,y,16,'#a9f1ff',false)
   if(u.rest)for(let j=0;j<3;j++)rect(ctx,x-8+j*6,y-18,5,3,j<u.rest?'#ffd579':'#2d2a35')
  }
  let aim=order||hover
  if(aim){
   let k=order?order.k:skill,x=mid(aim.x),y=mid(aim.y)
   if(k&&k<4){
    let r=C.radius[k],col=s?'#c5f867':'#86e4ff'
    for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++)if(dx*dx+dy*dy<=r*r)rect(ctx,x+dx*32-16,y+dy*32-16,32,32,col+'36')
    circle(x,y,r*32+10,col)
   }
   ctx.lineWidth=2;ctx.strokeStyle='#ffe8a6';ctx.strokeRect(x-15,y-15,30,30)
  }
  if(age<1100){
   g.last?.forEach((m,i)=>{
    if(!m.k)return
    let x=mid(m.x),y=mid(m.y),col=m.k===2?'#ffe69e':i?'#c3ff52':'#68e9ff'
    if(age<270){
     let a=age/270,dx=(i?1:-1)*(1-a)*135,dy=-110*(1-a)-75*Math.sin(a*Math.PI)
     glow(ctx,x+dx,y+dy,34,col);rect(ctx,x+dx-6,y+dy-6,12,12,col);rect(ctx,x+dx-3,y+dy-11,6,5,'#fff8d8')
    }else{
     let a=(age-270)/830,r=C.radius[m.k]*32+12
     ctx.globalAlpha=1-a;glow(ctx,x,y,r*1.4,col);circle(x,y,r*Math.sqrt(a),col,false,5);circle(x,y,r*a,'#fffbd5')
     for(let j=0;j<34;j++){
      let d=r*a*(.7+j%6*.12)
      rect(ctx,x+Math.cos(j*2.4)*d,y+Math.sin(j*2.4)*d-20*Math.sin(a*Math.PI),5,5,j%3?col:'#fff')
     }ctx.globalAlpha=1
    }
   })
   if(age>520)for(let f of g.events){
    let a=(age-520)/580,x=mid(f.x),y=mid(f.y),col=f.type==='up'?'#ffda58':f.type==='kill'?'#ff9575':'#c2ff71'
    ctx.globalAlpha=1-a
    if(f.type==='up'){glow(ctx,x,y,33,col);rect(ctx,x-2,y-32-22*a,4,15,col);rect(ctx,x-7,y-27-22*a,14,4,col)}
    else{line(x-13,y+13,x+13,y-13,col);line(x-11,y-11,x+11,y+11,col)}
    for(let j=0;j<9;j++)rect(ctx,x+24*a*Math.cos(j*3.8),y+24*a*Math.sin(j*3.8),4,4,col)
    ctx.globalAlpha=1
   }
  }
 }
 return {draw,icon}
})()
