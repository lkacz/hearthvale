import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'

// Keep the real browser storage and decision transport. A local stand-in
// records the next prompt without accessing an account.
const observations=[]
let server,base
test.beforeAll(async()=>{
  server=makeServer({
    async status(){return {available:true,signedIn:true,model:'low-cost',models:['low-cost']}},
    async decide({prompt}){
      observations.push(JSON.parse(prompt.split('\nWorld data\n')[1]))
      return {action:{action:'rest'},usage:{totalTokens:12}}
    },
    close(){}
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
})
test.afterAll(async()=>{
  server.closeAllConnections()
  await new Promise(resolve=>server.close(resolve))
})
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')).world)

test('a saved profile edit outlasts reload, changes the next prompt and can be restored in Insights',async({page})=>{
  const world=createWorld({discovery:false,count:2,seed:71})
  const [a,b]=world.agents
  a.traits.neuroticism=90
  a.health=65
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(saved=>{
    if(!localStorage.getItem('hearthvale.v1'))localStorage.setItem('hearthvale.v1',saved)
  },JSON.stringify({world,paused:true}))
  await page.setViewportSize({width:1440,height:940})
  await page.goto(base)
  await page.locator('.person').first().click()
  await page.locator('#inspectTraits').click()
  const n=page.locator('input[data-trait=neuroticism]')
  const apply=page.locator('#traitApply'),original=page.locator('#traitOriginal')
  await expect(apply).toBeDisabled()
  await expect(original).toBeDisabled()
  await n.fill('0')
  const caution=await page.locator('[data-priority=caution] .preview').textContent()
  const suffering=await page.locator('[data-feeling=suffering] .preview').textContent()
  await expect(page.locator('#personality')).toHaveAttribute('data-preview','true')
  expect((await saved(page)).agents[0].traits).toEqual(a.traits)
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:844})
    for(const selector of ['dialog','#personality','.trait-actions']){
      expect(await page.locator(selector).evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0)
    }
  }
  await apply.click()
  await expect(page.locator('#traitStatus')).toContainText('saved')
  await expect(page.locator('[data-priority=caution] .actual')).toHaveText(caution)
  await expect(page.locator('[data-feeling=suffering] .actual')).toHaveText(suffering)
  await expect(original).toBeEnabled()
  await expect(apply).toBeDisabled()
  const after=await saved(page)
  expect(after.agents[0].traits).toEqual({...a.traits,neuroticism:0})
  expect(after.agents[0].originalTraits).toEqual(a.traits)
  expect(after.agents[1].traits).toEqual(b.traits)
  expect(after.time).toBe(world.time)
  expect(observations).toHaveLength(0)

  await original.click()
  await expect(n).toHaveValue('90')
  await page.locator('#traitReset').click()
  await expect(n).toHaveValue('0')
  await n.fill('61')
  await page.locator('#traitPerson').selectOption('1')
  await expect(n).toHaveValue(String(b.traits.neuroticism))
  await expect(apply).toBeDisabled()
  await n.fill('15')
  await page.locator('#close').click()
  await page.reload()
  await expect(page.locator('.person')).toHaveCount(2)
  await page.locator('#codex').click()
  await page.locator('#limit').fill('1')
  await page.locator('#start').click()
  await expect(page.locator('#toast')).toContainText('1 action')
  expect(observations).toHaveLength(1)
  expect(observations[0].currentTraits).toEqual(after.agents[0].traits)
  expect(observations[0].temperament.priorities.caution).toBe(Number(caution))
  expect(observations[0].feelings.suffering).toBe(Number(suffering))

  await page.locator('#insights').click()
  await page.locator('#inspectTraits').click()
  await expect(n).toHaveValue('0')
  await original.click()
  await expect(n).toHaveValue('90')
  await apply.click()
  await expect(page.locator('#traitStatus')).toContainText('original scores restored')
  const restored=await saved(page)
  expect(restored.agents[0].traits).toEqual(a.traits)
  expect(restored.agents[0].originalTraits).toBeUndefined()
  expect(restored.agents[1].traits).toEqual(b.traits)
  expect(observations).toHaveLength(1)
  expect(errors).toEqual([])
})
