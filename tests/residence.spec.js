import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {HOME_PLEASURE} from '../public/residence.js'

let server,base
test.beforeAll(async()=>{
  server=makeServer({async status(){return {available:false}},close(){}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
})
test.afterAll(async()=>{
  server.closeAllConnections()
  await new Promise(resolve=>server.close(resolve))
})

const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')).world)
const choose=async(card,id)=>{
  await card.locator('select[data-villager]').selectOption(String(id))
  await card.locator('button[data-assign]').click()
}

test.beforeEach(async({page})=>{
  const world=createWorld({count:4,seed:71})
  world.time=50
  world.agents[1].health=60
  world.houses=[
    {id:'h1',x:444,y:386,builder:0,began:1,completed:19,contributors:{0:18},progress:18,complete:true},
    {id:'h2',x:493,y:738,builder:2,began:26,contributors:{2:6},progress:6,complete:false}
  ]
  // Seed the first page only. A reload must use the world's actual save.
  await page.addInitScript(saved=>{
    if(sessionStorage.getItem('seeded'))return
    sessionStorage.setItem('seeded','1')
    localStorage.setItem('hearthvale.v1',saved)
  },JSON.stringify({world,paused:true}))
  await page.setViewportSize({width:1440,height:940})
  await page.goto(base)
  await expect(page.locator('.person')).toHaveCount(4)
})

test('a home can be assigned from a profile, filled, transferred and released across reloads',async({page},info)=>{
  const first=page.locator('[data-site=s1]'),second=page.locator('[data-site=h1]')
  const profile=page.locator('#manageHome'),pleasure=page.locator('#feelings .stat b').first()
  await page.locator('.person[data-person="1"]').click()
  await expect(profile).toContainText('No home')
  const initial=Number(await pleasure.innerText())
  await profile.click()
  await expect(page.locator('[data-site=h2] [data-assign]')).toHaveCount(0)
  await expect(first.locator('select[data-villager]')).toHaveValue('1')
  await first.locator('button[data-assign]').click()
  await expect(first.locator('[data-resident="1"]')).toContainText('Pip')
  await expect(first.locator('.residents')).toContainText('1/3 residents')
  await expect(first.locator('.occupancy')).toContainText('0/3 occupied')
  await page.locator('#close').click()
  await expect(profile).toContainText('First cottage')
  await expect(pleasure).toHaveText(String(initial+HOME_PLEASURE))
  await expect(page.locator('#feelings .reasons')).toContainText('Having a home')

  await page.locator('#insights').click()
  await page.locator('#inspectHomes').click()
  await choose(first,0)
  await choose(first,2)
  await expect(first.locator('.residents')).toContainText('3/3 residents')
  await expect(first.locator('button[data-assign]')).toBeDisabled()
  await expect(first.locator('[data-resident]')).toHaveCount(3)
  await first.scrollIntoViewIfNeeded()
  await page.screenshot({path:info.outputPath('residents.png'),animations:'disabled'})
  await choose(second,1)
  await expect(first.locator('.residents')).toContainText('2/3 residents')
  await expect(first.locator('[data-resident="1"]')).toHaveCount(0)
  await expect(second.locator('[data-resident="1"]')).toContainText('Pip')
  await choose(first,3)
  const world=await saved(page)
  expect(world.agents.map(a=>a.homeId)).toEqual(['s1','h1','s1','s1'])
  expect(world.time).toBe(50)

  await page.reload()
  await page.locator('.person[data-person="1"]').click()
  await expect(profile).toContainText('House h1')
  await expect(pleasure).toHaveText(String(initial+HOME_PLEASURE))
  await profile.click()
  await page.setViewportSize({width:320,height:820})
  await second.locator('[data-release="1"]').scrollIntoViewIfNeeded()
  for(const selector of ['dialog','#housing','[data-site=h1] .residents','[data-site=s1] .residents']){
    expect(await page.locator(selector).evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0)
  }
  await page.screenshot({path:info.outputPath('residents-phone.png'),animations:'disabled'})
  await second.locator('[data-release="1"]').click()
  await expect(second.locator('[data-resident]')).toHaveCount(0)
  expect((await saved(page)).agents[1].homeId).toBeUndefined()
  await page.setViewportSize({width:1440,height:940})
  await page.locator('#close').click()
  await expect(profile).toContainText('No home')
  await expect(pleasure).toHaveText(String(initial))
})

test('a failed housing save leaves the previous home intact and allows a retry',async({page})=>{
  const first=page.locator('[data-site=s1]'),second=page.locator('[data-site=h1]')
  await page.locator('#insights').click()
  await page.locator('#inspectHomes').click()
  await choose(first,0)
  const before=await saved(page)
  expect(before.agents[0].homeId).toBe('s1')
  await page.evaluate(()=>{
    const write=Storage.prototype.setItem
    window.restoreWrites=()=>{Storage.prototype.setItem=write}
    Storage.prototype.setItem=()=>{throw new DOMException('Storage full','QuotaExceededError')}
  })
  await choose(second,0)
  await page.evaluate(()=>window.restoreWrites())
  await expect(first.locator('[data-resident="0"]')).toContainText('Rowan')
  await expect(second.locator('[data-resident]')).toHaveCount(0)
  await page.locator('#close').click()
  await page.locator('#inspectHomes').click()
  await expect(first.locator('[data-resident="0"]')).toContainText('Rowan')
  await choose(second,0)
  const after=await saved(page)
  expect(after.agents[0].homeId).toBe('h1')
  expect(after.agents[0].homeVersion).toBe(before.agents[0].homeVersion+1)
  expect(after.events.slice(1)).toEqual(before.events)
  expect(after.agents[0].memory.slice(1)).toEqual(before.agents[0].memory)
})
