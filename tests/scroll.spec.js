import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {startDemo} from '../public/control.js'

// Observe real panel refreshes, including the localization microtask, instead
// of assuming that a fixed number of milliseconds produced a new render.
async function readingPosition(pane,offset){
  const samples=await pane.evaluate(async (el,offset)=>{
    el.scrollTop=offset<0?el.scrollHeight-el.clientHeight+offset:offset
    const positions=[el.scrollTop]
    let first=el.firstElementChild
    const deadline=performance.now()+6000
    while(positions.length<6 && performance.now()<deadline){
      await new Promise(resolve=>requestAnimationFrame(resolve))
      if(first===el.firstElementChild)continue
      first=el.firstElementChild
      positions.push(el.scrollTop)
    }
    return positions
  },offset)
  expect(samples[0]).toBeGreaterThan(0)
  expect(samples).toEqual(Array(6).fill(samples[0]))
}

for(const locale of ['pl-PL','en-US']){
  test('live insights and profiles keep the reading position through refreshes in '+locale,async({page})=>{
    const server=makeServer({close(){}})
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    try{
      const world=createWorld({count:6,seed:77,discovery:true})
      startDemo(world)
      // Let the clock and live numbers advance without adding new sections.
      world.beasts=[]
      for(const a of world.agents){
        a.ready=false
        a.until=1000
        a.stats.counts.shock=5
      }
      await page.addInitScript(({saved,lang})=>{
        localStorage.setItem('hearthvale.v1',saved)
        localStorage.setItem('hearthvale.language',lang)
      },{saved:JSON.stringify({world,paused:true}),lang:locale.slice(0,2)})
      await page.setViewportSize({width:1250,height:840})
      await page.goto('http://127.0.0.1:'+server.address().port)
      await page.locator('#insights').click()
      await page.evaluate(()=>document.fonts.ready)
      const pane=page.locator('#content')
      await expect(pane.locator('h3').first()).toHaveText(locale==='pl-PL'?'Ludność':'Population')
      await page.locator('[data-speed="10"]').click()
      await readingPosition(pane,600)
      await readingPosition(pane,-12)
      const shocks=pane.locator('.section').first().locator('.data > b').last()
      await expect(shocks).toHaveText('30')
      expect(await shocks.evaluate(el=>el.getClientRects().length===1 && el.getBoundingClientRect().height<=parseFloat(getComputedStyle(el).fontSize)*1.6)).toBe(true)
      await page.locator('#villagers').click()
      await page.locator('.person').first().click()
      await expect(pane.locator('#follow')).toBeVisible()
      await readingPosition(pane,800)
      await readingPosition(pane,-12)
      await page.locator('#insights').click()
      expect(await pane.evaluate(el=>el.scrollTop)).toBe(0)
    }finally{
      server.closeAllConnections()
      server.close()
    }
  })
}
