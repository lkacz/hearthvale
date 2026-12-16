import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'

// Serve the published files without a loopback server or any network
// access. Detect attempts to contact the model or an external service.
test('public demo plays, saves and reloads without a model connection',async({page})=>{
  const origin='https://village.example'
  const problems=[]
  const policy=(await readFile('public/_headers','utf8')).match(/Content-Security-Policy: (.+)/)[1]
  page.on('pageerror',e=>problems.push(e.message))
  page.on('console',m=>{if(m.type()==='error')problems.push(m.text())})
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    const path=url.pathname==='/'?'/index.html':url.pathname
    if(url.origin!==origin || !/^\/(fonts\/)?[a-z0-9_-]+\.(js|css|html|woff2|png|webp)$/i.test(path) ||
       ['/connection.js','/turns.js','/village.png'].includes(path)){
      problems.push(url.href)
      return route.abort()
    }
    return route.fulfill({path:'public'+path,headers:{'Content-Security-Policy':policy}})
  })
  await page.goto(origin)
  await expect(page.locator('#source')).toHaveAttribute('href','https://github.com/lkacz/hearthvale')
  await expect(page.locator('#usage')).toContainText('Browser demo')
  await expect(page.locator('#codex')).toBeHidden()
  await expect(page.locator('#readyGate')).toBeHidden()
  const time=await page.locator('#time').innerText()
  await expect(page.locator('#time')).not.toHaveText(time)
  await page.locator('#usage').click()
  await page.locator('#demoSettings').click()
  await page.locator('#new').click()
  await page.locator('#seed').fill('4567')
  await page.locator('#population').fill('3')
  await page.locator('#startPaused').check()
  await page.locator('#create').click()
  await page.reload()
  await expect(page.locator('.person')).toHaveCount(3)
  await expect(page.locator('#pause')).toHaveAccessibleName('Resume')
  await page.locator('#languageToggle').click()
  await expect(page.locator('#usage')).toContainText('Demo w przeglądarce')
  expect(new URL(page.url()).pathname).toBe('/')
  await expect(page.locator('#introduction a').first()).toHaveAttribute('href','/agresja.html?lang=pl')
  await page.locator('[data-speed="5"]').click()
  await expect(page.locator('#time')).not.toHaveText('09:00')
  expect(problems).toEqual([])
})
