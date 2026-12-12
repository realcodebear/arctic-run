import puppeteer from 'puppeteer-core'
import {strict as assert} from 'node:assert'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 const problems=[]
 page.on('pageerror',e=>problems.push(e.message))
 page.on('console',e=>{if(e.type()==='error')problems.push(e.text())})
 page.on('request',r=>{if(/^https?:/.test(r.url()))problems.push('External request '+r.url())})
 await page.setViewport({width:1360,height:765})
 await page.goto(pathToFileURL(resolve('Arctic Run.html')).href)
 await page.waitForFunction('window.arctic && arctic.time > .2')
 await page.keyboard.press('Space')
 assert.equal(await page.evaluate(()=>arctic.playing),false)
 await page.keyboard.press('KeyR')
 assert.equal(await page.evaluate(()=>arctic.time),0)
 await page.keyboard.press('ArrowRight')
 assert.equal(await page.evaluate(()=>arctic.time),5)
 await page.click('canvas')
 await page.keyboard.press('Space')
 await page.waitForFunction('arctic.sound && arctic.playing && arctic.time > 5.18',{timeout:5000})
 await page.keyboard.press('KeyM')
 assert.equal(await page.evaluate(()=>arctic.sound),false)
 await page.evaluate(()=>arctic.seek(56.96))
 await page.waitForFunction('arctic.time < 1',{timeout:5000})
 await page.keyboard.press('Space')
 for(const [width,height] of [[390,844],[844,390],[864,864],[1440,900]]){
   await page.setViewport({width,height})
   await page.waitForFunction('Math.abs(arctic.renderer.domElement.width/arctic.renderer.domElement.height - innerWidth/innerHeight) < .005')
   const ok=await page.evaluate(()=>{
     for(let k of [0,3.5,4.57,8,16,20.3,28.6,32,37,42.5,43.6,50,52.2,56.98])arctic.draw(k)
     let gl=arctic.renderer.getContext()
     return !gl.isContextLost() && gl.getError()===gl.NO_ERROR
   })
   assert.ok(ok)
 }
 await page.goto(pathToFileURL(resolve('Wolf Viewer.html')).href)
 await page.waitForFunction('document.getElementById("clip").value==="Run" && +document.getElementById("scrub").value>0')
 await page.click('#side')
 await page.click('#play')
 assert.equal(await page.$eval('#play',e=>e.textContent),'Play')
 await page.select('#clip','Howl')
 await page.waitForFunction('document.getElementById("clip").value==="Howl" && +document.getElementById("scrub").value>0')
 await page.select('#clip','bind')
 assert.equal(await page.$eval('#play',e=>e.disabled),true)
 assert.deepEqual(problems,[])
 console.log('Offline startup, audio, playback, seek, loop, canvas resize, WebGL and original model viewer checks passed.')
}finally{await browser.close()}
