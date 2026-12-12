import puppeteer from 'puppeteer-core'
import {constants,copyFileSync,existsSync,mkdirSync,renameSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
const video=process.argv[2]==='movie'
const label=process.argv.slice(3).join(' ').trim()||new Date().toISOString().replaceAll(':','-')
const archive='preview/stages/'+label+'.mp4'
const next='preview/Arctic Run.'+process.pid+'.next.mp4'
if(video){
 if(label.includes('/')||label.includes('\\'))throw Error('Please give the stage a filename without directories')
 if(existsSync(archive))throw Error('This stage is already saved. Choose a new stage name.')
 mkdirSync('preview/stages',{recursive:true})
}
const chrome=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--no-first-run','--disable-background-timer-throttling']})
try{
 const page=await chrome.newPage()
 const width=+(process.env.WIDTH||(process.argv[2]==='movie'?1920:960)),height=+(process.env.HEIGHT||width*9/16)
 await page.setViewport({width,height,deviceScaleFactor:1})
 const url=process.env.LOCAL?pathToFileURL(resolve('Arctic Run.html')).href:'http://127.0.0.1:5187/'
 let errors=0
 page.on('pageerror',err=>{console.error(err.stack);errors++})
 page.on('console',e=>{if(e.type()==='error'&&!e.text().includes('404'))errors++;console.log(e.text().slice(0,1800))})
 await page.goto(url+'?capture=1')
 await page.waitForFunction('window.arctic || document.querySelector("#load")?.innerText.includes("Could not")',{timeout:45000})
 console.log(await page.evaluate(()=>{
    let g=arctic.renderer.getContext()
    return [g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),g.getError()]
 }))
 const fps=+(process.env.FPS||60)
 const times=video?Array.from({length:fps*57},(_,i)=>i/fps):process.argv.slice(2).map(Number)
 mkdirSync('preview',{recursive:true})
 const encoder=video?spawn('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','-','-i','public/pack.m4a','-map','0:v','-map','1:a','-c:v','libx264','-crf','17','-maxrate','18M','-bufsize','25M','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','-c:a','copy','-t','57',next],{stdio:['pipe','inherit','inherit']}):null
 const start=performance.now()
 for(const [i,t] of times.entries()){
   const s=await page.evaluate(([t,video])=>{arctic.draw(t);return document.querySelector('canvas').toDataURL(video?'image/jpeg':'image/png',.96).split(',')[1]},[t,video])
   if(errors)throw Error('WebGL render error')
   const bytes=Buffer.from(s,'base64')
   if(video){if(!encoder.stdin.write(bytes))await once(encoder.stdin,'drain')}
   else writeFileSync('preview/frame-'+t+'.png',bytes)
   if(!video||i%90===0)console.log(t,((performance.now()-start)/1000).toFixed(2)+'s')
 }
 if(encoder){
   encoder.stdin.end()
   if((await once(encoder,'exit'))[0]!==0)throw Error('Encoder failed')
   const {streams}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_type,width,height,nb_frames,duration','-of','json',next]))
   const clip=streams.find(s=>s.codec_type==='video')
   const sound=streams.find(s=>s.codec_type==='audio')
   if(clip?.width!==width||clip.height!==height||Number(clip.nb_frames)!==times.length||!sound||Math.abs(Number(sound.duration)-57)>.05)
     throw Error('Incomplete render. Keeping the previous preview.')
   copyFileSync(next,archive,constants.COPYFILE_EXCL|constants.COPYFILE_FICLONE)
   renameSync(next,'preview/Arctic Run.mp4')
   console.log('Saved '+archive)
 }
}finally{await chrome.close()}
