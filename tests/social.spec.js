import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {startDemo} from '../public/control.js'
import {socialTime,socialEvent,socialStats} from '../public/social.js'

let server,base
test.use({locale:'pl-PL'})
test.beforeAll(async()=>{
  server=makeServer({close(){}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
})
test.afterAll(async()=>{
  server.closeAllConnections()
  await new Promise(resolve=>server.close(resolve))
})
const errors=[]
test.beforeEach(({page})=>{
  errors.length=0
  page.on('pageerror',err=>errors.push(err.message))
  page.on('request',req=>{if(req.url().includes('/api/'))errors.push(req.url())})
})
test.afterEach(()=>expect(errors).toEqual([]))

async function open(page,w){
  startDemo(w)
  await page.addInitScript(saved=>{
    if(!localStorage.getItem('hearthvale.v1'))localStorage.setItem('hearthvale.v1',saved)
  },JSON.stringify({world:w,paused:true}))
  await page.goto(base)
  if(page.viewportSize().width<=800)await page.locator('#mobilePanel').click()
  await page.locator('#insights').click()
  await page.locator('#openSocial').click()
  await expect(page.locator('#socialMonitor')).toBeVisible()
}
function history(){
  const w=createWorld({count:10,seed:77})
  const [a,b,c]=w.agents
  for(let i=0;i<34;i++){
    const to=20*i+8
    socialTime(w,to)
    w.time=to
    socialEvent(w,a,'gift',b,{item:'apple'})
    if(i%3===0)socialEvent(w,b,'trade',a,{item:'wood',want:'stone'})
    if(i%5===0)socialEvent(w,c,'theft',a,{item:'wood'})
    if(i===32)socialEvent(w,a,'house',null,{participants:[0,1,2],houseId:'h7'})
    for(let n=0;n<i%6;n++)socialEvent(w,b,'say',c)
  }
  return w
}
test('monitor has distinct episode counts, drill-down, exact rates, export, and a live clock',async({page},info)=>{
  const w=history()
  await page.setViewportSize({width:1550,height:1000})
  await open(page,w)
  await expect(page.locator('#socTitle')).toHaveText('Monitor społeczny')
  const total=page.locator('.soc-sum b')
  await expect(total).toHaveText(String(socialStats(w.social.total).all.count))
  await expect(page.locator('#socContext')).toContainText('334 osobogodz.')
  await expect(page.locator('[data-select-group=coop] b')).toHaveText('13')
  await expect(page.locator('[data-select-group=anti] b')).toHaveText('7')
  await expect(page.locator('[data-bin]')).toHaveCount(24)
  await page.locator('#socialMonitor').screenshot({path:info.outputPath('social-desktop.png')})
  await page.locator('#socMeasure').selectOption('perPerson')
  await page.locator('[data-bin="640"]').click()
  await expect(page.locator('#socPeriod')).toHaveValue('pin')
  await expect(page.locator('[data-select-group=coop] b')).toHaveText('1')
  await page.locator('[data-select-group=coop]').click()
  await expect(page.locator('#socGroup')).toHaveValue('coop')
  await expect(page.locator('.soc-action')).toHaveCount(2)
  await page.locator('[data-soc-tab=examples]').click()
  await expect(page.locator('.soc-example')).toHaveCount(1)
  await expect(page.locator('.soc-example')).toContainText('h7')
  await expect(page.locator('.soc-example')).toContainText(w.agents[2].name)
  await page.locator('[data-scale="1"]').click()
  await expect(page.locator('[data-bin]')).toHaveCount(2)
  await page.locator('#socPeriod').selectOption('yesterday')
  await expect(page.locator('[data-select-group=coop] b')).toHaveText('5')
  await page.locator('[data-soc-tab=people]').click()
  await page.locator('[data-order=anti]').click()
  await expect(page.locator('.soc-person:not(.soc-columns)').first()).toContainText(w.agents[2].name)
  await page.locator('[data-soc-tab=method]').click()
  await expect(page.locator('.soc-method a')).toHaveCount(4)
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#socExport').click()])
  const csv=await readFile(await download.path(),'utf8')
  expect(csv).toContain('pro_perPerson')
  expect(csv).toContain('total,0,668,33.4,334,10,')
  await page.locator('#languageToggle').click()
  await expect(page.locator('#socTitle')).toHaveText('Social monitor')
  await expect(page.locator('#socPeriod')).toHaveValue('yesterday')
  await page.locator('[data-soc-tab=actions]').click()
  await page.locator('#socGroup').selectOption('all')
  await page.locator('#socPeriod').selectOption('total')
  await page.locator('#socScroll').evaluate(el=>el.scrollTop=245)
  const before=await page.locator('#socContext').innerText()
  await page.locator('[data-speed="5"]').click()
  await expect(page.locator('#socLive')).toHaveText('Live')
  await expect(page.locator('#socContext')).not.toHaveText(before)
  expect(await page.locator('#socScroll').evaluate(el=>el.scrollTop)).toBe(245)
  await page.keyboard.press('Escape')
  await expect(page.locator('#socialMonitor')).toBeHidden()
})

test('empty legacy villages show the actual coverage without treating missing time as zero',async({page})=>{
  const w=createWorld({count:0,seed:77})
  w.time=42
  delete w.social
  await page.setViewportSize({width:320,height:680})
  await open(page,w)
  await expect(page.locator('#socContext')).toContainText('Dz. 1 · 11:06')
  await expect(page.locator('.soc-sum b')).toHaveText('0')
  await expect(page.locator('.soc-sum strong')).toHaveText('—')
  await expect(page.locator('#socPeriod option[value=yesterday]')).toBeDisabled()
  await page.locator('#closeSocial').click()
})

test('monitor keeps its controls and charts available on mobile',async({page},info)=>{
  await page.setViewportSize({width:320,height:680})
  await open(page,history())
  for(const [width,height] of [[320,680],[390,840],[740,360]]){
    await page.setViewportSize({width,height})
    await page.locator('#socScroll').evaluate(el=>el.scrollTop=0)
    await page.locator('#socialMonitor').screenshot({path:info.outputPath('social-'+width+'.png')})
    for(const key of ['actions','examples','people','method']){
      await page.locator('[data-soc-tab='+key+']').click()
      expect(await page.locator('#socScroll').evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0)
    }
    await page.locator('[data-soc-tab=actions]').click()
    await expect(page.locator('#closeSocial')).toBeInViewport()
  }
})
