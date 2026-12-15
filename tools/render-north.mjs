// Render the 3D option and the in-game roster directly from the game models.
// Run with node tools/render-north.mjs after changing the northern art.
import {chromium} from '@playwright/test'
import {writeFile} from 'node:fs/promises'
import {makeServer} from '../server.js'
const server=makeServer({close(){}})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const browser=await chromium.launch({args:process.platform==='win32'?['--enable-gpu','--use-angle=d3d11']:[]})
try{
  const page=await browser.newPage()
  page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
  await page.route('**/stage',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Studio</title>'}))
  await page.goto('http://127.0.0.1:'+server.address().port+'/stage')
  const images=await page.evaluate(async isoOnly=>{
    function canvas(width,height){
      const element=document.createElement('canvas')
      element.width=width
      element.height=height
      return element.getContext('2d')
    }
    const {portraitStage}=await import('/figure3d.js')
    const {world3D}=await import('/renderer3d.js')
    const {createWorld}=await import('/sim.js')
    const {northFaces}=await import('/appearance.js')
    const pages={}
    if(!isoOnly){
      const portraits=portraitStage(),square=canvas(256,256),size=96,atlas=canvas(10*size,4*size)
      atlas.imageSmoothingQuality='high'
      for(let start=0;start<100;start+=10){
        atlas.clearRect(0,0,size*10,size*4)
        for(let id=start;id<start+10;id++){
          for(const [j,expression] of ['','happy','sad','shocked'].entries()){
            portraits.render(square,id,.31,{expression,time:1-id*.317},'face')
            atlas.drawImage(square.canvas,id%10*size,j*size,size,size)
          }
        }
        pages[northFaces(start)]=atlas.canvas.toDataURL()
      }
      portraits.dispose()
    }
    const c=document.createElement('canvas')
    const {isoViews}=await import('/isometric3d.js')
    const view={yaw:.28,pitch:19,quality:'high',cinema:true,blur:false}
    const studio=world3D(c,view)
    const world=createWorld({count:10,seed:77,discovery:true})
    const frame={world,t:175,width:960,height:480,cx:776,cy:331,zoom:1.75,options:{resources:true}}
    const picture=canvas(480,240)
    picture.imageSmoothingQuality='high'
    function render(name){
      for(let i=0;i<128;i++){
        studio.render(frame,.016)
        if(c.dataset.ready==='true')break
      }
      if(c.dataset.ready!=='true')throw Error('Incomplete preview '+name)
      picture.drawImage(c,0,0,480,240)
      pages[name]=picture.canvas.toDataURL()
    }
    if(!isoOnly)render('north.png')
    Object.assign(view,isoViews.map,{iso:true})
    Object.assign(frame,{t:0,cx:776,cy:266,mapScale:.74})
    render('isometric.png')
    studio.dispose()
    return pages
  },process.argv.includes('--iso-only'))
  for(const [name,image] of Object.entries(images))
    await writeFile(new URL('../public/'+name,import.meta.url),Buffer.from(image.split(',')[1],'base64'))
}finally{
  await browser.close()
  server.closeAllConnections()
  server.close()
}
