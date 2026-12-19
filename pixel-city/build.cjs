const fs=require('node:fs')
const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8')
const html=read('index.html').replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,name)=>'<script>\n'+read(name)+'\n</script>')
fs.writeFileSync(__dirname+'/solo.html',html)
