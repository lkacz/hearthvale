import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {home} from '../public/land.js'
import {put} from '../public/experience.js'

test('the observer can compare natural stocks, loose items, activity and fitted devices in both languages',async({page},info)=>{
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const server=makeServer({async status(){return {available:false,signedIn:false}},close(){}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const w=createWorld({count:3,seed:231})
    w.houses.push({id:'h1',x:487,y:636,complete:true,progress:18,builder:0,contributors:{0:18}})
    w.workshops={s1:{mill:{builder:0,time:0,uses:5}},h1:{pump:{builder:1,time:0,uses:12}}}
    w.altar={count:3}
    put(w.agents[2],'cart','crafted',0)
    w.nodes.find(n=>n.type==='apple' && home(n.x,n.y)).strain=.32
    w.nodes.push({id:'d1',type:'crystal',x:500,y:520,amount:2,max:2,dropped:true,until:90})
    const remote=w.nodes.filter(n=>!home(n.x,n.y) && n.type==='crystal')
    const qty=remote.reduce((n,r)=>n+r.amount,0)
    const capacity=remote.reduce((n,r)=>n+r.max,0)
    await page.addInitScript(save=>localStorage.setItem('hearthvale.v1',save),JSON.stringify({world:w,paused:true}))
    await page.goto('http://127.0.0.1:'+server.address().port)
    await page.locator('#stock').click()
    const stocks=page.locator('#regionalStocks')
    for(const item of ['ore','fiber','crystal','pearl','amber'])
      await expect(stocks.locator(`[data-resource="${item}"] td`).first()).toHaveText('—')
    await expect(stocks.locator('[data-resource=crystal] td').last()).toHaveText(capacity?qty+' / '+capacity:'—')
    await expect(stocks.locator('[data-strain] b')).toHaveText('1')
    await stocks.locator('summary').click()
    await expect(stocks.locator('details tbody td').first()).toHaveText('2')
    const tech=page.locator('#workshops')
    await expect(tech.locator('[data-site=s1]')).toContainText('Uses 5')
    await expect(tech.locator('[data-site=h1]')).toContainText('487, 636')
    await expect(tech.locator('[data-equipment=cart] b')).toHaveText('1')
    await expect(tech.locator('.data b')).toHaveText('3')
    await page.locator('#languageToggle').click()
    await expect(stocks).toContainText('Naturalne źródła')
    await expect(stocks.locator('[data-strain]')).toContainText('Źródła osłabione zbiorami we wsi')
    await expect(stocks.locator('[data-resource=ore] th')).toHaveText('Ruda')
    await expect(stocks.locator('[data-resource=amber] th')).toHaveText('Bursztyn')
    await expect(stocks.locator('[data-resource=pearl] th')).toHaveText('Perła')
    await expect(tech.locator('[data-site=s1] b').first()).toHaveText('Młyn')
    await expect(tech.locator('[data-site=h1] b').first()).toHaveText('Pompa')
    await expect(tech).toContainText('Przyjęte dary')
    await expect(tech.locator('[data-site=h1]')).toContainText('Użycia 12')
    await page.setViewportSize({width:320,height:740})
    await stocks.scrollIntoViewIfNeeded()
    for(const selector of ['#content','#regionalStocks','#workshops'])
      expect(await page.locator(selector).evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0)
    await page.screenshot({path:info.outputPath('regional-stock-pl.png')})
    await tech.scrollIntoViewIfNeeded()
    await page.screenshot({path:info.outputPath('workshops-pl.png')})
    await page.locator('#hide').click()
    await page.locator('#settings').click()
    await page.locator('#guide').click()
    await page.locator('#economyGuide summary').click()
    await expect(page.locator('#economyGuide')).toContainText('Młyn · Kamień + ruda')
    await expect(page.locator('#economyGuide')).toContainText('Pompa · Drewno + ruda')
    await expect(page.locator('#economyGuide')).toContainText('Wózek · Drewno + włókno')
    await expect(page.locator('#economyGuide')).not.toContainText(/ołtarz|altar/i)
    expect(await page.locator('#modal').evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0)
    await page.screenshot({path:info.outputPath('economy-guide-pl.png')})
    expect(errors).toEqual([])
  }finally{
    server.closeAllConnections()
    await new Promise(r=>server.close(r))
  }
})
