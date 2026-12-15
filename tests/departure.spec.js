import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'

async function open(page,count,decide){
  const server=makeServer({async status(){
    return {available:true,signedIn:true,models:['fixture'],model:'fixture'}
  },decide,close(){}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const world=createWorld({count,seed:71,discovery:true})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(saved=>{
    if(!localStorage.getItem('hearthvale.v1'))localStorage.setItem('hearthvale.v1',saved)
  },JSON.stringify({world,paused:true}))
  await page.goto('http://127.0.0.1:'+server.address().port)
  await expect(page.locator('.person')).toHaveCount(count)
  return async()=>{
    server.closeAllConnections()
    await new Promise(resolve=>server.close(resolve))
    expect(errors).toEqual([])
  }
}
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')).world)

test('removal needs explicit confirmation, survives reload and handles a gap before the first active ID',async({page},info)=>{
  const close=await open(page,2)
  try{
    await page.locator('#languageToggle').click()
    await page.locator('.person').first().click()
    const remove=page.locator('#removeVillager')
    await expect(remove).toHaveAttribute('aria-label','Usuń mieszkańca')
    await remove.click()
    await expect(page.locator('#dialog h2')).toHaveText('Usuń mieszkańca')
    await expect(page.locator('#removeDialog')).toContainText('Rowan')
    await page.screenshot({path:info.outputPath('confirm.png')})
    await page.locator('#cancelRemoval').click()
    await expect(page.locator('.hero h2')).toHaveText('Rowan')
    await remove.click()
    await page.locator('#confirmRemoval').click()
    await expect(page.locator('.person')).toHaveCount(1)
    await expect(page.locator('.person')).toHaveText(/Pip/)
    await expect(page.locator('#villagers span')).toHaveText('1')
    await page.reload()
    await expect(page.locator('.person')).toHaveCount(1)
    await expect(page.locator('.person')).toHaveAttribute('data-person','1')
    await page.locator('#stock').click()
    await page.locator('#inspectLearning').click()
    await expect(page.locator('#learningPerson')).toHaveValue('1')
    await page.locator('#close').click()
    await page.locator('#villagers').click()
    await page.locator('.person').click()
    await page.setViewportSize({width:320,height:710})
    await expect(remove).toBeInViewport()
    await remove.click()
    await expect(page.locator('#confirmRemoval')).toBeInViewport()
    await page.locator('#confirmRemoval').click()
    await expect(page.locator('.person')).toHaveCount(0)
    await expect(page.locator('#content')).toContainText('Wioska jest pusta')
    await page.locator('#add').click()
    await expect(page.locator('.person')).toHaveAttribute('data-person','2')
    await expect(page.locator('.person')).toContainText('Fern')
    await page.reload()
    await expect(page.locator('.person')).toHaveCount(1)
    expect((await saved(page)).departedIds).toEqual([0,1])
  }finally{await close()}
})

test('a late reply cannot act for a removed villager or pause their neighbour',async({page})=>{
  const first=Promise.withResolvers(),second=Promise.withResolvers(),calls=[]
  const close=await open(page,2,async({prompt})=>{
    const state=JSON.parse(prompt.split('\nWorld data\n')[1])
    calls.push(state.id)
    await (state.id===0?first:second).promise
    return {action:{action:'say',text:'Turn by '+state.name},usage:{totalTokens:24}}
  })
  try{
    await page.locator('#codex').click()
    await page.locator('#limit').fill('2')
    await page.locator('#start').click()
    await expect.poll(()=>calls.length).toBe(2)
    await page.locator('.person[data-person="0"]').click()
    await page.locator('#removeVillager').click()
    await page.locator('#confirmRemoval').click()
    await expect(page.locator('.person')).toHaveCount(1)
    first.resolve()
    await expect.poll(async()=>(await saved(page)).tokens).toBe(24)
    second.resolve()
    await expect(page.locator('#toast')).toContainText('1 action · 48 tokens',{timeout:15000})
    const state=await saved(page)
    expect(state.agents[0].departed).toBe(true)
    expect(state.events.filter(e=>e.type==='say').map(e=>e.agentId)).toEqual([1])
    expect(state.usage.total.applied).toBe(1)
    expect(state.usage.total.tokens).toBe(48)
  }finally{first.resolve();second.resolve();await close()}
})

test('unavailable browser storage leaves the live villager intact and allows a retry',async({page})=>{
  const close=await open(page,1)
  try{
    await page.locator('.person').click()
    await page.locator('#removeVillager').click()
    await page.evaluate(()=>{
      window.originalWrite=Storage.prototype.setItem
      Storage.prototype.setItem=()=>{throw new Error('test quota')}
    })
    await page.locator('#confirmRemoval').click()
    await expect(page.locator('#removalError')).toBeVisible()
    await page.evaluate(()=>{Storage.prototype.setItem=window.originalWrite})
    await page.locator('#cancelRemoval').click()
    await expect(page.locator('.hero h2')).toHaveText('Rowan')
    await page.locator('#removeVillager').click()
    await page.locator('#confirmRemoval').click()
    await expect(page.locator('.person')).toHaveCount(0)
    expect((await saved(page)).departedIds).toEqual([0])
  }finally{await close()}
})
