import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld,observerLaw} from '../public/sim.js'
import {publishBook} from '../public/archive.js'

let server,base,respond
const errors=[]
test.beforeAll(async()=>{
  server=makeServer({
    async status(){return {available:true,signedIn:true,models:['example'],model:'example'}},
    decide:request=>respond(request),close(){}
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
})
test.afterAll(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r))})
test.beforeEach(({page})=>{
  errors.length=0
  page.on('pageerror',e=>errors.push(e.message))
  respond=()=>{throw Error('Unexpected model request')}
})
test.afterEach(()=>expect(errors).toEqual([]))

test('the language switch is immediate, reversible and independent of the save',async({page})=>{
  const w=createWorld({count:3,seed:72})
  publishBook(w,'Energy','World settings')
  observerLaw(w,{kind:'charter',mode:'divine',text:'All villagers',reason:'Library'})
  const saved=JSON.stringify({world:w,paused:true})
  await page.addInitScript(saved=>{
    if(!localStorage.getItem('hearthvale.v1'))localStorage.setItem('hearthvale.v1',saved)
  },saved)
  await page.goto(base)
  const button=page.locator('#languageToggle')
  await expect(page.locator('html')).toHaveAttribute('lang','en')
  await expect(page).toHaveTitle('Mindsettlers · AI village simulation')
  await expect(page.locator('header h1')).toHaveText('Mindsettlers')
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href',/^data:image\/png;base64,/)
  await button.click()
  await expect(page.locator('html')).toHaveAttribute('lang','pl')
  await expect(page).toHaveTitle('Mindsettlers · Symulacja wioski AI')
  await expect(page.locator('header h1')).toHaveText('Mindsettlers')
  await expect(page.locator('#region')).toHaveText('Hearthvale')
  await expect(page.locator('#day')).toHaveText('Dzień 1')
  await expect(page.locator('#stock span').first()).toHaveAttribute('title','Pozostałe jedzenie')
  await expect(page.locator('#pause')).toHaveAccessibleName('Wznów')
  await expect(page.locator('#library')).toHaveAccessibleName('Biblioteka')
  await page.locator('#library').click()
  await expect(page.locator('#librarySearch')).toHaveAttribute('placeholder',/Szukaj/)
  await expect(page.locator('.book-card summary b')).toHaveText('Energy')
  await page.locator('.book-card summary').click()
  await expect(page.locator('.book-card p')).toHaveText('World settings')
  await page.locator('#close').click()
  await page.locator('#constitution').click()
  await expect(page.locator('h2')).toHaveText('Konstytucja')
  await expect(page.locator('[data-id="p1"] h3')).toHaveText('All villagers')
  await expect(page.locator('[data-id="p1"] .law-reason')).toHaveText('“Library”')
  await expect(page.locator('.law-terms')).toContainText('cierpienia')
  await page.locator('#close').click()
  await page.locator('.person').first().click()
  await expect(page.locator('#content')).toContainText('Osobowość')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang','pl')
  await page.locator('#settings').click()
  await expect(page.locator('#language')).toHaveValue('pl')
  await page.locator('#guide').click()
  await expect(page.locator('#dialog')).toContainText('Mieszkańcy najbardziej boją się śmierci')
  await page.locator('#return').click()
  await page.locator('#language').selectOption('en')
  await expect(page.locator('h2')).toHaveText('World settings')
  await expect(page.locator('#guide')).toHaveText('World rules')
  await page.locator('#close').click()
  await expect(page.locator('#day')).toHaveText('Day 1')
  await expect(page.locator('#pause')).toHaveAccessibleName('Resume')
  await expect(page.locator('.person')).toHaveCount(3)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang','en')
  await expect(page).toHaveTitle('Mindsettlers · AI village simulation')
  const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')).world)
  expect(after.time).toBe(w.time)
  expect(after.seed).toBe(w.seed)
  expect(after.library.posts).toEqual(w.library.posts)
  expect(after.constitution.active).toEqual(w.constitution.active)
})

test('Polish browsers start in Polish and the narrow layout keeps map controls separate',async({browser})=>{
  const page=await browser.newPage({locale:'pl-PL',viewport:{width:320,height:740}})
  try{
    await page.goto(base)
    await expect(page.locator('#settings')).toHaveAccessibleName('Ustawienia świata')
    await expect(page.locator('#languageToggle')).toHaveText('EN')
    await expect(page.locator('#usage')).toContainText('tokenów')
    await expect.poll(()=>page.evaluate(()=>{
      const pos=selector=>document.querySelector(selector).getBoundingClientRect()
      return pos('#usage').bottom<=pos('#atlas').top && pos('nav').right<=innerWidth &&
        pos('.brand').right<=pos('nav').left && pos('#clock').right<=pos('#speed').left
    })).toBe(true)
    await page.locator('#atlas').click()
    await expect(page.locator('#dialog')).toContainText('Atlas')
    await page.locator('#close').click()
    await page.locator('#settings').click()
    await page.locator('#language').selectOption('en')
    await page.reload()
    await expect(page.locator('#settings')).toHaveAccessibleName('World settings')
  }finally{await page.close()}
})

test('changing language during a turn preserves the session and requests Polish prose next time',async({page})=>{
  const gate=Promise.withResolvers()
  const prompts=[]
  const world=createWorld({count:1,seed:71})
  await page.addInitScript(w=>localStorage.setItem('hearthvale.v1',JSON.stringify({world:w,paused:true})),world)
  respond=async({prompt})=>{
    prompts.push(prompt)
    if(prompts.length===1)await gate.promise
    return {action:{action:'say',text:prompts.length===1?'Hello from the village.':'Widzę studnię.'},
      reflection:'A remembered line.',usage:{totalTokens:32}}
  }
  await page.goto(base)
  await page.locator('#codex').click()
  await page.locator('#limit').fill('2')
  await page.locator('#start').click()
  await expect.poll(()=>prompts.length).toBe(1)
  try{
    await page.locator('#languageToggle').click()
    await expect(page.locator('#day')).toHaveText('Dzień 1')
  }finally{gate.resolve()}
  await expect.poll(()=>prompts.length).toBe(2)
  await expect(page.locator('#toast')).toContainText('64 tokeny')
  expect(prompts[0]).not.toContain('in Polish')
  expect(prompts[1]).toContain('in Polish')
  expect(JSON.parse(prompts[1].split('\nWorld data\n')[1]).id).toBe(0)
  await expect(page.locator('#feed')).toContainText('Widzę studnię.')
  await expect(page.locator('#feed')).toContainText('Hello from the village.')
  await page.locator('#languageToggle').click()
  await expect(page.locator('#feed')).toContainText('Widzę studnię.')
  expect(prompts).toHaveLength(2)
})
