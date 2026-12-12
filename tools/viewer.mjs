// Package a second, independent viewer so the original model can be
// inspected when the local development server is no longer running.
import {build} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
const result=await build({
  configFile:false,logLevel:'error',publicDir:false,
  build:{
    assetsInlineLimit:3*1024*1024,
    write:false,
    rolldownOptions:{input:'src/viewer.js'}
  }
})
const output=(Array.isArray(result)?result[0]:result).output
const script=output.find(chunk=>chunk.isEntry).code
const data=readFileSync('models/wolf.glb').toString('base64')
if(!script.includes(data)||output.length!==1)throw Error('The source model must be embedded in the viewer')
const src=readFileSync('wolf.html','utf8')
const license=readFileSync('node_modules/three/LICENSE','utf8')
const standalone=src.replace('<script type="module" src="/src/viewer.js"></script>',()=>'<script type="module">\n/*\n'+license+'\n*/\n'+script.replace(/<\/script/gi,'<\\/script')+'\n</script>')
writeFileSync('Wolf Viewer.html',standalone)
console.log('Created Wolf Viewer.html')
