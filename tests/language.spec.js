import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {createWorld,decide,observerLaw,setConsequences,reviewPrinciple} from '../public/sim.js'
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
  await expect(page).toHaveTitle('MINDSETtlers · AI village simulation')
  await expect(page.locator('header h1')).toHaveText('MINDSETtlers')
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href',/^data:image\/png;base64,/)
  await button.click()
  await expect(page.locator('html')).toHaveAttribute('lang','pl')
  await expect(page).toHaveTitle('MINDSETtlers · Symulacja wioski AI')
  await expect(page.locator('header h1')).toHaveText('MINDSETtlers')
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
  await expect(page).toHaveTitle('MINDSETtlers · AI village simulation')
  const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')).world)
  expect(after.time).toBe(w.time)
  expect(after.seed).toBe(w.seed)
  expect(after.library.posts).toEqual(w.library.posts)
  expect(after.constitution.active).toEqual(w.constitution.active)
})

test('saved demo principles follow the viewer language across ballots, editing and outcomes',async({page},info)=>{
  const world=createWorld({count:3,seed:42})
  const en='Reward sharing knowledge',pl='Nagroda za dzielenie się wiedzą'
  expect(decide(world,0,{action:'propose',target:'charter',name:en,item:'share',
    text:'My contacts (4 × sharing knowledge) average +13.3/100 in trust.'})).toBe(true)
  expect(decide(world,1,{action:'vote',target:'p1',want:'yes',text:'I risk a penalty.'})).toBe(true)
  const terms={penalty:{timing:'each',suffering:10},reward:{timing:'each',pleasure:5}}
  setConsequences(world,'p1',terms)
  reviewPrinciple(world,'p1',0,'obey','Słusznie.')
  // Keep the observer's own words, even if they look exactly like a template.
  observerLaw(world,{kind:'charter',mode:'divine',text:'Reward giving',consequences:terms})
  reviewPrinciple(world,'p3',1,'obey','Library')
  expect(decide(world,2,{action:'repeal',target:'p1',text:'I risk a penalty.'})).toBe(true)
  await page.addInitScript(saved=>{
    if(!localStorage.getItem('hearthvale.v1')){
      localStorage.setItem('hearthvale.v1',saved)
      localStorage.setItem('hearthvale.language','pl')
    }
  },JSON.stringify({world,paused:true}))
  await page.goto(base)
  const open=()=>page.locator('#constitution').click()
  const close=()=>page.locator('#close').click()
  const heading=id=>page.locator('#lawList [data-id='+id+'] h3')
  const tab=key=>page.locator('[data-assembly='+key+']').click()
  await open()
  await expect(heading('p1')).toHaveText(pl)
  await expect(heading('p3')).toHaveText('Reward giving')
  await expect(page.locator('[data-id=p1] .law-reason')).toContainText('średnie zaufanie +13,3/100')
  await page.locator('#dialog').screenshot({path:info.outputPath('constitution-pl.png')})
  await page.locator('[data-review=p1]').click()
  await expect(page.locator('#reviewPrinciple h3')).toHaveText(pl)
  await page.locator('#reviewCancel').click()
  await page.locator('[data-consequences=p1]').click()
  await expect(page.locator('#lawEditor strong').first()).toContainText(pl)
  await close()
  await open()
  await tab('pending')
  await expect(heading('p4')).toContainText(pl)
  await tab('history')
  await expect(heading('p2')).toContainText(pl)
  await expect(heading('p1')).toHaveText(pl)
  await tab('violations')
  await expect(page.locator('#lawList')).toContainText(pl)
  await expect(page.locator('#lawList')).toContainText('Reward giving')
  await close()
  await page.locator('#languageToggle').click()
  await open()
  await expect(heading('p1')).toHaveText(en)
  await close()
  await page.locator('#languageToggle').click()
  await page.reload()
  await open()
  await expect(heading('p1')).toHaveText(pl)
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')).world)
  expect(saved.constitution).toEqual(world.constitution)
})

test('Polish browsers start in Polish and the narrow layout keeps map controls separate',async({browser})=>{
  const page=await browser.newPage({locale:'pl-PL',viewport:{width:320,height:740}})
  try{
    await page.goto(base)
    await expect(page.locator('#settings')).toHaveAccessibleName('Ustawienia świata')
    await expect(page.locator('#languageToggle')).toHaveText('EN')
    await expect(page.locator('#usage')).toContainText('tokenów')
    await expect(page.locator('header h1')).toHaveAccessibleName('MINDSETtlers')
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
