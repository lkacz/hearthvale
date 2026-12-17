import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
import {currentSite} from '../public/sites.js'
import {pages} from '../public/publication.js'

const dir='.wrangler/site/'
test.beforeAll(async()=>{await import('../tools/build-site.js')})
test('all four pages are discoverable before JS and interactive after loading',async({browser})=>{
  const sitemap=await readFile(dir+'sitemap.xml','utf8')
  const policy=(await readFile(dir+'_headers','utf8')).match(/Content-Security-Policy: (.+)/)[1]
  const errors=[]
  for(const [path,[kind,lang]] of Object.entries(pages)){
    const address=currentSite+path
    expect(sitemap).toContain('<loc>'+address+'</loc>')
    const context=await browser.newContext({locale:'en-US',viewport:{width:390,height:844}})
    const page=await context.newPage()
    page.on('pageerror',e=>errors.push(e.message))
    let beacons=0
    await context.route('**/*',route=>{
      if(route.request().url()==='https://static.cloudflareinsights.com/beacon.min.js'){
        beacons++
        return route.fulfill({contentType:'text/javascript',body:''})
      }
      const {pathname,origin}=new URL(route.request().url())
      if(origin!==currentSite||pathname.includes('..'))return route.abort()
      const name=pathname==='/'?'index.html':pathname.slice(1)+(pages[pathname]?'.html':'')
      return route.fulfill({path:dir+name,headers:{'Content-Security-Policy':policy}})
    })
    const response=await page.goto(address,{waitUntil:'networkidle'})
    const html=await response.text()
    expect(beacons).toBe(1)
    await expect(page.locator('script[data-cf-beacon]')).toHaveCount(1)
    expect(html).toContain('<html lang="'+lang+'">')
    expect(html).toContain('rel="canonical" href="'+address+'"')
    expect(html).toContain('name="description" content="')
    expect(html).toContain('hreflang="pl"')
    expect(html).toContain('hreflang="en"')
    const metadata=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])
    expect(metadata.url).toBe(address)
    expect(metadata.inLanguage).toBe(lang)
    expect((await readFile(dir+new URL(metadata.image).pathname.slice(1))).length).toBeGreaterThan(10000)
    await expect(page.locator('html')).toHaveAttribute('lang',lang)
    if(kind==='game'){
      const path=lang==='pl'?'/agresja':'/aggression'
      expect(html).toContain('href="'+path+'"')
      await expect(page.locator('.person')).toHaveCount(10)
      await expect(page.locator('#codex')).toBeVisible()
      await page.locator('#aboutGame summary').click()
      await expect(page.locator('#introduction a').first()).toHaveAttribute('href',path)
      await page.locator('#aboutGame summary').click()
      await page.locator('#languageToggle').click()
      await expect(page).toHaveURL(currentSite+(lang==='pl'?'/':'/pl'))
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',page.url())
      if(lang==='en'){
        // The switch saved Polish. Opening the root must still identify the root.
        await page.goto(currentSite+'/')
        await expect(page.locator('html')).toHaveAttribute('lang','pl')
        await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href',currentSite+'/')
      }
    }else{
      expect(html).toContain(lang==='pl'?'192 symulacji':'192 simulations')
      await expect(page.locator('#raw tbody tr')).toHaveCount(8)
      await page.locator('#lang').click()
      await expect(page.locator('h1')).toHaveText(lang==='pl'?'Aggression in five worlds':'Agresja w pięciu światach')
      await expect(page).toHaveURL(currentSite+(lang==='pl'?'/aggression':'/agresja'))
      const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#offline').click()])
      const offline=await readFile(await download.path(),'utf8')
      expect(offline).not.toContain('static.cloudflareinsights.com')
      expect(offline).toContain('data-offline="true"')
    }
    await context.close()
    expect(errors).toEqual([])
  }
})
