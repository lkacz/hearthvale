import {test as base,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {makeServer} from '../server.js'
import {createWorld} from '../public/sim.js'
import {startDemo} from '../public/control.js'

const site='https://mindsettlers.lukaszkaczmarek.com'
const legacy='https://heartvale.lukaszkaczmarek.com'
const lookalike=site+'.example'
const marker='fixture-local-only'
const auth='https://auth.openai.com/fixture?state='+marker
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('hearthvale.v1')))

// Keep the real browser origins, CSP, local HTTP server and streaming decisions.
// Only the fixture server can receive a network request. Both the website and
// the fake sign-in page are fulfilled in memory, even inside popups.
const test=base.extend({
  village:async({page,context},use)=>{
    const calls=[],errors=[],api=[]
    const user={signedIn:true}
    const server=makeServer({
      async status(){
        return {available:true,signedIn:user.signedIn,model:'fixture',models:['fixture','gpt-6-luna'],
          plan:'plus',email:marker+'@example.com',token:marker}
      },
      async login(){return {url:auth}},
      async logout(){user.signedIn=false},
      async decide({prompt,model,signal}){
        const {id}=JSON.parse(prompt.split('\nWorld data\n')[1])
        calls.push({id,model,signal})
        if(user.wait)await user.wait.promise
        return {action:{action:'say',text:'Approved reply '+id},usage:{
          totalTokens:117,inputTokens:100,cachedInputTokens:20,outputTokens:17
        }}
      },
      close(){}
    })
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    const port=String(server.address().port),local='http://127.0.0.1:'+port
    const policy=(await readFile('public/_headers','utf8')).match(/Content-Security-Policy: (.+)/)[1]
    const hidden=(await readFile('public/.assetsignore','utf8')).split(/\s+/)
    const capture=p=>p.on('pageerror',error=>errors.push(error.message))
    capture(page)
    context.on('page',capture)
    await context.route('**/*',route=>{
      const request=route.request(),url=new URL(request.url())
      if(url.origin===local){
        if(url.pathname.startsWith('/api/')){
          api.push(url.pathname.slice(5))
          if(request.headers().origin!==local || request.method()!=='POST')errors.push('Unexpected API caller')
        }
        return route.continue()
      }
      if(url.href===auth && request.isNavigationRequest()){
        user.signedIn=true
        return route.fulfill({contentType:'text/html',body:'Mock sign-in complete'})
      }
      const path=['/','/pl'].includes(url.pathname)?'/index.html':url.pathname
      if([site,legacy,lookalike].includes(url.origin) && request.method()==='GET' &&
        /^\/(fonts\/)?[a-z0-9_-]+\.(js|css|html|woff2|png|webp)$/i.test(path) && !hidden.includes(path.slice(1)))
        return route.fulfill({path:'public'+path,headers:{'Content-Security-Policy':policy}})
      errors.push('Unexpected request '+url.href)
      return route.abort()
    })
    const world=createWorld({count:3,seed:71,discovery:true})
    startDemo(world)
    await page.addInitScript(initial=>{
      if(!localStorage.getItem('hearthvale.v1'))localStorage.setItem('hearthvale.v1',initial)
      window.inbox=[]
      window.addEventListener('message',event=>{
        window.inbox.push(event.data)
        for(const port of event.ports)port.addEventListener('message',msg=>window.inbox.push(msg.data))
      })
    },JSON.stringify({world,paused:true}))
    async function link(lang='en'){
      await page.goto(site)
      if(lang==='pl')await page.locator('#languageToggle').click()
      await page.locator('#codex').click()
      await expect(page.locator('#linkPort')).toHaveValue('4173')
      await page.locator('#linkPort').fill(port)
      const popup=page.waitForEvent('popup')
      await page.locator('#linkOpen').click()
      const host=await popup
      await expect(host.locator('#allowLink')).toBeEnabled()
      expect(host.url()).toBe(local+'/link.html?lang='+lang)
      await expect(host).toHaveTitle('MINDSETtlers · Codex')
      await expect(host.locator('header strong')).toHaveText('MINDSETtlers')
      await expect(host.locator('#origin')).toHaveText(new URL(site).hostname)
      await expect(host.locator('#origin')).toBeVisible()
      await expect(host.locator('html')).toHaveAttribute('lang',lang)
      // Programmatic clicks must not substitute for the user's local approval.
      await host.locator('#allowLink').evaluate(button=>button.click())
      await expect(host.locator('#allowLink')).toBeEnabled()
      expect(api).toEqual([])
      await host.locator('#allowLink').click()
      return host
    }
    try{
      await use({user,link,local,calls,api})
      expect(errors).toEqual([])
    }finally{
      user.wait?.resolve()
      server.closeAllConnections()
      await new Promise(resolve=>server.close(resolve))
    }
  }
})

