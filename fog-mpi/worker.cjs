const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
function open(p=4,size=64,steps=10){
 const args=['bash','run.sh',String(p),String(size),String(steps)]
 const win=process.platform==='win32'
 const child=spawn(win?'wsl.exe':'bash',win?['-d',process.env.FOG_DISTRO||'Ubuntu','--',...args]:args.slice(1),{cwd:__dirname,windowsHide:true,stdio:['pipe','pipe','inherit']})
 let pending=[],closed=false,fail
 const ready=new Promise((resolve,reject)=>{
  fail=err=>{closed=true;reject(err);for(let job of pending)job.reject(err);pending=[]}
  child.on('error',fail);child.stdin.on('error',fail)
  child.on('exit',code=>fail(Error('MPI exited: '+code)))
  createInterface({input:child.stdout}).on('line',line=>{
   if(line.startsWith('READY '))return resolve()
   if(!line.startsWith('{'))return
   try{const data=JSON.parse(line);pending.shift().resolve(data)}catch(err){fail(err)}
  })
 })
 return {ready,step(day,night,wind,overlap,input){
  if(closed)return Promise.reject(Error('MPI is offline'))
  return new Promise((resolve,reject)=>{
   pending.push({resolve,reject})
   child.stdin.write([day,+night,wind,+overlap,...input.flat()].join(' ')+'\n')
  })
 },stop(){if(!closed)child.stdin.end('0 0 0 0\n')}}
}
module.exports=open
