// Embed every runtime dependency in one document for double-click playback.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const html=read('dist/index.html')
const script=html.match(/<script type="module"[^>]+src="\/?([^"]+)"><\/script>/)
if(!script)throw Error('Expected a single entry script')
const assets={}
for (const name of readdirSync('public')){
 const mime=name.endsWith('.jpg')?'image/jpeg':name.endsWith('.m4a')?'audio/mp4':'application/octet-stream'
 assets[name]='data:'+mime+';base64,'+readFileSync('public/'+name).toString('base64')
}
const source=read('dist/'+script[1]).replace(/<\/script/gi,'<\\/script')
const standalone=html.replace(script[0],()=>'<script type="module">\n/*\n'+read('node_modules/three/LICENSE')+'\n*/\nwindow.embedded='+JSON.stringify(assets)+';\n'+source+'\n</script>')
writeFileSync('Arctic Run.html',standalone)
console.log('Created Arctic Run.html')
