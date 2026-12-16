import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {startDemo} from '../public/control.js'

test('the transport slot swaps one ride, persists the choice and opens observer-only recipes',async({page})=>{
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const server=makeServer({async status(){return {available:false,signedIn:false}},close(){}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const world=createWorld({count:2,seed:77,discovery:true})
    startDemo(world)
    Object.assign(world.agents[0],{inventory:{bicycle:1,wood:4},belongings:[],sledRemaining:2222,action:'Observing'})
    world.agents[1].inventory={}
    await page.addInitScript(saved=>{
      if(!localStorage.getItem('hearthvale.v1')){
        localStorage.setItem('hearthvale.v1',saved)
        localStorage.setItem('hearthvale.language','pl')
      }
    },JSON.stringify({world,paused:true,options:{avatarStyle:'pixel'}}))
    await page.setViewportSize({width:1366,height:840})
    await page.goto('http://127.0.0.1:'+server.address().port)
    const people=page.locator('.person')
    const slot=page.locator('#transportSlot'),pack=page.locator('#packSlots')
    const choice=id=>page.locator('#transportPicker [data-vehicle-choice="'+id+'"]')
    await people.first().click()
    await expect(slot).toHaveAttribute('data-vehicle','bicycle')
    await expect(slot).toContainText('Rower')
    await expect(slot).toContainText('50%')
    await expect(slot).toContainText('65%')
    await expect(pack).toContainText('5 / 6')
    await expect(pack.locator('[data-item=sled]')).toHaveCount(1)
    await expect(pack.locator('[data-item=bicycle]')).toHaveCount(0)
    await slot.click()
    await expect(choice('auto')).toHaveAttribute('aria-pressed','true')
    await expect(page.locator('[data-vehicle-recipe=bicycle]')).toContainText('Wózek + Ruda')
    await choice('sled').click()
    await expect(slot).toContainText('Sanie')
    await expect(slot).toContainText('2222 px')
    await expect(pack.locator('[data-item=bicycle]')).toHaveCount(1)
    await expect(pack.locator('[data-item=sled]')).toHaveCount(0)
    await page.reload()
    await people.first().click()
    await expect(slot).toHaveAttribute('data-vehicle','sled')
    await page.locator('#languageToggle').click()
    await expect(slot).toContainText('Sled')
    await slot.click()
    await expect(choice('sled')).toHaveAttribute('aria-pressed','true')
    await choice('auto').click()
    await expect(slot).toHaveAttribute('data-vehicle','bicycle')
    await page.locator('#back').click()
    await people.nth(1).click()
    await expect(slot).toContainText('On foot')
    await slot.click()
    await expect(choice('bicycle')).toHaveCount(0)
    await page.locator('[data-vehicle-recipe=bicycle]').click()
    const detail=page.locator('#techDetail')
    await expect(detail.locator('h3')).toHaveText('Bicycle')
    for(const text of ['50%','65%','Cart','Ore'])await expect(detail).toContainText(text)
    await page.locator('#close').click()
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')).world.agents)
    expect(saved[0].inventory).toEqual({bicycle:1,wood:4})
    expect(saved[0].preferredVehicle).toBeUndefined()
    expect(saved[1].recipes).toEqual(world.agents[1].recipes)
    expect(errors).toEqual([])
  }finally{server.closeAllConnections();server.close()}
})