test('opening Codex setup on the public page leaves the demo offline on narrow screens',async({page,village},info)=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto(site)
  await expect(page.locator('#readyGate')).toBeHidden()
  await page.locator('#languageToggle').click()
  await page.locator('#codex').click()
  await expect(page.locator('#linkOpen')).toBeVisible()
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844})
    await page.screenshot({path:info.outputPath('setup-pl-'+width+'.png')})
    expect(await page.locator('dialog').evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0)
  }
  await page.locator('#close').click()
  await page.locator('[data-speed="5"]').click()
  await expect(page.locator('#time')).not.toHaveText('09:00')
  expect(village.api).toEqual([])
})

test('a hosted village uses only the approved residents and budget, keeping sign-in local',async({page,village},info)=>{
  const {user,link,calls,api}=village
  user.signedIn=false
  const host=await link('pl')
  const login=host.waitForEvent('popup')
  await host.locator('#login').click()
  await expect(await login).toHaveURL(auth)
  await expect(page.locator('#model')).toHaveValue('fixture',{timeout:10000})
  expect(api).toContain('login')
  await page.locator('#model').selectOption('gpt-6-luna')
  await page.locator('#limit').fill('2')
  await page.locator('.grid input[value="1"]').uncheck()
  await page.locator('#start').click()
  await expect(host.locator('#approveRun')).toBeEnabled()
  await expect(host.locator('#origin')).toHaveText(new URL(site).hostname)
  await expect(host.locator('#screen')).toContainText('gpt-6-luna')
  await host.locator('#approveRun').evaluate(button=>button.click())
  await expect(host.locator('#approveRun')).toBeEnabled()
  await host.screenshot({path:info.outputPath('approval-pl.png')})
  expect(api).not.toContain('start')
  expect(calls).toHaveLength(0)
  await host.locator('#approveRun').click()
  await expect.poll(async()=>(await saved(page)).world.usage?.runs[0]?.state,{timeout:15000}).toBe('Completed')
  expect(calls.map(c=>c.id).sort()).toEqual([0,2])
  expect(calls.every(c=>c.model==='gpt-6-luna')).toBe(true)
  const {world,paused}=await saved(page)
  expect(paused).toBe(true)
  expect(world.usage.total).toMatchObject({sent:2,received:2,applied:2,tokens:234,priced:234})
  for(const id of [0,2])expect(world.agents[id].decisions[0].action).toMatchObject({action:'say',text:'Approved reply '+id})
  await expect(page.locator('#usage')).toContainText('234')
  const received=await page.evaluate(()=>JSON.stringify([window.inbox,localStorage,document.body.innerText]))
  expect(received).toContain('gpt-6-luna')
  expect(received).not.toContain(marker)
  await page.locator('#codex').click()
  await page.locator('#disconnectLink').click()
  await page.reload()
  await expect(page.locator('#readyGate')).toBeVisible()
  expect((await saved(page)).world.usage.total.tokens).toBe(234)
  expect(api.filter(path=>path==='start')).toHaveLength(1)
  expect(user.signedIn).toBe(true)
})

test('local refusal prevents a run and closing the popup interrupts an authorized in-flight request',async({page,village})=>{
  const {link,user,calls,api}=village
  const host=await link()
  await page.locator('#limit').fill('1')
  await page.locator('#start').click()
  await host.locator('#declineRun').click()
  await expect(page.locator('#account .error')).toBeVisible()
  expect(api).not.toContain('start')
  expect(calls).toEqual([])
  user.wait=Promise.withResolvers()
  await page.locator('#limit').fill('1')
  await page.locator('#start').click()
  await host.locator('#approveRun').click()
  await expect.poll(()=>calls.length).toBe(1)
  await host.close()
  await expect.poll(()=>calls[0].signal.aborted).toBe(true)
  await expect(page.locator('#readyGate')).toBeVisible()
  user.wait.resolve()
  await page.reload()
  await expect(page.locator('#readyGate')).toBeVisible()
  expect((await saved(page)).world.usage.total.applied).toBe(0)
  expect(calls).toHaveLength(1)
})

