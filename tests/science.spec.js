import {test,expect} from '@playwright/test'
import {makeServer} from '../server.js'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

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

test('Science opens the published study separately from the village in both languages',async({page,context})=>{
  const errors=[]
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(base)
  await page.locator('#science').click()
  const study=page.locator('#study')
  for(const lang of ['en','pl']){
    const pl=lang==='pl'
    if(pl)await page.locator('#languageToggle').click()
    await expect(page.locator('.tabs .active')).toHaveText(pl?'Nauka':'Science')
    const notice=pl?'bez nadzoru człowieka':'without human supervision'
    await expect(study).toContainText('Astra 6.3')
    await expect(study).toContainText(notice)
    const link=study.getByRole('link')
    await expect(link).toHaveAttribute('href',pl?'/agresja':'/aggression')
    for(const width of [320,390,801,1280,1660]){
      await page.setViewportSize({width,height:750})
      expect(await page.locator('.tabs').evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0)
    }
    const [report]=await Promise.all([context.waitForEvent('page'),link.click()])
    await expect(report.locator('html')).toHaveAttribute('lang',lang)
    await expect(report.locator('h1')).toHaveText(await study.locator('h2').innerText())
    await expect(report.locator('.credit')).toContainText('Astra 6.3')
    await expect(report.locator('.credit')).toContainText(notice)
    await expect(report.locator('#origin')).toContainText('39 / 39')
    await expect(report.locator('#raw tbody tr')).toHaveCount(8)
    const totals=await report.locator('#data').evaluate(el=>JSON.parse(el.textContent).full.slice(0,5).map(x=>String(x.attacks)))
    await expect(study.locator('.study-bar b')).toHaveText(totals)
    await expect(report.locator('#bars strong')).toHaveText(await study.locator('.study-bar span').allTextContents())
    await report.close()
  }
  await page.locator('#insights').click()
  await expect(study).toHaveCount(0)
  await page.locator('#villagers').click()
  await expect(page.locator('.person').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('study filters, disclosures and downloads survive language changes and offline reading',async({page},info)=>{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(base+'/agresja.html?lang=en')
  await page.evaluate(()=>localStorage.setItem('hearthvale.language','pl'))
  await page.reload()
  await expect(page.locator('#design')).toContainText('192 simulations')
  await page.selectOption('#measure','attacks')
  await expect(page.locator('#bars .value')).toHaveText(['0','3','1','76','45'])
  await page.locator('[data-range="2"]').click()
  await page.locator('.hit[data-day="3"]').click()
  await page.locator('[data-index="1"]').first().click()
  await page.selectOption('#historyChoice','0')
  const values=await page.locator('#bars .value').allTextContents()
  await page.locator('#lang').click()
  await expect(page).toHaveURL(/lang=pl$/)
  await expect(page.locator('#cohort')).toContainText('Skład 2')
  await expect(page.locator('#timeRead')).toContainText('Doba 4')
  await expect(page.locator('#history')).toContainText('żadnego ataku')
  await expect(page.locator('#bars .value')).toHaveText(values)
  await expect(page.locator('#measure')).toHaveValue('attacks')
  await expect(page.locator('[data-range="2"]')).toHaveAttribute('aria-pressed','true')
  await page.locator('#lang').click()
  await expect(page.locator('#history')).toContainText('No attacks')
  expect(await page.evaluate(()=>localStorage.getItem('hearthvale.language'))).toBe('pl')
  for(const [kind,count] of Object.entries({runs:192,days:1920,events:254,first:39})){
    const [file]=await Promise.all([page.waitForEvent('download'),page.locator('[data-download="'+kind+'"]').first().click()])
    const csv=await readFile(await file.path(),'utf8')
    const lines=csv.trim().split('\n')
    expect(lines[0]).toMatch(/^"?group"?,/)
    expect(lines).toHaveLength(count+1)
    expect(lines.every(row=>row.split(',').length===lines[0].split(',').length)).toBe(true)
  }
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#offline').click()])
  const offline=info.outputPath('study.html')
  await file.saveAs(offline)
  await page.goto(pathToFileURL(offline).href)
  await expect(page.locator('#offline')).toBeHidden()
  await expect(page.locator('h1')).toHaveText('Aggression in five worlds')
  await expect(page.locator('#method')).toContainText('without human supervision')
  await page.locator('#lang').click()
  await expect(page.locator('#method')).toContainText('bez nadzoru człowieka')
  await expect(page.locator('#raw tbody tr')).toHaveCount(8)
  expect(errors).toEqual([])
})
