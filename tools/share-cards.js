// Capture the real scene of a fixed, paused local village. No player's
// browser, village data, external network or model calls are involved.
import {chromium} from 'playwright'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {startDemo} from '../public/control.js'

const world=createWorld({count:10,seed:71,discovery:true})
startDemo(world)
const server=makeServer({close(){}})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const browser=await chromium.launch()
try{
  const page=await browser.newPage({viewport:{width:1200,height:630}})
  await page.addInitScript(saved=>localStorage.setItem('hearthvale.v1',saved),JSON.stringify({world,paused:true}))
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'networkidle'})
  await page.addStyleTag({content:`
    header,#panel,#map>:not(#scene){display:none!important}
    main{height:100vh}
    #card{position:fixed;inset:0;display:flex;flex-direction:column;justify-content:center;padding:0 62px;
      background:linear-gradient(90deg,#0e1728fa,#111928ed 26%,#11182785 48%,transparent 73%),linear-gradient(0deg,#1015235a,transparent 60%);color:#fff7e2}
    #card strong{font:78px/1 Jersey;color:#ffcb6b}
    #card strong span{color:#ffebc4;font-size:.88em}
    #card div{font-weight:770;font-size:53px;letter-spacing:-.043em;line-height:1.04;margin:32px 0 23px}
    #card em{font-style:normal;color:#99eed0;font-weight:650;font-size:23px}
  `})
  await page.evaluate(async()=>{
    await document.fonts.ready
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const card=document.createElement('section')
    card.id='card'
    card.innerHTML='<strong>MINDSET<span>tlers</span></strong><div></div><em></em>'
    document.body.append(card)
  })
  for(const [name,title,subtitle] of [
    ['game-en','AI village\nsimulation','Watch a society take shape'],
    ['game-pl','Symulacja\nwioski AI','Obserwuj, jak powstaje społeczność'],
    ['report-en','Aggression in\nfive worlds','192 simulations · 24 groups'],
    ['report-pl','Agresja w pięciu\nświatach','192 symulacje · 24 grupy']
  ]){
    await page.locator('#card div').evaluate((el,text)=>el.innerText=text,title)
    await page.locator('#card em').evaluate((el,text)=>el.innerText=text,subtitle)
    await page.screenshot({path:'public/share-'+name+'.jpg',quality:90})
  }
}finally{await browser.close();server.close()}