for(const origin of [legacy,lookalike]){
  test('local pairing rejects requests from '+origin,async({page,village})=>{
    const {local,api}=village
    await page.goto(origin)
    await expect(page.locator('#codex')).toBeHidden()
    const popup=page.waitForEvent('popup')
    await page.evaluate(url=>{
      window.addEventListener('message',e=>e.ports[0]?.postMessage({type:'hello',v:1}))
      window.open(url,'_blank')
    },local+'/link.html?lang=en')
    const host=await popup
    await host.waitForLoadState()
    await expect(host.locator('#screen')).not.toBeEmpty()
    await expect(host.locator('#origin')).toBeHidden()
    await expect(host.locator('#allowLink:enabled')).toHaveCount(0)
    expect(await page.evaluate(()=>window.inbox)).toEqual([])
    expect(api).toEqual([])
  })
}

test('refreshing the village ends its pairing and does not restart the interrupted model run',async({page,village})=>{
  const {link,user,calls,api}=village
  const host=await link()
  user.wait=Promise.withResolvers()
  await page.locator('#limit').fill('1')
  await page.locator('#start').click()
  await host.locator('#approveRun').click()
  await expect.poll(()=>calls.length).toBe(1)
  await page.reload()
  await expect.poll(()=>calls[0].signal.aborted).toBe(true)
  await expect(page.locator('#readyGate')).toBeVisible()
  await page.locator('#codex').click()
  await expect(page.locator('#linkOpen')).toBeVisible()
  expect(calls).toHaveLength(1)
  expect(api.filter(path=>path==='start')).toHaveLength(1)
})

test('disconnecting the helper preserves its local sign-in until the user signs out there',async({page,village})=>{
  const {link,user,api,local}=village
  const host=await link()
  await expect(page.locator('#disconnectLink')).toBeVisible()
  await host.locator('#unlink').click()
  await expect(page.locator('#modal')).toBeHidden()
  expect(user.signedIn).toBe(true)
  expect(api).not.toContain('logout')
  await page.locator('#codex').click()
  await expect(page.locator('#linkPort')).toHaveValue(new URL(local).port)
  const popup=page.waitForEvent('popup')
  await page.locator('#linkOpen').click()
  const second=await popup
  await second.locator('#allowLink').click()
  await expect(page.locator('#disconnectLink')).toBeVisible()
  await second.locator('#logout').click()
  await expect.poll(()=>user.signedIn).toBe(false)
  await expect(page.locator('#modal')).toBeHidden()
  expect(api.filter(path=>path==='logout')).toHaveLength(1)
  expect(api).not.toContain('start')
})
test('canceling an approval from the website revokes the outstanding local offer',async({page,village})=>{
  const {link,api,calls}=village
  const host=await link()
  await page.locator('#start').click()
  await expect(host.locator('#approveRun')).toBeVisible()
  await page.locator('#close').click()
  await expect.poll(()=>host.isClosed()).toBe(true)
  expect(api).not.toContain('start')
  expect(calls).toHaveLength(0)
  await page.locator('#codex').click()
  await expect(page.locator('#linkOpen')).toBeEnabled()
})

test('every new run needs approval, uses its own cap and keeps cumulative usage',async({page,village})=>{
  const {link,calls,api}=village
  const host=await link()
  for(let i=1;i<=2;i++){
    if(i>1)await page.locator('#connect').click()
    await page.locator('#limit').fill('1')
    await page.locator('#start').click()
    await expect(host.locator('#approveRun')).toBeVisible()
    expect(calls.length).toBe(i-1)
    await host.locator('#approveRun').click()
    await expect.poll(async()=>(await saved(page)).world.usage?.runs[0]?.number).toBe(i)
    await expect(page.locator('#readyGate')).toBeVisible({timeout:15000})
    const {world}=await saved(page)
    expect(world.usage.runs[0].total.applied).toBe(1)
    expect(world.usage.total.tokens).toBe(i*117)
    expect(api.filter(path=>path==='start')).toHaveLength(i)
  }
  await page.locator('#demo').click()
  await expect(page.locator('#usage')).toContainText('117')
  await page.locator('#usage').click()
  await page.locator('#costScope').selectOption('0')
  await expect(page.locator('#costReport')).toContainText('234')
})
