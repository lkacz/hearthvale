import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {startDemo} from '../public/control.js'
import {parameters} from '../public/parameters.js'

let server,base
const errors=[]
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')))
const section=(page,index)=>page.locator('[data-section="'+index+'"]')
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
test.beforeEach(async({page})=>{
  errors.length=0
  page.on('pageerror',error=>errors.push(error.message))
  page.on('request',req=>{if(req.url().includes('/api/'))errors.push(req.url())})
  const world=createWorld({count:5,seed:77,discovery:true})
  startDemo(world)
  await page.addInitScript(saved=>{
    if(!localStorage.getItem('hearthvale.v1'))localStorage.setItem('hearthvale.v1',saved)
  },JSON.stringify({world,paused:true}))
  await page.goto(base)
  await expect(page.locator('.person')).toHaveCount(5)
})
test.afterEach(()=>expect(errors).toEqual([]))

test('live sliders preserve the clock and speed, changing one coefficient at a time',async({page})=>{
  await page.locator('#tune').click()
  await expect(page.locator('#parameterTitle')).toHaveText('Parametry świata')
  await expect(page.locator('#travelExample')).toHaveText('3,9')
  await expect(page.locator('#healthExample')).toHaveText('25 s')
  await page.locator('#slider-travel').fill('0')
  await expect(page.locator('#travelExample')).toHaveText('0,7')
  expect((await saved(page)).world.parameters).toEqual({travel:0})
  await page.locator('#slider-drain').fill('0')
  await expect(page.locator('#travelExample')).toHaveText('0')
  const speed=page.locator('[data-speed="5"]')
  const time=page.locator('#time')
  const initial=await time.innerText()
  await speed.click()
  await section(page,1).click()
  await page.locator('#slider-exhaustion').fill('0')
  await expect(page.locator('#healthExample')).toHaveText('∞')
  await expect(time).not.toHaveText(initial)
  await expect(speed).toHaveClass(/active/)
  await expect(page.locator('#parameters')).toBeVisible()
  await page.locator('#pause').click()
  const snapshot=(await saved(page)).world
  expect(snapshot.time).toBeGreaterThan(0)
  expect(snapshot.parameters).toEqual({travel:0,drain:0,exhaustion:0})
  await page.locator('#parameterReset').click()
  delete snapshot.parameters
  expect((await saved(page)).world).toEqual(snapshot)
  await page.locator('#parameterReset').click()
  await expect(page.locator('#healthExample')).toHaveText('∞')
  await page.locator('#closeParameters').click()
  await expect(page.locator('#tune')).toHaveClass(/adjusted/)
  await page.reload()
  await expect(page.locator('.person')).toHaveCount(5)
  await page.keyboard.press('p')
  await expect(page.locator('#travelExample')).toHaveText('0')
  await expect(page.locator('#healthExample')).toHaveText('∞')
  await page.keyboard.press('Escape')
  await expect(page.locator('#parameters')).toBeHidden()
})

test('localized numbers, validation, row reset and clean new village',async({page})=>{
  await page.locator('#settings').click()
  await page.locator('#openParameters').click()
  await expect(page.locator('#modal')).toBeHidden()
  await section(page,1).click()
  const rate=page.locator('#value-exhaustion')
  await rate.fill('2,5')
  await rate.press('Enter')
  await expect(page.locator('#healthExample')).toHaveText('40 s')
  await rate.fill('13')
  await rate.press('Escape')
  await expect(rate).toHaveValue('2,5')
  await rate.fill('abc')
  await rate.press('Enter')
  await expect(rate).toHaveValue('2,5')
  await page.locator('#languageToggle').click()
  await expect(rate).toHaveValue('2.5')
  await expect(page.locator('#parameterTitle')).toHaveText('World parameters')
  await rate.fill('200')
  await rate.press('Enter')
  await expect(page.locator('#slider-exhaustion')).toHaveValue('20')
  await page.locator('[data-control="exhaustion"] .parameter-revert').click()
  await expect(rate).toHaveValue('4')
  expect((await saved(page)).world.parameters).toBeUndefined()
  await rate.fill('1.5')
  await section(page,2).click()
  await page.locator('#slider-wildlife').fill('200')
  expect((await saved(page)).world.parameters).toEqual({exhaustion:1.5,wildlife:200})
  await page.locator('#settings').click()
  await page.locator('#new').click()
  await page.locator('#create').click()
  await expect(page.locator('#tune')).not.toHaveClass(/adjusted/)
  expect((await saved(page)).world.parameters).toBeUndefined()
  await page.locator('#tune').click()
  await expect(page.locator('#healthExample')).toHaveText('25 s')
})

test('the complete set of controls fits a compact phone and a short landscape viewport',async({page})=>{
  await page.locator('#tune').click()
  for(const viewport of [{width:320,height:680},{width:740,height:360}]){
    await page.setViewportSize(viewport)
    const keys=[]
    for(let i=0;i<3;i++){
      await section(page,i).click()
      keys.push(...await page.locator('[data-control]').evaluateAll(rows=>rows.map(r=>r.dataset.control)))
      const list=page.locator('#parameterList')
      expect(await list.evaluate(el=>el.clientHeight>45 && el.scrollWidth<=el.clientWidth)).toBe(true)
      await list.locator('input[type=range]').last().press('ArrowRight')
      await expect(list.locator('input[type=range]').last()).toBeInViewport()
      await expect(page.locator('#parameterReset')).toBeInViewport()
    }
    expect(keys.sort()).toEqual(Object.keys(parameters).sort())
  }
})
