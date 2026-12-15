import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {FORMULAS,recipeTier,learnFormula} from '../public/exchange.js'
import {goods} from '../public/pl-economy.js'

test('the observer can navigate all recipe tiers without teaching the village',async({page},info)=>{
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const server=makeServer({async status(){return {available:false,signedIn:false}},close(){}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const world=createWorld({count:3,seed:137})
    const [a,b,c]=world.agents
    a.inventory={axe:1}
    a.sledRemaining=100
    b.inventory={wagon:1,balsam:1}
    c.inventory={balsam:1,pavilion:1}
    learnFormula(a,'chariot','discovered',0)
    for(const villager of [b,c])learnFormula(villager,'clinic','discovered',0)
    world.houses.push({id:'h1',x:b.x,y:b.y,complete:true,progress:18,builder:b.id,contributors:{1:18}})
    world.workshops={s1:{granary:{builder:a.id,time:0,uses:5,breadMade:3,irrigated:2}},h1:{pump:{builder:b.id,time:0,uses:0}}}
    await page.addInitScript(saved=>localStorage.setItem('hearthvale.v1',saved),JSON.stringify({world,paused:true}))
    await page.setViewportSize({width:1360,height:840})
    await page.goto('http://127.0.0.1:'+server.address().port)
    await page.locator('#stock').click()
    await expect(page.locator('[data-equipment=granary] b')).toHaveText('1')
    await expect(page.locator('[data-equipment=wagon] b')).toHaveText('1')
    await expect(page.locator('[data-equipment=pavilion] b')).toHaveText('1')
    await expect(page.locator('[data-site=s1]')).toContainText('Loaves baked 3')
    await expect(page.locator('#inspectRecipes')).toContainText('2 / '+Object.keys(FORMULAS).length)
    await page.locator('#inspectRecipes').click()
    const detail=page.locator('#techDetail')
    const tiers=page.locator('#techLevels [data-tier]')
    const levels=Math.max(...Object.keys(FORMULAS).map(recipeTier))
    await expect(tiers).toHaveCount(levels)
    for(let i=1;i<=levels;i++){
      await tiers.nth(i-1).click()
      const items=Object.keys(FORMULAS).filter(k=>recipeTier(k)===i)
      await expect(tiers.nth(i-1).locator('small')).toHaveText(String(items.length))
      await expect(page.locator('[data-tech]')).toHaveCount(items.length)
      for(const item of items){
        await page.locator('[data-tech="'+item+'"]').click()
        await expect(detail.locator('p')).not.toBeEmpty()
        await expect(detail).not.toContainText('undefined')
      }
    }
    await page.locator('[data-tech=caravan]').click()
    await detail.locator('[data-component=chariot]').click()
    await expect(detail.locator('h3')).toHaveText('Chariot')
    await expect(detail.locator('.tech-learners')).toContainText('Ready')
    await expect(page.locator('#techKnows')).toContainText('1 / 3')
    await page.screenshot({path:info.outputPath('chariot.png'),animations:'disabled'})
    await detail.locator('[data-component=sled]').click()
    await expect(detail).toContainText('3,000')
    await detail.locator('[data-upgrade=pavilion]').click()
    await expect(detail.locator('h3')).toHaveText('Pavilion')
    await expect(detail.locator('p')).toContainText('Walking costs 40% less')
    await expect(detail.locator('p')).toContainText('85 px')
    await expect(detail.locator('p')).toContainText('60% while resting')
    await detail.locator('[data-component=tent]').click()
    await detail.locator('[data-upgrade=pavilion]').click()
    await detail.locator('[data-component=sled]').click()
    await detail.locator('[data-upgrade=chariot]').click()
    await detail.locator('[data-upgrade=caravan]').click()
    await expect(detail.locator('h3')).toHaveText('Caravan')
    await page.locator('[data-tier="2"]').click()
    await page.locator('[data-tech=clinic]').click()
    await expect(detail).toContainText('upgrade in place')
    await expect(detail.locator('[data-person="1"]')).toContainText('Ready')
    await expect(detail.locator('[data-person="2"]')).not.toContainText('Ready')
    await detail.locator('[data-person="1"]').click()
    await expect(page.locator('[data-product=clinic]')).toContainText('Ready')
    await page.locator('#stock').click()
    await expect(page.locator('#inspectRecipes')).toContainText('2 / ')
    await page.locator('#languageToggle').click()
    await page.setViewportSize({width:320,height:740})
    await page.locator('[data-equipment=granary]').click()
    await expect(detail.locator('h3')).toHaveText('Spichlerz')
    await expect(detail).toContainText('3×')
    await expect(page.locator('#dialog h2')).toHaveText('Katalog receptur')
    await page.screenshot({path:info.outputPath('granary-pl-mobile.png'),animations:'disabled'})
    const fits=()=>page.locator('#modal').evaluate(el=>el.scrollWidth===el.clientWidth)
    expect(await fits()).toBe(true)
    await detail.locator('[data-component=bakery]').click()
    await expect(detail.locator('h3')).toHaveText('Piekarnia')
    await detail.locator('[data-component=basket]').click()
    await expect(detail.locator('h3')).toHaveText('Kosz')
    expect(await fits()).toBe(true)
    for(let i=1;i<=levels;i++){
      await tiers.nth(i-1).click()
      const names=await page.locator('[data-tech]').evaluateAll(rows=>rows.map(el=>[el.dataset.tech,el.querySelector('span').textContent]))
      for(const [key,name] of names)expect(name.toLowerCase()).toBe(goods[key])
      expect(await fits()).toBe(true)
    }
    await tiers.nth(recipeTier('pavilion')-1).click()
    await page.locator('[data-tech=pavilion]').click()
    await expect(detail.locator('h3')).toHaveText('Ruchomy obóz')
    await expect(detail.locator('p')).toContainText('85 px')
    expect(await fits()).toBe(true)
    await page.locator('#close').click()
    await page.locator('#hide').click()
    await page.locator('#settings').click()
    await page.locator('#guide').click()
    await page.locator('#economyGuide summary').click()
    await page.locator('#guideRecipes').click()
    await expect(page.locator('#techCatalog')).toBeVisible()
    expect(errors).toEqual([])
  }finally{
    server.closeAllConnections()
    await new Promise(r=>server.close(r))
  }
})
