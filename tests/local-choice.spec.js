import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld,step} from '../public/sim.js'
import {startDemo} from '../public/control.js'

const factors=['base','memory','future','social','terms','draw']
const world=createWorld({count:3,seed:77,discovery:true})
startDemo(world)
step(world,150)
let server,base
test.beforeAll(async()=>{
  server=makeServer({close(){}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
})
test.afterAll(async()=>{
  server.closeAllConnections()
  await new Promise(resolve=>server.close(resolve))
})

for(const lang of ['en','pl']){
  const pl=lang==='pl'
  test('paused local decisions show real alternatives and stay private in '+lang,async({page},info)=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.route('**/api/**',route=>{
      errors.push(route.request().url())
      return route.abort()
    })
    await page.setViewportSize(pl?{width:360,height:800}:{width:1400,height:940})
    await page.addInitScript(({lang,save})=>{
      localStorage.setItem('hearthvale.language',lang)
      localStorage.setItem('hearthvale.v1',save)
    },{lang,save:JSON.stringify({world,paused:true})})
    await page.goto(base)
    await expect(page.locator('#pause')).toHaveAccessibleName(pl?'Wznów':'Resume')
    const time=await page.locator('#time').innerText()
    if(pl)await page.locator('#mobilePanel').click()
    await page.locator('.person').first().click()
    await page.locator('#inspectLearning').click()
    const review=page.locator('.choiceReview')
    await expect(review.locator('h3')).toHaveText(pl?'Decyzja w demie':'Local choice')
    await expect(page.locator('.attentionNote')).toContainText(pl?'Demo nie zużywa tokenów AI':'No AI tokens are used')
    const entries=review.locator('details:not(.choiceHelp)')
    const score=n=>n.toLocaleString(lang,{maximumFractionDigits:2,signDisplay:'exceptZero'})
    const labels=pl?['Ocena wstępna','Własne doświadczenie','Dalsze skutki','Obserwacje i relacje','Ograniczenia','Losowanie']:
      ['Starting score','Own experience','Later effects','Examples and reports','Constraints','Exploration draw']
    const check=async i=>{
      const {count,ranked}=world.agents[i].learning.localChoice
      await expect(review.locator(':scope > .row > b')).toHaveText(String(count))
      await expect(entries.locator('summary b')).toHaveText(ranked.map(c=>score(c.score)))
      await expect(entries.first()).toHaveJSProperty('open',true)
      await expect(entries.first().locator('.choiceValues span')).toHaveText(labels)
      await expect(entries.first().locator('.choiceValues strong')).toHaveText(factors.map(k=>score(ranked[0][k])))
      await expect(entries.first().locator('small')).toHaveText((pl?'Podobne próby':'Similar trials')+' · '+ranked[0].n)
    }
    await check(0)
    if(Object.keys(world.agents[0].learning.localChoice.without).length)
      await expect(review.locator('aside')).toContainText(pl?'Te same możliwości i losowanie':'Same options and draw')
    await review.evaluate(el=>el.scrollIntoView({block:'center'}))
    await page.screenshot({path:info.outputPath('choice-'+lang+'.png')})
    await expect(entries.nth(1)).toHaveJSProperty('open',false)
    await entries.nth(1).locator('summary').click()
    await expect(entries.nth(1).locator('.choiceValues strong')).toHaveText(
      factors.map(k=>score(world.agents[0].learning.localChoice.ranked[1][k])))
    await review.locator('.choiceHelp summary').click()
    await expect(review.locator('.choiceHelp small').last()).toContainText(pl?'Wartości są zaokrąglone':'Values are rounded')
    expect(await page.locator('dialog').evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0)
    await page.locator('#learningPerson').selectOption('2')
    await check(2)
    await page.locator('[data-learn="2"]').click()
    await expect(review).toHaveCount(0)
    await expect(page.locator('#learningInput')).toBeVisible()
    await expect(page.locator('#learningInput')).not.toContainText('localChoice')
    await page.locator('[data-learn="0"]').click()
    await check(2)
    await page.locator('#close').click()
    await expect(page.locator('#time')).toHaveText(time)
    expect(errors).toEqual([])
  })
}

test('a saved demo comparison stays hidden after control changes to Codex',async({page})=>{
  const requests=[]
  await page.route('**/api/**',route=>{
    requests.push(route.request().url())
    return route.abort()
  })
  expect(world.agents[0].learning.localChoice.ranked.length).toBeGreaterThan(1)
  await page.addInitScript(saved=>localStorage.setItem('hearthvale.v1',saved),
    JSON.stringify({world:{...world,decisionMode:'codex'},paused:true}))
  await page.goto(base)
  await page.locator('.person').first().click()
  await page.locator('#inspectLearning').click()
  await expect(page.locator('#learningDetail .attentionNote')).toContainText('Codex chooses the actions')
  await expect(page.locator('.choiceReview')).toHaveCount(0)
  expect(requests).toEqual([])
})
