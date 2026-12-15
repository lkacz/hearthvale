import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'

test('adding a villager during a run keeps them paused until selected, including after reload',async({page})=>{
  const calls=[],errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const first=Promise.withResolvers()
  const server=makeServer({
    async status(){return {available:true,signedIn:true,models:['fixture'],model:'fixture'}},
    async decide({prompt}){
      calls.push(JSON.parse(prompt.split('\nWorld data\n')[1]))
      if(calls.length===1)await first.promise
      return {action:{action:'rest'},usage:{totalTokens:12}}
    },
    close(){}
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const world=createWorld({count:1,seed:71})
    world.time=750
    await page.addInitScript(saved=>{
      if(!localStorage.getItem('hearthvale.v1'))localStorage.setItem('hearthvale.v1',saved)
    },JSON.stringify({world,paused:true}))
    await page.goto('http://127.0.0.1:'+server.address().port)
    await expect(page.locator('.person')).toHaveCount(1)
    await page.locator('#codex').click()
    await page.locator('#limit').fill('1')
    await page.locator('#start').click()
    await expect.poll(()=>calls.length).toBe(1)
    await page.locator('[data-speed="10"]').click()
    await page.locator('#add').click()
    const newcomer=page.locator('.person[data-person="1"]')
    await expect(newcomer).toContainText('Awaiting first run')
    await expect(newcomer.locator('.numeric')).toHaveText('100')
    first.resolve()
    await expect(page.locator('#toast')).toContainText('1 action · 12 tokens')
    await page.reload()
    expect(calls.map(s=>s.id)).toEqual([0])
    await expect(newcomer).toContainText('Awaiting first run')
    await page.locator('#languageToggle').click()
    await expect(newcomer).toContainText('Czeka na pierwszą sesję')
    await newcomer.click()
    await expect(page.locator('#content')).toContainText('Zdrowie i energia pozostają bez zmian')
    await page.locator('#languageToggle').click()
    await page.locator('#codex').click()
    await page.locator('#limit').fill('1')
    await page.locator('.grid input[value="0"]').uncheck()
    await page.locator('#start').click()
    await page.locator('[data-speed="10"]').click()
    await expect(page.locator('#toast')).toContainText('1 action · 12 tokens')
    expect(calls.map(s=>s.id)).toEqual([0,1])
    expect(calls[1].energy).toBe(100)
    expect(calls[1].learning.trials).toBe(0)
    expect(errors).toEqual([])
  }finally{
    first.resolve()
    server.closeAllConnections()
    await new Promise(resolve=>server.close(resolve))
  }
})
